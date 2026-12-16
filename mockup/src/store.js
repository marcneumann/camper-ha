/* Camper state + actions, without any DOM. Shared by the one-page dashboard and by every Lovelace card.
   Views (see view.js) subscribe with onChange()/onData() and re-draw themselves. */
import { LIGHTS, SENSORS } from './shared.js';
import { ha } from './ha.js';
import { gen } from './lib/charts.js';

export { ha, LIGHTS, SENSORS };

export const S = {
  heater: false, heatSet: 21, heatMode: 'heat', fanMode: 'off', fanSpeed: 4, pump: false, lockCab: true, lockBack: true, shore: true, bed: 'up', table: 'up',
  valve_in: true, valve_fresh: false, valve_grey: false, valve_low: false, scene: 'off',
  lights: Object.fromEntries(LIGHTS.map(l => [l.id, { on: false, level: 60, color: '#ffc98a' }])),
  sens: Object.fromEntries(SENSORS.map(x => [x.id, x.id === 'wLoungeR'])),
};
export const SCENES = {
  welcome: ['#ffd9a0', { kitchen: 80, loungeMain: 85, outside: 70 }], cosy: ['#ff9a4a', { loungeMain: 20, loungeRead: 30 }],
  reading: ['#fff1d8', { loungeRead: 90, loungeMain: 40 }], movie: ['#7b8cff', { loungeMain: 8 }],
  goodnight: ['#ff5a3a', { bedA: 12, bedB: 12 }], off: ['#445566', {}],
};
export const SCENE_NAMES = { welcome: 'Willkommen', cosy: 'Gemütlich', reading: 'Lesen', movie: 'Film', goodnight: 'Gute Nacht', off: 'Alles aus' };
const LKEY = { kitchen: 'light_kitchen', loungeMain: 'light_lounge_main', loungeRead: 'light_lounge_read', wardrobe: 'light_wardrobe', garage: 'light_garage', wc: 'light_wc', bedA: 'light_bed_a', bedB: 'light_bed_b', outside: 'light_outside' };
const SKEY = { door: 'door_main', cabL: 'door_cab_l', cabR: 'door_cab_r', wKitchen: 'win_kitchen', wLoungeL: 'win_lounge_l', wLoungeR: 'win_lounge_r', fanLid: 'fan_lid' };
export const LIVE = () => ha.status === 'live';
export const V = { soc: 87, volt: 13.1, cur: 6.2, solar: 312, usage: null, charge: null, fresh: 68, grey: 34, gas: 52, fuel: 64, range: 520, odo: 48213, startV: 12.6, tint: 21.4, text: 17, tfridge: 4.8, tcab: 23, pitch: 1.4, roll: -0.8, wcN: 23, wcLiner: Date.now() - 9 * 864e5, wcBatt: Date.now() - 4 * 864e5 };

/* ---------- subscriptions, toast ---------- */
const subs = new Set(), dsubs = new Set(), tsubs = new Set();
export const onChange = f => { subs.add(f); return () => subs.delete(f); };
export const onData = f => { dsubs.add(f); return () => dsubs.delete(f); };
export const onStatus = f => ha.onStatus(f);
export const emit = () => subs.forEach(f => f());
export const emitData = () => dsubs.forEach(f => f());
export const reg = { toaster: null };      // the view the user touched last shows the message
export const toast = msg => { if (reg.toaster) reg.toaster(msg); };

