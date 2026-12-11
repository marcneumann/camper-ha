// Shared definitions (positions in metres on the floor plan; x = rear→front, y = left→right side)
export const LIGHTS = [
  { id: 'kitchen', name: 'Kitchen', x: 2.65, y: 0.82, r: 1.2, w: 12 },
  { id: 'loungeMain', name: 'Lounge ceiling', x: 4.45, y: 1.05, r: 1.6, w: 14 },
  { id: 'loungeRead', name: 'Lounge reading spot', x: 3.75, y: 0.34, r: 0.9, w: 4 },
  { id: 'wardrobe', name: 'Wardrobe', x: 0.62, y: 1.0, r: 0.9, w: 5 },
  { id: 'wc', name: 'WC room', x: 1.55, y: 1.2, r: 0.8, w: 5 },
  { id: 'bedA', name: 'Bedside lamp (rear)', x: 3.5, y: 0.2, r: 0.7, w: 3 },
  { id: 'bedB', name: 'Bedside lamp (front)', x: 5.3, y: 0.2, r: 0.7, w: 3 },
  { id: 'outside', name: 'Outside light', x: 3.75, y: 2.1, r: 1.0, w: 10, outside: true },
];
export const SENSORS = [
  { id: 'door', name: 'Habitation door', kind: 'door' },
  { id: 'cabL', name: 'Cab door (driver)', kind: 'door' },
  { id: 'cabR', name: 'Cab door (passenger)', kind: 'door' },
  { id: 'wKitchen', name: 'Kitchen window', kind: 'window' },
  { id: 'wLoungeL', name: 'Lounge window (left)', kind: 'window' },
  { id: 'wLoungeR', name: 'Lounge window (right)', kind: 'window' },
  { id: 'fanLid', name: 'WC roof fan lid', kind: 'hatch' },
];
