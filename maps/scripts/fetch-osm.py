#!/usr/bin/env python3
"""Fetch and cache OpenStreetMap vector data via curl (HTTP/2) for a town slug."""
import json
import os
import subprocess
import sys
import time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
CATALOG_PATH = os.path.join(ROOT, "templates", "catalog.json")
QUERY_PATH = os.path.join(ROOT, "templates", "overpass-query.overpassql")
OSM_DIR = os.path.join(ROOT, "templates", "osm")
os.makedirs(OSM_DIR, exist_ok=True)

KEEP_WAY_KEYS = {"highway", "railway", "natural", "waterway", "landuse", "leisure", "amenity", "man_made", "shop"}
KEEP_NODE_KEYS = {"railway", "amenity", "shop", "natural", "tourism", "place"}


def normalize_osm_v06(raw_json):
    nodes = {}
    out = []
    for el in raw_json.get("elements", []):
        if el.get("type") == "node":
            nodes[el["id"]] = (el["lat"], el["lon"])
    for el in raw_json.get("elements", []):
        t = el.get("type")
        tags = el.get("tags") or {}
        if not tags:
            continue
        if t == "node":
            if any(k in tags for k in KEEP_NODE_KEYS):
                out.append({"type": "node", "id": el["id"], "lat": el["lat"], "lon": el["lon"], "tags": tags})
        elif t == "way":
            if not any(k in tags for k in KEEP_WAY_KEYS):
                continue
            if tags.get("highway") in ("footway", "steps", "path", "service", "cycleway", "corridor") and "name" not in tags:
                continue
            nds = el.get("nodes") or []
            geom = [{"lat": nodes[nid][0], "lon": nodes[nid][1]} for nid in nds if nid in nodes]
            if len(geom) < 2:
                continue
            clat = sum(p["lat"] for p in geom) / len(geom)
            clon = sum(p["lon"] for p in geom) / len(geom)
            out.append({
                "type": "way",
                "id": el["id"],
                "tags": tags,
                "geometry": geom,
                "center": {"lat": round(clat, 6), "lon": round(clon, 6)},
            })
    return {"version": 0.6, "source": "osm-api-v0.6", "elements": out}


def curl_get(url, extra_args=None):
    cmd = [
        "/usr/bin/curl",
        "-fsSL",
        "--compressed",
        "--max-time",
        "45",
        "--retry",
        "2",
        "--retry-delay",
        "1",
        "-A",
        "AgentTownMapGenerator/1.0 (+https://openstreetmap.org)",
    ]
    if extra_args:
        cmd.extend(extra_args)
    cmd.append(url)
    res = subprocess.run(cmd, capture_output=True, check=True)
    return res.stdout


def fetch_town(slug, force=False):
    with open(CATALOG_PATH) as f:
        catalog = json.load(f)
    town = next((t for t in catalog if t["slug"] == slug), None)
    if not town:
        raise SystemExit(f"Unknown slug '{slug}'. Available: {[t['slug'] for t in catalog]}")

    out_path = os.path.join(OSM_DIR, f"{slug}.osm.json")
    if os.path.exists(out_path) and os.path.getsize(out_path) > 1000 and not force:
        print(f"Using cached {out_path} ({os.path.getsize(out_path)} bytes)")
        return out_path

    s, w, n, e = town["bbox"]

    # 1) Try OSM API v0.6 via curl (2x2 quadrants)
    try:
        gx, gy = 2, 2
        seen = {}
        for iy in range(gy):
            for ix in range(gx):
                sw = w + (e - w) * ix / gx
                se = w + (e - w) * (ix + 1) / gx
                ss = s + (n - s) * iy / gy
                sn = s + (n - s) * (iy + 1) / gy
                url = f"https://api.openstreetmap.org/api/0.6/map.json?bbox={sw:.5f},{ss:.5f},{se:.5f},{sn:.5f}"
                print(f"curl OSM v0.6 cell {iy*gx+ix+1}/{gx*gy}...")
                raw = curl_get(url, ["-H", "Accept: application/json"])
                parsed = json.loads(raw.decode("utf-8"))
                norm = normalize_osm_v06(parsed)
                for el in norm["elements"]:
                    seen[(el["type"], el["id"])] = el
                time.sleep(0.2)
        result = {"version": 0.6, "source": "osm-api-v0.6", "bbox": town["bbox"], "elements": list(seen.values())}
        encoded = json.dumps(result, ensure_ascii=False).encode("utf-8")
        with open(out_path, "wb") as f:
            f.write(encoded)
        print(f"Saved {out_path}: {len(encoded)} bytes, {len(result['elements'])} filtered OSM elements")
        return out_path
    except Exception as ex:
        print(f"OSM v0.6 curl failed ({ex}), trying Overpass via curl...")

    # 2) Fallback: Overpass API via curl
    with open(QUERY_PATH) as f:
        query = f.read().replace("{{bbox}}", f"{s},{w},{n},{e}")
    for ep in [
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter",
    ]:
        try:
            print(f"curl Overpass {ep}...")
            raw = curl_get(ep, ["--data-urlencode", f"data={query}"])
            parsed = json.loads(raw.decode("utf-8"))
            if not parsed.get("elements"):
                raise RuntimeError("Empty elements")
            with open(out_path, "wb") as f:
                f.write(raw)
            print(f"Saved {out_path}: {len(raw)} bytes, {len(parsed['elements'])} elements")
            return out_path
        except Exception as ex:
            print(f"  failed ({ep}): {ex}")
    raise RuntimeError("All OSM fetch attempts failed")


if __name__ == "__main__":
    slug = sys.argv[1] if len(sys.argv) > 1 else "kamakura"
    force = "--force" in sys.argv
    fetch_town(slug, force=force)