const sw = (key, on) => ha.call(key, 'switch', on ? 'turn_on' : 'turn_off');
const lightCall = id => { if (!LIVE()) return; const l = S.lights[id]; l.on ? ha.call(LKEY[id], 'light', 'turn_on', { brightness: Math.max(1, Math.round(l.level * 2.55)) }) : ha.call(LKEY[id], 'light', 'turn_off'); };
let busy = 0; const lt = {}, throttle = (k, fn) => { busy = Date.now(); clearTimeout(lt[k]); lt[k] = setTimeout(fn, 160); };
const WHEELBASE = 375, TRACK = 175;   // cm (Ford Transit L3 / rear track approx.)
const tiltCm = () => ({ rear: Math.tan(V.pitch * Math.PI / 180) * WHEELBASE, left: Math.tan(V.roll * Math.PI / 180) * TRACK });
export const tiltLevel = () => { const m = Math.max(Math.abs(V.pitch), Math.abs(V.roll)); return m <= 0.5 ? 'ok' : m <= 1.5 ? 'warn' : 'bad'; };
const tiltAdvice = () => { const c = tiltCm(), p = [];
  if (Math.abs(V.pitch) > 0.5) p.push((c.rear > 0 ? 'Hinterräder um ' : 'Vorderräder um ') + Math.round(Math.abs(c.rear)) + ' cm anheben');
  if (Math.abs(V.roll) > 0.5) p.push((c.left > 0 ? 'linke Räder um ' : 'rechte Räder um ') + Math.round(Math.abs(c.left)) + ' cm anheben');
  return p.length ? p.join(' · ').replace(/^./, ch => ch.toUpperCase()) : 'Waagerecht, nichts zu tun'; };
export const ago = t => { const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return (d <= 0 ? 'Heute' : d === 1 ? 'Gestern' : 'vor ' + d + ' Tagen') + ' · ' + new Date(t).toLocaleDateString('de', { day: 'numeric', month: 'short' }); };
export const allLocked = () => S.lockCab && S.lockBack;
export const fanOn = () => S.fanMode !== 'off';
export const openCount = kind => SENSORS.filter(x => (kind === 'door' ? x.kind === 'door' : x.kind !== 'door') && S.sens[x.id]).length;
const lightW = () => Math.round(LIGHTS.reduce((a, l) => a + (S.lights[l.id].on ? l.w * S.lights[l.id].level / 100 : 0), 0));
export const watts = () => ({ lights: lightW(), heat: S.heater ? (S.heatMode === 'vent' ? 14 : 38) : 0, fan: fanOn() ? Math.round(S.fanSpeed * 3.2) : 0, pump: S.pump ? 85 : 0 });
const totalW = () => { const w = watts(); return 64 + w.lights + w.heat + w.fan + w.pump; };
const usageNow = () => LIVE() && V.usage != null ? Math.round(V.usage) : totalW();
const chargeNow = () => LIVE() && V.charge != null ? Math.round(V.charge) : 312 + (S.shore ? 41 : 0);
export const solarNow = () => Math.round(V.solar);
export const fmt = {
  heatSet: () => S.heatSet + ' °C', heatLabel: () => S.heater ? (S.heatMode === 'vent' ? 'lüftet' : '→ ' + S.heatSet + ' °C') : 'aus',
  webState: () => S.heater ? (S.heatMode === 'vent' ? 'Zustand: Lüften · Gebläsestufe 3' : 'Zustand: Heizen · Leistungsstufe 2/4 · Abgas 96 °C · 12,8 V') : 'Zustand: aus · letzter Lauf 06:40–07:35 (0,4 L)',
  fanLabel: () => fanOn() ? ({ in: 'zu', out: 'ab', auto: 'auto' }[S.fanMode] + ' · ' + S.fanSpeed * 10 + ' %') : 'aus', fanSpeed: () => S.fanSpeed * 10 + ' %',
  usageW: () => usageNow() + ' W', netW: () => { const n = chargeNow() - usageNow(); return (n >= 0 ? '+' : '') + n + ' W'; },
  chargeW: () => '+' + chargeNow() + ' W', usageNeg: () => '−' + usageNow() + ' W', solarW: () => solarNow() + ' W',
  battPct: () => Math.round(V.soc) + '%', battV: () => V.volt.toFixed(1) + ' V', fuelPct: () => Math.round(V.fuel) + '%', fuelRange: () => Math.round(V.range) + ' km',
  odoTxt: () => Math.round(V.odo).toLocaleString('de') + ' km', startV: () => V.startV.toFixed(1) + ' V',
  tiltTxt: () => Math.abs(V.pitch).toFixed(1) + '° / ' + Math.abs(V.roll).toFixed(1) + '°', tiltShort: () => tiltLevel() === 'ok' ? 'Level' : tiltAdvice(),
  tiltPitch: () => (V.pitch >= 0 ? 'Front hoch ' : 'Front tief ') + Math.abs(V.pitch).toFixed(1) + '°', tiltRoll: () => (V.roll >= 0 ? 'Rechts hoch ' : 'Links hoch ') + Math.abs(V.roll).toFixed(1) + '°',
  tiltAdvice: () => tiltAdvice(), tiltState: () => ({ ok: 'waagerecht', warn: 'leicht schief', bad: 'schief' })[tiltLevel()],
  wcLiner: () => ago(V.wcLiner), wcSeal: () => Math.round(V.wcN) + (Math.round(V.wcN) === 1 ? ' Versiegelung' : ' Versiegelungen'), wcBatt: () => ago(V.wcBatt),
  fullIn: () => { const n = chargeNow() - usageNow(); if (n <= 5) return '—'; const h = (100 - V.soc) / 100 * 1200 / n; return Math.floor(h) + ' Std ' + String(Math.round(h % 1 * 60)).padStart(2, '0'); },
  shoreRow: () => S.shore ? '41 W (Erhaltung)' : 'nicht verbunden',
  secDoors: () => openCount('door') ? openCount('door') + ' offen' : 'alle zu', secWindows: () => openCount('win') ? openCount('win') + ' offen' : 'alle zu',
  tint: () => V.tint.toFixed(1) + ' °C', text: () => V.text.toFixed(1) + ' °C', tfridge: () => V.tfridge.toFixed(1) + ' °C',
};
export const sensorText = x => S.sens[x.id] ? (x.id === 'wLoungeR' ? 'Offen (8 cm)' : 'Offen') : 'Geschlossen';

