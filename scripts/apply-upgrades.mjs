// Синхронизирует ручной набор улучшений (data/upgrades-final.json) с data/properties.json.
// Нужен, когда правки вносятся только в ручной набор, без полной пересборки каталога.
import fs from 'node:fs/promises';

const final = JSON.parse(await fs.readFile('data/upgrades-final.json', 'utf8'));
const data = JSON.parse(await fs.readFile('data/properties.json', 'utf8'));

// улучшения конкретного объекта (по id) — перекрывают набор своего типа
const perObject = JSON.parse(await fs.readFile('data/upgrades-objects.json', 'utf8').catch(() => '{}'));
// условия показа: какие группы открываются после покупки чего-то другого
const requires = JSON.parse(await fs.readFile('data/upgrade-requires.json', 'utf8').catch(() => ({})));
const objects = new Map(data.properties.map((p) => [p.id, p]));

function flatten(groups, conds = {}) {
  const flat = [];
  for (const [group, g] of Object.entries(groups)) {
    const cond = conds[group] || {};
    for (const v of g.variants || []) {
      const row = { name: v.name, price: Math.max(0, Number(v.price) || 0), priceMax: 0, group };
      if (cond.requires) row.requires = cond.requires;
      if (cond.requiresGroup) row.requiresGroup = cond.requiresGroup;
      flat.push(row);
    }
  }
  return flat;
}

const upgrades = {};
for (const [type, groups] of Object.entries(final)) upgrades[type] = flatten(groups, requires[type] || {});

for (const [id, groups] of Object.entries(perObject)) {
  const prop = objects.get(id);
  if (!prop) {
    console.error(`Нет объекта с id ${id}`);
    process.exitCode = 1;
    continue;
  }
  prop.upgrades = flatten(groups, requires[id] || {});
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
