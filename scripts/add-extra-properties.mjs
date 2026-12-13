// Разовые дополнения каталога недвижимости: объекты, которых нет в исходных таблицах вики
// (пентхаус в казино, особняки из «Убежища среди холмов»). Скрипт идемпотентный.
import fs from 'node:fs/promises';

const data = JSON.parse(await fs.readFile('data/properties.json', 'utf8'));
const objects = JSON.parse(await fs.readFile('data/upgrades-objects.json', 'utf8'));

const EXTRA = [
  {
    id: 'master-penthouse',
    name: 'Мастер-пентхаус',
    type: 'Пентхаус',
    location: 'Казино и курорт Diamond, Восточный Вайнвуд',
    price: 1500000,
    priceMax: 6533500,
    capacity: 10,
    page: 'Master Penthouse',
    nameEn: 'Master Penthouse',
    image: 'assets/props/master-penthouse.webp',
  },
  {
    id: 'tongva-estate',
    name: 'Поместье в Тонгва',
    type: 'Особняк',
    location: 'Буэн-Вино-роуд, Тонгва-Хиллз',
    price: 11500000,
    priceMax: 0,
    capacity: 20,
    page: 'Mansions',
    nameEn: 'The Tongva Estate',
    image: 'assets/props/tongva-estate.webp',
  },
  {
    id: 'vinewood-residence',
    name: 'Резиденция в Вайнвуде',
    type: 'Особняк',
    location: 'Марлоу-драйв, Вайнвуд-Хиллз',
    price: 12200000,
    priceMax: 0,
    capacity: 20,
    page: 'Mansions',
    nameEn: 'The Vinewood Residence',
    image: 'assets/props/vinewood-residence.webp',
  },
  {
    id: 'richman-villa',
    name: 'Вилла в Ричмане',
    type: 'Особняк',
    location: 'Эйс-Джонс-драйв, Вайнвуд-Хиллз',
    price: 12800000,
    priceMax: 0,
    capacity: 20,
    page: 'Mansions',
    nameEn: 'Richman Villa',
    image: 'assets/props/richman-villa.webp',
  },
];

function flatten(groups) {
  const flat = [];
  for (const [group, g] of Object.entries(groups)) {
    for (const v of g.variants || []) {
      flat.push({ name: v.name, price: Math.max(0, Number(v.price) || 0), priceMax: 0, group });
    }
  }
  return flat;
}

for (const obj of EXTRA) {
  const row = { ...obj };
  if (objects[obj.id]) row.upgrades = flatten(objects[obj.id]);
  const at = data.properties.findIndex((p) => p.id === obj.id);
  if (at >= 0) data.properties[at] = { ...data.properties[at], ...row };
  else data.properties.push(row);
}

await fs.writeFile('data/properties.json', JSON.stringify(data, null, 1));
console.log(`объектов: ${data.properties.length}`);
for (const obj of EXTRA) console.log(`${obj.id}: ${objects[obj.id] ? flatten(objects[obj.id]).length : 0} улучшений`);