/* ---------- actions ---------- */
export function lightToggle(id) { const l = S.lights[id]; l.on = !l.on; if (l.on && l.level < 1) l.level = 60; S.scene = ''; lightCall(id); emit(); }
export function lightLevel(id, level) { const l = S.lights[id]; l.level = level; l.on = true; S.scene = ''; throttle('l' + id, () => lightCall(id)); emit(); }
export function setScene(name) {
  const [color, m] = SCENES[name]; S.scene = name;
  LIGHTS.forEach(l => { const v = m[l.id]; S.lights[l.id] = { on: !!v, level: v || S.lights[l.id].level, color }; });
  LIGHTS.forEach(l => lightCall(l.id)); emit(); toast('Szene: ' + SCENE_NAMES[name]);
}
export function toggle(k) {
  if (k === 'fan') { S.fanMode = fanOn() ? 'off' : 'out'; if (LIVE()) fanOn() ? ha.call('superfan', 'fan', 'turn_on', { preset_mode: 'exhaust' }) : ha.call('superfan', 'fan', 'turn_off'); toast('Dachlüfter ' + (fanOn() ? 'an (Abluft)' : 'aus')); }
  else if (k === 'locked' || k === 'lockCab' || k === 'lockBack') {
    const was = allLocked(), key = { lockCab: 'lock_cab', lockBack: 'lock_back' };
    if (k === 'locked') { S.lockCab = S.lockBack = !was; } else S[k] = !S[k];
    Object.keys(key).forEach(n => { if (k === 'locked' || k === n) ha.call(key[n], 'lock', S[n] ? 'lock' : 'unlock'); });
    const o = SENSORS.filter(x => S.sens[x.id]);
    toast(k === 'locked' ? (S.lockCab ? (o.length ? 'Verriegelt, aber ' + o.length + ' offen: ' + o.map(x => x.name).join(', ') : 'Alles verriegelt, alles geschlossen') : 'Alles entriegelt') : (k === 'lockCab' ? 'Fahrerhaustüren ' : 'Hecktür ') + (S[k] ? 'verriegelt' : 'entriegelt'));
  }
  else if (k === 'shore') { S.shore = !S.shore; sw('shore_power', S.shore); toast(S.shore ? 'Landstrom verbunden' : 'Landstrom getrennt'); }
  else { S[k] = !S[k]; sw({ heater: 'heater', pump: 'water_pump' }[k], S[k]); toast({ heater: 'Webasto-Heizung', pump: 'Wasserpumpe' }[k] + (S[k] ? ' an' : ' aus') + (LIVE() ? '' : ' (simuliert)')); }
  emit();
}
export function sensorDemo(id) {
  if (LIVE()) { toast('Sensoren sind nur lesbar (echte Hardware)'); return; }
  S.sens[id] = !S.sens[id]; const x = SENSORS.find(s => s.id === id); toast(x.name + (S.sens[id] ? ' geöffnet' : ' geschlossen') + ' (simuliert)'); emit();
}
const wcAct = {
  seal: () => { V.wcN = Math.round(V.wcN) + 1; ha.call('toilet_add_sealing', 'button', 'press'); toast('Versiegelung hinzugefügt (' + V.wcN + ')'); },
  liner: () => { V.wcN = 0; V.wcLiner = Date.now(); ha.call('toilet_liner_new', 'button', 'press'); toast('Neuer Beutel eingetragen, Zähler zurückgesetzt'); },
  batt: () => { V.wcBatt = Date.now(); ha.call('toilet_battery_done', 'button', 'press'); toast('Akkuladung eingetragen'); },
};
export const toiletAction = k => { wcAct[k](); emit(); };
export function fanPct(pct) {
  S.fanSpeed = Math.round(pct / 10); const wasOff = S.fanMode === 'off'; if (wasOff) S.fanMode = 'out';
  throttle('fan', () => { if (!LIVE()) return; if (wasOff) ha.call('superfan', 'fan', 'turn_on', { preset_mode: 'exhaust' }); ha.call('superfan', 'fan', 'set_percentage', { percentage: S.fanSpeed * 10 }); }); emit();
}
export function fanStep(n) { S.fanSpeed = n; throttle('fan', () => LIVE() && ha.call('superfan', 'fan', 'set_percentage', { percentage: S.fanSpeed * 10 })); emit(); }
export function fanMode(m) { S.fanMode = m; if (LIVE()) S.fanMode === 'off' ? ha.call('superfan', 'fan', 'turn_off') : ha.call('superfan', 'fan', 'turn_on', { preset_mode: { in: 'intake', out: 'exhaust', auto: 'auto' }[S.fanMode] }); emit(); }
export function heatMode(m) { S.heatMode = m; ha.call('heater_mode', 'select', 'select_option', { option: S.heatMode }); emit(); }
export function heatStep(d) { S.heatSet = Math.max(5, Math.min(30, S.heatSet + d)); throttle('heat', () => ha.call('heater_target', 'number', 'set_value', { value: S.heatSet })); emit(); }
export function bed(v) { if (v === 'down' && S.table !== 'down') { toast('Das Bett kann erst runter, wenn der Tisch unten ist'); return; } S.bed = v; sw('bed_lowered', S.bed === 'down'); toast('Bett ' + (S.bed === 'down' ? 'senkt sich…' : 'hebt sich…') + (LIVE() ? '' : ' (simuliert)')); emit(); }
export function table(v) { if (v === 'up' && S.bed === 'down') { toast('Der Tisch kann erst hoch, wenn das Bett oben ist'); return; } S.table = v; sw('table_lowered', S.table === 'down'); toast('Tisch ' + (S.table === 'down' ? 'senkt sich…' : 'hebt sich…') + (LIVE() ? '' : ' (simuliert)')); emit(); }
let armed = null, armT;
export function valve(k, danger, label) {
  if (danger && !S[k] && armed !== k) { armed = k; clearTimeout(armT); armT = setTimeout(() => armed = null, 3000); toast('Innerhalb von 3 s nochmal tippen, um das Ventil zu öffnen'); return; }
  armed = null; S[k] = !S[k]; sw(k, S[k]); toast(label + ' ' + (S[k] ? 'geöffnet' : 'geschlossen') + (LIVE() ? '' : ' (simuliert)')); emit();
}

