/* Definitions of the modular Lovelace cards (pure data, no DOM): type, title, options, markup.
   Used by the browser bundle (cards.js) and by build.mjs (to write the default Camper2 dashboard). */

import { FORM_TPL, STATS_TPL } from './fuel_tpl.js';

const o = (k, label, def = true) => ({ k, label, def });
const BUB = '<svg class="bubsvg" viewBox="-50 -50 100 100"><circle r="46" class="bubring"/><circle r="30" class="bubring thin"/><circle r="14" class="bubring thin"/><line x1="-46" x2="46" class="bubcross"/><line y1="-46" y2="46" class="bubcross"/><circle class="bubdot" r="9"/></svg>';
const SEG_UD = (key, up, down) => `<div class="seg" data-seg="${key}"><button class="btn" data-v="up">▲ ${up}</button><button class="btn" data-v="down">▼ ${down}</button></div>`;
const RNG = k => `<span class="rng" data-range="${k}"><button class="btn on" data-r="24h">24 Std</button><button class="btn" data-r="7d">7 Tage</button></span>`;
const SCENE = (k, c, t) => `<button class="btn scene" data-opt="${k}" data-scene="${k}" style="--c:${c}"><i></i>${t}</button>`;
const SCENES = [['welcome', '#ffd9a0', 'Willkommen'], ['cosy', '#ff9a4a', 'Gemütlich'], ['reading', '#fff1d8', 'Lesen'], ['movie', '#7b8cff', 'Film'], ['goodnight', '#ff5a3a', 'Gute Nacht'], ['off', '#445', 'Alles aus']];
const TILE = (key, label, color, extra = '') => `<div class="ltile" data-opt="${key}" data-live="${key}"><i class="dot" style="background:var(${color})"></i><div><span>${label}</span><b></b></div><div class="bar"><i style="width:0;background:var(${color})"></i></div><small></small></div>`;
const TANK = (key, label, color) => `<div class="tank" data-opt="${key}" data-tank="${key}"><div class="tankbox"><i style="height:0;background:var(${color})"></i></div><div><b style="font-size:22px"></b><div class="muted small"></div></div></div>`;
const WC_ROWS = `<div class="wcrows">
    <div class="wcrow"><div><small>BEUTEL ZULETZT GEWECHSELT</small><b data-bind="wcLiner"></b></div><button class="btn" data-wc="liner">Heute gewechselt</button></div>
    <div class="wcrow"><div><small>VERSIEGELUNGEN SEIT BEUTELWECHSEL</small><b data-bind="wcSeal"></b></div><button class="btn on" data-wc="seal">+ 1 Versiegelung</button></div>
    <div class="wcrow"><div><small>AKKU ZULETZT GELADEN</small><b data-bind="wcBatt"></b></div><button class="btn" data-wc="batt">Heute geladen</button></div></div>`;
const CONS = (opt, label, id, color, w, fixed) => `<div class="cons" data-opt="${opt}"><span>${label}</span><div class="bar"><i ${id ? `id="pw-${id}"` : ''} style="width:${fixed ? w[0] + '%' : '0%'};background:${color}"></i></div><span ${id ? `id="pw-${id}-w"` : ''}>${fixed ? w[1] : '0 W'}</span></div>`;

export const NAV = { base: '/camper-2', views: { overview: 'uebersicht', cabin: 'kabine', power: 'strom', water: 'fuellstaende', climate: 'klima', trips: 'reisen' } };

