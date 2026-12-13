/* Lovelace custom card "camper-dashboard-card": the whole camper dashboard inside a shadow root.
   Build output: ha/config/www/camper-card.js (loaded through frontend.extra_module_url). */
import { ha } from './ha_hass.js';

const TPL = '__CAMPER_TPL__', CSS = '__CAMPER_CSS__';

class CamperDashboardCard extends HTMLElement {
  setConfig(config) { this._config = config || {}; }
  set hass(h) { this._hass = h; if (this._ready) ha.setHass(h); }
  get hass() { return this._hass; }
  connectedCallback() {
    if (this._booted) return; this._booted = true;
    const sh = this.attachShadow({ mode: 'open' });
    sh.innerHTML = `<style>${CSS}</style><div class="camper-root">${TPL}</div>`;
    globalThis.__camperRoot = sh;
    import('./main.js').then(() => { this._ready = true; if (this._hass) ha.setHass(this._hass); });
  }
  getCardSize() { return 12; }
  getGridOptions() { return { columns: 'full', rows: 'auto' }; }
  static getStubConfig() { return {}; }
}
if (!customElements.get('camper-dashboard-card')) customElements.define('camper-dashboard-card', CamperDashboardCard);
window.customCards = window.customCards || [];
window.customCards.push({ type: 'camper-dashboard-card', name: 'Camper Dashboard', description: 'Challenger 260: Grundriss, Lichter, Heizung, Füllstände, Strom, Karte' });
