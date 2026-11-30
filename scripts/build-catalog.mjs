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
      await new Promise((res) => setTimeout(res, 700 * (i + 1)));
    }
  }
}

const sections = JSON.parse(await fs.readFile('data/gallery.json', 'utf8'));
const EXCLUDE = new Set(['Emergency', 'Industrial', 'Utility - Trailers', 'Trains', 'Boats', 'Helicopters', 'Planes']);
const wanted = sections.filter((s) => !EXCLUDE.has(s.header));

const entries = [];
for (const s of wanted) {
  for (const it of s.items) entries.push({ ...it, cls: s.header });
}
console.log('entries', entries.length);

const pages = [...new Set(entries.map((e) => e.page))];
console.log('unique pages', pages.length);

const wikitext = {};
const redirectMap = {};
for (let i = 0; i < pages.length; i += 50) {
  const batch = pages.slice(i, i + 50);
  const j = await api({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', titles: batch.join('|'), redirects: '1' });
  for (const n of j.query.normalized || []) redirectMap[n.from] = n.to;
  for (const r of j.query.redirects || []) redirectMap[r.from] = r.to;
  for (const p of Object.values(j.query.pages)) {
    if (p.missing !== undefined) continue;
    wikitext[p.title] = p.revisions?.[0]?.slots?.main?.['*'] || '';
  }
  console.log('wt', Math.min(i + 50, pages.length));
}
await fs.writeFile('data/wikitext-vehicles.json', JSON.stringify(wikitext));
await fs.writeFile('data/redirects.json', JSON.stringify(redirectMap));

function resolvePage(page) {
  let current = page;
  for (let depth = 0; depth < 4; depth += 1) {
    if (wikitext[current]) return current;
    if (!redirectMap[current]) break;
    current = redirectMap[current];
  }
  if (wikitext[current]) return current;
  const lower = page.toLowerCase();
  return Object.keys(wikitext).find((k) => k.toLowerCase() === lower) || null;
}

function clean(s) {
  if (!s) return '';
  return s
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/\{\{Small\|([^}]*)\}\}/gi, '$1')
    .replace(/\{\{DLC\|([^}]*)\}\}/gi, '$1')
    .replace(/\{\{Games?\|[^}]*\}\}/gi, '')
    .replace(/\{\{[^}]*\}\}/g, '')
    .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
    .replace(/\[\[([^\]]*)\]\]/g, '$1')
    .replace(/'''?/g, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function infobox(text) {
  const start = text.search(/\{\{Infobox vehicle/i);
  if (start === -1) return null;
  const lines = text.slice(start).split(/\r?\n/);
  const out = {};
  let key = null;
  for (const line of lines) {
    const m = line.match(/^\|\s*([\w_]+)\s*=\s*(.*)$/);
    if (m) {
      key = m[1].trim();
      out[key] = m[2];
    } else if (/^\}\}/.test(line)) break;
    else if (key) out[key] += '\n' + line;
  }
  return out;
}

function slugify(s) {
  return s
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-');
}

function parsePrice(txt) {
  const t = clean(txt);
  const vals = [...t.matchAll(/\$\s*([\d,]+)/g)].map((m) => Number(m[1].replace(/,/g, ''))).filter((n) => n >= 1000);
  return vals.length ? vals[0] : null;
}

const seen = new Set();
const catalog = [];
for (const e of entries) {
  const resolved = resolvePage(e.page);
  const text = resolved ? wikitext[resolved] : '';
  const ib = text ? infobox(text) : null;
  let manufacturer = ib ? clean(ib.manufacturer) : '';
  manufacturer = manufacturer.split('*').map((s) => s.trim()).filter(Boolean)[0] || '';
  manufacturer = manufacturer.replace(/\([^)]*\)/g, '').trim();
  const price = ib ? parsePrice(ib.price) : null;
  const tradePrice = ib ? parsePrice(ib.trade_price) : null;
  let slug = slugify(e.page || e.name);
  while (seen.has(slug)) slug += '-2';
  seen.add(slug);
  const displayName = e.name.replace(/\s*\((?:car|motorcycle)\)$/i, '');
  const entry = {
    id: slug,
    name: displayName,
    page: e.page,
    class: e.cls,
    manufacturer,
    price,
    tradePrice,
    image: e.image,
    capacity: ib ? clean(ib.capacity).replace(/\s*\(.*?\)\s*$/, '') : '',
  };
  const overrides = {
    stromberg: { manufacturer: 'Ocelot', price: 2500000 },
  };
  Object.assign(entry, overrides[slug] || {});
  catalog.push(entry);
}

// drop duplicate exact ids/names where a drift-tune variant repeats the base page image
await fs.writeFile('data/catalog.json', JSON.stringify(catalog, null, 1));

const withPrice = catalog.filter((c) => c.price).length;
const noMfr = catalog.filter((c) => !c.manufacturer).length;
console.log('catalog', catalog.length, 'withPrice', withPrice, 'noManufacturer', noMfr);
const byClass = {};
for (const c of catalog) byClass[c.class] = (byClass[c.class] || 0) + 1;
console.log(byClass);
console.log(catalog.slice(0, 5));
console.log(catalog.filter((c) => !c.manufacturer).slice(0, 10).map((c) => c.name + ' | ' + c.page));
