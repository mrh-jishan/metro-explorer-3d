import type { BoxDef, LocationDef, SignDef } from '../types';
import { HND_BAG, HND_CURB, HND_IMM, HND_KEIKYU, HND_LOBBY, HND_MONORAIL } from './haneda';

/**
 * Tokyo arrival day. Layouts are simplified but follow the real flow:
 * Haneda T3 arrivals → ATM → moving walkway → Keikyu ticket machines → gates
 * → Platform 1 (for Shinagawa) → train → Shinjuku concourse → East Exit →
 * street → convenience store.
 */

const JR_GREEN = '#2e8b3d';
const sign = (at: SignDef['at'], text: string, sub?: string, o: Partial<SignDef> = {}): SignDef => ({ at, size: [3.4, 0.7], text, sub, bg: '#1d2a2f', fg: '#ffffff', ...o });

// ---------------------------------------------------------------- Shinjuku station (JR) concourse

const shinjukuBoxes: BoxDef[] = [
  // Exit gate line at x = -14 (flaps 4, 5, 6).
  { at: [-14, 1.5, -12], size: [0.4, 3, 12], color: 0xd1d5db, solid: true },
  { at: [-14, 1.5, 12], size: [0.4, 3, 12], color: 0xd1d5db, solid: true },
  { at: [-14, 0.5, -4], size: [1.6, 1, 0.3], color: 0x4b5563, solid: true },
  { at: [-14, 0.5, 4], size: [1.6, 1, 0.3], color: 0x4b5563, solid: true },
  { at: [-14, 0.45, -2], size: [0.15, 0.9, 3.6], color: 0x2e8b3d, solid: true },
  { at: [-14, 0.45, 2], size: [0.15, 0.9, 3.6], color: 0x2e8b3d, solid: true },
  { at: [-14, 0.5, 0], size: [1.6, 1, 0.3], color: 0x4b5563, solid: true },
  // Pillars
  ...[-4, 6, 16].flatMap((x) => [-8, 8].map((z) => ({ at: [x, 2.5, z], size: [0.9, 5, 0.9], color: 0xe2e5e4, solid: true } as BoxDef))),
  // Kiosk
  { at: [8, 1, 0], size: [3, 2, 2], color: 0x16a34a, solid: true },
  // Fare adjustment machine (精算機) beside the gates, on the platform side.
  { at: [-15.2, 0.9, -7.2], size: [0.9, 1.8, 1.3], color: 0xfde68a, solid: true },
  { at: [-15.66, 1.2, -7.2], size: [0.04, 0.6, 0.9], color: 0x0f766e, emissive: 0x053b37 },
  // Exit doorways (dark openings) on the north, south and east walls.
  { at: [20, 1.6, -17.85], size: [6, 3.2, 0.2], color: 0x1f2937 },
  { at: [20, 1.6, 17.85], size: [6, 3.2, 0.2], color: 0x1f2937 },
  { at: [29.85, 1.6, 0], size: [0.2, 3.2, 6], color: 0x1f2937 },
];

