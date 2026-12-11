// Shared definitions (positions in metres on the floor plan; x = rear→front, y = left→right side)
export const LIGHTS = [
  { id: 'kitchen', name: 'Küche', x: 2.65, y: 0.82, r: 1.2, w: 12 },
  { id: 'loungeMain', name: 'Sitzgruppe Decke', x: 4.45, y: 1.05, r: 1.6, w: 14 },
  { id: 'loungeRead', name: 'Sitzgruppe Leselicht', x: 3.75, y: 0.34, r: 0.9, w: 4 },
  { id: 'wardrobe', name: 'Kleiderschrank', x: 0.62, y: 1.0, r: 0.9, w: 5 },
  { id: 'garage', name: 'Garage (unter Schrank)', x: 0.55, y: 0.42, r: 0.9, w: 6 },
  { id: 'wc', name: 'WC-Raum', x: 1.55, y: 1.2, r: 0.8, w: 5 },
  { id: 'bedA', name: 'Nachttischlampe (hinten)', x: 3.5, y: 0.2, r: 0.7, w: 3 },
  { id: 'bedB', name: 'Nachttischlampe (vorne)', x: 5.3, y: 0.2, r: 0.7, w: 3 },
  { id: 'outside', name: 'Außenlicht', x: 3.75, y: 2.1, r: 1.0, w: 10, outside: true },
];
export const SENSORS = [
  { id: 'door', name: 'Aufbautür', kind: 'door' },
  { id: 'cabL', name: 'Fahrertür', kind: 'door' },
  { id: 'cabR', name: 'Beifahrertür', kind: 'door' },
  { id: 'wKitchen', name: 'Küchenfenster', kind: 'window' },
  { id: 'wLoungeL', name: 'Sitzgruppe Fenster (links)', kind: 'window' },
  { id: 'wLoungeR', name: 'Sitzgruppe Fenster (rechts)', kind: 'window' },
  { id: 'fanLid', name: 'WC-Dachlüfter Klappe', kind: 'hatch' },
];
