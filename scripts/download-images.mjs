import fs from 'node:fs/promises';
import path from 'node:path';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const API = 'https://gta.wiki/api.php';

async function api(params, tries = 5) {
  const u = API + '?' + new URLSearchParams({ format: 'json', ...params });
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(u, { headers: { 'user-agent': UA } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) {
      if (i === tries - 1) throw e;
      await new Promise((res) => setTimeout(res, 1200 * (i + 1)));
    }
  }
}

const catalog = JSON.parse(await fs.readFile('data/catalog.json', 'utf8'));
const files = [...new Set(catalog.map((c) => c.image).filter(Boolean))];
console.log('files', files.length);

const urlByFile = {};
for (let i = 0; i < files.length; i += 50) {
  const batch = files.slice(i, i + 50).map((f) => 'File:' + f);
  const j = await api({ action: 'query', titles: batch.join('|'), prop: 'imageinfo', iiprop: 'url|size', iiurlwidth: '640' });
  for (const p of Object.values(j.query.pages)) {
    const ii = p.imageinfo?.[0];
    const name = p.title.replace(/^File:/, '');
    if (ii?.thumburl) urlByFile[name] = ii.thumburl;
  }
  console.log('imageinfo', Math.min(i + 50, files.length), 'resolved', Object.keys(urlByFile).length);
}
await fs.writeFile('data/image-urls.json', JSON.stringify(urlByFile, null, 1));

await fs.mkdir('_tmp_images', { recursive: true });

let done = 0;
let failed = [];
const already = async (id) => {
  try { await fs.access(path.join('assets/vehicles', id + '.webp')); return true; } catch { return false; }
};
const queue = [];
for (const c of catalog) {
  if (!c.image || !urlByFile[c.image]) continue;
  if (await already(c.id)) continue;
  queue.push(c);
}
console.log('to download', queue.length);

async function worker() {
  while (queue.length) {
    const item = queue.shift();
    const dest = path.join('_tmp_images', item.id + '.png');
    try {
      const r = await fetch(urlByFile[item.image], { headers: { 'user-agent': UA } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const b = Buffer.from(await r.arrayBuffer());
      if (b.length < 3000) throw new Error('too small ' + b.length);
      await fs.writeFile(dest, b);
    } catch (e) {
      failed.push({ id: item.id, err: e.message });
    }
    done++;
    if (done % 50 === 0) console.log('downloaded', done, '/', queue.length + done, 'failed', failed.length);
  }
}

await Promise.all(Array.from({ length: 8 }, worker));
await fs.writeFile('data/download-report.json', JSON.stringify({ done, failed }, null, 1));
console.log('FINISHED done', done, 'failed', failed.length, failed.slice(0, 10));
