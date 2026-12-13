import { api } from './plan.js';
import { LIGHTS, SENSORS } from './shared.js';
import { initMap } from './map.js';
import { ha } from './ha.js';
import { root } from './dom.js';

const $ = (s, r = root) => r.querySelector(s), $$ = (s, r = root) => [...r.querySelectorAll(s)];

/* ---------- tabs ---------- */
function showTab(id) {
  if (!$('#tab-' + id)) id = 'overview';
  $$('.tab').forEach(t => t.classList.toggle('on', t.id === 'tab-' + id));
  $$('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
  if (!globalThis.__camperRoot) try { history.replaceState(null, '', '#' + id); } catch (e) { /* file preview */ }
  if (id === 'trips') initMap();
  window.dispatchEvent(new Event('resize'));
}
$$('[data-tab]').forEach(b => b.onclick = () => showTab(b.dataset.tab));
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); showTab(a.getAttribute('href').slice(1)); }));

const clock = () => { const d = new Date(), h = d.getHours(); $('#clock').textContent = d.toLocaleTimeString('de', { hour: '2-digit', minute: '2-digit' });
  $('#greet').textContent = h < 5 ? 'Gute Nacht' : h < 12 ? 'Guten Morgen' : h < 18 ? 'Guten Tag' : 'Guten Abend';
  $('#datesub').textContent = d.toLocaleDateString('de', { weekday: 'long', day: 'numeric', month: 'long' }) + ' · Camping Lac Bleu'; };
clock(); setInterval(clock, 30000);
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); }

/* ---------- device state ---------- */
const S = {
  heater: false, heatSet: 21, heatMode: 'heat', fanMode: 'off', fanSpeed: 4, pump: false, lockCab: true, lockBack: true, shore: true, bed: 'up', table: 'up',
  valve_in: true, valve_fresh: false, valve_grey: false, valve_low: false, scene: 'off',
  lights: Object.fromEntries(LIGHTS.map(l => [l.id, { on: false, level: 60, color: '#ffc98a' }])),
  sens: Object.fromEntries(SENSORS.map(x => [x.id, x.id === 'wLoungeR'])),
};
const SCENES = {
  welcome: ['#ffd9a0', { kitchen: 80, loungeMain: 85, outside: 70 }], cosy: ['#ff9a4a', { loungeMain: 20, loungeRead: 30 }],
  reading: ['#fff1d8', { loungeRead: 90, loungeMain: 40 }], movie: ['#7b8cff', { loungeMain: 8 }],
  goodnight: ['#ff5a3a', { bedA: 12, bedB: 12 }], off: ['#445566', {}],
};
const LKEY = { kitchen: 'light_kitchen', loungeMain: 'light_lounge_main', loungeRead: 'light_lounge_read', wardrobe: 'light_wardrobe', garage: 'light_garage', wc: 'light_wc', bedA: 'light_bed_a', bedB: 'light_bed_b', outside: 'light_outside' };
const SKEY = { door: 'door_main', cabL: 'door_cab_l', cabR: 'door_cab_r', wKitchen: 'win_kitchen', wLoungeL: 'win_lounge_l', wLoungeR: 'win_lounge_r', fanLid: 'fan_lid' };
const LIVE = () => ha.status === 'live';
const V = { soc: 87, volt: 13.1, cur: 6.2, solar: 312, usage: null, charge: null, fresh: 68, grey: 34, gas: 52, fuel: 64, range: 520, odo: 48213, startV: 12.6, tint: 21.4, text: 17, tfridge: 4.8, tcab: 23, pitch: 1.4, roll: -0.8, wcN: 23, wcLiner: Date.now() - 9 * 864e5, wcBatt: Date.now() - 4 * 864e5 };
const sw = (key, on) => ha.call(key, 'switch', on ? 'turn_on' : 'turn_off');
const lightCall = id => { if (!LIVE()) return; const l = S.lights[id]; l.on ? ha.call(LKEY[id], 'light', 'turn_on', { brightness: Math.max(1, Math.round(l.level * 2.55)) }) : ha.call(LKEY[id], 'light', 'turn_off'); };
let busy = 0; const lt = {}, throttle = (k, fn) => { busy = Date.now(); clearTimeout(lt[k]); lt[k] = setTimeout(fn, 160); };
const WHEELBASE = 375, TRACK = 175;   // cm (Ford Transit L3 / rear track approx.)
const tiltCm = () => ({ rear: Math.tan(V.pitch * Math.PI / 180) * WHEELBASE, left: Math.tan(V.roll * Math.PI / 180) * TRACK });   // + = raise rear / raise left wheels
const tiltLevel = () => { const m = Math.max(Math.abs(V.pitch), Math.abs(V.roll)); return m <= 0.5 ? 'ok' : m <= 1.5 ? 'warn' : 'bad'; };
const tiltAdvice = () => { const c = tiltCm(), p = [];
  if (Math.abs(V.pitch) > 0.5) p.push((c.rear > 0 ? 'Hinterräder um ' : 'Vorderräder um ') + Math.round(Math.abs(c.rear)) + ' cm anheben');
  if (Math.abs(V.roll) > 0.5) p.push((c.left > 0 ? 'linke Räder um ' : 'rechte Räder um ') + Math.round(Math.abs(c.left)) + ' cm anheben');
  return p.length ? p.join(' · ').replace(/^./, ch => ch.toUpperCase()) : 'Waagerecht, nichts zu tun'; };
