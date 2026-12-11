/* Challenger 260 Graphite floor plan (top view, front = right), modern flat style.
   1 m = 130 px. Layout follows the manufacturer's plan. */
import { LIGHTS } from './shared.js';

const svg = document.getElementById('planSvg');
const tipEl = document.getElementById('tip');
const hero = document.getElementById('hero');
const s = 130, ox = 50, oy = 70;
const X = m => +(ox + m * s).toFixed(1), Y = m => +(oy + m * s).toFixed(1), L = m => +(m * s).toFixed(1);
const R = (x, y, w, h, r = 6, fill = 'none', stroke = 'none', ex = '') => `<rect x="${X(x)}" y="${Y(y)}" width="${L(w)}" height="${L(h)}" rx="${r}" fill="${fill}" stroke="${stroke}" ${ex}/>`;
const C = (x, y, r, fill, ex = '') => `<circle cx="${X(x)}" cy="${Y(y)}" r="${L(r)}" fill="${fill}" ${ex}/>`;
const T = (x, y, txt, size = 11, fill = '#8ea3b8', anchor = 'middle', ex = '') => `<text x="${X(x)}" y="${Y(y)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" ${ex}>${txt}</text>`;
const Z = (tip, inner, ex = '') => `<g class="zone" data-tip="${tip}" ${ex}>${inner}</g>`;
function pill(x, y, txt, col, id = '') {
  const w = txt.length * 7.4 + 22, px = X(x), py = Y(y);
  return `<g ${id ? `id="${id}"` : ''} class="pill-svg"><rect x="${px - w / 2}" y="${py - 13}" width="${w}" height="26" rx="13" fill="#0b1118" stroke="${col}" opacity=".96"/><text x="${px}" y="${py + 5}" font-size="13.5" fill="#e6edf3" text-anchor="middle">${txt}</text></g>`;
}
const bodyPath = `M${X(0.14)} ${Y(0)} H${X(5.6)} L${X(6.2)} ${Y(0.02)} Q${X(6.85)} ${Y(0.1)} ${X(6.99)} ${Y(0.5)} V${Y(1.55)} Q${X(6.85)} ${Y(1.95)} ${X(6.2)} ${Y(2.03)} L${X(5.6)} ${Y(2.05)} H${X(0.14)} Q${X(0)} ${Y(2.05)} ${X(0)} ${Y(1.91)} V${Y(0.14)} Q${X(0)} ${Y(0)} ${X(0.14)} ${Y(0)}Z`;

let o = `
<defs>
  <radialGradient id="gl"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <radialGradient id="gh"><stop offset="0" stop-color="#ff6a2a" stop-opacity=".9"/><stop offset="1" stop-color="#ff6a2a" stop-opacity="0"/></radialGradient>
  <linearGradient id="floor" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1a2735"/><stop offset="1" stop-color="#131d29"/></linearGradient>
  <linearGradient id="wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#33281f"/><stop offset="1" stop-color="#2a211a"/></linearGradient>
  <clipPath id="clipBody"><path d="${bodyPath}"/></clipPath>
</defs>`;

// wheels + mirrors
[1.95, 5.95].forEach(x => [-0.1, 1.93].forEach(y => { o += `<rect x="${X(x - 0.38)}" y="${Y(y)}" width="${L(0.76)}" height="${L(0.22)}" rx="7" fill="#0d1218" stroke="#2a3a4b"/>`; }));
[-0.12, 2.0].forEach(y => { o += `<rect x="${X(5.72)}" y="${Y(y)}" width="${L(0.14)}" height="${L(0.16)}" rx="4" fill="#1b2631" stroke="#3a4d60"/>`; });
// outside light cone (outside the clip)
const ol = LIGHTS.find(l => l.id === 'outside');
o += `<g id="glow-outside" style="opacity:0;pointer-events:none"><path d="M${X(ol.x - 0.25)} ${Y(2.05)} L${X(ol.x - 1.0)} ${Y(2.6)} Q${X(ol.x)} ${Y(2.8)} ${X(ol.x + 1.0)} ${Y(2.6)} L${X(ol.x + 0.25)} ${Y(2.05)}Z" fill="url(#gl)" class="glowfill"/></g>`;
o += `<path d="${bodyPath}" fill="url(#floor)" stroke="#3a4d60" stroke-width="3"/><g clip-path="url(#clipBody)">`;