/* each card: key → { type, title, opts[], extra{}, cols (default grid width), links?, noTitle?, tpl(cfg) → inner html (inside .card) } */
export const CARDS = {
  plan: {
    type: 'camper-plan-card', title: 'Physische Übersicht', desc: 'Grundriss des Challenger 260 mit Lichtern, Schlössern, Fenstern, Füllständen und Temperaturen', cols: 12, links: true, noTitle: true, plan: true,
    opts: [o('temp_in', 'Innentemperatur'), o('temp_out', 'Außentemperatur'), o('temp_fridge', 'Kühlschrank-Temperatur'), o('solar', 'Solarleistung'), o('shore', 'Landstrom-Stecker'), o('tanks', 'Füllstandsbalken (Frisch, Grau, Gas, Akku)'), o('furniture', 'Bett- und Tisch-Tasten unter dem Plan', false)],
    tpl: () => `<div id="plan"><svg id="planSvg" viewBox="-150 0 1150 470" role="img" aria-label="Challenger 260 Grundriss"></svg>
      <div class="toolbar" data-opt="furniture"><div class="grp">Bett ${SEG_UD('bed', 'Hoch', 'Runter')}</div><div class="grp">Tisch ${SEG_UD('table', 'Hoch', 'Runter')}</div></div></div><div id="tip"></div>`,
    after: `<div id="wcdlg" class="sheetwrap"><div class="sheet"><div class="sheethead"><div><small>WC-RAUM</small><b>Toilette</b></div><button class="btn" id="wc-close">Fertig</button></div>${WC_ROWS}</div></div>
      <div id="fandlg" class="sheetwrap"><div class="sheet"><div class="sheethead"><div><small>WC-RAUM</small><b>Dachlüfter</b></div><button class="btn" id="fan-close">Fertig</button></div>
        <div class="bigpct" id="fanPctTxt">Aus</div><input type="range" id="fanPct" min="10" max="100" step="10" value="40"><div class="rangelbl"><span>10 %</span><span>Drehzahl</span><span>100 %</span></div>
        <div class="seg wide" data-seg="fanMode"><button class="btn" data-v="off">Aus</button><button class="btn" data-v="in">Zu</button><button class="btn" data-v="out">Ab</button><button class="btn" data-v="auto">Auto</button></div>
        <div class="small muted" style="margin-top:10px">Zu saugt Frischluft ins Fahrzeug, Ab bläst verbrauchte Luft nach draußen, Auto folgt der Temperatur.</div></div></div>`,
  },
  scenes: {
    type: 'camper-scenes-card', title: 'Lichtszenen', desc: 'Lichtszenen per Tipp: Willkommen, Gemütlich, Lesen, Film, Gute Nacht, Alles aus', cols: 6,
    opts: SCENES.map(([k, , t]) => o(k, 'Szene „' + t + '“')),
    tpl: () => `<div class="scenes">${SCENES.map(s => SCENE(...s)).join('')}</div>`,
  },
  quick: {
    type: 'camper-quick-card', title: 'Schnellzugriff', desc: 'Heizung, Dachlüfter, Wasserpumpe, Türschlösser, Landstrom sowie Bett und Tisch', cols: 6,
    opts: [o('heater', 'Heizung'), o('fan', 'Dachlüfter'), o('pump', 'Wasserpumpe'), o('lock_back', 'Hecktür-Schloss'), o('lock_cab', 'Fahrerhaus-Schloss'), o('shore', 'Landstrom'), o('bed', 'Hubbett'), o('table', 'Tisch')],
    tpl: () => `<div class="stack">
      <button class="btn tgl" data-opt="heater" data-tgl="heater">🔥 Heizung <span class="muted small" data-bind="heatLabel"></span><span class="sw"></span></button>
      <button class="btn tgl" data-opt="fan" data-tgl="fan">🌀 Dachlüfter <span class="muted small" data-bind="fanLabel"></span><span class="sw"></span></button>
      <button class="btn tgl" data-opt="pump" data-tgl="pump">🚰 Wasserpumpe <span class="sw"></span></button>
      <div class="two"><button class="btn tgl" data-opt="lock_back" data-tgl="lockBack">🚪 Hecktür<span class="sw"></span></button><button class="btn tgl" data-opt="lock_cab" data-tgl="lockCab">🚘 Fahrerhaus<span class="sw"></span></button></div>
      <button class="btn tgl" data-opt="shore" data-tgl="shore">🔌 Landstrom <span class="muted small" data-bind="shoreRow"></span><span class="sw"></span></button>
      <div class="frow" data-opt="bed"><span>Hubbett</span>${SEG_UD('bed', 'Heben', 'Senken')}</div>
      <div class="frow" data-opt="table"><span>Tisch</span>${SEG_UD('table', 'Heben', 'Senken')}</div></div>`,
  },
  level: {
    type: 'camper-level-card', title: 'Waage', desc: 'Wasserwaage: Neigung des Fahrzeugs mit Hinweis, welche Räder angehoben werden müssen', cols: 6,
    opts: [o('values', 'Neigung in Grad (Nicken und Rollen)'), o('advice', 'Hinweis zum Ausgleichen')],
    head: '<span class="muted" data-bind="tiltState"></span>',
    tpl: () => `<div class="levelbig"><div class="bub big">${BUB}</div><div class="levelinfo">
      <div class="kv" data-opt="values"><span>Nicken (Front)</span><b data-bind="tiltPitch"></b><span>Rollen (Seite)</span><b data-bind="tiltRoll"></b></div>
      <div class="callout lvladvice" data-opt="advice" data-bind="tiltAdvice"></div></div></div>`,
  },
  vehicle: {
    type: 'camper-vehicle-card', title: 'Fahrzeug', desc: 'Dieselstand, Reichweite, Kilometerstand und Starterbatterie', cols: 6,
    opts: [o('fuel', 'Dieselstand'), o('range', 'Reichweite'), o('odo', 'Kilometerstand'), o('startv', 'Starterbatterie')],
    tpl: () => `<div class="vlist"><div class="vrow" data-opt="fuel"><span>Diesel</span><b data-bind="fuelPct"></b></div><div class="vrow" data-opt="range"><span>Reichweite</span><b data-bind="fuelRange"></b></div>
      <div class="vrow" data-opt="odo"><span>Kilometerstand</span><b data-bind="odoTxt"></b></div><div class="vrow" data-opt="startv"><span>Starterbatterie</span><b data-bind="startV"></b></div></div>`,
  },
  weather: {
    type: 'camper-weather-card', title: 'Wetter', desc: 'Aktuelles Wetter und Vorschau aus einer Wetter-Entität von Home Assistant', cols: 6,
    opts: [o('wind', 'Wind'), o('humidity', 'Luftfeuchte'), o('tomorrow', 'Vorschau für morgen')], extra: { entity: '' },
    tpl: () => `<div class="wxnow"><span class="wxico" id="wx-i">☁</span><div><b id="wx-t">–</b><span class="muted" id="wx-c"></span></div></div>
      <div class="vlist"><div class="vrow" data-opt="wind"><span>Wind</span><b id="wx-w">–</b></div><div class="vrow" data-opt="humidity"><span>Luftfeuchte</span><b id="wx-h">–</b></div><div class="vrow" data-opt="tomorrow"><span>Morgen</span><b id="wx-m">–</b></div></div>
      <div class="msub muted small" id="wx-src"></div>`,
  },
  gauges: {
    type: 'camper-gauges-card', title: 'Anzeigen', desc: 'Frischwasser, Grauwasser, Gas, Aufbaubatterie, Solar und Diesel; ein Tipp öffnet die passende Seite', cols: 12, links: true, noTitle: true,
    opts: [o('fresh', 'Frischwasser'), o('grey', 'Grauwasser'), o('gas', 'Gas'), o('batt', 'Aufbaubatterie'), o('solar', 'Solar'), o('fuel', 'Diesel', false)],
    tpl: () => `<div class="gauges">${TILE('fresh', 'Frischwasser', '--water')}${TILE('grey', 'Grauwasser', '--grey')}${TILE('gas', 'Gas 1 × 11 kg', '--gas')}${TILE('batt', 'Aufbaubatterie', '--bat')}${TILE('solar', 'Solar', '--sun')}${TILE('fuel', 'Diesel', '--gas')}</div>`,
  },

  lights: {
    type: 'camper-lights-card', title: 'Lichter', desc: 'Alle Lichter einzeln schalten und dimmen, optional mit Szenen', cols: 6,
    opts: [o('scenes', 'Szenen-Tasten über der Liste')], head: '<button class="btn" id="alloff">Alles aus</button>',
    tpl: () => `<div class="scenes six" data-opt="scenes">${SCENES.map(s => SCENE(s[0], s[1], s[2]).replace(' data-opt="' + s[0] + '"', '')).join('')}</div><div id="lightlist"></div>`,
  },
  security: {
    type: 'camper-security-card', title: 'Sicherheit', desc: 'Türschlösser, offene Türen und Fenster', cols: 6,
    opts: [o('lock_all', 'Taste „Alle ver-/entriegeln“'), o('locks', 'Schloss-Schalter Hecktür und Fahrerhaus'), o('sensors', 'Liste der Türen und Fenster')], head: '<button class="btn" data-opt="lock_all" data-tgl="locked">Alle ver-/entriegeln</button>',
    tpl: () => `<div class="two" data-opt="locks" style="margin-bottom:10px"><button class="btn tgl" data-tgl="lockBack">🚪 Hecktür-Schloss<span class="sw"></span></button><button class="btn tgl" data-tgl="lockCab">🚘 Fahrerhaus-Schloss<span class="sw"></span></button></div>
      <div id="seclist" data-opt="sensors"></div><div id="secwarn" class="callout" style="display:none;margin-top:8px"></div>`,
  },

  powertiles: {
    type: 'camper-powertiles-card', title: 'Strom', desc: 'Batterie, Ladeleistung, Verbrauch und Restzeit bis voll', cols: 12, noTitle: true,
    opts: [o('batt', 'Batterie'), o('charge', 'Ladeleistung'), o('usage', 'Verbrauch'), o('full', 'Voll in')],
    tpl: () => `<div class="gauges">
      <div class="tile" data-opt="batt"><span>Batterie</span><b><span data-bind="battPct"></span> <small class="muted" data-bind="battV"></small></b></div>
      <div class="tile" data-opt="charge"><span>Ladeleistung</span><b class="pos" data-bind="chargeW"></b></div>
      <div class="tile" data-opt="usage"><span>Verbrauch</span><b class="neg" data-bind="usageNeg"></b></div>
      <div class="tile" data-opt="full"><span>Voll in</span><b data-bind="fullIn"></b></div></div>`,
  },
  powerchart: {
    type: 'camper-powerchart-card', title: 'Leistung im Zeitverlauf', desc: 'Solar, Lichtmaschine und Verbrauch über 24 Stunden oder 7 Tage, optional mit Batterieladezustand', cols: 12,
    opts: [o('soc', 'Ladezustand der Batterie darunter')], extra: { height: 230 }, head: RNG('power'),
    tpl: cfg => `<div class="legend" id="lg-power"></div><div class="chart" id="ch-power" data-h="${cfg.height || 230}"></div>
      <div data-opt="soc" style="margin-top:10px"><div class="subh">Ladezustand der Batterie ${RNG('soc')}</div><div class="chart" id="ch-soc" data-h="120"></div></div>`,
  },
  sources: {
    type: 'camper-sources-card', title: 'Ladequellen und Verbraucher', desc: 'Woher kommt der Strom, wer verbraucht ihn', cols: 6,
    opts: [o('sources', 'Ladequellen'), o('lights', 'Verbraucher: Lichter'), o('fridge', 'Verbraucher: Kühlschrank'), o('pi', 'Verbraucher: Pi + Router'), o('heater', 'Verbraucher: Webasto'), o('fan', 'Verbraucher: Dachlüfter'), o('pump', 'Verbraucher: Wasserpumpe')],
    tpl: () => `<div class="kv" data-opt="sources"><span>☀ Solar-MPPT (3 × 100 W)</span><span class="pos" data-bind="solarW"></span><span>🚗 Lichtmaschine (B2B 30 A)</span><span class="muted">Leerlauf</span><span>🔌 Landstrom-Lader</span><span data-bind="shoreRow"></span></div>
      <div class="subh">Wer braucht den Strom</div>${CONS('fridge', 'Kühlschrank', '', '#3fb6a8', [42, '48 W'], 1)}${CONS('pi', 'Pi + Router', '', '#5aa0ff', [24, '16 W'], 1)}${CONS('lights', 'Lichter', 'lights', '#ffd166')}
      ${CONS('heater', 'Webasto', 'heat', '#ff9f43')}${CONS('fan', 'Dachlüfter', 'fan', '#8fb4e6')}${CONS('pump', 'Wasserpumpe', 'pump', '#4aa8ff')}`,
  },

  tanks: {
    type: 'camper-tanks-card', title: 'Tanks', desc: 'Frischwasser, Grauwasser und Gas als Tankanzeige', cols: 6,
    opts: [o('fresh', 'Frischwasser'), o('grey', 'Grauwasser'), o('gas', 'Gas')],
    tpl: () => `<div class="tanks">${TANK('fresh', 'Frisch', '--water')}${TANK('grey', 'Grau', '--grey')}${TANK('gas', 'Gas', '--gas')}</div>`,
  },
  toilet: {
    type: 'camper-toilet-card', title: 'Toilette', desc: 'Beutelwechsel, Versiegelungen und Akkuladung der Toilette', cols: 6, opts: [],
    tpl: () => WC_ROWS,
  },
  valves: {
    type: 'camper-valves-card', title: 'Pumpe und Ventile', desc: 'Wasserpumpe und Ventile für Einlass und Ablass', cols: 6,
    opts: [o('pump', 'Wasserpumpe'), o('in', 'Frischwasser-Einlass'), o('fresh', 'Frischwassertank ablassen'), o('grey', 'Grauwasser-Ablass'), o('low', 'Tiefpunkt-Ablass (Frost)')],
    tpl: () => `<div class="stack" data-opt="pump"><button class="btn tgl" data-tgl="pump">🚰 Wasserpumpe <span class="sw"></span></button></div>
      ${[['in', 'Frischwasser-Einlass', 'valve_in', ''], ['fresh', 'Frischwassertank ablassen', 'valve_fresh', ' data-danger="1"'], ['grey', 'Grauwasser-Ablass', 'valve_grey', ' data-danger="1"'], ['low', 'Tiefpunkt-Ablass (Frost)', 'valve_low', ' data-danger="1"']]
        .map(([k, t, v, d]) => `<div class="valve" data-opt="${k}"><span>${t}</span><span><span class="st" data-valvest="${v}"></span> <button class="btn" data-valve="${v}"${d}>Umschalten</button></span></div>`).join('')}`,
  },
  waterchart: {
    type: 'camper-waterchart-card', title: 'Tankfüllstände im Zeitverlauf', desc: 'Frischwasser, Grauwasser und Gas über 24 Stunden oder 7 Tage', cols: 12, opts: [], extra: { height: 135 }, head: RNG('water'),
    tpl: cfg => `<div class="legend" id="lg-water"></div><div class="chart" id="ch-water" data-h="${cfg.height || 135}"></div>`,
  },

  heater: {
    type: 'camper-heater-card', title: 'Webasto-Heizung', desc: 'Zieltemperatur, Heizen/Lüften und Ein/Aus der Standheizung', cols: 6,
    opts: [o('mode', 'Heizen/Lüften-Umschalter'), o('power', 'Ein/Aus-Schalter'), o('state', 'Zustandstext')], head: '<span class="muted" data-bind="heatLabel"></span>',
    tpl: () => `<div class="stepper"><button class="btn" id="heat-minus">−</button><div class="big" data-bind="heatSet"></div><button class="btn" id="heat-plus">+</button></div>
      <div class="muted small" style="text-align:center;margin:2px 0 10px">Zieltemperatur · jetzt <span data-bind="tint"></span></div>
      <div class="seg" data-opt="mode" data-seg="heatMode" style="margin-bottom:8px"><button class="btn" data-v="heat">Heizen</button><button class="btn" data-v="vent">Lüften</button></div>
      <button class="btn tgl" data-opt="power" data-tgl="heater">🔥 Heizung <span class="sw"></span></button><div class="small muted" data-opt="state" style="margin-top:8px" data-bind="webState"></div>`,
  },
  fan: {
    type: 'camper-fan-card', title: 'Dachlüfter (WC-Raum)', desc: 'Betriebsart und Drehzahl des Dachlüfters', cols: 6,
    opts: [o('hint', 'Hinweistext zur Automatik')], head: '<span class="muted" data-bind="fanLabel"></span>',
    tpl: () => `<div class="seg" data-seg="fanMode"><button class="btn" data-v="off">Aus</button><button class="btn" data-v="in">Zuluft</button><button class="btn" data-v="out">Abluft</button><button class="btn" data-v="auto">Auto</button></div>
      <div class="small muted" style="margin-top:12px">Drehzahl <b data-bind="fanSpeed"></b></div><input type="range" id="fanSpeed" min="1" max="10" value="4">
      <div class="small muted" data-opt="hint" style="margin-top:8px">Auto: Abluft bei Innentemperatur &gt; 26 °C; Klappe schließt bei Regen.</div>`,
  },
  climate: {
    type: 'camper-climate-card', title: 'Temperaturen jetzt', desc: 'Innen-, Außen- und Kühlschranktemperatur', cols: 6,
    opts: [o('inside', 'Innen'), o('outside', 'Außen'), o('fridge', 'Kühlschrank')],
    tpl: () => `<div class="vlist"><div class="vrow" data-opt="inside"><span>Innen</span><b data-bind="tint"></b></div><div class="vrow" data-opt="outside"><span>Außen</span><b data-bind="text"></b></div><div class="vrow" data-opt="fridge"><span>Kühlschrank</span><b data-bind="tfridge"></b></div></div>`,
  },
  tempchart: {
    type: 'camper-tempchart-card', title: 'Temperaturen', desc: 'Innen, Außen, Kühlschrank und Heizungs-Ziel über 24 Stunden oder 7 Tage', cols: 12, opts: [], extra: { height: 160 }, head: RNG('climate'),
    tpl: cfg => `<div class="legend" id="lg-climate"></div><div class="chart" id="ch-climate" data-h="${cfg.height || 160}"></div>`,
  },

  map: {
    type: 'camper-map-card', title: 'Karte und Reiseplanung', desc: 'OpenStreetMap mit Regenradar, früheren Routen, Zielsuche und „Dem Regen davonfahren“', cols: 12,
    opts: [o('modes', 'Tasten für Routen, Ziel, Regen und Radar'), o('route', 'Zielsuche mit Entfernung und Fahrzeit'), o('rain', 'Dem Regen davonfahren')], extra: { height: 420 }, head: '<span class="muted" style="text-transform:none;letter-spacing:0" id="mapnote">OpenStreetMap · Live-Regenradar</span>',
    tpl: cfg => `<div class="seg" data-opt="modes" style="margin-bottom:8px" id="mapmodes"><button class="btn on" data-m="past">Frühere Routen</button><button class="btn" data-m="next">Nächstes Ziel</button><button class="btn" data-m="rain">Regen ausweichen</button><button class="btn on" data-m="radar" style="margin-left:10px">🌧 Radar</button></div>
      <div id="map" style="height:${+cfg.height || 420}px"></div>
      <div class="mapplan"><div data-opt="route"><div class="subh">Nächstes Ziel planen</div><input type="text" id="dest" value="Annecy"><div class="kv" style="margin:8px 0" id="routekv"><span>Entfernung</span><span>—</span><span>Fahrzeit</span><span>—</span><span>Diesel nötig?</span><span>Nein (Reichweite 416 km)</span></div><button class="btn on" id="setdest">Suchen &amp; Route</button></div>
      <div data-opt="rain"><div class="subh">Dem Regen davonfahren</div><div class="muted small">Findet den nächsten trockenen Ort innerhalb deiner Fahrzeit (nutzt das Radar).</div>
        <label class="small muted">Max. Fahrt: <b id="dv" style="color:var(--text)">2 Std</b></label><input type="range" id="drive" min="1" max="5" step="0.5" value="2"><button class="btn" id="runbtn" style="background:#16324d;border-color:var(--water)">☔ Trockenen Ort finden</button></div></div>`,
  },
  fuel: {
    type: 'camper-fuel-card', title: 'Tanken', desc: 'Tankungen erfassen: Datum, Kilometerstand, Liter und Preis', cols: 12, rows: 8, fuel: true,
    opts: [o('list', 'Liste der letzten Tankungen')], tpl: () => FORM_TPL,
  },
  fuelstats: {
    type: 'camper-fuelstats-card', title: 'Spritkosten und Verbrauch', desc: 'Durchschnittsverbrauch, Ausgaben, Preisverlauf und Tripkosten aus dem Tankbuch', cols: 12, rows: 8, fuel: true, extra: { tank: 65 },
    opts: [o('figures', 'Kennzahlen'), o('charts', 'Diagramme'), o('trip', 'Tripkosten')], tpl: () => STATS_TPL,
  },
  trips: {
    type: 'camper-trips-card', title: 'Frühere Fahrten', desc: 'Liste der letzten Fahrten (Beispieldaten)', cols: 6, opts: [],
    tpl: () => `<table><tr><th>Datum</th><th>Route</th><th>km</th></tr><tr><td>Heute</td><td>Lyon → Lac Bleu</td><td>312</td></tr><tr><td>Mi</td><td>Valence → Lyon</td><td>104</td></tr><tr><td>Mo</td><td>Montélimar → Valence</td><td>86</td></tr></table>`,
  },
};

export const LABELS = { title: 'Titel (leer = Standard)', hide_title: 'Titel ausblenden', base_path: 'Pfad des Dashboards (für Verweise auf andere Seiten)', entity: 'Wetter-Entität (leer = erste gefundene)', height: 'Höhe in Pixeln', tank: 'Tankgröße in Litern' };
export const defaultsOf = def => ({ title: '', hide_title: !!def.noTitle, ...(def.links ? { base_path: NAV.base } : {}), ...(def.extra || {}), ...Object.fromEntries(def.opts.map(x => [x.k, x.def])) });
