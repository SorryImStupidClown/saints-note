// Синхронизирует ручной набор улучшений (data/upgrades-final.json) с data/properties.json.
// Нужен, когда правки вносятся только в ручной набор, без полной пересборки каталога.
import fs from 'node:fs/promises';

const final = JSON.parse(await fs.readFile('data/upgrades-final.json', 'utf8'));
const data = JSON.parse(await fs.readFile('data/properties.json', 'utf8'));

// улучшения конкретного объекта (по id) — перекрывают набор своего типа
const perObject = JSON.parse(await fs.readFile('data/upgrades-objects.json', 'utf8').catch(() => '{}'));
const objects = new Map(data.properties.map((p) => [p.id, p]));

function flatten(groups) {
  const flat = [];
  for (const [group, g] of Object.entries(groups)) {
    for (const v of g.variants || []) {
      flat.push({ name: v.name, price: Math.max(0, Number(v.price) || 0), priceMax: 0, group });
    }
  }
  return flat;
}

const upgrades = {};
for (const [type, groups] of Object.entries(final)) upgrades[type] = flatten(groups);

for (const [id, groups] of Object.entries(perObject)) {
  const prop = objects.get(id);
  if (!prop) {
    console.error(`Нет объекта с id ${id}`);
    process.exitCode = 1;
    continue;
  }
  prop.upgrades = flatten(groups);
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
for (const id of Object.keys(perObject)) console.log(`объект ${id}: ${objects.get(id)?.upgrades?.length ?? 0}`);