const ago = t => { const d = Math.floor((new Date().setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / 864e5); return (d <= 0 ? 'Heute' : d === 1 ? 'Gestern' : 'vor ' + d + ' Tagen') + ' · ' + new Date(t).toLocaleDateString('de', { day: 'numeric', month: 'short' }); };
const allLocked = () => S.lockCab && S.lockBack;
const fanOn = () => S.fanMode !== 'off';
const openCount = kind => SENSORS.filter(x => (kind === 'door' ? x.kind === 'door' : x.kind !== 'door') && S.sens[x.id]).length;
const lightW = () => Math.round(LIGHTS.reduce((a, l) => a + (S.lights[l.id].on ? l.w * S.lights[l.id].level / 100 : 0), 0));
const watts = () => ({ lights: lightW(), heat: S.heater ? (S.heatMode === 'vent' ? 14 : 38) : 0, fan: fanOn() ? Math.round(S.fanSpeed * 3.2) : 0, pump: S.pump ? 85 : 0 });
const totalW = () => { const w = watts(); return 64 + w.lights + w.heat + w.fan + w.pump; };
const usageNow = () => LIVE() && V.usage != null ? Math.round(V.usage) : totalW();
const chargeNow = () => LIVE() && V.charge != null ? Math.round(V.charge) : 312 + (S.shore ? 41 : 0);
const solarNow = () => Math.round(V.solar);
const fmt = {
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
};

function sensorText(x) { return S.sens[x.id] ? (x.id === 'wLoungeR' ? 'Offen (8 cm)' : 'Offen') : 'Geschlossen'; }
function renderLists() {
  $('#lightlist').innerHTML = LIGHTS.map(l => `<div class="lrow"><span>${l.name}</span><button class="btn tgl" data-lt="${l.id}" style="padding:4px 8px"><span class="sw"></span></button>
    <input type="range" min="1" max="100" value="${S.lights[l.id].level}" data-ll="${l.id}"><span class="small muted" data-lv="${l.id}"></span></div>`).join('');
  $$('[data-lt]').forEach(b => b.onclick = () => lightToggle(b.dataset.lt));
  $$('[data-ll]').forEach(r => r.oninput = () => { const l = S.lights[r.dataset.ll]; l.level = +r.value; l.on = true; S.scene = ''; throttle('l' + r.dataset.ll, () => lightCall(r.dataset.ll)); apply(); });
  $('#seclist').innerHTML = SENSORS.map(x => `<div class="srow" data-sn="${x.id}"><span>${x.kind === 'door' ? '🚪' : x.kind === 'window' ? '🪟' : '🌀'} ${x.name}</span><span class="st"></span></div>`).join('');
  $$('[data-sn]').forEach(r => r.onclick = () => { if (LIVE()) { toast('Sensoren sind nur lesbar (echte Hardware)'); return; } S.sens[r.dataset.sn] = !S.sens[r.dataset.sn]; toast(r.firstElementChild.textContent.replace(/^\S+\s/, '') + (S.sens[r.dataset.sn] ? ' geöffnet' : ' geschlossen') + ' (simuliert)'); apply(); });
}
function lightToggle(id) { const l = S.lights[id]; l.on = !l.on; if (l.on && l.level < 1) l.level = 60; S.scene = ''; lightCall(id); apply(); }

function apply() {
  const w = watts();
  $$('[data-tgl]').forEach(b => { const k = b.dataset.tgl; if (k in S || k === 'fan' || k === 'locked') b.classList.toggle('on', k === 'fan' ? fanOn() : k === 'locked' ? allLocked() : !!S[k]); });
  $$('[data-bind]').forEach(e => { const f = fmt[e.dataset.bind]; if (f) e.textContent = f().replace(/(\d)\.(\d)/g, '$1,$2'); });
  $$('[data-valvest]').forEach(e => { const open = S[e.dataset.valvest]; e.textContent = open ? 'offen' : 'zu'; e.classList.toggle('open', open); });
  $$('[data-scene]').forEach(b => b.classList.toggle('on', b.dataset.scene === S.scene));
  $$('[data-seg=fanMode] button').forEach(b => b.classList.toggle('on', b.dataset.v === S.fanMode));
  $$('[data-seg=heatMode] button').forEach(b => b.classList.toggle('on', b.dataset.v === S.heatMode));
  $$('[data-seg=bed] button').forEach(b => b.classList.toggle('on', b.dataset.v === S.bed));
  $$('[data-seg=table] button').forEach(b => b.classList.toggle('on', b.dataset.v === S.table));
  $('#fanSpeed').value = S.fanSpeed; $('#fanPct').value = S.fanSpeed * 10; $('#fanPctTxt').textContent = fanOn() ? S.fanSpeed * 10 + ' %' : 'Aus';
  LIGHTS.forEach(l => { const s = S.lights[l.id]; const t = $(`[data-lt="${l.id}"]`); if (t) { t.classList.toggle('on', s.on); } const v = $(`[data-lv="${l.id}"]`); if (v) v.textContent = s.on ? s.level + '%' : 'aus'; const r = $(`[data-ll="${l.id}"]`); if (r) r.value = s.level; });
  SENSORS.forEach(x => { const row = $(`[data-sn="${x.id}"] .st`); if (row) { row.textContent = sensorText(x); row.className = 'st ' + (S.sens[x.id] ? 'warn' : 'ok'); } });
  [['lights', 36], ['heat', 38], ['fan', 32], ['pump', 85]].forEach(([k, max]) => { $('#pw-' + k).style.width = Math.min(100, w[k] / max * 100) + '%'; $('#pw-' + k + '-w').textContent = w[k] + ' W'; });
  // header pills
  const open = openCount('door') + openCount('win'), lp = $('#pill-lock');
  const lockedOpen = SENSORS.filter(x => S.sens[x.id] && (x.id === 'door' ? S.lockBack : x.kind === 'door' ? S.lockCab : (S.lockBack || S.lockCab)));
  lp.innerHTML = '<small>Sicherheit</small><b>' + (allLocked() ? (lockedOpen.length ? `Verriegelt · ${lockedOpen.length} offen` : 'Gesichert') : (S.lockBack || S.lockCab) ? `${S.lockBack ? 'Fahrerhaus' : 'Hecktür'} entriegelt` : 'Entriegelt') + '</b>'; lp.className = 'pill ' + (allLocked() ? (lockedOpen.length ? 'warn' : 'ok') : (S.lockBack || S.lockCab) ? 'warn' : 'bad');
  const sp = $('#pill-shore'); sp.innerHTML = '<small>Strom</small><b>' + (S.shore ? 'Landstrom 230 V' : 'Batterie') + '</b>'; sp.className = 'pill ' + (S.shore ? 'ok' : 'warn');
  const warn = $('#secwarn'); const names = SENSORS.filter(x => S.sens[x.id]).map(x => x.name);
  if (lockedOpen.length) { warn.style.display = ''; warn.textContent = 'Verriegelt, aber noch offen: ' + lockedOpen.map(x => x.name).join(', '); } else warn.style.display = 'none';
  // plan
  api.setLights(S.lights);
  api.setFan(fanOn() ? S.fanSpeed : 0); api.setHeater(S.heater, fmt.webState()); api.setPump(S.pump); api.setLocked({ cab: S.lockCab, back: S.lockBack }); api.setShore(S.shore);
  api.setSensors(Object.fromEntries(SENSORS.map(x => [x.id, { open: S.sens[x.id], text: sensorText(x) }])));
  api.setBed(S.bed === 'down'); api.setTable(S.table === 'down', S.bed === 'down');
  liveBits();
}
function liveBits() {
  const pct = v => Math.max(0, Math.min(100, v)), set = (key, big, width, small) => { const e = $(`[data-live="${key}"]`); if (!e) return; $('b', e).textContent = big; $('.bar i', e).style.width = pct(width) + '%'; if (small != null) $('small', e).textContent = small; };
  set('fresh', Math.round(V.fresh) + '%', V.fresh, '≈ ' + Math.round(V.fresh * 1.4) + ' L von 140 L'); set('grey', Math.round(V.grey) + '%', V.grey, '≈ ' + Math.round(V.grey * 1.4) + ' L von 140 L');
  set('gas', Math.round(V.gas) + '%', V.gas, '≈ ' + (V.gas * 0.11).toFixed(1) + ' kg'); set('batt', Math.round(V.soc) + '%', V.soc, V.volt.toFixed(1) + ' V · ' + (V.cur >= 0 ? '+' : '') + V.cur.toFixed(1) + ' A');
  set('solar', solarNow() + ' W', solarNow() / 4, null);
  const tank = (k, p, lbl, l2) => { const e = $(`[data-tank="${k}"]`); if (!e) return; $('.tankbox i', e).style.height = pct(p) + '%'; $('b', e).textContent = Math.round(p) + '%'; $('.small', e).innerHTML = (lbl + '<br>' + l2).replace(/(\d)\.(\d)/g, '$1,$2'); };
  tank('fresh', V.fresh, 'Frisch', Math.round(V.fresh * 1.4) + ' L / 140 L'); tank('grey', V.grey, 'Grau', Math.round(V.grey * 1.4) + ' L / 140 L'); tank('gas', V.gas, 'Gas', (V.gas * 0.11).toFixed(1) + ' kg / 11 kg');
  api.setLevels({ fresh: { pct: V.fresh, label: 'Frisch', tip: `<b>Frischwasser</b><br>${Math.round(V.fresh * 1.4)} L von 140 L (${Math.round(V.fresh)}%)` }, grey: { pct: V.grey, label: 'Grau', tip: `<b>Grauwasser</b><br>${Math.round(V.grey * 1.4)} L von 140 L (${Math.round(V.grey)}%)` },
    gas: { pct: V.gas, label: 'Gas', tip: `<b>Gasflasche</b><br>11 kg · ${Math.round(V.gas)}% · ca. ${(V.gas * 0.11).toFixed(1)} kg` }, batt: { pct: V.soc, label: 'Akku', tip: `<b>Aufbaubatterie</b><br>${Math.round(V.soc)}% · ${V.volt.toFixed(1)} V · ${(V.cur >= 0 ? '+' : '') + V.cur.toFixed(1)} A` } });
  api.setInfo({ solar: `Solar ${solarNow()} W`, ext: `Außen ${Math.round(V.text)} °C`, fridge: 'Kühlschrank ' + V.tfridge.toFixed(1) + ' °C', cab: Math.round(V.tcab) + ' °C', lounge: 'Innen ' + V.tint.toFixed(1) + ' °C', heat: `Webasto → ${S.heatSet} °C` });
  // header connection pill
  const hp = $('#pill-ha'), st = ha.status;
  hp.innerHTML = '<small>Home Assistant</small><b>' + (st === 'live' ? 'Verbunden' : st === 'connecting' ? 'Verbinde…' : st === 'error' ? 'Fehler' : 'Demodaten') + '</b>';
  hp.className = 'pill ' + (st === 'live' ? 'ok' : st === 'error' ? 'bad' : st === 'connecting' ? 'warn' : '');
  $('#hastat').textContent = st === 'live' ? 'Home Assistant verbunden' : st === 'error' ? 'Home-Assistant-Fehler' : 'Demodaten';
  $('#pill-ext').innerHTML = '<small>Außen</small><b>' + Math.round(V.text) + ' °C</b>';
  // header chips
  const nl = LIGHTS.filter(l => S.lights[l.id].on).length, no = openCount('door') + openCount('win');
  $('#chip-lights').innerHTML = `<b>${nl}</b> ${nl === 1 ? 'Licht' : 'Lichter'} an`;
  $('#chip-open').innerHTML = no ? `<b>${no}</b> offen` : 'Alles zu';
  $('#chip-heat').innerHTML = S.heater ? `Heizung <b>${S.heatMode === 'vent' ? 'lüftet' : S.heatSet + ' °C'}</b>` : `Innen <b>${V.tint.toFixed(1)} °C</b>`;
  api.setVal('wc', `Beutel gewechselt: ${ago(V.wcLiner)}<br>${Math.round(V.wcN)} Versiegelungen seitdem<br>Akku geladen: ${ago(V.wcBatt)}`);
  // level bubbles
  const lv = tiltLevel(), R = 26, bx = Math.max(-1, Math.min(1, V.pitch / 3)) * R, by = Math.max(-1, Math.min(1, V.roll / 3)) * R;
  $$('.bubdot').forEach(d => { d.style.transform = `translate(${bx}px, ${by}px)`; d.setAttribute('class', 'bubdot ' + (lv === 'ok' ? '' : lv)); });
}
function toggle(k) {
  if (k === 'fan') { S.fanMode = fanOn() ? 'off' : 'out'; if (LIVE()) fanOn() ? ha.call('superfan', 'fan', 'turn_on', { preset_mode: 'exhaust' }) : ha.call('superfan', 'fan', 'turn_off'); toast('Dachlüfter ' + (fanOn() ? 'an (Abluft)' : 'aus')); }
  else if (k === 'locked' || k === 'lockCab' || k === 'lockBack') {
    const was = allLocked(), key = { lockCab: 'lock_cab', lockBack: 'lock_back' };
    if (k === 'locked') { S.lockCab = S.lockBack = !was; } else S[k] = !S[k];
    Object.keys(key).forEach(n => { if (k === 'locked' || k === n) ha.call(key[n], 'lock', S[n] ? 'lock' : 'unlock'); });
    const o = SENSORS.filter(x => S.sens[x.id]);
    toast(k === 'locked' ? (S.lockCab ? (o.length ? 'Verriegelt, aber ' + o.length + ' offen: ' + o.map(x => x.name).join(', ') : 'Alles verriegelt, alles geschlossen') : 'Alles entriegelt') : (k === 'lockCab' ? 'Fahrerhaustüren ' : 'Hecktür ') + (S[k] ? 'verriegelt' : 'entriegelt'));
  }
  else { S[k] = !S[k]; sw({ heater: 'heater', pump: 'water_pump' }[k], S[k]); toast({ heater: 'Webasto-Heizung', pump: 'Wasserpumpe' }[k] + (S[k] ? ' an' : ' aus') + (LIVE() ? '' : ' (simuliert)')); }
  apply();
}
const GOTO = { fresh: 'water', grey: 'water', gas: 'water', batt: 'power', solar: 'power' };
$$('[data-live]').forEach(e => { e.style.cursor = 'pointer'; e.onclick = () => showTab(GOTO[e.dataset.live]); });
$$('[data-tgl]').forEach(b => { if (!b.dataset.local) b.onclick = () => toggle(b.dataset.tgl); else b.onclick = () => b.classList.toggle('on'); });
$('#pill-lock').onclick = () => toggle('locked');
$('#pill-shore').onclick = () => { S.shore = !S.shore; sw('shore_power', S.shore); toast(S.shore ? 'Landstrom verbunden' : 'Landstrom getrennt'); apply(); };
api.on('goto', showTab); api.on('light', lightToggle); api.on('lock', id => toggle(id === 'cab' ? 'lockCab' : 'lockBack')); api.on('shore', () => { S.shore = !S.shore; sw('shore_power', S.shore); toast(S.shore ? 'Landstrom verbunden' : 'Landstrom getrennt'); apply(); });
function setScene(name) {
  const [color, m] = SCENES[name]; S.scene = name;
  LIGHTS.forEach(l => { const v = m[l.id]; S.lights[l.id] = { on: !!v, level: v || S.lights[l.id].level, color }; });
  LIGHTS.forEach(l => lightCall(l.id)); apply(); toast('Szene: ' + ({ welcome: 'Willkommen', cosy: 'Gemütlich', reading: 'Lesen', movie: 'Film', goodnight: 'Gute Nacht', off: 'Alles aus' }[name]));
}
$$('[data-scene]').forEach(b => b.onclick = () => setScene(b.dataset.scene));
$('#alloff').onclick = () => setScene('off');
const wcDlg = $('#wcdlg');
api.on('wc', () => wcDlg.classList.add('show'));
$('#wc-close').onclick = () => wcDlg.classList.remove('show');
wcDlg.onclick = e => { if (e.target === wcDlg) wcDlg.classList.remove('show'); };
const wcAct = {
  seal: () => { V.wcN = Math.round(V.wcN) + 1; ha.call('toilet_add_sealing', 'button', 'press'); toast('Versiegelung hinzugefügt (' + V.wcN + ')'); },
  liner: () => { V.wcN = 0; V.wcLiner = Date.now(); ha.call('toilet_liner_new', 'button', 'press'); toast('Neuer Beutel eingetragen, Zähler zurückgesetzt'); },
  batt: () => { V.wcBatt = Date.now(); ha.call('toilet_battery_done', 'button', 'press'); toast('Akkuladung eingetragen'); },
};
$$('[data-wc]').forEach(b => b.onclick = () => { wcAct[b.dataset.wc](); apply(); });
const fanDlg = $('#fandlg');
api.on('fan', () => fanDlg.classList.add('show'));
$('#fan-close').onclick = () => fanDlg.classList.remove('show');
fanDlg.onclick = e => { if (e.target === fanDlg) fanDlg.classList.remove('show'); };
$('#fanPct').oninput = e => {
  S.fanSpeed = Math.round(+e.target.value / 10); const wasOff = S.fanMode === 'off'; if (wasOff) S.fanMode = 'out';
  throttle('fan', () => { if (!LIVE()) return; if (wasOff) ha.call('superfan', 'fan', 'turn_on', { preset_mode: 'exhaust' }); ha.call('superfan', 'fan', 'set_percentage', { percentage: S.fanSpeed * 10 }); }); apply();
};
$('#fanSpeed').oninput = e => { S.fanSpeed = +e.target.value; throttle('fan', () => LIVE() && ha.call('superfan', 'fan', 'set_percentage', { percentage: S.fanSpeed * 10 })); apply(); };
$$('[data-seg=fanMode] button').forEach(b => b.onclick = () => { S.fanMode = b.dataset.v; if (LIVE()) S.fanMode === 'off' ? ha.call('superfan', 'fan', 'turn_off') : ha.call('superfan', 'fan', 'turn_on', { preset_mode: { in: 'intake', out: 'exhaust', auto: 'auto' }[S.fanMode] }); apply(); });
$$('[data-seg=heatMode] button').forEach(b => b.onclick = () => { S.heatMode = b.dataset.v; ha.call('heater_mode', 'select', 'select_option', { option: S.heatMode }); apply(); });
$$('[data-seg=bed] button').forEach(b => b.onclick = () => { if (b.dataset.v === 'down' && S.table !== 'down') { toast('Das Bett kann erst runter, wenn der Tisch unten ist'); return; } S.bed = b.dataset.v; sw('bed_lowered', S.bed === 'down'); toast('Bett ' + (S.bed === 'down' ? 'senkt sich…' : 'hebt sich…') + (LIVE() ? '' : ' (simuliert)')); apply(); });
$$('[data-seg=table] button').forEach(b => b.onclick = () => { if (b.dataset.v === 'up' && S.bed === 'down') { toast('Der Tisch kann erst hoch, wenn das Bett oben ist'); return; } S.table = b.dataset.v; sw('table_lowered', S.table === 'down'); toast('Tisch ' + (S.table === 'down' ? 'senkt sich…' : 'hebt sich…') + (LIVE() ? '' : ' (simuliert)')); apply(); });
$('#heat-minus').onclick = () => { S.heatSet = Math.max(5, S.heatSet - 1); throttle('heat', () => ha.call('heater_target', 'number', 'set_value', { value: S.heatSet })); apply(); };
$('#heat-plus').onclick = () => { S.heatSet = Math.min(30, S.heatSet + 1); throttle('heat', () => ha.call('heater_target', 'number', 'set_value', { value: S.heatSet })); apply(); };
let armed = null, armT;
$$('[data-valve]').forEach(b => b.onclick = () => {
  const k = b.dataset.valve;
  if (b.dataset.danger && !S[k] && armed !== k) { armed = k; clearTimeout(armT); armT = setTimeout(() => armed = null, 3000); toast('Innerhalb von 3 s nochmal tippen, um das Ventil zu öffnen'); return; }
  armed = null; S[k] = !S[k]; sw(k, S[k]); toast(b.closest('.valve').firstElementChild.textContent + ' ' + (S[k] ? 'geöffnet' : 'geschlossen') + (LIVE() ? '' : ' (simuliert)')); apply();
});
$$('[data-set]').forEach(r => { const out = $(`[data-set-out=${r.dataset.set}]`); const f = () => out.textContent = r.value + r.dataset.unit; r.oninput = f; f(); });

/* ---------- fake data (seeded) ---------- */
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function gen(range) {
  const days = range === '7d' ? 7 : 1, step = range === '7d' ? 0.5 : 1 / 12, n = Math.round(days * 24 / step);
  const r = rng(42), nowH = 14.33, last = Math.round(((days - 1) * 24 + nowH) / step);
  const cloudDay = [0.9, 0.55, 0.8, 0.4, 0.95, 0.7, 0.85], d = { xs: [], solar: [], fcst: [], alt: [], cons: [], soc: [], ext: [], int: [], fridge: [], set: [], fresh: [], grey: [] };
  let soc = range === '7d' ? 55 : 71, fresh = 82, grey = 12;
  for (let i = 0; i < n; i++) {
    const t = i * step, h = t % 24, day = Math.floor(t / 24), cl = cloudDay[day % 7] * (0.85 + 0.15 * Math.sin(t * 1.9));
    const sun = h > 6.5 && h < 19.5 ? Math.sin(Math.PI * (h - 6.5) / 13) : 0;
    const solar = Math.max(0, 330 * sun * cl * (0.92 + 0.08 * r()));
    const driving = (h > 8.5 && h < 10) && (day === days - 1 || day % 2 === 0);
    const alt = driving ? 430 * (0.9 + 0.1 * r()) : 0;
    let cons = 30 + ((t * 6) % 1 < 0.4 ? 48 : 0) + 8 * r();
    if (h > 19.5 && h < 23.2) cons += 45 + 20 * r(); if (h > 20 && h < 22.5) cons += 60; if (h < 7 || h > 21.5) cons += 30; if ((t * 37) % 1 < 0.03) cons += 85;
    soc = Math.min(100, Math.max(5, soc + ((solar + alt) * 0.94 - cons) * step / 1280 * 100));
    const ext = 12 + 7 * Math.sin((h - 9) / 24 * 2 * Math.PI) + [0, -2, 1.5, -3, 2, 0.5, 1][day % 7];
    const heat = (h < 7.5 || h > 20.5) ? 21 : 18;
    const inn = ext + 4 + (h > 20.5 || h < 7.5 ? 3.5 : 0) + 1.2 * Math.sin(h);
    const use = (h > 7 && h < 9 ? 7 : 0) + (h > 12 && h < 13.5 ? 5 : 0) + (h > 18 && h < 21 ? 7 : 0) + 0.3;
    fresh -= use * step * 0.7; if (fresh < 30) fresh += 68; grey = grey + use * step * 0.65 * (140 / 140); if (grey > 85) grey = 6;
    const live = i <= last;
    d.xs.push(t); d.solar.push(live ? solar : null); d.fcst.push(i >= last ? solar : null); d.alt.push(live ? alt : null); d.cons.push(live ? cons : null);
    d.soc.push(live ? soc : null); d.ext.push(live ? ext : null); d.int.push(live ? inn : null); d.fridge.push(live ? 4.6 + 0.5 * Math.sin(t * 9) : null);
    d.set.push(heat); d.fresh.push(live ? Math.max(0, fresh) : null); d.grey.push(live ? grey : null);
  }
  d.days = days; return d;
}

/* ---------- chart ---------- */
function chart(el, { series, days, unit = '', unit2 = '%', yMax, y2Max = 100, yMin = 0, height = 240 }) {
  const W = 800, H = height, pl = 44, pr = series.some(s => s.axis === 'r') ? 40 : 12, pt = 10, pb = 24, iw = W - pl - pr, ih = H - pt - pb;
  const xs = series[0].xs, x0 = xs[0], x1 = xs[xs.length - 1];
  const X = x => pl + (x - x0) / (x1 - x0) * iw;
  const Y = (v, a) => pt + ih - (v - yMin) / ((a === 'r' ? y2Max : yMax) - yMin) * ih;
  let g = '';
  for (let i = 0; i <= 4; i++) { const y = pt + ih * i / 4, v = yMax - (yMax - yMin) * i / 4;
    g += `<line x1="${pl}" x2="${W - pr}" y1="${y}" y2="${y}" stroke="#243445"/><text x="${pl - 6}" y="${y + 4}" fill="#8ea3b8" font-size="11" text-anchor="end">${Math.round(v)}${unit}</text>`;
    if (series.some(s => s.axis === 'r')) g += `<text x="${W - pr + 6}" y="${y + 4}" fill="#8ea3b8" font-size="11">${Math.round(y2Max - (y2Max - yMin) * i / 4)}${unit2}</text>`; }
  const dn = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  if (days === 1) for (let h = 0; h <= 24; h += 3) g += `<text x="${X(h)}" y="${H - 6}" fill="#8ea3b8" font-size="11" text-anchor="middle">${String(h % 24).padStart(2, '0')}:00</text>`;
  else for (let d = 0; d < days; d++) g += `<text x="${X(d * 24 + 12)}" y="${H - 6}" fill="#8ea3b8" font-size="11" text-anchor="middle">${dn[new Date(Date.now() - (days - 1 - d) * 864e5).getDay()]}</text><line x1="${X(d * 24)}" x2="${X(d * 24)}" y1="${pt}" y2="${pt + ih}" stroke="#1b2a38"/>`;
  series.forEach(s => {
    let p = '', started = false, first = null, lastx = null;
    s.data.forEach((v, i) => { if (v == null) { started = false; return; } const x = X(xs[i]), y = Y(v, s.axis); p += (started ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); if (!started) first = x; started = true; lastx = x; });
    if (s.fill && lastx != null) g += `<path d="${p} L${lastx} ${pt + ih} L${first} ${pt + ih}Z" fill="${s.color}" opacity=".16"/>`;
    g += `<path d="${p}" fill="none" stroke="${s.color}" stroke-width="${s.w || 2}" ${s.dash ? 'stroke-dasharray="5 4"' : ''} stroke-linejoin="round"/>`;
  });
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}">${g}<line class="cur" y1="${pt}" y2="${pt + ih}" stroke="#8ea3b8" stroke-dasharray="3 3" style="display:none"/><rect class="hit" x="${pl}" y="${pt}" width="${iw}" height="${ih}" fill="transparent"/></svg><div class="ctip"></div>`;
  const svg = $('svg', el), cur = $('.cur', el), tip = $('.ctip', el), hit = $('.hit', el);
  hit.onpointermove = e => {
    const r = svg.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W, t = x0 + (px - pl) / iw * (x1 - x0);
    let i = Math.max(0, Math.min(xs.length - 1, Math.round((t - x0) / (x1 - x0) * (xs.length - 1))));
    cur.setAttribute('x1', X(xs[i])); cur.setAttribute('x2', X(xs[i])); cur.style.display = '';
    const hh = xs[i] % 24, label = (days > 1 ? 'Tag ' + (Math.floor(xs[i] / 24) + 1) + ' · ' : '') + String(Math.floor(hh)).padStart(2, '0') + ':' + String(Math.round((hh % 1) * 60)).padStart(2, '0');
    tip.innerHTML = `<b>${label}</b>` + series.filter(s => s.data[i] != null).map(s => `<div><span style="color:${s.color}">${s.name}</span><b>${s.data[i].toFixed(s.dec ?? 0)}${s.u ?? unit}</b></div>`).join('');
    tip.style.opacity = 1; const rr = el.getBoundingClientRect(); tip.style.left = Math.min(e.clientX - rr.left + 14, rr.width - 190) + 'px'; tip.style.top = '10px';
  };
  hit.onpointerdown = hit.onpointermove;
  hit.onpointerleave = () => { cur.style.display = 'none'; tip.style.opacity = 0; };
}
const legend = (el, series) => el.innerHTML = series.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('');

