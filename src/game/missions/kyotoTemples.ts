import type { GameMission, LocationDef } from '../types';
import { darkSign, facade } from './common';
import { JA_PHRASES, JPY } from './tokyoArrival';

/**
 * Kyoto: Kyoto Station bus terminal → Kiyomizu-dera → Gion, by city bus.
 * Find stop D2, board bus 206 at the back, pay the ¥230 flat fare at the front
 * when you get off (IC card or exact coins; a change machine is by the driver),
 * Kiyomizu-dera's ¥500 ticket, temple manners (no clapping at a Buddhist
 * temple), one stream at Otowa waterfall, and Gion's no-photo private alleys.
 * Fares as of 2026 (Kyoto plans higher visitor bus fares from 2027).
 */
const BUS = '#166534';

/** Kyoto Station bus terminal (Karasuma exit): lettered stops, an information centre, a pass machine. */
const TERMINAL: LocationDef = {
  id: 'kyoto-bus', name: 'Kyoto Station Bus Terminal', nameLocal: '京都駅前バスターミナル', size: [50, 34], floor: 0xa8a29e, wall: 0xcbd5db, outdoor: true, sky: 0xcfdde8, ambient: 'street',
  ui: { accent: '#f5c400', accentFg: '#1d2a2f', dark: '#166534', darkFg: '#ffffff' },
  announce: [{ text: '市バスをご利用のお客様は、後ろのドアからご乗車ください。', lang: 'ja-JP', every: 50 }, { text: 'City bus passengers, please board at the rear door and pay when you get off.', lang: 'en-US', every: 50 }],
  spawns: { station: { at: [0, 14], heading: 0 } },
  boxes: [
    // Kyoto Station facade (south) and Kyoto Tower (north-east).
    facade(0, 16.5, 50, 1, 14, 0xcbd5e1),
    { at: [18, 10, -16], size: [3, 20, 3], color: 0xf8fafc, solid: true }, { at: [18, 21, -16], size: [5, 3, 5], color: 0xdc2626 },
    // Islands for stops A, B, C, D (shelters).
    ...[[-14, -2], [-4, -2], [6, -2], [16, -2]].flatMap(([x, z]) => [
      { at: [x, 0.1, z] as [number, number, number], size: [8, 0.2, 2.4] as [number, number, number], color: 0xd6d3d1 },
      { at: [x, 2.6, z] as [number, number, number], size: [8, 0.15, 2.6] as [number, number, number], color: 0x9ca3af },
    ]),
    // A green bus waiting at D2.
    { at: [18.5, 1.6, -5.2], size: [9, 2.8, 2.4], color: 0x15803d, solid: true },
    { at: [18.5, 2.1, -5.2], size: [9.02, 0.6, 2.42], color: 0xf5f5ef },
    // Information centre and the ticket machine.
    { at: [-20, 1.4, 9], size: [5, 2.8, 3], color: 0xf1f5f9, solid: true },
    { at: [-12, 0.9, 10], size: [1.4, 1.8, 0.9], color: 0xe5e7eb, solid: true },
    { at: [-12, 1.25, 9.53], size: [1, 0.55, 0.04], color: 0x166534, emissive: 0x052e16 },
  ],
  signs: [
    darkSign([-14, 3.4, -0.7], 'A · Kyoto Station', 'A1–A3 · Nishihonganji, Nijō', { rotY: Math.PI, bg: BUS, size: [5, 0.8] }),
    darkSign([-4, 3.4, -0.7], 'B · Kinkaku-ji, Arashiyama', 'B1–B3 · 205 · 28', { rotY: Math.PI, bg: BUS, size: [5, 0.8] }),
    darkSign([6, 3.4, -0.7], 'C · Ginkaku-ji', 'C1–C6 · 5 · 17', { rotY: Math.PI, bg: BUS, size: [5, 0.8] }),
    darkSign([16, 3.4, -0.7], 'D · Kiyomizu-dera, Gion', 'D1–D3 · 206 · 86', { rotY: Math.PI, bg: BUS, size: [5, 0.8] }),
    darkSign([-20, 3.2, 7.4], 'Bus Information', '市バス・地下鉄案内所', { rotY: Math.PI, bg: '#0369a1', size: [4.4, 0.7] }),
    darkSign([-12, 2.4, 9.4], 'Subway & Bus 1-Day Pass', '地下鉄・バス一日券 ¥1,100', { rotY: Math.PI, bg: BUS, size: [4, 0.6] }),
  ],
  decals: [{ at: [16, -3.6], size: [3, 0.5], color: 0xf2c94c }],
  interactables: [
    { id: 'info', kind: 'npc', script: 'businfo', at: [-20, 7], label: 'Ask at Bus Information', radius: 2 },
    { id: 'pass', kind: 'machine', script: 'pass', at: [-12, 8.8], label: 'Look at the 1-Day Pass machine', radius: 1.6 },
    { id: 'stopB', kind: 'spot', at: [-4, -0.4], label: 'Wait at stop B', radius: 1.8, say: 'Stop B serves Kinkaku-ji and Arashiyama. Kiyomizu-dera and Gion leave from D2.', tone: 'bad' },
    { id: 'bus', kind: 'train', at: [16, -3.4], label: 'Board bus 206 at the rear door', radius: 2, requires: 'route' , blockedSay: 'Check which bus goes to Kiyomizu-dera at Bus Information first.' },
  ],
  walkers: Array.from({ length: 14 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-22 + (k % 7) * 6, 13], [-22 + (k % 7) * 6, 1.4]], speed: 1.1 + (k % 3) * 0.15 })),
  standing: [{ at: [-20, 8.4], heading: Math.PI, staff: true }, { at: [15, -3.4], heading: Math.PI }, { at: [16, -3.6], heading: Math.PI, shirt: 0x9f1239 }, { at: [17, -3.5], heading: Math.PI, shirt: 0x0e7490 }],
};