// ---- rear: dressing room + wardrobe
o += Z('<b>Dressing room / wardrobe</b><br>Full-width rear area', R(0.07, 0.07, 0.88, 1.91, 4, 'url(#wood)', '#3a3026') + R(0.1, 0.1, 0.28, 1.85, 6, '#4a3b2c', '#6b5440')
  + [0.35, 0.6, 0.85, 1.1, 1.35].map(y => `<line x1="${X(0.14)}" x2="${X(0.34)}" y1="${Y(y)}" y2="${Y(y + 0.12)}" stroke="#c9a875" stroke-width="2" stroke-linecap="round"/>`).join('') + T(0.7, 1.55, 'Dressing room', 10));
// shower + WC
o += Z('<b>Shower</b>', R(0.95, 0.07, 0.85, 0.93, 4, '#183041', '#2c5469') + C(1.12, 0.22, 0.06, '#9fc3d8') + `<path d="M${X(1.1)} ${Y(0.4)} q${L(0.3)} ${L(0.12)} ${L(0.55)} 0" stroke="#4a7a93" fill="none" stroke-dasharray="3 4"/>` + T(1.37, 0.78, 'Shower', 11));
o += Z('<b>Toilet &amp; basin</b><br>No cassette sensor', R(0.95, 1.0, 0.85, 0.98, 4, '#1b2f3a', '#2c5469') + R(1.02, 1.55, 0.2, 0.3, 8, '#e8eef2') + `<ellipse cx="${X(1.28)}" cy="${Y(1.7)}" rx="${L(0.17)}" ry="${L(0.13)}" fill="#e8eef2"/>` + R(1.5, 1.6, 0.26, 0.32, 6, '#c9d6de', '#8fa6b4'));
o += `<path d="M${X(1.8)} ${Y(1.0)} q${L(-0.45)} ${L(0.05)} ${L(-0.8)} ${L(0.55)}" stroke="#3fb6a8" stroke-width="1.5" fill="none" stroke-dasharray="3 4" opacity=".5"/>`;
// superfan in the WC room
o += Z('<b>Roof superfan (WC room)</b><br>{{fan}}', `<g transform="translate(${X(1.25)} ${Y(1.2)})"><circle r="${L(0.17)}" fill="#0f1820" stroke="#3a4d60"/><g id="fan" class="spin" style="opacity:.45">${[0, 72, 144, 216, 288].map(a => `<path d="M0 0 q${L(0.06)} ${L(-0.07)} ${L(0.14)} ${L(-0.04)} q${L(-0.06)} ${L(0.09)} ${L(-0.14)} ${L(0.04)}Z" fill="#8fb4e6" transform="rotate(${a})"/>`).join('')}</g></g>`);

// ---- kitchen (hob, sink, drawers) + fridge
o += Z('<b>Kitchen</b><br>Hob off · water pump <b>{{pump}}</b>', R(1.9, 0.07, 1.47, 0.55, 5, '#26384a', '#3f566b') + R(1.9, 0.07, 1.47, 0.1, 4, '#33485c')
  + C(2.22, 0.37, 0.09, '#10161c', 'stroke="#55697c"') + C(2.52, 0.37, 0.09, '#10161c', 'stroke="#55697c"') + R(2.75, 0.2, 0.38, 0.34, 8, '#8fa6b4', '#c3d1da')
  + `<line x1="${X(3.2)}" x2="${X(3.2)}" y1="${Y(0.1)}" y2="${Y(0.6)}" stroke="#3f566b"/>` + T(2.3, 0.56, '', 1));
o += Z('<b>Fridge</b><br>Compressor 12/230 V · 4.8 °C<br>Door closed', R(2.1, 1.55, 0.46, 0.43, 7, '#1f4a52', '#3fb6a8') + `<text x="${X(2.33)}" y="${Y(1.82)}" font-size="17" text-anchor="middle">🧊</text>`);
// Webasto (assumed under the lounge bench)
o += Z('<b>Webasto heater</b><br>{{web}}<br><i>location assumed</i>', R(3.9, 1.52, 0.42, 0.42, 7, '#2a3a4c', '#456078', 'stroke-dasharray="3 3"') + `<path id="flame" d="M${X(4.11)} ${Y(1.62)} q${L(0.07)} ${L(0.1)} 0 ${L(0.2)} q${L(-0.07)} ${L(-0.1)} 0 ${L(-0.2)}Z" fill="#ff9f43" opacity=".25"/>`);
// door
o += Z('<b>Habitation door</b>', `<rect x="${X(2.86)}" y="${Y(1.99)}" width="${L(0.46)}" height="${L(0.09)}" fill="#0e151c"/><path d="M${X(2.86)} ${Y(2.04)} A${L(0.46)} ${L(0.46)} 0 0 1 ${X(3.32)} ${Y(2.5)}" stroke="#3fb6a8" stroke-width="1.5" fill="none" stroke-dasharray="4 4" opacity=".5"/>`);

