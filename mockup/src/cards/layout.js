/* Default layout of the "Camper2" dashboard (written once into /config/.storage on first start; afterwards the user edits it in the UI). */
import { CARDS, defaultsOf, NAV } from './defs.js';

const card = (key, columns, over = {}) => {
  const def = CARDS[key], d = defaultsOf(def), cfg = { type: 'custom:' + def.type };
  Object.entries({ ...d, ...over }).forEach(([k, v]) => { if (k === 'title' && !v) return; cfg[k] = v; });
  cfg.grid_options = { columns: columns || def.cols, rows: 'auto' };
  return cfg;
};
const section = (span, ...cards) => ({ type: 'grid', ...(span > 1 ? { column_span: span } : {}), cards });
const view = (title, path, icon, ...sections) => ({ type: 'sections', title, path, icon, max_columns: 3, sections });
const off = (...ks) => Object.fromEntries(ks.map(k => [k, false]));

export const DASHBOARD = {
  title: 'Camper2',
  views: [
    view('Übersicht', NAV.views.overview, 'mdi:home-outline',
      section(2, card('gauges', 12), card('plan', 12), card('vehicle', 6), card('weather', 6)),
      section(1, card('scenes', 12), card('quick', 12), card('level', 12))),
    view('Kabine', NAV.views.cabin, 'mdi:sofa-outline',
      section(2, card('lights', 12), card('security', 12)),
      section(1, card('quick', 12, { title: 'Möbel', ...off('heater', 'fan', 'pump', 'lock_back', 'lock_cab', 'shore') }), card('level', 12))),
    view('Strom', NAV.views.power, 'mdi:flash-outline',
      section(2, card('powertiles', 12), card('powerchart', 12)),
      section(1, card('sources', 12))),
    view('Füllstände', NAV.views.water, 'mdi:water-outline',
      section(2, card('tanks', 6), card('toilet', 6), card('waterchart', 12)),
      section(1, card('valves', 12))),
    view('Klima', NAV.views.climate, 'mdi:thermometer',
      section(2, card('heater', 6), card('fan', 6), card('tempchart', 12)),
      section(1, card('climate', 12), card('weather', 12))),
    view('Reisen', NAV.views.trips, 'mdi:compass-outline',
      section(2, card('map', 12)),
      section(1, card('trips', 12), card('vehicle', 12))),
  ],
};
