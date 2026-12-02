// Сборка data/large.json: id «крупного транспорта» + разобранные таблицы улучшений.
import fs from 'node:fs/promises';

const wt = JSON.parse(await fs.readFile('data/wikitext-vehicles.json', 'utf8'));
const catalog = JSON.parse(await fs.readFile('data/catalog.json', 'utf8'));

const LARGE_CLASSES = new Set(['Service', 'Military']);
// «Крупный транспорт» — спецтехника из Warstock/Freakshop/DockTease: оперцентры,
// подлодка, яхта, кислотная лаборатория и летающий боевой транспорт.
// Автобусы, грузовики, танки и прочее с колёсами живут в «Машинах».
const LARGE_EXTRA = [
  'Terrorbyte', 'Avenger', 'Kosatka', 'Brickade 6x6',
  'Galaxy Super Yacht', 'Mobile Operations Center',
  'Oppressor', 'Oppressor Mk II',
];
// спецтранспорт без докупаемых улучшений — всё равно остаётся в «Крупном»
const LARGE_ONLY = new Set(['oppressor', 'oppressor-mk-ii']);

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

// Курируемые «магазинные» улучшения (Warstock / Freakshop / DockTease), без тюнинга LSC.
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
    ['Operations Terminal', 1450000], ['Mammoth Avenger Thruster', 1250000],
    // защиты автопилота: в игре можно поставить только одну из двух
    ['Autopilot Defenses', 50000], ['Stealth Module', 350000], ['Missile Lock-on Jammer', 350000],
    ['Front, Top and Rear Turrets', 240000], ['Missile Launchers', 240000], ['Gun Turret', 200000],
    ['Vehicle Workshop', 755000], ['Weapon Workshop', 245000],
  ],
  // Кислотная лаборатория: оборудование и остальное из Brickade 6x6
  'brickade-6x6': [
    ['Acid Lab Equipment', 250000],
  ],
  // Передвижной операционный центр: кабины и модули отсеков
  'phantom-wedge': [],
  'hauler-custom': [],
  'mule-custom': [],
  'pounder-custom': [],
};

// MOC, яхта и кислотная лаборатория — отдельные записи с полным набором опций
CURATED['mobile-operations-center'] = [
  ['Phantom Custom', 1225000], ['Hauler Custom', 1400000],
  ['Command Center', 320000], ['Living Quarters', 145000], ['Weapon Workshop', 245000],
  ['Vehicle Workshop', 955000], ['Personal Vehicle Storage', 195000],
  ['Front and Rear Turrets', 210000], ['Stars and Stripes', 100000], ['Eagle Claw', 135000],
  ['Eagle Claw Flag', 170000], ['Fighting Freedom', 200000],
];
CURATED['galaxy-super-yacht'] = [
  ['Gold Fittings', 750000],
  ['Presidential Blue', 315000], ['Presidential Rose', 330000], ['Presidential Gold', 350000],
  ['Vivacious Green', 500000], ['Vivacious Blue', 525000], ['Vivacious Rose', 550000], ['Vivacious Gold', 600000],
  ['Nautical', 135000], ['Mariner', 170000], ['Merchant', 195000], ['Pristine', 220000],
  ['Azure', 300000], ['Uniform', 315000], ['Ruby', 340000], ['Mediterranean', 365000],
  ['Vintage', 425000], ['Continental', 450000], ['Battleship', 475000], ['Command', 495000],
  ['Classico', 620000], ['Intrepid', 635000], ['Voyager', 650000],
  ['Смена флага', 25000],
];

const isLarge = (c) => LARGE_CLASSES.has(c.class) || LARGE_EXTRA.includes(c.name);

// оставляем только «системные» улучшения, а не кузовной тюнинг
const SPECIAL = /(workshop|drone|missile|sonar|sparrow|terminal|thruster|scanner|jammer|silent running|equipment|armor plating|weapon|turret|cannon|countermeasure|guided|minigun|grenade|mine|snoop|signal)/i;

const large = {};
let totalUpgrades = 0;

// группировка улучшений по смыслу, чтобы в окне не была одна длинная простыня
const GROUP_OF = {
  'Cab': /^(Phantom Custom|Hauler Custom)$/i,
  'Отсеки': /^(Command Center|Living Quarters|Weapon Workshop|Vehicle Workshop|Personal Vehicle Storage|Weapon & Vehicle Workshop)$/i,
  'Защита автопилота': /^(Autopilot Defenses|Stealth Module|Missile Lock-on Jammer)$/i,
  'Вооружение': /(Turret|Missile|Gun Turret|Cannon)/i,
  'Ливреи': /(Stars and Stripes|Eagle Claw|Fighting Freedom)/i,
  'Отделка': /(Fittings|Presidential|Vivacious)/i,
  'Цвет корпуса': /^(Nautical|Mariner|Merchant|Pristine|Azure|Uniform|Ruby|Mediterranean|Vintage|Continental|Battleship|Command|Classico|Intrepid|Voyager)$/i,
  'Прочее': /^(Смена флага|Acid Lab Equipment|Operations Terminal|Mammoth Avenger Thruster)$/i,
};
const groupFor = (name) => {
  for (const [g, re] of Object.entries(GROUP_OF)) if (re.test(name)) return g;
  return '';
};

for (const c of catalog) {
  if (!isLarge(c)) continue;
  const curated = CURATED[c.id] || [];
  // в «Крупный транспорт» попадает то, что можно докупить функционально,
  // либо спецтехника из списка LARGE_ONLY (Oppressor и подобное)
  if (!curated.length && !LARGE_ONLY.has(c.id)) continue;
  large[c.id] = {
    upgrades: curated.map(([name, price]) => {
      const group = groupFor(name);
      return group ? { name, price, priceMax: 0, group } : { name, price, priceMax: 0 };
    }),
  };
  totalUpgrades += curated.length;
}

await fs.writeFile('data/large.json', JSON.stringify(large, null, 1));
console.log('крупный транспорт:', Object.keys(large).length, '| строк улучшений:', totalUpgrades);
for (const [id, v] of Object.entries(large)) console.log('  ' + id + ': ' + v.upgrades.map((u) => u.name).join(', ').slice(0, 120));