// ---- lounge: benches + table (raisable) ; bed (hideaway, transverse)
o += Z('<b>Lounge</b><br>Face-to-face dinette', R(3.43, 0.07, 2.07, 0.55, 10, '#3d5166', '#53708a') + R(3.78, 1.46, 1.72, 0.52, 10, '#3d5166', '#53708a') + T(4.5, 0.3, 'Lounge', 11, '#b9c7d4'));
o += `<g id="loungeBed" style="opacity:0;transition:opacity .4s">` + Z('<b>Lounge bed</b><br>Table lowered · 130 × 195 cm', R(3.8, 0.62, 1.65, 0.84, 8, '#2f4a6b', '#5d8fc4') + T(4.62, 1.07, 'Lounge bed', 11, '#cfe0f5')) + `</g>`;
o += `<g id="table" style="transition:transform .5s,opacity .5s;transform-box:fill-box;transform-origin:center">` + Z('<b>Table</b><br>{{table}}', R(4.45, 0.82, 1.0, 0.5, 8, '#e9e3d3', '#fff', 'opacity=".95"') + C(5.05, 1.07, 0.05, '#c85a3a')) + `</g>`;
o += `<g id="bed" style="opacity:0;pointer-events:none;transition:opacity .5s">` + Z('<b>Hideaway bed</b><br>160 × 190 cm · across the van<br>Head at the left wall', R(3.6, 0.07, 1.6, 1.9, 14, '#2a4366', '#5d8fc4') + R(3.72, 0.13, 0.62, 0.38, 12, '#e9eef5', 'none', 'opacity=".95"') + R(4.46, 0.13, 0.62, 0.38, 12, '#e9eef5', 'none', 'opacity=".95"')
  + `<line x1="${X(3.6)}" x2="${X(5.2)}" y1="${Y(0.56)}" y2="${Y(0.56)}" stroke="#7aa7d9" opacity=".6"/>` + T(4.4, 1.3, 'Bed 160 × 190', 12, '#cfe0f5')) + `</g>`;

// ---- cab
o += Z('<b>Cab</b><br>Ford Transit · ignition off', `<path d="M${X(6.5)} ${Y(0.2)} Q${X(6.9)} ${Y(1.05)} ${X(6.5)} ${Y(1.9)}" stroke="#4a7a93" stroke-width="3" fill="none" opacity=".7"/>`
  + `<path d="M${X(6.58)} ${Y(0.45)} Q${X(6.68)} ${Y(1.05)} ${X(6.58)} ${Y(1.65)}" stroke="#3a4d60" stroke-width="10" fill="none" stroke-linecap="round" opacity=".6"/>`
  + R(5.62, 0.3, 0.42, 0.55, 12, '#2c3946', '#4a5b6d') + R(5.62, 1.2, 0.42, 0.55, 12, '#2c3946', '#4a5b6d') + C(6.38, 0.57, 0.16, 'none', 'stroke="#c7d0d9" stroke-width="3"') + C(6.38, 0.57, 0.03, '#c7d0d9'));

