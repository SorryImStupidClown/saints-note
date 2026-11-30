// Личная коллекция: объекты и машины.
// catalogName — точное название модели в каталоге (data/catalog.json).
// displayName — как показывать, если отличается от каталога.
// note — подпись под машиной.

export const USER_PROPERTIES = [
  { id: 'home', name: 'Дом', type: 'Дом', location: '', capacity: 10, note: 'Любимые', image: '' },
  { id: 'roy-lowenstein', name: 'Бульвар Роя Левенштейна', type: 'Гараж', location: 'Дэвис', capacity: 10, note: 'Особый транспорт', image: '' },
  { id: 'showroom', name: 'Автосалон', type: 'Автосалон', location: '', capacity: 10, note: 'Гоночные', image: 'assets/properties/auto-shop.webp' },
  { id: 'murrieta', name: 'Мурьета-Хайтс', type: 'Гараж', location: 'Мюрриета-Хайтс', capacity: 10, note: 'Спорт-классика', image: '' },
  { id: 'popular', name: 'Попьюлар-стрит', type: 'Гараж', location: '', capacity: 10, note: 'Вездеходы и внедорожники', image: '' },
  { id: 'supply', name: 'Саплай-стрит, д. 331', type: 'Дом', location: '', capacity: 10, note: 'Купе', image: '' },
  { id: 'bunker', name: 'Бункер', type: 'Бункер', location: '', capacity: 10, note: 'Оружейное', image: 'assets/properties/facility.webp' },
  { id: 'clubhouse', name: 'Клабхаус', type: 'Байк-клуб', location: '', capacity: 10, note: 'Мото', image: 'assets/properties/clubhouse.webp' },
  { id: 'greenwich', name: 'Гринвич-парквэй', type: 'Дом', location: '', capacity: 10, note: 'Седаны', image: '' },
  { id: 'arcade', name: 'Игровой зал', type: 'Аркада', location: '', capacity: 10, note: 'Спецтранспорт', image: 'assets/properties/arcade.webp' },
  { id: 'agency', name: 'Агентство', type: 'Агентство', location: '', capacity: 20, note: 'Бронированные', image: 'assets/properties/agency.webp' },
  { id: 'office1', name: 'Офис · 1 этаж', type: 'Офис', location: '', capacity: 20, note: 'Спорткары', image: 'assets/properties/ceo.webp' },
  { id: 'office2', name: 'Офис · 2 этаж', type: 'Офис', location: '', capacity: 20, note: 'Маслкары', image: 'assets/properties/ceo.webp' },
  { id: 'office3', name: 'Офис · 3 этаж', type: 'Офис', location: '', capacity: 20, note: 'Суперкары', image: 'assets/properties/ceo.webp' },
];

