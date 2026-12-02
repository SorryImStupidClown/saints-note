// Сборка data/properties.json: каталог объектов GTA Online с ценами и наборами улучшений.
import fs from 'node:fs/promises';

const texts = JSON.parse(await fs.readFile('data/properties-wikitext.json', 'utf8'));

const TYPE_BY_PAGE = {
  'Agencies': 'Агентство',
  'Arcades': 'Аркада',
  'Auto Shops': 'Автомастерская',
  'Bail Offices': 'Офис залога',
  'Bunkers': 'Бункер',
  'Clubhouses': 'Байк-клуб',
  'Facilities': 'Фасилити',
  'Nightclubs': 'Ночной клуб',
  'Offices': 'Офис',
  'Salvage Yards': 'Свалка',
  'Warehouses': 'Склад',
  'Vehicle Warehouses': 'Склад транспорта',
  'Hangars': 'Ангар',
  'Smoke on the Water (GTA Online)': 'Магазин',
  'Hands On Car Wash (GTA Online)': 'Мойка',
  'Higgins Helitours (GTA Online)': 'Вертодром',
  'Methamphetamine Lab': 'Лаборатория',
};

const strip = (s) => String(s || '')
  .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
  .replace(/<ref[^>]*\/>/gi, '')
  .replace(/\{\{Small\|([^}]*)\}\}/gi, '$1')
  .replace(/\{\{Gallery[\s\S]*?\}\}/gi, ' ')
  .replace(/\{\{DLC\|([^}]*)\}\}/gi, '$1')
  .replace(/\{\{[^}]*\}\}/g, ' ')
  .replace(/\[\[File:[^\]]*\]\]/gi, ' ')
  .replace(/\[\[[^\]|]*\|([^\]]*)\]\]/g, '$1')
  .replace(/\[\[([^\]]*)\]\]/g, '$1')
  .replace(/'''?/g, '')
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ')
  .replace(/"/g, '')
  .replace(/\s+/g, ' ')
  .trim();

const money = (s) => {
  const nums = [...String(s).matchAll(/\$\s*([\d,]{3,})/g)].map((m) => Number(m[1].replace(/,/g, ''))).filter((n) => n >= 1000);
  if (!nums.length) return null;
  return { min: Math.min(...nums), max: Math.max(...nums) };
};

const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60);

function rowsOf(table) {
  return table.split(/\n\|-\s*\n/).slice(1).map((r) => {
    const cells = [];
    let current = null;
    for (const line of r.split('\n')) {
      if (line.startsWith('|}')) break;
      if (line.startsWith('|') && !line.startsWith('|+')) {
        const body = line.slice(1);
        const sep = body.indexOf('|');
        const head = sep === -1 ? '' : body.slice(0, sep);
        const looksAttr = /^(class|style|colspan|rowspan|width|align|scope)\s*=|^\s*$/.test(head) || /colspan|rowspan/.test(head);
        const value = looksAttr && sep !== -1 ? body.slice(sep + 1) : body;
        if (current !== null) cells.push(current);
        current = value;
      } else if (current !== null) {
        current += '\n' + line;
      }
    }
    if (current !== null) cells.push(current);
    const arr = cells.map(strip).filter((c) => c && !/^(\d+px|thumb|center)/.test(c));
    const file = (r.match(/\[\[File:([^|\]]+)/) || [])[1] || '';
    arr.image = file.trim();
    return arr;
  }).filter((cells) => cells.length);
}

const tables = (text) => [...text.matchAll(/\{\|[\s\S]*?\n\|\}/g)].map((m) => m[0]);

function headOf(table) {
  const out = [];
  for (const line of table.split('\n')) {
    if (line.startsWith('{|') || line.startsWith('|-')) continue;
    if (line.startsWith('|+')) { out.push(strip(line.slice(2))); continue; }
    if (line.startsWith('!')) { out.push(...line.slice(1).split('!!').map(strip)); continue; }
    break;
  }
  return out.join(' | ');
}

const NAMEISH = /(location|name|bunker|clubhouse|facility|agency|arcade|salvage|office|warehouse|garage|hangar|shop|interior)/i;
const REJECT = /(option|customization|interior|lighting|style|scheme|mural|floor|equipment|staff|security|upgrade|beverage)/i;

const GROUP_RU = {
  interiors: 'Интерьер', interior: 'Интерьер', 'customizations': 'Опции',
  'customization options': 'Опции', customization: 'Опции', 'name': 'Оснащение',
  'nightclub style': 'Интерьер', 'bunker style': 'Интерьер', 'facility style': 'Интерьер',
  'office style': 'Интерьер', style: 'Интерьер', mural: 'Мурал', equipment: 'Оборудование',
  staff: 'Персонал', security: 'Безопасность', storage: 'Склад', garage: 'Гараж',
  signage: 'Вывески', lighting: 'Освещение', art: 'Искусство', wallpaper: 'Обои',
  graphics: 'Графика', 'vehicle workshop': 'Мастерская',
  extras: 'Оснащение', 'custom auto shop': 'Автомастерская', 'floor graphics': 'Графика',
  'office furniture': 'Мебель', 'living quarters': 'Жилые помещения', workshop: 'Мастерская',
  'high score screens': 'Экраны', 'personal quarters': 'Личные апартаменты',
  'shooting range': 'Тир', 'gun locker': 'Оружейный шкаф', transportation: 'Транспорт',
  'nightclub name': 'Название клуба', dancers: 'Танцоры', 'dry ice': 'Сухой лёд',
  basement: 'Подвал', floor: 'Пол', 'neon art': 'Неон', 'hangar style': 'Интерьер',
  upgrades: 'Улучшения', 'light rig': 'Световое оборудование',
};
const groupRu = (s) => {
  const key = String(s || '').toLowerCase().trim();
  return GROUP_RU[key] || (s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Опции');
};
// строки-заголовки групп повторяются как «опция» — убираем их, если в группе есть выбор
const HEADER_ALIAS = {
  'Интерьер': ['style', 'interior', 'interiors', 'bunker style', 'nightclub style', 'facility style', 'office style', 'hangar style', 'custom auto shop'],
  'Мурал': ['mural'],
  'Пол': ['floor'],
  'Неон': ['neon art'],
  'Освещение': ['lighting'],
  'Вывески': ['signage'],
  'Emblem': ['emblem'],
  'Car Lift': ['car lift'],
  'Танцоры': ['dancers'],
  'Жилые помещения': ['living quarters'],
  'Световое оборудование': ['light rig'],
};
const EXCLUSIVE_GROUPS = new Set(['Интерьер', 'Мурал', 'Пол', 'Неон', 'Освещение', 'Вывески', 'Графика', 'Автомастерская', 'Emblem', 'Car Lift', 'Tow Truck', 'Танцоры', 'Жилые помещения', 'Личные апартаменты', 'Световое оборудование']);
const groupOfHeading = (text, table) => {
  const idx = text.indexOf(table);
  if (idx <= 0) return '';
  const m = [...text.slice(0, idx).matchAll(/^(={2,4})\s*(.+?)\s*\1\s*$/gm)].pop();
  return m ? strip(m[2]) : '';
};
const groupOfHead = (head) => {
  const first = String(head).split('|')[0].trim();
  return /(interior|style)/i.test(first) ? first : '';
};

const properties = [];
const upgrades = {};
const images = {};
const report = [];
const linked = {}; // имя каталога -> имя личной записи (дома с адресом)
const twinIndex = new Map();

/* ---- апартаменты: отдельная страница Apartments со списком адресов ---- */
const APARTMENTS_PAGE = 'Apartments';
const APT_ALIAS = { '4 Hangman Avenue': '4 Hangman Ave' };
if (!texts[APARTMENTS_PAGE]) texts[APARTMENTS_PAGE] = await fs.readFile('data/apartments-wikitext.txt', 'utf8').catch(() => '');
if (texts[APARTMENTS_PAGE]) {
  // отдельные страницы адресов уже разобраны — пригодится для цен и фото
  const pageByName = new Map(properties.map((p) => [p.name.toLowerCase(), p]));
  const aptText = texts[APARTMENTS_PAGE];
  let aptCount = 0;
  for (const table of tables(aptText)) {
    const head = headOf(table);
    if (!/address/i.test(head) || !/price/i.test(head)) continue;
    for (const cells of rowsOf(table)) {
      const priceCell = cells.find((c) => /\$\s*[\d,]{3,}/.test(c));
      if (!priceCell) continue;
      const name = (cells[0] || '').replace(/^\d+$/, '').trim();
      if (!name || name.length < 4 || name.length > 70) continue;
      if (/^(price|address)$/i.test(name)) continue;
      const price = money(priceCell);
      const src = pageByName.get(name.toLowerCase()) || pageByName.get((APT_ALIAS[name] || '').toLowerCase());
      const id = slug(name);
      if (properties.some((x) => x.id === id && x.inPage)) {
        // запись уже создана из отдельной страницы адреса — просто уточняем цену
        const ex = properties.find((x) => x.id === id);
        ex.price = price?.min || ex.price;
        ex.type = 'Апартаменты';
        aptCount++;
        continue;
      }
      if (src) {
        const ex = properties.find((x) => x.id === src.id);
        if (ex) {
          properties = properties.filter((x) => x !== ex);
          properties.push({ ...ex, id, name, type: 'Апартаменты', price: price?.min || ex.price, inPage: true });
          if (images[ex.id] && !images[id]) images[id] = images[ex.id];
          aptCount++;
          continue;
        }
      }
      if (add(name, 'Апартаменты', price, { page: APARTMENTS_PAGE, image: cells.image, capacity: 10 })) aptCount++;
    }
  }
  report.push(`${APARTMENTS_PAGE} → Апартаменты: ${aptCount}`);
}

// ручные наборы улучшений (группы + варианты с ценами)
const manualUpgrades = JSON.parse(await fs.readFile('data/upgrades-final.json', 'utf8').catch(() => '{}'));
for (const [type, groups] of Object.entries(manualUpgrades)) {
  delete upgrades[type];
  const flat = [];
  for (const [group, data] of Object.entries(groups)) {
    for (const v of data.variants || []) {
      flat.push({ name: v.name, price: Math.max(0, Number(v.price) || 0), priceMax: 0, group });
    }
  }
  upgrades[type] = flat;
}
const perPageCount = {};

function add(name, type, price, extra = {}) {
  let clean = strip(name).replace(/\s*Formerly:.*$/i, '').replace(/\s*:\s*$/, '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length < 3) return false;
  if (/^(price|location|name|image|description|option)$/i.test(clean)) return false;
  if (clean.length > 70) return false;
  const p = {
    id: slug(clean),
    name: clean,
    type,
    location: extra.location || '',
    price: price?.min || 0,
    priceMax: price && price.max > price.min ? price.max : 0,
    capacity: extra.capacity || 0,
    page: extra.page || '',
  };
  if (properties.some((x) => x.id === p.id)) return false;
  properties.push(p);
  if (extra.image) images[p.id] = extra.image;
  const norm = (s) => String(s).toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '');
  const twin = properties[twinIndex.get(norm(p.name))];
  if (twin) {
    twin.price = Math.max(twin.price || 0, p.price || 0);
    twin.priceMax = Math.max(twin.priceMax || 0, p.priceMax || 0);
    if (!images[twin.id] && images[p.id]) images[twin.id] = images[p.id];
    linked[p.id] = twin.name;
    return false;
  }
  twinIndex.set(norm(p.name), properties.length);
  return true;
}


/* ---- сводные страницы: по строке на каждый покупаемый адрес ---- */
// страницы, где есть только улучшения (гаражи офиса дополняют набор «Офиса»)
const UPGRADE_ONLY_PAGES = { 'Office Garages': 'Офис' };

for (const [page, type] of [...Object.entries(TYPE_BY_PAGE), ...Object.entries(UPGRADE_ONLY_PAGES)]) {
  const text = texts[page];
  if (!text) { report.push(`${page}: нет текста`); continue; }
  const all = tables(text);
  const used = new Set();
  let cand = all.filter((t) => /price/i.test(headOf(t)) && NAMEISH.test(headOf(t)) && !REJECT.test(headOf(t)));
  const withLoc = cand.filter((t) => /location/i.test(headOf(t)));
  if (withLoc.length) cand = withLoc;
  if (!cand.length) { cand = []; report.push(`${page}: только улучшения`); }

  let added = 0;
  for (const table of cand) {
    used.add(table);
    for (const cells of rowsOf(table)) {
      const priceCell = cells.find((c) => /\$\s*[\d,]{3,}/.test(c));
      if (!priceCell) continue;
      if (add(cells[0], type, money(priceCell), { page, image: cells.image })) added++;
    }
  }
  perPageCount[page] = added;
  report.push(`${page} → ${type}: ${added}`);

  const list = [];
  for (const table of all) {
    if (used.has(table)) continue;
    const head = headOf(table);
    if (!/price/i.test(head)) continue;
    if (!/\$\s*[\d,]{3,}/.test(table)) continue;
    if (/(beverage|drink|salary|fee)/i.test(head)) continue;
    const hasCategory = /(category|section|option)/i.test(head);
    let base = groupOfHeading(text, table) || groupOfHead(head) || 'Опции';
    let lastCat = '';
    for (const cells of rowsOf(table)) {
      const priceCell = cells.find((c) => /\$\s*[\d,]{3,}/.test(c));
      if (!priceCell) continue;
      const price = money(priceCell);
      if (!price) continue;
      const texts = cells.filter((c) => c !== priceCell && !/\$\s*[\d,]/.test(c) && /[A-Za-zА-Яа-я]/.test(c));
      const first = texts[0] || '';
      if (hasCategory && texts.length >= 2 && first && first.length <= 40) lastCat = first;
      let nm = first;
      nm = nm.replace(/^\s*:\s*/, '').replace(/\s*:\s*$/, '').replace(/\s*\*+\s*$/, '').trim();
      if (!nm || nm.length > 46) continue;
      if (/^\*/.test(nm)) continue;
      if ((nm.match(/:/g) || []).length > 1) continue;
      const group = groupRu(hasCategory && lastCat ? lastCat : base);
      if (nm.toLowerCase() === group.toLowerCase()) continue;
      if (list.some((u) => u.name === nm)) continue;
      list.push({ name: nm, price: price.min, priceMax: price.max > price.min ? price.max : 0, group });
    }
  }
  if (list.length) {
    const counts = {};
    for (const u of list) counts[u.group] = (counts[u.group] || 0) + 1;
    const cleaned = list.filter((u) => {
      const aliases = HEADER_ALIAS[u.group] || [];
      return !(counts[u.group] > 1 && aliases.includes(u.name.toLowerCase()));
    });
    const existing = manualUpgrades[type] ? [] : (upgrades[type] || []);
    const merged = [...existing];
    for (const it of cleaned) if (!merged.some((x) => x.name === it.name)) merged.push(it);
    if (!manualUpgrades[type]) { upgrades[type] = merged; report.push(`   улучшения: ${merged.length}`); }
  }
}

/* ---- запасной разбор по инфобоксу: дома, гаражи, одиночные бизнесы ---- */
for (const [page, text] of Object.entries(texts)) {
  if (TYPE_BY_PAGE[page] && perPageCount[page]) continue;
  const m = text.match(/\{\{Infobox (?:location|safehouse)/i);
  if (!m) continue;
  const ib = text.slice(m.index);
  const field = (name) => {
    const re = new RegExp('\\|\\s*' + name + '\\s*=([\\s\\S]*?)(?=\\n\\|\\s*[a-z_]+\\s*=|\\n\\}\\})', 'i');
    return strip((ib.match(re) || [])[1] || '');
  };
  const rawPrice = field('price');
  if (!rawPrice) continue;
  const price = money(rawPrice);
  if (!price) continue;
  const style = field('style');
  const ibType = field('type').toLowerCase();
  const garageField = field('garage') || field('garagecap');
  const capacity = Number((garageField.match(/(\d+)\s*(?:vehicle|car)/i) || [])[1] || 0);
  const type = /garage/i.test(ibType) || (/garage/i.test(style) && !/apartment|penthouse/i.test(style)) ? 'Гараж'
    : /warehouse|storage/i.test(ibType) ? 'Склад'
    : /apartment|penthouse/i.test(ibType) ? 'Апартаменты'
    : /hangar/i.test(ibType) ? 'Ангар'
    : /factory/i.test(ibType) ? 'Фабрика'
    : /apartment|penthouse/i.test(style) ? 'Апартаменты'
    : /house|mansion|villa/i.test(style) ? 'Апартаменты'
    : TYPE_BY_PAGE[page] || 'Апартаменты';
  // «дом» отдельным типом больше не нужен — это те же апартаменты
  const title = field('name').replace(/^\d+px\s*/i, '') || page;
  add(title || page, type, price, { page, capacity, image: field('image') });
  report.push(`${page} (infobox) → ${type}`);
}

/* ---- вместимость по умолчанию для каждого типа ---- */
const CAP = { 'Апартаменты': 10, 'Дом': 10, 'Гараж': 10, 'Офис': 0, 'Гараж офиса': 20, 'Бункер': 0, 'Фасилити': 0, 'Ночной клуб': 0, 'Аркада': 10, 'Агентство': 20, 'Автомастерская': 10, 'Байк-клуб': 10, 'Свалка': 10, 'Ангар': 20, 'Склад': 0, 'Склад транспорта': 0, 'Офис залога': 0, 'Магазин': 0, 'Мойка': 0, 'Вертодром': 0, 'Лаборатория': 0 };
for (const p of properties) if (!p.capacity && CAP[p.type]) p.capacity = CAP[p.type];

properties.sort((a, b) => a.type.localeCompare(b.type, 'ru') || a.name.localeCompare(b.name, 'ru'));
await fs.writeFile('data/properties.json', JSON.stringify({ properties, upgrades }, null, 1));
await fs.writeFile('data/property-images.json', JSON.stringify(images, null, 1));

// русские названия объектов и типов (data/ru-names.json) — сразу после пересборки
await import('./translate-properties.mjs');

const withImg = properties.filter((p) => images[p.id]).length;
console.log('images', withImg, '/', properties.length);

const byType = {};
for (const p of properties) byType[p.type] = (byType[p.type] || 0) + 1;
console.log('properties', properties.length, 'types', Object.keys(byType).length);
console.log(byType);
console.log('upgrades', Object.entries(upgrades).map(([k, v]) => `${k}:${v.length}`).join(', '));
console.log(report.join('\n'));