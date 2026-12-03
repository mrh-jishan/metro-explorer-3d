import type { GameMission, LocationDef, SignDef } from '../types';
import { arrivalsHall, baggageHall, immigrationHall, uiFrom, type AirportTheme } from '../locations/airports';
import { SHINJUKU } from '../locations/tokyo';
import { atmScript, gateLine, labelAmounts } from './common';
import { JA_PHRASES, JPY } from './tokyoArrival';
import { japanEntryObjectives, japanEntryScripts, japanForms, traveller } from './japanEntry';

/**
 * Narita Airport Terminal 1 arrival. Same entry steps as Haneda (Visit Japan
 * Web QR or paper forms), then the station on B1: JR Narita Express straight
 * to Shinjuku (≈ ¥3,250 reserved), or Keisei to Nippori: Skyliner (≈ ¥2,580,
 * ~36 min) or the cheaper Main Line Limited Express (≈ ¥1,050, ~75 min), then
 * the JR Yamanote Line across the 3D map to Shinjuku. Narita is far outside
 * the city map, so the airport trains are timed rides.
 */
const NRT: AirportTheme = { sign: '#262626', signFg: '#ffffff', sign2: '#f5c400', sign2Fg: '#1d2a2f', floor: 0xe0dbd0, wall: 0xf2f0eb };
const T = traveller('JL 61', 'Los Angeles');
const JR = '#2e8b3d', KEISEI = '#1e40af', NEX = '#b91c1c';

const atm = labelAmounts(atmScript({
  title: '7 Bank ATM', sub: 'セブン銀行', welcome: 'ようこそ · Welcome',
  cards: 'Overseas Visa, Mastercard, UnionPay, JCB and Amex cards work at 7 Bank ATMs.',
  amounts: [10_000, 20_000, 30_000, 50_000], fee: 220,
  feeText: 'This ATM charges **¥220**. Your bank may add its own foreign transaction fee.',
  advice: 'Cash is still handy in Japan. ¥20,000 to ¥30,000 is a comfortable start.',
  languages: ['English', '日本語', '中文', '한국어'],
}), ['¥10,000', '¥20,000', '¥30,000', '¥50,000']);

const IMM = immigrationHall({
  id: 'nrt-imm', name: 'Narita T1 · Immigration', local: '入国審査', t: NRT,
  visitors: { text: 'Foreign Passports', sub: '外国人 · Visitors' }, residents: { text: 'Japanese / Re-entry', sub: '日本人 · 再入国' },
  formDesk: { text: 'Entry documents', sub: '書類記入台 · Forms & pens', script: 'docs' },
  script: 'immigration', next: { location: 'nrt-bag', spawn: 'imm' }, nextLabel: 'Go to baggage claim', nextSign: { text: 'Baggage claim', sub: '手荷物受取所' },
  announce: [{ text: '入国審査を受けられるお客様は、パスポートをご用意ください。', lang: 'ja-JP', every: 50 }, { text: 'Please have your passport ready for immigration.', lang: 'en-US', every: 50 }],
});

const BAG = baggageHall({
  id: 'nrt-bag', name: 'Narita T1 · Baggage claim', local: '手荷物受取所', t: NRT,
  carousels: [{ n: '21', flight: 'JL 61 · Los Angeles' }, { n: '22', flight: 'NH 9 · Los Angeles' }], yours: '21',
  board: { title: 'Baggage 手荷物', lines: ['JL 61   LOS ANGELES    21', 'NH 9    LOS ANGELES    22', 'UA 837  SAN FRANCISCO  23', 'DL 275  SEATTLE        24'] },
  customs: {
    kind: 'egates', text: 'Customs e-gates', sub: '税関 電子申告ゲート · Visit Japan Web QR', script: 'customs',
    requires: 'docs-qr', blockedSay: 'The e-gates need the Visit Japan Web customs QR code. With a paper form, use the staffed inspection counter (red, on the left).',
    desk: { script: 'customsdesk', requires: 'docs-paper', blockedSay: 'You have the Visit Japan Web QR code: use the faster e-gates.' },
  },
  next: { location: 'nrt-arr', spawn: 'customs' }, nextLabel: 'Exit to the arrival lobby',
});