const ranges = { power: '24h', soc: '24h', water: '24h', climate: '24h' };
const cache = {};
const liveCache = {};
const get = r => (LIVE() && liveCache[r]) || cache[r] || (cache[r] = gen(r));
async function loadLive(r) {
  if (!LIVE()) return;
  const days = r === '7d' ? 7 : 1, step = r === '7d' ? 1800e3 : 300e3, d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const start = d0.getTime() - (days - 1) * 864e5, end = d0.getTime() + 864e5;
  try {
    const h = await ha.history(['solar_power', 'usage_power', 'battery_soc', 'exterior_temperature', 'interior_temperature', 'fridge_temperature', 'fresh_water', 'grey_water'], start, end, step);
    const n = h.solar_power.length, xs = [...Array(n)].map((_, i) => i * step / 36e5), none = xs.map(() => null);
    liveCache[r] = { days, xs, solar: h.solar_power, fcst: none, alt: none, cons: h.usage_power, soc: h.battery_soc, ext: h.exterior_temperature, int: h.interior_temperature, fridge: h.fridge_temperature, set: xs.map(() => S.heatSet), fresh: h.fresh_water, grey: h.grey_water };
  } catch (e) { console.warn('history failed', e); }
}
const refreshLive = async () => { await Promise.all(['24h', '7d'].map(loadLive)); render(); };
setInterval(() => LIVE() && refreshLive(), 60000);
function render() {
  const dp = get(ranges.power), neg = dp.cons.map(v => v == null ? null : v);
  const ps = [
    { name: 'Solar', color: '#ffd166', xs: dp.xs, data: dp.solar, fill: true, u: ' W' }, { name: 'Lichtmaschine', color: '#6ddf8a', xs: dp.xs, data: dp.alt, fill: true, u: ' W' },
    { name: 'Verbrauch', color: '#ef6a5b', xs: dp.xs, data: neg, w: 2, u: ' W' }, { name: 'Solar-Prognose', color: '#ffd166', xs: dp.xs, data: dp.fcst, dash: true, u: ' W' },
  ];
  legend($('#lg-power'), ps); chart($('#ch-power'), { series: ps, days: dp.days, unit: ' W', yMax: 500, height: 230 });
  const dsc = get(ranges.soc);
  chart($('#ch-soc'), { series: [{ name: 'Batterie', color: '#6ddf8a', xs: dsc.xs, data: dsc.soc, fill: true, u: ' %', dec: 0 }], days: dsc.days, unit: '%', yMax: 100, height: 130 });
  const dw = get(ranges.water), ws = [{ name: 'Frisch', color: '#4aa8ff', xs: dw.xs, data: dw.fresh, fill: true, u: ' %' }, { name: 'Grau', color: '#9aa5b1', xs: dw.xs, data: dw.grey, fill: true, u: ' %' }];
  legend($('#lg-water'), ws); chart($('#ch-water'), { series: ws, days: dw.days, unit: '%', yMax: 100, height: 135 });
  const dc = get(ranges.climate), cs = [
    { name: 'Innen', color: '#3fb6a8', xs: dc.xs, data: dc.int, dec: 1, u: ' °C', fill: true }, { name: 'Außen', color: '#8fb4e6', xs: dc.xs, data: dc.ext, dec: 1, u: ' °C' },
    { name: 'Kühlschrank', color: '#c9a0ff', xs: dc.xs, data: dc.fridge, dec: 1, u: ' °C' }, { name: 'Heizung Ziel', color: '#ff9f43', xs: dc.xs, data: dc.set, dash: true, dec: 0, u: ' °C' }];
  legend($('#lg-climate'), cs); chart($('#ch-climate'), { series: cs, days: dc.days, unit: '°', yMax: 30, yMin: 0, height: 145 });
  const d1 = get('24h'); chart($('#spark'), { series: [{ name: 'Solar', color: '#ffd166', xs: d1.xs, data: d1.solar, fill: true, u: ' W' }, { name: 'Verbrauch', color: '#ef6a5b', xs: d1.xs, data: d1.cons, u: ' W' }], days: 1, unit: '', yMax: 400, height: 110 });
}
$$('.rng').forEach(g => $$('button', g).forEach(b => b.onclick = () => { ranges[g.dataset.range] = b.dataset.r; $$('button', g).forEach(x => x.classList.toggle('on', x === b)); render(); }));
/* ---------- Home Assistant sync ---------- */
function syncFromHA() {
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
  apply();
}
ha.onChange(syncFromHA);
ha.onStatus(st => { if (st === 'live') { syncFromHA(); refreshLive(); toast('Mit Home Assistant verbunden'); } else { apply(); render(); } });

const dlg = $('#hadlg'), msg = t => $('#ha-msg').textContent = t;
function openDlg() { const c = ha.conf() || {}; $('#ha-url').value = c.url || (/^https?:/.test(location.protocol) ? location.origin : ''); $('#ha-token').value = c.token || ''; msg(''); dlg.style.display = 'flex'; }
$('#pill-ha').onclick = () => { if (!ha.hosted) openDlg(); };
$('#ha-demo').onclick = () => { ha.forget(); dlg.style.display = 'none'; toast('Demodaten'); };
$('#ha-go').onclick = async () => { msg('Verbinde…'); try { await ha.connect($('#ha-url').value, $('#ha-token').value.trim()); dlg.style.display = 'none'; } catch (e) { msg('✗ ' + e.message); } };
dlg.onclick = e => { if (e.target === dlg) dlg.style.display = 'none'; };
const saved = ha.conf(); if (saved) ha.connect(saved.url, saved.token).catch(() => { });

renderLists(); render(); apply(); showTab(globalThis.__camperRoot ? 'overview' : (location.hash.slice(1) || 'overview'));
