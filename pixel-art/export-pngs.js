#!/usr/bin/env node
'use strict';
// Agent Town NES 54-Color (32x16 px/tile) Zero-Dependency Headless PNG Sprite & Sheet Exporter
// Uses Node built-in fs, path, vm, zlib + pixel-art/pixel-engine.js (zero npm dependencies).
//
// Exports:
//   pixel-art/export/sprites/{buildings,tiles,nature,props,animals,residents,zone-elements}/<id>.png
//   pixel-art/export/sheets/<category>.png  (shelf-packed with 1px transparent padding)
//   pixel-art/export/atlas.json             (complete sprite + sheet manifest)

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');

const REPO = path.resolve(__dirname, '..');
const EXPORT_DIR = path.join(__dirname, 'export');
const SPRITES_DIR = path.join(EXPORT_DIR, 'sprites');
const SHEETS_DIR = path.join(EXPORT_DIR, 'sheets');
const SCALE = 0.5; // Locked 32x16 px/tile NES density

// ---------- Zero-Dependency PNG Encoder (zlib + CRC32) ----------
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crcBuf]);
}

function encodePNG(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // Filter type 0 (None)
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, y * (stride + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- Load kitcore, pixel-engine, zone-elements, and resident presets in clean Node vm ----------
function loadEngineContext() {
  const sandbox = {
    console, Math, Object, Array, Map, Set, Uint8ClampedArray,
    Number, String, Boolean, RegExp, parseInt, parseFloat, isFinite,
  };
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);

  // 1. Load kitcore.js (buildings, tiles, nature, props, animals, residents)
  const kitcorePath = path.join(REPO, 'prototype/src/kitcore.js');
  vm.runInContext(fs.readFileSync(kitcorePath, 'utf8'), ctx, { filename: 'kitcore.js' });

  // 2. Load frozen Stage 1 pixel-engine.js
  const enginePath = path.join(REPO, 'pixel-art/pixel-engine.js');
  vm.runInContext(fs.readFileSync(enginePath, 'utf8'), ctx, { filename: 'pixel-engine.js' });

  // 3. Load zone-elements directly from zone-kit/parts/p0.js..p4.js,pz.js (no build artifact race)
  const partsDir = path.join(REPO, 'zone-kit/parts');
  const partFiles = fs.readdirSync(partsDir)
    .filter(f => /^p\d+\.js$/.test(f))
    .sort((a, b) => parseInt(a.slice(1), 10) - parseInt(b.slice(1), 10));
  partFiles.push('pz.js');
  const zoneSrc = partFiles.map(f => fs.readFileSync(path.join(partsDir, f), 'utf8')).join('\n');
  vm.runInContext(zoneSrc, ctx, { filename: 'zone-elements.js' });

  // 4. Extract NAMES, PRESETS (30 humans), CRITTERS (20 animals) cleanly from art-kit/agent-town-kit.html
  const artKitHtml = fs.readFileSync(path.join(REPO, 'art-kit/agent-town-kit.html'), 'utf8');
  const mPresets = artKitHtml.match(/const NAMES\s*=\s*\[[\s\S]*?const CRITTERS\s*=\s*\[[\s\S]*?\n\];/);
  if (!mPresets) {
    throw new Error('Could not locate NAMES / PRESETS / CRITTERS definitions in art-kit/agent-town-kit.html');
  }
  vm.runInContext(mPresets[0], ctx, { filename: 'art-kit-presets.js' });

  return { sandbox, ctx };
}

// ---------- Sprite Rasterization & Tight Cropping ----------
function slugify(str) {
  return String(str)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function cropSprite(buf, sw, sh, anchorWorldPxX, anchorWorldPxY, id) {
  let minX = sw, minY = sh, maxX = -1, maxY = -1;
  for (let y = 0; y < sh; y++) {
    for (let x = 0; x < sw; x++) {
      if (buf[((y * sw + x) << 2) + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) {
    throw new Error(`Rendered empty sprite for "${id}"`);
  }
  const clipped = (minX === 0 || minY === 0 || maxX === sw - 1 || maxY === sh - 1);
  const w = maxX - minX + 1;
  const h = maxY - minY + 1;
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    const srcOff = ((minY + y) * sw + minX) << 2;
    const dstOff = (y * w) << 2;
    rgba.set(buf.subarray(srcOff, srcOff + (w << 2)), dstOff);
  }
  return {
    w,
    h,
    rgba,
    anchorX: Math.round(anchorWorldPxX - minX),
    anchorY: Math.round(anchorWorldPxY - minY),
    clipped,
  };
}

function renderSprite(createPixelCtx, id, scratchW, scratchH, ox, oy, anchorOffsetPxX, anchorOffsetPxY, drawFn) {
  let sw = scratchW, sh = scratchH, tx = ox, ty = oy;
  for (let attempt = 0; attempt < 3; attempt++) {
    const pctx = createPixelCtx(sw, sh, {
      palette: 'nes',
      dither: true,
      outline: true,
      cleanCorners: true,
      skipSubtleTileGrid: true,
    });
    pctx.setTransform(SCALE, 0, 0, SCALE, tx, ty);
    drawFn(pctx);
    const res = cropSprite(pctx.getBuffer(), sw, sh, tx + anchorOffsetPxX, ty + anchorOffsetPxY, id);
    if (!res.clipped) return res;
    // Grow scratch canvas if sprite touched border so nothing is ever clipped
    const padX = Math.ceil(sw * 0.4), padY = Math.ceil(sh * 0.4);
    sw += padX * 2;
    sh += padY * 2;
    tx += padX;
    ty += padY;
  }
  throw new Error(`Sprite "${id}" still clipped after growing scratch canvas to ${sw}x${sh}`);
}

// ---------- Simple Shelf Packer (1px Transparent Padding) ----------
function packShelf(sprites, pad) {
  const P = pad == null ? 1 : pad;
  // Sort tallest-first for compact shelves, breaking ties by id for deterministic output
  const order = sprites.slice().sort((a, b) => (b.h - a.h) || (b.w - a.w) || a.id.localeCompare(b.id));
  const totalArea = order.reduce((s, sp) => s + (sp.w + P) * (sp.h + P), 0);
  const maxW = order.reduce((m, sp) => Math.max(m, sp.w + P * 2), 0);
  const targetW = Math.max(maxW, Math.min(1024, Math.ceil(Math.sqrt(totalArea) * 1.25)));

  let curX = P, curY = P, shelfH = 0;
  let sheetW = 0;
  const placements = [];

  for (const sp of order) {
    if (curX > P && curX + sp.w + P > targetW) {
      curY += shelfH + P;
      curX = P;
      shelfH = 0;
    }
    placements.push({ sp, x: curX, y: curY });
    curX += sp.w + P;
    if (curX > sheetW) sheetW = curX;
    if (sp.h > shelfH) shelfH = sp.h;
  }
  const sheetH = curY + shelfH + P;
  const sheetRgba = new Uint8ClampedArray(sheetW * sheetH * 4);

  for (const pl of placements) {
    const { sp, x, y } = pl;
    for (let row = 0; row < sp.h; row++) {
      const srcOff = (row * sp.w) << 2;
      const dstOff = ((y + row) * sheetW + x) << 2;
      sheetRgba.set(sp.rgba.subarray(srcOff, srcOff + (sp.w << 2)), dstOff);
    }
  }

  return { width: sheetW, height: sheetH, rgba: sheetRgba, placements };
}

// ---------- Main Export Pipeline ----------
function main() {
  const { sandbox, ctx } = loadEngineContext();
  const { createPixelCtx, drawResident8Bit } = sandbox.PixelArt;
  const ZoneKit = sandbox.ZoneKit;
  const P = vm.runInContext('P', ctx);
  const BLD = vm.runInContext('BLD', ctx);
  const GRD = vm.runInContext('GRD', ctx);
  const NAT = vm.runInContext('NAT', ctx);
  const PRP = vm.runInContext('PRP', ctx);
  const ANI = vm.runInContext('ANI', ctx);
  const PRESETS = vm.runInContext('PRESETS', ctx);
  const CRITTERS = vm.runInContext('CRITTERS', ctx);
  const bTop = vm.runInContext('bTop', ctx);
  const drawBuilding = vm.runInContext('building', ctx);
  const drawTile = vm.runInContext('tile', ctx);
  const drawNature = vm.runInContext('nature', ctx);
  const drawProp = vm.runInContext('prop', ctx);
  const drawAnimal = vm.runInContext('animal', ctx);

  // Clean & create output directories
  fs.mkdirSync(SPRITES_DIR, { recursive: true });
  fs.mkdirSync(SHEETS_DIR, { recursive: true });

  const categories = {
    buildings: [],
    tiles: [],
    nature: [],
    props: [],
    animals: [],
    residents: [],
    'zone-elements': [],
  };

  // Helper to get footprint center offset in 0.5x pixel space
  const centerPx = (w, h) => {
    const c = P(w / 2, h / 2);
    return [c[0] * SCALE, c[1] * SCALE];
  };

  // 1. Buildings (33)
  for (const b of BLD) {
    const [axOff, ayOff] = centerPx(b.w, b.h);
    const estH = Math.ceil((bTop(b) + (b.w + b.h) * 16 + 40) * SCALE) + 40;
    const estW = Math.ceil(((b.w + b.h) * 32 + 80) * SCALE) + 40;
    const ox = Math.ceil(b.h * 32 * SCALE) + 40;
    const oy = Math.ceil((bTop(b) + 30) * SCALE) + 20;
    const sp = renderSprite(createPixelCtx, b.id, estW, estH, ox, oy, axOff, ayOff, pctx => {
      drawBuilding(pctx, b, 0, 0);
    });
    categories.buildings.push({ id: b.id, name: b.name, tilesW: b.w, tilesH: b.h, ...sp });
  }

  // 2. Ground Tiles (26)
  for (const g of GRD) {
    const [axOff, ayOff] = centerPx(1, 1);
    const sp = renderSprite(createPixelCtx, g.id, 64, 64, 32, 32, axOff, ayOff, pctx => {
      drawTile(pctx, g.id, 0, 0);
    });
    categories.tiles.push({ id: g.id, name: g.name, tilesW: 1, tilesH: 1, ...sp });
  }

  // 3. Nature (16)
  for (const n of NAT) {
    const [axOff, ayOff] = centerPx(1, 1);
    const sp = renderSprite(createPixelCtx, n.id, 96, 100, 48, 72, axOff, ayOff, pctx => {
      drawNature(pctx, n.id, 0, 0);
    });
    categories.nature.push({ id: n.id, name: n.name, tilesW: 1, tilesH: 1, ...sp });
  }

  // 4. Props (40)
  for (const p of PRP) {
    const tw = p.w || 1;
    const [axOff, ayOff] = centerPx(tw, 1);
    const sp = renderSprite(createPixelCtx, p.id, 128, 100, 64, 64, axOff, ayOff, pctx => {
      drawProp(pctx, p.id, 0, 0);
    });
    categories.props.push({ id: p.id, name: p.name, tilesW: tw, tilesH: 1, ...sp });
  }

  // 5. Animals (9)
  for (const a of ANI) {
    const [axOff, ayOff] = centerPx(1, 1);
    const sp = renderSprite(createPixelCtx, a.id, 72, 64, 36, 40, axOff, ayOff, pctx => {
      drawAnimal(pctx, a.id, 0, 0);
    });
    categories.animals.push({ id: a.id, name: a.name, tilesW: 1, tilesH: 1, ...sp });
  }

  // 6. Residents (50 presets x 2 = 100 sprites: online color + offline 4-tone monochrome)
  const allResidents = PRESETS.concat(CRITTERS);
  const usedResIds = new Set();
  for (const r of allResidents) {
    const spTag = r.species || 'human';
    let baseId = `${spTag}-${slugify(r.name)}`;
    if (usedResIds.has(baseId)) {
      let k = 2;
      while (usedResIds.has(`${baseId}-${k}`)) k++;
      baseId = `${baseId}-${k}`;
    }
    usedResIds.add(baseId);

    for (const isOnline of [true, false]) {
      const id = isOnline ? baseId : `${baseId}-offline`;
      const obj = Object.assign({}, r, { online: isOnline });
      const sp = renderSprite(createPixelCtx, id, 48, 56, 24, 46, 0, 0, pctx => {
        drawResident8Bit(pctx, obj, 0, 0, SCALE);
      });
      categories.residents.push({
        id,
        name: r.name,
        species: spTag,
        online: isOnline,
        tilesW: 1,
        tilesH: 1,
        ...sp,
      });
    }
  }

  // 7. Zone Elements (all items in ZoneKit.list)
  for (const e of ZoneKit.list) {
    const [axOff, ayOff] = centerPx(e.w, e.h);
    const estW = Math.ceil(((e.w + e.h) * 32 + 120) * SCALE) + 60;
    const estH = Math.ceil(((e.H || 40) + (e.w + e.h) * 16 + 100) * SCALE) + 60;
    const ox = Math.ceil(e.h * 32 * SCALE) + 60;
    const oy = Math.ceil(((e.H || 40) + 50) * SCALE) + 30;
    const sp = renderSprite(createPixelCtx, e.id, estW, estH, ox, oy, axOff, ayOff, pctx => {
      ZoneKit.draw(pctx, e.id, 0, 0);
    });
    categories['zone-elements'].push({
      id: e.id,
      name: e.name,
      zone: e.zone,
      tilesW: e.w,
      tilesH: e.h,
      ...sp,
    });
  }

  // Write individual 1x transparent PNGs + shelf-packed sheets + atlas.json
  const atlas = {
    version: 1,
    palette: 'nes',
    tileWidth: 32,
    tileHeight: 16,
    scale: SCALE,
    sheets: {},
    sprites: [],
  };

  let totalSprites = 0;
  for (const [cat, list] of Object.entries(categories)) {
    const catSpriteDir = path.join(SPRITES_DIR, cat);
    fs.mkdirSync(catSpriteDir, { recursive: true });

    // Remove stale PNGs in category dir if any
    for (const oldFile of fs.readdirSync(catSpriteDir)) {
      if (oldFile.endsWith('.png')) fs.unlinkSync(path.join(catSpriteDir, oldFile));
    }

    // Write 1x transparent individual PNGs
    for (const sp of list) {
      const png = encodePNG(sp.w, sp.h, sp.rgba);
      fs.writeFileSync(path.join(catSpriteDir, `${sp.id}.png`), png);
    }

    // Pack category sprite sheet with 1px transparent padding
    const packed = packShelf(list, 1);
    const sheetRel = `sheets/${cat}.png`;
    const sheetPng = encodePNG(packed.width, packed.height, packed.rgba);
    fs.writeFileSync(path.join(SHEETS_DIR, `${cat}.png`), sheetPng);

    atlas.sheets[cat] = {
      file: sheetRel,
      width: packed.width,
      height: packed.height,
      count: list.length,
    };

    // Emit atlas entries in deterministic original order with packed coordinates
    const posById = new Map(packed.placements.map(pl => [pl.sp.id, pl]));
    for (const sp of list) {
      const pl = posById.get(sp.id);
      const entry = {
        id: sp.id,
        category: cat,
        sheet: sheetRel,
        file: `sprites/${cat}/${sp.id}.png`,
        x: pl.x,
        y: pl.y,
        w: sp.w,
        h: sp.h,
        anchorX: sp.anchorX,
        anchorY: sp.anchorY,
        tilesW: sp.tilesW,
        tilesH: sp.tilesH,
      };
      if (sp.zone) entry.zone = sp.zone;
      if (sp.species) entry.species = sp.species;
      if (typeof sp.online === 'boolean') entry.online = sp.online;
      atlas.sprites.push(entry);
    }

    totalSprites += list.length;
    console.log(`  ${cat.padEnd(15)} ${String(list.length).padStart(3)} sprites -> ${sheetRel} (${packed.width}x${packed.height})`);
  }

  const atlasPath = path.join(EXPORT_DIR, 'atlas.json');
  fs.writeFileSync(atlasPath, JSON.stringify(atlas, null, 2) + '\n');
  console.log(`\nExported ${totalSprites} sprites across ${Object.keys(categories).length} sheets -> ${atlasPath}`);
}

main();
