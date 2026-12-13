import fs from 'node:fs/promises';
import { USER_PROPERTIES, USER_CARS } from './user-collection.mjs';

const catalog = JSON.parse(await fs.readFile('data/catalog.json', 'utf8'));
const properties = JSON.parse(await fs.readFile('data/properties.json', 'utf8'));
const large = JSON.parse(await fs.readFile('data/large.json', 'utf8'));
const carUpgrades = JSON.parse(await fs.readFile('data/car-upgrades.json', 'utf8').catch(() => ({})));
// функциональные улучшения из исследований бункера (оружие, броня, турели)
const research = JSON.parse(await fs.readFile('data/research-upgrades.json', 'utf8').catch(() => ({})));

const AIR = new Set(['Planes', 'Helicopters']);
const WATER = new Set(['Boats']);

// «(Drift Tune)» в каталоге — это не отдельная машина, а дрифт-тюнинг базовой.
// В выборе их скрываем: вместо них у базовой машины появляется улучшение.
const DRIFT_SUFFIX = /\s*\(Drift Tune\)\s*$/i;
const driftIds = new Set();
const slim = catalog
  .filter((c) => c.name)
  .filter((c) => {
    if (DRIFT_SUFFIX.test(c.name)) { driftIds.add(c.id); return false; }
    return true;
  })
  .map((c) => ({
    id: c.id,
    n: c.name,
    m: c.manufacturer || '',
    c: c.class,
    p: c.price || 0,
    i: `assets/vehicles/${c.id}.webp`,
    g: large[c.id] ? 'large' : AIR.has(c.class) ? 'air' : WATER.has(c.class) ? 'water' : 'car',
  }));

const byId = new Map(slim.map((c) => [c.id, c]));
const byName = new Map(slim.map((c) => [c.n.toLowerCase(), c]));

const GROUPS = {
  car: { id: 'car', title: 'Машины', kicker: 'Дороги Лос-Сантоса', icon: 'car' },
  air: { id: 'air', title: 'Воздух', kicker: 'Ангары и вертодромы', icon: 'air' },
  water: { id: 'water', title: 'Вода', kicker: 'Причалы и марины', icon: 'water' },
  large: { id: 'large', title: 'Крупный транспорт', kicker: 'Terrorbyte и подобное', icon: 'large' },
  realty: { id: 'realty', title: 'Недвижимость', kicker: 'Объекты и улучшения', icon: 'realty' },
};

// фото объектов + картинка-заглушка по типу (для своих объектов без адреса)
// у отдельных объектов есть свой набор улучшений (preset) — переносим его в каталог
const catalogProps = properties.properties.map((p) => {
  const row = { ...p, image: p.image || `assets/props/${p.id}.webp` };
  if (Array.isArray(p.upgrades) && p.upgrades.length) {
    row.preset = p.upgrades.map((u) => ({ name: u.name, price: Math.max(0, Number(u.price) || 0), group: u.group || 'Прочее' }));
  }
  delete row.upgrades;
  return row;
});

// Русские названия типов (data/ru-names.json). Старые сохранения в localStorage
// могут держать прежний тип («Свалка») — приводим его к новому названию.
const RU_NAMES = JSON.parse(await fs.readFile('data/ru-names.json', 'utf8').catch(() => '{}'));
const TYPE_RU = RU_NAMES.types || {};
const TYPE_RENAMES = Object.entries(TYPE_RU).filter(([old, ru]) => old !== ru);
const typeImages = {};
for (const p of [...catalogProps].sort((a, b) => (b.price || 0) - (a.price || 0))) {
  if (!typeImages[p.type]) typeImages[p.type] = p.image;
}

/* ------------------------------------------------------------------ */
/*  Демонстрационная коллекция (кнопка «сбросить к демо»)              */
/* ------------------------------------------------------------------ */