/* ---------- chart data (demo or Home Assistant history) ---------- */
const cache = {}, liveCache = {};
export const getSeries = r => (LIVE() && liveCache[r]) || cache[r] || (cache[r] = gen(r));
async function loadLive(r) {
  if (!LIVE()) return;
  const days = r === '7d' ? 7 : 1, step = r === '7d' ? 1800e3 : 300e3, d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const start = d0.getTime() - (days - 1) * 864e5, end = d0.getTime() + 864e5;
  try {
    const h = await ha.history(['solar_power', 'usage_power', 'battery_soc', 'exterior_temperature', 'interior_temperature', 'fridge_temperature', 'fresh_water', 'grey_water', 'gas_level'], start, end, step);
    const n = h.solar_power.length, xs = [...Array(n)].map((_, i) => i * step / 36e5), none = xs.map(() => null);
    liveCache[r] = { days, xs, solar: h.solar_power, fcst: none, alt: none, cons: h.usage_power, soc: h.battery_soc, ext: h.exterior_temperature, int: h.interior_temperature, fridge: h.fridge_temperature, set: xs.map(() => S.heatSet), fresh: h.fresh_water, grey: h.grey_water, gas: h.gas_level };
  } catch (e) { console.warn('history failed', e); }
}
let liveTimer = null;
export const refreshLive = async () => { await Promise.all(['24h', '7d'].map(loadLive)); emitData(); };