/** The front of bus 206: the fare box beside the driver, and the front door. */
const BUS_FRONT: LocationDef = {
  id: 'bus-front', name: 'Bus 206 · at Kiyomizu-michi', nameLocal: '市バス · 清水道', size: [10, 3.4], floor: 0x57534e, wall: 0xf5f5ef, ceiling: 2.4, ambient: 'street',
  ui: { accent: '#f5c400', accentFg: '#1d2a2f', dark: '#166534', darkFg: '#ffffff' },
  announce: [{ text: '清水道です。お降りの方は、運賃箱に運賃をお入れください。', lang: 'ja-JP', every: 30 }, { text: 'Kiyomizu-michi. Please pay your fare at the front as you get off.', lang: 'en-US', every: 30 }],
  spawns: { seat: { at: [-2, 0.2], heading: -Math.PI / 2 } },
  boxes: [
    ...[-4, -2.6, -1.2].flatMap((x) => [
      { at: [x, 0.45, 1.1] as [number, number, number], size: [0.9, 0.1, 0.9] as [number, number, number], color: 0x166534, solid: true },
      { at: [x, 0.45, -1.1] as [number, number, number], size: [0.9, 0.1, 0.9] as [number, number, number], color: 0x166534, solid: true },
    ]),
    // Driver, fare box with IC reader and change machine.
    { at: [4.3, 0.6, 0.9], size: [1.1, 1.2, 1.2], color: 0x334155, solid: true },
    { at: [3.4, 0.55, 0.3], size: [0.4, 1.1, 0.4], color: 0x111827, solid: true },
    { at: [3.4, 1.15, 0.3], size: [0.3, 0.08, 0.3], color: 0x22c55e, emissive: 0x14532d },
    // Fare display above the windscreen.
    { at: [4.9, 2, 0], size: [0.05, 0.4, 1.6], color: 0x111827, emissive: 0x111827 },
  ],
  signs: [darkSign([4.85, 2, 0], 'Fare ¥230', '運賃 230円 · IC OK', { rotY: -Math.PI / 2, bg: '#111827', fg: '#fbbf24', size: [1.5, 0.4] })],
  interactables: [
    { id: 'farebox', kind: 'machine', script: 'busfare', at: [3, -0.2], label: 'Pay at the fare box', radius: 1.4 },
    { id: 'door', kind: 'door', at: [4.2, -1.2], label: 'Get off at the front door', to: { location: 'gojozaka', spawn: 'bus' }, radius: 1.2, sets: 'off', requires: 'paid-bus', blockedSay: 'Pay at the fare box beside the driver first.' },
  ],
  standing: [{ at: [4.4, 0.9], heading: -Math.PI / 2, staff: true }, { at: [-2.6, 1.1], heading: -Math.PI / 2, shirt: 0x7c3aed }],
};

