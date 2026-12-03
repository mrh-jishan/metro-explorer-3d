import type { BoxDef, LocationDef, SignDef } from '../types';
import { arrivalsHall, baggageHall, immigrationHall, uiFrom, type AirportTheme } from './airports';
import { gateLine } from '../missions/common';

/**
 * Haneda Airport Terminal 3 (international), arrivals: immigration →
 * baggage claim and customs (e-gates with the Visit Japan Web QR code) →
 * arrival lobby (2F: 7 Bank ATM, information, exchange, SIM) → escalator down
 * to the Keikyu station (B1). Signage: white on charcoal, yellow highlights.
 */
const HND: AirportTheme = { sign: '#2b2b2b', signFg: '#ffffff', sign2: '#f5c400', sign2Fg: '#1d2a2f', floor: 0xe3ded3, wall: 0xf3f1ec };
/** The game interface in Haneda's sign colours. */
export const HND_UI = uiFrom(HND);
const KEIKYU = '#d6202b';

export const HND_IMM = immigrationHall({
  id: 'hnd-imm', name: 'Haneda T3 · Immigration', local: '入国審査', t: HND,
  visitors: { text: 'Foreign Passports', sub: '外国人 · Visitors' }, residents: { text: 'Japanese / Re-entry', sub: '日本人 · 再入国' },
  formDesk: { text: 'Entry documents', sub: '書類記入台 · Forms & pens', script: 'docs' },
  script: 'immigration', next: { location: 'hnd-bag', spawn: 'imm' }, nextLabel: 'Go to baggage claim', nextSign: { text: 'Baggage claim', sub: '手荷物受取所' },
  announce: [{ text: '入国審査を受けられるお客様は、パスポートをご用意ください。', lang: 'ja-JP', every: 50 }, { text: 'Please have your passport ready for immigration.', lang: 'en-US', every: 50 }],
});

export const HND_BAG = baggageHall({
  id: 'hnd-bag', name: 'Haneda T3 · Baggage claim', local: '手荷物受取所', t: HND,
  carousels: [{ n: '3', flight: 'NH 106 · Los Angeles' }, { n: '4', flight: 'JL 44 · London' }], yours: '3',
  board: { title: 'Baggage 手荷物', lines: ['NH 106  LOS ANGELES     3', 'JL 44   LONDON          4', 'BA 7    LONDON          5', 'UA 875  SAN FRANCISCO   6'] },
  customs: {
    kind: 'egates', text: 'Customs e-gates', sub: '税関 電子申告ゲート · Visit Japan Web QR', script: 'customs',
    requires: 'docs-qr', blockedSay: 'The e-gates need the Visit Japan Web customs QR code. With a paper form, use the staffed inspection counter (red, on the left).',
    desk: { script: 'customsdesk', requires: 'docs-paper', blockedSay: 'You have the Visit Japan Web QR code: use the faster e-gates.' },
  },
  next: { location: 'hnd-lobby', spawn: 'customs' }, nextLabel: 'Exit to the arrival lobby',
});

