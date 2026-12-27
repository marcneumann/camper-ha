/* Modular Lovelace cards (Dashboard "Camper2"). Every card is its own custom element with its own shadow root;
   they all share one store (store.js), so state stays in sync across cards. Build output: ha/config/www/camper-cards.js */
import { ha } from './ha.js';
import * as st from './store.js';
import { mount } from './view.js';
import { createPlan } from './lib/plan_factory.js';
import { createMap } from './lib/map_factory.js';
import { mountFuel, estimateCost } from './cards/fuel.js';
import { CARDS, LABELS, NAV, defaultsOf } from './cards/defs.js';

const CSS = '__CARDS_CSS__';
let sheet;
const COND = { sunny: ['sonnig', '☀'], 'clear-night': ['klar', '🌙'], cloudy: ['bewölkt', '☁'], partlycloudy: ['teils bewölkt', '⛅'], rainy: ['Regen', '🌧'], pouring: ['Starkregen', '🌧'], snowy: ['Schnee', '🌨'], 'snowy-rainy': ['Schneeregen', '🌨'],
  fog: ['Nebel', '🌫'], windy: ['windig', '💨'], 'windy-variant': ['windig', '💨'], lightning: ['Gewitter', '⚡'], 'lightning-rainy': ['Gewitter mit Regen', '⛈'], hail: ['Hagel', '🌨'], exceptional: ['außergewöhnlich', '⚠'] };

function navigate(path) { history.pushState(null, '', path); window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } })); }

/* ---- weather: reads a weather.* entity of Home Assistant ---- */
function weather(ctx) {
  const q = s => ctx.root.querySelector(s);
  let unsub = null, subId = '', tomorrow = null;
  const sub = (h, id) => {
    if (subId === id) return; subId = id; if (unsub) { unsub.then && unsub.then(f => f && f()); unsub = null; } tomorrow = null;
    try {
      unsub = h.connection.subscribeMessage(ev => { const f = (ev.forecast || [])[1] || (ev.forecast || [])[0]; tomorrow = f ? { t: f.temperature, c: f.condition } : null; draw(); }, { type: 'weather/subscribe_forecast', forecast_type: 'daily', entity_id: id });
      unsub.catch(() => { });
    } catch (e) { /* older HA or no forecast support */ }
  };
  let last = null;
  function draw(h) {
    h = h || last; if (!h) return; last = h;
    const cfg = ctx.cfg(), id = cfg.entity || Object.keys(h.states).find(k => k.startsWith('weather.')), s = id && h.states[id];
    if (!s) { q('#wx-t').textContent = '–'; q('#wx-c').textContent = ' keine Wetter-Entität gefunden'; q('#wx-i').textContent = '☁'; q('#wx-src').textContent = 'In Home Assistant die Integration „Meteorologisk institutt (Met.no)“ hinzufügen.'; return; }
    const a = s.attributes || {}, c = COND[s.state] || [s.state, '☁'], tu = a.temperature_unit || '°C', wu = a.wind_speed_unit || 'km/h';
    q('#wx-t').textContent = (a.temperature != null ? Math.round(a.temperature) + ' ' + tu : '–') + ' '; q('#wx-c').textContent = c[0]; q('#wx-i').textContent = c[1];
    q('#wx-w').textContent = a.wind_speed != null ? Math.round(a.wind_speed) + ' ' + wu : '–'; q('#wx-h').textContent = a.humidity != null ? Math.round(a.humidity) + ' %' : '–';
    const t = tomorrow, tc = t && (COND[t.c] || [t.c, '']); q('#wx-m').textContent = t ? `${tc[1]} ${tc[0]} · ${Math.round(t.t)} ${tu}` : '–';
    q('#wx-src').textContent = (a.friendly_name || id);
    sub(h, id);
  }
  return { hass: draw, cfg: () => draw(), stop: () => { if (unsub && unsub.then) unsub.then(f => f && f()); } };
}