/** Matsubara-dōri up to the temple: souvenir shops and the red Niōmon gate. */
const SLOPE: LocationDef = {
  id: 'gojozaka', name: 'Kiyomizu-zaka', nameLocal: '清水坂', size: [24, 44], floor: 0xc4b59d, wall: 0xcbd5db, outdoor: true, sky: 0xdbe7ef, ambient: 'street',
  spawns: { bus: { at: [0, 19], heading: 0 } },
  boxes: [
    ...[-15, -5, 5, 15].flatMap((z) => [facade(-9, z, 6, 9, 5, 0x6b4f3a), facade(9, z, 6, 9, 5, 0x5c4033)]),
    // Yatsuhashi shop counter with samples, and the Niōmon gate at the top.
    { at: [-5.6, 0.5, 2], size: [1.2, 1, 3], color: 0xfef3c7, solid: true },
    { at: [-3, 3, -20], size: [1, 6, 1], color: 0xc2410c, solid: true }, { at: [3, 3, -20], size: [1, 6, 1], color: 0xc2410c, solid: true },
    { at: [0, 6.6, -20], size: [9, 1.2, 3], color: 0x7c2d12 },
  ],
  signs: [
    darkSign([-5.4, 2.4, 2], 'Yatsuhashi · 八ツ橋', 'Free samples · 試食', { rotY: Math.PI / 2, bg: '#a16207', size: [3, 0.6] }),
    darkSign([0, 5.4, -18.4], 'Kiyomizu-dera', '清水寺 · 仁王門', { rotY: Math.PI, bg: '#7c2d12', size: [3.6, 0.7] }),
  ],
  interactables: [
    { id: 'sample', kind: 'npc', script: 'yatsuhashi', at: [-4.4, 2], label: 'Try a yatsuhashi sample', radius: 1.6 },
    { id: 'gate', kind: 'door', at: [0, -18.4], label: 'Walk through the Niōmon gate', to: { location: 'kiyomizu', spawn: 'gate' }, radius: 2.2, sets: 'at-temple' },
  ],
  walkers: Array.from({ length: 16 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-3 + (k % 4) * 2, 20], [-3 + (k % 4) * 2, -16]], speed: 0.8 + (k % 3) * 0.15 })),
};

/** Kiyomizu-dera: ticket booth, the main hall and its stage, and Otowa waterfall. */
const TEMPLE: LocationDef = {
  id: 'kiyomizu', name: 'Kiyomizu-dera', nameLocal: '清水寺', size: [40, 40], floor: 0xb8a88a, wall: 0xcbd5db, outdoor: true, sky: 0xdbe7ef, ambient: 'shrine',
  ui: { accent: '#c2410c', accentFg: '#ffffff', dark: '#3f2a1d', darkFg: '#ffffff' },
  spawns: { gate: { at: [0, 17], heading: 0 } },
  boxes: [
    // Ticket booth, the main hall (hondō) on its wooden stage, incense burner, Otowa waterfall.
    { at: [8, 1.2, 8], size: [3, 2.4, 2], color: 0x7c2d12, solid: true },
    { at: [0, 3, -12], size: [14, 6, 8], color: 0x5c4033, solid: true },
    { at: [0, 6.8, -12], size: [16, 1.6, 10], color: 0x3f2a1d },
    { at: [0, 1, -5.8], size: [16, 2, 2], color: 0x8b5e3c, solid: true },
    { at: [0, 0.5, -2], size: [1.2, 1, 1.2], color: 0x78716c, solid: true },
    { at: [-14, 1.5, -6], size: [6, 3, 1], color: 0x57534e, solid: true },
    ...[-15.5, -14, -12.5].map((x) => ({ at: [x, 1.6, -5.4] as [number, number, number], size: [0.15, 1.6, 0.15] as [number, number, number], color: 0x7dd3fc, emissive: 0x0369a1 })),
  ],
  signs: [
    darkSign([8, 2.8, 9.05], 'Admission · 拝観受付', '¥500 · cash', { rotY: Math.PI, bg: '#7c2d12', size: [3, 0.6] }),
    darkSign([-14, 3.4, -5.4], 'Otowa Waterfall', '音羽の滝 · choose one stream', { rotY: Math.PI, bg: '#0369a1', size: [4.4, 0.7] }),
    darkSign([0, 3.4, -4.7], 'Main Hall', '本堂 · please be quiet', { rotY: Math.PI, bg: '#7c2d12', size: [3.6, 0.7] }),
  ],
  interactables: [
    { id: 'ticket', kind: 'npc', script: 'admission', at: [8, 6.6], label: 'Buy an admission ticket', radius: 1.8 },
    { id: 'hondo', kind: 'machine', script: 'pray', at: [0, -3.6], label: 'Pray at the main hall', radius: 2.2, requires: 'temple-ticket', blockedSay: 'Buy an admission ticket at the booth first (¥500).' },
    { id: 'otowa', kind: 'machine', script: 'otowa', at: [-14, -4.2], label: 'Drink from Otowa waterfall', radius: 2, requires: 'temple-ticket', blockedSay: 'Buy an admission ticket at the booth first (¥500).' },
    { id: 'down', kind: 'door', at: [16, 0], label: 'Walk down to Gion', to: { location: 'gion', spawn: 'east' }, radius: 2.2, sets: 'at-gion', requires: 'prayed', blockedSay: 'Visit the main hall before you go.' },
  ],
  walkers: Array.from({ length: 12 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-10 + (k % 6) * 4, 16], [-10 + (k % 6) * 4, -2]], speed: 0.8 + (k % 3) * 0.1 })),
  standing: [{ at: [8, 7.4], heading: 0, staff: true }],
};