export const USER_CARS = [
  // Дом — любимые
  { propertyId: 'home', catalogName: 'Itali GTB Custom', note: 'Заказной' },
  { propertyId: 'home', catalogName: 'Cyclone' },
  { propertyId: 'home', catalogName: 'Rapid GT Classic' },
  { propertyId: 'home', catalogName: 'Jester RR' },
  { propertyId: 'home', catalogName: 'Kuruma (Armored)', note: 'Бронированная' },
  { propertyId: 'home', catalogName: 'Viseris' },
  { propertyId: 'home', catalogName: 'Envisage' },
  { propertyId: 'home', catalogName: 'Pipistrello' },
  { propertyId: 'home', catalogName: 'Virtue' },
  { propertyId: 'home', catalogName: 'Vorschlaghammer' },

  // Бульвар Роя Левенштейна — особый транспорт
  { propertyId: 'roy-lowenstein', catalogName: 'Veto Modern', note: 'Праздничная' },
  { propertyId: 'roy-lowenstein', catalogName: 'Lurcher', note: 'Хэллоуин' },
  { propertyId: 'roy-lowenstein', catalogName: 'Fränken Stange', note: 'Хэллоуин' },

  // Автосалон — гоночные
  { propertyId: 'showroom', catalogName: 'Imorgon' },
  { propertyId: 'showroom', catalogName: 'Dominator ASP' },
  { propertyId: 'showroom', catalogName: 'Vectre' },
  { propertyId: 'showroom', catalogName: 'Neo' },
  { propertyId: 'showroom', catalogName: 'Flash GT' },
  { propertyId: 'showroom', catalogName: 'Zion Classic' },

  // Мурьета-Хайтс — спорт-классика
  { propertyId: 'murrieta', catalogName: 'GT500' },
  { propertyId: 'murrieta', catalogName: 'Casco' },
  { propertyId: 'murrieta', catalogName: 'Stinger GT' },
  { propertyId: 'murrieta', catalogName: 'Coquette D1' },
  { propertyId: 'murrieta', catalogName: 'Savestra' },
  { propertyId: 'murrieta', catalogName: 'Nebula Turbo' },
  { propertyId: 'murrieta', catalogName: 'Michelli GT' },

  // Попьюлар-стрит — вездеходы и внедорожники
  { propertyId: 'popular', catalogName: 'Squaddie' },
  { propertyId: 'popular', catalogName: 'Everon' },
  { propertyId: 'popular', catalogName: 'Kamacho' },
  { propertyId: 'popular', catalogName: 'Toros' },
  { propertyId: 'popular', catalogName: 'Nightshark' },

  // Саплай-стрит, 331 — купе
  { propertyId: 'supply', catalogName: 'Euros X32' },

  // Бункер — оружейное
  { propertyId: 'bunker', catalogName: 'Caracara', note: 'С пулемётом' },

  // Клабхаус — мото
  { propertyId: 'clubhouse', catalogName: 'Sanctus' },
  { propertyId: 'clubhouse', catalogName: 'Akuma' },
  { propertyId: 'clubhouse', catalogName: 'Lectro' },
  { propertyId: 'clubhouse', catalogName: 'Hakuchou Drag' },
  { propertyId: 'clubhouse', catalogName: 'Vindicator' },
  { propertyId: 'clubhouse', catalogName: 'Nightblade' },
  { propertyId: 'clubhouse', catalogName: 'Zombie Chopper' },
  { propertyId: 'clubhouse', catalogName: 'Bati 800', displayName: 'Bati 801' },
  { propertyId: 'clubhouse', catalogName: 'Chimera' },
  { propertyId: 'clubhouse', catalogName: 'Vortex' },

  // Гринвич-парквэй — седаны
  { propertyId: 'greenwich', catalogName: 'Warrener' },

  // Игровой зал — спецтранспорт
  { propertyId: 'arcade', catalogName: 'Stromberg' },
  { propertyId: 'arcade', catalogName: 'Weaponized Tampa', note: 'Без улучшений' },

  // Агентство — бронированные
  { propertyId: 'agency', catalogName: 'Paragon R (Armored)', note: 'Бронированная' },

  // Офис, 1 этаж — спорткары
  { propertyId: 'office1', catalogName: 'Coquette D10' },
  { propertyId: 'office1', catalogName: 'Pariah' },
  { propertyId: 'office1', catalogName: 'Locust' },
  { propertyId: 'office1', catalogName: 'RT3000' },
  { propertyId: 'office1', catalogName: 'Elegy Retro Custom', note: 'Заказной' },
  { propertyId: 'office1', catalogName: 'Growler' },
  { propertyId: 'office1', catalogName: 'Corsita' },
  { propertyId: 'office1', catalogName: 'SM722' },
  { propertyId: 'office1', catalogName: 'Hotring Hellfire' },
  { propertyId: 'office1', catalogName: 'Jugular' },
  { propertyId: 'office1', catalogName: 'La Coureuse' },
  { propertyId: 'office1', catalogName: 'Niobe' },
  { propertyId: 'office1', catalogName: 'Carbonizzare' },
  { propertyId: 'office1', catalogName: 'Seven-70' },
  { propertyId: 'office1', catalogName: 'Massacro (Racecar)', note: 'Гоночная' },
  { propertyId: 'office1', catalogName: 'Comet SR' },
  { propertyId: 'office1', catalogName: 'Verlierer' },
  { propertyId: 'office1', catalogName: 'Furore GT' },
  { propertyId: 'office1', catalogName: 'Neon' },

  // Офис, 2 этаж — маслкары
  { propertyId: 'office2', catalogName: 'Dukes' },
  { propertyId: 'office2', catalogName: 'Stallion' },
  { propertyId: 'office2', catalogName: "Duke O'Death" },
  { propertyId: 'office2', catalogName: 'Vigero ZX' },
  { propertyId: 'office2', catalogName: 'Coquette BlackFin' },

  // Офис, 3 этаж — суперкары
  { propertyId: 'office3', catalogName: 'Adder' },
  { propertyId: 'office3', catalogName: 'Visione' },
  { propertyId: 'office3', catalogName: 'SC1' },
  { propertyId: 'office3', catalogName: 'Champion' },
  { propertyId: 'office3', catalogName: 'Ignus' },
  { propertyId: 'office3', catalogName: 'Tyrant' },
  { propertyId: 'office3', catalogName: 'Turismo Omaggio' },
  { propertyId: 'office3', catalogName: 'Entity MT' },
  { propertyId: 'office3', catalogName: 'RE-7B' },
  { propertyId: 'office3', catalogName: 'XA-21' },
  { propertyId: 'office3', catalogName: 'ETR1' },
  { propertyId: 'office3', catalogName: 'Tigon' },
  { propertyId: 'office3', catalogName: 'Vacca' },
  { propertyId: 'office3', catalogName: 'T20' },
];
