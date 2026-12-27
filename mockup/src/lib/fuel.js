/* Fuel log calculations (pure functions, no DOM, no Home Assistant).
   entry = { id, date: 'YYYY-MM-DD', km, liters, total, full, currency, amount, rate, src }
   `total` is always CHF (all statistics use it); `amount` is what was paid in `currency`,
   `rate` = CHF per 1 unit, `src` = 'chf' | 'revolut' (CHF debit typed in) | 'ezb' (ECB reference rate) */

/** Per currency: values up to this are read as a price per litre, larger ones as the total of the fill. */
export const CURRENCIES = {
  CHF: 4, EUR: 4, GBP: 4, USD: 4, DKK: 30, SEK: 40, NOK: 40, PLN: 14, CZK: 80, HUF: 1200, RON: 15, ISK: 600, TRY: 120,
  BAM: 5, RSD: 400, ALL: 400, MKD: 200, MAD: 25,
};
/** no ECB reference rate: the CHF amount has to be typed in */
export const NO_ECB = ['BAM', 'RSD', 'ALL', 'MKD', 'MAD'];
export const cents = v => Math.round(v * 100) / 100;

/** "1.234,56", "1,789", "82.5" or "48.213" (km) → number; NaN if unreadable */
export function num(s, integer = false) {
  let t = String(s ?? '').trim().replace(/[\s'€]/g, '');
  if (!t) return NaN;
  if (integer) t = t.replace(/[.,](?=\d{3}(\D|$))/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  return /^\d*\.?\d+$/.test(t) ? +t : NaN;
}

export function price(value, liters, mode = 'auto', currency = 'CHF') {
  const m = mode === 'auto' ? (value <= CURRENCIES[currency] ? 'ppl' : 'total') : mode;
  const total = m === 'ppl' ? value * liters : value;
  return { mode: m, total: cents(total), ppl: total / liters };
}

export const sortEntries = es => [...es].sort((a, b) => a.km - b.km || a.date.localeCompare(b.date));

/** odometer and date must rise together; returns a message or '' */
export function check(entries, e) {
  for (const o of entries) {
    if (o.id === e.id) continue;
    if (o.km === e.km) return `Bei ${e.km} km gibt es schon einen Eintrag (${o.date}).`;
    if ((o.date < e.date && o.km > e.km) || (o.date > e.date && o.km < e.km)) return `Kilometerstand passt nicht zum Datum: am ${o.date} waren es ${o.km} km.`;
  }
  return '';
}

/** full-to-full method: everything filled after one full tank up to the next one was used in between */
export function segments(entries) {
  const out = [];
  let start = null, liters = 0, cost = 0;
  for (const e of sortEntries(entries)) {
    if (start) { liters += e.liters; cost += e.total; }
    if (e.full === false) continue;
    if (start && e.km > start.km) out.push({ date: e.date, km: e.km - start.km, liters, cost, per100: liters / (e.km - start.km) * 100 });
    start = e; liters = 0; cost = 0;
  }
  return out;
}

const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
export const dayNo = d => Math.round(Date.parse(d + 'T00:00:00Z') / 864e5);

export function stats(entries) {
  const es = sortEntries(entries), n = es.length;
  if (!n) return { count: 0, segments: [] };
  const segs = segments(es), liters = sum(es, e => e.liters), total = sum(es, e => e.total);
  const sk = sum(segs, s => s.km), ppls = es.map(e => e.total / e.liters);
  const days = dayNo(es[n - 1].date) - dayNo(es[0].date);
  return {
    count: n, liters, total, segments: segs,
    ppl: total / liters, pplMin: Math.min(...ppls), pplMax: Math.max(...ppls), pplLast: ppls[n - 1],
    per100: sk ? sum(segs, s => s.liters) / sk * 100 : null,
    costPerKm: sk ? sum(segs, s => s.cost) / sk : null,
    perFill: total / n,
    // monthly figures need some weeks of data; the first fill pays for driving before the log starts
    perMonth: days >= 21 ? (total - es[0].total) / days * 30.44 : null,
    kmPerMonth: days >= 21 ? (es[n - 1].km - es[0].km) / days * 30.44 : null,
    best: segs.length ? Math.min(...segs.map(s => s.per100)) : null,
    worst: segs.length ? Math.max(...segs.map(s => s.per100)) : null,
  };
}

/** odometer on a day, interpolated between known points; side 'from' = start of the day, 'to' = end */
function kmAt(points, date, side) {
  const same = points.filter(p => p.date === date);
  if (same.length) return (side === 'from' ? Math.min : Math.max)(...same.map(p => p.km));
  const before = points.filter(p => p.date < date).pop(), after = points.find(p => p.date > date);
  if (!before) return points[0].km;
  if (!after) return before.km;
  return before.km + (after.km - before.km) * (dayNo(date) - dayNo(before.date)) / (dayNo(after.date) - dayNo(before.date));
}

/** a live odometer further than this beyond the last logged fill does not belong to the log (or fills are missing) */
export const MAX_UNLOGGED_KM = 2000;

/** cost of the driving between two days; now = {date, km} of the live odometer (optional) */
export function trip(entries, from, to, now) {
  const s = stats(entries);
  if (s.costPerKm == null) return { error: 'Für die Tripkosten braucht es zwei Volltankungen.' };
  if (!from || !to || from > to) return { error: 'Bitte einen gültigen Zeitraum wählen.' };
  const points = sortEntries(entries).map(e => ({ date: e.date, km: e.km }));
  const last = points[points.length - 1];
  const gap = now ? now.km - last.km : 0;
  const off = gap > MAX_UNLOGGED_KM;
  if (now && !off && gap >= 0 && now.date >= last.date) points.push(now);
  const km = Math.round(kmAt(points, to, 'to') - kmAt(points, from, 'from'));
  const paid = entries.filter(e => e.date >= from && e.date <= to);
  return {
    km, cost: km * s.costPerKm, liters: km * s.per100 / 100,
    paid: sum(paid, e => e.total), fills: paid.length,
    partial: from < points[0].date || to > points[points.length - 1].date,
    ignoredOdometer: off ? now.km : null,
  };
}

export function toCsv(entries) {
  const d = v => String(v).replace('.', ',');
  return ['Datum;Kilometer;Liter;Gesamtpreis CHF;Preis pro Liter CHF;Volltank;Währung;Betrag;Kurs;Kursquelle', ...sortEntries(entries).map(e =>
    [e.date, e.km, d(e.liters), d(e.total.toFixed(2)), d((e.total / e.liters).toFixed(3)), e.full === false ? 'nein' : 'ja',
      e.currency || 'CHF', d((e.amount ?? e.total).toFixed(2)), d(e.rate || 1), e.src || 'chf'].join(';'))].join('\r\n');
}