/** Gion: Hanamikoji (public), and the private side alleys where photos are banned. */
const GION: LocationDef = {
  id: 'gion', name: 'Gion · Hanamikoji', nameLocal: '祇園 · 花見小路', size: [28, 44], floor: 0x78716c, wall: 0xcbd5db, outdoor: true, sky: 0xf4c9a0, ambient: 'street',
  spawns: { east: { at: [0, 19], heading: 0 } },
  boxes: [
    ...[-15, -5, 5, 15].flatMap((z) => [facade(-10, z, 6, 9, 6, 0x3b2a20), facade(10, z, 6, 9, 6, 0x3b2a20)]),
    // Red lanterns and the entrance to a private alley (west).
    ...[-12, -2, 8].map((z) => ({ at: [-6.8, 2.2, z] as [number, number, number], size: [0.4, 0.6, 0.4] as [number, number, number], color: 0xdc2626, emissive: 0x7f1d1d })),
  ],
  signs: [
    darkSign([-6.9, 2.4, 0], '私道 · Private road', 'No photography · 撮影禁止 · ¥10,000 fine', { rotY: Math.PI / 2, bg: '#b91c1c', size: [3.6, 0.8] }),
    darkSign([0, 3.6, -21.6], 'Hanamikoji-dōri', '花見小路通 · Shijō-dōri ↑', { bg: '#3b2a20', size: [4, 0.7] }),
  ],
  interactables: [
    { id: 'alley', kind: 'spot', at: [-6, 0], label: 'Walk into the side alley for photos', radius: 1.6, say: 'This alley is private (私道). Photos here can cost a ¥10,000 fine: stay on Hanamikoji-dōri.', tone: 'bad' },
    { id: 'maiko', kind: 'npc', script: 'maiko', at: [2, -6], label: 'A maiko is hurrying to an appointment', radius: 2.2 },
  ],
  zones: [{ id: 'shijo', at: [0, -20], size: [10, 3] }],
  walkers: [
    ...Array.from({ length: 10 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-3 + (k % 5) * 1.5, 20], [-3 + (k % 5) * 1.5, -20]], speed: 0.9 + (k % 3) * 0.1 })),
    { path: [[3, -20], [3, 20]], speed: 1.4, shirt: 0xdb2777 },
  ],
};