// ---- window / door sensors (segments in the walls)
const win = (id, x, w, y, label) => Z(`<b>${label}</b><br>{{s_${id}}}`, `<g data-sensor="${id}"><rect x="${X(x)}" y="${Y(y) - 14}" width="${L(w)}" height="28" fill="transparent"/><rect x="${X(x)}" y="${Y(y) - (y ? 2 : 0)}" width="${L(w)}" height="5" rx="2.5" class="wseg"/><circle cx="${X(x + w / 2)}" cy="${Y(y) + (y ? 0 : 2)}" r="6" class="wdot"/><path class="wflap" d="M${X(x + 0.05)} ${Y(y)} l${L(w * 0.4)} ${y ? 12 : -12}" stroke="#f2b84b" stroke-width="2.5" stroke-linecap="round" opacity="0"/></g>`);
o += win('wKitchen', 2.2, 0.95, 0, 'Kitchen window') + win('wLoungeL', 3.7, 1.5, 0, 'Lounge window (left)') + win('wLoungeR', 4.2, 1.2, 2.05, 'Lounge window (right)');
o += win('cabL', 5.65, 0.55, 0, 'Cab door (driver)') + win('cabR', 5.65, 0.55, 2.05, 'Cab door (passenger)') + win('door', 2.86, 0.46, 2.05, 'Habitation door sensor');
o += Z('<b>WC roof fan lid</b><br>{{s_fanLid}}', `<g data-sensor="fanLid"><circle cx="${X(1.25)}" cy="${Y(1.2)}" r="${L(0.2)}" class="wring" stroke-width="2"/></g>`);

// ---- light glows + icons (per light)
o += `<g style="mix-blend-mode:screen;pointer-events:none">` + LIGHTS.filter(l => !l.outside).map(l => `<circle data-glow="${l.id}" cx="${X(l.x)}" cy="${Y(l.y)}" r="${L(l.r)}" fill="url(#gl)" class="glowfill" style="opacity:0;transition:opacity .35s"/>`).join('') + `</g>`;
o += `<circle id="hglow" cx="${X(4.11)}" cy="${Y(1.73)}" r="${L(1.2)}" fill="url(#gh)" style="opacity:0;pointer-events:none;mix-blend-mode:screen;transition:opacity .5s"/>`;
o += `</g>`; // clip end

// light icons (clickable) — drawn above clip so outside one shows too
o += LIGHTS.map(l => `<g class="zone lightico" data-light="${l.id}" data-tip="<b>${l.name}</b><br>{{l_${l.id}}}<br><i>click to toggle</i>"><circle cx="${X(l.x)}" cy="${Y(l.y)}" r="22" fill="transparent"/><circle cx="${X(l.x)}" cy="${Y(l.y)}" r="13" class="lring"/><text x="${X(l.x)}" y="${Y(l.y) + 5}" font-size="14" text-anchor="middle" style="pointer-events:none">💡</text></g>`).join('');

// ---- cab/door lock + shore power
o += [['back', 3.09, 1.78, 'Back door'], ['cab', 5.95, 0.22, 'Cab doors'], ['cab', 5.95, 1.83, 'Cab doors']].map(([id, x, y, nm]) => `<g class="zone" data-act="lock" data-id="${id}" data-lk="${id}" data-tip="<b>${nm}</b><br>{{lock_${id}}}<br><i>tap to lock / unlock</i>"><circle cx="${X(x)}" cy="${Y(y)}" r="24" fill="transparent"/><circle cx="${X(x)}" cy="${Y(y)}" r="15" class="lockring"/><text class="locktxt" x="${X(x)}" y="${Y(y) + 5}" font-size="15" text-anchor="middle" style="pointer-events:none">🔒</text></g>`).join('');
o += pill(3.3, -0.22, '☀ 312 W · 3 panels', '#ffd166', 'chipSolar') + pill(6.1, -0.22, '☁ 17 °C outside', '#8fb4e6', 'chipExt');
o += `<g id="shore" class="zone" data-act="shore" data-tip="<b>Shore power</b><br>{{shore}}<br><i>click to simulate plug / unplug</i>"><g id="shorePlug"><rect x="${X(0.62) - 90}" y="${Y(-0.22) - 24}" width="180" height="48" fill="transparent"/>${pill(0.62, -0.22, '🔌 230 V · 3.1 A', '#6ddf8a')}</g></g>`;
o += `<g id="chipHeat" style="display:none">${pill(4.11, 1.35, '🔥 Webasto → 21 °C', '#ff9f43', 'pillHeat')}</g><g id="chipFan" style="display:none">${pill(1.25, 0.95, '🌀 fan on', '#8fb4e6')}</g>`;
o += pill(2.33, 1.38, '4.8 °C', '#3fb6a8', 'chipFridge') + pill(6.1, 1.05, '23 °C', '#3fb6a8', 'chipCab') + `<g id="chipLounge">${pill(4.8, 1.17, '21.4 °C · 58%', '#3fb6a8', 'pillLounge')}</g>`;