function define(key, def) {
  const dflt = defaultsOf(def);
  class El extends HTMLElement {
    static getStubConfig() { return { ...dflt }; }
    static getConfigForm() {
      const schema = [{ name: 'title', selector: { text: {} } }, { name: 'hide_title', selector: { boolean: {} } }];
      def.opts.forEach(x => schema.push({ name: x.k, selector: { boolean: {} } }));
      if (def.links) schema.push({ name: 'base_path', selector: { text: {} } });
      if (key === 'weather') schema.push({ name: 'entity', selector: { entity: { domain: 'weather' } } });
      const X = { height: { number: { min: 100, max: 900, step: 10, mode: 'box', unit_of_measurement: 'px' } }, tank: { number: { min: 20, max: 300, step: 1, mode: 'box', unit_of_measurement: 'l' } } };
      Object.keys(def.extra || {}).filter(k => X[k]).forEach(k => schema.push({ name: k, selector: X[k] }));
      const labels = { ...LABELS, ...Object.fromEntries(def.opts.map(x => [x.k, x.label])) };
      return { schema, computeLabel: s => labels[s.name] || s.name };
    }
    setConfig(cfg) { this._cfg = { ...dflt, ...cfg }; if (this._built) { this._inner(); } }
    get _c() { return this._cfg || dflt; }
    set hass(h) { this._hass = h; ha.setHass(h); if (this._wx) this._wx.hass(h); if (this._fuel) this._fuel.hass(h); }
    get hass() { return this._hass; }
    getCardSize() { return def.rows || 4; }
    getGridOptions() { return { columns: def.cols || 6, rows: 'auto', min_columns: 3 }; }
    connectedCallback() { this._build(); }
    disconnectedCallback() { if (this._view) this._view.unmount(); if (this._ro) this._ro.disconnect(); if (this._wx) this._wx.stop(); if (this._fuel) this._fuel.stop(); this._fuel = null; this._built = false; this._view = null; }

    _build() {
      if (this._built) return; this._built = true;
      const sh = this.shadowRoot || this.attachShadow({ mode: 'open' }); let fallback = '';
      try { if (!sheet) { sheet = new CSSStyleSheet(); sheet.replaceSync(CSS); } sh.adoptedStyleSheets = [sheet]; } catch (e) { fallback = `<style>${CSS}</style>`; }
      sh.innerHTML = `${fallback}<div class="cc" data-key="${key}"><section class="card" id="${def.plan ? 'hero' : 'main'}"><h2 class="ctitle"><span class="t"></span><span class="hd">${def.head || ''}</span></h2><div class="cerr" hidden></div><div class="cbody">${def.tpl(this._c)}</div></section>${def.after || ''}</div>`;
      this._root = sh;
      const toast = msg => this.dispatchEvent(new CustomEvent('hass-notification', { detail: { message: msg, duration: 2500 }, bubbles: true, composed: true }));
      const goto = tab => { const v = NAV.views[tab]; if (v) navigate((this._c.base_path || NAV.base).replace(/\/$/, '') + '/' + v); };
      const q = s => sh.querySelector(s);
      let api = null;
      if (def.plan) api = createPlan(q('#planSvg'), q('#tip'), q('#hero'));
      const err = q('.cerr');
      this._view = mount(sh, { api, goto, toast, onApply: () => { const bad = ha.status === 'error'; err.hidden = !bad; if (bad) err.textContent = ha.msg || 'Keine Verbindung zu den Camper-Entitäten'; } });
      this._api = api;
      if (key === 'map') { const init = createMap(sh); this._map = init; this._ro = new ResizeObserver(() => init()); this._ro.observe(q('#map')); }
      if (key === 'weather') { this._wx = weather({ root: sh, cfg: () => this._c }); if (this._hass) this._wx.hass(this._hass); }
      if (def.fuel) { this._fuel = mountFuel(sh, { kind: key, cfg: () => this._c, toast }); if (this._hass) this._fuel.hass(this._hass); }
      if (key === 'map') this._estimate(sh);
      this._inner();
      st.start(); if (this._hass) ha.setHass(this._hass);
    }
    /** (re)apply the configuration: title, shown/hidden items, plan options */
    _inner() {
      const sh = this._root, c = this._c; if (!sh) return;
      sh.querySelector('.ctitle .t').textContent = c.title || def.title;
      sh.querySelector('.ctitle').style.display = c.hide_title ? 'none' : '';
      sh.querySelector('.ctitle').classList.toggle('only-head', !!c.hide_title);
      (def.opts || []).forEach(x => sh.querySelectorAll(`[data-opt="${x.k}"]`).forEach(e => e.toggleAttribute('data-off', !c[x.k])));
      if (def.plan) { sh.querySelector('.cc').classList.toggle('fur', !!c.furniture); this._api.setOptions(c); }
      if (key === 'map') { const m = sh.querySelector('#map'); if (m) { m.style.height = (+c.height || 420) + 'px'; if (this._map) setTimeout(this._map, 50); } }
      if (def.extra && def.extra.height && key !== 'map') { sh.querySelectorAll('.chart').forEach(e => e.dataset.h = c.height || def.extra.height); if (this._view) this._view.charts(); }
      if (this._wx) this._wx.cfg();
      if (this._fuel) this._fuel.redraw();
    }
    /** adds the expected fuel cost below distance and time of the route planner */
    _estimate(sh) {
      const kv = sh.querySelector('#routekv'); if (!kv) return;
      const add = () => {
        const m = /Entfernung<\/span><span>(\d+) km/.exec(kv.innerHTML), cost = m && estimateCost(+m[1]);
        if (cost == null || cost === false || kv.querySelector('.fest')) return;
        kv.insertAdjacentHTML('beforeend', `<span class="fest">Spritkosten ca.</span><span>${cost.toLocaleString('de-DE', { maximumFractionDigits: 0 })} CHF</span>`);
      };
      new MutationObserver(add).observe(kv, { childList: true });
    }
  }
  customElements.define(def.type, El);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: def.type, name: 'Camper: ' + def.title, description: def.desc, preview: false });
}

Object.entries(CARDS).forEach(([k, d]) => { if (!customElements.get(d.type)) define(k, d); });