const ARR = arrivalsHall({
  id: 'nrt-arr', name: 'Narita T1 · Arrival lobby (1F)', local: '到着ロビー', t: NRT,
  atm: { text: '7 Bank', sub: 'セブン銀行 · ようこそ', color: 0xf4f4f2, accent: 0xe95513, script: 'atm' },
  kiosks: [
    { text: 'Transport information', sub: '交通案内 · Trains · buses', accent: 0x2563eb, script: 'transport', label: 'Ask at Transport information' },
    { text: 'JR East Travel Service Center', sub: "N'EX tickets · JR Pass", accent: 0x2e8b3d, script: 'nex', label: "JR counter (N'EX tickets)" },
    { text: 'Keisei Skyliner', sub: 'スカイライナー · tickets', accent: 0x1e40af, script: 'skyliner', label: 'Keisei Skyliner counter' },
    { text: 'Currency exchange', sub: '両替', accent: 0x7c5c2e, script: 'exchange', label: 'Currency exchange' },
  ],
  board: { title: 'Arrivals 到着', lines: ['09:15  JL 61   LOS ANGELES    ARRIVED', '09:30  NH 9    LOS ANGELES    ARRIVED', '09:55  UA 837  SAN FRANCISCO  LANDED', '10:20  DL 275  SEATTLE        ON TIME'] },
  trains: { text: 'Trains · JR & Keisei', sub: '鉄道 B1 · N\'EX · Skyliner', dir: 'down', to: { location: 'nrt-rail', spawn: 'esc' } },
  greeting: 'ようこそ · Welcome to Japan',
  announce: [{ text: '成田空港へようこそ。JR線、京成線は地下1階です。', lang: 'ja-JP', every: 60 }, { text: 'Welcome to Narita Airport. JR and Keisei trains are on the basement floor.', lang: 'en-US', every: 60 }],
});

const sign = (at: SignDef['at'], text: string, sub?: string, o: Partial<SignDef> = {}): SignDef => ({ at, size: [4.4, 0.8], text, sub, bg: '#262626', fg: '#ffffff', ...o });

