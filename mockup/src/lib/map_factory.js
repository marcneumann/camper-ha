import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/* Real map: OpenStreetMap tiles (dark via CSS filter), RainViewer radar, OSRM routing, Nominatim search.
   Needs internet in the browser. Past routes and the camper position are fake sample data. */
const CAMPER = [45.56, 5.79];
const PAST = [
  { name: 'Lyon → Lac Bleu', color: '#3fb6a8', pts: [[45.764, 4.836], CAMPER] },
  { name: 'Valence → Lyon', color: '#5aa0ff', pts: [[44.933, 4.892], [45.764, 4.836]] },
  { name: 'Montélimar → Valence', color: '#ffb35c', pts: [[44.558, 4.75], [44.933, 4.892]] },
];
export function createMap(root) {
const $ = s => root.querySelector(s);
let map, inited = false;
const grp = { past: L.layerGroup(), next: L.layerGroup(), rain: L.layerGroup() };
let radarLayer = null, radarOn = true;
const mode = { past: true, next: false, rain: false };

const lonlat = p => `${p[1]},${p[0]}`;
async function osrm(pts) {
  try {
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${pts.map(lonlat).join(';')}?overview=simplified&geometries=geojson`);
    const j = await r.json(); const rt = j.routes[0];
    return { line: rt.geometry.coordinates.map(c => [c[1], c[0]]), km: rt.distance / 1000, min: rt.duration / 60 };
  } catch (e) { return { line: pts, km: null, min: null, fallback: true }; }
}
function note(txt) { $('#mapnote').textContent = txt; }

async function loadPast() {
  for (const t of PAST) {
    const r = await osrm(t.pts);
    L.polyline(r.line, { color: t.color, weight: 4, opacity: .9 }).bindTooltip(t.name + (r.km ? ` · ${Math.round(r.km)} km` : '')).addTo(grp.past);
    L.circleMarker(t.pts[0], { radius: 5, color: t.color, fillOpacity: 1 }).addTo(grp.past);
  }
}
async function radar() {
  try {
    const j = await (await fetch('https://api.rainviewer.com/public/weather-maps.json')).json();
    const f = j.radar.past[j.radar.past.length - 1];
    radarLayer = L.tileLayer(`${j.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`, { pane: 'radar', opacity: .7, maxNativeZoom: 7, maxZoom: 18, attribution: 'Radar: <a href="https://www.rainviewer.com">RainViewer</a>' });
    if (radarOn) radarLayer.addTo(map);
  } catch (e) { note('OpenStreetMap · Radar nicht verfügbar'); }
}
async function route(name) {
  note('searching…');
  let dest = [45.899, 6.129], label = 'Annecy';
  try {
    const g = await (await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(name)}`)).json();
    if (g[0]) { dest = [+g[0].lat, +g[0].lon]; label = g[0].display_name.split(',').slice(0, 2).join(','); }
  } catch (e) { /* use default */ }
  const r = await osrm([CAMPER, dest]);
  grp.next.clearLayers();
  L.polyline(r.line, { color: '#ffd166', weight: 5, dashArray: '10 8' }).addTo(grp.next);
  L.marker(dest, { icon: L.divIcon({ className: '', html: '<div class="mk" style="background:#ffd166"></div>', iconSize: [14, 14] }) }).bindTooltip(label).addTo(grp.next);
  const kv = $('#routekv'); const km = r.km ? Math.round(r.km) + ' km' : 'k. A. (offline)', t = r.min ? Math.floor(r.min / 60) + ' Std ' + String(Math.round(r.min % 60)).padStart(2, '0') : 'k. A.';
  kv.innerHTML = `<span>Entfernung</span><span>${km}</span><span>Fahrzeit</span><span>${t}</span><span>Diesel nötig?</span><span>${r.km && r.km > 480 ? 'Ja, unterwegs tanken' : 'Nein (Reichweite 520 km)'}</span>`;
  setMode('next', true); map.fitBounds(L.latLngBounds(r.line).pad(0.15)); note('OpenStreetMap · Live-Regenradar');
}
async function dodge() {
  const h = +$('#drive').value, dry = [CAMPER[0] - 0.2 * h, CAMPER[1] + 0.28 * h];
  grp.rain.clearLayers();
  L.circle(CAMPER, { radius: h * 70000, color: '#4aa8ff', weight: 1, fillOpacity: .05, dashArray: '4 6' }).addTo(grp.rain);
  const r = await osrm([CAMPER, dry]);
  L.polyline(r.line, { color: '#6ddf8a', weight: 5, dashArray: '10 8' }).addTo(grp.rain);
  L.marker(dry, { icon: L.divIcon({ className: '', html: '<div class="mk" style="background:#6ddf8a"></div>', iconSize: [14, 14] }) }).bindTooltip('Trockener Ort (Beispielposition, Radar-Analyse folgt)').addTo(grp.rain);
  setMode('rain', true); map.fitBounds(L.latLngBounds([CAMPER, dry]).pad(0.5));
}
function setMode(m, only) {
  if (only) { Object.keys(mode).forEach(k => mode[k] = k === m); } else mode[m] = !mode[m];
  Object.keys(grp).forEach(k => mode[k] ? grp[k].addTo(map) : map.removeLayer(grp[k]));
  root.querySelectorAll('#mapmodes [data-m]').forEach(b => { if (b.dataset.m !== 'radar') b.classList.toggle('on', !!mode[b.dataset.m]); });
}

function initMap() {
  if (inited) { setTimeout(() => map.invalidateSize(), 50); return; }
  inited = true;
  map = L.map($('#map'), { zoomControl: true }).setView([45.3, 5.4], 8);
  map.createPane('radar').style.zIndex = 250;
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  L.marker(CAMPER, { icon: L.divIcon({ className: '', html: '<div class="mk" style="background:#3fb6a8"></div>', iconSize: [14, 14] }), zIndexOffset: 1000 }).bindTooltip('Camper · Camping Lac Bleu').addTo(map);
  grp.past.addTo(map); loadPast(); radar();
  root.querySelectorAll('#mapmodes [data-m]').forEach(b => b.onclick = () => {
    if (b.dataset.m === 'radar') { radarOn = !radarOn; b.classList.toggle('on', radarOn); if (radarLayer) radarOn ? radarLayer.addTo(map) : map.removeLayer(radarLayer); return; }
    if (b.dataset.m === 'next' && !grp.next.getLayers().length) { route($('#dest').value); return; }
    if (b.dataset.m === 'rain' && !grp.rain.getLayers().length) { dodge(); return; }
    setMode(b.dataset.m);
  });
  $('#setdest').onclick = () => route($('#dest').value);
  $('#dest').addEventListener('keydown', e => { if (e.key === 'Enter') route($('#dest').value); });
  $('#runbtn').onclick = dodge;
  $('#drive').oninput = e => $('#dv').textContent = e.target.value + ' Std';
  setTimeout(() => map.invalidateSize(), 100);
}
return initMap;
}
