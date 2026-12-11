/* Minimal Home Assistant WebSocket client (no dependencies).
   Auth: long-lived access token. Entities are found through the entity registry by the
   simulator's unique ids (camper_sim_<key>), so entity_id naming does not matter. */
const LS = 'camper.ha';
const PREFIX = 'camper_sim_';

export const ha = {
  status: 'demo',            // demo | connecting | live | error
  ents: {},                  // entity_id -> state object
  byKey: {},                 // key -> entity_id
  _ws: null, _id: 0, _pending: {}, _cb: [], _sb: [], _retry: null, _timer: null,

  conf() { try { return JSON.parse(localStorage.getItem(LS)); } catch (e) { return null; } },
  save(c) { try { localStorage.setItem(LS, JSON.stringify(c)); } catch (e) { /* private mode */ } },
  forget() { try { localStorage.removeItem(LS); } catch (e) { /* ignore */ } this.disconnect(); },
  onChange(fn) { this._cb.push(fn); },
  onStatus(fn) { this._sb.push(fn); },
  _status(s, msg = '') { this.status = s; this.msg = msg; this._sb.forEach(f => f(s, msg)); },

  ent(key) { const id = this.byKey[key]; return id ? this.ents[id] : undefined; },
  val(key) { const e = this.ent(key); return e && e.state !== 'unavailable' && e.state !== 'unknown' ? e.state : undefined; },
  num(key) { const v = parseFloat(this.val(key)); return Number.isFinite(v) ? v : undefined; },

  disconnect() { clearTimeout(this._retry); this._retry = null; if (this._ws) { this._ws.onclose = null; try { this._ws.close(); } catch (e) { /* ignore */ } this._ws = null; } this._status('demo'); },

  connect(url, token) {
    this.disconnect(); this._status('connecting');
    const base = url.trim().replace(/\/+$/, '');
    return new Promise((resolve, reject) => {
      let ws, opened = false, settled = false;
      const fail = m => { if (!settled) { settled = true; reject(new Error(m)); } };
      try { ws = new WebSocket(base.replace(/^http/, 'ws') + '/api/websocket'); } catch (e) { this._status('error', 'Ungültige URL'); return fail('Ungültige URL'); }
      this._ws = ws; this._conf = { url: base, token };
      ws.onerror = () => { if (!opened) { this._status('error', 'Nicht erreichbar: ' + base); fail('Nicht erreichbar: ' + base + ' (URL, Port, CORS oder http/https-Mix?)'); } };
      ws.onclose = () => { if (!opened) return; this._status('connecting', 'reconnecting'); this._retry = setTimeout(() => this.connect(base, token).catch(() => { }), 5000); };
      ws.onmessage = async ev => {
        const m = JSON.parse(ev.data);
        if (m.type === 'auth_required') ws.send(JSON.stringify({ type: 'auth', access_token: token }));
        else if (m.type === 'auth_invalid') { this._status('error', 'Token abgelehnt'); fail('Token wurde von Home Assistant abgelehnt'); ws.onclose = null; ws.close(); }
        else if (m.type === 'auth_ok') {
          opened = true;
          try { await this._init(); this.save({ url: base, token }); this._status('live'); if (!settled) { settled = true; resolve(); } this._notify(); }
          catch (e) { this._status('error', String(e.message || e)); fail(String(e.message || e)); }
        } else if (m.type === 'result' && this._pending[m.id]) { const p = this._pending[m.id]; delete this._pending[m.id]; m.success ? p.res(m.result) : p.rej(new Error(m.error && m.error.message || 'error')); }
        else if (m.type === 'event' && m.event && m.event.event_type === 'state_changed') { const d = m.event.data; if (d.new_state) this.ents[d.entity_id] = d.new_state; else delete this.ents[d.entity_id]; this._notify(); }
      };
    });
  },

  _send(msg) { return new Promise((res, rej) => { const id = ++this._id; this._pending[id] = { res, rej }; this._ws.send(JSON.stringify({ id, ...msg })); setTimeout(() => { if (this._pending[id]) { delete this._pending[id]; rej(new Error('timeout')); } }, 15000); }); },
  async _init() {
    const reg = await this._send({ type: 'config/entity_registry/list' });
    this.byKey = {}; reg.forEach(e => { if (e.unique_id && e.unique_id.startsWith(PREFIX)) this.byKey[e.unique_id.slice(PREFIX.length)] = e.entity_id; });
    if (!Object.keys(this.byKey).length) throw new Error('Connected, but no camper entities found (is the simulator running and MQTT set up?)');
    (await this._send({ type: 'get_states' })).forEach(s => this.ents[s.entity_id] = s);
    await this._send({ type: 'subscribe_events', event_type: 'state_changed' });
  },
  _notify() { clearTimeout(this._timer); this._timer = setTimeout(() => this._cb.forEach(f => f()), 80); },

  /** call a service on the entity behind `key` */
  call(key, domain, service, data = {}) {
    const id = this.byKey[key]; if (this.status !== 'live' || !id) return Promise.resolve();
    return this._send({ type: 'call_service', domain, service, service_data: data, target: { entity_id: id } });
  },

  /** history of several keys, resampled onto fixed steps: returns {key: [values|null]} */
  async history(keys, startMs, endMs, stepMs) {
    const ids = keys.map(k => this.byKey[k]).filter(Boolean);
    const res = await this._send({ type: 'history/history_during_period', start_time: new Date(startMs).toISOString(), end_time: new Date(endMs).toISOString(), entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false });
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
