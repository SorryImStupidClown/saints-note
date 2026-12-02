// Синхронизирует ручной набор улучшений (data/upgrades-final.json) с data/properties.json.
// Нужен, когда правки вносятся только в ручной набор, без полной пересборки каталога.
import fs from 'node:fs/promises';

const final = JSON.parse(await fs.readFile('data/upgrades-final.json', 'utf8'));
const data = JSON.parse(await fs.readFile('data/properties.json', 'utf8'));

const upgrades = {};
for (const [type, groups] of Object.entries(final)) {
  const flat = [];
  for (const [group, g] of Object.entries(groups)) {
    for (const v of g.variants || []) {
      flat.push({ name: v.name, price: Math.max(0, Number(v.price) || 0), priceMax: 0, group });
    }
  }
  upgrades[type] = flat;
}

// типы, которых нет в ручном наборе, оставляем как были
const keep = {};
for (const [type, list] of Object.entries(data.upgrades || {})) {
  if (!upgrades[type]) keep[type] = list;
}
data.upgrades = { ...upgrades, ...keep };

await fs.writeFile('data/properties.json', JSON.stringify(data, null, 1));
console.log(
  Object.entries(data.upgrades)
    .map(([t, l]) => `${t}:${l.length}`)
    .join(', '),
);