export const KYOTO_TEMPLES: GameMission = {
  id: 'kyoto-temples', city: 'kyoto', title: 'Bus 206 to Kiyomizu-dera', icon: '⛩️', minutes: 15, xp: 350,
  ui: { accent: '#f5c400', accentFg: '#1d2a2f', dark: '#166534', darkFg: '#ffffff' },
  blurb: 'Find stop D2, board at the back, pay at the front, temple manners at Kiyomizu-dera, and Gion\'s no-photo alleys.',
  intro: 'You\'re at Kyoto Station. Take city bus 206 to Kiyomizu-dera, pray at the main hall, drink from Otowa waterfall, then walk down to Gion.',
  summary: 'You found stop D2, rode bus 206 (board at the back, pay ¥230 at the front), paid temple admission, prayed the Buddhist way without clapping, drank from one stream at Otowa, and respected Gion\'s private alleys.',
  currency: JPY, wallet: { cash: 3000, card: 50_000, ic: { name: 'ICOCA', balance: 1500 } }, lang: 'ja-JP',
  start: { location: 'kyoto-bus', spawn: 'station' },
  locations: { 'kyoto-bus': TERMINAL, 'bus-front': BUS_FRONT, gojozaka: SLOPE, kiyomizu: TEMPLE, gion: GION },
  objectives: [
    { id: 'route', location: 'kyoto-bus', target: 'info', flag: 'route', text: 'Ask Bus Information which bus goes to Kiyomizu-dera' },
    { id: 'board', location: 'kyoto-bus', target: 'bus', flag: 'rode', text: 'Board bus 206 at stop D2 (rear door)', hint: 'Kyoto city buses: get on at the back, pay at the front when you get off.' },
    { id: 'pay', location: 'bus-front', target: 'farebox', flag: 'paid-bus', text: 'Pay the ¥230 fare beside the driver', hint: 'Tap your IC card, or drop exact coins in the fare box.' },
    { id: 'off', location: 'bus-front', target: 'door', flag: 'off', text: 'Get off at the front door' },
    { id: 'gate', location: 'gojozaka', target: 'gate', flag: 'at-temple', text: 'Walk up the slope to the Niōmon gate' },
    { id: 'ticket', location: 'kiyomizu', target: 'ticket', flag: 'temple-ticket', text: 'Buy an admission ticket (¥500)' },
    { id: 'pray', location: 'kiyomizu', target: 'hondo', flag: 'prayed', text: 'Pray at the main hall' },
    { id: 'otowa', location: 'kiyomizu', target: 'otowa', flag: 'otowa', text: 'Drink from Otowa waterfall' },
    { id: 'gion', location: 'kiyomizu', target: 'down', flag: 'at-gion', text: 'Walk down to Gion' },
    { id: 'shijo', location: 'gion', target: 'shijo', flag: 'zone:shijo', text: 'Stroll Hanamikoji-dōri to Shijō-dōri', hint: 'Stay on the main street: the side alleys are private.' },
  ],
  zones: { shijo: { say: 'Shijō-dōri. A perfect Kyoto afternoon. Otsukaresama!', tone: 'good' } },
  etiquette: [
    { id: 'busq', when: 'ride-start', q: 'The bus is packed with tourists and suitcases. What helps most?', options: [
      { t: 'Move toward the front and keep my bag on my lap or between my feet', ok: true, f: 'Yes. Kyoto buses are crowded; keep aisles clear and move forward so others can board. For big luggage, use the subway or a delivery service.' },
      { t: 'Stand by the rear door so I can see out', f: 'Blocking the rear door stops others boarding. Move toward the front.' },
    ] },
    { id: 'clap', when: 'prayed', q: 'At a Buddhist temple like Kiyomizu-dera, do you clap when you pray?', options: [
      { t: 'No: bow, palms together, pray quietly', ok: true, f: 'Right. Clapping is for Shinto shrines (two bows, two claps, one bow). At temples, press your palms together silently.' },
      { t: 'Yes, two claps like at a shrine', f: 'Clapping is a Shinto shrine custom. At Buddhist temples, pray silently with palms together.' },
    ] },
    { id: 'maikoq', when: 'at-gion', q: 'A maiko (apprentice geisha) walks past on her way to work. What do you do?', options: [
      { t: 'Give her space and don\'t chase her for photos', ok: true, f: 'Yes. Maiko are working; blocking their way or photographing them in private alleys has led to bans and fines.' },
      { t: 'Ask her to stop for a selfie', f: 'Please don\'t: they\'re on the way to appointments, and harassment of maiko is a big problem in Gion.' },
    ] },
  ],
  phrases: {
    ...JA_PHRASES,
    orimasu: { local: '降ります', ro: 'Orimasu', en: 'I\'m getting off' },
    otsukare: { local: 'お疲れ様', ro: 'Otsukaresama', en: 'Good work (after effort)' },
  },
  scripts: {
    businfo: {
      id: 'businfo', title: 'Bus Information', sub: '市バス・地下鉄案内所', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Konnichiwa! Where would you like to go?', local: 'こんにちは！どちらまで？' }, options: [{ t: 'Kiyomizu-dera, please', show: '!route', next: 'b' }, { t: 'Thanks, I know where to go', show: 'route', next: null }] },
        { id: 'b', staff: { text: 'Bus 206 or 86 from stop D2. Get off at Kiyomizu-michi or Gojōzaka, about 15 minutes.' }, text: 'Board at the **rear** door. Pay **¥230** at the front when you get off: IC card or exact coins. Big suitcases? Use a delivery service; buses are crowded.', options: [
          { t: 'D2, bus 206. Arigatō gozaimasu!', effects: [{ phrase: 'arigato', emote: 'bow', flag: 'route', say: 'Stop D2, bus 206, board at the back.', tone: 'good' }], next: null },
        ] },
      ],
    },
    pass: {
      id: 'pass', title: 'Pass machine', sub: '地下鉄・バス一日券', tone: 'kiosk', start: 'a',
      screens: [{ id: 'a', title: 'Subway & Bus 1-Day Pass', text: '¥1,100 for unlimited city buses and subway today. Worth it if you take four or more rides; for one bus trip, just tap your IC card (¥230).', options: [{ t: 'I\'ll pay per ride with my ICOCA', next: null }] }],
    },
    busfare: {
      id: 'busfare', title: 'Fare box', sub: '運賃箱 · ¥230', tone: 'kiosk', start: 'a',
      screens: [
        { id: 'a', title: '¥230', text: 'The flat fare is ¥230 anywhere in the city area. IC balance: {ic}. Cash: {cash}.', options: [
          { t: 'Tap my ICOCA on the reader', enable: 'ic>=230', next: 'ic' },
          { t: 'Pay with coins', enable: 'cash>=230', next: 'coins' },
          { t: 'I only have a ¥1,000 note', effects: [{ log: { who: 'note', text: 'Use the change slot on the fare box first: it breaks ¥1,000 into coins. Then pay the exact ¥230.' } }] },
        ] },
        { id: 'ic', options: [], action: { kind: 'drag', prompt: 'Touch your ICOCA to the reader', item: '💳', itemLabel: 'ICOCA', target: '📟', targetLabel: 'Reader', effects: [{ pay: { amount: 230, from: 'ic' }, sfx: 'beep' }], next: 'done' } },
        { id: 'coins', options: [], action: { kind: 'drag', prompt: 'Drop exact coins (¥230) into the fare box', item: '🪙', itemLabel: '¥230', target: '▭', targetLabel: 'Fare box', effects: [{ pay: { amount: 230, from: 'cash' }, sfx: 'coin' }], next: 'done' } },
        { id: 'done', staff: { text: 'Arigatō gozaimashita.', local: 'ありがとうございました。' }, options: [{ t: 'Arigatō gozaimasu', effects: [{ phrase: 'arigato', manners: 1, flag: 'paid-bus', say: 'Paid. Off you get, through the front door.', tone: 'good' }], next: null }] },
      ],
    },
    yatsuhashi: {
      id: 'yatsuhashi', title: 'Yatsuhashi shop', sub: '八ツ橋', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Dōzo! Please try a sample.', local: 'どうぞ、ご試食ください。' }, text: 'A tray of soft cinnamon yatsuhashi, Kyoto\'s classic sweet.', options: [
          { t: 'Take one piece and say thank you', effects: [{ phrase: 'arigato', manners: 1, log: { who: 'note', text: 'One sample each is the norm. Buying a box is a nice thank-you, but not required.' } }], next: null },
          { t: 'Take a handful', effects: [{ log: { who: 'note', text: 'Samples are one each. Taking a handful is seen as greedy.' } }], next: null },
        ] },
      ],
    },
    admission: {
      id: 'admission', title: 'Admission', sub: '拝観受付', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Adults ¥500, please.', local: '大人お一人五百円です。' }, text: 'Many temple ticket booths take cash only. You have {cash}.', options: [], action: { kind: 'drag', prompt: 'Place ¥500 on the tray', item: '🪙', itemLabel: '¥500', target: '🍽️', targetLabel: 'Tray', effects: [{ pay: { amount: 500, from: 'cash' }, sfx: 'coin' }], next: 'b' } },
        { id: 'b', staff: { text: 'Here\'s your ticket. Please enjoy.' }, text: 'The ticket is a lovely paper card; keep it as a souvenir.', options: [{ t: 'Arigatō gozaimasu', effects: [{ phrase: 'arigato', emote: 'bow', flag: 'temple-ticket' }], next: null }] },
      ],
    },
    pray: {
      id: 'pray', title: 'Main hall', sub: '本堂', tone: 'light', start: 'a',
      screens: [
        { id: 'a', text: 'In front of the main hall is an offering box. How do you pray at a Buddhist temple?', options: [
          { t: 'A coin in the box, a bow, palms together, a silent prayer', next: 'b' },
          { t: 'Two bows, two claps, one bow', effects: [{ log: { who: 'note', text: 'That\'s for Shinto shrines. At a Buddhist temple, no clapping: palms together, quietly.' } }] },
        ] },
        { id: 'b', options: [], action: { kind: 'drag', prompt: 'Toss a coin gently into the offering box', item: '🪙', itemLabel: '¥5', target: '🗃️', targetLabel: 'Offering box', effects: [{ cash: -5, sfx: 'coin' }], next: 'c' } },
        { id: 'c', options: [], action: { kind: 'hold', prompt: 'Palms together, eyes closed: hold for a quiet prayer', target: '🙏', targetLabel: 'Pray', seconds: 2, effects: [{ emote: 'pray', manners: 1, flag: 'prayed', say: 'A quiet moment above the city. The view from the stage is famous.', tone: 'good' }], next: null } },
      ],
    },
    otowa: {
      id: 'otowa', title: 'Otowa Waterfall', sub: '音羽の滝', tone: 'light', start: 'a',
      screens: [{ id: 'a', text: 'Three streams fall from the rock: for long life, success in study, and luck in love. Visitors catch the water in a cup on a long pole.', options: [
        { t: 'Choose one stream and drink', effects: [{ manners: 1, flag: 'otowa', say: 'One stream, one wish. Drinking from all three is said to be greedy.', tone: 'good' }], next: null },
        { t: 'Drink from all three', effects: [{ flag: 'otowa', say: 'Tradition says that\'s greedy, and the wishes cancel out. One stream next time!', tone: 'info' }], next: null },
      ] }],
    },
    maiko: {
      id: 'maiko', title: 'Hanamikoji', sub: '花見小路', tone: 'light', start: 'a',
      screens: [{ id: 'a', text: 'A maiko in a bright kimono walks quickly past, on her way to an appointment.', options: [
        { t: 'Step aside and let her pass', effects: [{ manners: 1, flag: 'at-gion', say: 'A respectful moment. Gion is a neighbourhood people live and work in.', tone: 'good' }], next: null },
        { t: 'Follow her for a photo', effects: [{ flag: 'at-gion', say: 'Please don\'t follow or block maiko. Photos on Gion\'s private streets can mean a ¥10,000 fine.', tone: 'bad' }], next: null },
      ] }],
    },
  },
  rides: { main: { car: 'citybus', label: 'City bus 206 for Kitaōji', via: 'Higashiyama-dōri to Kiyomizu-michi, about 15 min (time-lapse)', arrive: { location: 'bus-front', spawn: 'seat' }, flag: 'rode', doors: 'left',
    stops: [{ name: 'Kyoto Station', local: '京都駅前', min: 0 }, { name: 'Shichijō Keihan-mae', local: '七条京阪前', min: 4 }, { name: 'Hakubutsukan Sanjūsangendō-mae', local: '博物館三十三間堂前', min: 2 }, { name: 'Higashiyama Shichijō', local: '東山七条', min: 2 }, { name: 'Umamachi', local: '馬町', min: 2 }, { name: 'Gojōzaka', local: '五条坂', min: 2 }, { name: 'Kiyomizu-michi', local: '清水道', min: 2 }] } },
};
