import type { GameMission, LocationDef, SignDef } from '../types';
import { arrivalsHall, baggageHall, immigrationHall, uiFrom, type AirportTheme } from '../locations/airports';
import { atmScript, gateLine, labelAmounts } from './common';
import { JA_PHRASES, JPY } from './tokyoArrival';
import { japanEntryObjectives, japanEntryScripts, japanForms, traveller } from './japanEntry';

/**
 * Kansai International Airport (KIX) Terminal 1, on its island in Osaka Bay.
 * Entry documents (Visit Japan Web QR or paper), customs, a 7 Bank ATM, then
 * up to Kansai Airport Station: JR on one side (Haruka to Kyoto), Nankai on the
 * other. Nankai to Namba by the rapi:t (reserved, ≈ ¥1,490: ¥970 fare + ¥520
 * limited express) or the Airport Express (≈ ¥970 by IC, about 45 min).
 * KIX is far outside the Osaka map, so these trains are timed rides.
 */
const KIX: AirportTheme = { sign: '#263238', signFg: '#ffffff', sign2: '#f5c400', sign2Fg: '#1d2a2f', floor: 0xdedbd2, wall: 0xf3f2ee };
const T = traveller('CX 506', 'Hong Kong', { hotel: 'Hotel Dotonbori Namba', address: '1-7-21 Dotonbori, Chuo-ku, Osaka', phone: '06-1234-5678' });
const NANKAI = '#1d4ed8', JR = '#2e8b3d';

const atm = labelAmounts(atmScript({
  title: '7 Bank ATM', sub: 'セブン銀行', welcome: 'ようこそ · Welcome',
  cards: 'Overseas Visa, Mastercard, UnionPay, JCB and Amex cards work at 7 Bank ATMs.',
  amounts: [10_000, 20_000, 30_000, 50_000], fee: 220,
  feeText: 'This ATM charges **¥220**. Your bank may add its own foreign transaction fee.',
  advice: 'Street food stalls in Osaka often take cash only. ¥20,000 to ¥30,000 is a comfortable start.',
  languages: ['English', '日本語', '中文', '한국어'],
}), ['¥10,000', '¥20,000', '¥30,000', '¥50,000']);

const IMM = immigrationHall({
  id: 'kix-imm', name: 'Kansai Airport T1 · Immigration', local: '入国審査', t: KIX,
  visitors: { text: 'Foreign Passports', sub: '外国人 · Visitors' }, residents: { text: 'Japanese / Re-entry', sub: '日本人 · 再入国' },
  formDesk: { text: 'Entry documents', sub: '書類記入台 · Forms & pens', script: 'docs' },
  script: 'immigration', next: { location: 'kix-bag', spawn: 'imm' }, nextLabel: 'Go to baggage claim', nextSign: { text: 'Baggage claim', sub: '手荷物受取所' },
  announce: [{ text: '入国審査を受けられるお客様は、パスポートをご用意ください。', lang: 'ja-JP', every: 50 }, { text: 'Welcome to Kansai International Airport. Please have your passport ready.', lang: 'en-US', every: 50 }],
});

const BAG = baggageHall({
  id: 'kix-bag', name: 'Kansai Airport T1 · Baggage claim', local: '手荷物受取所', t: KIX,
  carousels: [{ n: '3', flight: 'CX 506 · Hong Kong' }, { n: '4', flight: 'SQ 618 · Singapore' }], yours: '3',
  board: { title: 'Baggage 手荷物', lines: ['CX 506  HONG KONG      3', 'SQ 618  SINGAPORE      4', 'KE 723  SEOUL/INCHEON  5', 'UA 33   LOS ANGELES    6'] },
  customs: {
    kind: 'egates', text: 'Customs e-gates', sub: '税関 電子申告ゲート · Visit Japan Web QR', script: 'customs',
    requires: 'docs-qr', blockedSay: 'The e-gates need the Visit Japan Web customs QR code. With a paper form, use the staffed inspection counter (red, on the left).',
    desk: { script: 'customsdesk', requires: 'docs-paper', blockedSay: 'You have the Visit Japan Web QR code: use the faster e-gates.' },
  },
  next: { location: 'kix-arr', spawn: 'customs' }, nextLabel: 'Exit to the arrival lobby',
});

