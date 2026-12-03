import type { BoxDef, LocationDef, PropDef, SignDef } from '../types';

/**
 * Train interiors you can walk around in during a ride. One generator, with
 * styles for the real rolling stock: Japanese commuter cars (long benches,
 * straps, LCDs above the doors), Shinkansen (3+2 rows), New York subway
 * (benches, poles), London Elizabeth line and Tube, Heathrow Express and AREX
 * express (2+2 rows), Seoul metro, and the JFK AirTrain (mostly standing,
 * luggage space). The windows show the scenery passing; the displays show the
 * next station.
 */
export type TrainStyle = 'coach' | 'nex' | 'skyliner' | 'rapit' | 'nankai' | 'osaka-metro' | 'citybus' | 'jp-commuter' | 'shinkansen' | 'nyc-subway' | 'tube' | 'elizabeth' | 'hex' | 'arex-express' | 'arex-allstop' | 'seoul-metro' | 'airtrain';

interface Spec {
  name: string; nameLocal?: string; length: number; width: number;
  seat: number; floor: number; wall: number; accent: number; band: number;
  layout: 'bench' | 'rows22' | 'rows32' | 'standing';
  straps?: boolean; doors: number; priority?: number; sign?: { text: string; sub: string; bg: string };
}

const SPECS: Record<TrainStyle, Spec> = {
  nex: { name: "Narita Express (N'EX)", nameLocal: '成田エクスプレス', length: 20, width: 3, seat: 0x991b1b, floor: 0x3f3f46, wall: 0xf4f4f5, accent: 0xdc2626, band: 0x111827, layout: 'rows22', doors: 1, sign: { text: 'Luggage racks', sub: 'Lock your suitcase in the rack', bg: '#991b1b' } },
  skyliner: { name: 'Keisei Skyliner', nameLocal: 'スカイライナー', length: 20, width: 3, seat: 0x1e3a8a, floor: 0x52525b, wall: 0xf1f5f9, accent: 0x2563eb, band: 0x1e3a8a, layout: 'rows22', doors: 1 },
  rapit: { name: 'Nankai rapi:t', nameLocal: 'ラピート', length: 20, width: 2.9, seat: 0x1e3a8a, floor: 0x4b5563, wall: 0xeef2f7, accent: 0x1d4ed8, band: 0x172554, layout: 'rows22', doors: 1, sign: { text: 'Reserved seats', sub: '全席指定 · check your car and seat', bg: '#172554' } },
  nankai: { name: 'Nankai Airport Express', nameLocal: '空港急行', length: 20, width: 2.9, seat: 0x0f766e, floor: 0x8d8f8c, wall: 0xeeeeea, accent: 0xf97316, band: 0x1d4ed8, layout: 'bench', straps: true, doors: 3, priority: 0x2563eb, sign: { text: 'Luggage space', sub: 'Keep suitcases clear of the doors', bg: '#1d4ed8' } },
  'osaka-metro': { name: 'Midōsuji Line', nameLocal: '御堂筋線', length: 18, width: 2.9, seat: 0xb91c1c, floor: 0x8d8f8c, wall: 0xeeeeea, accent: 0xe5171f, band: 0xe5171f, layout: 'bench', straps: true, doors: 4, priority: 0x2563eb, sign: { text: 'Priority seats', sub: '優先座席 · please give up your seat', bg: '#2563eb' } },
  citybus: { name: 'Kyoto City Bus 206', nameLocal: '市バス', length: 10, width: 2.5, seat: 0x166534, floor: 0x57534e, wall: 0xf5f5ef, accent: 0x16a34a, band: 0x166534, layout: 'rows22', straps: true, doors: 2, sign: { text: 'Pay when you get off', sub: '運賃は降りる時に · ¥230 flat fare', bg: '#166534' } },
  coach: { name: 'Airport Limousine Bus', nameLocal: 'リムジンバス', length: 11, width: 2.5, seat: 0x7c2d12, floor: 0x57534e, wall: 0xf5f5f4, accent: 0xf59e0b, band: 0xb45309, layout: 'rows22', doors: 1, sign: { text: 'Fasten your seat belt', sub: 'シートベルトをお締めください', bg: '#b45309' } },
  'jp-commuter': { name: 'Commuter train', nameLocal: '電車', length: 20, width: 3, seat: 0x9f1239, floor: 0x8d8f8c, wall: 0xeeeeea, accent: 0xf59e0b, band: 0xd6202b, layout: 'bench', straps: true, doors: 3, priority: 0x2563eb, sign: { text: 'Priority seats', sub: '優先席 · please give up your seat', bg: '#2563eb' } },
  shinkansen: { name: 'Shinkansen car', nameLocal: '新幹線', length: 24, width: 3.4, seat: 0x2f4a7a, floor: 0x7c8b97, wall: 0xf1f1ee, accent: 0xf59e0b, band: 0x1f4fa8, layout: 'rows32', doors: 1 },
  'nyc-subway': { name: 'Subway car', nameLocal: 'MTA', length: 18, width: 2.9, seat: 0x5b7fa6, floor: 0x6b6f72, wall: 0xdedfe0, accent: 0xee352e, band: 0x9ca3af, layout: 'bench', doors: 3, sign: { text: 'Courtesy counts', sub: 'Offer your seat to those in need', bg: '#334155' } },
  tube: { name: 'Tube carriage', nameLocal: 'Underground', length: 16, width: 2.6, seat: 0x2b4a9a, floor: 0x7a7a72, wall: 0xeae8e2, accent: 0x0098d4, band: 0xdc2626, layout: 'bench', doors: 2, sign: { text: 'Priority seat', sub: 'Please offer this seat', bg: '#dc2626' } },
  elizabeth: { name: 'Elizabeth line', nameLocal: 'TfL', length: 22, width: 3, seat: 0x6950a1, floor: 0x5f5f66, wall: 0xf0eff2, accent: 0x6950a1, band: 0x6950a1, layout: 'bench', doors: 3 },
  hex: { name: 'Heathrow Express', nameLocal: 'Standard class', length: 20, width: 3, seat: 0x4b2e83, floor: 0x55515f, wall: 0xeeebf3, accent: 0x7c3aed, band: 0x4b2e83, layout: 'rows22', doors: 2 },
  'arex-express': { name: 'AREX Express', nameLocal: '직통열차', length: 20, width: 3, seat: 0x0065b3, floor: 0x6b7280, wall: 0xeef3f8, accent: 0x0ea5e9, band: 0x0065b3, layout: 'rows22', doors: 2 },
  'arex-allstop': { name: 'AREX All-stop', nameLocal: '일반열차', length: 20, width: 3, seat: 0x0065b3, floor: 0x6b7280, wall: 0xeef3f8, accent: 0x0ea5e9, band: 0x0065b3, layout: 'bench', straps: true, doors: 3, priority: 0xdb2777, sign: { text: 'Pink seats', sub: '임산부 배려석 · for pregnant passengers', bg: '#db2777' } },
  'seoul-metro': { name: 'Seoul Metro', nameLocal: '지하철', length: 18, width: 3, seat: 0x2f6db3, floor: 0x6b7280, wall: 0xeef2f6, accent: 0x00a5de, band: 0x00a5de, layout: 'bench', straps: true, doors: 3, priority: 0xdb2777, sign: { text: 'Pink seats', sub: '임산부 배려석 · for pregnant passengers', bg: '#db2777' } },
  airtrain: { name: 'AirTrain JFK', nameLocal: 'Port Authority', length: 14, width: 2.8, seat: 0x475569, floor: 0x64748b, wall: 0xe5e7eb, accent: 0x1d4ed8, band: 0x1d4ed8, layout: 'standing', doors: 2, sign: { text: 'Luggage area', sub: 'Keep bags out of the doorways', bg: '#1d4ed8' } },
};

