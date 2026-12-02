// Переводит каталог недвижимости на русские названия из data/ru-names.json.
// Названия взяты из интервики русской GTA Wiki (gta.fandom.com → [[ru:…]]).
// Запускать после scripts/build-properties.mjs — скрипт идемпотентен
// (в файле хранится nameEn, так что повторный запуск ничего не портит).
import fs from 'node:fs/promises';

const RU = JSON.parse(await fs.readFile('data/ru-names.json', 'utf8'));
const NAMES = RU.names || {};
const TYPES = RU.types || {};
const ORDER = RU.order || [];
const UPW = RU.upgrades || {};
const GROUPS = RU.groups || {};

const typeOf = (t) => TYPES[t] || t;

const data = JSON.parse(await fs.readFile('data/properties.json', 'utf8'));

const missing = [];
const props = data.properties.map((p) => {
  const en = p.nameEn || p.name;
  const ru = NAMES[en];
  if (!ru) missing.push(en);
  return { ...p, nameEn: en, type: typeOf(p.type), name: ru || en };
});

const upgrades = Object.fromEntries(
  Object.entries(data.upgrades || {}).map(([t, list]) => [
    typeOf(t),
    list.map((u) => ({ ...u, name: UPW[u.name] || u.name, group: GROUPS[u.group] || u.group })),
  ]),
);

// порядок типов — как в игре (апартаменты сразу после агентств, ангар в конце)
const rank = (t) => (ORDER.includes(t) ? ORDER.indexOf(t) : 99);
props.sort((a, b) => rank(a.type) - rank(b.type) || (a.price || 0) - (b.price || 0) || a.name.localeCompare(b.name, 'ru'));

await fs.writeFile('data/properties.json', JSON.stringify({ properties: props, upgrades }, null, 1));

const uf = JSON.parse(await fs.readFile('data/upgrades-final.json', 'utf8'));
const ufOut = {};
for (const [type, groups] of Object.entries(uf)) {
  const g = {};
  for (const [gk, gv] of Object.entries(groups)) {
    g[GROUPS[gk] || gk] = { ...gv, variants: (gv.variants || []).map((v) => ({ ...v, name: UPW[v.name] || v.name })) };
  }
  ufOut[typeOf(type)] = g;
}
await fs.writeFile('data/upgrades-final.json', JSON.stringify(ufOut, null, 1));

const byType = {};
for (const p of props) byType[p.type] = (byType[p.type] || 0) + 1;
console.log('объектов', props.length, 'типов', Object.keys(byType).length);
console.log(byType);
if (missing.length) console.log('\nБЕЗ ПЕРЕВОДА (' + missing.length + '):\n' + missing.join('\n'));
else console.log('все названия переведены');