const ARR = arrivalsHall({
  id: 'kix-arr', name: 'Kansai Airport T1 · Arrival lobby (1F)', local: '到着ロビー', t: KIX,
  atm: { text: '7 Bank', sub: 'セブン銀行 · ようこそ', color: 0xf4f4f2, accent: 0xe95513, script: 'atm' },
  kiosks: [
    { text: 'Travel information', sub: '案内所 · Trains · buses', accent: 0x2563eb, script: 'transport', label: 'Ask at Travel information' },
    { text: 'Nankai ticket office', sub: '南海 · rapi:t tickets', accent: 0x1d4ed8, script: 'nankai', label: 'Nankai ticket office (rapi:t)' },
    { text: 'JR West ticket office', sub: 'Haruka · ICOCA', accent: 0x2e8b3d, script: 'jr', label: 'JR ticket office (Haruka, ICOCA)' },
    { text: 'Currency exchange', sub: '両替', accent: 0x7c5c2e, script: 'exchange', label: 'Currency exchange' },
  ],
  board: { title: 'Arrivals 到着', lines: ['10:05  CX 506  HONG KONG      ARRIVED', '10:20  SQ 618  SINGAPORE      ARRIVED', '10:40  KE 723  SEOUL/INCHEON  LANDED', '11:15  UA 33   LOS ANGELES    ON TIME'] },
  trains: { text: 'Railways · Kansai Airport Station', sub: '鉄道 · 2F Aeroplaza · JR / Nankai', dir: 'up', to: { location: 'kix-rail', spawn: 'esc' } },
  greeting: 'ようこそ · Welcome to Kansai',
  announce: [{ text: '関西国際空港へようこそ。鉄道をご利用のお客様は、2階からエアロプラザへお進みください。', lang: 'ja-JP', every: 60 }, { text: 'Welcome to Kansai Airport. For trains, go up to the second floor and across to the Aeroplaza.', lang: 'en-US', every: 60 }],
});

const sign = (at: SignDef['at'], text: string, sub?: string, o: Partial<SignDef> = {}): SignDef => ({ at, size: [4.4, 0.8], text, sub, bg: '#263238', fg: '#ffffff', ...o });

