import sys
from PIL import Image
sys.stdout.reconfigure(encoding="utf-8")
tag, kind, out = sys.argv[1], sys.argv[2], sys.argv[3]
names = ['1-start-empty','1-start','2-build','2-build-size','3-send']
ims = [Image.open(f'{tag}/{kind}-{n}.png') for n in names]
if kind == 'port':
    w = sum(i.width for i in ims) + 20*4; h = max(i.height for i in ims)
    m = Image.new('RGB', (w, h), (200,205,215)); x = 0
    for i in ims: m.paste(i, (x, 0)); x += i.width + 20
else:
    w = ims[0].width*2 + 20; h = ims[0].height*3 + 40
    m = Image.new('RGB', (w, h), (200,205,215))
    for k, i in enumerate(ims): m.paste(i, ((k%2)*(i.width+20), (k//2)*(i.height+20)))
m.save(out)