const demoProperties = [
  { id: 'eclipse-towers', name: 'Eclipse Towers', type: 'Апартаменты', location: 'Вествуд, Лос-Сантос', capacity: 10, image: 'assets/properties/eclipse-towers.webp', note: 'Пентхаус с видом на город', price: 985000 },
  { id: 'master-penthouse', name: 'The Master Penthouse', type: 'Пентхаус', location: 'Казино «Diamond», Вайнвуд', capacity: 10, image: 'assets/properties/master-penthouse.webp', note: 'Личный пентхаус в казино', price: 1500000 },
  { id: 'ceo-garage', name: 'Гараж CEO · 3 этажа', type: 'Офис', location: 'Maze Bank Tower, Пиллбокс-Хилл', capacity: 60, image: 'assets/properties/ceo.webp', note: 'Три этажа по 20 мест', price: 4000000 },
  { id: 'nightclub', name: 'Ночной клуб', type: 'Ночной клуб', location: 'Ла-Меса', capacity: 30, image: 'assets/properties/nightclub.webp', note: 'Гараж на три уровня', price: 1500000 },
  { id: 'agency', name: 'Агентство', type: 'Агентство', location: 'Хавик', capacity: 20, image: 'assets/properties/agency.webp', note: 'Гараж для операций', price: 2830000 },
];

const demoSeedDefs = [
  ['adder', 'eclipse-towers', 'LS 4EVER', '#1a3a8f', 'Первая суперкара в коллекции'],
  ['zentorno', 'eclipse-towers', 'ZEN 725', '#c81e3a', ''],
  ['entity-xf', 'eclipse-towers', 'ENTITY', '#e6e6e6', ''],
  ['cheetah', 'eclipse-towers', 'CHEETAH', '#e0a400', ''],
  ['t20', 'eclipse-towers', 'T20 LS', '#1b1b1b', ''],
  ['osiris', 'eclipse-towers', 'OSIRIS', '#0f6b4f', ''],
  ['deveste-eight', 'ceo-garage', 'DVST 8', '#7a1fa2', ''],
  ['krieger', 'ceo-garage', 'KRIEGER', '#b3b3b3', ''],
  ['emerus', 'ceo-garage', 'EMERUS', '#d81b60', ''],
  ['nero', 'ceo-garage', 'NERO', '#101010', ''],
  ['x80-proto', 'ceo-garage', 'X80', '#e63946', ''],
  ['comet-retro-custom', 'nightclub', 'RETRO', '#f5c400', ''],
  ['elegy-retro-custom', 'nightclub', 'ELEGY', '#2f6fed', ''],
  ['sultan-rs', 'nightclub', 'SULTAN', '#3e8e41', ''],
  ['banshee-900r', 'nightclub', '900R', '#ff2d55', ''],
  ['buffalo-stx', 'agency', 'FIB 01', '#1c1c1c', ''],
  ['champion', 'agency', 'CHAMP', '#8e44ad', ''],
  ['granger-3600lx', 'agency', 'GRANGER', '#2c3e50', ''],
  ['deluxo', 'agency', 'DLX 88', '#b0bec5', 'Летающая классика'],
  ['oppressor-mk-ii', 'agency', 'MK II', '#000000', ''],
];

const demoVehicles = [];
for (const [index, [name, propertyId, plate, color, note]] of demoSeedDefs.entries()) {
  const car = byId.get(name) || byName.get(name.toLowerCase()) || slim.find((x) => x.n.toLowerCase().includes(name.toLowerCase()));
  if (!car) throw new Error('Демо-машина не найдена в каталоге: ' + name);
  demoVehicles.push({
    id: 'demo-' + (index + 1),
    catalogId: car.id,
    name: car.n,
    manufacturer: car.m,
    class: car.c,
    price: car.p,
    image: car.i,
    propertyId,
    plate,
    color,
    note,
    addedAt: 1735689600000 + (demoSeedDefs.length - index) * 86400000,
  });
}

/* ------------------------------------------------------------------ */
/*  Личная коллекция из scripts/user-collection.mjs                    */
/* ------------------------------------------------------------------ */

const userProperties = USER_PROPERTIES.map((p) => ({ ...p, owned: true, price: 0, upgrades: [] }));
const propertyIds = new Set(userProperties.map((p) => p.id));

