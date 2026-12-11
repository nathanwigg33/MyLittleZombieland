"""Builds the logo + app icons for My Little Zombieland from the shared sprite sheet."""
import json, sys
from PIL import Image, ImageDraw
ROOT = sys.argv[1] if len(sys.argv) > 1 else 'public'
A = Image.open(f'{ROOT}/art/atlas.png').convert('RGBA'); M = json.load(open(f'{ROOT}/art/atlas.json'))
def fr(k, i=0):
    x, y, w, h, n = M['frames'][k][0]; return A.crop((x + i * w, y, x + i * w + w, y + h))
def lum(r, g, b): return .299 * r + .587 * g + .114 * b
def zombify(im, sk, sh, pa):
    im = im.copy(); px = im.load()
    for j in range(im.height):
        for i in range(im.width):
            r, g, b, a = px[i, j]
            if not a or (r < 40 and g < 40 and b < 50): continue
            if r >= 180 and 95 <= g <= 190 and 70 <= b <= 140 and r - b >= 60: l = lum(r, g, b); c = sk[0] if l >= 175 else sk[1] if l >= 138 else sk[2]
            elif r >= 150 and g < 70 and b < 85: c = sh[0] if r >= 200 else sh[1]
            elif b > r + 25 and r < 70 and b < 120: c = pa[0] if lum(r, g, b) >= 58 else pa[1]
            else: continue
            px[i, j] = (*c, a)
    return im
def recolor_hair(im, col):
    im = im.copy(); px = im.load()
    for j in range(im.height):
        for i in range(im.width):
            r, g, b, a = px[i, j]
            if a and not (r < 40 and g < 40 and b < 50) and not (r == 232 and g == 172): l = lum(r, g, b); px[i, j] = (*[int(c * (0.6 + l / 400)) for c in col], a)
    return im
def scene(S):
    c = Image.new('RGBA', (64, 64))
    d = ImageDraw.Draw(c)
    for y in range(64):   # dusk sky to grass
        t = y / 63; col = (int(40 + 60 * t), int(46 + 70 * t), int(70 - 20 * t)) if y < 40 else (78, 132, 64)
        d.line([(0, y), (63, y)], fill=col + (255,))
    d.ellipse([44, 6, 56, 18], fill=(250, 238, 190, 255)); d.ellipse([47, 5, 58, 16], fill=(49, 57, 67, 255))   # moon
    for x in range(-4, 70, 9): d.ellipse([x, 30, x + 14, 44], fill=(48, 92, 52, 255))
    d.rectangle([0, 40, 63, 63], fill=(84, 140, 66, 255)); d.rectangle([0, 40, 63, 41], fill=(66, 118, 54, 255))
    tent = fr('tent'); c.alpha_composite(tent, (4, 50 - tent.height))
    fire = fr('campfire'); c.alpha_composite(fire, (2, 58 - fire.height)); fl = fr('fire', 1); c.alpha_composite(fl, (2 + fire.width // 2 - fl.width // 2, 58 - fire.height - fl.height + 6))
    # fence along the front
    INK = (42, 30, 24, 255); WD = [(115, 62, 57, 255), (184, 111, 80, 255), (228, 166, 114, 255)]
    for x in range(0, 64, 8):
        d.rectangle([x + 2, 50, x + 5, 62], fill=INK); d.rectangle([x + 3, 51, x + 4, 62], fill=WD[1])
    for yy in (53, 57): d.rectangle([0, yy - 1, 63, yy + 1], fill=INK); d.line([(0, yy), (63, yy)], fill=WD[2])
    # a zombie peeking in
    body = zombify(fr('ch_body_walk', 2), [(150, 196, 122), (118, 162, 98), (88, 128, 76)], [(150, 84, 84), (108, 58, 62)], [(80, 74, 66), (56, 52, 46)])
    hair = recolor_hair(fr('ch_hair_mop_walk', 2), (90, 80, 70))
    z = Image.new('RGBA', body.size); z.alpha_composite(body); z.alpha_composite(hair); z = z.transpose(Image.FLIP_LEFT_RIGHT)
    c.alpha_composite(z, (64 - z.width - 2, 49 - z.height + 9))
    return c.resize((S, S), Image.NEAREST)
logo = scene(512)
mask = Image.new('L', (512, 512), 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, 511, 511], 64, fill=255)
out = Image.new('RGBA', (512, 512)); out.paste(logo, (0, 0), mask); out.save(f'{ROOT}/art/logo.png')
for n, s in [('icon-512.png', 512), ('icon-192.png', 192), ('apple-touch-icon.png', 180), ('favicon.png', 64)]:
    scene(s).convert('RGB').save(f'{ROOT}/{n}')
print('ok')
