/* Binds a piece of DOM (the whole dashboard page, or one Lovelace card) to the shared store.
   Everything is optional: elements that a card does not contain are simply skipped. */
import * as st from './store.js';
import { S, V, LIGHTS, SENSORS, fmt } from './store.js';
import { chart, legend } from './lib/charts.js';

const GOTO = { fresh: 'water', grey: 'water', gas: 'water', batt: 'power', solar: 'power' };

export function mount(root, opts = {}) {
  const $ = (s, r = root) => r.querySelector(s), $$ = (s, r = root) => [...r.querySelectorAll(s)];
  const api = opts.api, goto = opts.goto || (() => { });
  const ranges = { power: '24h', soc: '24h', water: '24h', climate: '24h' };
  const pct = v => Math.max(0, Math.min(100, v));
  const lockedOpen = () => SENSORS.filter(x => S.sens[x.id] && (x.id === 'door' ? S.lockBack : x.kind === 'door' ? S.lockCab : (S.lockBack || S.lockCab)));

  /* ---------- lists ---------- */
  const ll = $('#lightlist');
  if (ll) {
    ll.innerHTML = LIGHTS.map(l => `<div class="lrow"><span>${l.name}</span><button class="btn tgl" data-lt="${l.id}" style="padding:4px 8px"><span class="sw"></span></button>
      <input type="range" min="1" max="100" value="${S.lights[l.id].level}" data-ll="${l.id}"><span class="small muted" data-lv="${l.id}"></span></div>`).join('');
    $$('[data-lt]').forEach(b => b.onclick = () => st.lightToggle(b.dataset.lt));
    $$('[data-ll]').forEach(r => r.oninput = () => st.lightLevel(r.dataset.ll, +r.value));
  }
  const sl = $('#seclist');
  if (sl) {
    sl.innerHTML = SENSORS.map(x => `<div class="srow" data-sn="${x.id}"><span>${x.kind === 'door' ? '🚪' : x.kind === 'window' ? '🪟' : '🌀'} ${x.name}</span><span class="st"></span></div>`).join('');
    $$('[data-sn]').forEach(r => r.onclick = () => st.sensorDemo(r.dataset.sn));
  }

  /* ---------- handlers ---------- */
  $$('[data-live]').forEach(e => { if (!GOTO[e.dataset.live]) return; e.style.cursor = 'pointer'; e.onclick = () => goto(GOTO[e.dataset.live], e.dataset.live); });
  $$('[data-tgl]').forEach(b => { if (!b.dataset.local) b.onclick = () => st.toggle(b.dataset.tgl); else b.onclick = () => b.classList.toggle('on'); });
  $$('[data-scene]').forEach(b => b.onclick = () => st.setScene(b.dataset.scene));
  const alloff = $('#alloff'); if (alloff) alloff.onclick = () => st.setScene('off');
  $$('[data-wc]').forEach(b => b.onclick = () => st.toiletAction(b.dataset.wc));
  $$('[data-seg=fanMode] button').forEach(b => b.onclick = () => st.fanMode(b.dataset.v));
  $$('[data-seg=heatMode] button').forEach(b => b.onclick = () => st.heatMode(b.dataset.v));
  $$('[data-seg=bed] button').forEach(b => b.onclick = () => st.bed(b.dataset.v));
  $$('[data-seg=table] button').forEach(b => b.onclick = () => st.table(b.dataset.v));
  const fp = $('#fanPct'); if (fp) fp.oninput = e => st.fanPct(+e.target.value);
  const fs = $('#fanSpeed'); if (fs) fs.oninput = e => st.fanStep(+e.target.value);
  const hm = $('#heat-minus'), hp = $('#heat-plus'); if (hm) hm.onclick = () => st.heatStep(-1); if (hp) hp.onclick = () => st.heatStep(1);
  $$('[data-valve]').forEach(b => b.onclick = () => st.valve(b.dataset.valve, !!b.dataset.danger, b.closest('.valve').firstElementChild.textContent));
  $$('[data-set]').forEach(r => { const out = $(`[data-set-out=${r.dataset.set}]`); const f = () => out.textContent = r.value + r.dataset.unit; r.oninput = f; f(); });
  $$('.rng').forEach(g => $$('button', g).forEach(b => b.onclick = () => { ranges[g.dataset.range] = b.dataset.r; $$('button', g).forEach(x => x.classList.toggle('on', x === b)); charts(); }));
  if (opts.toast) { const mine = () => { st.reg.toaster = opts.toast; }; root.addEventListener('pointerdown', mine, true); if (!st.reg.toaster) mine(); }

  /* ---------- plan popups ---------- */
  if (api) {
    const sheet = (dlg, close) => { if (!dlg) return; if (close) close.onclick = () => dlg.classList.remove('show'); dlg.onclick = e => { if (e.target === dlg) dlg.classList.remove('show'); }; };
    const wcDlg = $('#wcdlg'), fanDlg = $('#fandlg');
    sheet(wcDlg, $('#wc-close')); sheet(fanDlg, $('#fan-close'));
    api.on('goto', id => goto(id)); api.on('light', st.lightToggle); api.on('lock', id => st.toggle(id === 'cab' ? 'lockCab' : 'lockBack')); api.on('shore', () => st.toggle('shore'));
    api.on('wc', () => wcDlg && wcDlg.classList.add('show')); api.on('fan', () => fanDlg && fanDlg.classList.add('show'));
  }

  /* ---------- drawing ---------- */
  function apply() {
    const w = st.watts();
    $$('[data-tgl]').forEach(b => { const k = b.dataset.tgl; if (k in S || k === 'fan' || k === 'locked') b.classList.toggle('on', k === 'fan' ? st.fanOn() : k === 'locked' ? st.allLocked() : !!S[k]); });
    $$('[data-bind]').forEach(e => { const f = fmt[e.dataset.bind]; if (f) e.textContent = f().replace(/(\d)\.(\d)/g, '$1,$2'); });
    $$('[data-valvest]').forEach(e => { const open = S[e.dataset.valvest]; e.textContent = open ? 'offen' : 'zu'; e.classList.toggle('open', open); });
    $$('[data-scene]').forEach(b => b.classList.toggle('on', b.dataset.scene === S.scene));
    ['fanMode:fanMode', 'heatMode:heatMode', 'bed:bed', 'table:table'].forEach(p => { const [seg, key] = p.split(':'); $$(`[data-seg=${seg}] button`).forEach(b => b.classList.toggle('on', b.dataset.v === S[key])); });
    if (fp) fp.value = S.fanSpeed * 10; if (fs) fs.value = S.fanSpeed;
    const fpt = $('#fanPctTxt'); if (fpt) fpt.textContent = st.fanOn() ? S.fanSpeed * 10 + ' %' : 'Aus';
    LIGHTS.forEach(l => { const s = S.lights[l.id]; const t = $(`[data-lt="${l.id}"]`); if (t) t.classList.toggle('on', s.on); const v = $(`[data-lv="${l.id}"]`); if (v) v.textContent = s.on ? s.level + '%' : 'aus'; const r = $(`[data-ll="${l.id}"]`); if (r) r.value = s.level; });
    SENSORS.forEach(x => { const row = $(`[data-sn="${x.id}"] .st`); if (row) { row.textContent = st.sensorText(x); row.className = 'st ' + (S.sens[x.id] ? 'warn' : 'ok'); } });
    [['lights', 36], ['heat', 38], ['fan', 32], ['pump', 85]].forEach(([k, max]) => { const b = $('#pw-' + k); if (b) { b.style.width = Math.min(100, w[k] / max * 100) + '%'; $('#pw-' + k + '-w').textContent = w[k] + ' W'; } });
    const warn = $('#secwarn'), lo = lockedOpen();
    if (warn) { if (lo.length) { warn.style.display = ''; warn.textContent = 'Verriegelt, aber noch offen: ' + lo.map(x => x.name).join(', '); } else warn.style.display = 'none'; }
    if (api) {
      api.setLights(S.lights);
      api.setFan(st.fanOn() ? S.fanSpeed : 0); api.setHeater(S.heater, fmt.webState()); api.setPump(S.pump); api.setLocked({ cab: S.lockCab, back: S.lockBack }); api.setShore(S.shore);
      api.setSensors(Object.fromEntries(SENSORS.map(x => [x.id, { open: S.sens[x.id], text: st.sensorText(x) }])));
      api.setBed(S.bed === 'down'); api.setTable(S.table === 'down', S.bed === 'down');
    }
    live();
    if (opts.onApply) opts.onApply();
  }
  function live() {
    const set = (key, big, width, small) => { const e = $(`[data-live="${key}"]`); if (!e) return; $('b', e).textContent = big; $('.bar i', e).style.width = pct(width) + '%'; if (small != null) $('small', e).textContent = small; };
    set('fresh', Math.round(V.fresh) + '%', V.fresh, '≈ ' + Math.round(V.fresh * 1.4) + ' L von 140 L'); set('grey', Math.round(V.grey) + '%', V.grey, '≈ ' + Math.round(V.grey * 1.4) + ' L von 140 L');
    set('gas', Math.round(V.gas) + '%', V.gas, '≈ ' + (V.gas * 0.11).toFixed(1).replace('.', ',') + ' kg'); set('batt', Math.round(V.soc) + '%', V.soc, V.volt.toFixed(1).replace('.', ',') + ' V · ' + (V.cur >= 0 ? '+' : '') + V.cur.toFixed(1).replace('.', ',') + ' A');
    set('solar', st.solarNow() + ' W', st.solarNow() / 4, null);
    set('fuel', Math.round(V.fuel) + '%', V.fuel, '≈ ' + Math.round(V.range) + ' km Reichweite');
    const tank = (k, p, lbl, l2) => { const e = $(`[data-tank="${k}"]`); if (!e) return; $('.tankbox i', e).style.height = pct(p) + '%'; $('b', e).textContent = Math.round(p) + '%'; $('.small', e).innerHTML = (lbl + '<br>' + l2).replace(/(\d)\.(\d)/g, '$1,$2'); };
    tank('fresh', V.fresh, 'Frisch', Math.round(V.fresh * 1.4) + ' L / 140 L'); tank('grey', V.grey, 'Grau', Math.round(V.grey * 1.4) + ' L / 140 L'); tank('gas', V.gas, 'Gas', (V.gas * 0.11).toFixed(1) + ' kg / 11 kg');
    if (api) {
      api.setLevels({ fresh: { pct: V.fresh, label: 'Frisch', tip: `<b>Frischwasser</b><br>${Math.round(V.fresh * 1.4)} L von 140 L (${Math.round(V.fresh)}%)<br><i>Tippen: Füllstände</i>` }, grey: { pct: V.grey, label: 'Grau', tip: `<b>Grauwasser</b><br>${Math.round(V.grey * 1.4)} L von 140 L (${Math.round(V.grey)}%)<br><i>Tippen: Füllstände</i>` },
        gas: { pct: V.gas, label: 'Gas', tip: `<b>Gasflasche</b><br>11 kg · ${Math.round(V.gas)}% · ca. ${(V.gas * 0.11).toFixed(1)} kg<br><i>Tippen: Füllstände</i>` }, batt: { pct: V.soc, label: 'Akku', tip: `<b>Aufbaubatterie</b><br>${Math.round(V.soc)}% · ${V.volt.toFixed(1)} V · ${(V.cur >= 0 ? '+' : '') + V.cur.toFixed(1)} A<br><i>Tippen: Strom</i>` } });
      api.setInfo({ solar: `Solar ${st.solarNow()} W`, ext: `Außen ${Math.round(V.text)} °C`, fridge: 'Kühlschrank ' + V.tfridge.toFixed(1) + ' °C', cab: Math.round(V.tcab) + ' °C', lounge: 'Innen ' + V.tint.toFixed(1) + ' °C', heat: `Webasto → ${S.heatSet} °C` });
      api.setVal('wc', `Beutel gewechselt: ${st.ago(V.wcLiner)}<br>${Math.round(V.wcN)} Versiegelungen seitdem<br>Akku geladen: ${st.ago(V.wcBatt)}`);
    }
    const lv = st.tiltLevel(), R = 26, bx = Math.max(-1, Math.min(1, V.pitch / 3)) * R, by = Math.max(-1, Math.min(1, V.roll / 3)) * R;
    $$('.bubdot').forEach(d => { d.style.transform = `translate(${bx}px, ${by}px)`; d.setAttribute('class', 'bubdot ' + (lv === 'ok' ? '' : lv)); });
  }
  function charts() {
    const ch = (id, fn) => { const el = $('#' + id); if (el) fn(el); };
    ch('ch-power', el => {
      const dp = st.getSeries(ranges.power);
      const ps = [
        { name: 'Solar', color: '#ffd166', xs: dp.xs, data: dp.solar, fill: true, u: ' W' }, { name: 'Lichtmaschine', color: '#6ddf8a', xs: dp.xs, data: dp.alt, fill: true, u: ' W' },
        { name: 'Verbrauch', color: '#ef6a5b', xs: dp.xs, data: dp.cons, w: 2, u: ' W' }, { name: 'Solar-Prognose', color: '#ffd166', xs: dp.xs, data: dp.fcst, dash: true, u: ' W' },
      ];
      legend($('#lg-power'), ps); chart(el, { series: ps, days: dp.days, unit: ' W', yMax: 500, height: +el.dataset.h || 230 });
    });
    ch('ch-soc', el => { const d = st.getSeries(ranges.soc); chart(el, { series: [{ name: 'Batterie', color: '#6ddf8a', xs: d.xs, data: d.soc, fill: true, u: ' %', dec: 0 }], days: d.days, unit: '%', yMax: 100, height: +el.dataset.h || 130 }); });
    ch('ch-water', el => {
      const d = st.getSeries(ranges.water), ws = [{ name: 'Frisch', color: '#4aa8ff', xs: d.xs, data: d.fresh, fill: true, u: ' %' }, { name: 'Grau', color: '#9aa5b1', xs: d.xs, data: d.grey, fill: true, u: ' %' }, { name: 'Gas', color: '#ff9f43', xs: d.xs, data: d.gas, fill: true, u: ' %' }];
      legend($('#lg-water'), ws); chart(el, { series: ws, days: d.days, unit: '%', yMax: 100, height: +el.dataset.h || 135 });
    });
    ch('ch-climate', el => {
      const d = st.getSeries(ranges.climate), cs = [
        { name: 'Innen', color: '#3fb6a8', xs: d.xs, data: d.int, dec: 1, u: ' °C', fill: true }, { name: 'Außen', color: '#8fb4e6', xs: d.xs, data: d.ext, dec: 1, u: ' °C' },
        { name: 'Kühlschrank', color: '#c9a0ff', xs: d.xs, data: d.fridge, dec: 1, u: ' °C' }, { name: 'Heizung Ziel', color: '#ff9f43', xs: d.xs, data: d.set, dash: true, dec: 0, u: ' °C' }];
      legend($('#lg-climate'), cs); chart(el, { series: cs, days: d.days, unit: '°', yMax: 30, yMin: 0, height: +el.dataset.h || 145 });
    });
  }

  const offs = [st.onChange(apply), st.onData(charts)];
  apply(); charts();
  return { apply, charts, unmount: () => offs.forEach(f => f()) };
}
