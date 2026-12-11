import { api } from './plan.js';
import { LIGHTS, SENSORS } from './shared.js';
import { initMap } from './map.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- tabs ---------- */
function showTab(id) {
  if (!$('#tab-' + id)) id = 'overview';
  $$('.tab').forEach(t => t.classList.toggle('on', t.id === 'tab-' + id));
  $$('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
  try { history.replaceState(null, '', '#' + id); } catch (e) { /* file preview */ }
  if (id === 'trips') initMap();
  window.dispatchEvent(new Event('resize'));
}
$$('[data-tab]').forEach(b => b.onclick = () => showTab(b.dataset.tab));
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); showTab(a.getAttribute('href').slice(1)); }));

const clock = () => $('#clock').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
clock(); setInterval(clock, 30000);
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2400); }

/* ---------- device state ---------- */
const S = {
  heater: false, heatSet: 21, heatMode: 'heat', fanMode: 'off', fanSpeed: 4, pump: false, locked: true, shore: true, bed: 'up', table: 'up',
  valve_in: true, valve_fresh: false, valve_grey: false, valve_low: false, scene: 'off',
  lights: Object.fromEntries(LIGHTS.map(l => [l.id, { on: false, level: 60, color: '#ffc98a' }])),
  sens: Object.fromEntries(SENSORS.map(x => [x.id, x.id === 'wLoungeR'])),
};
const SCENES = {
  welcome: ['#ffd9a0', { kitchen: 80, loungeMain: 85, outside: 70 }], cosy: ['#ff9a4a', { loungeMain: 20, loungeRead: 30 }],
  reading: ['#fff1d8', { loungeRead: 90, loungeMain: 40 }], movie: ['#7b8cff', { loungeMain: 8 }],
  goodnight: ['#ff5a3a', { bedA: 12, bedB: 12 }], off: ['#445566', {}],
};
const fanOn = () => S.fanMode !== 'off';
const openCount = kind => SENSORS.filter(x => (kind === 'door' ? x.kind === 'door' : x.kind !== 'door') && S.sens[x.id]).length;
const lightW = () => Math.round(LIGHTS.reduce((a, l) => a + (S.lights[l.id].on ? l.w * S.lights[l.id].level / 100 : 0), 0));
const watts = () => ({ lights: lightW(), heat: S.heater ? (S.heatMode === 'vent' ? 14 : 38) : 0, fan: fanOn() ? Math.round(S.fanSpeed * 3.2) : 0, pump: S.pump ? 85 : 0 });
const totalW = () => { const w = watts(); return 64 + w.lights + w.heat + w.fan + w.pump; };
const fmt = {
  heatSet: () => S.heatSet + ' °C', heatLabel: () => S.heater ? (S.heatMode === 'vent' ? 'ventilating' : '→ ' + S.heatSet + ' °C') : 'off',
  webState: () => S.heater ? (S.heatMode === 'vent' ? 'State: ventilation · blower level 3' : 'State: heating · power level 2/4 · exhaust 96 °C · 12.8 V') : 'State: off · last run 06:40–07:35 (0.4 L)',
  fanLabel: () => fanOn() ? ({ in: 'intake', out: 'exhaust', auto: 'auto' }[S.fanMode] + ' · ' + S.fanSpeed) : 'off', fanSpeed: () => S.fanSpeed + ' / 10',
  usageW: () => totalW() + ' W', netW: () => { const n = 312 - totalW(); return (n >= 0 ? '+' : '') + n + ' W'; },
  chargeW: () => '+' + (312 + (S.shore ? 41 : 0)) + ' W', usageNeg: () => '−' + totalW() + ' W',
  lockLabel: () => !S.locked ? 'unlocked' : (openCount('door') + openCount('win') ? openCount('door') + openCount('win') + ' open' : 'secured'),
  shoreRow: () => S.shore ? '41 W (float)' : 'not connected',
  secDoors: () => openCount('door') ? openCount('door') + ' open' : 'all closed', secWindows: () => openCount('win') ? openCount('win') + ' open' : 'all closed',
};

