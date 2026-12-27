/* Default layout of the "Camper2" dashboard (written once into /config/.storage on first start; afterwards the user edits it in the UI). */
import { CARDS, defaultsOf, NAV } from './defs.js';

// grid: a number is the column count (rows stay "auto"), an object is used as grid_options verbatim
const card = (key, grid, over = {}) => {
  const def = CARDS[key], d = defaultsOf(def), cfg = { type: 'custom:' + def.type };
  Object.entries({ ...d, ...over }).forEach(([k, v]) => { if (k === 'title' && !v) return; cfg[k] = v; });
  cfg.grid_options = typeof grid === 'object' ? grid : { columns: grid || def.cols, rows: 'auto' };
  return cfg;
};
const section = (span, ...cards) => ({ type: 'grid', ...(span > 1 ? { column_span: span } : {}), cards });
const view = (title, path, icon, ...sections) => ({ type: 'sections', title, path, icon, max_columns: 3, sections });
const off = (...ks) => Object.fromEntries(ks.map(k => [k, false]));
const sixRows = { columns: 12, rows: 6 };

export const DASHBOARD = {
  title: 'Camper2',
  views: [
    view('Übersicht', NAV.views.overview, 'mdi:home-outline',
      section(3, card('gauges', 27, { hide_title: true }), card('plan', 27, { hide_title: true, furniture: false }), card('scenes', 9), card('quick', 12), card('vehicle', 6), card('weather', 6), card('level', 12))),
    view('Kabine', NAV.views.cabin, 'mdi:sofa-outline',
      section(2, card('lights', 12), card('security', 12)),
      section(1, card('quick', 12, { title: 'Möbel', ...off('heater', 'fan', 'pump', 'lock_back', 'lock_cab', 'shore') }), card('level', 12))),
    view('Strom', NAV.views.power, 'mdi:flash-outline',
      { ...section(3, card('powertiles', 36, { hide_title: true }), card('powerchart', 18, { height: 300 }), card('sources', { columns: 18 })), background: { color: 'deep-purple', opacity: 8 } }),
    view('Füllstände', NAV.views.water, 'mdi:water-outline',
      section(3, card('tanks', sixRows), card('toilet', sixRows), card('valves', sixRows), card('waterchart', { columns: 'full', rows: 'auto' }, { height: 135 }))),
    view('Klima', NAV.views.climate, 'mdi:thermometer',
      section(3, card('heater', 12), card('fan', 12), card('climate', 12), card('tempchart', { columns: 'full' }, { height: 160 })),
      section(1, card('weather', 12))),
    view('Reisen', NAV.views.trips, 'mdi:compass-outline',
      section(2, card('map', 12, { height: 420 }), card('fuelstats', 12)),
      section(1, card('fuel', 12), card('trips', 12), card('vehicle', 12))),
  ],
};
