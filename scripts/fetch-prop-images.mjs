// Скачивание фото объектов недвижимости из GTA Wiki и сохранение в assets/props.
// Использование: node scripts/fetch-prop-images.mjs <файл-вики> <id-объекта> [<файл-вики> <id> ...]
import fs from 'node:fs/promises';
import https from 'node:https';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)';
const REFERER = 'https://gta.fandom.com/';

function get(url, binary = false) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { 'user-agent': UA, referer: REFERER } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          get(res.headers.location, binary).then(resolve, reject);
          return;
        }
        if (res.statusCode !== 200) {
          res.resume();
          reject(new Error(`${res.statusCode} ${url}`));
          return;
        }
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => resolve(binary ? Buffer.concat(chunks) : Buffer.concat(chunks).toString('utf8')));
      })
      .on('error', reject);
  });
}

const args = process.argv.slice(2);
if (args.length < 2) {
  console.error('Нужно: <файл-вики> <id-объекта> ...');
  process.exit(1);
}

for (let i = 0; i < args.length; i += 2) {
  const file = args[i];
  const id = args[i + 1];
  const api = `https://gta.fandom.com/api.php?action=query&titles=${encodeURIComponent('File:' + file)}&prop=imageinfo&iiprop=url&format=json&formatversion=2`;
  const info = JSON.parse(await get(api));
  const page = info.query?.pages?.[0];
  const url = page?.imageinfo?.[0]?.url;
  if (!url) {
    console.error(`нет файла ${file}`);
    process.exitCode = 1;
    continue;
  }
  // обрезаем широкие коллажи настроек до первого кадра 16:9
  const scaled = url.replace(/\/revision\/latest.*$/, '/revision/latest/scale-to-width-down/640');
  const buf = await get(scaled, true);
  await fs.writeFile(`assets/props/_raw-${id}.img`, buf);
  console.log(`${id} ← ${file} (${buf.length} байт)`);
}
