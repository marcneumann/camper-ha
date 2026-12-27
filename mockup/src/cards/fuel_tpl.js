/* markup of the two fuel log cards (pure data, also imported by build.mjs via defs.js) */
export const FORM_TPL = `<div class="fform">
  <label>Datum<input type="date" id="f-date"></label>
  <label>Kilometerstand<input type="text" id="f-km" inputmode="numeric"></label>
  <label>Liter<input type="text" id="f-liters" inputmode="decimal" placeholder="z. B. 62,4"></label>
  <label>Währung<select id="f-cur"></select></label>
  <label>Preis (gesamt oder pro Liter)<input type="text" id="f-price" inputmode="decimal" placeholder="z. B. 1,789"></label>
  <label id="f-chfbox" hidden>Laut Revolut in CHF (gesamt)<input type="text" id="f-chf" inputmode="decimal" placeholder="leer = EZB-Kurs"></label>
</div>
<div class="fhint"><span id="f-hint"></span><button class="btn" id="f-mode" hidden></button></div>
<button class="btn tgl" id="f-full">Volltank <span class="sw"></span></button>
<div class="two" style="margin-top:8px"><button class="btn on" id="f-save">Tankung speichern</button><button class="btn" id="f-cancel" hidden>Abbrechen</button></div>
<div data-opt="list"><div class="subh">Letzte Tankungen <button class="btn" id="f-csv">CSV</button></div><div id="f-list"></div></div>`;

export const STATS_TPL = `<div id="s-empty" class="muted small"></div>
<div id="s-body">
  <div class="fstats" data-opt="figures" id="s-figures"></div>
  <div data-opt="charts"><div class="subh">Verbrauch je Volltankung (l/100 km)</div><div id="s-cons"></div><div class="subh">Preis pro Liter</div><div id="s-ppl"></div></div>
  <div data-opt="trip"><div class="subh">Tripkosten</div>
    <div class="fform three"><label>Von<input type="date" id="t-from"></label><label>Bis<input type="date" id="t-to"></label><label>Personen<input type="number" id="t-pers" min="1" max="9" value="1"></label></div>
    <div id="t-out" class="kv" style="margin-top:8px"></div></div>
</div>`;
