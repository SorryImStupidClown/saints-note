/* ============================================================
   Saints Note — GTA Online collection tracker
   Vanilla JS, localStorage, no build step.
   ============================================================ */
(() => {
  'use strict';

  const CATALOG = window.GTA_CATALOG || [];
  const SEED = window.GTA_SEED || { properties: [], vehicles: [] };
  const DEMO = window.GTA_DEMO || null;
  const CAT_BY_ID = new Map(CATALOG.map((c) => [c.id, c]));
  const STORAGE_KEY = 'gta-garage-v2';

  const CLASS_COLORS = {
    'Open Wheel': '#ef233c',
    Super: '#ff4fa3',
    Sports: '#d946ef',
    'Sports Classics': '#ffb703',
    Sedans: '#8ecae6',
    Muscle: '#ff6b35',
    Coupes: '#c77dff',
    Compacts: '#ffd166',
    SUVs: '#8b9dc3',
    Motorcycles: '#f72585',
    'Off-Road': '#e0a96d',
    Vans: '#adb5bd',
    Commercial: '#ff9f1c',
    Utility: '#b5838d',
    Cycles: '#9d8df1',
    Military: '#8d99ae',
    Service: '#457b9d',
  };

  const CLASS_ORDER = Object.keys(CLASS_COLORS);
  const UNASSIGNED = 'none';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const esc = (value) =>
    String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const uid = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  const moneyFmt = new Intl.NumberFormat('ru-RU');
  const fmtMoney = (n) => (n ? '$' + moneyFmt.format(Math.round(n)) : '—');
  const fmtCompact = (n) => {
    if (!n) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2).replace('.', ',') + ' млрд';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1).replace('.', ',') + ' млн';
    return fmtMoney(n);
  };

  const classColor = (cls) => CLASS_COLORS[cls] || '#ff4fa3';

  const PROPERTY_ICONS = {
    'Дом': '<path d="M4 11 12 4l8 7v9H4z"/><path d="M9 20v-6h6v6"/>',
    'Гараж': '<path d="M3 20V9l9-5 9 5v11"/><path d="M7 20v-7h10v7"/><path d="M7 16h10"/>',
    'Автосалон': '<path d="M4 15l2-5h12l2 5v4H4z"/><circle cx="8" cy="19" r="1.6"/><circle cx="16" cy="19" r="1.6"/>',
    'Бункер': '<path d="M4 18h16M6 18V9l6-4 6 4v9"/><path d="M10 18v-4h4v4"/>',
    'Байк-клуб': '<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M6 17l4-7h5l3 7M9 10h6"/>',
    'Офис': '<path d="M5 21V4h9v17M14 9h5v12M8 8h3M8 12h3M8 16h3"/>',
    'Аркада': '<rect x="3" y="8" width="18" height="10" rx="4"/><path d="M8 13h2M9 12v2M15 13h.01M17 15h.01"/>',
    'Агентство': '<path d="M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z"/><path d="m9 12 2 2 4-4"/>',
  };

  function propertyIcon(type) {
    const path = PROPERTY_ICONS[type] || '<path d="M4 20V8l8-4 8 4v12z"/><path d="M9 20v-6h6v6"/>';
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
  }

  /* ---------------- state ---------------- */

  function demoState() {
    const clone = (obj) => JSON.parse(JSON.stringify(obj));
    const source = DEMO || SEED;
    return { properties: clone(source.properties), vehicles: clone(source.vehicles) };
  }

  function initialState() {
    const clone = (obj) => JSON.parse(JSON.stringify(obj));
    return { properties: clone(SEED.properties), vehicles: clone(SEED.vehicles) };
  }

  function normalizeState(raw) {
    const properties = (Array.isArray(raw?.properties) ? raw.properties : []).map((p, i) => ({
      id: String(p?.id || uid('p') + i),
      name: String(p?.name || 'Без названия'),
      type: String(p?.type || 'Объект'),
      location: String(p?.location || ''),
      capacity: Math.max(0, Math.min(500, Number(p?.capacity) || 0)),
      image: typeof p?.image === 'string' ? p.image : '',
      note: String(p?.note || ''),
    }));
    const ids = new Set(properties.map((p) => p.id));
    const vehicles = (Array.isArray(raw?.vehicles) ? raw.vehicles : []).map((v, i) => ({
      id: String(v?.id || uid('v') + i),
      catalogId: v?.catalogId ? String(v.catalogId) : null,
      name: String(v?.name || 'Машина'),
      manufacturer: String(v?.manufacturer || ''),
      class: String(v?.class || ''),
      price: Math.max(0, Number(v?.price) || 0),
      image: typeof v?.image === 'string' ? v.image : '',
      propertyId: ids.has(v?.propertyId) ? v.propertyId : null,
      plate: String(v?.plate || ''),
      color: typeof v?.color === 'string' ? v.color : '',
      note: String(v?.note || ''),
      addedAt: Number(v?.addedAt) || Date.now() - i * 1000,
    }));
    return { properties, vehicles };
  }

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
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.warn('Не удалось сохранить', err);
      if (!quotaWarned) {
        quotaWarned = true;
        toast('Не хватает места в браузере для сохранения. Уменьшите фото или сделайте экспорт.', { type: 'warn', duration: 6000 });
      }
    }
  }

  let state = loadState();

  let hadSavedState = false;
  try { hadSavedState = localStorage.getItem(STORAGE_KEY) !== null; } catch { /* приватный режим */ }

  const ui = {
    q: '',
    propertyId: 'all',
    cls: 'all',
    sort: 'added',
    catalogQ: '',
    catalogCls: 'all',
    catalogLimit: 48,
    selected: null,
  };

  let currentDetailId = null;
  let confirmCallback = null;
  let pendingImport = null;

  const propertyById = (id) => state.properties.find((p) => p.id === id) || null;
  const vehicleById = (id) => state.vehicles.find((v) => v.id === id) || null;
  const usedIn = (propertyId) => state.vehicles.filter((v) => (v.propertyId || null) === propertyId).length;
  const vehicleImage = (v) => v.image || CAT_BY_ID.get(v.catalogId)?.i || '';
  const propertyName = (v) => propertyById(v.propertyId)?.name || 'Без гаража';
  const preferredProperty = () =>
    ui.propertyId !== 'all' && ui.propertyId !== UNASSIGNED ? ui.propertyId : state.properties[0]?.id || '';

  /* ---------------- rendering ---------------- */

  function renderAll() {
    renderClassOptions();
    renderStats();
    renderProperties();
    renderVehicles();
    renderCollectionHeader();
  }

  function renderStats() {
    const cars = state.vehicles.length;
    const value = state.vehicles.reduce((sum, v) => sum + (Number(v.price) || 0), 0);
    const capacity = state.properties.reduce((sum, p) => sum + (Number(p.capacity) || 0), 0);
    const pct = capacity ? Math.min(100, Math.round((cars / capacity) * 100)) : 0;
    const free = Math.max(0, capacity - cars);

    $('#stats').innerHTML = `
      <div class="stat">
        <span class="stat-value">${cars}</span>
        <span class="stat-label">машин в коллекции</span>
      </div>
      <div class="stat">
        <span class="stat-value">${fmtCompact(value)}</span>
        <span class="stat-label">общая стоимость</span>
      </div>
      <div class="stat">
        <span class="stat-value">${state.properties.length}</span>
        <span class="stat-label">объектов</span>
      </div>
      <div class="stat">
        <span class="stat-value">${free}</span>
        <span class="stat-label">свободных мест</span>
      </div>
      <div class="stat stat-wide">
        <div>
          <span class="stat-value">${cars}<span class="muted" style="font-size:0.55em"> / ${capacity}</span></span>
          <span class="stat-label">мест занято</span>
        </div>
        <div class="cap">
          <div class="cap-track"><div class="cap-fill ${pct >= 100 ? 'is-full' : ''}" style="width:${pct}%"></div></div>
          <div class="cap-text">${free} свободно${cars > capacity && capacity ? ' · есть переполнение' : ''}</div>
        </div>
      </div>`;
  }

  function renderProperties() {
    const list = $('#property-list');
    const total = state.vehicles.length;
    const unassigned = state.vehicles.filter((v) => !propertyById(v.propertyId)).length;

    let html = `
      <div class="property-card property-all ${ui.propertyId === 'all' ? 'is-active' : ''}" data-property="all" role="button" tabindex="0">
        <div class="property-thumb" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </div>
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
          ${p.image
            ? `<img class="property-thumb" src="${esc(p.image)}" alt="" loading="lazy">`
            : `<div class="property-thumb is-empty" aria-hidden="true">${propertyIcon(p.type)}</div>`}
          <div class="property-main">
            <span class="property-name">${esc(p.name)}</span>
            <span class="property-meta">${esc(p.type)}${p.location ? ' · ' + esc(p.location) : ''}${p.note ? ' · ' + esc(p.note) : ''}</span>
            <div class="property-cap">
              <div class="cap-track"><div class="cap-fill ${full ? 'is-full' : ''}" style="width:${pct}%"></div></div>
            </div>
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

  function filteredVehicles() {
    const q = ui.q.toLowerCase().trim();
    let list = state.vehicles.slice();

    if (ui.propertyId === UNASSIGNED) list = list.filter((v) => !propertyById(v.propertyId));
    else if (ui.propertyId !== 'all') list = list.filter((v) => v.propertyId === ui.propertyId);

    if (ui.cls !== 'all') list = list.filter((v) => v.class === ui.cls);

    if (q) {
      list = list.filter((v) =>
        [v.name, v.manufacturer, v.plate, v.class, v.note].some((field) => String(field || '').toLowerCase().includes(q)));
    }

    const sorters = {
      added: (a, b) => b.addedAt - a.addedAt,
      name: (a, b) => a.name.localeCompare(b.name, 'ru'),
      'price-desc': (a, b) => (b.price || 0) - (a.price || 0),
      'price-asc': (a, b) => (a.price || 0) - (b.price || 0),
    };
    return list.sort(sorters[ui.sort] || sorters.added);
  }

  function renderVehicles() {
    const list = filteredVehicles();
    const grid = $('#vehicle-grid');
    const empty = $('#empty-state');

    $('#collection-count').textContent = list.length;

    if (!list.length) {
      grid.innerHTML = '';
      grid.hidden = true;
      empty.hidden = false;
      const hasFilters = ui.q || ui.cls !== 'all' || ui.propertyId !== 'all';
      $('#empty-title').textContent = hasFilters ? 'Ничего не найдено' : 'Здесь пока пусто';
      $('#empty-text').textContent = hasFilters
        ? 'Попробуйте изменить фильтры или строку поиска.'
        : 'Добавьте машину из каталога GTA Online — их там 738 штук.';
      const btn = $('.empty .btn');
      btn.textContent = hasFilters ? 'Сбросить фильтры' : 'Добавить машину';
      btn.dataset.action = hasFilters ? 'clear-filters' : 'add-vehicle';
      return;
    }

    grid.hidden = false;
    empty.hidden = true;

    grid.innerHTML = list
      .map((v, i) => {
        const img = vehicleImage(v);
        const delay = Math.min(i, 12) * 22;
        return `
          <article class="car-card" data-car="${esc(v.id)}" tabindex="0" role="button" aria-label="${esc(v.name)}" style="animation-delay:${delay}ms">
            <div class="car-media ${img ? '' : 'is-empty'}">
              ${img ? `<img src="${esc(img)}" alt="${esc(v.name)}">` : ''}
              ${v.class ? `<span class="class-pill" style="--cls:${classColor(v.class)}">${esc(v.class)}</span>` : ''}
              ${v.price ? `<span class="car-price">${fmtMoney(v.price)}</span>` : ''}
            </div>
            <div class="car-body">
              <div class="car-name-row">
                <h3 class="car-name">${esc(v.name)}</h3>
              </div>
              <p class="car-mfr">${esc(v.manufacturer || 'Неизвестный производитель')}</p>
              ${v.note ? `<p class="car-note">${esc(v.note)}</p>` : ''}
              <p class="car-garage">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/></svg>
                <b>${esc(propertyName(v))}</b>
              </p>
            </div>
          </article>`;
      })
      .join('');
  }

  function renderCollectionHeader() {
    const prop = ui.propertyId === 'all' ? null : propertyById(ui.propertyId);
    if (ui.propertyId === 'all') {
      $('#collection-kicker').textContent = 'Все объекты';
      $('#collection-title').childNodes[0].nodeValue = 'Автопарк ';
    } else if (ui.propertyId === UNASSIGNED) {
      $('#collection-kicker').textContent = 'Без привязки';
      $('#collection-title').childNodes[0].nodeValue = 'Без гаража ';
    } else if (prop) {
      $('#collection-kicker').textContent = prop.type + (prop.location ? ' · ' + prop.location : '');
      $('#collection-title').childNodes[0].nodeValue = prop.name + ' ';
    }
  }

  /* ---------------- filters ---------------- */

  function setPropertyFilter(id) {
    ui.propertyId = id;
    renderProperties();
    renderVehicles();
    renderCollectionHeader();
    if (window.innerWidth < 980) {
      $('.collection').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function renderClassOptions() {
    const used = new Set(state.vehicles.map((v) => v.class).filter(Boolean));
    const classes = [...new Set([...CLASS_ORDER.filter((c) => used.has(c)), ...used])];
    if (ui.cls !== 'all' && !classes.includes(ui.cls)) ui.cls = 'all';
    $('#class-filter').innerHTML =
      '<option value="all">Все классы</option>' +
      classes.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    $('#class-filter').value = ui.cls;

    const allClasses = [...new Set(CATALOG.map((c) => c.c))].sort((a, b) => {
      const ia = CLASS_ORDER.indexOf(a), ib = CLASS_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b, 'ru');
    });
    $('#catalog-class').innerHTML =
      '<option value="all">Все классы</option>' +
      allClasses.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    $('#catalog-class').value = ui.catalogCls;

    $('#classes').innerHTML = allClasses.map((c) => `<option value="${esc(c)}"></option>`).join('');
    const makers = [...new Set(CATALOG.map((c) => c.m).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
    $('#manufacturers').innerHTML = makers.map((m) => `<option value="${esc(m)}"></option>`).join('');
  }

  /* ---------------- modals ---------------- */

  function openModal(id) {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.hidden = false;
    document.body.classList.add('modal-open');
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.hidden = true;
    if (!$$('.modal').some((m) => !m.hidden)) document.body.classList.remove('modal-open');
  }

  function closeAllModals() {
    $$('.modal').forEach((m) => { m.hidden = true; });
    document.body.classList.remove('modal-open');
  }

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
      btn.addEventListener('click', () => {
        onAction?.();
        dismiss();
      });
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

  /* ---------------- detail ---------------- */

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
    const options = [
      `<option value="">Без гаража</option>`,
      ...state.properties.map((prop) => `<option value="${esc(prop.id)}" ${prop.id === v.propertyId ? 'selected' : ''}>${esc(prop.name)}</option>`),
    ].join('');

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
          <div><dt>Стоимость</dt><dd>${fmtMoney(v.price)}</dd></div>
          <div><dt>Номер</dt><dd>${esc(v.plate || '—')}</dd></div>
          <div><dt>Цвет</dt><dd>${v.color ? `<i class="swatch" style="background:${esc(v.color)}"></i>${esc(v.color)}` : '—'}</dd></div>
        </dl>
        ${v.note ? `<p class="detail-note">«${esc(v.note)}»</p>` : ''}
        <div class="detail-actions">
          <button class="btn btn-primary" data-action="detail-edit" data-id="${esc(v.id)}">Редактировать</button>
          <button class="btn btn-danger-ghost" data-action="detail-delete" data-id="${esc(v.id)}">Удалить</button>
        </div>
        <label class="move-row">
          <span>Переместить</span>
          <select id="detail-move">${options}</select>
        </label>
      </div>`;
  }

  /* ---------------- vehicle form ---------------- */

  function populatePropertySelect(select, selectedId, includeNone = true) {
    const options = [];
    if (includeNone) options.push(`<option value="">Без гаража</option>`);
    for (const p of state.properties) {
      options.push(`<option value="${esc(p.id)}" ${p.id === selectedId ? 'selected' : ''}>${esc(p.name)}</option>`);
    }
    select.innerHTML = options.join('');
    if (selectedId && state.properties.some((p) => p.id === selectedId)) select.value = selectedId;
    else select.value = '';
  }

  function setFormImage(src) {
    $('#form-image').value = src || '';
    const img = $('#form-preview');
    const empty = $('#form-preview-empty');
    if (src) {
      img.src = src;
      img.hidden = false;
      empty.hidden = true;
    } else {
      img.removeAttribute('src');
      img.hidden = true;
      empty.hidden = false;
    }
  }

  function openVehicleForm(id, preset = {}) {
    const form = $('#vehicle-form');
    form.reset();
    const v = id ? vehicleById(id) : null;
    const data = v || {
      id: '',
      catalogId: preset.catalogId || '',
      name: preset.name || '',
      manufacturer: preset.manufacturer || '',
      class: preset.class || '',
      price: preset.price || '',
      image: preset.image || '',
      propertyId: preset.propertyId || preferredProperty(),
      plate: '',
      color: '#ff4fa3',
      note: '',
    };

    form.elements.id.value = v ? v.id : '';
    form.elements.catalogId.value = data.catalogId || '';
    form.elements.name.value = data.name || '';
    form.elements.manufacturer.value = data.manufacturer || '';
    form.elements.class.value = data.class || '';
    form.elements.price.value = data.price || '';
    form.elements.plate.value = data.plate || '';
    form.elements.note.value = data.note || '';
    form.elements.color.value = /^#[0-9a-f]{6}$/i.test(data.color || '') ? data.color : '#ff4fa3';
    form.elements.colorText.value = data.color || '#ff4fa3';
    populatePropertySelect($('#form-property'), data.propertyId || '');

    setFormImage(data.image || '');

    $('#form-kicker').textContent = v ? 'Редактирование' : 'Новый транспорт';
    $('#form-title').textContent = v ? 'Изменить машину' : 'Добавить машину';
    $('#form-delete').hidden = !v;
    $('#form-delete').dataset.id = v ? v.id : '';
    openModal('modal-form');
    setTimeout(() => form.elements.name.focus({ preventScroll: true }), 80);
  }

  function saveVehicleForm(event) {
    event.preventDefault();
    const form = $('#vehicle-form');
    const name = form.elements.name.value.trim();
    if (!name) {
      form.elements.name.focus();
      toast('Укажите название машины', { type: 'warn' });
      return;
    }
    const id = form.elements.id.value;
    const colorText = form.elements.colorText.value.trim();
    const data = {
      catalogId: form.elements.catalogId.value || null,
      name,
      manufacturer: form.elements.manufacturer.value.trim(),
      class: form.elements.class.value.trim(),
      price: Math.max(0, Number(form.elements.price.value) || 0),
      image: form.elements.image.value || '',
      propertyId: form.elements.propertyId.value || null,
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
      state.vehicles.push({ id: uid('v'), addedAt: Date.now(), ...data });
      toast(`${name} добавлена в коллекцию`, { type: 'ok' });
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
    toast(`${removed.name} удалена`, {
      action: 'Отменить',
      onAction: () => {
        state.vehicles.splice(Math.min(index, state.vehicles.length), 0, removed);
        saveState();
        renderAll();
      },
    });
  }

  /* ---------------- property form ---------------- */

  function setPropertyImage(src) {
    $('#property-image').value = src || '';
    const img = $('#property-preview');
    const empty = $('#property-preview-empty');
    if (src) {
      img.src = src;
      img.hidden = false;
      empty.hidden = true;
    } else {
      img.removeAttribute('src');
      img.hidden = true;
      empty.hidden = false;
    }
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
    form.elements.note.value = p?.note || '';
    setPropertyImage(p?.image || '');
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
    if (!name) {
      form.elements.name.focus();
      toast('Укажите название объекта', { type: 'warn' });
      return;
    }
    const data = {
      name,
      type: form.elements.type.value.trim() || 'Объект',
      location: form.elements.location.value.trim(),
      capacity: Math.max(0, Math.min(500, Number(form.elements.capacity.value) || 0)),
      note: form.elements.note.value.trim(),
      image: form.elements.image.value || '',
    };
    const id = form.elements.id.value;
    if (id) {
      const p = propertyById(id);
      if (p) Object.assign(p, data);
      toast('Объект обновлён', { type: 'ok' });
    } else {
      state.properties.push({ id: uid('p'), ...data });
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
      action: 'Отменить',
      duration: 5000,
      onAction: () => {
        state.properties.splice(Math.min(index, state.properties.length), 0, removed);
        affected.forEach((v) => { v.propertyId = id; });
        saveState();
        renderAll();
      },
    });
  }

  function clearVehicles() {
    if (!state.vehicles.length) {
      toast('Коллекция уже пуста');
      return;
    }
    askConfirm(
      'Очистить коллекцию?',
      `Все ${state.vehicles.length} машин будут удалены. Объекты и гаражи останутся — их можно заполнить заново.`,
      'Очистить',
      () => {
        const backup = state.vehicles;
        state.vehicles = [];
        saveState();
        renderAll();
        toast('Машины удалены', {
          action: 'Отменить',
          duration: 5000,
          onAction: () => {
            state.vehicles = backup;
            saveState();
            renderAll();
          },
        });
      },
    );
  }

  /* ---------------- catalog ---------------- */

  function openCatalog() {
    ui.catalogQ = '';
    ui.catalogCls = 'all';
    ui.catalogLimit = 48;
    ui.selected = null;
    $('#catalog-search').value = '';
    $('#catalog-class').value = 'all';
    const defaultProperty = preferredProperty();
    populatePropertySelect($('#catalog-property'), defaultProperty, true);
    renderCatalog();
    updateCatalogSelection();
    openModal('modal-catalog');
    setTimeout(() => $('#catalog-search').focus({ preventScroll: true }), 80);
  }

  function catalogResults() {
    const q = ui.catalogQ.toLowerCase().trim();
    let list = CATALOG;
    if (ui.catalogCls !== 'all') list = list.filter((c) => c.c === ui.catalogCls);
    if (q) list = list.filter((c) => (c.n + ' ' + c.m + ' ' + c.c).toLowerCase().includes(q));
    return list.sort((a, b) => a.n.localeCompare(b.n, 'ru'));
  }

  function renderCatalog() {
    const list = catalogResults();
    const shown = list.slice(0, ui.catalogLimit);
    const owned = new Set(state.vehicles.map((v) => v.catalogId).filter(Boolean));

    $('#catalog-grid').innerHTML = shown
      .map((c) => `
        <div class="catalog-item ${ui.selected === c.id ? 'is-selected' : ''}" data-catalog-item="${esc(c.id)}" role="button" tabindex="0" aria-label="${esc(c.n)}">
          <img src="${esc(c.i)}" alt="${esc(c.n)}" loading="lazy">
          ${owned.has(c.id) ? '<span class="ci-owned">в гараже</span>' : ''}
          <span class="ci-check"><svg viewBox="0 0 24 24"><path d="m5 12 5 5L20 7"/></svg></span>
          <span class="ci-body">
            <span class="ci-name">${esc(c.n)}</span>
            <span class="ci-meta"><span>${esc(c.c)}</span><span class="ci-price">${c.p ? fmtMoney(c.p) : '—'}</span></span>
          </span>
        </div>`)
      .join('');

    const more = $('#catalog-more-btn');
    more.hidden = list.length <= ui.catalogLimit;
    more.textContent = `Показать ещё (${Math.max(0, list.length - ui.catalogLimit)})`;

    if (!list.length) {
      $('#catalog-grid').innerHTML = '<p class="print-empty" style="padding:20px;color:var(--muted)">Ничего не найдено. Попробуйте другое название.</p>';
    }
  }

  function updateCatalogSelection() {
    $$('.catalog-item').forEach((el) => {
      el.classList.toggle('is-selected', el.dataset.catalogItem === ui.selected);
    });
    const c = ui.selected ? CAT_BY_ID.get(ui.selected) : null;
    $('#catalog-selected').innerHTML = c
      ? `Выбрано: <b>${esc(c.n)}</b> · ${esc(c.c)}`
      : 'Машина не выбрана';
    $('#catalog-add').disabled = !c;
  }

  function addFromCatalog() {
    const c = CAT_BY_ID.get(ui.selected);
    if (!c) return;
    const propertyId = $('#catalog-property').value || null;
    state.vehicles.push({
      id: uid('v'),
      catalogId: c.id,
      name: c.n,
      manufacturer: c.m,
      class: c.c,
      price: c.p || 0,
      image: c.i,
      propertyId,
      plate: '',
      color: '',
      note: '',
      addedAt: Date.now(),
    });
    saveState();
    renderAll();
    toast(`${c.n} → ${propertyId ? propertyName({ propertyId }) : 'Без гаража'}`, {
      type: 'ok',
      action: 'Открыть',
      onAction: () => { closeAllModals(); openDetail(state.vehicles[state.vehicles.length - 1].id); },
    });
    ui.selected = null;
    updateCatalogSelection();
  }

  /* ---------------- import / export ---------------- */

  function exportData() {
    const payload = {
      app: 'saints-note',
      version: 1,
      exportedAt: new Date().toISOString(),
      properties: state.properties,
      vehicles: state.vehicles,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `saints-note-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Резервная копия скачана', { type: 'ok' });
  }

  function importData(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        if (!Array.isArray(parsed?.properties) || !Array.isArray(parsed?.vehicles)) {
          throw new Error('bad shape');
        }
        pendingImport = normalizeState(parsed);
        askConfirm(
          'Импортировать данные?',
          `Будет загружено ${pendingImport.properties.length} объектов и ${pendingImport.vehicles.length} машин. Текущая коллекция заменится.`,
          'Импортировать',
          () => {
            state = pendingImport;
            pendingImport = null;
            ui.propertyId = 'all';
            saveState();
            renderAll();
            toast('Коллекция импортирована', { type: 'ok' });
          },
        );
      } catch (err) {
        console.warn(err);
        toast('Не удалось прочитать файл. Нужен JSON, сделанный через «Экспорт».', { type: 'warn', duration: 5000 });
      }
    };
    reader.readAsText(file);
  }

  /* ---------------- print ---------------- */

  function buildPrintArea() {
    let area = $('#print-area');
    if (!area) {
      area = document.createElement('div');
      area.id = 'print-area';
      document.body.appendChild(area);
    }
    const groups = state.properties.map((p) => ({ p, cars: state.vehicles.filter((v) => v.propertyId === p.id) }));
    const unassigned = state.vehicles.filter((v) => !propertyById(v.propertyId));
    if (unassigned.length) groups.push({ p: { name: 'Без гаража', type: '—', location: '', capacity: 0 }, cars: unassigned });

    const totalValue = state.vehicles.reduce((s, v) => s + (v.price || 0), 0);
    const date = new Date().toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });

    area.innerHTML = `
      <div class="print-head">
        <div>
          <h1>Saints Note · GTA Online</h1>
          <p>${state.vehicles.length} машин · ${state.properties.length} объектов · ${fmtMoney(totalValue)}</p>
        </div>
        <p>${esc(date)}</p>
      </div>
      ${groups
        .map(({ p, cars }) => `
        <section class="print-prop">
          <div class="print-prop-head">
            <h2>${esc(p.name)}${p.location ? ' · ' + esc(p.location) : ''}</h2>
            <span>${cars.length}${p.capacity ? ' / ' + p.capacity : ''} мест</span>
          </div>
          ${cars.length
            ? `<div class="print-cars">${cars.map((v) => `
                <div class="print-car">
                  ${vehicleImage(v) ? `<img src="${esc(vehicleImage(v))}" alt="">` : ''}
                  <div>
                    <div class="pc-name">${esc(v.name)}</div>
                    <div class="pc-meta">${esc(v.manufacturer || '')}${v.plate ? ' · ' + esc(v.plate) : ''}${v.price ? ' · ' + fmtMoney(v.price) : ''}</div>
                  </div>
                </div>`).join('')}</div>`
            : '<div class="print-empty">Гараж пуст</div>'}
        </section>`)
        .join('')}`;
  }

  function printCollection() {
    buildPrintArea();
    setTimeout(() => window.print(), 450);
  }

  /* ---------------- actions ---------------- */

  function handleAction(action, el) {
    switch (action) {
      case 'home':
        ui.propertyId = 'all';
        ui.q = '';
        ui.cls = 'all';
        $('#search').value = '';
        $('#class-filter').value = 'all';
        renderAll();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        break;
      case 'add-vehicle':
        openCatalog();
        break;
      case 'manual-add':
        closeModal($('#modal-catalog'));
        openVehicleForm('', { propertyId: $('#catalog-property').value || '' });
        break;
      case 'add-property':
        openPropertyForm();
        break;
      case 'edit-vehicle':
        closeAllModals();
        openVehicleForm(el.dataset.id);
        break;
      case 'detail-edit':
        closeModal($('#modal-detail'));
        openVehicleForm(el.dataset.id);
        break;
      case 'detail-delete':
        askConfirm('Удалить машину?', 'Машина исчезнет из коллекции. Это можно отменить сразу после удаления.', 'Удалить', () => deleteVehicle(el.dataset.id));
        break;
      case 'delete-vehicle':
        askConfirm('Удалить машину?', 'Машина исчезнет из коллекции.', 'Удалить', () => deleteVehicle(el.dataset.id));
        break;
      case 'export':
        exportData();
        break;
      case 'import':
        $('#import-file').click();
        break;
      case 'print':
        printCollection();
        break;
      case 'clear-filters':
        ui.q = '';
        ui.cls = 'all';
        ui.propertyId = 'all';
        $('#search').value = '';
        $('#class-filter').value = 'all';
        renderAll();
        break;
      case 'clear-all':
        clearVehicles();
        break;
      case 'reset': {
        const demoCount = DEMO?.vehicles.length || 0;
        askConfirm(
          'Сбросить коллекцию?',
          `Текущие данные заменятся демонстрационным набором${demoCount ? ' из ' + demoCount + ' машин' : ''}. Сначала лучше сделать экспорт.`,
          'Сбросить',
          () => {
            state = demoState();
            ui.propertyId = 'all';
            ui.q = '';
            ui.cls = 'all';
            $('#search').value = '';
            saveState();
            renderAll();
            toast('Коллекция сброшена к демо', { type: 'ok' });
          },
        );
        break;
      }
      default:
        break;
    }
  }

  /* ---------------- events ---------------- */

  function bindEvents() {
    document.addEventListener('click', (event) => {
      const closeEl = event.target.closest('[data-close]');
      if (closeEl) {
        const modal = closeEl.closest('.modal');
        if (modal) closeModal(modal);
        return;
      }

      const editProperty = event.target.closest('[data-edit-property]');
      if (editProperty) {
        event.stopPropagation();
        openPropertyForm(editProperty.dataset.editProperty);
        return;
      }

      const propertyEl = event.target.closest('[data-property]');
      if (propertyEl) {
        setPropertyFilter(propertyEl.dataset.property);
        return;
      }

      const carEl = event.target.closest('[data-car]');
      if (carEl) {
        openDetail(carEl.dataset.car);
        return;
      }

      const catalogItem = event.target.closest('[data-catalog-item]');
      if (catalogItem) {
        ui.selected = ui.selected === catalogItem.dataset.catalogItem ? null : catalogItem.dataset.catalogItem;
        updateCatalogSelection();
        return;
      }

      const actionEl = event.target.closest('[data-action]');
      if (actionEl) {
        event.preventDefault();
        handleAction(actionEl.dataset.action, actionEl);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        const open = $$('.modal').filter((m) => !m.hidden);
        if (open.length) closeModal(open[open.length - 1]);
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        const card = event.target.closest('[data-car], [data-property], [data-catalog-item]');
        if (card && event.target === card) {
          event.preventDefault();
          card.click();
        }
      }
    });

    document.addEventListener('error', (event) => {
      const img = event.target;
      if (!(img instanceof HTMLImageElement)) return;
      const media = img.closest('.car-media, .detail-media, .form-media');
      if (media) {
        media.classList.add('is-empty');
        img.style.display = 'none';
      }
    }, true);

    // search / filters
    let searchTimer;
    $('#search').addEventListener('input', (event) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        ui.q = event.target.value;
        renderVehicles();
      }, 120);
    });

    $('#class-filter').addEventListener('change', (event) => {
      ui.cls = event.target.value;
      renderVehicles();
    });

    $('#sort').addEventListener('change', (event) => {
      ui.sort = event.target.value;
      renderVehicles();
    });

    // vehicle form
    $('#vehicle-form').addEventListener('submit', saveVehicleForm);
    $('#form-image-file').addEventListener('change', async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await compressImage(file);
        setFormImage(dataUrl);
        toast('Фото загружено', { type: 'ok', duration: 1800 });
      } catch {
        toast('Не удалось обработать изображение', { type: 'warn' });
      }
      event.target.value = '';
    });
    $('#vehicle-form').elements.color.addEventListener('input', (event) => {
      $('#vehicle-form').elements.colorText.value = event.target.value;
    });
    $('#vehicle-form').elements.colorText.addEventListener('input', (event) => {
      if (/^#[0-9a-f]{6}$/i.test(event.target.value.trim())) {
        $('#vehicle-form').elements.color.value = event.target.value.trim();
      }
    });
    $('#form-delete').addEventListener('click', () => {
      const id = $('#form-delete').dataset.id;
      askConfirm('Удалить машину?', 'Машина исчезнет из коллекции.', 'Удалить', () => deleteVehicle(id));
    });

    // property form
    $('#property-form').addEventListener('submit', savePropertyForm);
    $('#property-image-file').addEventListener('change', async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      try {
        const dataUrl = await compressImage(file);
        setPropertyImage(dataUrl);
        toast('Фото загружено', { type: 'ok', duration: 1800 });
      } catch {
        toast('Не удалось обработать изображение', { type: 'warn' });
      }
      event.target.value = '';
    });
    $('#property-delete').addEventListener('click', () => {
      const id = $('#property-delete').dataset.id;
      openPropertyDeleteConfirm(id);
    });

    // catalog
    $('#catalog-search').addEventListener('input', (event) => {
      ui.catalogQ = event.target.value;
      ui.catalogLimit = 48;
      renderCatalog();
    });
    $('#catalog-class').addEventListener('change', (event) => {
      ui.catalogCls = event.target.value;
      ui.catalogLimit = 48;
      renderCatalog();
    });
    $('#catalog-more-btn').addEventListener('click', () => {
      ui.catalogLimit += 60;
      renderCatalog();
    });
    $('#catalog-add').addEventListener('click', addFromCatalog);

    // confirm
    $('#confirm-ok').addEventListener('click', () => {
      const callback = confirmCallback;
      confirmCallback = null;
      closeModal($('#modal-confirm'));
      callback?.();
    });

    // import
    $('#import-file').addEventListener('change', (event) => {
      const file = event.target.files?.[0];
      if (file) importData(file);
      event.target.value = '';
    });

    // detail move
    document.addEventListener('change', (event) => {
      if (event.target.id === 'detail-move' && currentDetailId) {
        const v = vehicleById(currentDetailId);
        if (!v) return;
        v.propertyId = event.target.value || null;
        saveState();
        renderAll();
        renderDetail(v);
        toast(`Перемещено: ${propertyName(v)}`, { type: 'ok', duration: 2000 });
      }
    });

    // clear image buttons
    document.addEventListener('click', (event) => {
      if (event.target.closest('[data-action="clear-image"]')) setFormImage('');
      if (event.target.closest('[data-action="clear-property-image"]')) setPropertyImage('');
    });
  }

  function openPropertyDeleteConfirm(id) {
    const p = propertyById(id);
    if (!p) return;
    const count = usedIn(id);
    askConfirm(
      'Удалить объект?',
      count
        ? `В «${p.name}» ${count} машин. Они останутся в коллекции и переедут в «Без гаража».`
        : `«${p.name}» будет удалён.`,
      'Удалить объект',
      () => deleteProperty(id),
    );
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
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/webp', 0.8));
          } catch (err) {
            reject(err);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ---------------- init ---------------- */

  function init() {
    renderClassOptions();
    renderAll();
    bindEvents();
    if (!hadSavedState && state.vehicles.length && window.GTA_SEED_IS_DEMO === true) {
      setTimeout(() => {
        toast('Это демо-коллекция. Очистите машины и добавьте свои — объекты останутся.', {
          action: 'Очистить',
          duration: 9000,
          onAction: clearVehicles,
        });
      }, 1400);
    }
  }

  init();
})();