export const HND_LOBBY = arrivalsHall({
  id: 'hnd-lobby', name: 'Haneda T3 · Arrival lobby (2F)', local: '到着ロビー', t: HND,
  atm: { text: '7 Bank', sub: 'セブン銀行 · ようこそ', color: 0xf4f4f2, accent: 0xe95513, script: 'atm' },
  kiosks: [
    { text: 'Transport information', sub: '交通案内 · Trains · buses · taxis', accent: 0x2563eb, script: 'transport', label: 'Ask at Transport information' },
    { text: 'Currency exchange', sub: '両替 · Exchange', accent: 0x7c5c2e, script: 'exchange', label: 'Currency exchange' },
    { text: 'Limousine Bus tickets', sub: 'リムジンバス · Shinjuku ¥1,400', accent: 0xb45309, script: 'limo', label: 'Limousine Bus ticket counter' },
    { text: 'SIM · Wi-Fi rental', sub: 'SIMカード · ポケットWi-Fi', accent: 0x16a34a, script: 'sim', label: 'SIM and Wi-Fi counter' },
  ],
  board: { title: 'Arrivals 到着', lines: ['10:05  NH 106  LOS ANGELES   ARRIVED', '10:20  JL 44   LONDON        ARRIVED', '10:40  BA 7    LONDON        LANDED', '11:05  UA 875  SAN FRANCISCO DELAYED'] },
  trains: { text: 'Keikyu Line · Monorail', sub: '京急線 · 東京モノレール B1', dir: 'down', to: { location: 'hnd-keikyu', spawn: 'esc' } },
  greeting: 'ようこそ · Welcome to Tokyo',
  extra: {
    boxes: [{ at: [-29.85, 1.6, 0], size: [0.2, 3.2, 5], color: 0x9fd3e6 }, { at: [-14, 1.6, -16.85], size: [5, 3.2, 0.2], color: 0x1f2937 }],
    signs: [
      { at: [-29.6, 4.2, 0], size: [4.4, 0.8], rotY: Math.PI / 2, text: 'Buses · Taxis', sub: 'バス · タクシー', bg: '#2b2b2b', fg: '#ffffff', arrow: '←' },
      { at: [-14, 4, -16.6], size: [4.4, 0.8], text: 'Tokyo Monorail', sub: '東京モノレール · Hamamatsucho', bg: '#00387f', fg: '#ffffff', arrow: '↑' },
    ],
    interactables: [
      { id: 'curb', kind: 'door', at: [-28.4, 0], label: 'Exit to buses and taxis', to: { location: 'hnd-curb', spawn: 'lobby' }, radius: 2.4, sets: 'in-curb' },
      { id: 'monorail', kind: 'door', at: [-14, -15.4], label: 'To the Tokyo Monorail', to: { location: 'hnd-monorail', spawn: 'lobby' }, radius: 2.2, sets: 'in-mono' },
    ],
  },
  announce: [{ text: '羽田空港へようこそ。京急線、東京モノレールは地下1階です。', lang: 'ja-JP', every: 60 }, { text: 'Welcome to Haneda Airport. The Keikyu Line and Tokyo Monorail are on the basement floor.', lang: 'en-US', every: 60 }],
});

const st = (at: SignDef['at'], text: string, sub?: string, o: Partial<SignDef> = {}): SignDef => ({ at, size: [4.4, 0.8], text, sub, bg: '#2b2b2b', fg: '#ffffff', ...o });

export const HND_KEIKYU: LocationDef = {
  id: 'hnd-keikyu', name: 'Haneda Airport T3 Station', nameLocal: '羽田空港第3ターミナル駅 · 京急', size: [44, 30], floor: 0xd9d4c7, wall: 0xeeeeea, ceiling: 5, ambient: 'station',
  announce: [
    { text: 'まもなく、1番線に、品川方面行きの電車が参ります。黄色い線の内側までお下がりください。', lang: 'ja-JP', every: 45 },
    { text: 'The train for Shinagawa will soon arrive at platform 1. Please stand behind the yellow line.', lang: 'en-US', every: 45 },
  ],
  spawns: { esc: { at: [-18, 0], heading: -Math.PI / 2 } },
  boxes: [
    ...gateLine(4, [-3, 0, 3], 15, 0xd6202b),
    // Wall between Platform 1 (north) and Platform 2 (south), platform screen doors and the train.
    { at: [14, 2.5, 0], size: [12, 5, 0.4], color: 0xdfe3e2, solid: true },
    { at: [20.6, 0.7, -8], size: [0.15, 1.4, 15], color: 0xbfd4dc, solid: true },
    { at: [20.6, 0.7, 8], size: [0.15, 1.4, 15], color: 0xbfd4dc, solid: true },
    { at: [21.4, 1.5, -8], size: [1.2, 3, 15], color: 0xf2f2ef },
    { at: [21.4, 1.1, -8], size: [1.25, 0.25, 15], color: 0xd6202b },
    { at: [21.4, 2.1, -8], size: [1.25, 0.8, 15], color: 0x9ccbe0 },
  ],
  props: [
    ...[-6, -4.6, -3.2, -1.8].map((x) => ({ kind: 'ticketMachine' as const, at: [x, -13.6] as [number, number], text: 'きっぷ Tickets', sub: 'PASMO', accent: 0xd6202b })),
    { kind: 'board', at: [-12, -12], text: '発車案内 Departures', lines: ['10:32  快特 Ltd. Exp.  品川 Shinagawa  1', '10:38  急行 Express    横浜 Yokohama   1', '10:41  各停 Local      第1・第2 T1/T2  2'] },
  ],
  signs: [
    st([-3.9, 2.9, -13.1], 'Tickets · IC cards', 'きっぷ · PASMO', { bg: KEIKYU, size: [5.6, 0.8] }),
    st([3.7, 3.6, 0], 'Keikyu Line', '京急線 · Gates 改札', { rotY: -Math.PI / 2, bg: KEIKYU, size: [4.6, 0.9] }),
    st([12, 3.8, -0.3], 'Platform 1', '品川・横浜方面 · for Shinagawa, Yokohama', { rotY: Math.PI, bg: KEIKYU, size: [5.6, 0.9], arrow: '↑' }),
    st([12, 3.8, 0.3], 'Platform 2', '羽田空港第1・第2ターミナル方面', { size: [5.6, 0.9], arrow: '↓' }),
  ],
  decals: [
    { at: [19.2, -8.6], size: [1.6, 0.18], color: 0x2fa36b }, { at: [19.2, -7.4], size: [1.6, 0.18], color: 0x2fa36b },
    { at: [20, -8], size: [0.4, 15], color: 0xf2c94c }, { at: [20, 8], size: [0.4, 15], color: 0xf2c94c },
  ],
  interactables: [
    { id: 'ticket', kind: 'machine', script: 'pasmo', at: [-3.9, -12.2], label: 'Use a ticket machine', radius: 2.4 },
    ...[-3, 0, 3].map((z, i) => ({ id: `gate${i + 1}`, kind: 'gate' as const, at: [3, z] as [number, number], label: 'Tap your IC card', blocks: i, radius: 1.5, gate: { pay: 'ic' as const, dir: 'in' as const, min: 200, flag: 'gate-in' } })),
    { id: 'board', kind: 'train', at: [19.4, -8], label: 'Board the train to Shinagawa', radius: 1.8, requires: 'zone:queue' },
  ],
  zones: [
    { id: 'platform1', at: [14, -8], size: [11, 13] },
    { id: 'platform2', at: [14, 8], size: [11, 13] },
    { id: 'queue', at: [18.8, -8], size: [2.2, 2.6] },
  ],
  standing: [{ at: [5.6, 6], heading: -Math.PI / 2, staff: true }, { at: [18.6, -5.4], heading: -Math.PI / 2, shirt: 0x334155 }, { at: [18.6, -4.4], heading: -Math.PI / 2, shirt: 0x9333ea }],
  walkers: [{ path: [[-16, 4], [-2, -10], [-16, 4]], speed: 1.2 }, { path: [[2, 6], [14, -6], [2, 6]], speed: 1.3 }],
};

