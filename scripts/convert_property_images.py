"""Сжать фото объектов из _tmp_props в assets/props/*.webp (720 px, quality 80)."""
import json, os
from PIL import Image

images = json.load(open('data/property-images.json', encoding='utf-8'))
os.makedirs('assets/props', exist_ok=True)

done = 0
missing = []
total = 0
for pid in images:
    src = os.path.join('_tmp_props', pid + '.png')
    if not os.path.exists(src):
        missing.append(pid)
        continue
    try:
        im = Image.open(src).convert('RGBA')
        if im.width > 720:
            im = im.resize((720, round(im.height * 720 / im.width)), Image.LANCZOS)
        bg = Image.new('RGB', im.size, (13, 13, 18))
        bg.paste(im, mask=im.split()[3])
        out = os.path.join('assets/props', pid + '.webp')
        bg.save(out, 'WEBP', quality=80, method=6)
        total += os.path.getsize(out)
        done += 1
    except Exception as e:
        print('ERR', pid, e)

print('converted', done, 'missing', len(missing), 'MB', round(total / 1024 / 1024, 1))
print('missing ids', missing[:15])