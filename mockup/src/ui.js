/* One-page dashboard (standalone page and the big Lovelace card): tabs, header, dialogs around the shared store/view. */
import { api } from './plan.js';
import { initMap } from './map.js';
import { ha } from './ha.js';
import { root } from './dom.js';
import * as st from './store.js';
import { S, V, LIGHTS, SENSORS, fmt } from './store.js';
import { mount } from './view.js';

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

/* ---------- header (only exists on the one-page dashboard) ---------- */
function header() {
  const lp = $('#pill-lock'), lockedOpen = SENSORS.filter(x => S.sens[x.id] && (x.id === 'door' ? S.lockBack : x.kind === 'door' ? S.lockCab : (S.lockBack || S.lockCab)));
  lp.innerHTML = '<small>Sicherheit</small><b>' + (st.allLocked() ? (lockedOpen.length ? `Verriegelt · ${lockedOpen.length} offen` : 'Gesichert') : (S.lockBack || S.lockCab) ? `${S.lockBack ? 'Fahrerhaus' : 'Hecktür'} entriegelt` : 'Entriegelt') + '</b>';
  lp.className = 'pill ' + (st.allLocked() ? (lockedOpen.length ? 'warn' : 'ok') : (S.lockBack || S.lockCab) ? 'warn' : 'bad');
  const sp = $('#pill-shore'); sp.innerHTML = '<small>Strom</small><b>' + (S.shore ? 'Landstrom 230 V' : 'Batterie') + '</b>'; sp.className = 'pill ' + (S.shore ? 'ok' : 'warn');
  const hp = $('#pill-ha'), s = ha.status;
  hp.innerHTML = '<small>Home Assistant</small><b>' + (s === 'live' ? 'Verbunden' : s === 'connecting' ? 'Verbinde…' : s === 'error' ? 'Fehler' : 'Demodaten') + '</b>';
  hp.className = 'pill ' + (s === 'live' ? 'ok' : s === 'error' ? 'bad' : s === 'connecting' ? 'warn' : '');
  $('#hastat').textContent = s === 'live' ? 'Home Assistant verbunden' : s === 'error' ? 'Home-Assistant-Fehler' : 'Demodaten';
  $('#pill-ext').innerHTML = '<small>Außen</small><b>' + Math.round(V.text) + ' °C</b>';
  const nl = LIGHTS.filter(l => S.lights[l.id].on).length, no = st.openCount('door') + st.openCount('win');
  $('#chip-lights').innerHTML = `<b>${nl}</b> ${nl === 1 ? 'Licht' : 'Lichter'} an`;
  $('#chip-open').innerHTML = no ? `<b>${no}</b> offen` : 'Alles zu';
  $('#chip-heat').innerHTML = S.heater ? `Heizung <b>${S.heatMode === 'vent' ? 'lüftet' : S.heatSet + ' °C'}</b>` : `Innen <b>${V.tint.toFixed(1)} °C</b>`;
}
$('#pill-lock').onclick = () => st.toggle('locked');
$('#pill-shore').onclick = () => st.toggle('shore');

/* ---------- Home Assistant connection dialog (token) ---------- */
const dlg = $('#hadlg'), msg = t => $('#ha-msg').textContent = t;
function openDlg() { const c = ha.conf() || {}; $('#ha-url').value = c.url || (/^https?:/.test(location.protocol) ? location.origin : ''); $('#ha-token').value = c.token || ''; msg(''); dlg.style.display = 'flex'; }
$('#pill-ha').onclick = () => { if (!ha.hosted) openDlg(); };
$('#ha-demo').onclick = () => { ha.forget(); dlg.style.display = 'none'; toast('Demodaten'); };
$('#ha-go').onclick = async () => { msg('Verbinde…'); try { await ha.connect($('#ha-url').value, $('#ha-token').value.trim()); dlg.style.display = 'none'; } catch (e) { msg('✗ ' + e.message); } };
dlg.onclick = e => { if (e.target === dlg) dlg.style.display = 'none'; };

/* ---------- wire everything ---------- */
mount(root, { api, goto: showTab, toast, onApply: header });
st.onStatus(s => { if (s === 'live') toast('Mit Home Assistant verbunden'); });
st.start();
const saved = ha.conf(); if (saved) ha.connect(saved.url, saved.token).catch(() => { });
showTab(globalThis.__camperRoot ? 'overview' : (location.hash.slice(1) || 'overview'));
