// Agent Town NES 32x16 Citizen Figurine Prototype Engine (Synced with pixel-engine.js)
// Compares 4 distinct pixel-art approaches for residents:
//   A) chibi_nes     - Hand-crafted Classic Chibi RPG (12x20, 1x2 eyes, dark 1px outer outline)
//   B) deluxe_selout - Expressive Big-Head + Sel-Out (14x22, 2x2 shiny eyes, tinted outer outline)
//   C) mini_8bit     - Authentic 1987 NES Mini (10x16, 1x1 dot eyes, ultra-clean compact silhouette)
//   D) hybrid_auto   - Locked Solution D (delegates directly to PixelArt.drawResident8Bit)
(function (global) {
'use strict';

const STYLES = [
  {
    id: 'original_vector',
    name: 'Original · Vector 2D',
    nameZh: '原版 · 矢量 2D 对照',
    tag: 'kitcore.js vector original',
    tagZh: '原始矢量画风（对照基准）',
    desc: 'The original smooth Canvas 2D vector residents & block from kitcore.js, shown side-by-side so you can compare likeness, expression, and details.',
    descZh: '仓库原有的 Canvas 2D 矢量居民与街区，方便直接对比神态、特征还原度与清晰度。',
  },
  {
    id: 'hybrid_auto',
    name: 'D · Smart Hybrid + Sel-Out (Locked)',
    nameZh: 'D · 智能混合 + Sel-Out（正式方案）',
    tag: '100% auto outfits · 8 species archetypes',
    tagZh: '全服装自动兼容 · 8大物种五官模板',
    desc: 'Production Solution D pipeline from pixel-engine.js: strips internal outlines from kitcore.js, stamps species-aware symmetrical pixel faces & glasses, and adds one clean tinted Sel-Out outer silhouette pass.',
    descZh: '直接调用 pixel-engine.js 正式版 Solution D 管线：去除内部杂乱描边，精准覆盖 18 物种与人类对称像素五官/眼镜，外圈统一加 1px 色调匹配 Sel-Out 轮廓。',
  },
  {
    id: 'chibi_nes',
    name: 'A · Classic Chibi RPG',
    nameZh: 'A · 经典 RPG Q版 (12×20)',
    tag: '1×2 eyes · dark 1px outline',
    tagZh: '1×2 像素眼 · 统一深色外描边',
    desc: 'Hand-crafted pixel paper-doll (EarthBound / Stardew vibe). No internal outline clutter, symmetrical 1×2 eyes, crisp 1px outer silhouette.',
    descZh: '手工像素纸娃娃（类似地球冒险/星露谷）。内部无杂乱黑线、对称 1×2 像素眼、外圈统一 1px 清晰轮廓。',
  },
  {
    id: 'deluxe_selout',
    name: 'B · Expressive Deluxe + Sel-Out',
    nameZh: 'B · 精致大头 + 彩色外描边 (14×22)',
    tag: '2×2 shiny eyes · tinted sel-out',
    tagZh: '2×2 高光眼 · 色调匹配描边',
    desc: 'Slightly larger chibi head with 2×2 eyes (white sparkle glint) and selective tinted outlines (sel-out) for maximum facial charm.',
    descZh: '稍大一点的头部比例，带白色高光的 2×2 灵动眼睛，外描边按部位自动匹配深色 NES 色阶（Sel-Out），表情最生动。',
  },
  {
    id: 'mini_8bit',
    name: 'C · 1987 NES Mini',
    nameZh: 'C · 经典红白机迷你 (10×16)',
    tag: '1×1 dot eyes · compact silhouette',
    tagZh: '1×1 点状眼 · 紧凑复古比例',
    desc: 'Authentic Famicom/NES proportions (Dragon Quest / River City Ransom vibe). Compact, bold, ultra-readable at tile scale.',
    descZh: '纯正红白机比例（类似勇者斗恶龙/热血物语）。小巧利落、像素极简，放在 32×16 街区里完全不挡建筑。',
  },
  {
    id: 'raw_vector_px',
    name: 'Ref · Old Auto-Rasterized',
    nameZh: '对照 · 旧版直接光栅化',
    tag: 'Before fix (for A/B)',
    tagZh: '改进前效果（对照参考）',
    desc: 'Original direct vector-to-pixel rasterization with internal outlines intact.',
    descZh: '之前直接把矢量原语光栅化的结果，用于直观对比改进幅度。',
  },
];

// ---------- NES Color Resolution & 2-tone Ramp Helper ----------
function hexToRgb(h) {
  let s = (h || '#000000').trim();
  if (s[0] === '#') s = s.slice(1);
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  const n = parseInt(s, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function distSq(r1, g1, b1, r2, g2, b2) {
  const rm = (r1 + r2) >> 1, dr = r1 - r2, dg = g1 - g2, db = b1 - b2;
  return (((512 + rm) * dr * dr) >> 8) + 4 * dg * dg + (((767 - rm) * db * db) >> 8);
}
function snapRgb(rgb, pal, mono) {
  if (mono || pal.forceLuma) {
    const ramp = mono ? pal.monoRgb : pal.rgb;
    const luma = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
    const t = Math.max(0, Math.min(1, (luma - 0.12) / 0.82)) * (ramp.length - 1);
    return ramp[Math.max(0, Math.min(ramp.length - 1, Math.round(t)))];
  }
  let best = pal.rgb[0], bd = Infinity;
  for (let i = 0; i < pal.rgb.length; i++) {
    const c = pal.rgb[i], d = distSq(rgb[0], rgb[1], rgb[2], c[0], c[1], c[2]);
    if (d < bd) { bd = d; best = c; }
  }
  return best;
}
function darken(rgb, f) {
  return [Math.max(0, Math.round(rgb[0] * f)), Math.max(0, Math.round(rgb[1] * f)), Math.max(0, Math.round(rgb[2] * f))];
}
function lighten(rgb, t) {
  return [
    Math.min(255, Math.round(rgb[0] + (255 - rgb[0]) * t)),
    Math.min(255, Math.round(rgb[1] + (255 - rgb[1]) * t)),
    Math.min(255, Math.round(rgb[2] + (255 - rgb[2]) * t)),
  ];
}

function resolveTokens(o, pal) {
  const mono = o.online === false;
  const sp = o.species && o.species !== 'human' ? (SPECIES[o.species] || SPECIES.cat) : null;
  const T = OFT[o.outfit] || OFT['T-shirt'];
  const ocHex = OUTCOL[o.color] || OUTCOL.Coral;
  const skinHex = SKIN[o.skin] || SKIN.Warm;
  const hairHex = HAIRCOL[o.hairColor] || HAIRCOL.Brown;

  const snap = h => snapRgb(typeof h === 'string' ? hexToRgb(h) : h, pal, mono);
  const shd = (rgb, f) => {
    const s = snap(darken(rgb, f || 0.72));
    if (!mono && s[0] === rgb[0] && s[1] === rgb[1] && s[2] === rgb[2]) return snap(darken(rgb, 0.52));
    return s;
  };

  let baseRgb, ltRgb, dkRgb, chinRgb;
  if (sp) {
    const F = furSet(o, sp);
    baseRgb = snap(F.base);
    ltRgb = snap(F.lt);
    dkRgb = snap(F.dk);
    chinRgb = shd(baseRgb, 0.74);
  } else {
    if (!mono && pal.id === 'nes') {
      const nesSkin = (global.PixelArt && global.PixelArt.NES_SKIN && global.PixelArt.NES_SKIN[o.skin || 'Warm']) || { base: '#FCC898', hi: '#E8D888', shd: '#E87414' };
      baseRgb = hexToRgb(nesSkin.base);
      ltRgb = hexToRgb(nesSkin.hi);
      dkRgb = hexToRgb(nesSkin.shd);
      chinRgb = dkRgb;
    } else {
      baseRgb = snap(skinHex);
      ltRgb = snap(lighten(hexToRgb(skinHex), 0.35));
      dkRgb = shd(baseRgb, 0.78);
      chinRgb = dkRgb;
    }
  }

  const hairRgb = snap(hairHex);
  const hairShd = shd(hairRgb, 0.68);
  const ocRgb = snap(ocHex);
  const ocShd = shd(ocRgb, 0.7);
  const topHex = T.top === 'C' ? ocHex : T.top;
  const topRgb = snap(topHex);
  const topShd = shd(topRgb, 0.76);
  const pantsHex = T.pants === 'C' ? ocHex : (T.pants || '#48567A');
  const pantsRgb = T.bare ? baseRgb : snap(pantsHex);
  const pantsShd = shd(pantsRgb, 0.72);
  const shoeRgb = snap(T.shoe || (sp && sp.feet ? sp.feet : '#3B2F45'));
  const whiteRgb = mono ? pal.monoRgb[pal.monoRgb.length - 1] : snap('#ECEEEC');
  const inkRgb = mono ? pal.monoRgb[0] : pal.inkRgb;
  const blushRgb = mono ? pal.monoRgb[2] : snap('#FCB4DC');
  const noseRgb = mono ? pal.monoRgb[1] : snap(sp && sp.nose === 'tri' && !sp.wool ? '#F84CB0' : sp && (sp.nose === 'beak' || sp.nose === 'bill') ? '#E87414' : '#0F0F0F');
  const goldRgb = mono ? pal.monoRgb[2] : snap('#E8D888');
  const redRgb = mono ? pal.monoRgb[1] : snap('#FC5854');
  const greenRgb = mono ? pal.monoRgb[1] : snap('#1CB45C');

  if (mono) {
    baseRgb = pal.monoRgb[Math.min(3, Math.max(2, pal.monoRgb.indexOf(baseRgb)))];
    dkRgb = pal.monoRgb[1];
    ltRgb = pal.monoRgb[3];
  }

  return {
    S: baseRgb, s: chinRgb, L: ltRgb, D: dkRgb,
    H: hairRgb, h: hairShd,
    C: ocRgb, c: ocShd,
    T: topRgb, t: topShd,
    P: pantsRgb, p: pantsShd,
    B: shoeRgb,
    E: inkRgb,
    W: whiteRgb,
    K: blushRgb,
    N: noseRgb,
    G: goldRgb,
    R: redRgb,
    V: greenRgb,
    F: inkRgb,
    _mono: mono,
    _sp: sp,
    _T: T,
  };
}

function createGrid(w, h) {
  const cells = new Array(w * h).fill(null);
  return {
    w, h, cells,
    set(x, y, rgb) {
      if (!rgb || x < 0 || y < 0 || x >= w || y >= h) return;
      cells[y * w + x] = rgb;
    },
    get(x, y) {
      if (x < 0 || y < 0 || x >= w || y >= h) return null;
      return cells[y * w + x];
    },
    stamp(ox, oy, rows, tok) {
      for (let r = 0; r < rows.length; r++) {
        const line = rows[r];
        for (let c = 0; c < line.length; c++) {
          const ch = line[c];
          if (ch === '.' || ch === ' ') continue;
          const col = tok[ch];
          if (col) this.set(ox + c, oy + r, col);
        }
      }
    },
    applyOutline(mode, pal, mono) {
      const toOutline = [];
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (cells[y * w + x]) continue;
          let darkest = null, minL = Infinity;
          for (const [dx, dy] of dirs) {
            const nb = this.get(x + dx, y + dy);
            if (nb) {
              const l = nb[0] * 0.299 + nb[1] * 0.587 + nb[2] * 0.114;
              if (l < minL) { minL = l; darkest = nb; }
            }
          }
          if (!darkest) continue;
          let outCol;
          if (mode === 'selout' && !mono && !pal.forceLuma) {
            outCol = snapRgb(darken(darkest, 0.38), pal, false);
            const ol = outCol[0] * 0.299 + outCol[1] * 0.587 + outCol[2] * 0.114;
            if (ol > 120) outCol = pal.id === 'nes' ? [84, 84, 84] : snapRgb([68, 64, 82], pal, false);
          } else {
            outCol = mono ? pal.monoRgb[0] : pal.inkRgb;
          }
          toOutline.push([x, y, outCol]);
        }
      }
      for (const [x, y, col] of toOutline) cells[y * w + x] = col;
    },
  };
}

function blitGridToPixelCtx(pctx, grid, cx, cy, anchorX, anchorY, shadowRx, shadowRy, pal, mono) {
  global.PixelArt.blitSpriteToPixelCtx(pctx, { grid, anchorX, anchorY, shadowRx, shadowRy }, cx, cy, pal, mono);
}

// ========================================================================
// STYLE A: Classic Chibi RPG (12x20 inner, 14x22 w/ outline, 1x2 eyes)
// ========================================================================
function buildChibiNes(o, pal) {
  const tok = resolveTokens(o, pal);
  const sp = tok._sp, T = tok._T;
  const kid = o.age === 'Kid';
  const g = createGrid(18, 28);
  const cx = 9;
  const footY = 25;
  const bodyY = kid ? 18 : 16;
  const headY = kid ? 10 : 8;

  if (o.acc === 'Backpack') g.stamp(cx - 5, bodyY, ['cc......cc', 'cc......cc', 'cc......cc', '.c......c.'], tok);
  if (sp) {
    if (sp.tail === 'long') g.stamp(cx + 3, bodyY + 1, ['...S', '..SS', '.SS.', 'SS..'], tok);
    else if (sp.tail === 'ring') g.stamp(cx + 3, bodyY + 1, ['..SD', '.DS.', 'SD..', 'D...'], tok);
    else if (sp.tail === 'bushy') g.stamp(cx + 3, bodyY + 1, ['..LS', '.SS.', 'SS..'], tok);
    else if (sp.tail === 'curl' || sp.tail === 'puff') g.stamp(cx + 3, bodyY + 3, ['.LL', 'LL.'], tok);
  } else {
    if (o.hair === 'Long') g.stamp(cx - 5, headY + 4, ['H........H', 'H........H', 'h........h', 'h........h', 'h........h'], tok);
    if (o.hair === 'Twin tails') g.stamp(cx - 6, headY + 4, ['HH........HH', 'Hh........hH', 'Hh........hH', '.h........h.'], tok);
    if (o.hair === 'Ponytail') g.stamp(cx + 4, headY + 3, ['HH.', '.Hh', '.hh'], tok);
  }

  if (!kid) g.stamp(cx - 3, footY - 3, ['PP..PP', 'pp..pp', 'BB..BB'], tok);
  else g.stamp(cx - 3, footY - 2, ['PP..PP', 'BB..BB'], tok);

  const slv = T.sleeve === 'skin' ? 'S' : ['Overalls', 'Apron', 'School uniform'].includes(o.outfit) ? 'W' : 'T';
  const torsoRows = T.shape === 'dress' ? [
    '.' + slv + 'TTTT' + slv + '.',
    slv + slv + 'TTTT' + slv + slv,
    'S.TTTT.S',
    '.TTTTTT.',
    '.tttttt.',
    '.tt..tt.',
  ] : [
    '.' + slv + 'TTTT' + slv + '.',
    slv + slv + 'TTTT' + slv + slv,
    'S.TTTT.S',
    'S.tttt.S',
    '..pppp..',
  ];
  g.stamp(cx - 4, bodyY, torsoRows, tok);

  if (o.outfit === 'Apron') g.stamp(cx - 2, bodyY + 1, ['CCCC', 'CCCC', 'CCCC', 'cccc'], tok);
  else if (o.outfit === 'Hoodie') g.stamp(cx - 2, bodyY, ['TWTW', 'TTTT', 'cccc'], tok);
  else if (o.outfit === 'Sweater') g.stamp(cx - 2, bodyY + 1, ['WWWW', 'TTTT', 'WWWW'], tok);
  else if (o.outfit === 'Overalls') g.stamp(cx - 2, bodyY, ['P..P', 'PPPP', 'PPPP', 'pppp'], tok);
  else if (o.outfit === 'Construction') g.stamp(cx - 2, bodyY, ['GTTG', 'GTTG', 'GGGG', 't..t'], tok);
  else if (o.outfit === 'Suit') g.stamp(cx - 2, bodyY, ['TWWT', 'TCRT', 'TTCT'], tok);
  else if (o.outfit === 'School uniform') g.stamp(cx - 2, bodyY, ['PPPP', 'WCCW', 'PPPP', 'pppp'], tok);

  if (o.acc === 'Scarf') g.stamp(cx - 3, bodyY - 1, ['RRRRRR', '....RR'], tok);
  if (o.acc === 'Bell collar') g.stamp(cx - 3, bodyY - 1, ['RRRRRR', '..GG..'], tok);
  if (o.acc === 'Bandana') g.stamp(cx - 3, bodyY - 1, ['RRRRRR', '.RRRR.', '..RR..'], tok);

  if (!sp) {
    g.stamp(cx - 5, headY, [
      '..SSSSSS..', '.SSSSSSSS.', '.SSSSSSSS.', '.SSESSSES.', '.SSESSSES.', '.SKSSSSKS.', '..SSSSSS..', '...SSSS...',
    ], tok);
    if (o.hair === 'Bun') {
      g.stamp(cx - 2, headY - 3, ['.HH.', 'HHHH', 'hhhh'], tok);
      g.stamp(cx - 5, headY - 1, ['..HHHHHH..', '.HHHHHHHH.', '.HHhhHHHH.', '.H......H.'], tok);
    } else if (o.hair === 'Spiky') {
      g.stamp(cx - 5, headY - 3, ['..H..H.H..', '.HH.HHHH..', '.HHHHHHHH.', 'HHHhhHHHHH', '.H......H.'], tok);
    } else if (o.hair === 'Twin tails' || o.hair === 'Bob' || o.hair === 'Long') {
      g.stamp(cx - 5, headY - 1, ['..HHHHHH..', '.HHHHHHHH.', 'HHHhhhhHHH', 'H........H', 'H........H'], tok);
    } else if (o.hair === 'Curly' || o.hair === 'Afro') {
      g.stamp(cx - 6, headY - 2, ['..HHHHHHHH..', '.HHHHHHHHHH.', '.HHhhhhhhHH.', '.H........H.'], tok);
    } else if (o.hair !== 'Bald') {
      g.stamp(cx - 5, headY - 1, ['..HHHHHH..', '.HHHHHHHH.', '.HHhhhhHH.', '.H......H.'], tok);
    }
  } else {
    const sid = sp.id;
    g.stamp(cx - 5, headY, [
      '..SSSSSS..', '.SSSSSSSS.', '.SSSSSSSS.', '.SSESSSES.', '.SSESSSES.', '.SSLLLLSS.', '..SLLLLS..', '...SSSS...',
    ], tok);
    if (sid === 'cat') {
      g.stamp(cx - 5, headY - 3, ['.S......S.', 'SSK....KSS', 'SSS....SSS'], tok);
      g.stamp(cx - 2, headY + 5, ['.NN.', 'LLLL'], tok);
      g.stamp(cx - 5, headY + 5, ['s........s'], tok);
    } else if (sid === 'rabbit') {
      g.stamp(cx - 4, headY - 5, ['.S....S.', 'SS....SS', 'SK....KS', 'SK....KS', 'SS....SS'], tok);
      g.stamp(cx - 2, headY + 5, ['.NN.', 'WWWW'], tok);
      g.stamp(cx - 4, headY + 5, ['K......K'], tok);
    } else if (sid === 'raccoon') {
      g.stamp(cx - 5, headY - 2, ['.DD....DD.', 'DDS....SDD'], tok);
      g.stamp(cx - 5, headY + 3, ['.DDEDDEDD.', '.DDEDDEDD.', '.SSLLLLSS.', '..SLNNLS..'], tok);
    } else if (sid === 'dog' || sid === 'fox') {
      g.stamp(cx - 5, headY - 3, ['.D......D.', 'SSK....KSS', 'SSS....SSS'], tok);
      g.stamp(cx - 3, headY + 4, ['.L....L.', 'LLLLLLLL', '.LLNNLL.'], tok);
    } else if (sid === 'bear' || sid === 'panda') {
      const ec = sid === 'panda' ? 'D' : 'S';
      g.stamp(cx - 5, headY - 2, ['.' + ec + ec + '....' + ec + ec + '.', ec + ec + ec + '....' + ec + ec + ec], tok);
      if (sid === 'panda') g.stamp(cx - 5, headY + 3, ['.DDE..EDD.', '.DDE..EDD.', '.SSLLLLSS.', '..SLNNLS..'], tok);
      else g.stamp(cx - 2, headY + 5, ['.NN.', 'LLLL'], tok);
    } else if (sid === 'frog') {
      g.stamp(cx - 4, headY - 2, ['SWW..WWS', 'SWE..EWS'], tok);
      g.stamp(cx - 5, headY + 3, ['.SSSSSSSS.', '.SSSSSSSS.', '.SKssssKS.'], tok);
    } else {
      g.stamp(cx - 5, headY - 2, ['.SS....SS.', 'SSK....KSS'], tok);
      g.stamp(cx - 2, headY + 5, ['.NN.', 'LLLL'], tok);
    }
  }

  if (T.hat === 'hard') g.stamp(cx - 5, headY - 2, ['..GGGGGG..', '.GGGGGGGG.', 'GGGGGGGGGG'], tok);
  else if (T.hat === 'chef') g.stamp(cx - 4, headY - 4, ['.WWWWWW.', 'WWWWWWWW', 'WWWWWWWW', '.wwwwww.'], tok);
  else if (o.acc === 'Cap') g.stamp(cx - 5, headY - 2, ['..CCCCCC..', '.CCCCCCCC.', 'ccccccCCC.'], tok);
  if (o.acc === 'Headphones') g.stamp(cx - 6, headY - 1, ['..FFFFFFFF..', '.F........F.', 'F..........F', 'C..........C', 'C..........C', 'c..........c'], tok);
  if (o.acc === 'Flower crown') g.stamp(cx - 5, headY - 1, ['.K.G.W.K..', 'V.V.V.V.V.'], tok);
  if (o.acc === 'Glasses') g.stamp(cx - 4, headY + 3, ['FFF..FFF', 'FEF..FEF', 'FFFFFFFF'], tok);

  g.applyOutline('dark', pal, tok._mono);
  return { grid: g, anchorX: cx, anchorY: footY, shadowRx: 5, shadowRy: 2 };
}

// ========================================================================
// STYLE B: Expressive Deluxe + Sel-Out (14x22 inner, 2x2 shiny eyes!)
// ========================================================================
function buildDeluxeSelout(o, pal) {
  const tok = resolveTokens(o, pal);
  const sp = tok._sp, T = tok._T;
  const kid = o.age === 'Kid';
  const g = createGrid(20, 30);
  const cx = 10;
  const footY = 27;
  const bodyY = kid ? 20 : 18;
  const headY = kid ? 10 : 8;

  if (sp) {
    if (sp.tail === 'long') g.stamp(cx + 4, bodyY + 1, ['...S', '..SS', '.SS.', 'SS..'], tok);
    else if (sp.tail === 'ring') g.stamp(cx + 4, bodyY + 1, ['..SD', '.DS.', 'SD..', 'DS..'], tok);
    else if (sp.tail === 'puff' || sp.tail === 'curl') g.stamp(cx + 4, bodyY + 3, ['.LL', 'LLL', '.LL'], tok);
  } else {
    if (o.hair === 'Long') g.stamp(cx - 6, headY + 4, ['H..........H', 'H..........H', 'h..........h', 'h..........h', 'h..........h', 'h..........h'], tok);
    if (o.hair === 'Twin tails') g.stamp(cx - 7, headY + 4, ['HH..........HH', 'Hh..........hH', 'Hh..........hH', 'hh..........hh', '.h..........h.'], tok);
  }

  g.stamp(cx - 3, footY - 3, ['PP..PP', 'pp..pp', 'BB..BB'], tok);

  const slv = T.sleeve === 'skin' ? 'S' : ['Overalls', 'Apron', 'School uniform'].includes(o.outfit) ? 'W' : 'T';
  const torsoRows = T.shape === 'dress' ? [
    '.' + slv + 'TTTTTT' + slv + '.',
    slv + slv + 'TTTTTT' + slv + slv,
    'S.TTTTTT.S',
    '.TTTTTTTT.',
    '.tttttttt.',
    '.ttt..ttt.',
  ] : [
    '.' + slv + 'TTTTTT' + slv + '.',
    slv + slv + 'TTTTTT' + slv + slv,
    'S.TTTTTT.S',
    'S.tttttt.S',
    '..pppppp..',
  ];
  g.stamp(cx - 5, bodyY, torsoRows, tok);

  if (o.outfit === 'Apron') g.stamp(cx - 3, bodyY + 1, ['CCCCCC', 'CCCCCC', 'CCCCCC', 'cccccc'], tok);
  else if (o.outfit === 'Hoodie') g.stamp(cx - 3, bodyY, ['TWTWWT', 'TTTTTT', '.cccc.'], tok);
  else if (o.outfit === 'Sweater') g.stamp(cx - 3, bodyY + 1, ['WWWWWW', 'TTTTTT', 'WWWWWW'], tok);
  else if (o.outfit === 'Construction') g.stamp(cx - 3, bodyY, ['GTTTTG', 'GTTTTG', 'GGGGGG', 'tt..tt'], tok);
  else if (o.outfit === 'Overalls') g.stamp(cx - 3, bodyY, ['P....P', 'PPPPPP', 'PPPPPP', 'pppppp'], tok);

  if (o.acc === 'Scarf') g.stamp(cx - 4, bodyY - 1, ['RRRRRRRR', '.....RR.'], tok);
  if (o.acc === 'Bell collar') g.stamp(cx - 3, bodyY - 1, ['RRRRRR', '..GG..'], tok);

  if (!sp) {
    g.stamp(cx - 6, headY, [
      '..SSSSSSSS..', '.SSSSSSSSSS.', '.SSSSSSSSSS.', '.SWESSSSEWS.', '.SWESSSSEWS.', '.SKSSSSSSKS.', '.SSSSSSSSSS.', '..SSSSSSSS..', '...SSSSSS...',
    ], tok);
    if (o.hair === 'Bun') {
      g.stamp(cx - 2, headY - 3, ['.HH.', 'HHHH', 'hhhh'], tok);
      g.stamp(cx - 6, headY - 1, ['..HHHHHHHH..', '.HHHHHHHHHH.', '.HHHhHHhHHH.', '.HH......HH.', '.H........H.'], tok);
    } else if (o.hair === 'Spiky') {
      g.stamp(cx - 6, headY - 3, ['..H..HH..H..', '.HHH.HHH.H..', '.HHHHHHHHHH.', 'HHHhhHHhhHHH', '.H........H.'], tok);
    } else if (o.hair === 'Twin tails' || o.hair === 'Bob' || o.hair === 'Long') {
      g.stamp(cx - 6, headY - 1, ['..HHHHHHHH..', '.HHHHHHHHHH.', 'HHHhhhhhhHHH', 'HH........HH', 'H..........H'], tok);
    } else if (o.hair !== 'Bald') {
      g.stamp(cx - 6, headY - 1, ['..HHHHHHHH..', '.HHHHHHHHHH.', '.HHhhhhhhHH.', '.H........H.'], tok);
    }
  } else {
    const sid = sp.id;
    g.stamp(cx - 6, headY, [
      '..SSSSSSSS..', '.SSSSSSSSSS.', '.SSSSSSSSSS.', '.SWESSSSEWS.', '.SSESSSSESS.', '.SSSLLLLSSS.', '.SSLLLLLLSS.', '..SSSSSSSS..', '...SSSSSS...',
    ], tok);
    if (sid === 'cat') {
      g.stamp(cx - 6, headY - 3, ['.S........S.', 'SSK......KSS', 'SSKS....SKSS'], tok);
      g.stamp(cx - 2, headY + 5, ['.NN.', 'LLLL'], tok);
      g.stamp(cx - 6, headY + 5, ['s..........s'], tok);
    } else if (sid === 'rabbit') {
      g.stamp(cx - 5, headY - 6, ['.SS....SS.', 'SSK....KSS', 'SSK....KSS', 'SSK....KSS', 'SSK....KSS', 'SSS....SSS'], tok);
      g.stamp(cx - 2, headY + 5, ['.NN.', 'WWWW'], tok);
      g.stamp(cx - 5, headY + 5, ['K........K'], tok);
    } else if (sid === 'raccoon') {
      g.stamp(cx - 6, headY - 2, ['.DD......DD.', 'DDSL....LSDD'], tok);
      g.stamp(cx - 6, headY + 3, ['.DWEDDDDEWD.', '.DDEDDDDEDD.', '.SSSLLLLSSS.', '..SLLNNLLS..'], tok);
    } else if (sid === 'frog') {
      g.stamp(cx - 5, headY - 2, ['SWWW..WWWS', 'SWEE..EEWS'], tok);
      g.stamp(cx - 6, headY + 3, ['.SSSSSSSSSS.', '.SSSSSSSSSS.', '.SKssssssKS.'], tok);
    } else {
      g.stamp(cx - 6, headY - 2, ['.SS......SS.', 'SSK......KSS'], tok);
      g.stamp(cx - 2, headY + 5, ['.NN.', 'LLLL'], tok);
    }
  }

  if (T.hat === 'hard') g.stamp(cx - 6, headY - 2, ['..GGGGGGGG..', '.GGGGGGGGGG.', 'GGGGGGGGGGGG'], tok);
  if (o.acc === 'Headphones') g.stamp(cx - 7, headY - 1, ['..FFFFFFFFFF..', '.F..........F.', 'F............F', 'CC..........CC', 'CC..........CC', 'cc..........cc'], tok);
  if (o.acc === 'Flower crown') g.stamp(cx - 5, headY - 1, ['.K.W.G.K.W', 'V.V.V.V.V.'], tok);

  g.applyOutline('selout', pal, tok._mono);
  return { grid: g, anchorX: cx, anchorY: footY, shadowRx: 6, shadowRy: 2 };
}

// ========================================================================
// STYLE C: Authentic 1987 NES Mini (10x16 inner, 1x1 crisp dot eyes!)
// ========================================================================
function buildMini8bit(o, pal) {
  const tok = resolveTokens(o, pal);
  const sp = tok._sp, T = tok._T;
  const g = createGrid(16, 24);
  const cx = 8;
  const footY = 21;
  const bodyY = 14;
  const headY = 7;

  if (sp && (sp.tail === 'long' || sp.tail === 'ring')) g.stamp(cx + 3, bodyY + 1, ['.S', 'SD', 'S.'], tok);
  if (!sp && o.hair === 'Twin tails') g.stamp(cx - 5, headY + 3, ['H........H', 'h........h', 'h........h'], tok);

  g.stamp(cx - 2, footY - 2, ['P..P', 'B..B'], tok);

  const slv = T.sleeve === 'skin' ? 'S' : ['Overalls', 'Apron'].includes(o.outfit) ? 'W' : 'T';
  g.stamp(cx - 4, bodyY, [
    '.' + slv + 'TTTT' + slv + '.',
    slv + 'TTTTTT' + slv,
    'S.TTTT.S',
    '..tttt..',
    '..pppp..',
  ], tok);
  if (o.outfit === 'Apron') g.stamp(cx - 2, bodyY + 1, ['CCCC', 'CCCC', 'cccc'], tok);
  else if (o.outfit === 'Dress') g.stamp(cx - 3, bodyY + 3, ['TTTTTT', 'tttttt'], tok);
  else if (o.outfit === 'Construction') g.stamp(cx - 2, bodyY, ['GTTG', 'GGGG'], tok);
  else if (o.outfit === 'Sweater') g.stamp(cx - 2, bodyY + 1, ['WWWW', 'TTTT'], tok);
  if (o.acc === 'Scarf' || o.acc === 'Bell collar') g.stamp(cx - 2, bodyY, ['RRRR'], tok);
  if (o.acc === 'Bell collar') { g.set(cx - 1, bodyY + 1, tok.G); g.set(cx, bodyY + 1, tok.G); }

  if (!sp) {
    g.stamp(cx - 4, headY, [
      '.SSSSSS.', 'SSSSSSSS', 'SSSSSSSS', 'SSSSSSSS', 'SSESSSES', 'SKSSSSKS', '.SSSSSS.',
    ], tok);
    if (o.hair === 'Bun') {
      g.stamp(cx - 1, headY - 2, ['HH', 'hh'], tok);
      g.stamp(cx - 4, headY - 1, ['.HHHHHH.', 'HHHHHHHH', 'HH....HH'], tok);
    } else if (o.hair === 'Spiky') {
      g.stamp(cx - 4, headY - 2, ['.H.HH.H.', 'HHHHHHHH', 'H......H'], tok);
    } else if (o.hair !== 'Bald') {
      g.stamp(cx - 4, headY - 1, ['.HHHHHH.', 'HHHHHHHH', 'H......H'], tok);
    }
  } else {
    const sid = sp.id;
    g.stamp(cx - 4, headY, [
      '.SSSSSS.', 'SSSSSSSS', 'SSSSSSSS', 'SSESSSES', 'SSLLLLSS', '.SLLLLS.', '..ssss..',
    ], tok);
    if (sid === 'cat') {
      g.stamp(cx - 4, headY - 2, ['S......S', 'SK....KS'], tok);
      g.stamp(cx - 1, headY + 4, ['NN'], tok);
    } else if (sid === 'rabbit') {
      g.stamp(cx - 3, headY - 4, ['S....S', 'SK..KS', 'SK..KS', 'SS..SS'], tok);
      g.stamp(cx - 1, headY + 4, ['NN'], tok);
    } else if (sid === 'raccoon') {
      g.stamp(cx - 4, headY - 1, ['DD....DD'], tok);
      g.stamp(cx - 4, headY + 3, ['DDEDDEDD', 'SSLLLLSS'], tok);
      g.stamp(cx - 1, headY + 4, ['NN'], tok);
    } else {
      g.stamp(cx - 4, headY - 1, ['SS....SS'], tok);
      g.stamp(cx - 1, headY + 4, ['NN'], tok);
    }
  }

  if (T.hat === 'hard') g.stamp(cx - 4, headY - 2, ['.GGGGGG.', 'GGGGGGGG'], tok);
  if (o.acc === 'Headphones') g.stamp(cx - 5, headY - 1, ['.FFFFFFFF.', 'F........F', 'C........C', 'C........C'], tok);
  if (o.acc === 'Flower crown') g.stamp(cx - 4, headY - 1, ['.K.G.W.K', 'V.V.V.V.'], tok);

  g.applyOutline('dark', pal, tok._mono);
  return { grid: g, anchorX: cx, anchorY: footY, shadowRx: 4, shadowRy: 2 };
}

// ---------- Unified Entry Point ----------
function drawCitizen(pctx, o, cx, cy, styleId, scale) {
  const pal = pctx.getPalette ? pctx.getPalette() : global.PixelArt.PALETTES.nes;
  if (styleId === 'raw_vector_px') {
    global.PixelArt.drawPixelResident(pctx, o, cx, cy);
    return;
  }
  if (!styleId || styleId === 'hybrid_auto') {
    global.PixelArt.drawResident8Bit(pctx, o, cx, cy, scale || 0.5);
    return;
  }
  let res;
  if (styleId === 'chibi_nes') res = buildChibiNes(o, pal);
  else if (styleId === 'deluxe_selout') res = buildDeluxeSelout(o, pal);
  else if (styleId === 'mini_8bit') res = buildMini8bit(o, pal);
  else {
    global.PixelArt.drawResident8Bit(pctx, o, cx, cy, scale || 0.5);
    return;
  }

  blitGridToPixelCtx(pctx, res.grid, cx, cy, res.anchorX, res.anchorY, res.shadowRx, res.shadowRy, pal, o.online === false);
}

global.CitizenLab = {
  STYLES,
  drawCitizen,
};
})(typeof window !== 'undefined' ? window : globalThis);