function sensorText(x) { return S.sens[x.id] ? (x.id === 'wLoungeR' ? 'Open (8 cm)' : 'Open') : 'Closed'; }
function renderLists() {
  $('#lightlist').innerHTML = LIGHTS.map(l => `<div class="lrow"><span>${l.name}</span><button class="btn tgl" data-lt="${l.id}" style="padding:4px 8px"><span class="sw"></span></button>
    <input type="range" min="1" max="100" value="${S.lights[l.id].level}" data-ll="${l.id}"><span class="small muted" data-lv="${l.id}"></span></div>`).join('');
  $$('[data-lt]').forEach(b => b.onclick = () => lightToggle(b.dataset.lt));
  $$('[data-ll]').forEach(r => r.oninput = () => { const l = S.lights[r.dataset.ll]; l.level = +r.value; l.on = true; S.scene = ''; apply(); });
  $('#seclist').innerHTML = SENSORS.map(x => `<div class="srow" data-sn="${x.id}"><span>${x.kind === 'door' ? '🚪' : x.kind === 'window' ? '🪟' : '🌀'} ${x.name}</span><span class="st"></span></div>`).join('');
  $$('[data-sn]').forEach(r => r.onclick = () => { S.sens[r.dataset.sn] = !S.sens[r.dataset.sn]; toast(r.firstElementChild.textContent.replace(/^\S+\s/, '') + (S.sens[r.dataset.sn] ? ' opened' : ' closed') + ' (simulated)'); apply(); });
}
function lightToggle(id) { const l = S.lights[id]; l.on = !l.on; if (l.on && l.level < 1) l.level = 60; S.scene = ''; apply(); }

