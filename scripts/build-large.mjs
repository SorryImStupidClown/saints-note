// Сборка data/large.json: id «крупного транспорта» + разобранные таблицы улучшений.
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

// Курируемые «магазинные» улучшения (Warstock / Freakshop / мастерские), без тюнинга LSC.
const CURATED = {
  'terrorbyte': [
    ['Turret Station', 297000], ['Drone Station', 815000], ['Weapon Workshop', 245000],
    ['Specialized Workshop', 495000], ['Collectible Scanner', 1290000], ['Silent Running', 425000],
    ['Missile Lock-On Jammer', 425000], ['Master Control Terminal', 1250000],
  ],
  'kosatka': [
    ['Sonar Station', 1200000], ['Guided Missiles', 1900000], ['Weapon Workshop', 350000],
    ['Sparrow', 1815000], ['Kraken Avisa', 1545000],
  ],
  'avenger': [
    ['Operations Terminal', 1450000], ['Mammoth Avenger Thruster', 1250000], ['Autopilot Defenses', 50000],
    ['Stealth Module', 350000], ['Missile Lock-on Jammer', 350000], ['Front, Top and Rear Turrets', 240000],
    ['Missile Launchers', 240000], ['Gun Turret', 200000], ['Vehicle Workshop', 755000], ['Weapon Workshop', 245000],
  ],
  'brickade-6x6': [
    ['Acid Lab Equipment', 250000],
  ],
};

const isLarge = (c) => LARGE_CLASSES.has(c.class) || LARGE_EXTRA.includes(c.name);

// оставляем только «системные» улучшения, а не кузовной тюнинг
const SPECIAL = /(workshop|drone|missile|sonar|sparrow|terminal|thruster|scanner|jammer|silent running|equipment|armor plating|weapon|turret|cannon|countermeasure|guided|minigun|grenade|mine|snoop|signal)/i;

const large = {};
let withUpgrades = 0;
let totalUpgrades = 0;

for (const c of catalog) {
  if (!isLarge(c)) continue;
  const curated = CURATED[c.id] || [];
  const entry = { upgrades: curated.map(([name, price]) => ({ name, price, priceMax: 0 })) };
  if (entry.upgrades.length) { withUpgrades++; totalUpgrades += entry.upgrades.length; }
  large[c.id] = entry;
}

await fs.writeFile('data/large.json', JSON.stringify(large, null, 1));
console.log('large vehicles', Object.keys(large).length, 'with upgrades', withUpgrades, 'upgrade rows', totalUpgrades);
const sample = Object.entries(large).filter(([, v]) => v.upgrades.length).slice(0, 6);
for (const [id, v] of sample) console.log(id + ': ' + v.upgrades.map((u) => u.name + ' $' + u.price).join(' | ').slice(0, 260));