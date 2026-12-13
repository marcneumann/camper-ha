/* Challenger 260 Graphite floor plan (top view, front = right), modern flat style.
   1 m = 130 px. Layout follows the manufacturer's plan. */
import { LIGHTS } from '../shared.js';

export function createPlan(svg, tipEl, hero) {
const s = 130, ox = 50, oy = 70;
const X = m => +(ox + m * s).toFixed(1), Y = m => +(oy + m * s).toFixed(1), L = m => +(m * s).toFixed(1);
const R = (x, y, w, h, r = 6, fill = 'none', stroke = 'none', ex = '') => `<rect x="${X(x)}" y="${Y(y)}" width="${L(w)}" height="${L(h)}" rx="${r}" fill="${fill}" stroke="${stroke}" ${ex}/>`;
const C = (x, y, r, fill, ex = '') => `<circle cx="${X(x)}" cy="${Y(y)}" r="${L(r)}" fill="${fill}" ${ex}/>`;
const T = (x, y, txt, size = 11, fill = '#8ea3b8', anchor = 'middle', ex = '') => `<text x="${X(x)}" y="${Y(y)}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" ${ex}>${txt}</text>`;
const Z = (tip, inner, ex = '') => `<g class="zone" data-tip="${tip}" ${ex}>${inner}</g>`;
function pill(x, y, txt, col, id = '') {
  const w = txt.length * 7.6 + 24, px = X(x), py = Y(y);
  return `<g ${id ? `id="${id}"` : ''} class="pill-svg"><rect x="${px - w / 2}" y="${py - 13}" width="${w}" height="26" rx="13" fill="rgba(14,12,40,.72)" stroke="${col}" stroke-opacity=".7"/><text x="${px}" y="${py + 5}" font-size="13" fill="#fff" text-anchor="middle" font-weight="500">${txt}</text></g>`;
}
const bodyPath = `M${X(0.14)} ${Y(0)} H${X(5.6)} L${X(6.2)} ${Y(0.02)} Q${X(6.85)} ${Y(0.1)} ${X(6.99)} ${Y(0.5)} V${Y(1.55)} Q${X(6.85)} ${Y(1.95)} ${X(6.2)} ${Y(2.03)} L${X(5.6)} ${Y(2.05)} H${X(0.14)} Q${X(0)} ${Y(2.05)} ${X(0)} ${Y(1.91)} V${Y(0.14)} Q${X(0)} ${Y(0)} ${X(0.14)} ${Y(0)}Z`;
const lab = () => '';   // room labels removed
const W = 'rgba(255,255,255,'; // white with alpha helper

let o = `
<defs>
  <radialGradient id="gl"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
  <radialGradient id="gh"><stop offset="0" stop-color="#ff6a2a" stop-opacity=".9"/><stop offset="1" stop-color="#ff6a2a" stop-opacity="0"/></radialGradient>
  <clipPath id="clipBody"><path d="${bodyPath}"/></clipPath>
</defs>`;

// wheels + mirrors
[1.95, 5.95].forEach(x => [-0.1, 1.93].forEach(y => { o += `<rect x="${X(x - 0.38)}" y="${Y(y)}" width="${L(0.76)}" height="${L(0.22)}" rx="8" fill="rgba(10,8,30,.8)" stroke="${W}.18)"/>`; }));
[-0.12, 2.0].forEach(y => { o += `<rect x="${X(5.72)}" y="${Y(y)}" width="${L(0.14)}" height="${L(0.16)}" rx="4" fill="rgba(10,8,30,.8)" stroke="${W}.25)"/>`; });
// outside light cone (outside the clip)
const ol = LIGHTS.find(l => l.id === 'outside');
o += `<g id="glow-outside" style="opacity:0;pointer-events:none"><path d="M${X(ol.x - 0.25)} ${Y(2.05)} L${X(ol.x - 1.0)} ${Y(2.6)} Q${X(ol.x)} ${Y(2.8)} ${X(ol.x + 1.0)} ${Y(2.6)} L${X(ol.x + 0.25)} ${Y(2.05)}Z" fill="url(#gl)" class="glowfill"/></g>`;
o += `<path d="${bodyPath}" fill="${W}.07)" stroke="${W}.4)" stroke-width="2.5"/><g clip-path="url(#clipBody)">`;

// ---- rear: wardrobe / dressing room (warm tone like the manufacturer drawing)
o += Z('<b>Ankleide / Kleiderschrank</b><br>Heckbereich über die ganze Breite', R(0.07, 0.07, 0.88, 1.91, 5, 'rgba(214,176,128,.34)', 'rgba(214,176,128,.55)') + R(0.12, 0.12, 0.26, 1.81, 6, 'rgba(214,176,128,.3)') + lab(0.68, 1.55, 'Schrank'));
// shower + WC strip (white fixtures)
o += Z('<b>Dusche</b>', R(0.95, 0.07, 0.85, 0.93, 4, `${W}.1)`)  + lab(1.37, 0.82, 'Dusche'));
o += Z('<b>Toilette</b><br>{{wc}}<br><i>Tippen: Beutel, Versiegelungen, Akku</i>', R(0.95, 1.0, 0.85, 0.98, 4, `${W}.08)`) + `<g transform="rotate(-90 ${X(1.25)} ${Y(1.73)})"><ellipse cx="${X(1.3)}" cy="${Y(1.73)}" rx="${L(0.17)}" ry="${L(0.13)}" fill="${W}.85)"/>` + R(1.03, 1.6, 0.2, 0.26, 8, `${W}.85)`) + `</g>` + lab(1.37, 1.15, 'WC'), 'data-act="wc"');
// superfan in the WC room
o += Z('<b>Dachlüfter (WC-Raum)</b><br>{{fan}}<br><i>Tippen: Drehzahl und Richtung</i>', `<circle cx="${X(1.25)}" cy="${Y(1.2)}" r="34" fill="transparent"/><g transform="translate(${X(1.25)} ${Y(1.2)})"><circle r="${L(0.17)}" fill="rgba(10,8,30,.55)" stroke="${W}.3)"/><g id="fan" class="spin" style="opacity:.45">${[0, 72, 144, 216, 288].map(a => `<path d="M0 0 q${L(0.06)} ${L(-0.07)} ${L(0.14)} ${L(-0.04)} q${L(-0.06)} ${L(0.09)} ${L(-0.14)} ${L(0.04)}Z" fill="#9ec5ff" transform="rotate(${a})"/>`).join('')}</g></g>`, 'data-act="fan"');

// ---- kitchen (hob, sink) + fridge
o += Z('<b>Küche</b><br>Kochfeld aus · Wasserpumpe <b>{{pump}}</b>', R(1.9, 0.07, 1.47, 0.55, 6, `${W}.22)`)
  + C(2.2, 0.35, 0.09, 'rgba(10,8,30,.7)', `stroke="${W}.5)"`) + C(2.5, 0.35, 0.09, 'rgba(10,8,30,.7)', `stroke="${W}.5)"`) + R(2.8, 0.17, 0.4, 0.36, 9, `${W}.45)`) + lab(2.62, 0.58, 'Küche'));
o += Z('<b>Kühlschrank</b><br>Kompressor 12/230 V · 4,8 °C<br>Tür zu', R(2.1, 1.55, 0.46, 0.43, 7, 'rgba(94,234,212,.22)', 'rgba(94,234,212,.7)') + lab(2.33, 1.8, 'Kühlschr.'));
// Webasto (assumed under the lounge bench)
o += Z('<b>Webasto-Heizung</b><br>{{web}}<br><i>Tippen: Klima</i>', R(3.9, 1.52, 0.42, 0.42, 7, `${W}.06)`, `${W}.35)`, 'stroke-dasharray="3 3"') + `<path id="flame" d="M${X(4.11)} ${Y(1.62)} q${L(0.07)} ${L(0.1)} 0 ${L(0.2)} q${L(-0.07)} ${L(-0.1)} 0 ${L(-0.2)}Z" fill="#ff9f43" opacity=".35"/>`, 'data-act="goto" data-id="climate"');
// door
o += Z('<b>Aufbautür</b>', `<rect x="${X(2.86)}" y="${Y(1.99)}" width="${L(0.46)}" height="${L(0.09)}" fill="rgba(10,8,30,.9)"/><path d="M${X(2.86)} ${Y(2.04)} A${L(0.46)} ${L(0.46)} 0 0 1 ${X(3.32)} ${Y(2.5)}" stroke="${W}.3)" stroke-width="1.5" fill="none" stroke-dasharray="4 4"/>`);

// ---- lounge: benches + table (raisable) ; bed (hideaway, transverse)
o += Z('<b>Sitzgruppe</b><br>Dinette, gegenüberliegende Bänke', R(3.43, 0.07, 2.07, 0.55, 12, `${W}.2)`) + R(3.78, 1.46, 1.72, 0.52, 12, `${W}.2)`) + lab(4.5, 0.4, 'Sitzgruppe'));
o += `<g id="loungeBed" style="opacity:0;transition:opacity .4s">` + Z('<b>Sitzgruppen-Bett</b><br>Tisch abgesenkt · 130 × 195 cm', R(3.8, 0.62, 1.65, 0.84, 10, 'rgba(120,140,255,.35)', 'rgba(150,170,255,.7)') + lab(4.62, 1.07, 'Sitzbett')) + `</g>`;
o += `<g id="table" style="transition:transform .5s,opacity .5s;transform-box:fill-box;transform-origin:center">` + Z('<b>Tisch</b><br>{{table}}', R(4.45, 0.82, 1.0, 0.5, 12, `${W}.92)`) + C(5.05, 1.07, 0.05, '#c9733f')) + `</g>`;
o += `<g id="bed" style="opacity:0;pointer-events:none;transition:opacity .5s">` + Z('<b>Hubbett</b><br>160 × 190 cm · quer im Fahrzeug<br>Kopfende an der linken Wand', R(3.6, 0.07, 1.6, 1.9, 16, 'rgba(120,140,255,.38)', 'rgba(150,170,255,.8)') + R(3.72, 0.13, 0.62, 0.38, 14, `${W}.92)`) + R(4.46, 0.13, 0.62, 0.38, 14, `${W}.92)`) + lab(4.4, 1.3, 'Bett 160 × 190')) + `</g>`;

// ---- cab
o += Z('<b>Fahrerhaus</b><br>Ford Transit · Zündung aus', `<path d="M${X(6.5)} ${Y(0.2)} Q${X(6.9)} ${Y(1.05)} ${X(6.5)} ${Y(1.9)}" stroke="${W}.22)" stroke-width="2.5" fill="none"/>`
  + R(5.62, 0.3, 0.42, 0.55, 14, 'rgba(10,8,30,.55)', `${W}.35)`) + R(5.62, 1.2, 0.42, 0.55, 14, 'rgba(10,8,30,.55)', `${W}.35)`) + C(6.38, 0.57, 0.16, 'none', `stroke="${W}.7)" stroke-width="2.5"`) + C(6.38, 0.57, 0.03, `${W}.7)`));

// ---- window / door sensors (segments in the walls)
const win = (id, x, w, y, label) => Z(`<b>${label}</b><br>{{s_${id}}}`, `<g data-sensor="${id}"><rect x="${X(x)}" y="${Y(y) - 14}" width="${L(w)}" height="28" fill="transparent"/><rect x="${X(x)}" y="${Y(y) - (y ? 2 : 0)}" width="${L(w)}" height="5" rx="2.5" class="wseg"/><circle cx="${X(x + w / 2)}" cy="${Y(y) + (y ? 0 : 2)}" r="6" class="wdot"/><path class="wflap" d="M${X(x + 0.05)} ${Y(y)} l${L(w * 0.4)} ${y ? 12 : -12}" stroke="#ffb84d" stroke-width="2.5" stroke-linecap="round" opacity="0"/></g>`);
o += win('wKitchen', 2.2, 0.95, 0, 'Küchenfenster') + win('wLoungeL', 3.7, 1.5, 0, 'Sitzgruppe Fenster (links)') + win('wLoungeR', 4.2, 1.2, 2.05, 'Sitzgruppe Fenster (rechts)');
o += win('cabL', 5.65, 0.55, 0, 'Fahrertür') + win('cabR', 5.65, 0.55, 2.05, 'Beifahrertür') + win('door', 2.86, 0.46, 2.05, 'Aufbautür-Sensor');
o += Z('<b>WC-Dachlüfter Klappe</b><br>{{s_fanLid}}', `<g data-sensor="fanLid"><circle cx="${X(1.25)}" cy="${Y(1.2)}" r="${L(0.2)}" class="wring" stroke-width="2"/></g>`);

// ---- light glows + icons (per light)
o += `<g style="mix-blend-mode:screen;pointer-events:none">` + LIGHTS.filter(l => !l.outside).map(l => `<circle data-glow="${l.id}" cx="${X(l.x)}" cy="${Y(l.y)}" r="${L(l.r)}" fill="url(#gl)" class="glowfill" style="opacity:0;transition:opacity .35s"/>`).join('') + `</g>`;
o += `<circle id="hglow" cx="${X(4.11)}" cy="${Y(1.73)}" r="${L(1.2)}" fill="url(#gh)" style="opacity:0;pointer-events:none;mix-blend-mode:screen;transition:opacity .5s"/>`;
o += `</g>`; // clip end

// light nodes (clickable): ring + dot, like the reference design
o += LIGHTS.map(l => `<g class="zone lightico" data-light="${l.id}" data-tip="<b>${l.name}</b><br>{{l_${l.id}}}<br><i>Tippen zum Schalten</i>"><circle cx="${X(l.x)}" cy="${Y(l.y)}" r="24" fill="transparent"/><circle cx="${X(l.x)}" cy="${Y(l.y)}" r="15" class="lring"/><path class="ldot" transform="translate(${X(l.x)} ${Y(l.y) - 0.5}) scale(1.05)" style="pointer-events:none" d="M0 -7 c-3.8 0 -5.8 2.7 -5.8 5.4 0 2 1 3.2 2.1 4.3 .6 .6 .8 1.1 .8 2 h5.8 c0 -.9 .2 -1.4 .8 -2 1.1 -1.1 2.1 -2.3 2.1 -4.3 0 -2.7 -2 -5.4 -5.8 -5.4Z M-2.3 6.8 h4.6 v1.3 a1 1 0 0 1 -1 1 h-2.6 a1 1 0 0 1 -1 -1Z"/></g>`).join('');

// ---- cab/door locks (padlock glyph) + shore power
const padlock = (x, y) => `<g class="lockg" transform="translate(${X(x)} ${Y(y)})" style="pointer-events:none"><rect x="-6" y="-2" width="12" height="9" rx="2.5" class="lockbody"/><path class="shackle" d="M-3.6 -2 V-4.5 a3.6 3.6 0 0 1 7.2 0 V-2" fill="none" stroke-width="1.8" stroke-linecap="round"/></g>`;
o += [['back', 3.09, 1.78, 'Hecktür'], ['cab', 5.95, 0.22, 'Fahrerhaustüren'], ['cab', 5.95, 1.83, 'Fahrerhaustüren']].map(([id, x, y, nm]) => `<g class="zone" data-act="lock" data-id="${id}" data-lk="${id}" data-tip="<b>${nm}</b><br>{{lock_${id}}}<br><i>Tippen: ver-/entriegeln</i>"><circle cx="${X(x)}" cy="${Y(y)}" r="24" fill="transparent"/><circle cx="${X(x)}" cy="${Y(y)}" r="15" class="lockring"/>${padlock(x, y)}</g>`).join('');
o += pill(3.3, -0.22, 'Solar 312 W', '#ffd166', 'chipSolar') + `<g class="zone" data-act="goto" data-id="climate" data-tip="<b>Außentemperatur</b><br><i>Tippen: Klima</i>">${pill(-0.77, 0.7, 'Außen 17 °C', '#9ec5ff', 'chipExt')}</g>`;
o += `<g id="shore" class="zone" data-act="shore" data-tip="<b>Landstrom</b><br>{{shore}}<br><i>Tippen: Stecker simulieren</i>"><g id="shorePlug"><rect x="${X(0.62) - 90}" y="${Y(-0.22) - 24}" width="180" height="48" fill="transparent"/>${pill(0.62, -0.22, 'Landstrom 230 V', '#46e0a0')}</g></g>`;
o += `<g id="chipHeat" class="zone" data-act="goto" data-id="climate" data-tip="<b>Webasto-Heizung</b><br>{{web}}<br><i>Tippen: Klima</i>" style="display:none">${pill(4.11, 1.35, 'Webasto → 21 °C', '#ff9f43', 'pillHeat')}</g><g id="chipFan" style="display:none">${pill(1.25, 0.95, 'Lüfter an', '#9ec5ff')}</g>`;
o += `<g class="zone" data-act="goto" data-id="climate" data-tip="<b>Innentemperatur</b><br><i>Tippen: Klima</i>">${pill(-0.77, 1.15, 'Innen 21,4 °C', '#46e0a0', 'pillLounge')}</g>`
  + `<g class="zone" data-act="goto" data-id="climate" data-tip="<b>Kühlschrank</b><br>Kompressor 12/230 V<br><i>Tippen: Klima</i>">${pill(-0.77, 1.6, 'Kühlschrank 4,8 °C', '#5eead4', 'chipFridge')}</g>`;

// ---- under-floor strip
function cap(x0, x1, pct, col, label, tip, id) {
  const w = L(x1 - x0), px = X(x0), py = Y(2.48), h = 28;
  return Z(tip, `<rect x="${px}" y="${py}" width="${w}" height="${h}" rx="14" fill="${W}.06)" stroke="${W}.16)"/><rect x="${px + 2}" y="${py + 2}" width="${Math.max(6, (w - 4) * pct / 100)}" height="${h - 4}" rx="12" fill="${col}" opacity=".8"/>`
    + `<text x="${px + w / 2}" y="${py + 19}" font-size="13" fill="#fff" text-anchor="middle" font-weight="600">${label} ${pct}%</text>`, `id="${id}" data-act="goto" data-id="${id === 'capBatt' ? 'power' : 'water'}"`);
}
o += T(0.07, 2.4, 'UNTERFLUR', 10.5, 'rgba(255,255,255,.4)', 'start', 'letter-spacing="2" font-weight="600" id="lblUnder"');
o += cap(1.9, 3.05, 68, '#3d8bff', 'Frisch', '<b>Frischwasser</b><br>95 L von 140 L (68%)<br><i>Tippen: Füllstände</i>', 'capFresh') + cap(3.15, 4.3, 34, '#8b8fa8', 'Grau', '<b>Grauwasser</b><br>48 L von 140 L (34%)', 'capGrey')
  + cap(4.4, 5.05, 52, '#ff9f43', 'Gas', '<b>Gasflasche</b><br>11 kg · 52% · ca. 5,7 kg', 'capGas') + cap(5.15, 5.95, 87, '#34d399', 'Akku', '<b>Aufbaubatterie</b><br>87% · 13,1 V · +6,2 A', 'capBatt');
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
const handlers = {}; const vals = { wc: '', fan: 'Aus', web: 'Aus', pump: 'aus', table: 'Oben', lock_back: 'Verriegelt', lock_cab: 'Verriegelt', shore: 'Verbunden · 230 V · 3,1 A' };
svg.addEventListener('click', e => {
  const l = e.target.closest('[data-light]'); if (l) return handlers.light?.(l.dataset.light);
  const a = e.target.closest('[data-act]'); if (a) return handlers[a.dataset.act]?.(a.dataset.id);
});

/* ---------- api ---------- */
const $ = (sel, r = svg) => r.querySelector(sel), $$ = (sel, r = svg) => [...r.querySelectorAll(sel)];
const setPill = (g, txt) => { if (!g) return; txt = txt.replace(/(\d)\.(\d)/g, '$1,$2'); const r = $('rect', g), t = $('text', g), cx = +t.getAttribute('x'), w = txt.length * 7.6 + 24; r.setAttribute('width', w); r.setAttribute('x', cx - w / 2); t.textContent = txt; };
const api = {
  setVal(k, v) { vals[k] = v; },
  setOptions(o) { const hide = (sel, on) => $$(sel).forEach(e => { (e.closest('.zone') || e).style.display = on ? '' : 'none'; });
    hide('#chipExt', o.temp_out !== false); hide('#pillLounge', o.temp_in !== false); hide('#chipFridge', o.temp_fridge !== false); hide('#chipSolar', o.solar !== false); hide('#shore', o.shore !== false); hide('#capFresh,#capGrey,#capGas,#capBatt,#lblUnder', o.tanks !== false); },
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
      const ring = $(`[data-light="${l.id}"] .lring`); const dot = ring.nextElementSibling; ring.style.fill = on ? st.color : ''; ring.style.stroke = on ? st.color : ''; ring.style.filter = on ? `drop-shadow(0 0 6px ${st.color})` : 'none'; dot.style.fill = on ? '#3a2a10' : '';
      vals['l_' + l.id] = on ? `an · ${st.level}%` : 'aus';
      if (on) tint(l, st.color);
    });
  },
  setFan(speed) { const f = $('#fan'); f.style.opacity = speed ? 1 : 0.45; f.style.animationDuration = speed ? (2.2 - speed * 0.19).toFixed(2) + 's' : '0s'; f.style.animationPlayState = speed ? 'running' : 'paused'; $('#chipFan').style.display = speed ? '' : 'none'; vals.fan = speed ? 'Läuft · ' + speed * 10 + ' %' : 'Aus'; },
  setHeater(on, label) { $('#hglow').style.opacity = on ? 0.5 : 0; $('#flame').setAttribute('opacity', on ? 1 : 0.25); $('#chipHeat').style.display = on ? '' : 'none'; vals.web = label; },
  setPump(on) { $('#capFresh').classList.toggle('pulse', on); vals.pump = on ? 'an' : 'aus'; },
  setSensors(m) { // id -> {open, text}
    Object.entries(m).forEach(([id, v]) => { $$(`[data-sensor="${id}"]`).forEach(g => g.classList.toggle('open', v.open)); vals['s_' + id] = v.text; const f = $(`[data-sensor="${id}"] .wflap`); if (f) f.style.opacity = v.open ? 1 : 0; });
  },
  setLocked(m) {   // {cab: bool, back: bool}
    Object.entries(m).forEach(([id, on]) => { $$(`[data-lk="${id}"]`).forEach(g => { $('.shackle', g).setAttribute('d', on ? 'M-3.6 -2 V-4.5 a3.6 3.6 0 0 1 7.2 0 V-2' : 'M-3.6 -2 V-4.5 a3.6 3.6 0 0 1 7.2 0 V-5.5'); g.classList.toggle('unlocked', !on); }); vals['lock_' + id] = on ? 'Verriegelt' : 'ENTRIEGELT'; });
  },

  setShore(on) { $('#shorePlug').style.opacity = on ? 1 : 0.35; setPill($('#shorePlug .pill-svg'), on ? 'Landstrom 230 V' : 'Getrennt'); $('#shorePlug .pill-svg rect').setAttribute('stroke', on ? '#46e0a0' : '#8b8fa8'); vals.shore = on ? 'Verbunden · 230 V · 3,1 A' : 'Nicht verbunden'; },
  setBed(down) { $('#bed').style.opacity = down ? 1 : 0; },
  setTable(down, bedDown) { $('#table').style.transform = down ? 'scale(.82)' : 'none'; $('#table').style.opacity = down || bedDown ? 0.25 : 1; vals.table = down ? 'Abgesenkt (Sitzbett)' : 'Oben'; $('#loungeBed').style.opacity = down && !bedDown ? 1 : 0; },
};
// per-light colour: use a dedicated gradient per glow
const gcache = {};
function tint(l, color) {
  if (l.outside) return;
  const id = 'gl_' + l.id; let g = svg.querySelector('#' + id);
  if (!g) { const ns = 'http://www.w3.org/2000/svg'; g = document.createElementNS(ns, 'radialGradient'); g.id = id; g.innerHTML = '<stop offset="0" stop-opacity=".9"/><stop offset="1" stop-opacity="0"/>'; svg.querySelector('defs').appendChild(g); $(`[data-glow="${l.id}"]`).setAttribute('fill', `url(#${id})`); }
  g.children[0].setAttribute('stop-color', color); g.children[1].setAttribute('stop-color', color);
}
  return api;
}