// ---- under-floor strip
function cap(x0, x1, pct, col, label, tip, id) {
  const w = L(x1 - x0), px = X(x0), py = Y(2.48), h = 28;
  return Z(tip, `<rect x="${px}" y="${py}" width="${w}" height="${h}" rx="14" fill="#0c131a" stroke="#2a3a4b"/><rect x="${px + 2}" y="${py + 2}" width="${Math.max(6, (w - 4) * pct / 100)}" height="${h - 4}" rx="12" fill="${col}" opacity=".85"/>`
    + `<text x="${px + w / 2}" y="${py + 19}" font-size="13.5" fill="#fff" text-anchor="middle" font-weight="600">${label} ${pct}%</text>`, id ? `id="${id}"` : '');
}
o += T(0.07, 2.4, 'UNDER FLOOR', 11, '#5c7188', 'start', 'letter-spacing="1.5"');
o += cap(1.9, 3.05, 68, '#2f86d6', 'Fresh', '<b>Fresh water</b><br>95 L of 140 L (68%)', 'capFresh') + cap(3.15, 4.3, 34, '#6c7885', 'Grey', '<b>Grey water</b><br>48 L of 140 L (34%)', 'capGrey')
  + cap(4.4, 5.05, 52, '#e08a32', 'Gas', '<b>Gas bottle</b><br>11 kg · 52% · ~5.7 kg', 'capGas') + cap(5.15, 5.95, 87, '#3fae67', 'Batt', '<b>House battery</b><br>87% · 13.1 V · +6.2 A', 'capBatt');
svg.innerHTML = o;

/* ---------- hover tips + clicks ---------- */
let tipT;
function showTip(z, e) {
  const r = hero.getBoundingClientRect();
  tipEl.innerHTML = z.dataset.tip.replace(/\{\{(\w+)\}\}/g, (m, k) => vals[k] ?? ''); tipEl.style.opacity = 1;
  tipEl.style.left = Math.max(8, Math.min(e.clientX - r.left + 14, r.width - 250)) + 'px'; tipEl.style.top = Math.max(8, Math.min(e.clientY - r.top + 14, r.height - 110)) + 'px';
}
svg.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  const z = e.target.closest('.zone'); if (!z) { tipEl.style.opacity = 0; return; } showTip(z, e);
});
svg.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') tipEl.style.opacity = 0; });
svg.addEventListener('pointerup', e => {   // touch / pen: tap shows the tip briefly
  if (e.pointerType === 'mouse') return;
  const z = e.target.closest('.zone'); clearTimeout(tipT);
  if (!z) { tipEl.style.opacity = 0; return; }
  setTimeout(() => showTip(z, e), 30); tipT = setTimeout(() => tipEl.style.opacity = 0, 2600);
});
const handlers = {}; const vals = { fan: 'Off', web: 'Off', pump: 'off', table: 'Raised', lock_back: 'Locked', lock_cab: 'Locked', shore: 'Connected · 230 V · 3.1 A' };
svg.addEventListener('click', e => {
  const l = e.target.closest('[data-light]'); if (l) return handlers.light?.(l.dataset.light);
  const a = e.target.closest('[data-act]'); if (a) return handlers[a.dataset.act]?.(a.dataset.id);
});