function apply() {
  const w = watts();
  $$('[data-tgl]').forEach(b => { const k = b.dataset.tgl; if (k in S || k === 'fan') b.classList.toggle('on', k === 'fan' ? fanOn() : !!S[k]); });
  $$('[data-bind]').forEach(e => { const f = fmt[e.dataset.bind]; if (f) e.textContent = f(); });
  $$('[data-valvest]').forEach(e => { const open = S[e.dataset.valvest]; e.textContent = open ? 'open' : 'closed'; e.classList.toggle('open', open); });
  $$('[data-scene]').forEach(b => b.classList.toggle('on', b.dataset.scene === S.scene));
  $$('[data-seg=fanMode] button').forEach(b => b.classList.toggle('on', b.dataset.v === S.fanMode));
  $$('[data-seg=heatMode] button').forEach(b => b.classList.toggle('on', b.dataset.v === S.heatMode));
  $$('[data-seg=bed] button').forEach(b => b.classList.toggle('on', b.dataset.v === S.bed));
  $$('[data-seg=table] button').forEach(b => b.classList.toggle('on', b.dataset.v === S.table));
  $('#fanSpeed').value = S.fanSpeed;
  LIGHTS.forEach(l => { const s = S.lights[l.id]; const t = $(`[data-lt="${l.id}"]`); if (t) { t.classList.toggle('on', s.on); } const v = $(`[data-lv="${l.id}"]`); if (v) v.textContent = s.on ? s.level + '%' : 'off'; const r = $(`[data-ll="${l.id}"]`); if (r) r.value = s.level; });
  SENSORS.forEach(x => { const row = $(`[data-sn="${x.id}"] .st`); if (row) { row.textContent = sensorText(x); row.className = 'st ' + (S.sens[x.id] ? 'warn' : 'ok'); } });
  [['lights', 36], ['heat', 38], ['fan', 32], ['pump', 85]].forEach(([k, max]) => { $('#pw-' + k).style.width = Math.min(100, w[k] / max * 100) + '%'; $('#pw-' + k + '-w').textContent = w[k] + ' W'; });
  // header pills
  const open = openCount('door') + openCount('win'), lp = $('#pill-lock');
  lp.textContent = S.locked ? (open ? `🔒 Locked · ${open} open` : '🔒 Cabin locked') : '🔓 Cabin unlocked'; lp.className = 'pill ' + (S.locked ? (open ? 'warn' : 'ok') : 'bad');
  const sp = $('#pill-shore'); sp.textContent = S.shore ? '🔌 Shore power · 230 V' : '🔌 On battery'; sp.className = 'pill ' + (S.shore ? 'ok' : 'warn');
  const warn = $('#secwarn'); const names = SENSORS.filter(x => S.sens[x.id]).map(x => x.name);
  if (S.locked && names.length) { warn.style.display = ''; warn.textContent = 'Locked, but still open: ' + names.join(', '); } else warn.style.display = 'none';
  // plan
  api.setLights(S.lights);
  api.setFan(fanOn() ? S.fanSpeed : 0); api.setHeater(S.heater, fmt.webState()); api.setPump(S.pump); api.setLocked(S.locked); api.setShore(S.shore);
  api.setSensors(Object.fromEntries(SENSORS.map(x => [x.id, { open: S.sens[x.id], text: sensorText(x) }])));
  api.setBed(S.bed === 'down'); api.setTable(S.table === 'down', S.bed === 'down');
}
function toggle(k) {
  if (k === 'fan') { S.fanMode = fanOn() ? 'off' : 'out'; toast('Superfan ' + (fanOn() ? 'on (exhaust)' : 'off')); }
  else if (k === 'locked') { S.locked = !S.locked; const o = SENSORS.filter(x => S.sens[x.id]); toast(S.locked ? (o.length ? 'Locked, but ' + o.length + ' open: ' + o.map(x => x.name).join(', ') : 'Cabin locked: doors secured, all closed') : 'Cabin unlocked'); }
  else { S[k] = !S[k]; toast({ heater: 'Webasto heater', pump: 'Water pump' }[k] + (S[k] ? ' on' : ' off') + ' (simulated)'); }
  apply();
}
$$('[data-tgl]').forEach(b => { if (!b.dataset.local) b.onclick = () => toggle(b.dataset.tgl); else b.onclick = () => b.classList.toggle('on'); });
$('#pill-lock').onclick = () => toggle('locked');
$('#pill-shore').onclick = () => { S.shore = !S.shore; toast(S.shore ? 'Shore power connected' : 'Shore power unplugged'); apply(); };
api.on('light', lightToggle); api.on('lock', () => toggle('locked')); api.on('shore', () => { S.shore = !S.shore; toast(S.shore ? 'Shore power connected' : 'Shore power unplugged'); apply(); });
function setScene(name) {
  const [color, m] = SCENES[name]; S.scene = name;
  LIGHTS.forEach(l => { const v = m[l.id]; S.lights[l.id] = { on: !!v, level: v || S.lights[l.id].level, color }; });
  apply(); toast('Scene: ' + name);
}
$$('[data-scene]').forEach(b => b.onclick = () => setScene(b.dataset.scene));
$('#alloff').onclick = () => setScene('off');
$('#fanSpeed').oninput = e => { S.fanSpeed = +e.target.value; apply(); };
$$('[data-seg=fanMode] button').forEach(b => b.onclick = () => { S.fanMode = b.dataset.v; apply(); });
$$('[data-seg=heatMode] button').forEach(b => b.onclick = () => { S.heatMode = b.dataset.v; apply(); });
$$('[data-seg=bed] button').forEach(b => b.onclick = () => { S.bed = b.dataset.v; toast('Bed ' + (S.bed === 'down' ? 'lowering…' : 'raising…') + ' (simulated)'); apply(); });
$$('[data-seg=table] button').forEach(b => b.onclick = () => { S.table = b.dataset.v; toast('Table ' + (S.table === 'down' ? 'lowering…' : 'raising…') + ' (simulated)'); apply(); });
$('#heat-minus').onclick = () => { S.heatSet = Math.max(5, S.heatSet - 1); apply(); };
$('#heat-plus').onclick = () => { S.heatSet = Math.min(30, S.heatSet + 1); apply(); };
let armed = null, armT;
$$('[data-valve]').forEach(b => b.onclick = () => {
  const k = b.dataset.valve;
  if (b.dataset.danger && !S[k] && armed !== k) { armed = k; clearTimeout(armT); armT = setTimeout(() => armed = null, 3000); toast('Click again within 3 s to open this valve'); return; }
  armed = null; S[k] = !S[k]; toast(b.closest('.valve').firstElementChild.textContent + ' ' + (S[k] ? 'opened' : 'closed') + ' (simulated)'); apply();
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
  const dn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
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
    const hh = xs[i] % 24, label = (days > 1 ? 'Day ' + (Math.floor(xs[i] / 24) + 1) + ' · ' : '') + String(Math.floor(hh)).padStart(2, '0') + ':' + String(Math.round((hh % 1) * 60)).padStart(2, '0');
    tip.innerHTML = `<b>${label}</b>` + series.filter(s => s.data[i] != null).map(s => `<div><span style="color:${s.color}">${s.name}</span><b>${s.data[i].toFixed(s.dec ?? 0)}${s.u ?? unit}</b></div>`).join('');
    tip.style.opacity = 1; const rr = el.getBoundingClientRect(); tip.style.left = Math.min(e.clientX - rr.left + 14, rr.width - 190) + 'px'; tip.style.top = '10px';
  };
  hit.onpointerdown = hit.onpointermove;
  hit.onpointerleave = () => { cur.style.display = 'none'; tip.style.opacity = 0; };
}
const legend = (el, series) => el.innerHTML = series.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('');

