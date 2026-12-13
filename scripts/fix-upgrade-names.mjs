// Уточняет названия улучшений, которые повторяются в разных группах одного типа
// («Стиль 1» у интерьера и у пола ангара, «Пустой» у мурала/пола/неона аркады и т. п.).
import fs from 'node:fs/promises';

const final = JSON.parse(await fs.readFile('data/upgrades-final.json', 'utf8'));

// группа → как называть её варианты
const RENAME = {
  'Ангар': {
    'Интерьер': (n) => n, // «Стиль 1»… остаются как есть
    'Освещение': (n) => n.replace(/^Стиль/, 'Освещение'),
    'Графика пола': (n) => n.replace(/^Стиль/, 'Пол'),
    'Мебель': (n) => n.replace(/^(Традиционный|Современный)$/, 'Мебель · $1'),
    'Жилые помещения': (n) => n.replace(/^(Традиционный|Современный)$/, 'Квартира · $1'),
  },
  'Автомастерская': {
    'Эмблема': (n) => (n === 'Дикий стиль' ? 'Эмблема · дикий стиль' : n),
  },
  'Аркада': {
    'Мурал': (n) => (n === 'Пустой' ? 'Пустой мурал' : n),
    'Пол': (n) => (n === 'Пустой' ? 'Пустой пол' : n),
    'Неон': (n) => (n === 'Пустой' ? 'Без неона' : n),
  },
  'Фасилити': {
    'Лаунж': (n) => `Лаунж · ${n}`,
    'Спальня': (n) => `Спальня · ${n}`,
  },
};

let changed = 0;
for (const [type, groups] of Object.entries(RENAME)) {
  for (const [group, fn] of Object.entries(groups)) {
    const data = final[type]?.[group];
    if (!data) {
      console.error(`нет группы ${type}/${group}`);
      process.exitCode = 1;
      continue;
    }
    for (const v of data.variants || []) {
      const next = fn(v.name);
      if (next !== v.name) {
        v.name = next;
        changed++;
      }
    }
  }
}

await fs.writeFile('data/upgrades-final.json', JSON.stringify(final, null, 1));
console.log('переименовано:', changed);
