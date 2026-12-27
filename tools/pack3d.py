# Packs the rendered device frames into the pictures the Hub loads: python3 tools/pack3d.py <main views> <halfway views> <large stills>
import sys, os, json
from PIL import Image
src, half, big, out = *sys.argv[1:4], os.path.join(os.path.dirname(__file__), '..', 'public'); lim = {}
for k in sorted({f.rsplit('-', 1)[0] for f in os.listdir(src) if f.endswith('-off.png')}):
    try: A = [Image.open(p).convert('RGBA') for i in range(17) for p in ([f'{src}/{k}-{i:02d}.png'] + ([f'{half}/{k}-{i:02d}.png'] if i < 16 else []))]; H = Image.open(f'{big}/{k}-00.png').convert('RGBA')
    except FileNotFoundError: print('not finished', k); continue
    w, h = A[0].size; edge = lambda im: max(im.getchannel('A').crop(b).getextrema()[1] for b in ((0, 0, 1, im.height), (im.width - 1, 0, im.width, im.height), (0, 0, im.width, 1), (0, im.height - 1, im.width, im.height))) > 40
    lo, hi = 0, 32
    while lo < 14 and edge(A[lo]): lo += 1
    while hi > 18 and edge(A[hi]): hi -= 1
    if [lo, hi] != [0, 32]: lim[k] = [lo, hi]
    A.append(Image.open(f'{src}/{k}-off.png').convert('RGBA'))  # the last place holds it asleep
    for name, cw, q in (('b', 420, 80), ('s', 260, 76)):
        ch = round(cw * h / w); S = Image.new('RGBA', (cw * 6, ch * 6))
        for i, im in enumerate(A): S.paste(im.resize((cw, ch), Image.LANCZOS), (i % 6 * cw, i // 6 * ch))
        S.save(f'{out}/dev-{k}-{name}.webp', quality=q, method=6)
    H.save(f'{out}/dev-{k}-h.webp', quality=86, method=6); H.resize((440, round(440 * H.height / H.width)), Image.LANCZOS).save(f'{out}/dev-{k}.webp', quality=84, method=6)
print(json.dumps(lim), sum(os.path.getsize(f'{out}/{f}') for f in os.listdir(out) if f.startswith('dev-')) // 1024, 'KB')