const ranges = { power: '24h', soc: '24h', water: '24h', climate: '24h' };
const cache = {};
const get = r => cache[r] || (cache[r] = gen(r));
function render() {
  const dp = get(ranges.power), neg = dp.cons.map(v => v == null ? null : v);
  const ps = [
    { name: 'Solar', color: '#ffd166', xs: dp.xs, data: dp.solar, fill: true, u: ' W' }, { name: 'Alternator', color: '#6ddf8a', xs: dp.xs, data: dp.alt, fill: true, u: ' W' },
    { name: 'Consumption', color: '#ef6a5b', xs: dp.xs, data: neg, w: 2, u: ' W' }, { name: 'Solar forecast', color: '#ffd166', xs: dp.xs, data: dp.fcst, dash: true, u: ' W' },
  ];
  legend($('#lg-power'), ps); chart($('#ch-power'), { series: ps, days: dp.days, unit: ' W', yMax: 500, height: 280 });
  const dsc = get(ranges.soc);
  chart($('#ch-soc'), { series: [{ name: 'Battery', color: '#6ddf8a', xs: dsc.xs, data: dsc.soc, fill: true, u: ' %', dec: 0 }], days: dsc.days, unit: '%', yMax: 100, height: 200 });
  const dw = get(ranges.water), ws = [{ name: 'Fresh', color: '#4aa8ff', xs: dw.xs, data: dw.fresh, fill: true, u: ' %' }, { name: 'Grey', color: '#9aa5b1', xs: dw.xs, data: dw.grey, fill: true, u: ' %' }];
  legend($('#lg-water'), ws); chart($('#ch-water'), { series: ws, days: dw.days, unit: '%', yMax: 100, height: 240 });
  const dc = get(ranges.climate), cs = [
    { name: 'Interior', color: '#3fb6a8', xs: dc.xs, data: dc.int, dec: 1, u: ' °C', fill: true }, { name: 'Exterior', color: '#8fb4e6', xs: dc.xs, data: dc.ext, dec: 1, u: ' °C' },
    { name: 'Fridge', color: '#c9a0ff', xs: dc.xs, data: dc.fridge, dec: 1, u: ' °C' }, { name: 'Heater target', color: '#ff9f43', xs: dc.xs, data: dc.set, dash: true, dec: 0, u: ' °C' }];
  legend($('#lg-climate'), cs); chart($('#ch-climate'), { series: cs, days: dc.days, unit: '°', yMax: 30, yMin: 0, height: 240 });
  const d1 = get('24h'); chart($('#spark'), { series: [{ name: 'Solar', color: '#ffd166', xs: d1.xs, data: d1.solar, fill: true, u: ' W' }, { name: 'Use', color: '#ef6a5b', xs: d1.xs, data: d1.cons, u: ' W' }], days: 1, unit: '', yMax: 400, height: 110 });
}
$$('.rng').forEach(g => $$('button', g).forEach(b => b.onclick = () => { ranges[g.dataset.range] = b.dataset.r; $$('button', g).forEach(x => x.classList.toggle('on', x === b)); render(); }));
renderLists(); render(); apply(); showTab(location.hash.slice(1) || 'overview');
