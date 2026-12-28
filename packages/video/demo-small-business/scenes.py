"""Builds the demo video's scene stills (16:9 and 9:16) from JantaHR's real screenshots of the seeded demo company."""
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
R = '/home/user/jantahr/packages'
F600 = f'{R}/video/public/fonts/Inter_600SemiBold.ttf'
F400 = f'{R}/video/public/fonts/Inter_400Regular.ttf'
BG, INK, SUB, BLUE = (244, 246, 251), (18, 26, 51), (90, 99, 128), (35, 80, 232)
ICON = f'{R}/frontend/public/icons/icon-512.png'
web = lambda n: f'{R}/video/public/web/{n}.webp'
phone = lambda n: f'{R}/video/public/phone/{n}.webp'
CROP = {'hook': (0.16, 0.05, 0.66, 0.62), 'payroll': (0.0, 0.08, 0.5, 0.75), 'calendar': (0.0, 0.08, 0.5, 0.8)}
SCENES = [
  ('hook', 'Paying salaries shouldn\u2019t take your weekend', 'Payroll and HR for small Indian businesses', [f'{R}/frontend/public/marketing/overview.webp']),
  ('payroll', 'PF, ESI, PT and TDS, worked out', 'For every employee, every month', [web('hr-payroll-run')]),
  ('payslips', 'Payslips on your team\u2019s phones', 'The moment you approve the run', [phone('employee-payslips')]),
  ('app', 'Check in and leave, from the phone', 'You approve requests in seconds', [phone('employee-home'), phone('manager-approvals')]),
  ('calendar', 'Every deadline on one calendar', 'Salary, TDS, PF and ESI, so nothing slips', [web('hr-compliance')]),
  ('price', None, None, []),
  ('cta', None, None, []),
]

def font(path, size): return ImageFont.truetype(path, size)

def shadowed(canvas, img, xy, radius):
    mask = Image.new('L', img.size, 0); ImageDraw.Draw(mask).rounded_rectangle([0, 0, *img.size], radius, fill=255)
    sh = Image.new('RGBA', (img.size[0] + 80, img.size[1] + 80), (0, 0, 0, 0))
    ImageDraw.Draw(sh).rounded_rectangle([40, 48, 40 + img.size[0], 48 + img.size[1]], radius, fill=(18, 26, 51, 60))
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(22)), (xy[0] - 40, xy[1] - 40))
    canvas.paste(img.convert('RGB'), xy, mask)

def wrap(draw, text, f, width):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if draw.textlength(t, font=f) <= width: cur = t
        else: lines.append(cur); cur = w
    return lines + [cur]

def text_block(d, lines, f, x_center, y, fill, gap):
    for ln in lines:
        w = d.textlength(ln, font=f); d.text((x_center - w / 2, y), ln, font=f, fill=fill); y += f.size + gap
    return y

def card(W, H, title_lines, sub_lines, big=False):
    c = Image.new('RGBA', (W, H), BG + (255,)); d = ImageDraw.Draw(c)
    icon = Image.open(ICON).convert('RGBA').resize((140, 140))
    total = 140 + 60 + len(title_lines) * 110 + 40 + len(sub_lines) * 70
    y = (H - total) // 2
    c.alpha_composite(icon, ((W - 140) // 2, y)); y += 200
    y = text_block(d, title_lines, font(F600, 96 if W > H else 88), W / 2, y, INK, 14) + 30
    text_block(d, sub_lines, font(F400, 54), W / 2, y, BLUE if big else SUB, 16)
    return c

def scene(W, H, key, title, sub, shots):
    if key == 'price':
        return card(W, H, ['Payroll free for', 'up to 10 employees'], ['Bigger teams from \u20b949 per employee', 'a month, billed yearly'])
    if key == 'cta':
        return card(W, H, ['We set it up', 'for you, free'] if W < H else ['We set it up for you, free'], ['jantahr.devshipit.com'], big=True)
    c = Image.new('RGBA', (W, H), BG + (255,)); d = ImageDraw.Draw(c)
    landscape = W > H
    tf, sf = font(F600, 76 if landscape else 84), font(F400, 44 if landscape else 50)
    tl = wrap(d, title, tf, W - 160); sl = wrap(d, sub, sf, W - 160)
    y = 70 if landscape else 150
    y = text_block(d, tl, tf, W / 2, y, INK, 10) + 6
    y = text_block(d, sl, sf, W / 2, y, SUB, 10) + (50 if landscape else 90)
    room_w, room_h = W - (200 if landscape else 120), H - y - (60 if landscape else 160)
    imgs = [Image.open(s).convert('RGB') for s in shots]
    if not landscape:
        # a whole desktop screen is unreadable on a phone: show the part that carries the point
        imgs = [im.crop(tuple(int(v * (im.width if i % 2 == 0 else im.height)) for i, v in enumerate(CROP[key]))) if im.width > im.height and key in CROP else im for im in imgs]
    gap = 60
    # scale every shot to the same height, so a pair of phones sits side by side
    h = room_h
    widths = [im.width * h / im.height for im in imgs]
    total = sum(widths) + gap * (len(imgs) - 1)
    if total > room_w: h = h * room_w / total; widths = [w * room_w / total for w in widths]; total = room_w
    x = (W - total) / 2
    for im, w in zip(imgs, widths):
        im = im.resize((int(w), int(h)), Image.LANCZOS)
        shadowed(c, im, (int(x), int(y)), 28 if im.height > im.width else 18)
        x += w + gap
    return c

for W, H, tag in [(1920, 1080, '16x9'), (1080, 1920, '9x16')]:
    for i, (key, title, sub, shots) in enumerate(SCENES):
        scene(W, H, key, title, sub, shots).convert('RGB').save(f'/home/user/work/demo/s{i}-{key}-{tag}.png')
print('ok')
