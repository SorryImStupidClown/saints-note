// Кеширует викитекст всех страниц объектов GTA Online (члены категории + известные сводные страницы).
import fs from 'node:fs/promises';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const API = 'https://gta.wiki/api.php';

async function api(params, tries = 4) {
  const u = API + '?' + new URLSearchParams({ format: 'json', ...params });
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(u, { headers: { 'user-agent': UA } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return await r.json();
    } catch (e) {
      if (i === tries - 1) throw e;
      await new Promise((res) => setTimeout(res, 800 * (i + 1)));
    }
  }
}

const extra = [
  'Agencies', 'Arcades', 'Auto Shops', 'Bail Offices', 'Bunkers', 'Clubhouses',
  'Facilities', 'Nightclubs', 'Offices', 'Office Garages', 'Salvage Yards',
  'Warehouses', 'Vehicle Warehouses', 'Arena Workshop', 'Garment Factory',
  'Darnell Bros.', 'Hands On Car Wash (GTA Online)', 'Higgins Helitours (GTA Online)',
  'McKenzie Field Hangar (GTA Online)', 'Methamphetamine Lab', 'Smoke on the Water (GTA Online)',
  'Underground Garage', 'Eclipse Boulevard Garage', 'Garage Innocence Boulevard',
  'Eclipse Towers', 'Weazel Plaza', 'Richards Majestic', 'Lombank West',
  'Maze Bank West', 'Maze Bank Tower', 'Arcadius Business Center', 'Hangars',
];

const members = [];
let cont = {};
for (let i = 0; i < 6; i++) {
  const j = await api({ action: 'query', list: 'categorymembers', cmtitle: 'Category:Properties in GTA Online', cmlimit: '500', cmtype: 'page', ...cont });
  members.push(...j.query.categorymembers.map((m) => m.title));
  if (!j.continue) break;
  cont = j.continue;
}

const titles = [...new Set([...members, ...extra])].filter((t) => t !== 'Properties in GTA Online');
console.log('titles', titles.length);

const texts = {};
const redirects = {};
for (let i = 0; i < titles.length; i += 40) {
  const batch = titles.slice(i, i + 40);
  const j = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: batch.join('|'), redirects: '1' });
  for (const r of j.query.redirects || []) redirects[r.from] = r.to;
  for (const p of Object.values(j.query.pages)) {
    if (p.missing !== undefined) continue;
    texts[p.title] = p.revisions?.[0]?.slots?.main?.['*'] || '';
  }
  console.log('fetched', Math.min(i + 40, titles.length), 'have', Object.keys(texts).length);
}

await fs.writeFile('data/properties-wikitext.json', JSON.stringify(texts));
await fs.writeFile('data/properties-redirects.json', JSON.stringify(redirects));
const noText = titles.filter((t) => !texts[t] && !redirects[t]);
console.log('missing pages', noText.length, noText.slice(0, 15));