export const HND_CURB: LocationDef = {
  id: 'hnd-curb', name: 'Haneda T3 · Bus stops & taxis', nameLocal: 'バス乗り場 · タクシー乗り場', size: [44, 26], floor: 0xa8a29e, wall: 0xcbd5db, outdoor: true, sky: 0xd5e4ec, ambient: 'street',
  announce: [{ text: '新宿行きリムジンバスは5番乗り場から発車します。', lang: 'ja-JP', every: 50 }, { text: 'The Limousine Bus to Shinjuku departs from stop number 5.', lang: 'en-US', every: 50 }],
  spawns: { lobby: { at: [-18, 0], heading: -Math.PI / 2 } },
  boxes: [
    // Terminal wall behind you, kerb, road and the canopy
    { at: [-21.8, 3, 0], size: [0.4, 6, 26], color: 0xe5e7eb },
    { at: [0, 0.08, 9.5], size: [44, 0.16, 7], color: 0x4b5258 },
    { at: [0, 0.12, 5.9], size: [44, 0.24, 0.3], color: 0xd6d3d1 },
    { at: [0, 5.2, 2], size: [40, 0.3, 9], color: 0xe5e7eb },
    // Limousine bus (white, orange band) with its luggage hold open
    { at: [-2, 1.8, 9.5], size: [11, 3.4, 2.5], color: 0xf8fafc, solid: true },
    { at: [-2, 1.5, 9.5], size: [11.05, 0.35, 2.52], color: 0xf97316 },
    { at: [-2, 2.7, 9.5], size: [11.05, 0.9, 2.52], color: 0x1f2937 },
    { at: [-2, 0.7, 8.2], size: [3, 0.9, 0.1], color: 0x111827 },
    // Taxi rank: two taxis
    ...[13, 19].flatMap((x): BoxDef[] => [
      { at: [x, 0.75, 9.5], size: [4.6, 1.1, 1.8], color: 0x1f2937, solid: true },
      { at: [x - 0.2, 1.55, 9.5], size: [2.4, 0.6, 1.6], color: 0x9fd3e6 },
      { at: [x - 0.2, 1.95, 9.5], size: [0.5, 0.2, 0.25], color: 0xfacc15 },
    ]),
    // Stop poles
    ...[-8, -2, 4].map((x): BoxDef => ({ at: [x, 1.5, 5.4], size: [0.12, 3, 0.12], color: 0x6b7280, solid: true })),
  ],
  signs: [
    { at: [-8, 3, 5.3], size: [2.2, 0.6], text: 'Stop 4', sub: 'Shibuya · Ikebukuro', bg: '#2b2b2b', fg: '#ffffff' },
    { at: [-2, 3, 5.3], size: [2.2, 0.6], text: 'Stop 5', sub: '新宿 Shinjuku · Busta', bg: '#b45309', fg: '#ffffff' },
    { at: [4, 3, 5.3], size: [2.2, 0.6], text: 'Stop 6', sub: 'Tokyo Station · Ginza', bg: '#2b2b2b', fg: '#ffffff' },
    { at: [16, 3.4, 5.3], size: [3.2, 0.7], text: 'Taxi', sub: 'タクシー乗り場 · fixed fares', bg: '#facc15', fg: '#111827' },
  ],
  decals: [{ at: [16, 6.6], size: [8, 1.2], color: 0xfacc15 }],
  interactables: [
    { id: 'bus', kind: 'train', ride: 'limo', at: [-2, 6.8], label: 'Hand over your bag and board the Limousine Bus', radius: 2.2, requires: 'limo-ticket', blockedSay: 'Buy a Limousine Bus ticket at the counter inside first.' },
    { id: 'taxi', kind: 'npc', script: 'taxi', at: [15, 6.8], label: 'Take a taxi', radius: 2.2 },
    { id: 'back', kind: 'door', at: [-20.6, 0], label: 'Back into the arrival lobby', to: { location: 'hnd-lobby', spawn: 'customs' }, radius: 2 },
  ],
  standing: [{ at: [-4.6, 7.6], heading: Math.PI, staff: true, emote: 'bow' }, { at: [14, 7.4], heading: Math.PI, staff: true }, { at: [-1, 4.6], heading: 0, shirt: 0x9f1239 }],
  walkers: [{ path: [[-18, -6], [10, -6], [-18, -6]], speed: 1.2 }, { path: [[-12, 3], [14, 3]], speed: 1.1 }],
};

