[out:json][timeout:30];
(
  way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|pedestrian)$"]({{bbox}});
  way["railway"~"^(rail|light_rail|tram|narrow_gauge)$"]({{bbox}});
  nwr["railway"="station"]({{bbox}});
  way["natural"~"^(water|coastline|beach|sand|wood|scrub|bare_rock|desert)$"]({{bbox}});
  relation["natural"~"^(water|wood|beach)$"]({{bbox}});
  way["waterway"~"^(river|stream|canal|dock)$"]({{bbox}});
  way["landuse"~"^(commercial|retail|residential|industrial|farmland|farmyard|orchard|meadow|grass|forest|cemetery|recreation_ground|construction|harbour)$"]({{bbox}});
  way["leisure"~"^(park|garden|pitch|playground|sports_centre|marina|camp_site)$"]({{bbox}});
  nwr["amenity"~"^(school|college|university|library|hospital|clinic|townhall|post_office|police|fire_station|marketplace|bus_station|ferry_terminal|place_of_worship)$"]({{bbox}});
  node["shop"]({{bbox}});
  node["amenity"~"^(cafe|restaurant|bakery)$"]({{bbox}});
);
out center geom;