const RAIL: LocationDef = {
  id: 'nrt-rail', name: 'Narita Airport Terminal 1 Station', nameLocal: '成田空港駅 · JR / 京成', size: [46, 28], floor: 0xd9d4c7, wall: 0xeeeeea, ceiling: 5, ambient: 'station',
  announce: [{ text: '成田エクスプレス、新宿行きです。全車指定席です。', lang: 'ja-JP', every: 45 }, { text: 'This is the Narita Express bound for Shinjuku. All seats are reserved.', lang: 'en-US', every: 45 }],
  spawns: { esc: { at: [-20, 0], heading: -Math.PI / 2 } },
  boxes: [
    // One gate line: JR (N'EX ticket) lanes north (flaps 0..1), Keisei Skyliner ticket lanes (2..3), Keisei IC lane (4).
    ...gateLine(0, [-9, -6, 3, 6, 9], 13, 0x2e8b3d),
    { at: [0, 1.5, -1.5], size: [0.4, 3, 6], color: 0xeeeeea, solid: true },
    { at: [11, 2.5, 0], size: [22, 5, 0.4], color: 0xeeeeea, solid: true },
    { at: [21.6, 1.6, -7], size: [1.6, 2.8, 12], color: 0x1f2937 },
    { at: [21.6, 2.3, -7], size: [1.62, 0.5, 12], color: 0xb91c1c },
    { at: [20.6, 0.5, -7], size: [0.3, 1, 12], color: 0xf2c94c, solid: true },
    { at: [21.6, 1.6, 7], size: [1.6, 2.8, 12], color: 0xf1f5f9 },
    { at: [21.6, 1.2, 7], size: [1.62, 0.3, 12], color: 0x1e40af },
    { at: [20.6, 0.5, 7], size: [0.3, 1, 12], color: 0xf2c94c, solid: true },
  ],
  props: [{ kind: 'ticketMachine', at: [-8, 12.6], rotY: Math.PI, text: 'きっぷ Tickets', sub: 'PASMO · Suica', accent: 0x1e40af }],
  signs: [
    sign([-0.3, 3.4, -7.5], 'JR Lines', "N'EX · 成田エクスプレス", { rotY: -Math.PI / 2, bg: JR, size: [4.4, 0.9] }),
    sign([-0.3, 3.4, 6], 'Keisei Lines', '京成線 · Skyliner · Limited Express', { rotY: -Math.PI / 2, bg: KEISEI, size: [5, 0.9] }),
    sign([12, 3.6, -0.3], "N'EX · for Shinjuku", '成田エクスプレス · Tokyo · Shinagawa · Shibuya · Shinjuku', { rotY: Math.PI, bg: NEX, size: [6, 0.8], arrow: '↑' }),
    sign([12, 3.6, 0.3], 'Keisei · for Nippori, Ueno', 'Skyliner · Limited Express', { bg: KEISEI, size: [5.4, 0.8], arrow: '↓' }),
  ],
  interactables: [
    { id: 'ticket', kind: 'machine', script: 'pasmo', at: [-8, 11.4], label: 'Buy an IC card (for the JR transfer)', radius: 2 },
    ...[-9, -6].map((z, i) => ({ id: `jr${i}`, kind: 'gate' as const, at: [-1, z] as [number, number], label: "Insert your N'EX ticket", blocks: i, radius: 1.3, gate: { pay: 'ticket' as const, dir: 'in' as const, needs: 'nex-ticket', missing: "The N'EX is reserved: buy a ticket at the JR counter upstairs.", flag: 'nex-in' } })),
    ...[3, 6].map((z, i) => ({ id: `ks${i}`, kind: 'gate' as const, at: [-1, z] as [number, number], label: 'Insert your Skyliner ticket', blocks: 2 + i, radius: 1.3, gate: { pay: 'ticket' as const, dir: 'in' as const, needs: 'sky-ticket', missing: 'The Skyliner needs a ticket from the Keisei counter.', flag: 'sky-in' } })),
    { id: 'kic', kind: 'gate', at: [-1, 9], label: 'Tap your IC card (Keisei)', blocks: 4, radius: 1.3, gate: { pay: 'ic', dir: 'in', min: 1100, flag: 'ltd-in' } },
    { id: 'nex', kind: 'train', ride: 'nex', at: [19.6, -7], label: "Board the N'EX to Shinjuku", radius: 2, requires: 'nex-in' },
    { id: 'skyliner', kind: 'train', ride: 'skyliner', at: [19.6, 5], label: 'Board the Skyliner to Nippori', radius: 2, requires: 'sky-in' },
    { id: 'ltd', kind: 'train', ride: 'ltd', at: [19.6, 9], label: 'Board the Limited Express to Nippori', radius: 2, requires: 'ltd-in' },
  ],
  walkers: [{ path: [[-20, -6], [-2, -7], [18, -8]], speed: 1.3 }, { path: [[18, 6], [-2, 6], [-20, 5]], speed: 1.2 }],
  standing: [{ at: [2, 12], heading: -Math.PI / 2, staff: true }],
};

const NIPPORI: LocationDef = {
  id: 'nippori', name: 'Nippori Station', nameLocal: '日暮里駅 · 京成 → JR', size: [40, 22], floor: 0xcfcac0, wall: 0xeceeed, ceiling: 4.5, ambient: 'station',
  announce: [{ text: '日暮里、日暮里です。JR線はお乗り換えです。', lang: 'ja-JP', every: 45 }, { text: 'Nippori. Transfer here for JR lines.', lang: 'en-US', every: 45 }],
  spawns: { train: { at: [-17, 0], heading: -Math.PI / 2 } },
  boxes: [
    // Keisei exit gates (flaps 0..2), then JR gates (flaps 9..11), then the Yamanote platform.
    ...gateLine(-9, [-3, 0, 3], 10, 0x1e40af),
    ...gateLine(4, [-3, 0, 3], 10, 0x2e8b3d),
    { at: [16, 0.5, -6.5], size: [8, 1, 0.3], color: 0xf2c94c, solid: true },
    { at: [16, 1.6, -8.2], size: [8, 2.8, 2.4], color: 0xd1d5db },
    { at: [16, 1.1, -8.2], size: [8.1, 0.3, 2.42], color: 0x9acd32 },
  ],
  signs: [
    sign([-9.3, 3, 0], 'Keisei exit', '京成線 出口 · ticket or IC', { rotY: -Math.PI / 2, bg: KEISEI, size: [4.6, 0.8] }),
    sign([3.7, 3, 0], 'JR Lines', 'JR線 乗換口 · Yamanote Line', { rotY: -Math.PI / 2, bg: JR, size: [4.6, 0.8] }),
    sign([16, 3, -6.2], 'Yamanote Line', '山手線 · for Ueno ← · → Ikebukuro, Shinjuku', { bg: '#9acd32', fg: '#1d2a2f', size: [5.6, 0.8] }),
  ],
  interactables: [
    ...[-3, 0, 3].map((z, i) => ({ id: `ko${i}`, kind: 'gate' as const, at: [-10, z] as [number, number], label: 'Exit the Keisei gates', blocks: i, radius: 1.3, gate: i < 2
      ? { pay: 'ticket' as const, dir: 'out' as const, needs: 'sky-ticket', missing: 'Ticket lanes are for Skyliner tickets. With an IC card, use the lane on the right.', flag: 'keisei-out' }
      : { pay: 'ic' as const, dir: 'out' as const, fare: 1050, flag: 'keisei-out' } })),
    ...[-3, 0, 3].map((z, i) => ({ id: `jg${i}`, kind: 'gate' as const, at: [3, z] as [number, number], label: 'Tap your IC card (JR)', blocks: 9 + i, radius: 1.3, gate: { pay: 'ic' as const, dir: 'in' as const, min: 200, flag: 'jr-in' } })),
    { id: 'yamanote', kind: 'train', ride: 'jy', at: [16, -5.6], label: 'Board the Yamanote Line to Shinjuku', radius: 2, requires: 'jr-in' },
  ],
  walkers: [{ path: [[-16, 4], [-10, 0], [3, 0], [14, -4]], speed: 1.4 }, { path: [[14, 4], [-16, 5]], speed: 1.2 }],
};