/** Kansai Airport Station: JR gates on the left, Nankai on the right, one line. */
const RAIL: LocationDef = {
  id: 'kix-rail', name: 'Kansai Airport Station', nameLocal: '関西空港駅 · JR / 南海', size: [46, 28], floor: 0xd9d4c7, wall: 0xeeeeea, ceiling: 5, ambient: 'station',
  announce: [{ text: '特急ラピート、なんば行きです。全席指定席です。', lang: 'ja-JP', every: 45 }, { text: 'This is the rapi:t limited express for Namba. All seats are reserved.', lang: 'en-US', every: 45 }],
  spawns: { esc: { at: [-20, 0], heading: -Math.PI / 2 } },
  boxes: [
    // One gate line: JR lanes north (flaps 0..1), Nankai ticket lanes (2..3), Nankai IC lane (4).
    ...gateLine(0, [-9, -6, 3, 6, 9], 13, 0x1d4ed8),
    { at: [11, 2.5, -1.5], size: [22, 5, 0.4], color: 0xeeeeea, solid: true },
    // JR platform (Haruka, white and blue) and the Nankai rapi:t (navy, round windows).
    { at: [21.6, 1.6, -7], size: [1.6, 2.8, 12], color: 0xf8fafc },
    { at: [21.6, 1.2, -7], size: [1.62, 0.3, 12], color: 0x2563eb },
    { at: [20.6, 0.5, -7], size: [0.3, 1, 12], color: 0xf2c94c, solid: true },
    { at: [21.6, 1.6, 6], size: [1.6, 2.8, 12], color: 0x1e3a8a },
    ...[1.5, 4, 6.5, 9, 11.5].map((z) => ({ at: [20.78, 1.9, z] as [number, number, number], size: [0.04, 0.7, 0.7] as [number, number, number], color: 0x93c5fd, emissive: 0x1e3a8a })),
    { at: [20.6, 0.5, 6], size: [0.3, 1, 12], color: 0xf2c94c, solid: true },
  ],
  props: [{ kind: 'ticketMachine', at: [-8, 12.6], rotY: Math.PI, text: 'きっぷ Tickets', sub: 'ICOCA', accent: 0x2e8b3d }],
  signs: [
    sign([-0.3, 3.4, -7.5], 'JR Lines', 'JR線 · Haruka · Kansai Airport Rapid', { rotY: -Math.PI / 2, bg: JR, size: [5, 0.9] }),
    sign([-0.3, 3.4, 6], 'Nankai Line', '南海線 · Namba · rapi:t', { rotY: -Math.PI / 2, bg: NANKAI, size: [5, 0.9] }),
    sign([12, 3.6, -1.8], 'JR · Tennoji · Shin-Osaka · Kyoto', 'はるか · 関空快速', { rotY: Math.PI, bg: JR, size: [6, 0.8], arrow: '↑' }),
    sign([12, 3.6, -1.2], 'Nankai · for Namba', 'ラピート · 空港急行', { bg: NANKAI, size: [5.4, 0.8], arrow: '↓' }),
  ],
  interactables: [
    { id: 'ticket', kind: 'machine', script: 'icoca', at: [-8, 11.4], label: 'Buy an ICOCA card', radius: 2 },
    ...[-9, -6].map((z, i) => ({ id: `jr${i}`, kind: 'gate' as const, at: [-1, z] as [number, number], label: 'JR gates', blocks: i, radius: 1.3, gate: { pay: 'ticket' as const, dir: 'in' as const, needs: 'jr-ticket', missing: 'JR goes to Tennoji, Shin-Osaka and Kyoto. For Namba, use the Nankai gates on the right.', flag: 'jr-in' } })),
    ...[3, 6].map((z, i) => ({ id: `nk${i}`, kind: 'gate' as const, at: [-1, z] as [number, number], label: 'Insert your rapi:t ticket', blocks: 2 + i, radius: 1.3, gate: { pay: 'ticket' as const, dir: 'in' as const, needs: 'rapit-ticket', missing: 'The rapi:t is all reserved: buy a ticket at the Nankai office downstairs, or use the IC lane for the Airport Express.', flag: 'rapit-in' } })),
    { id: 'nkic', kind: 'gate', at: [-1, 9], label: 'Tap your IC card (Nankai)', blocks: 4, radius: 1.3, gate: { pay: 'ic', dir: 'in', min: 970, flag: 'exp-in' } },
    { id: 'rapit', kind: 'train', ride: 'rapit', at: [19.6, 4], label: 'Board the rapi:t to Namba', radius: 2, requires: 'rapit-in' },
    { id: 'express', kind: 'train', ride: 'express', at: [19.6, 9], label: 'Board the Airport Express to Namba', radius: 2, requires: 'exp-in' },
  ],
  walkers: [{ path: [[-20, -6], [-2, -7], [18, -8]], speed: 1.3 }, { path: [[18, 6], [-2, 6], [-20, 5]], speed: 1.2 }],
  standing: [{ at: [2, 12], heading: -Math.PI / 2, staff: true }],
};

/** Nankai Namba: the terminus on 3F. Ticket lanes and IC lanes out, then down toward Dotonbori. */
const NAMBA: LocationDef = {
  id: 'nankai-namba', name: 'Nankai Namba Station', nameLocal: '南海なんば駅', size: [40, 22], floor: 0xcfcac0, wall: 0xeceeed, ceiling: 5, ambient: 'station',
  announce: [{ text: 'なんば、なんば、終点です。お忘れ物のないようご注意ください。', lang: 'ja-JP', every: 40 }, { text: 'Namba, the last stop. Please take all your belongings.', lang: 'en-US', every: 40 }],
  spawns: { train: { at: [-17, 0], heading: -Math.PI / 2 } },
  boxes: [
    // Exit gates: ticket lanes (flaps 0..1), IC lane (2).
    ...gateLine(-6, [-3, 0, 3], 10, 0x1d4ed8),
    ...[[10, -10.85], [10, 10.85]].map(([x, z]) => ({ at: [x, 1.6, z] as [number, number, number], size: [6, 3.2, 0.2] as [number, number, number], color: 0x1f2937 })),
  ],
  signs: [
    sign([-6.3, 3, 0], 'Exit', '出口 · ticket or IC', { rotY: -Math.PI / 2, bg: NANKAI, size: [3.6, 0.8] }),
    sign([10, 2.6, -10.6], 'Dotonbori · Shinsaibashi', '道頓堀 · 心斎橋 · Midosuji', { bg: '#f5c400', fg: '#1d2a2f', size: [5.6, 0.8], arrow: '↑' }),
    sign([10, 2.6, 10.6], 'Namba Parks', 'なんばパークス', { rotY: Math.PI, bg: '#f5c400', fg: '#1d2a2f', size: [4, 0.8] }),
  ],
  interactables: [
    ...[-3, 0, 3].map((z, i) => ({ id: `out${i}`, kind: 'gate' as const, at: [-7, z] as [number, number], label: i < 2 ? 'Insert your ticket' : 'Tap your IC card', blocks: i, radius: 1.3, gate: i < 2
      ? { pay: 'ticket' as const, dir: 'out' as const, needs: 'rapit-ticket', missing: 'Ticket lanes: with an IC card, use the lane on the right.', flag: 'out' }
      : { pay: 'ic' as const, dir: 'out' as const, fare: 970, flag: 'out' } })),
  ],
  zones: [{ id: 'exit-dotonbori', at: [10, -9.4], size: [6, 2.4] }, { id: 'exit-parks', at: [10, 9.4], size: [6, 2.4] }],
  walkers: Array.from({ length: 8 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-17, -6 + k * 1.6], [16, 6 - k * 1.6]], speed: 1.3 })),
};

