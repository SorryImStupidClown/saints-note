// Делает стилевые улучшения (пол, интерьер, стены) «поэтажными»:
// группа получает суффикс «· этаж», в названии появляется номер варианта.
// Так у каждого этажа можно выбрать свой стиль, а цену платить за каждый этаж.
import fs from 'node:fs/promises';

const file = 'data/upgrades-final.json';
const data = JSON.parse(await fs.readFile(file, 'utf8'));

// тип → группы, которые покупаются на каждый этаж
const FLOOR_GROUPS = {
  'Офис': ['Гараж · интерьер', 'Гараж · освещение', 'Гараж · вывески', 'Автомастерская · пол'],
};

let changed = 0;
for (const [type, groups] of Object.entries(FLOOR_GROUPS)) {
  const src = data[type];
  if (!src) {
    console.error(`нет типа ${type}`);
    process.exitCode = 1;
    continue;
  }
  for (const name of groups) {
    if (!src[name]) {
      console.error(`нет группы ${type}/${name}`);
      process.exitCode = 1;
      continue;
    }
    const target = `${name} · этаж`;
    src[target] = src[name];
    delete src[name];
    changed++;
  }
}

await fs.writeFile(file, JSON.stringify(data, null, 1));
console.log('групп переведено на поэтажные:', changed);
console.log('Офис:', Object.keys(data['Офис']).join(' | '));
