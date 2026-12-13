// Дополняет data/upgrades-final.json типом «Склад» (склад транспорта) — там названия остались на английском.
import fs from 'node:fs/promises';

const final = JSON.parse(await fs.readFile('data/upgrades-final.json', 'utf8'));
const data = JSON.parse(await fs.readFile('data/properties.json', 'utf8'));

if (!final['Склад']) {
  const rows = data.upgrades?.['Склад'] || [];
  const RU = {
    'Armor Upgrade': 'Улучшение брони',
    'Bulletproof Tires': 'Пуленепробиваемые шины',
    'Jammer Upgrade': 'Улучшение глушилки',
    'Speed Upgrade': 'Улучшение скорости',
  };
  final['Склад'] = {
    'Транспорт': {
      single: false,
      variants: rows.map((u) => ({ name: RU[u.name] || u.name, price: Math.max(0, Number(u.price) || 0) })),
    },
  };
  await fs.writeFile('data/upgrades-final.json', JSON.stringify(final, null, 1));
  console.log('Склад добавлен:', final['Склад']['Транспорт'].variants.map((v) => v.name).join(', '));
} else {
  console.log('Склад уже есть');
}
