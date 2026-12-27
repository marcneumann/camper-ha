/* Tankbuch: the two cards "Tanken" (entry + list) and "Spritkosten" (figures, charts, trip cost).
   The log is stored in Home Assistant (frontend system data), so every device sees the same entries
   and it survives image updates. Saving needs an administrator account. */
import { ha } from '../ha.js';
import { V, onChange } from '../store.js';
import { num, price, check, stats, trip, sortEntries, toCsv, cents, CURRENCIES, NO_ECB } from '../lib/fuel.js';

const KEY = 'camper_fuel';
let entries = null, subscribed = false, lastStats = null, problem = '';
const subs = new Set();
const publish = value => { entries = (value && value.entries) || []; lastStats = stats(entries); problem = ''; subs.forEach(f => f()); };

function connect(hass) {
  if (subscribed || !hass) return;
  subscribed = true;
  hass.connection.subscribeMessage(ev => publish(ev.value), { type: 'frontend/subscribe_system_data', key: KEY })
    .catch(e => { subscribed = false; problem = 'Tankbuch kann nicht geladen werden: ' + (e.message || e.code); subs.forEach(f => f()); });
}

/** read, change, write: so an entry added on another device is not overwritten */
async function update(hass, change) {
  const res = await hass.callWS({ type: 'frontend/get_system_data', key: KEY });
  const next = { version: 1, entries: change((res.value && res.value.entries) || []) };
  await hass.callWS({ type: 'frontend/set_system_data', key: KEY, value: next });
  publish(next);
}

/** fuel cost of a distance in the current log, or null (used by the route planner of the map card) */
export const estimateCost = km => (lastStats && lastStats.costPerKm != null ? km * lastStats.costPerKm : null);

const nf = (v, d = 0) => v.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const iso = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const day = s => s.slice(8) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4);
const odometer = () => (ha.num ? ha.num('odometer') : undefined) ?? V.odo;
const lastCurrency = () => sortEntries(entries || []).pop()?.currency || 'CHF';

/* ECB reference rate of the day (weekends: last working day). Revolut offers no public rate history. */
const rates = {};
function rateOf(currency, date) {
  if (NO_ECB.includes(currency)) return Promise.reject(new Error('kein Kurs'));
  const k = currency + date;
  return rates[k] || (rates[k] = fetch(`https://api.frankfurter.dev/v1/${date}?base=${currency}&symbols=CHF`)
    .then(r => r.json()).then(j => { if (!(j.rates && j.rates.CHF > 0)) throw new Error('kein Kurs'); return j.rates.CHF; })
    .catch(e => { delete rates[k]; throw e; }));
}

function bars(items, fmtv, color) {
  if (!items.length) return '<div class="muted small">Noch keine Daten.</div>';
  const max = Math.max(...items.map(i => i.v));
  return `<div class="fbars">${items.slice(-12).map(i => `<div title="${day(i.date)}: ${fmtv(i.v)}"><b>${fmtv(i.v)}</b><i style="height:${Math.max(4, i.v / max * 60)}px;background:${color}"></i><small>${i.date.slice(8)}.${i.date.slice(5, 7)}.</small></div>`).join('')}</div>`;
}

