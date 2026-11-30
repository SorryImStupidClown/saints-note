import json, os, sys
from PIL import Image

catalog = json.load(open('data/catalog.json', encoding='utf-8'))
os.makedirs('assets/vehicles', exist_ok=True)

missing = []
total = 0
for i, car in enumerate(catalog):
    src = os.path.join('_tmp_images', car['id'] + '.png')
    if not os.path.exists(src):
        missing.append(car['id'])
        continue
    try:
        im = Image.open(src)
        im = im.convert('RGBA')
        if im.width > 720:
            im = im.resize((720, round(im.height * 720 / im.width)), Image.LANCZOS)
        bg = Image.new('RGB', im.size, (13, 13, 18))
        bg.paste(im, mask=im.split()[3])
        out = os.path.join('assets/vehicles', car['id'] + '.webp')
        bg.save(out, 'WEBP', quality=80, method=6)
        total += os.path.getsize(out)
    except Exception as e:
        print('ERR', car['id'], e)
    if (i + 1) % 100 == 0:
        print('converted', i + 1)

print('done', len(catalog) - len(missing), 'missing', len(missing), 'MB', round(total / 1024 / 1024, 1))
print('missing ids', missing[:30])