/* ---------- api ---------- */
const $ = (sel, r = svg) => r.querySelector(sel), $$ = (sel, r = svg) => [...r.querySelectorAll(sel)];
const setPill = (g, txt) => { if (!g) return; const r = $('rect', g), t = $('text', g), cx = +t.getAttribute('x'), w = txt.length * 7.4 + 22; r.setAttribute('width', w); r.setAttribute('x', cx - w / 2); t.textContent = txt; };
export const api = {
  setInfo(i) {   // any of: solar, ext, fridge, cab, lounge, heat (strings)
    const m = { solar: '#chipSolar', ext: '#chipExt', fridge: '#chipFridge', cab: '#chipCab', lounge: '#pillLounge', heat: '#pillHeat' };
    Object.entries(i).forEach(([k, v]) => v != null && setPill($(m[k]), v));
  },
  setLevels(l) {   // {fresh, grey, gas, batt: {pct, label, tip}}
    const ids = { fresh: 'capFresh', grey: 'capGrey', gas: 'capGas', batt: 'capBatt' };
    Object.entries(ids).forEach(([k, id]) => { const v = l[k], g = $('#' + id); if (!v || !g) return; const rs = $$('rect', g), w = +rs[0].getAttribute('width');
      rs[1].setAttribute('width', Math.max(6, (w - 4) * v.pct / 100)); $('text', g).textContent = v.label + ' ' + Math.round(v.pct) + '%'; if (v.tip) g.dataset.tip = v.tip; });
  },
  on(name, fn) { handlers[name] = fn; },
  setLights(state) {   // {id: {on, level 0..100, color}}
    LIGHTS.forEach(l => {
      const st = state[l.id], on = st.on && st.level > 0, a = on ? Math.min(1, 0.25 + st.level / 100 * 0.75) : 0;
      const g = l.outside ? $('#glow-outside') : $(`[data-glow="${l.id}"]`);
      if (l.outside) { g.style.opacity = a * 0.5; $('.glowfill', g).setAttribute('fill', st.color); }
      else { g.style.opacity = a; }
      // tint via filter-free approach: swap gradient per light
      const ring = $(`[data-light="${l.id}"] .lring`); ring.style.fill = on ? st.color : '#0b1118'; ring.style.stroke = on ? st.color : '#3a4d60'; ring.style.filter = on ? `drop-shadow(0 0 5px ${st.color})` : 'none';
      vals['l_' + l.id] = on ? `on · ${st.level}%` : 'off';
      if (on) tint(l, st.color);
    });
  },
  setFan(speed) { const f = $('#fan'); f.style.opacity = speed ? 1 : 0.45; f.style.animationDuration = speed ? (2.2 - speed * 0.19).toFixed(2) + 's' : '0s'; f.style.animationPlayState = speed ? 'running' : 'paused'; $('#chipFan').style.display = speed ? '' : 'none'; vals.fan = speed ? 'Running · level ' + speed : 'Off'; },
  setHeater(on, label) { $('#hglow').style.opacity = on ? 0.5 : 0; $('#flame').setAttribute('opacity', on ? 1 : 0.25); $('#chipHeat').style.display = on ? '' : 'none'; vals.web = label; },
  setPump(on) { $('#capFresh').classList.toggle('pulse', on); vals.pump = on ? 'on' : 'off'; },
  setSensors(m) { // id -> {open, text}
    Object.entries(m).forEach(([id, v]) => { $$(`[data-sensor="${id}"]`).forEach(g => g.classList.toggle('open', v.open)); vals['s_' + id] = v.text; const f = $(`[data-sensor="${id}"] .wflap`); if (f) f.style.opacity = v.open ? 1 : 0; });
  },
  setLocked(m) {   // {cab: bool, back: bool}
    Object.entries(m).forEach(([id, on]) => { $$(`[data-lk="${id}"]`).forEach(g => { $('.locktxt', g).textContent = on ? '🔒' : '🔓'; $('.lockring', g).classList.toggle('unlocked', !on); }); vals['lock_' + id] = on ? 'Locked' : 'UNLOCKED'; });
  },
  setShore(on) { $('#shorePlug').style.opacity = on ? 1 : 0.35; $('#shorePlug text').textContent = on ? '🔌 230 V · 3.1 A' : '🔌 not connected'; $('#shorePlug .pill-svg rect').setAttribute('stroke', on ? '#6ddf8a' : '#5c7188'); vals.shore = on ? 'Connected · 230 V · 3.1 A' : 'Not connected'; },
  setBed(down) { $('#bed').style.opacity = down ? 1 : 0; $('#chipLounge').style.opacity = down ? 0 : 1; },
  setTable(down, bedDown) { $('#table').style.transform = down ? 'scale(.82)' : 'none'; $('#table').style.opacity = down || bedDown ? 0.25 : 1; vals.table = down ? 'Lowered (lounge bed)' : 'Raised'; $('#loungeBed').style.opacity = down && !bedDown ? 1 : 0; },
};
// per-light colour: use a dedicated gradient per glow
const gcache = {};
function tint(l, color) {
  if (l.outside) return;
  const id = 'gl_' + l.id; let g = document.getElementById(id);
  if (!g) { const ns = 'http://www.w3.org/2000/svg'; g = document.createElementNS(ns, 'radialGradient'); g.id = id; g.innerHTML = '<stop offset="0" stop-opacity=".9"/><stop offset="1" stop-opacity="0"/>'; svg.querySelector('defs').appendChild(g); $(`[data-glow="${l.id}"]`).setAttribute('fill', `url(#${id})`); }
  g.children[0].setAttribute('stop-color', color); g.children[1].setAttribute('stop-color', color);
}