export function mountFuel(root, { kind, cfg, toast }) {
  const q = s => root.querySelector(s);
  let hass = null, editing = null, mode = 'auto', full = true, armed = null, armTimer, saving = false;
  const money = (v, d = 2, c = 'CHF') => nf(v, d) + ' ' + c;
  let hintNo = 0;

  /* ---------- card "Tanken" ---------- */
  const read = () => {
    const liters = num(q('#f-liters').value), value = num(q('#f-price').value), km = num(q('#f-km').value, true);
    const currency = q('#f-cur').value, chf = currency === 'CHF' ? NaN : num(q('#f-chf').value);
    const p = liters > 0 && value > 0 ? price(value, liters, mode, currency) : null;
    return { liters, km, p, currency, chf, date: q('#f-date').value };
  };
  function hint() {
    const { p, currency, chf, date, liters } = read(), b = q('#f-mode'), no = ++hintNo;
    const text = p ? (p.mode === 'ppl' ? `Als Literpreis erkannt → gesamt ${money(p.total, 2, currency)}` : `Als Gesamtbetrag erkannt → ${money(p.ppl, 3, currency)}/l`) : '';
    q('#f-hint').textContent = text; q('#f-chfbox').hidden = currency === 'CHF';
    if (p && currency !== 'CHF') {
      if (chf > 0) q('#f-hint').textContent = `${text} · ${money(chf / liters, 3)}/l laut Revolut`;
      else rateOf(currency, date).then(r => { if (no === hintNo) q('#f-hint').textContent = `${text} · ≈ ${money(p.total * r)} (EZB ${nf(r, 4)})`; },
        () => { if (no === hintNo) q('#f-hint').textContent = `${text} · bitte den CHF-Betrag eintragen`; });
    }
    b.hidden = !p; if (p) b.textContent = p.mode === 'ppl' ? 'Ist der Gesamtbetrag' : 'Ist der Literpreis';
  }
  function reset() {
    editing = null; mode = 'auto'; full = true;
    q('#f-date').value = iso(); q('#f-liters').value = ''; q('#f-price').value = ''; q('#f-chf').value = '';
    q('#f-cur').value = lastCurrency();   // preselect the currency of the latest fill
    q('#f-km').value = ''; q('#f-km').placeholder = Math.round(odometer()) + ' (aktuell)';
    q('#f-full').classList.add('on'); q('#f-cancel').hidden = true; q('#f-save').textContent = 'Tankung speichern'; hint();
  }
  async function save() {
    if (saving) return;
    const { liters, p, date, km: typed, currency, chf } = read();
    // an empty odometer field means "the current reading", but only for a fill entered today
    const km = !q('#f-km').value.trim() && date === iso() ? Math.round(odometer()) : Math.round(typed);
    if (!date || date > iso()) return toast('Bitte ein Datum bis heute wählen');
    if (!(km > 0)) return toast('Bitte den Kilometerstand eingeben');
    if (!(liters > 0)) return toast('Bitte die Liter eingeben');
    if (!p) return toast('Bitte den Preis eingeben');
    const entry = { id: editing || Date.now().toString(36) + Math.random().toString(36).slice(2, 6), date, km, liters, full, currency, amount: p.total, total: p.total, rate: 1, src: 'chf' };
    const bad = check(entries || [], entry); if (bad) return toast(bad);
    if (!hass) return toast('Keine Verbindung zu Home Assistant');
    saving = true;
    if (currency !== 'CHF') {
      if (chf > 0) Object.assign(entry, { total: cents(chf), rate: +(chf / p.total).toFixed(6), src: 'revolut' });
      else {
        try { const r = await rateOf(currency, date); Object.assign(entry, { total: cents(p.total * r), rate: r, src: 'ezb' }); }
        catch (e) { saving = false; return toast('Kein Wechselkurs gefunden, bitte den CHF-Betrag laut Revolut eintragen'); }
      }
    }
    try { await update(hass, es => sortEntries([...es.filter(e => e.id !== entry.id), entry])); toast('Tankung gespeichert'); reset(); }
    catch (e) { toast('Speichern fehlgeschlagen: ' + (e.code === 'unauthorized' ? 'nur für Administratoren' : e.message || e.code)); }
    saving = false;
  }
  function edit(e) {
    editing = e.id; mode = 'total'; full = e.full !== false;
    q('#f-date').value = e.date; q('#f-km').value = e.km; q('#f-liters').value = String(e.liters).replace('.', ',');
    q('#f-cur').value = e.currency || 'CHF';
    q('#f-price').value = (e.amount ?? e.total).toFixed(2).replace('.', ',');
    q('#f-chf').value = e.src === 'revolut' ? e.total.toFixed(2).replace('.', ',') : ''; q('#f-full').classList.toggle('on', full);
    q('#f-cancel').hidden = false; q('#f-save').textContent = 'Änderung speichern'; hint();
  }
  function list() {
    const es = sortEntries(entries || []).reverse().slice(0, 8);
    q('#f-list').innerHTML = problem ? `<div class="cerr">${problem}</div>` : es.length ? es.map(e => `<div class="frec"><div><b>${day(e.date)}</b> · ${nf(e.km)} km<div class="muted small">${nf(e.liters, 1)} l · ${money(e.total)} · ${money(e.total / e.liters, 3)}/l${e.full === false ? ' · Teilfüllung' : ''}${e.currency && e.currency !== 'CHF' ? `<br>${money(e.amount, 2, e.currency)} · ${e.src === 'revolut' ? 'Revolut' : 'EZB-Kurs ' + nf(e.rate, 4)}` : ''}</div></div>
      <button class="btn" data-edit="${e.id}" title="Ändern">✎</button><button class="btn" data-del="${e.id}" title="Löschen">${armed === e.id ? 'Sicher?' : '🗑'}</button></div>`).join('') : '<div class="muted small">Noch keine Tankung eingetragen.</div>';
    root.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => edit(entries.find(e => e.id === b.dataset.edit)));
    root.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
      const id = b.dataset.del;
      if (armed !== id) { armed = id; clearTimeout(armTimer); armTimer = setTimeout(() => { armed = null; list(); }, 3000); return list(); }
      armed = null;
      try { await update(hass, es => es.filter(e => e.id !== id)); if (editing === id) reset(); toast('Eintrag gelöscht'); }
      catch (e) { toast('Löschen fehlgeschlagen: ' + (e.message || e.code)); }
    });
  }
  function csv() {
    if (!entries || !entries.length) return toast('Noch nichts zu exportieren');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + toCsv(entries)], { type: 'text/csv;charset=utf-8' }));
    a.download = 'tankbuch.csv'; a.click(); URL.revokeObjectURL(a.href);
  }

  /* ---------- card "Spritkosten" ---------- */
  function figures() {
    const s = lastStats || { count: 0 };
    q('#s-empty').textContent = problem || (s.count ? '' : 'Noch keine Tankung eingetragen. Nach zwei Volltankungen gibt es Verbrauch und Kosten.');
    q('#s-body').hidden = !s.count; if (!s.count) return;
    const tank = +cfg().tank || 65, level = ha.num ? ha.num('fuel_level') : undefined, fuel = level ?? V.fuel;
    const f = (label, value, sub = '') => `<div><small>${label}</small><b>${value}</b><span>${sub}</span></div>`, has = v => v != null;
    q('#s-figures').innerHTML = [
      f('Ø Verbrauch', has(s.per100) ? nf(s.per100, 1) + ' l' : '–', has(s.per100) ? `pro 100 km · ${nf(s.best, 1)} bis ${nf(s.worst, 1)}` : '2 Volltankungen nötig'),
      f('Ø Kosten pro 100 km', has(s.costPerKm) ? money(s.costPerKm * 100) : '–'),
      f('Ø Literpreis', money(s.ppl, 3), `zuletzt ${money(s.pplLast, 3)} · ${nf(s.pplMin, 3)} bis ${nf(s.pplMax, 3)}`),
      f('Ø pro Tankung', money(s.perFill), `${s.count} Tankungen`),
      f('Ø pro Monat', has(s.perMonth) ? money(s.perMonth, 0) : '–', has(s.kmPerMonth) ? nf(s.kmPerMonth) + ' km pro Monat' : 'ab 3 Wochen Daten'),
      f('Gesamt ausgegeben', money(s.total), nf(s.liters) + ' Liter'),
      f('Reichweite nach deinem Verbrauch', has(s.per100) ? nf(fuel / 100 * tank / s.per100 * 100) + ' km' : '–', `${nf(fuel)} % von ${tank} l`),
      f('Volltanken kostet jetzt etwa', money((100 - fuel) / 100 * tank * s.pplLast, 0), 'zum letzten Literpreis'),
    ].join('');
    q('#s-cons').innerHTML = bars(s.segments.map(g => ({ date: g.date, v: g.per100 })), v => nf(v, 1), 'var(--water)');
    q('#s-ppl').innerHTML = bars(sortEntries(entries).map(e => ({ date: e.date, v: e.total / e.liters })), v => nf(v, 2), '#ffd166');
    tripOut();
  }
  function tripOut() {
    const t = trip(entries || [], q('#t-from').value, q('#t-to').value, { date: iso(), km: Math.round(odometer()) });
    const persons = Math.max(1, Math.round(+q('#t-pers').value) || 1);
    const row = (a, b) => `<span>${a}</span><span>${b}</span>`;
    q('#t-out').innerHTML = t.error ? `<span class="muted">${t.error}</span>` : row('Gefahren', nf(t.km) + ' km') + row('Spritkosten', money(t.cost)) + (persons > 1 ? row('Pro Person', money(t.cost / persons)) : '')
      + row('Verbrauch ca.', nf(t.liters, 0) + ' l') + row(`An der Zapfsäule bezahlt (${t.fills}×)`, money(t.paid)) + (t.partial ? row('Hinweis', 'Zeitraum ist nicht ganz mit Tankungen belegt') : '')
      + (t.ignoredOdometer ? row('Hinweis', `Kilometerzähler (${nf(t.ignoredOdometer)} km) passt nicht zur letzten Tankung und zählt nicht mit`) : '');
  }

  const draw = () => (kind === 'fuel' ? list() : figures());
  if (kind === 'fuel') {
    q('#f-cur').innerHTML = Object.keys(CURRENCIES).map(c => `<option>${c}</option>`).join('');
    q('#f-cur').onchange = () => { mode = 'auto'; q('#f-chf').value = ''; hint(); };
    q('#f-date').onchange = hint; q('#f-chf').oninput = hint;
    ['#f-liters', '#f-price'].forEach(s => q(s).oninput = () => { mode = 'auto'; hint(); });
    q('#f-mode').onclick = () => { mode = read().p.mode === 'ppl' ? 'total' : 'ppl'; hint(); };
    q('#f-full').onclick = () => { full = !full; q('#f-full').classList.toggle('on', full); };
    q('#f-save').onclick = save; q('#f-cancel').onclick = reset; q('#f-csv').onclick = csv;
    reset();
  } else {
    q('#t-from').value = iso(new Date(Date.now() - 30 * 864e5)); q('#t-to').value = iso();
    ['#t-from', '#t-to', '#t-pers'].forEach(s => q(s).oninput = tripOut);
  }
  // a log arriving from Home Assistant may change the preselected currency of an untouched form
  const fresh = () => { if (kind === 'fuel' && !editing && !q('#f-price').value) { q('#f-cur').value = lastCurrency(); hint(); } draw(); };
  subs.add(fresh); draw();
  // live odometer and tank level
  let seen = '';
  const off = onChange(() => {
    const now = Math.round(odometer()) + '|' + Math.round((ha.num && ha.num('fuel_level')) ?? V.fuel);
    if (now === seen) return; seen = now;
    if (kind === 'fuel') q('#f-km').placeholder = Math.round(odometer()) + ' (aktuell)'; else figures();
  });
  return {
    hass: h => { hass = h; connect(h); },
    redraw: draw,
    stop: () => { subs.delete(fresh); off(); clearTimeout(armTimer); },
  };
}
