/* Demo data generator and the SVG line chart (shared by the chart cards). */
/* ---------- fake data (seeded) ---------- */
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
export function gen(range) {
  const days = range === '7d' ? 7 : 1, step = range === '7d' ? 0.5 : 1 / 12, n = Math.round(days * 24 / step);
  const r = rng(42), nowH = 14.33, last = Math.round(((days - 1) * 24 + nowH) / step);
  const cloudDay = [0.9, 0.55, 0.8, 0.4, 0.95, 0.7, 0.85], d = { xs: [], solar: [], fcst: [], alt: [], cons: [], soc: [], ext: [], int: [], fridge: [], set: [], fresh: [], grey: [], gas: [] };
  let soc = range === '7d' ? 55 : 71, fresh = 82, grey = 12, gas = range === '7d' ? 78 : 56;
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
    gas = Math.max(0, gas - step * (h < 7.5 || h > 20.5 ? 0.2 : 0.08));
    const live = i <= last;
    d.xs.push(t); d.solar.push(live ? solar : null); d.fcst.push(i >= last ? solar : null); d.alt.push(live ? alt : null); d.cons.push(live ? cons : null);
    d.soc.push(live ? soc : null); d.ext.push(live ? ext : null); d.int.push(live ? inn : null); d.fridge.push(live ? 4.6 + 0.5 * Math.sin(t * 9) : null);
    d.set.push(heat); d.fresh.push(live ? Math.max(0, fresh) : null); d.grey.push(live ? grey : null); d.gas.push(live ? gas : null);
  }
  d.days = days; return d;
}

/* ---------- chart ---------- */
export function chart(el, { series, days, unit = '', unit2 = '%', yMax, y2Max = 100, yMin = 0, height = 240 }) {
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
  const svg = el.querySelector('svg'), cur = el.querySelector('.cur'), tip = el.querySelector('.ctip'), hit = el.querySelector('.hit');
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
export const legend = (el, series) => el && (el.innerHTML = series.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join(''));

