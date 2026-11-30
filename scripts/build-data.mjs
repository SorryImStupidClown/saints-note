import fs from 'node:fs/promises';
import { USER_PROPERTIES, USER_CARS } from './user-collection.mjs';

const catalog = JSON.parse(await fs.readFile('data/catalog.json', 'utf8'));

const slim = catalog
  .filter((c) => c.name)
  .map((c) => ({
    id: c.id,
    n: c.name,
    m: c.manufacturer || '',
    c: c.class,
    p: c.price || 0,
    i: `assets/vehicles/${c.id}.webp`,
  }));

const byId = new Map(slim.map((c) => [c.id, c]));
const byName = new Map(slim.map((c) => [c.n.toLowerCase(), c]));

/* ------------------------------------------------------------------ */
/*  Демонстрационная коллекция (для кнопки «сбросить к демо»)          */
/* ------------------------------------------------------------------ */

const demoProperties = [
  { id: 'eclipse-towers', name: 'Eclipse Towers', type: 'Апартаменты', location: 'Вествуд, Лос-Сантос', capacity: 10, image: 'assets/properties/eclipse-towers.webp', note: 'Пентхаус с видом на город' },
  { id: 'master-penthouse', name: 'The Master Penthouse', type: 'Пентхаус', location: 'Казино «Diamond», Вайнвуд', capacity: 10, image: 'assets/properties/master-penthouse.webp', note: 'Личный пентхаус в казино' },
  { id: 'ceo-garage', name: 'Гараж CEO · 3 этажа', type: 'Офис', location: 'Maze Bank Tower, Пиллбокс-Хилл', capacity: 60, image: 'assets/properties/ceo.webp', note: 'Три этажа по 20 мест' },
  { id: 'nightclub', name: 'Ночной клуб', type: 'Ночной клуб', location: 'Ла-Меса', capacity: 30, image: 'assets/properties/nightclub.webp', note: 'Гараж на три уровня' },
  { id: 'agency', name: 'Агентство', type: 'Агентство', location: 'Хавик', capacity: 20, image: 'assets/properties/agency.webp', note: 'Гараж для операций' },
  { id: 'auto-shop', name: 'Автомастерская', type: 'Автомастерская', location: 'Строберри', capacity: 10, image: 'assets/properties/auto-shop.webp', note: 'Тюнинг и контракты' },
  { id: 'facility', name: 'Фасилити', type: 'Фасилити', location: 'Гора Чилиад', capacity: 30, image: 'assets/properties/facility.webp', note: 'Подземный бункер' },
  { id: 'arcade', name: 'Аркада', type: 'Аркада', location: 'Палето-Бэй', capacity: 10, image: 'assets/properties/arcade.webp', note: 'Штаб ограбления казино' },
  { id: 'clubhouse', name: 'Клуб байкеров', type: 'Байк-клуб', location: 'Грейпсид', capacity: 10, image: 'assets/properties/clubhouse.webp', note: 'Только для мотоциклов' },
  { id: 'salvage-yard', name: 'Свалка', type: 'Свалка', location: 'Мюрриета-Хайтс', capacity: 10, image: 'assets/properties/salvage-yard.webp', note: 'Разборка и угоны' },
  { id: 'garment-factory', name: 'Швейная фабрика', type: 'Фабрика', location: 'Текстиль-Сити', capacity: 10, image: 'assets/properties/garment-factory.webp', note: 'Штаб «Агентов саботажа»' },
  { id: 'arena', name: 'Arena Workshop', type: 'Арена', location: 'Maze Bank Arena', capacity: 30, image: 'assets/properties/arena.webp', note: 'Мастерская для арены' },
];