export const SHINJUKU: LocationDef = {
  id: 'shinjuku',
  name: 'Shinjuku Station',
  nameLocal: '新宿駅',
  size: [60, 36],
  floor: 0xcfcac0,
  wall: 0xeceeed,
  ceiling: 5,
  ambient: 'station',
  announce: [
    { text: '新宿、新宿です。お忘れ物のないよう、ご注意ください。', lang: 'ja-JP', every: 40 },
    { text: 'Shinjuku. Please make sure you have all your belongings with you.', lang: 'en-US', every: 40 },
  ],
  spawns: { platform: { at: [-26, 0], heading: -Math.PI / 2 } },
  boxes: shinjukuBoxes,
  signs: [
    sign([-14.3, 3.4, 0], 'Exit gates', '改札口 · tap your IC card', { rotY: -Math.PI / 2, bg: JR_GREEN, size: [4.4, 0.9] }),
    sign([-15.7, 2.4, -7.2], 'Fare adjustment', '精算機 · charge here', { rotY: -Math.PI / 2, bg: '#b45309', size: [2.8, 0.6] }),
    sign([4, 3.6, -0.3], 'East Exit', '東口', { rotY: Math.PI, bg: '#f2c94c', fg: '#1d2a2f', size: [3.6, 0.9], arrow: '↑' }),
    sign([4, 3.6, 0.3], 'South Exit', '南口', { bg: '#f2c94c', fg: '#1d2a2f', size: [3.6, 0.9], arrow: '↓' }),
    sign([14, 3.6, 0], 'West Exit', '西口 · Tochō', { rotY: -Math.PI / 2, bg: '#f2c94c', fg: '#1d2a2f', size: [3.6, 0.9], arrow: '→' }),
    sign([20, 3.7, -17.6], 'East Exit 東口', 'Kabukichō · Shinjuku-dōri', { bg: '#f2c94c', fg: '#1d2a2f', size: [5, 0.9] }),
    sign([20, 3.7, 17.6], 'South Exit 南口', 'Busta Shinjuku · Takashimaya', { rotY: Math.PI, bg: '#f2c94c', fg: '#1d2a2f', size: [5, 0.9] }),
    sign([29.6, 3.7, 0], 'West Exit 西口', 'Tokyo Metropolitan Government', { rotY: -Math.PI / 2, bg: '#f2c94c', fg: '#1d2a2f', size: [5, 0.9] }),
    sign([-27, 3.4, -6], 'Platforms 13-14', 'Yamanote Line 山手線', { rotY: Math.PI / 2, bg: '#9acd32', fg: '#1d2a2f', size: [4, 0.8] }),
    sign([8, 2.4, -1.05], 'NewDays', 'kiosk', { rotY: Math.PI, bg: '#16a34a', size: [2.6, 0.6] }),
  ],
  interactables: [
    { id: 'adjust', kind: 'machine', script: 'adjust', at: [-16.4, -7.2], label: 'Use the fare adjustment machine', radius: 1.6 },
    { id: 'gate-a', kind: 'gate', at: [-15, -2], label: 'Tap out', blocks: 4, radius: 1.6, gate: { pay: 'ic', dir: 'out', fare: 540, flag: 'gate-out' } },
    { id: 'gate-b', kind: 'gate', at: [-15, 2], label: 'Tap out', blocks: 5, radius: 1.6, gate: { pay: 'ic', dir: 'out', fare: 540, flag: 'gate-out' } },
    { id: 'east', kind: 'door', at: [20, -16.6], label: 'Go out the East Exit', to: { location: 'street', spawn: 'station' }, radius: 2.4 },
  ],
  zones: [
    { id: 'exit-south', at: [20, 16], size: [6, 3] },
    { id: 'exit-west', at: [28.5, 0], size: [3, 6] },
    { id: 'exit-east', at: [20, -16], size: [6, 3] },
  ],
  standing: [{ at: [-12.6, 6], heading: -Math.PI / 2, staff: true }],
  walkers: Array.from({ length: 14 }, (_, k): { path: [number, number][]; speed: number } => {
    const a: [number, number] = [-10 + (k % 5) * 6, -14 + (k % 7) * 4];
    const b: [number, number] = [26 - (k % 4) * 7, 14 - (k % 6) * 5];
    return { path: [a, b], speed: 1.1 + (k % 4) * 0.15 };
  }),
};

// ---------------------------------------------------------------- Shinjuku East side street

const facade = (x: number, z: number, w: number, d: number, h: number, color: number): BoxDef => ({ at: [x, h / 2, z], size: [w, h, d], color, solid: true });

export const STREET: LocationDef = {
  id: 'street',
  name: 'Shinjuku East Exit',
  nameLocal: '新宿東口',
  size: [56, 44],
  floor: 0x8f969b,
  wall: 0xcfd6da,
  outdoor: true,
  ambient: 'street',
  spawns: {
    station: { at: [-20, 16], heading: Math.PI },
    store: { at: [10, -9.2], heading: Math.PI },
  },
  boxes: [
    // Station building behind the spawn, shops and towers around the block.
    facade(-20, 21, 18, 2, 12, 0xd8d2c4),
    facade(-24, -18, 8, 8, 26, 0x8ca0ad),
    facade(-12, -18, 8, 8, 18, 0xb7c2c8),
    facade(10, -16.5, 10, 11, 9, 0xf4f4f2), // convenience store building
    facade(22, -17, 8, 10, 30, 0x5f7380),
    facade(24, 6, 8, 12, 22, 0xa7b4bb),
    facade(-25, 4, 6, 10, 16, 0xc6b9a3),
    // Sidewalk curbs (low) and the road.
    { at: [0, 0.06, 0], size: [56, 0.12, 9], color: 0x4b5258 },
    // Storefront glass and the green-blue-white stripes of a convenience store.
    { at: [10, 1.5, -10.95], size: [8, 3, 0.1], color: 0x9fd3e6 },
    { at: [10, 3.4, -10.95], size: [10, 0.35, 0.12], color: 0x1aa260 },
    { at: [10, 3.75, -10.95], size: [10, 0.35, 0.12], color: 0x2563eb },
    // Traffic light poles
    { at: [-6, 1.6, -5], size: [0.15, 3.2, 0.15], color: 0x333333, solid: true },
    { at: [6, 1.6, 5], size: [0.15, 3.2, 0.15], color: 0x333333, solid: true },
  ],
  signs: [
    sign([-20, 6, 19.9], 'Shinjuku Station', '新宿駅 東口', { rotY: Math.PI, bg: JR_GREEN, size: [7, 1.4] }),
    sign([10, 4.4, -10.88], 'Konbini', 'コンビニ · 24h', { bg: '#ffffff', fg: '#1aa260', size: [4, 0.7] }),
    sign([22, 12, -11.9], 'Electronics', '家電', { bg: '#dc2626', size: [4, 1.2] }),
    sign([-24, 10, -13.9], 'Hotel', 'ホテル', { bg: '#0f172a', size: [3, 1] }),
  ],
  decals: [
    // Scramble crossing stripes across the road
    ...Array.from({ length: 9 }, (_, i) => ({ at: [-8 + i * 2, 0] as [number, number], size: [0.9, 8] as [number, number], color: 0xf4f4f2 })),
    { at: [0, -4.4], size: [56, 0.15], color: 0xf2c94c },
    { at: [0, 4.4], size: [56, 0.15], color: 0xf2c94c },
  ],
  interactables: [
    { id: 'konbini', kind: 'door', at: [10, -10.2], label: 'Enter the convenience store', to: { location: 'konbini', spawn: 'door' }, radius: 2.2, sets: 'in-konbini' },
    { id: 'station', kind: 'door', at: [-20, 19.2], label: 'Back into the station', to: { location: 'shinjuku', spawn: 'platform' }, radius: 2.2 },
  ],
  zones: [{ id: 'crossing', at: [0, 0], size: [18, 8] }],
  walkers: Array.from({ length: 16 }, (_, k): { path: [number, number][]; speed: number } => ({
    path: k % 2 ? [[-22 + k * 2.6, -8], [-22 + k * 2.6, 9]] : [[-24, 7 - (k % 3)], [24, 7 - (k % 3)]],
    speed: 1.1 + (k % 5) * 0.12,
  })),
};