/* ---------- Home Assistant sync ---------- */
export function syncFromHA() {
  if (!LIVE()) return;
  if (Date.now() - busy < 700) { setTimeout(syncFromHA, 750); return; }   // don't fight a slider being dragged
  LIGHTS.forEach(l => { const e = ha.ent(LKEY[l.id]); if (!e || e.state === 'unavailable') return; const b = e.attributes && e.attributes.brightness; S.lights[l.id] = { ...S.lights[l.id], on: e.state === 'on', level: b ? Math.max(1, Math.round(b / 2.55)) : S.lights[l.id].level }; });
  SENSORS.forEach(x => { const v = ha.val(SKEY[x.id]); if (v !== undefined) S.sens[x.id] = v === 'on'; });
  let v = ha.val('lock_cab'); if (v) S.lockCab = v === 'locked'; v = ha.val('lock_back'); if (v) S.lockBack = v === 'locked';
  [['shore', 'shore_power'], ['pump', 'water_pump'], ['heater', 'heater'], ['valve_in', 'valve_in'], ['valve_fresh', 'valve_fresh'], ['valve_grey', 'valve_grey'], ['valve_low', 'valve_low']].forEach(([k, key]) => { const x = ha.val(key); if (x) S[k] = x === 'on'; });
  v = ha.val('bed_lowered'); if (v) S.bed = v === 'on' ? 'down' : 'up'; v = ha.val('table_lowered'); if (v) S.table = v === 'on' ? 'down' : 'up';
  const fan = ha.ent('superfan');
  if (fan && fan.state !== 'unavailable') { if (fan.state === 'on') { S.fanMode = { intake: 'in', exhaust: 'out', auto: 'auto' }[fan.attributes.preset_mode] || 'out'; if (fan.attributes.percentage != null) S.fanSpeed = Math.max(1, Math.min(10, Math.round(fan.attributes.percentage / 10))); } else S.fanMode = 'off'; }
  const t = ha.num('heater_target'); if (t != null) S.heatSet = t; v = ha.val('heater_mode'); if (v) S.heatMode = v;
  Object.entries({ soc: 'battery_soc', volt: 'battery_voltage', cur: 'battery_current', solar: 'solar_power', usage: 'usage_power', charge: 'charge_power', fresh: 'fresh_water', grey: 'grey_water', gas: 'gas_level', fuel: 'fuel_level', range: 'fuel_range', odo: 'odometer', startV: 'starter_voltage', tint: 'interior_temperature', text: 'exterior_temperature', tfridge: 'fridge_temperature', pitch: 'tilt_pitch', roll: 'tilt_roll', wcN: 'toilet_sealings' })
    .forEach(([k, key]) => { const n = ha.num(key); if (n != null) V[k] = n; });
  [['wcLiner', 'toilet_liner_changed'], ['wcBatt', 'toilet_battery_charged']].forEach(([k, key]) => { const t = Date.parse(ha.val(key)); if (Number.isFinite(t)) V[k] = t; });
  V.tcab = V.tint + 1.5;
  if (!LIGHTS.some(l => S.lights[l.id].on)) S.scene = 'off'; else if (S.scene === 'off') S.scene = '';
  emit();
}

let started = false;
/** wire the store to the Home Assistant bridge (once, however many views exist) */
export function start() {
  if (started) return; started = true;
  ha.onChange(syncFromHA);
  ha.onStatus(st => { if (st === 'live') { syncFromHA(); refreshLive(); } else { emit(); emitData(); } });
  liveTimer = setInterval(() => LIVE() && refreshLive(), 60000);
}
