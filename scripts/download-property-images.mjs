// Download property photos from GTA Wiki (640px thumbs) into _tmp_props.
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

const images = JSON.parse(await fs.readFile('data/property-images.json', 'utf8'));
const norm = (f) => String(f || '').replace(/[\u200E\u200F\uFEFF]/g, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
const entries = Object.entries(images).filter(([id]) => id);
console.log('properties with image', entries.length);

const files = [...new Set(entries.map(([, f]) => norm(f)))];
const urlByFile = {};
for (let i = 0; i < files.length; i += 50) {
  const batch = files.slice(i, i + 50).map((f) => 'File:' + f);
  const j = await api({ action: 'query', titles: batch.join('|'), prop: 'imageinfo', iiprop: 'url|size', iiurlwidth: '640' });
  for (const p of Object.values(j.query.pages)) {
    const ii = p.imageinfo?.[0];
    const name = norm(p.title.replace(/^File:/, ''));
    if (ii?.thumburl) urlByFile[name] = ii.thumburl;
  }
  console.log('imageinfo', Math.min(i + 50, files.length), 'resolved', Object.keys(urlByFile).length);
}
await fs.writeFile('data/property-image-urls.json', JSON.stringify(urlByFile, null, 1), 'utf8');

await fs.mkdir('_tmp_props', { recursive: true });
let done = 0;
const failed = [];
const queue = [];
for (const [id, f] of entries) {
  if (!urlByFile[norm(f)]) continue;
  try { await fs.access(path.join('assets/props', id + '.webp')); continue; } catch { /* нет файла */ }
  queue.push([id, norm(f)]);
}
console.log('to download', queue.length);

async function worker() {
  while (queue.length) {
    const [id, file] = queue.shift();
    const dest = path.join('_tmp_props', id + '.png');
    try {
      const r = await fetch(urlByFile[file], { headers: { 'user-agent': UA } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const b = Buffer.from(await r.arrayBuffer());
      if (b.length < 2000) throw new Error('too small');
      await fs.writeFile(dest, b);
    } catch (e) {
      failed.push({ id, err: e.message });
    }
    done++;
    if (done % 40 === 0) console.log('downloaded', done, '/', queue.length + done);
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
console.log('FINISHED', done, 'failed', failed.length, failed.slice(0, 5));