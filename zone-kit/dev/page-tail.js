// ---------- gallery ----------
const ZK = window.ZoneKit, LW = 180, LH = 150, cards = [];
const ZONE_NAMES = { mountains: ['Pine Mountains', 'Peaks, lifts and lookouts for the high ground.'], lake: ['Mirror Lake', 'Quiet things for the water and its shore.'], river: ['Silver River', 'Crossings and a mill along the river.'], seaside: ['Gull Bay', 'Harbor and beach life.'],
  desert: ['Sunset Desert', 'Red rock, dunes and the oasis.'], woods: ['Whisper Woods', 'Deep trees and things to find among them.'], farmland: ['Green Acres', 'Crops, animals and farm gear.'], park: ['Parks', 'Places to sit, play and listen.'],
  commercial: ['Commercial streets', 'Shops, signs and street life.'], residential: ['Residential', 'Homes and the small things around them.'], school: ['School and college', 'Fields, courts and the school run.'], hospital: ['Hospital', 'Emergency access and a calm corner.'],
  civic: ['Civic', 'Town landmarks and services.'], infrastructure: ['Infrastructure', 'Power, rail, buses, water and the airfield.'], industry: ['Industry', 'Workshops, yards and freight.'], forsale: ['Lots for sale', 'Empty lots and building work.'] };
function renderCard({ cv, e }) {
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  const x0 = -e.h * TW / 2, y0 = -e.H + (e.w + e.h) * TH / 4 - 6, x1 = e.w * TW / 2, y1 = (e.w + e.h) * TH / 2 + 4, sc = Math.min((LW - 24) / (x1 - x0), (LH - 22) / (y1 - y0), 2.4);
  const tx = LW / 2 - sc * (x0 + x1) / 2, ty = LH / 2 - sc * (y0 + y1) / 2 + 2; c.setTransform(2 * sc, 0, 0, 2 * sc, 2 * tx, 2 * ty);
  for (let j = 0; j < e.h; j++) for (let i = 0; i < e.w; i++) tile(c, e.g || 'grass', i, j);
  ZK.draw(c, e.id, 0, 0);
}
const nav = document.getElementById('zoneNav'), host = document.getElementById('zones');
Object.keys(ZK.zones).forEach(z => {
  const [title, note] = ZONE_NAMES[z] || [z, ''], sec = document.createElement('section'); sec.id = 'zone-' + z;
  const head = document.createElement('div'); head.className = 'sec-head'; const h2 = document.createElement('h2'); h2.textContent = title; const n = document.createElement('span'); n.className = 'count'; n.textContent = ZK.zones[z].length + ' pieces';
  head.append(h2, n); const p = document.createElement('p'); p.className = 'sec-note'; p.textContent = note; const grid = document.createElement('div'); grid.className = 'grid'; sec.append(head, p, grid); host.append(sec);
  const a = document.createElement('a'); a.href = '#zone-' + z; a.textContent = title; nav.append(a);
  ZK.zones[z].forEach(id => {
    const e = ZK.list.find(k => k.id === id), fig = document.createElement('figure'); fig.className = 'piece';
    const cv = document.createElement('canvas'); cv.width = LW * 2; cv.height = LH * 2; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', e.name);
    const cap = document.createElement('figcaption'), s = document.createElement('strong'); s.textContent = e.name; const cd = document.createElement('code'); cd.textContent = `${z}.${e.id} · ${e.w}×${e.h}`;
    cap.append(s, cd); fig.append(cv, cap); grid.append(fig); cards.push({ cv, e });
  });
});
function renderAll() { cards.forEach(renderCard); }
function setStyle(cartoon) { OUT = cartoon; document.getElementById('stCartoon').setAttribute('aria-pressed', String(cartoon)); document.getElementById('stClean').setAttribute('aria-pressed', String(!cartoon)); renderAll(); }
document.getElementById('stCartoon').addEventListener('click', () => setStyle(true));
document.getElementById('stClean').addEventListener('click', () => setStyle(false));
renderAll();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(renderAll);
})();
