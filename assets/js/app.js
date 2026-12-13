/* ============================================================
   Saints Note — учёт коллекции в GTA Online
   Разделы: машины · воздух · вода · крупный транспорт · недвижимость
   Чистый JS, localStorage, без сборки.
   ============================================================ */
(() => {
  'use strict';

  const CATALOG = window.GTA_CATALOG || [];
  const SEED = window.GTA_SEED || { properties: [], vehicles: [] };
  const DEMO = window.GTA_DEMO || null;
  const PROPS = window.GTA_PROPERTIES || [];
  const UPG = window.GTA_UPGRADES || {};
  const CAR_UPG = window.GTA_CAR_UPGRADES || {};
  const LARGE = window.GTA_LARGE || {};
  const GROUPS = window.GTA_GROUPS || {};
  const TYPE_IMAGES = window.GTA_TYPE_IMAGES || {};
  const CAT_BY_ID = new Map(CATALOG.map((c) => [c.id, c]));
  const STORAGE_KEY = 'gta-garage-v2';

  const UPG_ALIAS = { 'Автосалон': 'Автомастерская', 'Пентхаус': 'Апартаменты', 'Фабрика': 'Склад' };

  // переименования типов: старые сохранения («Свалка») → названия как в игре
  const TYPE_RENAMES = new Map(window.GTA_TYPE_RENAMES || []);
  const renameType = (type) => TYPE_RENAMES.get(type) || type;
  const presetFor = (type) => UPG[type] || UPG[UPG_ALIAS[type]] || UPG[renameType(type)] || [];
  // набор улучшений конкретного объекта (например, пентхаус в казино), если он есть в каталоге
  const presetOf = (prop) => (Array.isArray(prop?.preset) && prop.preset.length ? prop.preset : presetFor(String(prop?.type || '')));
  const CAT_PROP = new Map(PROPS.map((p) => [p.id, p]));

  const CLASS_COLORS = {
    'Open Wheel': '#ef233c', Super: '#ff4fa3', Sports: '#d946ef', 'Sports Classics': '#ffb703',
    Sedans: '#8ecae6', Muscle: '#ff6b35', Coupes: '#c77dff', Compacts: '#ffd166', SUVs: '#8b9dc3',
    Motorcycles: '#f72585', 'Off-Road': '#e0a96d', Vans: '#adb5bd', Commercial: '#ff9f1c',
    Utility: '#b5838d', Cycles: '#9d8df1', Military: '#8d99ae', Service: '#457b9d',
    Planes: '#4cc9f0', Helicopters: '#72efdd', Boats: '#48cae4',
  };
  const CLASS_ORDER = Object.keys(CLASS_COLORS);
  const UNASSIGNED = 'none';
  const SECTION_ORDER = ['cars', 'air', 'water', 'large', 'realty'];
  const GROUP_BY_SECTION = { cars: 'car', air: 'air', water: 'water', large: 'large' };
  const groupMeta = (key) => GROUPS[key] || GROUPS[GROUP_BY_SECTION[key]] || { title: key, kicker: '' };
  const totalText = (value) => (value ? fmtCompact(value) : '$0');

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const uid = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  const moneyFmt = new Intl.NumberFormat('ru-RU');
  const fmtMoney = (n) => (n ? '$' + moneyFmt.format(Math.round(n)) : '—');
  // у некоторых улучшений базовая цена нулевая — показываем «бесплатно», а не прочерк
  const priceLabel = (n) => (Number(n) > 0 ? fmtMoney(n) : 'бесплатно');
  const fmtCompact = (n) => {
    if (!n) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2).replace('.', ',') + ' млрд';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1).replace('.', ',') + ' млн';
    return fmtMoney(n);
  };
  const classColor = (cls) => CLASS_COLORS[cls] || '#ff4fa3';
  const money = (el) => Math.max(0, Number(String(el?.value ?? '').replace(/[^\d]/g, '')) || 0);
  const plural = (n, one, few, many) => {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  };

  const PROPERTY_ICONS = {
    'Дом': '<path d="M4 11 12 4l8 7v9H4z"/><path d="M9 20v-6h6v6"/>',
    'Апартаменты': '<path d="M4 11 12 4l8 7v9H4z"/><path d="M9 20v-6h6v6"/>',
    'Пентхаус': '<path d="M3 20h18M5 20V8h14v12"/><path d="M8 20v-5h8v5"/><path d="M12 3v5M9 6h6"/>',
    'Особняк': '<path d="M2 20h20M4 20V11l8-6 8 6v9"/><path d="M9 20v-5h6v5"/><path d="M4 11h16M7 8V6M17 8V6"/>',
    'Гараж': '<path d="M3 20V9l9-5 9 5v11"/><path d="M7 20v-7h10v7"/><path d="M7 16h10"/>',
    'Автосалон': '<path d="M4 15l2-5h12l2 5v4H4z"/><circle cx="8" cy="19" r="1.6"/><circle cx="16" cy="19" r="1.6"/>',
    'Автомастерская': '<path d="M4 15l2-5h12l2 5v4H4z"/><circle cx="8" cy="19" r="1.6"/><circle cx="16" cy="19" r="1.6"/>',
    'Бункер': '<path d="M4 18h16M6 18V9l6-4 6 4v9"/><path d="M10 18v-4h4v4"/>',
    'Байк-клуб': '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17l4-7h5l3 7M9 10h6"/>',
    'Клабхаус': '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17l4-7h5l3 7M9 10h6"/>',
    'Офис': '<path d="M5 21V4h9v17M14 9h5v12M8 8h3M8 12h3M8 16h3"/>',
    'Офис залога': '<path d="M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z"/><path d="m9 12 2 2 4-4"/>',
    'Аркада': '<rect x="3" y="8" width="18" height="10" rx="4"/><path d="M8 13h2M9 12v2M15 13h.01M17 15h.01"/>',
    'Агентство': '<path d="M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z"/><path d="m9 12 2 2 4-4"/>',
    'Ночной клуб': '<path d="M9 18V6l10-2v12"/><circle cx="6" cy="19" r="3"/><circle cx="16" cy="17" r="3"/>',
    'Ангар': '<path d="M3 20h18M5 20V11l7-5 7 5v9"/><path d="M9 20v-5h6v5"/>',
    'Вертолётное бюро': '<path d="M3 20h18M5 20V12l7-5 7 5v8"/><path d="M9 20v-4h6v4"/><path d="M12 3v4M8 5l8 0"/>',
    'Утилизационный цех': '<path d="M4 16h16M6 16V9h5l3 4h4v3"/><circle cx="7" cy="19" r="2"/><circle cx="17" cy="19" r="2"/>',
    'Склад': '<path d="M3 20V9l9-5 9 5v11"/><path d="M7 20v-6h10v6M7 10h10"/>',
    'Склад транспорта': '<path d="M3 20V9l9-5 9 5v11"/><path d="M7 20v-6h10v6M7 10h10"/>',
    'Фасилити': '<path d="M3 20h18M5 20V10l7-5 7 5v10"/><path d="M12 8v6M9 11h6"/>',
    'Фабрика': '<path d="M3 20V10l6 4V10l6 4V8h4v12z"/><path d="M6 16h2M12 16h2"/>',
    'Мастерская на арене': '<path d="M4 15l2-5h12l2 5v4H4z"/><circle cx="8" cy="19" r="1.6"/><circle cx="16" cy="19" r="1.6"/>',
  };
  const propertyIcon = (type) => `<svg viewBox="0 0 24 24" aria-hidden="true">${PROPERTY_ICONS[type] || '<path d="M4 20V8l8-4 8 4v12z"/><path d="M9 20v-6h6v6"/>'}</svg>`;

  /* ---- этажи многоуровневых гаражей ----
     В игре гараж офиса — 60 мест, разбитых на три этажа (по 20 машин).
     Внутри этажа игра делит место на подэтажи A1–A3 (6, 7 и 7 машин), но это
     только раскладка парковки: на сайте подэтажи не нужны, чтобы не усложнять.
     У ночного клуба уровни B1–B4 по 10 машин, у аркады один уровень на 10.
     Этажи нужны только для раскладки — в списке объектов по-прежнему одна строка. */
  const FLOOR_TYPES = {
    'Офис': { labels: ['Гараж · этаж 1', 'Гараж · этаж 2', 'Гараж · этаж 3'] },
    'Ночной клуб': { labels: ['Гараж · уровень B1', 'Гараж · уровень B2', 'Гараж · уровень B3', 'Гараж · уровень B4'] },
    'Аркада': { labels: ['Гараж'] },
    // у особняка гараж на 20 машин разбит на два подземных уровня по 10
    'Особняк': { labels: ['Гараж · уровень B1', 'Гараж · уровень B2'] },
  };
  const floorLabels = (p) => (p && FLOOR_TYPES[p.type] ? FLOOR_TYPES[p.type].labels : []);
  // индекс этажа из сохранения: null — этаж не выбран
  const vehicleFloor = (v) => {
    if (v?.floor === undefined || v?.floor === null || v?.floor === '') return null;
    const n = Number(v.floor);
    return Number.isFinite(n) ? n : null;
  };
  const floorLabelOf = (property, floor) => {
    const labels = floorLabels(property);
    return floor === null || floor === undefined || !labels[floor] ? '' : labels[floor];
  };

  // заметки на этажах объекта: ключ — номер этажа, значение — текст
  function normalizeFloorNotes(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out = {};
    for (const [key, value] of Object.entries(raw)) {
      const n = Number(key);
      const text = String(value ?? '').trim();
      if (Number.isFinite(n) && n >= 0 && text) out[String(n)] = text;
    }
    return out;
  }
  const floorNoteOf = (property, floor) => (floor === null || floor === undefined ? '' : String(property?.floorNotes?.[floor] || ''));
  // «Мурьета-Хайтс (спортивные машины)» — скобки только если заметка есть
  const withNote = (title, note) => (note ? `${title} (${note})` : title);
  // Куда можно поставить транспорт. Предприятия (лаборатории, фермы, склады,
  // фабрики) и бункер в игре личным транспортом не владеют — в выборе их нет.
  const NO_VEHICLE_TYPES = new Set([
    'Производство документов', 'Лаборатория метамфетамина', 'Кокаиновая лаборатория',
    'Фабрика фальшивых денег', 'Ферма марихуаны', 'Лаборатория',
    'Фабрика', 'Магазин', 'Мойка', 'Бункер', 'Склад', 'Склад транспорта',
    'Вертолётное бюро',
  ]);
  const holdsVehicles = (p) => Boolean(p) && !NO_VEHICLE_TYPES.has(p.type);
  // подпись этажа с заметкой: «Гараж · этаж 1 (спорткары)»
  const floorTitleOf = (property, floor) => withNote(floorLabelOf(property, floor), floorNoteOf(property, floor));

  /* ---------------- состояние ---------------- */

  const normalizeUpgrades = (list) => (Array.isArray(list) ? list : []).map((u) => ({
    id: String(u?.id || uid('up')),
    name: String(u?.name || 'Улучшение'),
    price: Math.max(0, Number(u?.price) || 0),
    priceMax: Math.max(0, Number(u?.priceMax) || 0),
    bought: u?.bought !== false,
    group: String(u?.group || ''),
    // этажи стилевого улучшения (пол, интерьер, стены): [0, 2]
    floors: Array.isArray(u?.floors) ? u.floors.map(Number).filter((n) => Number.isFinite(n)).sort((a, b) => a - b) : [],
  }));

  function normalizeState(raw) {
    const properties = (Array.isArray(raw?.properties) ? raw.properties : []).map((p, i) => ({
      id: String(p?.id || uid('p') + i),
      // id в каталоге недвижимости — по нему находится набор улучшений конкретного объекта
      catalogId: p?.catalogId ? String(p.catalogId) : '',
      name: String(p?.name || 'Без названия'),
      type: renameType(String(p?.type || 'Объект')),
      location: String(p?.location || ''),
      capacity: Math.max(0, Math.min(500, Number(p?.capacity) || 0)),
      image: typeof p?.image === 'string' ? p.image : '',
      note: String(p?.note || ''),
      // заметки по этажам: { "0": "спорткары", "1": "классика" }
      floorNotes: normalizeFloorNotes(p?.floorNotes),
      price: Math.max(0, Number(p?.price) || 0),
      priceMax: Math.max(0, Number(p?.priceMax) || 0),
      owned: p?.owned !== false,
      upgrades: Array.isArray(p?.upgrades)
        ? normalizeUpgrades(p.upgrades)
        : presetFor(String(p?.type || '')).map((u) => ({ id: uid('up'), name: u.name, price: u.price, bought: false, group: u.group || 'Прочее' })),
    }));
    const ids = new Set(properties.map((p) => p.id));
    const vehicles = (Array.isArray(raw?.vehicles) ? raw.vehicles : []).map((v, i) => {
      const cat = v?.catalogId ? CAT_BY_ID.get(String(v.catalogId)) : null;
      return {
        id: String(v?.id || uid('v') + i),
        catalogId: v?.catalogId ? String(v.catalogId) : null,
        name: String(v?.name || 'Машина'),
        manufacturer: String(v?.manufacturer || ''),
        class: String(v?.class || cat?.c || ''),
        group: v?.group || cat?.g || 'car',
        price: Math.max(0, Number(v?.price) || 0),
        image: typeof v?.image === 'string' ? v.image : '',
        propertyId: ids.has(v?.propertyId) ? v.propertyId : null,
        plate: String(v?.plate || ''),
        color: typeof v?.color === 'string' ? v.color : '',
        note: String(v?.note || ''),
        addedAt: Number(v?.addedAt) || Date.now() - i * 1000,
        upgrades: normalizeUpgrades(v?.upgrades),
        floor: vehicleFloor(v),
      };
    });
    return { properties, vehicles };
  }

  const clone = (obj) => JSON.parse(JSON.stringify(obj));
  const initialState = () => normalizeState({ properties: SEED.properties, vehicles: SEED.vehicles });
  const demoState = () => normalizeState(clone(DEMO || SEED));

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return initialState();
      return normalizeState(JSON.parse(raw));
    } catch (err) {
      console.warn('Не удалось прочитать сохранение', err);
      return initialState();
    }
  }

  let quotaWarned = false;
  function saveState() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (err) {
      console.warn('Не удалось сохранить', err);
      if (!quotaWarned) {
        quotaWarned = true;
        toast('Не хватает места в браузере для сохранения. Сделайте экспорт.', { type: 'warn', duration: 6000 });
      }
    }
  }

  let state = loadState();
  let hadSavedState = false;
  try { hadSavedState = localStorage.getItem(STORAGE_KEY) !== null; } catch { /* приватный режим */ }

  const ui = {
    section: 'cars', q: '', propertyId: 'all', cls: 'all', sort: 'added',
    catalogQ: '', catalogCls: 'all', catalogLimit: 48, selected: null,
    propQ: '', propType: 'all', pickQ: '', pickType: 'all',
  };

  let currentDetailId = null;
  let confirmCallback = null;
  let pendingImport = null;
  // что улучшаем: объект недвижимости или транспорт
  let upgradeTarget = null; // { kind: 'property' | 'vehicle', id }

  const propertyById = (id) => state.properties.find((p) => p.id === id) || null;
  const vehicleById = (id) => state.vehicles.find((v) => v.id === id) || null;
  const usedIn = (propertyId) => state.vehicles.filter((v) => (v.propertyId || null) === propertyId).length;
  const vehicleImage = (v) => v.image || CAT_BY_ID.get(v.catalogId)?.i || '';
  const propertyImage = (p) => p.image || TYPE_IMAGES[p.type] || '';
  const propertyName = (v) => propertyById(v.propertyId)?.name || 'Без гаража';
  const groupOf = (v) => v.group || CAT_BY_ID.get(v.catalogId)?.g || 'car';
  const preferredProperty = () => (ui.propertyId !== 'all' && ui.propertyId !== UNASSIGNED ? ui.propertyId : state.properties[0]?.id || '');
  const isRealty = () => ui.section === 'realty';
  const allowsProperty = () => ui.section === 'cars';

  /* ---------------- итоги ---------------- */

  const upgradesSum = (list, onlyBought = true) =>
    (list || []).reduce((sum, u) => sum + (onlyBought && !u.bought ? 0 : Number(u.price) || 0), 0);
  const vehiclesValue = (list) => list.reduce((sum, v) => sum + (Number(v.price) || 0), 0);
  const vehiclesUpgrades = (list) => list.reduce((sum, v) => sum + upgradesSum(v.upgrades), 0);
  const sectionVehicles = (section) => state.vehicles.filter((v) => groupOf(v) === GROUP_BY_SECTION[section]);

  function propertyValue(p) {
    if (!p.owned) return 0;
    return (Number(p.price) || 0) + upgradesSum(p.upgrades);
  }
  const ownedProperties = () => state.properties.filter((p) => p.owned);

  function totals() {
    const per = {};
    for (const key of ['car', 'air', 'water', 'large']) {
      const list = state.vehicles.filter((v) => groupOf(v) === key);
      per[key] = { count: list.length, value: vehiclesValue(list) + vehiclesUpgrades(list) };
    }
    per.realty = {
      count: ownedProperties().length,
      value: ownedProperties().reduce((s, p) => s + propertyValue(p), 0),
    };
    const all = Object.values(per).reduce((s, x) => s + x.value, 0);
    return { per, all };
  }

  /* ---------------- отрисовка ---------------- */

  function renderAll() {
    renderNav();
    renderStats();
    renderSidebar();
    renderClassOptions();
    renderCollection();
  }

  function renderNav() {
    $('#section-nav').innerHTML = SECTION_ORDER.map((key) => {
      const g = groupMeta(key);
      const t = totals().per[GROUP_BY_SECTION[key] || 'realty'];
      const value = t.value;
      return `
        <button class="section-tab ${ui.section === key ? 'is-active' : ''}" data-section="${key}" type="button">
          <span class="st-name">${esc(g.title)}</span>
          <span class="st-meta">${t.count} · ${totalText(value)}</span>
        </button>`;
    }).join('');

    const label = { cars: 'Машина', air: 'Самолёт', water: 'Катер', large: 'Крупный', realty: 'Объект' }[ui.section];
    const addBtn = $('[data-action="add-vehicle"] span');
    if (addBtn) addBtn.textContent = label;
  }

  function renderStats() {
    const t = totals();
    const cars = sectionVehicles('cars');
    const capacity = state.properties.reduce((sum, p) => sum + (Number(p.capacity) || 0), 0);
    const pct = capacity ? Math.min(100, Math.round((cars.length / capacity) * 100)) : 0;
    const free = Math.max(0, capacity - cars.length);
    const vehiclesCount = state.vehicles.length;

    $('#stats').innerHTML = `
      <div class="stat">
        <span class="stat-value">${vehiclesCount}</span>
        <span class="stat-label">единиц транспорта</span>
      </div>
      <div class="stat stat-accent">
        <span class="stat-value">${fmtCompact(t.all)}</span>
        <span class="stat-label">потрачено всего</span>
      </div>
      <div class="stat">
        <span class="stat-value">${t.per.realty.count}</span>
        <span class="stat-label">объектов куплено</span>
      </div>
      <div class="stat">
        <span class="stat-value">${free}</span>
        <span class="stat-label">свободных мест</span>
      </div>
      <div class="stat stat-wide">
        <div>
          <span class="stat-value">${cars.length}<span class="muted" style="font-size:0.55em"> / ${capacity}</span></span>
          <span class="stat-label">мест занято</span>
        </div>
        <div class="cap">
          <div class="cap-track"><div class="cap-fill ${pct >= 100 ? 'is-full' : ''}" style="width:${pct}%"></div></div>
          <div class="cap-text">${free} свободно${cars.length > capacity && capacity ? ' · есть переполнение' : ''}</div>
        </div>
      </div>`;
  }

  function renderSidebar() {
    const sidebar = $('.sidebar');
    sidebar.hidden = !allowsProperty();
    if (!allowsProperty()) return;

    const list = $('#property-list');
    const total = state.vehicles.filter((v) => groupOf(v) === 'car').length;
    const unassigned = state.vehicles.filter((v) => groupOf(v) === 'car' && !propertyById(v.propertyId)).length;

    let html = `
      <div class="property-card property-all ${ui.propertyId === 'all' ? 'is-active' : ''}" data-property="all" role="button" tabindex="0">
        <div class="property-thumb" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg></div>
        <div class="property-main">
          <span class="property-name">Все объекты</span>
          <span class="property-meta">вся коллекция целиком</span>
        </div>
        <span class="property-count">${total}</span>
      </div>`;

    for (const p of state.properties) {
      const used = usedIn(p.id);
      const cap = Number(p.capacity) || 0;
      const pct = cap ? Math.min(100, Math.round((used / cap) * 100)) : used ? 100 : 0;
      const full = cap > 0 && used >= cap;
      html += `
        <div class="property-card has-edit ${ui.propertyId === p.id ? 'is-active' : ''}" data-property="${esc(p.id)}" role="button" tabindex="0">
          ${propertyImage(p)
            ? `<img class="property-thumb" src="${esc(propertyImage(p))}" alt="" loading="lazy">`
            : `<div class="property-thumb is-empty" aria-hidden="true">${propertyIcon(p.type)}</div>`}
          <div class="property-main">
            <span class="property-name">${esc(p.name)}</span>
            <span class="property-meta">${esc(p.type)}${p.location ? ' · ' + esc(p.location) : ''}${p.note ? ' · ' + esc(p.note) : ''}</span>
            <div class="property-cap"><div class="cap-track"><div class="cap-fill ${full ? 'is-full' : ''}" style="width:${pct}%"></div></div></div>
            ${floorLabels(p).filter((_, i) => floorNoteOf(p, i)).length
              ? `<span class="property-floors">${floorLabels(p).map((label, i) => (floorNoteOf(p, i)
                ? `<span class="property-floor">${esc(label.replace('Гараж · ', ''))}: ${esc(floorNoteOf(p, i))}</span>` : '')).join('')}</span>`
              : ''}
          </div>
          <span class="property-count">${used}</span>
          <button class="property-edit" data-edit-property="${esc(p.id)}" aria-label="Изменить ${esc(p.name)}" title="Изменить объект">
            <svg viewBox="0 0 24 24"><path d="M4 20h4l10-10-4-4L4 16v4zM14 6l4 4"/></svg>
          </button>
        </div>`;
    }

    if (unassigned) {
      html += `
        <div class="property-card ${ui.propertyId === UNASSIGNED ? 'is-active' : ''}" data-property="${UNASSIGNED}" role="button" tabindex="0">
          <div class="property-thumb is-empty" aria-hidden="true">—</div>
          <div class="property-main">
            <span class="property-name">Без гаража</span>
            <span class="property-meta">не привязаны к объекту</span>
          </div>
          <span class="property-count">${unassigned}</span>
        </div>`;
    }

    list.innerHTML = html;
    $('#property-count').textContent = state.properties.length ? `· ${state.properties.length}` : '';
  }

  function renderClassOptions() {
    const used = new Set(state.vehicles.map((v) => v.class).filter(Boolean));
    const classes = [...new Set([...CLASS_ORDER.filter((c) => used.has(c)), ...used])];
    if (ui.cls !== 'all' && !classes.includes(ui.cls)) ui.cls = 'all';
    $('#class-filter').innerHTML = '<option value="all">Все классы</option>' +
      classes.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    $('#class-filter').value = ui.cls;

    const allClasses = [...new Set(CATALOG.map((c) => c.c))].sort((a, b) => {
      const ia = CLASS_ORDER.indexOf(a), ib = CLASS_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b, 'ru');
    });
    $('#catalog-class').innerHTML = '<option value="all">Все классы</option>' +
      allClasses.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    $('#catalog-class').value = ui.catalogCls;

    $('#classes').innerHTML = allClasses.map((c) => `<option value="${esc(c)}"></option>`).join('');
    const makers = [...new Set(CATALOG.map((c) => c.m).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
    $('#manufacturers').innerHTML = makers.map((m) => `<option value="${esc(m)}"></option>`).join('');

    const propTypes = [...new Set([...PROPS.map((p) => p.type), ...state.properties.map((p) => p.type)])].sort((a, b) => a.localeCompare(b, 'ru'));
    $('#type-filter').innerHTML = '<option value="all">Все типы</option>' +
      propTypes.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join('');
    $('#type-filter').value = ui.propType;
    $('#type-list').innerHTML = propTypes.map((t) => `<option value="${esc(t)}"></option>`).join('');
  }

  /* ---------------- список транспорта ---------------- */

  function filteredVehicles() {
    const q = ui.q.toLowerCase().trim();
    const group = GROUP_BY_SECTION[ui.section] || 'car';
    let list = state.vehicles.filter((v) => groupOf(v) === group);

    if (group === 'car') {
      if (ui.propertyId === UNASSIGNED) list = list.filter((v) => !propertyById(v.propertyId));
      else if (ui.propertyId !== 'all') list = list.filter((v) => v.propertyId === ui.propertyId);
    }
    if (ui.cls !== 'all') list = list.filter((v) => v.class === ui.cls);
    if (q) {
      list = list.filter((v) => [v.name, v.manufacturer, v.plate, v.class, v.note]
        .some((field) => String(field || '').toLowerCase().includes(q)));
    }
    const sorters = {
      added: (a, b) => b.addedAt - a.addedAt,
      name: (a, b) => a.name.localeCompare(b.name, 'ru'),
      'price-desc': (a, b) => (b.price || 0) - (a.price || 0),
      'price-asc': (a, b) => (a.price || 0) - (b.price || 0),
    };
    return list.sort(sorters[ui.sort] || sorters.added);
  }

  function renderCollection() {
    const realty = isRealty();
    $('#collection-toolbar-vehicles').hidden = realty;
    $('#collection-toolbar-realty').hidden = !realty;
    $('.workspace').classList.toggle('is-realty', realty);

    const g = groupMeta(realty ? 'realty' : ui.section);
    $('#collection-kicker').textContent = g.kicker || '';

    if (realty) {
      $('#search').placeholder = 'Поиск: ночной клуб, гараж, офис…';
      renderRealty();
    } else {
      $('#search').placeholder = 'Поиск: Adder, Pegassi, номер…';
      renderVehicles();
    }
    renderCollectionHeader();
  }

  function renderCollectionHeader() {
    const realty = isRealty();
    const g = groupMeta(realty ? 'realty' : ui.section);
    const t = totals().per[realty ? 'realty' : GROUP_BY_SECTION[ui.section]];

    if (realty) {
      $('#collection-title').childNodes[0].nodeValue = (g.title || 'Недвижимость') + ' ';
      $('#collection-count').textContent = t.count;
      $('#collection-total').textContent = totalText(t.value);
      return;
    }

    let title = g.title || 'Коллекция';
    if (ui.section === 'cars') {
      const prop = ui.propertyId === 'all' ? null : propertyById(ui.propertyId);
      if (ui.propertyId === UNASSIGNED) { title = 'Без гаража'; $('#collection-kicker').textContent = 'Без привязки'; }
      else if (prop) { title = prop.name; $('#collection-kicker').textContent = prop.type + (prop.location ? ' · ' + prop.location : ''); }
    }
    $('#collection-title').childNodes[0].nodeValue = title + ' ';
    $('#collection-count').textContent = t.count;
    $('#collection-total').textContent = totalText(t.value);
  }

  function renderVehicles() {
    const list = filteredVehicles();
    const grid = $('#vehicle-grid');
    const empty = $('#empty-state');
    const t = totals().per[GROUP_BY_SECTION[ui.section]];

    if (!list.length) {
      grid.innerHTML = '';
      grid.hidden = true;
      empty.hidden = false;
      const hasFilters = ui.q || ui.cls !== 'all' || (ui.section === 'cars' && ui.propertyId !== 'all');
      $('#empty-title').textContent = hasFilters ? 'Ничего не найдено' : 'Здесь пока пусто';
      $('#empty-text').textContent = hasFilters
        ? 'Попробуйте изменить фильтры или строку поиска.'
        : {
          cars: `Добавьте машину из каталога GTA Online — их там ${CATALOG.filter((c) => c.g === 'car').length} штук.`,
          air: `Самолёты и вертолёты из каталога — ${CATALOG.filter((c) => c.g === 'air').length} моделей.`,
          water: `Катера и лодки — ${CATALOG.filter((c) => c.g === 'water').length} моделей.`,
          large: 'Terrorbyte, MOC, Avenger, Kosatka и другая крупная техника.',
        }[ui.section];
      const btn = $('.empty .btn');
      btn.textContent = hasFilters ? 'Сбросить фильтры' : 'Добавить';
      btn.dataset.action = hasFilters ? 'clear-filters' : 'add-vehicle';
      return;
    }

    grid.hidden = false;
    empty.hidden = true;
    grid.className = 'car-grid';

    grid.innerHTML = list.map((v, i) => {
      const img = vehicleImage(v);
      const delay = Math.min(i, 12) * 22;
      const up = (v.upgrades || []).filter((u) => u.bought);
      const upSum = upgradesSum(v.upgrades);
      const floorText = floorTitleOf(propertyById(v.propertyId), vehicleFloor(v));
      return `
        <article class="car-card" data-car="${esc(v.id)}" tabindex="0" role="button" aria-label="${esc(v.name)}" style="animation-delay:${delay}ms">
          <div class="car-media ${img ? '' : 'is-empty'}">
            ${img ? `<img src="${esc(img)}" alt="${esc(v.name)}">` : ''}
            ${v.class ? `<span class="class-pill" style="--cls:${classColor(v.class)}">${esc(v.class)}</span>` : ''}
            ${v.price ? `<span class="car-price">${fmtMoney(v.price)}</span>` : ''}
          </div>
          <div class="car-body">
            <div class="car-name-row"><h3 class="car-name">${esc(v.name)}</h3></div>
            <p class="car-mfr">${esc(v.manufacturer || 'Неизвестный производитель')}</p>
            ${v.note ? `<p class="car-note">${esc(v.note)}</p>` : ''}
            ${up.length ? `<p class="car-upgrades">+${up.length} улучш. · ${fmtCompact(upSum)}</p>` : ''}
            <p class="car-garage">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/></svg>
              <b>${esc(propertyName(v))}</b>${floorText ? `<span class="car-floor">${esc(floorText)}</span>` : ''}
            </p>
          </div>
        </article>`;
    }).join('');

    void t;
  }

  /* ---------------- недвижимость ---------------- */

  function filteredProperties() {
    const q = ui.propQ.toLowerCase().trim();
    let list = state.properties.slice();
    if (ui.propType !== 'all') list = list.filter((p) => p.type === ui.propType);
    if (q) list = list.filter((p) => [p.name, p.type, p.location, p.note].some((f) => String(f || '').toLowerCase().includes(q)));
    return list.sort((a, b) => (Number(b.owned) - Number(a.owned)) || a.type.localeCompare(b.type, 'ru') || a.name.localeCompare(b.name, 'ru'));
  }

  function renderRealty() {
    const list = filteredProperties();
    const grid = $('#vehicle-grid');
    const empty = $('#empty-state');

    if (!list.length) {
      grid.innerHTML = '';
      grid.hidden = true;
      empty.hidden = false;
      $('#empty-title').textContent = ui.propQ || ui.propType !== 'all' ? 'Ничего не найдено' : 'Объектов пока нет';
      $('#empty-text').textContent = 'Добавьте объект из каталога недвижимости GTA Online — там 163 объекта с ценами.';
      const btn = $('.empty .btn');
      btn.textContent = ui.propQ || ui.propType !== 'all' ? 'Сбросить фильтры' : 'Добавить объект';
      btn.dataset.action = ui.propQ || ui.propType !== 'all' ? 'clear-filters' : 'add-property';
      return;
    }

    grid.hidden = false;
    empty.hidden = true;
    grid.className = 'realty-grid';

    grid.innerHTML = list.map((p) => {
      const bought = (p.upgrades || []).filter((u) => u.bought);
      const upSum = upgradesSum(p.upgrades);
      const total = propertyValue(p);
      const img = propertyImage(p);
      return `
        <article class="realty-card ${p.owned ? 'is-owned' : ''} ${p.owned ? '' : 'is-off'}" data-realty="${esc(p.id)}">
          ${img ? `<div class="realty-thumb"><img src="${esc(img)}" alt="${esc(p.name)}" loading="lazy"></div>` : ''}
          <header class="realty-head">
            <span class="realty-type">${esc(p.type)}</span>
            <button class="icon-btn" data-edit-property="${esc(p.id)}" aria-label="Изменить">
              <svg viewBox="0 0 24 24"><path d="M4 20h4l10-10-4-4L4 16v4zM14 6l4 4"/></svg>
            </button>
          </header>
          <h3 class="realty-name">${esc(p.name)}</h3>
          ${p.location ? `<p class="realty-loc">${esc(p.location)}</p>` : ''}
          <dl class="realty-money">
            <div><dt>Покупка</dt><dd>${p.price ? fmtMoney(p.price) : '—'}${p.priceMax ? `<span class="muted"> … ${fmtMoney(p.priceMax)}</span>` : ''}</dd></div>
            <div><dt>Улучшения</dt><dd>${bought.length} из ${(p.upgrades || []).length} · ${fmtCompact(upSum)}</dd></div>
            <div class="realty-total"><dt>Итого</dt><dd>${fmtCompact(total)}</dd></div>
          </dl>
          <footer class="realty-actions">
            <label class="own-toggle">
              <input type="checkbox" data-own="${esc(p.id)}" ${p.owned ? 'checked' : ''}>
              <span>Куплено</span>
            </label>
            <button class="btn btn-ghost btn-sm" data-action="edit-upgrades" data-kind="property" data-id="${esc(p.id)}">Улучшения</button>
          </footer>
        </article>`;
    }).join('');
  }

  /* ---------------- окна ---------------- */

  const openModal = (id) => { const m = document.getElementById(id); if (m) { m.hidden = false; document.body.classList.add('modal-open'); } };
  const closeModal = (modal) => {
    if (!modal) return;
    modal.hidden = true;
    if (!$$('.modal').some((m) => !m.hidden)) document.body.classList.remove('modal-open');
  };
  function closeAllModals() { $$('.modal').forEach((m) => { m.hidden = true; }); document.body.classList.remove('modal-open'); }

  function askConfirm(title, text, okLabel, callback) {
    $('#confirm-title').textContent = title;
    $('#confirm-text').textContent = text;
    $('#confirm-ok').textContent = okLabel || 'Удалить';
    confirmCallback = callback;
    openModal('modal-confirm');
  }

  function toast(message, opts = {}) {
    const { type = '', action, onAction, duration = 3400 } = opts;
    const el = document.createElement('div');
    el.className = 'toast' + (type ? ' is-' + type : '');
    el.innerHTML = `<span>${esc(message)}</span>`;
    if (action) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = action;
      btn.addEventListener('click', () => { onAction?.(); dismiss(); });
      el.appendChild(btn);
    }
    $('#toasts').appendChild(el);
    let timer = setTimeout(dismiss, duration);
    function dismiss() {
      clearTimeout(timer);
      el.classList.add('is-out');
      setTimeout(() => el.remove(), 260);
    }
    el.addEventListener('mouseenter', () => clearTimeout(timer));
    el.addEventListener('mouseleave', () => { timer = setTimeout(dismiss, 1400); });
  }

  /* ---------------- карточка транспорта ---------------- */

  function openDetail(id) {
    const v = vehicleById(id);
    if (!v) return;
    currentDetailId = id;
    renderDetail(v);
    openModal('modal-detail');
  }

  function renderDetail(v) {
    const img = vehicleImage(v);
    const p = propertyById(v.propertyId);
    const group = groupOf(v);
    const preset = presetForCar(v);
    const options = [`<option value="">Без гаража</option>`, ...state.properties.map((prop) =>
      `<option value="${esc(prop.id)}" ${prop.id === v.propertyId ? 'selected' : ''}>${esc(withNote(prop.name, prop.note))}</option>`)].join('');
    const floorText = floorTitleOf(p, vehicleFloor(v));
    const floorOptions = floorLabels(p).map((label, i) =>
      `<option value="${i}" ${vehicleFloor(v) === i ? 'selected' : ''}>${esc(floorTitleOf(p, i))}</option>`).join('');
    const bought = (v.upgrades || []).filter((u) => u.bought);

    $('#detail-content').innerHTML = `
      <div class="detail-media ${img ? '' : 'is-empty'}">
        ${img ? `<img src="${esc(img)}" alt="${esc(v.name)}">` : ''}
      </div>
      <div class="detail-info">
        ${v.class ? `<span class="class-pill" style="--cls:${classColor(v.class)}">${esc(v.class)}</span>` : ''}
        <h2 id="detail-name">${esc(v.name)}</h2>
        <p class="detail-mfr">${esc(v.manufacturer || 'Неизвестный производитель')}</p>
        <dl class="specs">
          <div><dt>Объект</dt><dd>${esc(p ? p.name : 'Без гаража')}</dd></div>
          ${floorOptions ? `<div><dt>Этаж</dt><dd>${esc(floorText || 'не указан')}</dd></div>` : ''}
          <div><dt>Стоимость</dt><dd>${fmtMoney(v.price)}</dd></div>
          <div><dt>Номер</dt><dd>${esc(v.plate || '—')}</dd></div>
          <div><dt>Цвет</dt><dd>${v.color ? `<i class="swatch" style="background:${esc(v.color)}"></i>${esc(v.color)}` : '—'}</dd></div>
          ${bought.length ? `<div><dt>Улучшения</dt><dd>${bought.length} · ${fmtCompact(upgradesSum(v.upgrades))}</dd></div>` : ''}
          ${bought.length ? `<div><dt>Итого</dt><dd>${fmtCompact((Number(v.price) || 0) + upgradesSum(v.upgrades))}</dd></div>` : ''}
        </dl>
        ${v.note ? `<p class="detail-note">«${esc(v.note)}»</p>` : ''}
        <div class="detail-actions">
          <button class="btn btn-primary" data-action="detail-edit" data-id="${esc(v.id)}">Редактировать</button>
          ${preset.length ? `<button class="btn btn-ghost" data-action="edit-upgrades" data-kind="vehicle" data-id="${esc(v.id)}">Улучшения</button>` : ''}
          <button class="btn btn-danger-ghost" data-action="detail-delete" data-id="${esc(v.id)}">Удалить</button>
        </div>
        <label class="move-row">
          <span>Переместить</span>
          <select id="detail-move">${options}</select>
        </label>
        ${floorOptions ? `<label class="move-row">
          <span>Этаж</span>
          <select id="detail-floor">
            <option value="">Этаж не указан</option>
            ${floorOptions}
          </select>
        </label>` : ''}
      </div>`;
  }

  /* ---------------- окно улучшений ---------------- */

  function upgradesFor(kind, id) {
    if (kind === 'property') {
      const p = propertyById(id);
      if (!p) return null;
      return { title: p.name, type: p.type, list: p.upgrades, preset: presetOf(CAT_PROP.get(p.catalogId) || p) };
    }
    const v = vehicleById(id);
    if (!v) return null;
    // у крупного транспорта свой набор, у обычных машин — дрифт-тюнинг и тюнинг Хави
    return { title: v.name, type: v.class, list: v.upgrades, preset: presetForCar(v) };
  }

  // набор улучшений конкретной машины: дрифт-тюнинг и тюнинг Хави, если они есть
  function presetForCar(v) {
    if (LARGE[v?.catalogId]) return LARGE[v.catalogId].upgrades || [];
    return CAR_UPG[v?.catalogId] || [];
  }

  let upgradeDraft = [];

  // группы «только один вариант»: интерьер, мурал, пол, неон, свет, вывески
  const EXCLUSIVE_GROUPS = new Set(['Интерьер', 'Мурал', 'Пол', 'Неон', 'Освещение', 'Вывески', 'Графика', 'Графика пола', 'Автомастерская', 'Emblem', 'Car Lift', 'Tow Truck', 'Танцоры', 'Жилые помещения', 'Личные апартаменты', 'Световое оборудование', 'Стена', 'Мебель', 'Эмблема', 'Свет', 'Тонировка', 'Искусство', 'Обои', 'Отделка', 'Тир', 'Транспорт', 'Лаунж', 'Спальня', 'Гараж — интерьер', 'Гараж — свет', 'Гараж — вывески', 'Гараж — пол', 'Агенты', 'Защита автопилота', 'Гараж', 'Экраны', 'Дверь хранилища', 'Мастерская', 'Оружейный шкаф', 'Название клуба', 'Название организации', 'Цвета', 'Узоры', 'Декор', 'Оттенок']);
  // составные группы («Гараж · освещение») — тоже выбор одного варианта
  const isExclusive = (group) => EXCLUSIVE_GROUPS.has(group) || String(group).includes(' · ');
  const normName = (s) => String(s || '').toLowerCase().replace(/[^a-zа-яё0-9]+/gi, '');

  // Старые сохранения держат английские названия («Equipment Upgrade»),
  // а в каталоге теперь русские («Оборудование»). Сводим их, чтобы не было дублей.
  const RU_ALIAS = {
    'equipmentupgrade': 'Оборудование',
    'staffupgrade': 'Персонал',
    'securityupgrade': 'Охрана',
    'staff': 'Персонал',
    'moneysafe': 'Сейф для денег',
    'gunlocker': 'Оружейный шкаф',
    'accommodation': 'Жилые помещения',
    'accomodation': 'Жилые помещения',
    'organizationname': 'Название',
    'tint': 'Тонировка',
    'carlift': 'Подъёмник',
    'personalquarters': 'Личные апартаменты',
    'membership': 'Членство',
    'gettradrates': 'Договорные тарифы',
    'gettradeates': 'Договорные тарифы',
    'towtruck': 'Эвакуатор',
    'towtruckbeater': 'Эвакуатор Beater',
    'wallsafe': 'Настенный сейф',
    'emblem': 'Эмблема',
    'armorplating': 'Бронирование Burrito',
    'dryice': 'Сухой лёд',
    'equipment': 'Оборудование',
    'security': 'Охрана',
    'staffupgrade': 'Персонал',
    'equipmentupgrade': 'Оборудование',
    // старые названия групп гаража офиса
    'интерьер1': 'Интерьер 1',
    'освещение1': 'Освещение 1',
    'вывески1': 'Вывески 1',
    'пол1': 'Пол 1',
  };
  // ключ сравнения: русское название из каталога или приведённый английский алиас
  const nameKey = (s) => {
    const n = normName(s);
    // снимаем хвост «· этаж» у поэтажных групп, чтобы старые сохранения находились
    return RU_ALIAS[n] ? normName(RU_ALIAS[n]) : n.replace(/этаж$/, '');
  };

  function mergeWithPreset(preset, stored) {
    const rows = [];
    const used = new Set();
    // этажи берём из сохранённой строки, если она была
    const takeFloors = (st) => (Array.isArray(st?.floors) ? st.floors.filter((n) => Number.isFinite(Number(n))).map(Number) : []);
    for (const p of preset) {
      const st = (stored || []).find((u) => nameKey(u.name) === nameKey(p.name));
      if (st) used.add(st.id);
      rows.push({
        id: st?.id || uid('up'),
        name: p.name,
        price: st ? st.price : p.price,
        bought: st ? st.bought : false,
        group: p.group || 'Прочее',
        floors: takeFloors(st),
        // «требует» — улучшение доступно только после покупки другого
        requires: p.requires || '',
        requiresGroup: p.requiresGroup || '',
        fromPreset: true,
      });
    }
    for (const st of stored || []) {
      if (used.has(st.id)) continue;
      // своя строка, но если это старый английский дубль — подписываем по-русски
      const alias = RU_ALIAS[normName(st.name)];
      // и не показываем, если такая позиция уже есть в наборе
      if (alias && preset.some((p) => normName(p.name) === normName(alias))) continue;
      rows.push({
        id: st.id,
        name: alias || st.name,
        price: st.price,
        bought: st.bought,
        group: st.group || 'Прочее',
        floors: takeFloors(st),
        requires: st.requires || '',
        requiresGroup: st.requiresGroup || '',
        fromPreset: false,
      });
    }
    return rows;
  }

  /* ---- улучшения с условием: мастерская в офисе, этажи гаража и т. п. ----
     Строка-«ворота» (Гараж 1, Автомастерская) не открывается, пока её не купили.
     «Открыто» = строка куплена, а если она просит группу — ещё и в той группе
     выбран хотя бы один вариант. */
  // «открыто» ли улучшение. rows по умолчанию — текущий черновик окна улучшений;
  // в мастере добавления объекта передаём список объекта.
  function upOpen(row, rows) {
    if (!row) return false;
    const list = Array.isArray(rows) ? rows : upgradeDraft;
    if (row.requiresGroup) {
      return list.some((u) => u !== row && u.bought && u.group === row.requiresGroup);
    }
    if (row.requires) {
      const key = nameKey(row.requires);
      const gate = list.find((u) => nameKey(u.name) === key);
      if (!gate) return false;
      // «ворота» — это обычная покупка: галочка (или выбранный вариант в списке)
      return Boolean(gate.bought);
    }
    return true;
  }

  // пометить как невыбранное всё, что потеряло опору (например, сняли мастерскую)
  function closeLostRows(rows) {
    const list = Array.isArray(rows) ? rows : upgradeDraft;
    let changed = true;
    while (changed) {
      changed = false;
      for (const u of list) {
        if (u.bought && u.requires && !upOpen(u, list)) {
          u.bought = false;
          changed = true;
        }
      }
    }
    return list;
  }

  function openUpgrades(kind, id) {
    const data = upgradesFor(kind, id);
    if (!data) return;
    upgradeTarget = { kind, id };
    $('#upgrades-title').textContent = data.title;
    $('#upgrades-kicker').textContent = kind === 'property' ? 'Улучшения объекта' : 'Улучшения транспорта';
    $('#upgrades-summary').textContent = data.preset.length
      ? (kind === 'property'
        ? `Список из каталога: ${data.preset.length} шт. Интерьер и стиль — один вариант, остальное — галочками.`
        : `Доступно улучшений: ${data.preset.length}. Отметьте купленное — цена машины вырастет.`)
      : 'Готового набора нет — добавьте свои строки.';
    upgradeDraft = mergeWithPreset(data.preset, data.list);
    renderUpgradeRows();
    openModal('modal-upgrades');
  }

  function exclusiveBlock(group, items) {
    const chosen = items.find((u) => u.bought);
    return `
      <div class="up-group">
        <div class="up-group-head"><span>${esc(group)}</span><span>выберите один</span></div>
        <div class="up-excl">
          <select class="up-select" data-up-group="${esc(group)}">
            <option value="">— не выбрано —</option>
            ${items.map((u) => `<option value="${esc(u.id)}" ${u === chosen ? 'selected' : ''}>${esc(u.name)} — ${priceLabel(u.price)}</option>`).join('')}
          </select>
          <input class="up-price" data-up-price data-up-id="${chosen ? esc(chosen.id) : ''}" value="${chosen && chosen.price ? moneyFmt.format(Math.round(chosen.price)) : ''}" inputmode="numeric" placeholder="Цена" ${chosen ? '' : 'disabled'}>
        </div>
      </div>`;
  }

  /* ---- стилевые улучшения по этажам ----
     Пол, интерьер и стены покупаются на каждый этаж отдельно, поэтому у такой
     строки есть список этажей: отметил «1» и «3» — стиль куплен на двух этажах.
     Если на разных этажах разный стиль, строку можно продублировать (⧉) и
     выбрать другой вариант с другими этажами. */

  const FLOOR_GROUP_RE = /^(.+?)\s*·\s*(этаж|уровень)\s*$/i;
  // группа с этажами: «Гараж · этаж», «Гараж · уровень» → base = «Гараж»
  const floorGroupOf = (group) => {
    const m = FLOOR_GROUP_RE.exec(String(group || ''));
    return m ? m[1].trim() : '';
  };
  const isFloorGroup = (group) => Boolean(floorGroupOf(group));

  // метка этажа: индекс из общего списка этажей объекта (как у машин)
  function floorTag(kind, id, index) {
    const prop = kind === 'property' ? propertyById(id) : propertyById(vehicleById(id)?.propertyId);
    const label = floorLabelOf(prop, index);
    return label ? String(label).replace(/^Гараж\s*·\s*/i, '') : `этаж ${Number(index) + 1}`;
  }

  // список этажей для строки: [{"0":"1"},{"1":"2"},{"2":"3"}]
  function floorOptions(kind, id) {
    const prop = kind === 'property' ? propertyById(id) : propertyById(vehicleById(id)?.propertyId);
    const labels = floorLabels(prop);
    if (labels.length) return labels.map((label, i) => ({ index: i, tag: String(label).replace(/^Гараж\s*·\s*/i, '') }));
    // у объекта нет этажей — просто три уровня на выбор
    return [0, 1, 2].map((i) => ({ index: i, tag: String(i + 1) }));
  }

  const floorTagsOf = (u) => (Array.isArray(u?.floors) ? u.floors : []);

  function floorBlock(group, items, ctx) {
    const options = floorOptions(ctx.kind, ctx.id);
    return `
      <div class="up-group">
        <div class="up-group-head"><span>${esc(group)}</span><span>цена за этаж · отметьте этажи</span></div>
        ${items.map((u) => `
          <div class="upgrade-row up-row-floors" data-i="${upgradeDraft.indexOf(u)}">
            <label class="up-check"><input type="checkbox" data-up-bought data-up-id="${esc(u.id)}" ${u.bought ? 'checked' : ''}></label>
            ${u.fromPreset
              ? `<span class="up-static" title="${esc(u.name)}">${esc(u.name)}</span>`
              : `<input class="up-name" data-up-name data-up-id="${esc(u.id)}" value="${esc(u.name)}" placeholder="Название" maxlength="60">`}
            <span class="up-floors">
              ${options.map((o) => `<label class="up-floor"><input type="checkbox" data-up-floor="${o.index}" data-up-id="${esc(u.id)}" ${floorTagsOf(u).includes(o.index) ? 'checked' : ''}><span>${esc(o.tag)}</span></label>`).join('')}
            </span>
            <input class="up-price" data-up-price data-up-id="${esc(u.id)}" value="${u.price ? moneyFmt.format(Math.round(u.price)) : ''}" inputmode="numeric" placeholder="Цена">
            <button type="button" class="icon-btn" data-up-dup data-up-id="${esc(u.id)}" aria-label="Дублировать строку" title="Ещё один стиль на других этажах">
              <svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5H6a2 2 0 0 0-2 2v9"/></svg>
            </button>
            <button type="button" class="icon-btn up-del" data-up-del data-up-id="${esc(u.id)}" aria-label="Удалить">
              <svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>
            </button>
          </div>`).join('')}
      </div>`;
  }

  function renderUpgradeRows() {
    const order = [];
    const groups = new Map();
    for (const u of upgradeDraft) {
      // закрытые улучшения не показываем, пока не отмечено то, от чего они зависят
      if (u.requires && !upOpen(u)) continue;
      const g = u.group || 'Прочее';
      if (!groups.has(g)) { groups.set(g, []); order.push(g); }
      groups.get(g).push(u);
    }

    let html = '';
    for (const g of order) {
      const items = groups.get(g);
      // пол, интерьер и стены — на каждый этаж отдельно
      if (isFloorGroup(g) && items.every((u) => u.fromPreset)) {
        html += floorBlock(g, items, { kind: upgradeTarget?.kind || 'property', id: upgradeTarget?.id });
        continue;
      }
      if (isExclusive(g) && items.every((u) => u.fromPreset)) {
        html += exclusiveBlock(g, items);
        continue;
      }
      const showHead = items.length > 1 || items[0].name !== g;
      html += '<div class="up-group">';
      if (showHead) html += `<div class="up-group-head"><span>${esc(g)}</span></div>`;
      html += items.map((u) => `
        <div class="upgrade-row" data-i="${upgradeDraft.indexOf(u)}">
          <label class="up-check"><input type="checkbox" data-up-bought data-up-id="${esc(u.id)}" ${u.bought ? 'checked' : ''}></label>
          ${u.fromPreset
            ? `<span class="up-static" title="${esc(u.name)}">${esc(u.name)}</span>`
            : `<input class="up-name" data-up-name data-up-id="${esc(u.id)}" value="${esc(u.name)}" placeholder="Название" maxlength="60">`}
          ${u.requiresGroup || u.requires ? `<span class="up-lock" title="${esc(u.requiresGroup ? 'Открывается вместе с: ' + u.requiresGroup : 'Требует: ' + u.requires)}">после</span>` : ''}
          <input class="up-price" data-up-price data-up-id="${esc(u.id)}" value="${u.price ? moneyFmt.format(Math.round(u.price)) : ''}" inputmode="numeric" placeholder="Цена">
          <button type="button" class="icon-btn up-del" data-up-del data-up-id="${esc(u.id)}" aria-label="Удалить">
            <svg viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>
          </button>
        </div>`).join('');
      html += '</div>';
    }

    $('#upgrades-list').innerHTML = html || '<p class="muted" style="padding:8px 0">Пока пусто — добавьте улучшение.</p>';
    updateUpgradeTotal();
  }

  const upById = (id) => upgradeDraft.find((u) => u.id === id);

  function updateUpgradeTotal() {
    const sum = upgradeDraft.filter((u) => u.bought).reduce((acc, u) => acc + (Number(u.price) || 0), 0);
    const bought = upgradeDraft.filter((u) => u.bought).length;
    // этажи считаем отдельно: стиль на каждом этаже оплачивается своей ценой
    const floors = upgradeDraft.filter((u) => u.bought && isFloorGroup(u.group)).reduce((n, u) => n + Math.max(1, floorTagsOf(u).length), 0);
    $('#upgrades-total').textContent = fmtCompact(sum) + (bought ? ` · ${bought} шт.` : '') + (floors ? ` · этажей: ${floors}` : '');
  }

  function saveUpgrades() {
    // выбор улучшений из каталога — машины ещё нет, копим в черновик
    if (catalogUpgradeTarget) {
      catalogUpgrades = upgradeDraft.map((u) => ({ ...u }));
      closeModal($('#modal-upgrades'));
      catalogUpgradeTarget = null;
      upgradeDraft = [];
      updateCatalogSelection();
      const picked = catalogUpgrades.filter((u) => u.bought).length;
      toast(picked ? `Отмечено улучшений: ${picked}` : 'Улучшения не выбраны', { type: 'ok', duration: 1800 });
      return;
    }
    if (!upgradeTarget) return;
    const list = upgradeDraft
      .filter((u) => u.fromPreset || String(u.name || '').trim())
      .map((u) => {
        const row = { id: u.id, name: String(u.name || '').trim() || 'Улучшение', price: Number(u.price) || 0, bought: Boolean(u.bought), group: u.group || 'Прочее' };
        // этажи храним только у строк, которые к ним относятся
        if (isFloorGroup(row.group) && floorTagsOf(u).length) row.floors = floorTagsOf(u).slice().sort((a, b) => a - b);
        return row;
      });
    const target = upgradeTarget.kind === 'property' ? propertyById(upgradeTarget.id) : vehicleById(upgradeTarget.id);
    if (!target) return;
    target.upgrades = list;
    saveState();
    closeModal($('#modal-upgrades'));
    renderAll();
    if (currentDetailId && upgradeTarget.kind === 'vehicle') renderDetail(vehicleById(currentDetailId));
    toast('Улучшения сохранены', { type: 'ok' });
    upgradeTarget = null;
    upgradeDraft = [];
  }

  function restorePreset() {
    if (!upgradeTarget) return;
    const data = upgradesFor(upgradeTarget.kind, upgradeTarget.id);
    const preset = data?.preset || [];
    if (!preset.length) { toast('Готового набора нет', { type: 'warn' }); return; }
    upgradeDraft = mergeWithPreset(preset, upgradeDraft);
    closeLostRows();
    renderUpgradeRows();
    toast('Список обновлён из каталога', { type: 'ok', duration: 1800 });
  }

  /* ---------------- каталог транспорта ---------------- */

  // улучшения, выбранные прямо в каталоге — попадут в машину при добавлении
  let catalogUpgrades = [];

  function openCatalog() {
    ui.catalogQ = '';
    ui.catalogCls = 'all';
    ui.catalogLimit = 48;
    ui.selected = null;
    catalogUpgrades = [];
    ui.catalogGroup = GROUP_BY_SECTION[ui.section] || 'car';
    $('#catalog-search').value = '';
    $('#catalog-class').value = 'all';
    const g = groupMeta(ui.section);
    $('#catalog-title').textContent = 'Каталог · ' + (g.title || 'транспорт');
    populatePropertySelect($('#catalog-property'), preferredProperty(), true);
    $('#catalog-property-row').hidden = !allowsProperty();
    syncCatalogFloors();
    renderCatalog();
    updateCatalogSelection();
    openModal('modal-catalog');
    setTimeout(() => $('#catalog-search').focus({ preventScroll: true }), 80);
  }

  function catalogResults() {
    const q = ui.catalogQ.toLowerCase().trim();
    let list = CATALOG.filter((c) => c.g === ui.catalogGroup);
    if (ui.catalogCls !== 'all') list = list.filter((c) => c.c === ui.catalogCls);
    if (q) list = list.filter((c) => (c.n + ' ' + c.m + ' ' + c.c).toLowerCase().includes(q));
    return list.sort((a, b) => a.n.localeCompare(b.n, 'ru'));
  }

  function renderCatalog() {
    const list = catalogResults();
    const shown = list.slice(0, ui.catalogLimit);
    const owned = new Set(state.vehicles.map((v) => v.catalogId).filter(Boolean));

    $('#catalog-grid').innerHTML = shown.map((c) => `
      <div class="catalog-item ${ui.selected === c.id ? 'is-selected' : ''}" data-catalog-item="${esc(c.id)}" role="button" tabindex="0" aria-label="${esc(c.n)}">
        <img src="${esc(c.i)}" alt="${esc(c.n)}" loading="lazy">
        ${owned.has(c.id) ? '<span class="ci-owned">в гараже</span>' : ''}
        <span class="ci-check"><svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg></span>
        <span class="ci-body">
          <span class="ci-name">${esc(c.n)}</span>
          <span class="ci-meta"><span>${esc(c.c)}</span><span class="ci-price">${c.p ? fmtMoney(c.p) : '—'}</span></span>
        </span>
      </div>`).join('');

    const more = $('#catalog-more-btn');
    more.hidden = list.length <= ui.catalogLimit;
    more.textContent = `Показать ещё (${Math.max(0, list.length - ui.catalogLimit)})`;
    if (!list.length) {
      $('#catalog-grid').innerHTML = '<p class="print-empty" style="padding:20px;color:var(--muted)">Ничего не найдено. Попробуйте другое название.</p>';
    }
  }

  function updateCatalogSelection() {
    $$('.catalog-item').forEach((el) => el.classList.toggle('is-selected', el.dataset.catalogItem === ui.selected));
    const c = ui.selected ? CAT_BY_ID.get(ui.selected) : null;
    $('#catalog-selected').innerHTML = c ? `Выбрано: <b>${esc(c.n)}</b> · ${esc(c.c)}` : 'Ничего не выбрано';
    $('#catalog-add').disabled = !c;
    // если у машины есть что докупить — показываем кнопку улучшений сразу здесь
    const preset = c ? CAR_UPG[c.id] || LARGE[c.id]?.upgrades || [] : [];
    const btn = $('#catalog-upgrades-btn');
    if (btn) {
      const picked = catalogUpgrades.filter((u) => u.bought).length;
      btn.hidden = !preset.length;
      btn.textContent = preset.length ? `Улучшения (${picked}/${preset.length})` : 'Улучшения';
    }
  }

  // открыть окно улучшений прямо из каталога, до добавления машины
  function openCatalogUpgrades() {
    const c = CAT_BY_ID.get(ui.selected);
    if (!c) return;
    const preset = CAR_UPG[c.id] || LARGE[c.id]?.upgrades || [];
    if (!preset.length) return;
    catalogUpgradeTarget = { catalogId: c.id };
    $('#upgrades-title').textContent = c.n;
    $('#upgrades-kicker').textContent = 'Улучшения транспорта';
    $('#upgrades-summary').textContent = `Доступно улучшений: ${preset.length}. Отметьте купленное — цена вырастет.`;
    upgradeDraft = mergeWithPreset(preset, catalogUpgrades);
    renderUpgradeRows();
    openModal('modal-upgrades');
  }

  let catalogUpgradeTarget = null;

  function addFromCatalog() {
    const c = CAT_BY_ID.get(ui.selected);
    if (!c) return;
    const propertyId = allowsProperty() ? ($('#catalog-property').value || null) : null;
    const prop = propertyById(propertyId);
    const floorPick = $('#catalog-floor')?.value;
    const floor = prop && floorPick !== '' && floorPick !== undefined ? Number(floorPick) : null;
    state.vehicles.push({
      id: uid('v'), catalogId: c.id, name: c.n, manufacturer: c.m, class: c.c, group: c.g,
      price: c.p || 0, image: c.i, propertyId, floor: Number.isFinite(floor) ? floor : null,
      plate: '', color: '', note: '', addedAt: Date.now(),
      // улучшения, отмеченные прямо в каталоге
      upgrades: catalogUpgrades
        .filter((u) => u.bought)
        .map((u) => ({ id: uid('up'), name: u.name, price: Number(u.price) || 0, bought: true, group: u.group || 'Прочее' })),
    });
    const picked = catalogUpgrades.filter((u) => u.bought).length;
    catalogUpgrades = [];
    saveState();
    renderAll();
    const floorText = floorTitleOf(prop, floor);
    const where = propertyId
      ? withNote(propertyName({ propertyId }), prop?.note) + (floorText ? ' · ' + floorText : '')
      : (allowsProperty() ? 'Без гаража' : (groupMeta(ui.section).title || ''));
    toast(`${c.n} → ${where}${picked ? ` · улучшений: ${picked}` : ''}`, { type: 'ok' });
    ui.selected = null;
    updateCatalogSelection();
  }

  /* ---------------- property wizard: тип → адрес → улучшения ---------------- */

  const pick = { step: 1, type: '', propId: null, q: '', upgrades: [] };

  function openPropertyPicker() {
    pick.step = 1;
    pick.type = '';
    pick.propId = null;
    pick.q = '';
    pick.upgrades = [];
    $('#prop-search').value = '';
    renderPropWizard();
    openModal('modal-propcatalog');
  }

  // «Жильё» и «Бизнесы» держим рядом по смыслу: пентхаус и особняки — тоже жильё
  const TYPE_ORDER = ['Апартаменты', 'Пентхаус', 'Особняк'];
  function typeCounts() {
    const counts = new Map();
    for (const p of PROPS) counts.set(p.type, (counts.get(p.type) || 0) + 1);
    const rank = (t) => {
      const at = TYPE_ORDER.indexOf(t);
      return at < 0 ? TYPE_ORDER.length : at;
    };
    return [...counts.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0], 'ru'));
  }

  function renderPropWizard() {
    const step = pick.step;
    $('#prop-kicker').textContent = `Шаг ${step} из 3`;
    $('#prop-step-type').hidden = step !== 1;
    $('#prop-step-address').hidden = step !== 2;
    $('#prop-step-upgrades').hidden = step !== 3;
    $('#prop-controls').hidden = step !== 2;
    $('#prop-back').hidden = step === 1;
    $('#prop-add').hidden = step !== 3;

    if (step === 1) {
      $('#prop-title').textContent = 'Тип объекта';
      $('#prop-step-type').innerHTML = typeCounts().map(([type, n]) => `
        <button type="button" class="prop-type-chip" data-pick-type="${esc(type)}">
          <span class="pt-name">${esc(type)}</span>
          <span class="pt-count">${n} ${plural(n, 'объект', 'объекта', 'объектов')}</span>
        </button>`).join('');
      $('#prop-hint').textContent = 'Выберите тип — например, «Байк-клуб»';
      return;
    }

    if (step === 2) {
      const q = pick.q.toLowerCase().trim();
      let list = PROPS.filter((p) => p.type === pick.type);
      if (q) list = list.filter((p) => (p.name + ' ' + (p.location || '')).toLowerCase().includes(q));
      list.sort((a, b) => (a.price || 0) - (b.price || 0) || a.name.localeCompare(b.name, 'ru'));
      $('#prop-title').textContent = pick.type;
      $('#prop-types').innerHTML = typeCounts()
        .map(([t]) => `<option value="${esc(t)}" ${t === pick.type ? 'selected' : ''}>${esc(t)}</option>`).join('');
      $('#prop-types').value = pick.type;
      $('#prop-step-address').innerHTML = list.map((p) => {
        const owned = state.properties.some((x) => x.name.toLowerCase() === p.name.toLowerCase());
        return `<button type="button" class="prop-row ${owned ? 'is-owned' : ''}" data-add-prop="${esc(p.id)}">
          ${p.image ? `<img class="prop-row-img" src="${esc(p.image)}" alt="" loading="lazy">` : ''}
          <span class="prop-row-main">
            <b>${esc(p.name)}</b>
            <small>${esc(p.type)}${p.capacity ? ' · ' + p.capacity + ' мест' : ''}${owned ? ' · уже добавлен' : ''}</small>
          </span>
          <span class="prop-row-price">${p.price ? fmtMoney(p.price) : '—'}</span>
        </button>`;
      }).join('') || '<p class="print-empty">Ничего не найдено</p>';
      $('#prop-hint').textContent = `${list.length} ${plural(list.length, 'адрес', 'адреса', 'адресов')} · цены из GTA Wiki`;
      return;
    }

    const p = PROPS.find((x) => x.id === pick.propId);
    if (!p) { pick.step = 1; renderPropWizard(); return; }
    if (!pick.upgrades.length) {
      pick.upgrades = presetOf(p).map((u) => ({
        name: u.name, price: u.price, bought: false, group: u.group || 'Прочее',
        requires: u.requires || '', requiresGroup: u.requiresGroup || '', floors: [],
      }));
    }
    $('#prop-title').textContent = p.name;
    $('#prop-kicker').textContent = `${p.type} · ${p.price ? fmtMoney(p.price) : 'цена не указана'}`;
    const ordered = [];
    const grouped = new Map();
    pick.upgrades.forEach((u, i) => {
      // закрытые улучшения не показываем, пока не отмечено то, от чего они зависят
      if (u.requires && !upOpen(u, pick.upgrades)) return;
      const g = u.group || 'Прочее';
      if (!grouped.has(g)) { grouped.set(g, []); ordered.push(g); }
      grouped.get(g).push({ u, i });
    });

    let html = '';
    for (const g of ordered) {
      const items = grouped.get(g);
      // пол, интерьер и стены — на каждый этаж отдельно
      if (isFloorGroup(g)) {
        const options = floorOptions('property', pick.propId);
        html += `<div class="up-group">
          <div class="up-group-head"><span>${esc(g)}</span><span>цена за этаж · отметьте этажи</span></div>
          ${items.map(({ u, i }) => `
            <div class="pick-row pick-row-floors ${u.bought ? 'is-on' : ''}">
              <input type="checkbox" data-pick-up="${i}" ${u.bought ? 'checked' : ''}>
              <span class="pick-name">${esc(u.name)}</span>
              <span class="up-floors">
                ${options.map((o) => `<label class="up-floor"><input type="checkbox" data-pick-floor="${o.index}" data-pick-index="${i}" ${floorTagsOf(u).includes(o.index) ? 'checked' : ''}><span>${esc(o.tag)}</span></label>`).join('')}
              </span>
              <span class="pick-price">${priceLabel(u.price)}</span>
              <button type="button" class="icon-btn" data-pick-dup="${i}" aria-label="Дублировать строку" title="Ещё один стиль на других этажах">
                <svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5H6a2 2 0 0 0-2 2v9"/></svg>
              </button>
            </div>`).join('')}
        </div>`;
        continue;
      }
      if (isExclusive(g)) {
        const chosen = items.find((x) => x.u.bought);
        html += `<div class="up-group">
          <div class="up-group-head"><span>${esc(g)}</span><span>выберите один</span></div>
          <div class="up-excl">
            <select class="up-select" data-pick-group="${esc(g)}">
              <option value="">— не выбрано —</option>
              ${items.map((x) => `<option value="${x.i}" ${x.u.bought ? 'selected' : ''}>${esc(x.u.name)} — ${priceLabel(x.u.price)}</option>`).join('')}
            </select>
            <span class="pick-chosen">${chosen ? fmtMoney(chosen.u.price) : ''}</span>
          </div>
        </div>`;
        continue;
      }
      const showHead = items.length > 1 || items[0].u.name !== g;
      html += '<div class="up-group">';
      if (showHead) html += `<div class="up-group-head"><span>${esc(g)}</span></div>`;
      html += items.map(({ u, i }) => `
          <label class="pick-row ${u.bought ? 'is-on' : ''}">
            <input type="checkbox" data-pick-up="${i}" ${u.bought ? 'checked' : ''}>
            <span class="pick-name">${esc(u.name)}</span>
            <span class="pick-price">${priceLabel(u.price)}</span>
          </label>`).join('');
      html += '</div>';
    }
    $('#prop-step-upgrades').innerHTML = html || '<p class="print-empty">У этого типа нет готовых улучшений — их можно добавить потом в карточке.</p>';
    $('#prop-add').textContent = 'Добавить объект';
    updatePickTotal();
  }

  function updatePickTotal() {
    const p = PROPS.find((x) => x.id === pick.propId);
    const bought = pick.upgrades.filter((u) => u.bought);
    const sum = bought.reduce((s, u) => s + (Number(u.price) || 0), 0);
    const total = (p?.price || 0) + sum;
    const floors = bought.filter((u) => isFloorGroup(u.group)).reduce((n, u) => n + Math.max(1, floorTagsOf(u).length), 0);
    $('#prop-hint').textContent = bought.length
      ? `Улучшений: ${bought.length} на ${fmtCompact(sum)}${floors ? ` · этажей: ${floors}` : ''} · итого ${fmtCompact(total)}`
      : `Улучшения не выбраны · итого ${fmtCompact(p?.price || 0)}`;
  }

  function addPickedProperty() {
    const p = PROPS.find((x) => x.id === pick.propId);
    if (!p) return;
    if (state.properties.some((x) => x.id === p.id)) { toast('Этот объект уже добавлен', { type: 'warn' }); return; }
    const upgrades = pick.upgrades.map((u) => {
      const row = { id: uid('up'), name: u.name, price: u.price, bought: Boolean(u.bought), group: u.group || 'Прочее' };
      if (isFloorGroup(row.group) && floorTagsOf(u).length) row.floors = floorTagsOf(u).slice().sort((a, b) => a - b);
      return row;
    });
    const probe = { price: p.price || 0, owned: true, upgrades };
    state.properties.push({
      id: p.id, catalogId: p.id, name: p.name, type: p.type, location: p.location || '', capacity: p.capacity || 0,
      image: p.image || '', note: '', price: p.price || 0, priceMax: p.priceMax || 0, owned: true, upgrades,
    });
    saveState();
    renderAll();
    closeModal($('#modal-propcatalog'));
    toast(`${p.name} → ${fmtCompact(propertyValue(probe))}${upgrades.some((u) => u.bought) ? ' (с улучшениями)' : ''}`, { type: 'ok' });
  }

  /* ---------------- форма транспорта ---------------- */

  // список этажей для выпадающего списка: показываем только у многоуровневых гаражей
  function populateFloorSelect(select, property, selectedFloor) {
    const labels = floorLabels(property);
    const row = select?.closest('label');
    if (!labels.length) {
      select.innerHTML = '';
      if (row) row.hidden = true;
      return false;
    }
    select.innerHTML = [`<option value="">Этаж не указан</option>`, ...labels.map((label, i) =>
      `<option value="${i}" ${selectedFloor === i ? 'selected' : ''}>${esc(floorTitleOf(property, i))}</option>`)].join('');
    if (row) row.hidden = false;
    return true;
  }

  // пересчитать этажи, когда в каталоге сменили объект
  function syncCatalogFloors() {
    const select = $('#catalog-floor');
    if (!select) return;
    const prop = propertyById($('#catalog-property')?.value || '');
    populateFloorSelect(select, prop, null);
  }

  function populatePropertySelect(select, selectedId, includeNone = true) {
    const options = [];
    if (includeNone) options.push('<option value="">Без гаража</option>');
    // в выборе только те объекты, куда реально можно поставить транспорт
    for (const p of state.properties.filter(holdsVehicles)) {
      // «Мурьета-Хайтс (спортивные машины)» — заметка объекта в скобках
      options.push(`<option value="${esc(p.id)}" ${p.id === selectedId ? 'selected' : ''}>${esc(withNote(p.name, p.note))}</option>`);
    }
    select.innerHTML = options.join('');
    select.value = state.properties.some((p) => p.id === selectedId) ? selectedId : '';
  }

  function setFormImage(src) {
    $('#form-image').value = src || '';
    const img = $('#form-preview');
    const empty = $('#form-preview-empty');
    if (src) { img.src = src; img.hidden = false; empty.hidden = true; }
    else { img.removeAttribute('src'); img.hidden = true; empty.hidden = false; }
  }

  // пересчитать этажи в форме машины, когда сменили объект
  function syncFormFloors(keep = null) {
    const select = $('#form-floor');
    if (!select) return;
    const prop = propertyById($('#form-property')?.value || '');
    populateFloorSelect(select, prop, keep);
  }

  function openVehicleForm(id, preset = {}) {
    const form = $('#vehicle-form');
    form.reset();
    const v = id ? vehicleById(id) : null;
    const data = v || {
      catalogId: preset.catalogId || '', name: preset.name || '', manufacturer: preset.manufacturer || '',
      class: preset.class || '', price: preset.price || '', image: preset.image || '',
      propertyId: preset.propertyId || preferredProperty(), plate: '', color: '#ff4fa3', note: '',
      group: preset.group || GROUP_BY_SECTION[ui.section] || 'car',
    };
    form.elements.id.value = v ? v.id : '';
    form.elements.catalogId.value = data.catalogId || '';
    form.elements.group.value = data.group || 'car';
    form.elements.name.value = data.name || '';
    form.elements.manufacturer.value = data.manufacturer || '';
    form.elements.class.value = data.class || '';
    form.elements.price.value = data.price || '';
    form.elements.plate.value = data.plate || '';
    form.elements.note.value = data.note || '';
    form.elements.color.value = /^#[0-9a-f]{6}$/i.test(data.color || '') ? data.color : '#ff4fa3';
    form.elements.colorText.value = data.color || '#ff4fa3';
    populatePropertySelect($('#form-property'), data.propertyId || '');
    $('#form-property-row').hidden = !allowsProperty();
    syncFormFloors(vehicleFloor(data));
    setFormImage(data.image || '');
    $('#form-kicker').textContent = v ? 'Редактирование' : 'Новый транспорт';
    $('#form-title').textContent = v ? 'Изменить' : 'Добавить';
    $('#form-delete').hidden = !v;
    $('#form-delete').dataset.id = v ? v.id : '';
    openModal('modal-form');
    setTimeout(() => form.elements.name.focus({ preventScroll: true }), 80);
  }

  function saveVehicleForm(event) {
    event.preventDefault();
    const form = $('#vehicle-form');
    const name = form.elements.name.value.trim();
    if (!name) { form.elements.name.focus(); toast('Укажите название', { type: 'warn' }); return; }
    const id = form.elements.id.value;
    const colorText = form.elements.colorText.value.trim();
    const propertyId = form.elements.propertyId.value || null;
    const floorRaw = form.elements.floor ? form.elements.floor.value : '';
    const prop = propertyById(propertyId);
    const floor = prop && floorRaw !== '' ? Number(floorRaw) : null;
    const data = {
      catalogId: form.elements.catalogId.value || null,
      group: form.elements.group.value || 'car',
      name,
      manufacturer: form.elements.manufacturer.value.trim(),
      class: form.elements.class.value.trim(),
      price: money(form.elements.price),
      image: form.elements.image.value || '',
      propertyId,
      floor: Number.isFinite(floor) ? floor : null,
      plate: form.elements.plate.value.trim().toUpperCase().slice(0, 8),
      color: /^#[0-9a-f]{6}$/i.test(colorText) ? colorText : form.elements.color.value,
      note: form.elements.note.value.trim(),
    };
    if (id) {
      const v = vehicleById(id);
      if (!v) return;
      Object.assign(v, data);
      toast('Изменения сохранены', { type: 'ok' });
    } else {
      state.vehicles.push({ id: uid('v'), addedAt: Date.now(), upgrades: [], ...data });
      toast(`${name} добавлен`, { type: 'ok' });
    }
    saveState();
    closeModal($('#modal-form'));
    renderAll();
  }

  function deleteVehicle(id) {
    const index = state.vehicles.findIndex((v) => v.id === id);
    if (index === -1) return;
    const removed = state.vehicles[index];
    state.vehicles.splice(index, 1);
    saveState();
    closeAllModals();
    renderAll();
    toast(`${removed.name} удалён`, {
      action: 'Отменить',
      onAction: () => { state.vehicles.splice(Math.min(index, state.vehicles.length), 0, removed); saveState(); renderAll(); },
    });
  }

  /* ---------------- форма объекта ---------------- */

  function setPropertyImage(src) {
    $('#property-image').value = src || '';
    const img = $('#property-preview');
    const empty = $('#property-preview-empty');
    if (src) { img.src = src; img.hidden = false; empty.hidden = true; }
    else { img.removeAttribute('src'); img.hidden = true; empty.hidden = false; }
  }

  // поля заметок по этажам в форме объекта
  function renderFloorNoteFields(property) {
    const box = $('#property-floor-notes');
    const list = $('#property-floor-notes-list');
    if (!box || !list) return;
    const labels = floorLabels(property);
    if (!labels.length) { box.hidden = true; list.innerHTML = ''; return; }
    box.hidden = false;
    list.innerHTML = labels.map((label, i) => `
      <label class="floor-note-row">
        <span>${esc(label)}</span>
        <input data-floor-note="${i}" value="${esc(floorNoteOf(property, i))}" placeholder="например, спорткары" maxlength="60" autocomplete="off">
      </label>`).join('');
  }

  // собрать заметки по этажам из полей формы
  function readFloorNotes() {
    const out = {};
    $$('#property-floor-notes-list [data-floor-note]').forEach((input) => {
      const text = input.value.trim();
      if (text) out[input.dataset.floorNote] = text;
    });
    return out;
  }

  function openPropertyForm(id = '') {
    const form = $('#property-form');
    form.reset();
    const p = id ? propertyById(id) : null;
    form.elements.id.value = p ? p.id : '';
    form.elements.name.value = p?.name || '';
    form.elements.type.value = p?.type || '';
    form.elements.location.value = p?.location || '';
    form.elements.capacity.value = p ? p.capacity : 10;
    form.elements.price.value = p?.price || '';
    form.elements.note.value = p?.note || '';
    form.elements.owned.checked = p ? p.owned : true;
    setPropertyImage(p?.image || '');
    renderFloorNoteFields(p);
    $('#property-title').textContent = p ? 'Изменить объект' : 'Новый объект';
    $('#property-delete').hidden = !p;
    $('#property-delete').dataset.id = p ? p.id : '';
    openModal('modal-property');
    setTimeout(() => form.elements.name.focus({ preventScroll: true }), 80);
  }

  function savePropertyForm(event) {
    event.preventDefault();
    const form = $('#property-form');
    const name = form.elements.name.value.trim();
    if (!name) { form.elements.name.focus(); toast('Укажите название объекта', { type: 'warn' }); return; }
    const data = {
      name,
      type: form.elements.type.value.trim() || 'Объект',
      location: form.elements.location.value.trim(),
      capacity: Math.max(0, Math.min(500, Number(form.elements.capacity.value) || 0)),
      price: money(form.elements.price),
      note: form.elements.note.value.trim(),
      image: form.elements.image.value || '',
      owned: form.elements.owned.checked,
      floorNotes: readFloorNotes(),
    };
    const id = form.elements.id.value;
    if (id) {
      const p = propertyById(id);
      if (p) Object.assign(p, data);
      toast('Объект обновлён', { type: 'ok' });
    } else {
      state.properties.push({ id: uid('p'), upgrades: [], ...data });
      toast(`${name} добавлен`, { type: 'ok' });
    }
    saveState();
    closeModal($('#modal-property'));
    renderAll();
  }

  function deleteProperty(id) {
    const index = state.properties.findIndex((p) => p.id === id);
    if (index === -1) return;
    const removed = state.properties[index];
    const affected = state.vehicles.filter((v) => v.propertyId === id);
    state.properties.splice(index, 1);
    affected.forEach((v) => { v.propertyId = null; });
    saveState();
    closeAllModals();
    if (ui.propertyId === id) ui.propertyId = 'all';
    renderAll();
    toast(`${removed.name} удалён · ${affected.length} машин переехали в «Без гаража»`, {
      action: 'Отменить', duration: 5000,
      onAction: () => {
        state.properties.splice(Math.min(index, state.properties.length), 0, removed);
        affected.forEach((v) => { v.propertyId = id; });
        saveState(); renderAll();
      },
    });
  }

  function clearVehicles() { clearSection('cars'); }

  const SECTION_LABEL = { cars: 'Машины', air: 'Воздух', water: 'Вода', large: 'Крупный транспорт', realty: 'Недвижимость' };

  function clearSection(section) {
    if (section === 'realty') { clearProperties(); return; }
    const group = GROUP_BY_SECTION[section];
    const label = SECTION_LABEL[section] || section;
    const list = state.vehicles.filter((v) => groupOf(v) === group);
    if (!list.length) {
      toast(`В разделе «${label}» пока пусто`);
      return;
    }
    askConfirm(
      `Очистить «${label}»?`,
      `${list.length} ${plural(list.length, 'запись', 'записи', 'записей')} ${plural(list.length, 'будет удалена', 'будут удалены', 'будут удалены')}. Объекты и остальные разделы не тронуты.`,
      'Очистить',
      () => {
        const backup = state.vehicles.slice();
        state.vehicles = state.vehicles.filter((v) => groupOf(v) !== group);
        saveState();
        renderAll();
        toast(`«${label}»: удалено ${list.length}`, {
          action: 'Отменить',
          duration: 6000,
          onAction: () => { state.vehicles = backup; saveState(); renderAll(); },
        });
      },
    );
  }

  function clearProperties() {
    const count = state.properties.length;
    if (!count) {
      toast('Список объектов уже пуст');
      return;
    }
    const affected = state.vehicles.filter((v) => v.propertyId).length;
    askConfirm(
      'Очистить недвижимость?',
      `Будет удалено ${count} ${plural(count, 'объект', 'объекта', 'объектов')}.${affected ? ` ${affected} ${plural(affected, 'машина', 'машины', 'машин')} ${plural(affected, 'переедет', 'переедут', 'переедут')} в «Без гаража».` : ''}`,
      'Очистить',
      () => {
        const propBackup = state.properties.slice();
        const linkBackup = state.vehicles.map((v) => ({ id: v.id, propertyId: v.propertyId }));
        state.properties = [];
        state.vehicles.forEach((v) => { v.propertyId = null; });
        if (ui.propertyId !== 'all') ui.propertyId = 'all';
        saveState();
        renderAll();
        toast(`Недвижимость очищена · ${count} объектов`, {
          action: 'Отменить',
          duration: 6000,
          onAction: () => {
            state.properties = propBackup;
            const map = new Map(linkBackup.map((x) => [x.id, x.propertyId]));
            state.vehicles.forEach((v) => { v.propertyId = map.get(v.id) ?? null; });
            saveState();
            renderAll();
          },
        });
      },
    );
  }

  function clearEverything() {
    const v = state.vehicles.length;
    const p = state.properties.length;
    if (!v && !p) {
      toast('Уже пусто');
      return;
    }
    askConfirm(
      'Очистить всё?',
      `Транспорт (${v}) и объекты (${p}) будут удалены. Сначала лучше сделать экспорт — вернуть можно только сразу, кнопкой в уведомлении.`,
      'Очистить всё',
      () => {
        const backup = { properties: state.properties, vehicles: state.vehicles };
        state.properties = [];
        state.vehicles = [];
        ui.propertyId = 'all';
        saveState();
        renderAll();
        toast('Коллекция очищена', {
          action: 'Отменить',
          duration: 9000,
          onAction: () => {
            state.properties = backup.properties;
            state.vehicles = backup.vehicles;
            saveState();
            renderAll();
          },
        });
      },
    );
  }

  /* ---------------- экспорт и импорт ---------------- */

  function exportData() {
    const payload = {
      app: 'saints-note', version: 2, exportedAt: new Date().toISOString(),
      properties: state.properties, vehicles: state.vehicles,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `saints-note-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Резервная копия скачана', { type: 'ok' });
  }

  function importData(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!Array.isArray(parsed?.properties) || !Array.isArray(parsed?.vehicles)) throw new Error('bad shape');
        pendingImport = normalizeState(parsed);
        askConfirm('Импортировать данные?',
          `Будет загружено ${pendingImport.properties.length} объектов и ${pendingImport.vehicles.length} единиц транспорта. Текущие данные заменятся.`,
          'Импортировать', () => {
            state = pendingImport; pendingImport = null; ui.propertyId = 'all';
            saveState(); renderAll();
            toast('Данные импортированы', { type: 'ok' });
          });
      } catch (err) {
        console.warn(err);
        toast('Не удалось прочитать файл. Нужен JSON из «Экспорт».', { type: 'warn', duration: 5000 });
      }
    };
    reader.readAsText(file);
  }

  /* ---------------- печать ---------------- */

  function buildPrintArea() {
    let area = $('#print-area');
    if (!area) { area = document.createElement('div'); area.id = 'print-area'; document.body.appendChild(area); }
    const t = totals();
    const groups = { car: 'Машины', air: 'Воздух', water: 'Вода', large: 'Крупный транспорт' };
    const date = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });

    area.innerHTML = `
      <div class="print-head">
        <div>
          <h1>Saints Note · GTA Online</h1>
          <p>${state.vehicles.length} единиц · ${t.per.realty.count} объектов · ${fmtMoney(t.all)}</p>
        </div>
        <p>${esc(date)}</p>
      </div>
      ${Object.keys(groups).map((key) => {
        const list = state.vehicles.filter((v) => groupOf(v) === key);
        if (!list.length) return '';
        return `<section class="print-prop">
          <div class="print-prop-head"><h2>${groups[key]}</h2><span>${list.length} · ${fmtMoney(t.per[key].value)}</span></div>
          <div class="print-cars">${list.map((v) => `
            <div class="print-car">
              ${vehicleImage(v) ? `<img src="${esc(vehicleImage(v))}" alt="">` : ''}
              <div>
                <div class="pc-name">${esc(v.name)}</div>
                <div class="pc-meta">${esc(v.manufacturer || '')}${v.price ? ' · ' + fmtMoney(v.price) : ''}</div>
              </div>
            </div>`).join('')}</div>
        </section>`;
      }).join('')}
      <section class="print-prop">
        <div class="print-prop-head"><h2>Недвижимость</h2><span>${t.per.realty.count} · ${fmtMoney(t.per.realty.value)}</span></div>
        <div class="print-cars">${state.properties.filter((p) => p.owned).map((p) => `
          <div class="print-car"><div><div class="pc-name">${esc(p.name)}</div>
          <div class="pc-meta">${esc(p.type)} · ${fmtMoney(propertyValue(p))}</div></div></div>`).join('')}</div>
      </section>`;
  }

  function printCollection() { buildPrintArea(); setTimeout(() => window.print(), 450); }

  /* ---------------- действия ---------------- */

  function setSection(key) {
    ui.section = key;
    ui.q = '';
    ui.cls = 'all';
    ui.propQ = '';
    ui.propType = 'all';
    ui.propertyId = 'all';
    $('#search').value = '';
    $('#class-filter').value = 'all';
    $('#type-filter').value = 'all';
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleAction(action, el) {
    switch (action) {
      case 'home': setSection('cars'); break;
      case 'add-vehicle':
        if (isRealty()) openPropertyPicker(); else openCatalog();
        break;
      case 'manual-add':
        closeModal($('#modal-catalog'));
        openVehicleForm('', { propertyId: allowsProperty() ? ($('#catalog-property').value || '') : '' });
        break;
      case 'catalog-upgrades': openCatalogUpgrades(); break;
      case 'add-property': openPropertyPicker(); break;
      case 'manual-property': closeModal($('#modal-propcatalog')); openPropertyForm(); break;
      case 'edit-upgrades':
        if (el.dataset.kind === 'vehicle') { closeModal($('#modal-detail')); }
        openUpgrades(el.dataset.kind, el.dataset.id);
        break;
      case 'edit-vehicle': closeAllModals(); openVehicleForm(el.dataset.id); break;
      case 'detail-edit': closeModal($('#modal-detail')); openVehicleForm(el.dataset.id); break;
      case 'detail-delete':
        askConfirm('Удалить?', 'Запись исчезнет из коллекции.', 'Удалить', () => deleteVehicle(el.dataset.id));
        break;
      case 'export': exportData(); break;
      case 'import': $('#import-file').click(); break;
      case 'print': printCollection(); break;
      case 'clear-filters':
        ui.q = ''; ui.cls = 'all'; ui.propQ = ''; ui.propType = 'all'; ui.propertyId = 'all';
        $('#search').value = ''; $('#class-filter').value = 'all'; $('#type-filter').value = 'all';
        renderAll();
        break;
      case 'clear-all': clearSection('cars'); break;
      case 'clear-section': clearSection(el.dataset.section); break;
      case 'clear-everything': clearEverything(); break;
      case 'reset':
        askConfirm('Сбросить к демо?', 'Текущие данные заменятся демонстрационным набором. Сначала лучше сделать экспорт.', 'Сбросить', () => {
          state = demoState(); setSection('cars'); saveState(); renderAll();
          toast('Коллекция сброшена к демо', { type: 'ok' });
        });
        break;
      default: break;
    }
  }

  /* ---------------- события ---------------- */

  function bindEvents() {
    document.addEventListener('click', (event) => {
      const closeEl = event.target.closest('[data-close]');
      if (closeEl) { const modal = closeEl.closest('.modal'); if (modal) closeModal(modal); return; }

      const sectionEl = event.target.closest('.section-tab[data-section]');
      if (sectionEl) { setSection(sectionEl.dataset.section); return; }

      const editProperty = event.target.closest('[data-edit-property]');
      if (editProperty) { event.stopPropagation(); openPropertyForm(editProperty.dataset.editProperty); return; }

      const upDel = event.target.closest('[data-up-del]');
      if (upDel) {
        const id = upDel.dataset.upId;
        upgradeDraft = upgradeDraft.filter((u) => u.id !== id);
        renderUpgradeRows();
        return;
      }

      // ещё один стиль на других этажах — в окне улучшений
      const upDup = event.target.closest('[data-up-dup]');
      if (upDup) {
        const u = upById(upDup.dataset.upId);
        if (u) {
          upgradeDraft.splice(upgradeDraft.indexOf(u) + 1, 0, { ...u, id: uid('up'), floors: [], bought: false });
          renderUpgradeRows();
          toast('Строка продублирована — выберите для неё другой стиль и этажи', { type: 'ok', duration: 2400 });
        }
        return;
      }

      // ещё один стиль на других этажах — в мастере добавления объекта
      const pickDup = event.target.closest('[data-pick-dup]');
      if (pickDup) {
        const i = Number(pickDup.dataset.pickDup);
        const u = pick.upgrades[i];
        if (u) {
          pick.upgrades.splice(i + 1, 0, { ...u, floors: [], bought: false });
          renderPropWizard();
          toast('Строка продублирована — выберите для неё другой стиль и этажи', { type: 'ok', duration: 2400 });
        }
        return;
      }

      const pickType = event.target.closest('[data-pick-type]');
      if (pickType) {
        pick.type = pickType.dataset.pickType;
        pick.step = 2;
        pick.q = '';
        $('#prop-search').value = '';
        renderPropWizard();
        return;
      }

      const addProp = event.target.closest('[data-add-prop]');
      if (addProp) {
        pick.propId = addProp.dataset.addProp;
        pick.step = 3;
        pick.upgrades = [];
        renderPropWizard();
        return;
      }

      const propertyEl = event.target.closest('[data-property]');
      if (propertyEl) { ui.propertyId = propertyEl.dataset.property; renderSidebar(); renderVehicles(); renderCollectionHeader(); return; }

      const carEl = event.target.closest('[data-car]');
      if (carEl) { openDetail(carEl.dataset.car); return; }

      const catalogItem = event.target.closest('[data-catalog-item]');
      if (catalogItem) {
        const next = ui.selected === catalogItem.dataset.catalogItem ? null : catalogItem.dataset.catalogItem;
        // сменили машину — прежние отметки улучшений к ней не относятся
        if (next !== ui.selected) catalogUpgrades = [];
        ui.selected = next;
        updateCatalogSelection();
        return;
      }

      const actionEl = event.target.closest('[data-action]');
      if (actionEl) { event.preventDefault(); handleAction(actionEl.dataset.action, actionEl); }
    });

    document.addEventListener('change', (event) => {
      if (event.target.id === 'catalog-property') { syncCatalogFloors(); return; }
      if (event.target.id === 'form-property') { syncFormFloors(); return; }
      // сменили тип объекта в форме — перерисовать заметки по этажам
      if (event.target.matches('#property-form [name="type"]')) {
        const current = propertyById($('#property-form').elements.id.value);
        const draft = { type: event.target.value.trim(), floorNotes: current?.floorNotes || {} };
        renderFloorNoteFields(draft);
        return;
      }
      if (event.target.matches('[data-own]')) {
        const p = propertyById(event.target.dataset.own);
        if (p) { p.owned = event.target.checked; saveState(); renderAll(); toast(p.owned ? `${p.name} — куплен` : `${p.name} — не куплен`, { type: 'ok', duration: 1600 }); }
        return;
      }
      const sel = event.target.closest('[data-up-group]');
      if (sel) {
        const g = sel.dataset.upGroup;
        upgradeDraft.forEach((u) => {
          if ((u.group || 'Прочее') === g) u.bought = u.id === sel.value;
        });
        // сняли вариант, от которого зависят другие строки — они закрываются
        closeLostRows();
        renderUpgradeRows();
        return;
      }
      if (event.target.matches('[data-up-bought]')) {
        const u = upById(event.target.dataset.upId);
        if (u) u.bought = event.target.checked;
        // сняли «ворота» (мастерскую, этаж гаража) — зависимые строки закрываются и прячутся
        if (u && u.bought === false) closeLostRows();
        // перерисовываем всегда: купленное «ворота» открывает новые группы
        renderUpgradeRows();
        return;
      }
      // этаж для стилевого улучшения (пол, интерьер, стены)
      if (event.target.matches('[data-up-floor]')) {
        const u = upById(event.target.dataset.upId);
        const index = Number(event.target.dataset.upFloor);
        if (!u) return;
        const floors = floorTagsOf(u).filter((n) => n !== index);
        if (event.target.checked) floors.push(index);
        u.floors = floors.sort((a, b) => a - b);
        // этаж отмечен — значит стиль на нём куплен
        if (u.floors.length) u.bought = true;
        renderUpgradeRows();
        return;
      }
      if (event.target.id === 'detail-move' && currentDetailId) {
        const v = vehicleById(currentDetailId);
        if (!v) return;
        v.propertyId = event.target.value || null;
        // у нового объекта может не быть такого этажа
        const newProp = propertyById(v.propertyId);
        const floors = floorLabels(newProp);
        if (v.floor !== null && (!floors.length || v.floor >= floors.length)) v.floor = null;
        saveState(); renderAll(); renderDetail(v);
        const floorText = floorLabelOf(newProp, v.floor);
        toast(`Перемещено: ${propertyName(v)}${floorText ? ' · ' + floorText : ''}`, { type: 'ok', duration: 2000 });
        return;
      }
      if (event.target.id === 'detail-floor' && currentDetailId) {
        const v = vehicleById(currentDetailId);
        if (!v) return;
        const raw = event.target.value;
        v.floor = raw === '' ? null : Number(raw);
        saveState(); renderAll(); renderDetail(v);
        const label = floorLabelOf(propertyById(v.propertyId), v.floor);
        toast(label ? `${v.name} → ${label}` : 'Этаж не указан', { type: 'ok', duration: 1800 });
        return;
      }
      if (event.target.id === 'prop-types') { pick.type = event.target.value; pick.step = 2; renderPropWizard(); return; }
      const pickGroup = event.target.closest('[data-pick-group]');
      if (pickGroup) {
        const g = pickGroup.dataset.pickGroup;
        const val = pickGroup.value === '' ? -1 : Number(pickGroup.value);
        pick.upgrades.forEach((u, i) => {
          if ((u.group || 'Прочее') === g) u.bought = i === val;
        });
        renderPropWizard();
        return;
      }
      if (event.target.matches('[data-pick-up]')) {
        const i = Number(event.target.dataset.pickUp);
        if (pick.upgrades[i]) pick.upgrades[i].bought = event.target.checked;
        // сняли «ворота» — зависимые улучшения закрываются и прячутся
        closeLostRows(pick.upgrades);
        renderPropWizard();
        return;
      }
      // этаж для стилевого улучшения в мастере добавления
      if (event.target.matches('[data-pick-floor]')) {
        const i = Number(event.target.dataset.pickIndex);
        const index = Number(event.target.dataset.pickFloor);
        const u = pick.upgrades[i];
        if (!u) return;
        const floors = floorTagsOf(u).filter((n) => n !== index);
        if (event.target.checked) floors.push(index);
        u.floors = floors.sort((a, b) => a - b);
        // этаж отмечен — значит стиль на нём куплен
        if (u.floors.length) u.bought = true;
        renderPropWizard();
        return;
      }
    }, true);

    document.addEventListener('input', (event) => {
      const id = event.target.dataset?.upId;
      if (!id) return;
      const u = upById(id);
      if (!u) return;
      if (event.target.matches('[data-up-price]')) {
        u.price = money(event.target);
        updateUpgradeTotal();
      }
      if (event.target.matches('[data-up-name]')) u.name = event.target.value;
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        const open = $$('.modal').filter((m) => !m.hidden);
        if (open.length) closeModal(open[open.length - 1]);
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        const card = event.target.closest('[data-car], [data-property], [data-catalog-item]');
        if (card && event.target === card) { event.preventDefault(); card.click(); }
      }
    });

    document.addEventListener('error', (event) => {
      const img = event.target;
      if (!(img instanceof HTMLImageElement)) return;
      const media = img.closest('.car-media, .detail-media, .form-media');
      if (media) { media.classList.add('is-empty'); img.style.display = 'none'; }
    }, true);

    let searchTimer;
    $('#search').addEventListener('input', (event) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        if (isRealty()) { ui.propQ = event.target.value; renderRealty(); renderCollectionHeader(); }
        else { ui.q = event.target.value; renderVehicles(); }
      }, 120);
    });

    $('#class-filter').addEventListener('change', (event) => { ui.cls = event.target.value; renderVehicles(); });
    $('#type-filter').addEventListener('change', (event) => { ui.propType = event.target.value; renderRealty(); renderCollectionHeader(); });
    $('#sort').addEventListener('change', (event) => { ui.sort = event.target.value; renderVehicles(); });

    $('#vehicle-form').addEventListener('submit', saveVehicleForm);
    $('#form-image-file').addEventListener('change', async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      try { setFormImage(await compressImage(file)); toast('Фото загружено', { type: 'ok', duration: 1800 }); }
      catch { toast('Не удалось обработать изображение', { type: 'warn' }); }
      event.target.value = '';
    });
    $('#vehicle-form').elements.color.addEventListener('input', (event) => {
      $('#vehicle-form').elements.colorText.value = event.target.value;
    });
    $('#vehicle-form').elements.colorText.addEventListener('input', (event) => {
      if (/^#[0-9a-f]{6}$/i.test(event.target.value.trim())) $('#vehicle-form').elements.color.value = event.target.value.trim();
    });
    $('#form-delete').addEventListener('click', () => {
      const id = $('#form-delete').dataset.id;
      askConfirm('Удалить?', 'Запись исчезнет из коллекции.', 'Удалить', () => deleteVehicle(id));
    });

    $('#property-form').addEventListener('submit', savePropertyForm);
    $('#property-image-file').addEventListener('change', async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      try { setPropertyImage(await compressImage(file)); toast('Фото загружено', { type: 'ok', duration: 1800 }); }
      catch { toast('Не удалось обработать изображение', { type: 'warn' }); }
      event.target.value = '';
    });
    $('#property-delete').addEventListener('click', () => openPropertyDeleteConfirm($('#property-delete').dataset.id));

    $('#catalog-search').addEventListener('input', (event) => { ui.catalogQ = event.target.value; ui.catalogLimit = 48; renderCatalog(); });
    $('#catalog-class').addEventListener('change', (event) => { ui.catalogCls = event.target.value; ui.catalogLimit = 48; renderCatalog(); });
    $('#catalog-more-btn').addEventListener('click', () => { ui.catalogLimit += 60; renderCatalog(); });
    $('#catalog-add').addEventListener('click', addFromCatalog);

    $('#prop-search').addEventListener('input', (event) => { pick.q = event.target.value; renderPropWizard(); });
    $('#prop-back').addEventListener('click', () => {
      if (pick.step === 3) { pick.step = 2; pick.upgrades = []; pick.propId = null; }
      else if (pick.step === 2) { pick.step = 1; pick.type = ''; }
      renderPropWizard();
    });
    $('#prop-add').addEventListener('click', addPickedProperty);

    $('#upgrades-add').addEventListener('click', () => {
      upgradeDraft.push({ id: uid('up'), name: '', price: 0, bought: true, fromPreset: false });
      renderUpgradeRows();
      $$('.up-name').pop()?.focus();
    });
    $('#upgrades-preset').addEventListener('click', restorePreset);
    $('#upgrades-save').addEventListener('click', saveUpgrades);

    $('#confirm-ok').addEventListener('click', () => {
      const callback = confirmCallback;
      confirmCallback = null;
      closeModal($('#modal-confirm'));
      callback?.();
    });

    $('#import-file').addEventListener('change', (event) => {
      const file = event.target.files?.[0];
      if (file) importData(file);
      event.target.value = '';
    });

    document.addEventListener('click', (event) => {
      if (event.target.closest('[data-action="clear-image"]')) setFormImage('');
      if (event.target.closest('[data-action="clear-property-image"]')) setPropertyImage('');
    });
  }

  function openPropertyDeleteConfirm(id) {
    const p = propertyById(id);
    if (!p) return;
    const count = usedIn(id);
    askConfirm('Удалить объект?',
      count ? `В «${p.name}» ${count} машин. Они останутся в коллекции и переедут в «Без гаража».` : `«${p.name}» будет удалён.`,
      'Удалить объект', () => deleteProperty(id));
  }

  function compressImage(file, maxSide = 900) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          try {
            const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.round(img.width * scale);
            canvas.height = Math.round(img.height * scale);
            canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/webp', 0.8));
          } catch (err) { reject(err); }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ---------------- запуск ---------------- */

  function init() {
    renderAll();
    bindEvents();
    if (!hadSavedState && state.vehicles.length && window.GTA_SEED_IS_DEMO === true) {
      setTimeout(() => {
        toast('Это демо-коллекция. Очистите транспорт и добавьте свои.', { action: 'Очистить', duration: 9000, onAction: clearVehicles });
      }, 1400);
    }
  }

  init();
})();