export function trainCar(style: TrainStyle): LocationDef {
  const s = SPECS[style];
  const L = s.length, W = s.width;
  // Inner wall surface: the location's perimeter walls are 0.3 m thick, centred on the edge.
  const hw = W / 2 - 0.15;
  const boxes: BoxDef[] = [];
  const props: PropDef[] = [];
  const signs: SignDef[] = [];
  // Doors: positions along the car, on both sides.
  const doorZ = Array.from({ length: s.doors }, (_, i) => (s.doors === 1 ? -L / 2 + 1.5 : -L / 2 + 2.5 + i * ((L - 5) / Math.max(1, s.doors - 1))));
  for (const z of doorZ) for (const sx of [-1, 1]) {
    boxes.push({ at: [sx * (hw - 0.03), 1.05, z], size: [0.06, 2.1, 1.3], color: 0xc8cdd1 });
    boxes.push({ at: [sx * (hw - 0.05), 1.35, z - 0.33], size: [0.04, 0.9, 0.5], color: 0x9fcde0 });
    boxes.push({ at: [sx * (hw - 0.05), 1.35, z + 0.33], size: [0.04, 0.9, 0.5], color: 0x9fcde0 });
    props.push({ kind: 'trainDisplay', at: [sx * (hw - 0.07), z], rotY: -sx * Math.PI / 2, accent: s.accent });
  }
  // Colour band along the walls.
  for (const sx of [-1, 1]) boxes.push({ at: [sx * (hw - 0.02), 0.95, 0], size: [0.03, 0.12, L - 0.4], color: s.band });
  // Windows and seats between the doors.
  const gaps: [number, number][] = [];
  let prev = -L / 2 + 0.3;
  for (const z of doorZ) { gaps.push([prev, z - 0.8]); prev = z + 0.8; }
  gaps.push([prev, L / 2 - 0.3]);
  for (const [a, b] of gaps) {
    const len = b - a;
    if (len < 0.8) continue;
    const mid = (a + b) / 2;
    for (const sx of [-1, 1]) props.push({ kind: 'trainWindow', at: [sx * (hw - 0.06), mid], rotY: -sx * Math.PI / 2, length: Math.min(len - 0.3, 6), width: 0.75 });
    if (s.layout === 'bench') {
      for (const sx of [-1, 1]) props.push({ kind: 'seats', text: 'bench', at: [sx * (hw - 0.3), mid], rotY: -sx * Math.PI / 2, length: len - 0.2, color: s.priority && a === gaps[0][0] ? s.priority : s.seat });
    }
    if (s.layout === 'rows22' || s.layout === 'rows32') {
      for (let z = a + 0.6; z < b - 0.4; z += 1.05) {
        props.push({ kind: 'seats', text: 'rows', count: s.layout === 'rows32' ? 3 : 2, at: [-hw + (s.layout === 'rows32' ? 0.95 : 0.7), z], color: s.seat });
        props.push({ kind: 'seats', text: 'rows', count: 2, at: [hw - 0.7, z], color: s.seat });
      }
    }
    if (s.layout === 'standing') for (const sx of [-1, 1]) props.push({ kind: 'seats', text: 'bench', at: [sx * (hw - 0.3), mid], rotY: -sx * Math.PI / 2, length: Math.min(1.5, len - 0.2), color: s.seat });
  }
  if (s.layout === 'bench' || s.layout === 'standing') for (const x of s.layout === 'standing' ? [0] : [-0.55, 0.55]) props.push({ kind: 'poles', text: s.straps ? 'straps' : 'poles', at: [x, 0], rotY: Math.PI / 2, length: L - 2, accent: s.accent });
  if (s.layout === 'standing') boxes.push({ at: [0, 0.4, L / 2 - 1.2], size: [2, 0.8, 1.2], color: 0x334155, solid: true });
  if (s.sign) signs.push({ at: [-hw + 0.05, 2.0, gaps[0][0] + 1.2], size: [1.6, 0.32], rotY: Math.PI / 2, text: s.sign.text, sub: s.sign.sub, bg: s.sign.bg, fg: '#ffffff' });
  // End walls with a gangway door.
  boxes.push({ at: [0, 1.05, -L / 2 + 0.05], size: [1, 2.1, 0.06], color: 0xb8bfc4 });
  boxes.push({ at: [0, 1.05, L / 2 - 0.05], size: [1, 2.1, 0.06], color: 0xb8bfc4 });
  const standing = Array.from({ length: Math.round(L / 3) }, (_, i) => ({ at: [i % 2 ? 0.3 : -0.3, -L / 2 + 2 + i * 2.6] as [number, number], heading: i % 2 ? 0 : Math.PI, shirt: [0x1f2937, 0x9f1239, 0xe2e8f0, 0x334155, 0x0e7490][i % 5] }));
  return {
    id: `train-${style}`, name: s.name, nameLocal: s.nameLocal, size: [W, L], floor: s.floor, wall: s.wall, ceiling: 2.35, ambient: 'subway',
    spawns: { door: { at: [0, doorZ[0] + 0.6], heading: 0 } },
    boxes, signs, props, interactables: [], standing,
  };
}