const userVehicles = [];
const missing = [];
for (const [index, item] of USER_CARS.entries()) {
  if (!propertyIds.has(item.propertyId)) throw new Error('Неизвестный объект: ' + item.propertyId);
  const car = byName.get(item.catalogName.toLowerCase());
  if (!car) {
    missing.push(item.catalogName);
    continue;
  }
  userVehicles.push({
    id: 'u-' + String(index + 1).padStart(3, '0'),
    catalogId: car.id,
    name: item.displayName || car.n,
    manufacturer: car.m,
    class: car.c,
    price: car.p,
    image: car.i,
    propertyId: item.propertyId,
    plate: '',
    color: '',
    note: item.note || '',
    addedAt: 1735689600000 + (USER_CARS.length - index) * 1000,
  });
}

if (missing.length) throw new Error('Не найдены в каталоге: ' + missing.join(', '));

const totalUserValue = userVehicles.reduce((sum, v) => sum + (v.price || 0), 0);
console.log('catalog', slim.length, 'properties', properties.properties.length);
console.log('demo', demoProperties.length, 'объектов /', demoVehicles.length, 'машин');
console.log('user', userProperties.length, 'объектов /', userVehicles.length, 'машин /', totalUserValue.toLocaleString('ru-RU'), '$');

// улучшения конкретных машин: дрифт-тюнинг и тюнинг Хави (HSW)
const carUpg = {};
const DRIFT_GROUP = 'Дрифт-тюнинг';
const HSW_GROUP = 'Тюнинг Хави';
for (const id of carUpgrades.drift || []) {
  if (!byId.has(id)) continue;
  carUpg[id] = carUpg[id] || [];
  carUpg[id].push({ name: 'Дрифт-тюнинг', price: carUpgrades.driftCost || 200000, group: DRIFT_GROUP });
}
for (const [id, price] of Object.entries(carUpgrades.hsw || {})) {
  if (!byId.has(id)) continue;
  carUpg[id] = carUpg[id] || [];
  carUpg[id].push({ name: 'Тюнинг Хави (HSW)', price: Number(price) || 0, group: HSW_GROUP });
}
// разработки бункера: оружие, броня и турели для боевого транспорта
const RESEARCH_GROUP = 'Разработки бункера';
let researchRows = 0;
for (const [id, list] of Object.entries(research)) {
  if (!byId.has(id)) continue;
  carUpg[id] = carUpg[id] || [];
  for (const u of list) {
    carUpg[id].push({ name: u.name, price: Number(u.price) || 0, group: u.group || RESEARCH_GROUP });
    researchRows++;
  }
}
console.log('машин с улучшениями', Object.keys(carUpg).length, '| дрифт', (carUpgrades.drift || []).length, '| HSW', Object.keys(carUpgrades.hsw || {}).length, '| бункер', researchRows);

const out = [
  '/* Сгенерировано scripts/build-data.mjs. Каталог: GTA Wiki (gta.wiki). */',
  `window.GTA_GROUPS = ${JSON.stringify(GROUPS)};`,
  `window.GTA_CATALOG = ${JSON.stringify(slim)};`,
  `window.GTA_CAR_UPGRADES = ${JSON.stringify(carUpg)};`,
  `window.GTA_DRIFT_TUNE_IDS = ${JSON.stringify([...driftIds])};`,
  `window.GTA_PROPERTIES = ${JSON.stringify(catalogProps)};`,
  `window.GTA_TYPE_IMAGES = ${JSON.stringify(typeImages)};`,
  `window.GTA_UPGRADES = ${JSON.stringify(properties.upgrades)};`,
  `window.GTA_TYPE_RENAMES = ${JSON.stringify(TYPE_RENAMES)};`,
  `window.GTA_LARGE = ${JSON.stringify(large)};`,
  `window.GTA_DEMO = ${JSON.stringify({ properties: demoProperties, vehicles: demoVehicles })};`,
  `window.GTA_SEED = ${JSON.stringify({ properties: userProperties, vehicles: userVehicles })};`,
  'window.GTA_SEED_IS_DEMO = false;',
  '',
].join('\n');

await fs.mkdir('assets/js', { recursive: true });
await fs.writeFile('assets/js/data.js', out);
console.log('data.js bytes', out.length);