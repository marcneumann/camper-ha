/* Home Assistant bridge for the Lovelace card: same interface as ha.js, but it uses the `hass`
   object that Lovelace hands to every card (no token, no own WebSocket).
   Entities are found through the entity registry by the simulator's unique ids (camper_sim_<key>). */
const PREFIX = 'camper_sim_';

export const ha = {
  hosted: true,
  status: 'connecting',      // connecting | live | error
  ents: {}, byKey: {}, hass: null,
  _cb: [], _sb: [], _timer: null, _started: false,

  conf() { return null; },
  forget() { },
  connect() { return Promise.resolve(); },
  disconnect() { },
  onChange(fn) { this._cb.push(fn); },
  onStatus(fn) { this._sb.push(fn); },
  _status(s, msg = '') { this.status = s; this.msg = msg; this._sb.forEach(f => f(s, msg)); },
  _notify() { clearTimeout(this._timer); this._timer = setTimeout(() => this._cb.forEach(f => f()), 60); },

  ent(key) { const id = this.byKey[key]; return id ? this.ents[id] : undefined; },
  val(key) { const e = this.ent(key); return e && e.state !== 'unavailable' && e.state !== 'unknown' ? e.state : undefined; },
  num(key) { const v = parseFloat(this.val(key)); return Number.isFinite(v) ? v : undefined; },

  /** called by Lovelace on every state change */
  setHass(h) {
    this.hass = h;
    if (!this._started) { this._started = true; this._load(); }
    else if (this.status === 'live') this._sync(false);
  },
  async _load() {
    try {
      const reg = await this.hass.callWS({ type: 'config/entity_registry/list' });
      this.byKey = {};
      reg.forEach(e => { if (e.unique_id && String(e.unique_id).startsWith(PREFIX)) this.byKey[e.unique_id.slice(PREFIX.length)] = e.entity_id; });
      if (!Object.keys(this.byKey).length) throw new Error('Keine Camper-Entitäten gefunden (läuft der Simulator, ist MQTT eingerichtet?)');
      this._sync(false);
      this._status('live');
    } catch (e) {
      this._started = false;   // try again on the next hass update
      this._status('error', String(e.message || e));
    }
  },
  _sync(first) {
    const st = this.hass.states; let changed = first;
    Object.values(this.byKey).forEach(id => { const s = st[id]; if (this.ents[id] !== s) { this.ents[id] = s; changed = true; } });
    if (changed) this._notify();
  },

  call(key, domain, service, data = {}) {
    const id = this.byKey[key]; if (this.status !== 'live' || !id) return Promise.resolve();
    return this.hass.callService(domain, service, data, { entity_id: id });
  },

  async history(keys, startMs, endMs, stepMs) {
    const ids = keys.map(k => this.byKey[k]).filter(Boolean);
    const res = await this.hass.callWS({ type: 'history/history_during_period', start_time: new Date(startMs).toISOString(), end_time: new Date(endMs).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false });
    const out = {}, now = Date.now(), n = Math.round((endMs - startMs) / stepMs);
    keys.forEach(k => {
      const id = this.byKey[k], rows = (res[id] || []).map(r => [((r.lu ?? Date.parse(r.last_updated) / 1000) * 1000), parseFloat(r.s)]).filter(r => Number.isFinite(r[1]));
      const a = []; let j = 0, cur = null;
      for (let i = 0; i < n; i++) { const t = startMs + i * stepMs; while (j < rows.length && rows[j][0] <= t) cur = rows[j++][1]; a.push(t <= now && cur != null ? cur : null); }
      out[k] = a;
    });
    return out;
  },
};
