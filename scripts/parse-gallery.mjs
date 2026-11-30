import fs from 'node:fs/promises';

// Достаёт галерею классов со страницы [[Vehicles in GTA Online/images]].
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const url =
  'https://gta.wiki/api.php?format=json&action=query&prop=revisions&rvprop=content&rvslots=main&titles=' +
  encodeURIComponent('Vehicles in GTA Online/images');

const response = await fetch(url, { headers: { 'user-agent': UA } });
if (!response.ok) throw new Error('HTTP ' + response.status);
const data = await response.json();
const page = Object.values(data.query.pages)[0];
const text = page?.revisions?.[0]?.slots?.main?.['*'] || '';
if (!text) throw new Error('Не удалось получить галерею');

const sections = [];
let current = null;
for (const line of text.split(/\r?\n/)) {
  const header = line.match(/\|\s*header\s*=\s*(.+)$/);
  if (header) {
    current = { header: header[1].trim(), items: [] };
    sections.push(current);
    continue;
  }
  if (!current) continue;
  const item = line.match(/^\|\s*([^|{}]+?\.(?:png|jpg|jpeg|webp))\s*\|\s*([^|]+?)\s*\|\s*([^|}]+?)\s*$/i);
  if (item) current.items.push({ image: item[1].trim(), name: item[2].trim(), page: item[3].trim() });
}

for (const section of sections) console.log(section.header.padEnd(28), section.items.length);
console.log('TOTAL', sections.reduce((sum, section) => sum + section.items.length, 0));

await fs.mkdir('data', { recursive: true });
await fs.writeFile('data/gallery.json', JSON.stringify(sections, null, 1));
console.log('Записано data/gallery.json');