export const OSAKA_KANSAI: GameMission = {
  id: 'osaka-kansai', city: 'osaka', title: 'Landing at Kansai', icon: '🛬', minutes: 20, xp: 400,
  ui: uiFrom(KIX),
  blurb: 'Entry forms, customs, a 7 Bank ATM, then the Nankai rapi:t or Airport Express to Namba.',
  intro: 'Your flight CX 506 from Hong Kong just landed at Kansai International Airport, on an island in Osaka Bay. Get your entry documents ready, clear immigration and customs, then take Nankai to Namba, the heart of Minami.',
  summary: 'You entered Japan (QR or paper), cleared customs, chose between the rapi:t and the Airport Express, and walked out of Nankai Namba toward Dotonbori.',
  currency: JPY, wallet: { cash: 0, card: 150_000 }, lang: 'ja-JP',
  start: { location: 'kix-imm', spawn: 'gate' },
  locations: { 'kix-imm': IMM, 'kix-bag': BAG, 'kix-arr': ARR, 'kix-rail': RAIL, 'nankai-namba': NAMBA },
  objectives: [
    ...japanEntryObjectives({ imm: 'kix-imm', bag: 'kix-bag', flight: 'CX 506', carousel: '3' }),
    { id: 'cash', location: 'kix-arr', target: 'atm', flag: 'cash', text: 'Get some yen from the 7 Bank ATM' },
    { id: 'mode', location: 'kix-arr', target: 'kiosk0', flag: 'mode', text: 'Ask Travel information how to get to Namba' },
    { id: 'rapit-t', when: 'mode-rapit', location: 'kix-arr', target: 'kiosk1', flag: 'rapit-ticket', text: 'Buy a rapi:t ticket at the Nankai office', hint: 'All seats are reserved; your ticket shows the car and seat.' },
    { id: 'up', when: 'mode', location: 'kix-arr', target: 'escalator', flag: 'zone:escalator', text: 'Go up to Kansai Airport Station (2F)', hint: 'In Osaka, people stand on the RIGHT of escalators.' },
    { id: 'ic', when: 'mode-exp', location: 'kix-rail', target: 'ticket', flag: 'ic', text: 'Buy an ICOCA card at the ticket machine', hint: 'ICOCA is the Kansai IC card; it also works in Tokyo and most of Japan.' },
    { id: 'rapit-in', when: 'mode-rapit', location: 'kix-rail', target: 'nk0', flag: 'rapit-in', text: 'Pass the Nankai gates with your rapi:t ticket', hint: 'Nankai is on the right; JR is on the left.' },
    { id: 'exp-in', when: 'mode-exp', location: 'kix-rail', target: 'nkic', flag: 'exp-in', text: 'Tap into Nankai with your ICOCA', hint: 'Nankai is on the right; JR is on the left.' },
    { id: 'rapit', when: 'mode-rapit', location: 'kix-rail', target: 'rapit', flag: 'rode', text: 'Board the rapi:t (the blue train with round windows)' },
    { id: 'express', when: 'mode-exp', location: 'kix-rail', target: 'express', flag: 'rode', text: 'Board the Airport Express to Namba', hint: 'Keep your suitcase out of the doorway.' },
    { id: 'out', when: 'mode-rapit', location: 'nankai-namba', target: 'out0', flag: 'out', text: 'Exit the gates with your ticket' },
    { id: 'out2', when: 'mode-exp', location: 'nankai-namba', target: 'out2', flag: 'out', text: 'Tap out with your ICOCA' },
    { id: 'dotonbori', location: 'nankai-namba', target: 'exit-dotonbori', flag: 'zone:exit-dotonbori', text: 'Head out toward Dotonbori (道頓堀)' },
  ],
  zones: {
    residents: { when: '!immigration', say: 'This lane is for Japanese nationals and residents. Visitors use the Foreign Passports lane on the left.', tone: 'bad' },
    escalator: { side: { want: 1, good: 'Standing on the right. That\'s the Osaka way (Tokyo stands on the left).', bad: 'Tip: in Osaka, people stand on the RIGHT and walk on the left, the opposite of Tokyo.' } },
    'exit-parks': { when: '!zone:exit-dotonbori', say: 'This way is Namba Parks. Dotonbori is the other exit (follow 道頓堀).', tone: 'bad' },
    'exit-dotonbori': { say: '道頓堀 · Dotonbori is a short walk north. Welcome to Osaka!', tone: 'good' },
  },
  etiquette: [
    { id: 'luggage', when: 'rode', q: 'Your train is filling up and you have a big suitcase. Where does it go?', options: [
      { t: 'Out of the way: the luggage rack or against my knees, never in the doorway', ok: true, f: 'Right. Airport trains get busy near Namba; keep doors and aisles clear.' },
      { t: 'In the doorway, so I can get off quickly', f: 'Doorways must stay clear for people getting on and off.' },
    ] },
    { id: 'phone', when: 'rode', q: 'Your phone rings on the train. What do you do?', options: [
      { t: 'Let it go silent and reply by message', ok: true, f: 'Yes. Phones on silent ("manner mode") and no calls on trains.' },
      { t: 'Answer quietly', f: 'Talking on the phone on Japanese trains is considered rude, even quietly.' },
    ] },
  ],
  phrases: { ...JA_PHRASES, ookini: { local: 'おおきに', ro: 'Ōkini', en: 'Thanks (Osaka dialect)' } },
  forms: japanForms(T),
  traveller: T,
  scripts: {
    ...japanEntryScripts({ flight: 'CX 506', carousel: '3', otherFlight: 'SQ 618 · Singapore', otherCarousel: '4' }),
    atm,
    transport: {
      id: 'transport', title: 'Travel information', sub: '案内所', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Hello! Where are you heading?', local: 'こんにちは！どちらまで？' }, options: [{ t: 'Namba, please. Which train?', show: '!mode', next: 'b' }, { t: 'Thanks, I\'ve decided', show: 'mode', next: null }] },
        { id: 'b', staff: { text: 'For Namba, take Nankai from the station upstairs. Two good options:' }, text: 'JR\'s Haruka goes to Tennoji, Shin-Osaka and Kyoto instead. Buses to Namba (OCAT) run too.', options: [
          { t: 'Nankai rapi:t (limited express)', sub: '≈ ¥1,490 reserved · about 38 min · ticket at the Nankai office', effects: [{ flag: 'mode-rapit' }, { flag: 'mode', say: 'rapi:t: buy a ticket at the Nankai office, then go up to the station.', tone: 'good' }], next: null },
          { t: 'Nankai Airport Express', sub: '≈ ¥970 with an IC card · about 45 min · cheapest', effects: [{ flag: 'mode-exp' }, { flag: 'mode', say: 'Airport Express: go up to the station and buy an ICOCA at the machine.', tone: 'good' }], next: null },
        ] },
      ],
    },
    nankai: {
      id: 'nankai', title: 'Nankai ticket office', sub: '南海電鉄 · rapi:t', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'rapi:t to Namba? Regular seat, ¥1,490. The next one leaves in 15 minutes.' }, options: [
          { t: 'Pay by card', enable: 'card>=1490&mode-rapit', effects: [{ pay: { amount: 1490, from: 'card' }, sfx: 'card' }], next: 'b' },
          { t: 'Pay cash', enable: 'cash>=1490&mode-rapit', effects: [{ pay: { amount: 1490, from: 'cash' }, sfx: 'coin' }], next: 'b' },
          { t: 'Just asking', next: null },
        ] },
        { id: 'b', staff: { text: 'Car 5, seat 12A. Keep the ticket: you need it to exit at Namba.' }, options: [{ t: 'Arigatō gozaimasu', effects: [{ phrase: 'arigato', emote: 'bow', flag: 'rapit-ticket', say: 'rapi:t ticket: car 5, seat 12A.', tone: 'good' }], next: null }] },
      ],
    },
    jr: {
      id: 'jr', title: 'JR West ticket office', sub: 'Haruka · ICOCA', tone: 'light', start: 'a',
      screens: [{ id: 'a', staff: { text: 'Hello! The Haruka goes to Tennoji, Shin-Osaka and Kyoto.' }, text: 'Heading to Kyoto later? Visitors can buy a discounted Haruka ticket with an ICOCA card here. For Namba today, Nankai is the direct line.', options: [{ t: 'Thanks, I\'m going to Namba', next: null }] }],
    },
    exchange: { id: 'exchange', title: 'Currency exchange', sub: '両替', tone: 'light', start: 'a', screens: [{ id: 'a', staff: { text: 'Welcome! We exchange cash.', local: 'いらっしゃいませ。' }, text: 'Exchange counters work, but ATMs usually give a better rate.', options: [{ t: 'I\'ll use the ATM, thank you', next: null }] }] },
    kioskinfo: { id: 'kioskinfo', title: 'Counter', tone: 'light', start: 'a', screens: [{ id: 'a', staff: { text: 'Hello! How can I help?' }, options: [{ t: 'Just looking, thanks', next: null }] }] },
    icoca: {
      id: 'icoca', title: 'Ticket machine', sub: 'JR West · ICOCA', tone: 'kiosk', start: 'a',
      screens: [{ id: 'a', title: 'New ICOCA', text: 'Includes a ¥500 deposit, refunded when you return the card. **Cash only.** You have {cash}.', options: [
        ...[2000, 3000, 5000].map((a) => ({ t: `¥${a.toLocaleString('en-US')}`, sub: `¥${(a - 500).toLocaleString('en-US')} to ride`, enable: `cash>=${a}`, effects: [{ cash: -a, ic: { issue: 'ICOCA', balance: a - 500 }, flag: 'ic', sfx: 'coin' as const, say: `ICOCA issued with ¥${(a - 500).toLocaleString('en-US')} to ride.`, tone: 'good' as const }], next: null })),
        { t: 'I have no cash yet', show: '!cash>=2000', effects: [{ say: 'Ticket machines take cash only. The 7 Bank ATM is in the arrival lobby downstairs.', tone: 'bad' }], next: null },
      ] }],
    },
  },
  rides: {
    rapit: { car: 'rapit', label: 'Nankai rapi:t to Namba', via: 'Rinku Town, Kishiwada, Sakai, Shin-Imamiya, Namba (time-lapse)', arrive: { location: 'nankai-namba', spawn: 'train' }, flag: 'rode', doors: 'left',
      stops: [{ name: 'Kansai Airport', local: '関西空港', min: 0 }, { name: 'Rinku Town', local: 'りんくうタウン', min: 6 }, { name: 'Izumisano', local: '泉佐野', min: 3 }, { name: 'Kishiwada', local: '岸和田', min: 7 }, { name: 'Sakai', local: '堺', min: 10 }, { name: 'Tengachaya', local: '天下茶屋', min: 6 }, { name: 'Shin-Imamiya', local: '新今宮', min: 3 }, { name: 'Namba', local: 'なんば', min: 3 }] },
    express: { car: 'nankai', label: 'Nankai Airport Express to Namba', via: 'All the way up the coast, about 45 min (time-lapse)', arrive: { location: 'nankai-namba', spawn: 'train' }, flag: 'rode', doors: 'left',
      stops: [{ name: 'Kansai Airport', local: '関西空港', min: 0 }, { name: 'Rinku Town', local: 'りんくうタウン', min: 6 }, { name: 'Izumisano', local: '泉佐野', min: 3 }, { name: 'Kaizuka', local: '貝塚', min: 6 }, { name: 'Kishiwada', local: '岸和田', min: 4 }, { name: 'Izumiōtsu', local: '泉大津', min: 5 }, { name: 'Hagoromo', local: '羽衣', min: 3 }, { name: 'Sakai', local: '堺', min: 6 }, { name: 'Tengachaya', local: '天下茶屋', min: 6 }, { name: 'Shin-Imamiya', local: '新今宮', min: 3 }, { name: 'Namba', local: 'なんば', min: 3 }] },
  },
};