/** Shinjuku for this mission: N'EX passengers exit with their ticket; IC passengers tap out. */
const SHINJUKU_NRT: LocationDef = {
  ...SHINJUKU,
  interactables: SHINJUKU.interactables.map((it) => it.id === 'gate-a'
    ? { ...it, label: "Insert your N'EX ticket", gate: { pay: 'ticket' as const, dir: 'out' as const, needs: 'nex-ticket', missing: 'This lane is for tickets. With an IC card, use the lane on the right.', flag: 'gate-out' } }
    : it.id === 'gate-b' ? { ...it, gate: { pay: 'ic' as const, dir: 'out' as const, fare: 210, flag: 'gate-out' } } : it),
};

export const TOKYO_NARITA: GameMission = {
  ui: uiFrom(NRT),
  id: 'tokyo-narita', city: 'tokyo', title: 'Landing at Narita', icon: '🛬', minutes: 20, xp: 400,
  blurb: "Visit Japan Web or paper forms, customs, then N'EX, Skyliner or Keisei Limited Express into Tokyo.",
  intro: 'Your flight JL 61 from Los Angeles just landed at Narita Terminal 1, about 60 km from central Tokyo. Get your entry documents ready, clear immigration and customs, then pick your train: the direct Narita Express to Shinjuku, or Keisei to Nippori and the Yamanote Line.',
  summary: "You entered Japan (QR or paper), cleared customs and chose your train into Tokyo: the N'EX straight to Shinjuku, or Keisei to Nippori and the Yamanote Line.",
  currency: JPY, wallet: { cash: 0, card: 150_000 }, lang: 'ja-JP',
  start: { location: 'nrt-imm', spawn: 'gate' },
  locations: { 'nrt-imm': IMM, 'nrt-bag': BAG, 'nrt-arr': ARR, 'nrt-rail': RAIL, nippori: NIPPORI, shinjuku: SHINJUKU_NRT },
  objectives: [
    ...japanEntryObjectives({ imm: 'nrt-imm', bag: 'nrt-bag', flight: 'JL 61', carousel: '21' }),
    { id: 'cash', location: 'nrt-arr', target: 'atm', flag: 'cash', text: 'Get some yen from the 7 Bank ATM' },
    { id: 'mode', location: 'nrt-arr', target: 'kiosk0', flag: 'mode', text: 'Choose your train into Tokyo at Transport information' },
    { id: 'nex-t', when: 'mode-nex', location: 'nrt-arr', target: 'kiosk1', flag: 'nex-ticket', text: "Buy an N'EX ticket at the JR counter", hint: 'All seats are reserved; the ticket shows your car and seat.' },
    { id: 'sky-t', when: 'mode-sky', location: 'nrt-arr', target: 'kiosk2', flag: 'sky-ticket', text: 'Buy a Skyliner ticket at the Keisei counter' },
    { id: 'down', when: 'mode', location: 'nrt-arr', target: 'escalator', flag: 'zone:escalator', text: 'Take the escalator down to the trains (B1)' },
    { id: 'ic', when: 'mode&!mode-nex', location: 'nrt-rail', target: 'ticket', flag: 'ic', text: 'Buy an IC card for the JR transfer at Nippori', hint: 'Keisei trains end at Nippori; the JR Yamanote Line takes you to Shinjuku.' },
    { id: 'nex-in', when: 'mode-nex', location: 'nrt-rail', target: 'jr0', flag: 'nex-in', text: "Pass the JR gates with your N'EX ticket" },
    { id: 'sky-in', when: 'mode-sky', location: 'nrt-rail', target: 'ks0', flag: 'sky-in', text: 'Pass the Keisei gates with your Skyliner ticket' },
    { id: 'ltd-in', when: 'mode-ltd', location: 'nrt-rail', target: 'kic', flag: 'ltd-in', text: 'Tap your IC card at the Keisei gate' },
    { id: 'nex', when: 'mode-nex', location: 'nrt-rail', target: 'nex', flag: 'rode', text: "Board the N'EX and ride to Shinjuku", hint: 'Lock big suitcases in the racks at the car ends.' },
    { id: 'sky', when: 'mode-sky', location: 'nrt-rail', target: 'skyliner', flag: 'rode', text: 'Board the Skyliner to Nippori' },
    { id: 'ltd', when: 'mode-ltd', location: 'nrt-rail', target: 'ltd', flag: 'rode', text: 'Board the Limited Express to Nippori' },
    { id: 'nip-out', when: 'mode-sky', location: 'nippori', target: 'ko0', flag: 'keisei-out', text: 'Exit the Keisei gates with your Skyliner ticket' },
    { id: 'nip-out2', when: 'mode-ltd', location: 'nippori', target: 'ko2', flag: 'keisei-out', text: 'Tap out at the Keisei IC gate (right lane)' },
    { id: 'jr-in', when: 'mode&!mode-nex', location: 'nippori', target: 'jg1', flag: 'jr-in', text: 'Tap into JR with your IC card' },
    { id: 'jy', when: 'mode&!mode-nex', location: 'nippori', target: 'yamanote', flag: 'rode2', text: 'Ride the Yamanote Line to Shinjuku', hint: 'Toward Ikebukuro and Shinjuku (outer loop), about 25 minutes.' },
    { id: 'out', when: 'mode-nex', location: 'shinjuku', target: 'gate-a', flag: 'gate-out', text: "Exit the gates at Shinjuku with your N'EX ticket", hint: 'Insert the ticket; it is kept at your final station.' },
    { id: 'out2', when: '!mode-nex', location: 'shinjuku', target: 'gate-b', flag: 'gate-out', text: 'Tap out with your IC card at Shinjuku' },
    { id: 'east', location: 'shinjuku', target: 'exit-east', flag: 'zone:exit-east', text: 'Find the East Exit (東口) toward your hotel' },
  ],
  zones: {
    residents: { when: '!immigration', say: 'This lane is for Japanese nationals and residents. Visitors use the Foreign Passports lane on the left.', tone: 'bad' },
    escalator: { side: { want: -1, good: 'Standing on the left. Just like locals in the Tokyo area.', bad: 'Tip: around Tokyo, stand on the left of escalators.' } },
    'exit-west': { when: '!zone:exit-east', say: 'This is the West Exit. Look for 東口 (East Exit).', tone: 'bad' },
    'exit-south': { when: '!zone:exit-east', say: 'This is the South Exit. Look for 東口 (East Exit).', tone: 'bad' },
    'exit-east': { say: '東口 · East Exit. Your hotel is a short walk away. Welcome to Tokyo!', tone: 'good' },
  },
  etiquette: [
    { id: 'reserved', when: 'nex-ticket', q: "On the N'EX, someone is sitting in your reserved seat. What do you do?", options: [
      { t: 'Politely show your ticket: "Sumimasen, kono seki..."', ok: true, f: 'Right. A polite "sumimasen" and your ticket usually sorts it out; or ask the conductor.' },
      { t: 'Sit anywhere else that\'s free', f: 'That seat may be someone else\'s reservation. Show your ticket politely.' },
    ] },
    { id: 'luggage', when: 'rode', q: 'You have a large suitcase on an airport train. Where does it go?', options: [
      { t: 'In the luggage racks at the end of the car', ok: true, f: 'Yes. On the N\'EX you can lock it with the code lock; never block the aisle or doors.' },
      { t: 'In the aisle next to my seat', f: 'Aisles must stay clear. Use the luggage racks.' },
    ] },
  ],
  phrases: { ...JA_PHRASES, seki: { local: 'すみません、この席は…', ro: 'Sumimasen, kono seki wa...', en: 'Excuse me, this seat is...' } },
  forms: japanForms(T),
  traveller: T,
  scripts: {
    ...japanEntryScripts({ flight: 'JL 61', carousel: '21', otherFlight: 'NH 9 · Los Angeles', otherCarousel: '22' }),
    atm,
    transport: {
      id: 'transport', title: 'Transport information', sub: '交通案内', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Hello! Where are you heading?', local: 'こんにちは！どちらまで？' }, options: [{ t: 'Shinjuku, please. Which train?', show: '!mode', next: 'b' }, { t: 'Thanks, I\'ve decided', show: 'mode', next: null }] },
        { id: 'b', staff: { text: 'Narita is about 60 km from the city. Three good train options:' }, text: 'Buses run too (about ¥3,600 to Shinjuku), and taxis cost over ¥20,000.', options: [
          { t: "Narita Express (N'EX)", sub: "≈ ¥3,250 reserved · ~85 min · direct to Shinjuku · JR counter", effects: [{ flag: 'mode-nex' }, { flag: 'mode', say: "N'EX: buy a ticket at the JR counter, then the trains downstairs.", tone: 'good' }], next: null },
          { t: 'Keisei Skyliner + JR Yamanote', sub: '≈ ¥2,580 + ¥210 · ~36 min to Nippori, ~25 min more · Keisei counter', effects: [{ flag: 'mode-sky' }, { flag: 'mode', say: 'Skyliner: ticket at the Keisei counter, then an IC card downstairs for the JR transfer.', tone: 'good' }], next: null },
          { t: 'Keisei Limited Express + JR Yamanote', sub: '≈ ¥1,050 with an IC card · ~75 min to Nippori · cheapest', effects: [{ flag: 'mode-ltd' }, { flag: 'mode', say: 'Limited Express: get an IC card downstairs and tap in at the Keisei gate.', tone: 'good' }], next: null },
        ] },
      ],
    },
    nex: {
      id: 'nex', title: 'JR East Travel Service Center', sub: "N'EX tickets", tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: "N'EX to Shinjuku? Reserved seat, about ¥3,250. The next train leaves in 20 minutes." }, options: [
          { t: 'Pay by card', enable: 'card>=3250&mode-nex', effects: [{ pay: { amount: 3250, from: 'card' }, sfx: 'card' }], next: 'b' },
          { t: 'Pay cash', enable: 'cash>=3250&mode-nex', effects: [{ pay: { amount: 3250, from: 'cash' }, sfx: 'coin' }], next: 'b' },
          { t: 'Just asking', next: null },
        ] },
        { id: 'b', staff: { text: 'Car 9, seat 5A. Platform downstairs; keep the ticket to exit at Shinjuku.' }, options: [{ t: 'Arigatō gozaimasu', effects: [{ phrase: 'arigato', emote: 'bow', flag: 'nex-ticket', say: "N'EX ticket: car 9, seat 5A.", tone: 'good' }], next: null }] },
      ],
    },
    skyliner: {
      id: 'skyliner', title: 'Keisei Skyliner', sub: 'スカイライナー', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Skyliner to Nippori, about ¥2,580, reserved seat. 36 minutes.' }, options: [
          { t: 'Pay by card', enable: 'card>=2580&mode-sky', effects: [{ pay: { amount: 2580, from: 'card' }, sfx: 'card' }], next: 'b' },
          { t: 'Pay cash', enable: 'cash>=2580&mode-sky', effects: [{ pay: { amount: 2580, from: 'cash' }, sfx: 'coin' }], next: 'b' },
          { t: 'Just asking', next: null },
        ] },
        { id: 'b', staff: { text: 'Here you go. At Nippori, change to the JR Yamanote Line for Shinjuku.' }, options: [{ t: 'Arigatō gozaimasu', effects: [{ phrase: 'arigato', emote: 'bow', flag: 'sky-ticket', say: 'Skyliner ticket bought. Next: an IC card for the JR transfer.', tone: 'good' }], next: null }] },
      ],
    },
    exchange: { id: 'exchange', title: 'Currency exchange', sub: '両替', tone: 'light', start: 'a', screens: [{ id: 'a', staff: { text: 'Welcome! We exchange cash.', local: 'いらっしゃいませ。' }, text: 'Exchange counters work, but ATMs usually give a better rate.', options: [{ t: 'I\'ll use the ATM, thank you', next: null }] }] },
    kioskinfo: { id: 'kioskinfo', title: 'Counter', tone: 'light', start: 'a', screens: [{ id: 'a', staff: { text: 'Hello! How can I help?' }, options: [{ t: 'Just looking, thanks', next: null }] }] },
    pasmo: {
      id: 'pasmo', title: 'Ticket machine', sub: 'Keisei · PASMO', tone: 'kiosk', start: 'a',
      screens: [{ id: 'a', title: 'New PASMO', text: 'Includes a ¥500 deposit, refunded when you return the card. **Cash only.** You have {cash}.', options: [
        ...[2000, 3000, 5000].map((a) => ({ t: `¥${a.toLocaleString('en-US')}`, sub: `¥${(a - 500).toLocaleString('en-US')} to ride`, enable: `cash>=${a}`, effects: [{ cash: -a, ic: { issue: 'PASMO', balance: a - 500 }, flag: 'ic', sfx: 'coin' as const, say: `PASMO issued with ¥${(a - 500).toLocaleString('en-US')} to ride.`, tone: 'good' as const }], next: null })),
        { t: 'I have no cash yet', show: '!cash>=2000', effects: [{ say: 'Ticket machines take cash only. The ATM is in the arrival lobby upstairs.', tone: 'bad' }], next: null },
      ] }],
    },
  },
  rides: {
    nex: { car: 'nex', label: "Narita Express to Shinjuku", via: 'Tokyo, Shinagawa, Shibuya, Shinjuku (time-lapse)', arrive: { location: 'shinjuku', spawn: 'platform' }, flag: 'rode', doors: 'left',
      stops: [{ name: 'Narita Airport T1', local: '成田空港', min: 0, tunnel: true }, { name: 'Airport Terminal 2·3', local: '空港第2ビル', min: 2, tunnel: true }, { name: 'Tokyo', local: '東京', min: 55, tunnel: true }, { name: 'Shinagawa', local: '品川', min: 10 }, { name: 'Shibuya', local: '渋谷', min: 12 }, { name: 'Shinjuku', local: '新宿', min: 7 }] },
    skyliner: { car: 'skyliner', label: 'Keisei Skyliner to Nippori', via: 'Non-stop to Nippori, ~36 min (time-lapse)', arrive: { location: 'nippori', spawn: 'train' }, flag: 'rode', doors: 'right',
      stops: [{ name: 'Narita Airport T1', local: '成田空港', min: 0, tunnel: true }, { name: 'Airport Terminal 2·3', local: '空港第2ビル', min: 2, tunnel: true }, { name: 'Nippori', local: '日暮里', min: 36 }] },
    ltd: { car: 'jp-commuter', label: 'Keisei Limited Express to Nippori', via: 'Main Line, ~75 min (time-lapse)', arrive: { location: 'nippori', spawn: 'train' }, flag: 'rode', doors: 'right',
      stops: [{ name: 'Narita Airport T1', local: '成田空港', min: 0, tunnel: true }, { name: 'Airport Terminal 2·3', local: '空港第2ビル', min: 2, tunnel: true }, { name: 'Keisei Narita', local: '京成成田', min: 6 }, { name: 'Keisei Sakura', local: '京成佐倉', min: 9 }, { name: 'Yachiyodai', local: '八千代台', min: 12 }, { name: 'Funabashi', local: '京成船橋', min: 12 }, { name: 'Aoto', local: '青砥', min: 16 }, { name: 'Nippori', local: '日暮里', min: 10 }] },
    jy: { car: 'jp-commuter', label: 'JR Yamanote Line to Shinjuku', via: 'Ikebukuro direction (time-lapse)', from: 'nippori', to: 'shinjuku', line: 'JY', arrive: { location: 'shinjuku', spawn: 'platform' }, flag: 'rode2' },
  },
};