const demoSeedDefs = [
  ['adder', 'eclipse-towers', 'LS 4EVER', '#1a3a8f', 'Первая суперкара в коллекции'],
  ['zentorno', 'eclipse-towers', 'ZEN 725', '#c81e3a', ''],
  ['entity-xf', 'eclipse-towers', 'ENTITY', '#e6e6e6', ''],
  ['cheetah', 'eclipse-towers', 'CHEETAH', '#e0a400', ''],
  ['t20', 'eclipse-towers', 'T20 LS', '#1b1b1b', ''],
  ['osiris', 'eclipse-towers', 'OSIRIS', '#0f6b4f', ''],
  ['deveste-eight', 'master-penthouse', 'DVST 8', '#7a1fa2', ''],
  ['krieger', 'master-penthouse', 'KRIEGER', '#b3b3b3', ''],
  ['emerus', 'master-penthouse', 'EMERUS', '#d81b60', ''],
  ['nero', 'master-penthouse', 'NERO', '#101010', ''],
  ['x80-proto', 'master-penthouse', 'X80', '#e63946', ''],
  ['schafter-v12', 'ceo-garage', 'CEO 001', '#22262b', 'Рабочая машина'],
  ['cognoscenti-55', 'ceo-garage', 'CEO 002', '#0b0b0b', ''],
  ['windsor-drop', 'ceo-garage', 'CEO 003', '#f2f2f2', ''],
  ['bestia-gts', 'ceo-garage', 'CEO 004', '#ff7b00', ''],
  ['comet-retro-custom', 'nightclub', 'RETRO', '#f5c400', ''],
  ['elegy-retro-custom', 'nightclub', 'ELEGY', '#2f6fed', ''],
  ['sultan-rs', 'nightclub', 'SULTAN', '#3e8e41', ''],
  ['banshee-900r', 'nightclub', '900R', '#ff2d55', ''],
  ['futo', 'nightclub', 'FUTO', '#fafafa', 'Дрифт-билд'],
  ['buffalo-stx', 'agency', 'FIB 01', '#1c1c1c', ''],
  ['champion', 'agency', 'CHAMP', '#8e44ad', ''],
  ['granger-3600lx', 'agency', 'GRANGER', '#2c3e50', ''],
  ['deity', 'agency', 'DEITY', '#111111', ''],
  ['calico-gtf', 'auto-shop', 'CALICO', '#00bcd4', ''],
  ['jester-rr', 'auto-shop', 'JESTER', '#ff9800', ''],
  ['dominator-asp', 'auto-shop', 'ASP', '#c0392b', ''],
  ['comet-s2', 'auto-shop', 'COMET S2', '#ffffff', ''],
  ['sultan-classic', 'auto-shop', 'SULTAN CL', '#1565c0', ''],
  ['deluxo', 'facility', 'DLX 88', '#b0bec5', 'Летающая классика'],
  ['stromberg', 'facility', 'STRMBRG', '#263238', ''],
  ['oppressor-mk-ii', 'facility', 'MK II', '#000000', ''],
  ['insurgent-pick-up-custom', 'facility', 'INSURGENT', '#4e342e', ''],
  ['khanjali', 'facility', 'KHANJALI', '#556b2f', ''],
  ['bati-801rr', 'clubhouse', 'BATI', '#d32f2f', ''],
  ['akuma', 'clubhouse', 'AKUMA', '#212121', ''],
  ['hakuchou-drag', 'clubhouse', 'HAKU', '#00e5ff', ''],
  ['shotaro', 'clubhouse', 'SHOTARO', '#7c4dff', ''],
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

const userProperties = USER_PROPERTIES.map((p) => ({ ...p }));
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

if (missing.length) {
  throw new Error('Не найдены в каталоге: ' + missing.join(', '));
}

const totalUserValue = userVehicles.reduce((sum, v) => sum + (v.price || 0), 0);
console.log('catalog', slim.length);
console.log('demo', demoProperties.length, 'объектов /', demoVehicles.length, 'машин');
console.log('user', userProperties.length, 'объектов /', userVehicles.length, 'машин /', totalUserValue.toLocaleString('ru-RU'), '$');

const out = [
  '/* Сгенерировано scripts/build-data.mjs. Каталог: GTA Wiki (gta.wiki). */',
  `window.GTA_CATALOG = ${JSON.stringify(slim)};`,
  `window.GTA_DEMO = ${JSON.stringify({ properties: demoProperties, vehicles: demoVehicles })};`,
  `window.GTA_SEED = ${JSON.stringify({ properties: userProperties, vehicles: userVehicles })};`,
  'window.GTA_SEED_IS_DEMO = false;',
  '',
].join('\n');

await fs.mkdir('assets/js', { recursive: true });
await fs.writeFile('assets/js/data.js', out);
console.log('data.js bytes', out.length);