// ---------------------------------------------------------------- Convenience store

export const KONBINI: LocationDef = {
  id: 'konbini',
  name: 'Convenience store',
  nameLocal: 'コンビニ',
  size: [16, 12],
  floor: 0xf3f2ee,
  wall: 0xf8f8f6,
  ceiling: 3.2,
  ambient: 'shop',
  spawns: { door: { at: [0, 4.8], heading: 0 } },
  boxes: [
    // Shelves (onigiri cooler, drinks fridge, snacks) and the counter.
    { at: [-6.5, 0.9, -3], size: [1, 1.8, 5], color: 0xe5e7eb, solid: true },
    { at: [-6.5, 1.2, -3], size: [1.02, 0.08, 4.8], color: 0xf59e0b },
    { at: [0, 0.75, -1], size: [6, 1.5, 1], color: 0xe5e7eb, solid: true },
    { at: [0, 1.0, -1], size: [5.8, 0.06, 1.02], color: 0xef4444 },
    { at: [0, 1.1, -5.4], size: [8, 2.2, 1], color: 0xdbeafe, solid: true },
    { at: [6, 0.55, 1.5], size: [1.2, 1.1, 5], color: 0x9a7b55, solid: true },
    { at: [6.2, 1.15, 0.2], size: [0.4, 0.3, 0.4], color: 0x111827 },
    // Entrance mat
    { at: [0, 0.01, 5.2], size: [2.4, 0.02, 1.2], color: 0x334155 },
  ],
  signs: [
    sign([-6.5, 2.4, -3], 'Onigiri · Bento', 'おにぎり · 弁当', { rotY: Math.PI / 2, bg: '#f59e0b', fg: '#1d2a2f', size: [3, 0.6] }),
    sign([0, 2.6, -5.85], 'Drinks', '飲み物', { bg: '#2563eb', size: [2.4, 0.6] }),
    sign([7.4, 2.4, 1.5], 'Register', 'レジ', { rotY: -Math.PI / 2, bg: '#1aa260', size: [2.4, 0.6] }),
  ],
  interactables: [
    { id: 'shelf-food', kind: 'shelf', shop: 'food', at: [-5.6, -3], label: 'Browse onigiri and bento', radius: 1.6 },
    { id: 'shelf-drinks', kind: 'shelf', shop: 'drinks', at: [0, -4.5], label: 'Browse drinks', radius: 1.8 },
    { id: 'shelf-snacks', kind: 'shelf', shop: 'snacks', at: [0, 0], label: 'Browse snacks', radius: 1.6 },
    { id: 'counter', kind: 'counter', script: 'register', requires: 'bag', blockedSay: 'Pick something from the shelves first.', at: [5, 1.5], label: 'Go to the register', radius: 1.8 },
    { id: 'out', kind: 'door', at: [0, 5.4], label: 'Leave the store', to: { location: 'street', spawn: 'store' }, radius: 1.4 },
  ],
  standing: [{ at: [6.9, 1.5], heading: -Math.PI / 2, shirt: 0x1aa260 }],
};

export const TOKYO_LOCATIONS: Record<string, LocationDef> = { 'hnd-imm': HND_IMM, 'hnd-bag': HND_BAG, 'hnd-lobby': HND_LOBBY, 'hnd-keikyu': HND_KEIKYU, 'hnd-curb': HND_CURB, 'hnd-monorail': HND_MONORAIL, shinjuku: SHINJUKU, street: STREET, konbini: KONBINI };