export const HND_MONORAIL: LocationDef = {
  id: 'hnd-monorail', name: 'Haneda Airport T3 · Tokyo Monorail', nameLocal: '東京モノレール', size: [32, 18], floor: 0xd4d6d8, wall: 0xeceeed, ceiling: 5, ambient: 'platform',
  announce: [{ text: 'まもなく、浜松町行きのモノレールが参ります。', lang: 'ja-JP', every: 45 }, { text: 'The monorail for Hamamatsucho is arriving shortly.', lang: 'en-US', every: 45 }],
  spawns: { lobby: { at: [-13, 0], heading: -Math.PI / 2 } },
  boxes: [
    ...gateLine(-2, [-2, 1], 9, 0x00387f),
    { at: [10, 0.7, -6.6], size: [16, 1.4, 0.15], color: 0xbfd4dc, solid: true },
    { at: [10, 1.4, -7.6], size: [14, 2.6, 1.6], color: 0xf4f4f2 },
    { at: [10, 1.0, -7.6], size: [14.1, 0.3, 1.62], color: 0x00387f },
  ],
  props: [{ kind: 'ticketMachine', at: [-8, -7.6], text: 'きっぷ Tickets', sub: 'Suica · PASMO', accent: 0x00387f }],
  signs: [st([-2.3, 3.2, -0.5], 'Tokyo Monorail', '東京モノレール · Hamamatsucho', { rotY: -Math.PI / 2, bg: '#00387f', size: [4.6, 0.8] }), st([8, 3.2, -6.4], 'For Hamamatsucho', '浜松町方面 · change for JR Yamanote Line', { bg: '#00387f', size: [5.4, 0.8] })],
  interactables: [
    { id: 'monoticket', kind: 'machine', script: 'pasmo', at: [-8, -6.4], label: 'Use a ticket machine', radius: 2 },
    ...[-2, 1].map((z, i) => ({ id: `mg${i}`, kind: 'gate' as const, at: [-3, z] as [number, number], label: 'Tap your IC card', blocks: i, radius: 1.4, gate: { pay: 'ic' as const, dir: 'in' as const, min: 200, flag: 'gate-in' } })),
    { id: 'mono', kind: 'train', ride: 'mono', at: [8, -5.8], label: 'Board the monorail to Hamamatsucho', radius: 2, requires: 'gate-in' },
    { id: 'back', kind: 'door', at: [-15, 0], label: 'Back to the arrival lobby', to: { location: 'hnd-lobby', spawn: 'customs' }, radius: 1.6 },
  ],
  standing: [{ at: [6, -5.4], heading: 0, shirt: 0x334155 }],
};
