import json, sys, re
from PIL import Image, ImageDraw, ImageFont
def rgb(c):
    m = re.match(r'rgb\((\d+),(\d+),(\d+)\)', c)
    if m: return tuple(int(v) for v in m.groups())
    c = c.lstrip('#'); return tuple(int(c[i:i+2], 16) for i in (0, 2, 4))
for path in sys.argv[1:]:
    d = json.load(open(path)); W, H = d['W'], d['H']
    img = Image.new('RGBA', (W, H), rgb(d['bg']) + (255,))
    try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 12)
    except Exception: font = None
    for it in d['items']:
        ox, oy = it['x'], it['y']
        for op in it['ops']:
            col = rgb(op['c']); a = int(255 * op.get('o', 1))
            if op['t'] == 't':
                dr = ImageDraw.Draw(img)
                try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', max(6, int(op['size'])))
                except Exception: f = None
                dr.text((ox + op['p'][0], oy + op['p'][1]), op['text'], fill=col + (255,), font=f, anchor='mm' if f else None); continue
            subs = [[(ox + s['p'][i], oy + s['p'][i+1]) for i in range(0, len(s['p']), 2)] + ([(ox + s['p'][0], oy + s['p'][1])] if s['z'] and op['t'] == 's' else []) for s in op['s'] if len(s['p']) >= 4]
            if not subs: continue
            xs = [p[0] for s in subs for p in s]; ys = [p[1] for s in subs for p in s]; pad = int(op.get('w', 0)) + 2
            x0, y0, x1, y1 = max(0, int(min(xs)) - pad), max(0, int(min(ys)) - pad), min(W, int(max(xs)) + pad + 1), min(H, int(max(ys)) + pad + 1)
            if x1 <= x0 or y1 <= y0: continue
            mask = Image.new('L', (x1 - x0, y1 - y0), 0); md = ImageDraw.Draw(mask)
            for k, s in enumerate(subs):
                q = [(px - x0, py - y0) for px, py in s]
                if op['t'] == 'f':
                    if len(q) >= 3: md.polygon(q, fill=0 if (op.get('eo') and k > 0) else a)
                else:
                    w = max(1, int(round(op['w']))); md.line(q, fill=a, width=w, joint='curve')
                    if w > 2:
                        for px, py in (q[0], q[-1]): md.ellipse([px - w/2, py - w/2, px + w/2, py + w/2], fill=a)
            img.paste(Image.new('RGBA', mask.size, col + (255,)), (x0, y0), mask)
    img.convert('RGB').save(path.replace('.json', '.png'))
    print(path)
