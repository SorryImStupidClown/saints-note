// Build data/large.json: ids of "крупный транспорт" + parsed upgrade tables.
import fs from 'node:fs/promises';

const wt = JSON.parse(await fs.readFile('data/wikitext-vehicles.json', 'utf8'));
const catalog = JSON.parse(await fs.readFile('data/catalog.json', 'utf8'));

const LARGE_CLASSES = new Set(['Service', 'Military']);
const LARGE_EXTRA = [
  'Terrorbyte', 'Hauler Custom', 'Phantom Wedge', 'Pounder Custom', 'Mule Custom', 'Securicar',
  'Avenger', 'Kosatka', 'Apocalypse Cerberus', 'Future Shock Cerberus', 'Nightmare Cerberus',
  'Brickade 6x6', 'Anti-Aircraft Trailer',
];

const strip = (s) => String(s || '')
  .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
  .replace(/<[^>]*>[\s\S]*?-->/g, ' ')
  .replace(/\{\{Small\|([^}]*)\}\}/gi, '$1')
  .replace(/\{\{Tooltip\|([^|]*)\|[^}]*\}\}/gi, '$1')
  .replace(/\{\{[^}]*\}\}/g, ' ')
  .replace(/\[\[File:[^\]]*\]\]/gi, ' ')
  .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
  .replace(/\[\[([^\]]*)\]\]/g, '$1')
  .replace(/'''?/g, '')
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ')
  .replace(/"|''/g, '')
  .replace(/\s+/g, ' ')
  .trim();

const money = (s) => {
  const nums = [...String(s).matchAll(/\$\s*([\d,]{3,})/g)].map((m) => Number(m[1].replace(/,/g, ''))).filter((n) => n >= 1000);
  if (!nums.length) return null;
  return { min: Math.min(...nums), max: Math.max(...nums) };
};

function rowsOf(table) {
  return table.split(/\n\|-\s*\n/).slice(1).map((r) => {
    const cells = [];
    let current = null;
    for (const line of r.split('\n')) {
      if (line.startsWith('|}')) break;
      if (line.startsWith('|') && !line.startsWith('|+')) {
        const body = line.slice(1);
        const sep = body.indexOf('|');
        const head = sep === -1 ? '' : body.slice(0, sep);
        const looksAttr = /^(class|style|colspan|rowspan|width|align|scope)\s*=|^\s*$/.test(head) || /colspan|rowspan/.test(head);
        const value = looksAttr && sep !== -1 ? body.slice(sep + 1) : body;
        if (current !== null) cells.push(current);
        current = value;
      } else if (current !== null) {
        current += '\n' + line;
      }
    }
    if (current !== null) cells.push(current);
    return cells.map(strip).filter((c) => c && !/^(\d+px|thumb|center)/.test(c));
  }).filter((cells) => cells.length);
}

const tables = (text) => [...text.matchAll(/\{\|[\s\S]*?\n\|\}/g)].map((m) => m[0]);
const headOf = (table) => {
  const out = [];
  for (const line of table.split('\n')) {
    if (line.startsWith('{|') || line.startsWith('|-')) continue;
    if (line.startsWith('!')) { out.push(...line.slice(1).split('!!').map(strip)); continue; }
    break;
  }
  return out.join(' | ');
};

const isLarge = (c) => LARGE_CLASSES.has(c.class) || LARGE_EXTRA.includes(c.name);

// оставляем только «системные» улучшения, а не кузовной тюнинг
const SPECIAL = /(workshop|drone|missile|sonar|sparrow|terminal|thruster|scanner|jammer|silent running|equipment|armor plating|weapon|turret|cannon|countermeasure|guided|minigun|grenade|mine|snoop|signal)/i;

const large = {};
let withUpgrades = 0;
let totalUpgrades = 0;

for (const c of catalog) {
  if (!isLarge(c)) continue;
  const text = wt[c.page] || '';
  const entry = { upgrades: [] };
  if (text) {
    const cand = tables(text).filter((t) => /price|cost/i.test(headOf(t)) && /option|modification|section|category/i.test(headOf(t)));
    const table = cand[cand.length - 1];
    if (table) {
      let group = '';
      for (const cells of rowsOf(table)) {
        const priceCell = cells.find((x) => /\$\s*[\d,]{3,}/.test(x));
        if (!priceCell) continue;
        const price = money(priceCell);
        if (!price) continue;
        const texts2 = cells.filter((x) => x !== priceCell && !/\$\s*[\d,]{3,}/.test(x) && /[A-Za-zА-Яа-я]/.test(x) && x.length <= 48);
        const first = texts2[0] || '';
        if (texts2.length >= 2) group = first;
        const nm = texts2.length >= 2 ? first : (first === group ? first : `${group}: ${first}`);
        let clean = nm.replace(/\s*:\s*$/, '').trim();
        if (!clean || clean.length > 60) continue;
        if (!SPECIAL.test(clean)) continue;
        clean = clean.replace(/^:\s*/, '');
        if (entry.upgrades.some((u) => u.name === clean)) continue;
        entry.upgrades.push({ name: clean, price: price.min, priceMax: price.max > price.min ? price.max : 0 });
      }
    }
  }
  if (entry.upgrades.length) { withUpgrades++; totalUpgrades += entry.upgrades.length; }
  large[c.id] = entry;
}

await fs.writeFile('data/large.json', JSON.stringify(large, null, 1));
console.log('large vehicles', Object.keys(large).length, 'with upgrades', withUpgrades, 'upgrade rows', totalUpgrades);
const sample = Object.entries(large).filter(([, v]) => v.upgrades.length).slice(0, 6);
for (const [id, v] of sample) console.log(id + ': ' + v.upgrades.map((u) => u.name + ' $' + u.price).join(' | ').slice(0, 260));