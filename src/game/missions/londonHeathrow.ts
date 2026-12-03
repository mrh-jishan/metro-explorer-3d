import type { GameMission, LocationDef, Script, SignDef } from '../types';
import { arrivalsHall, baggageHall, immigrationHall, uiFrom, type AirportTheme } from '../locations/airports';
import { atmScript, gateLine, labelAmounts } from './common';

/**
 * Heathrow Terminal 2 arrival: UK Border (ePassport gates or a Border Force
 * desk), baggage reclaim and the green/red customs channels, arrivals (cash
 * machine with the "charge in your home currency?" trap, bureau de change),
 * down to Heathrow Central: Elizabeth line (contactless, ≈ £13.90, ~28 min)
 * or Heathrow Express (≈ £26 walk-up, 15 min non-stop) to Paddington.
 * Heathrow signs: black text on yellow.
 */
const GBP = { symbol: '£', minor: 2, code: 'GBP' } as const;
const LHR: AirportTheme = { sign: '#ffd200', signFg: '#111111', sign2: '#1f2937', sign2Fg: '#ffffff', floor: 0xcfd0cc, wall: 0xeef0ee };
const ELIZ = '#6950a1', HEX = '#4b2e83';

const AMOUNTS = [2000, 5000, 10_000, 20_000];
/** UK cash machine with the dynamic currency conversion question. */
function ukAtm(): Script {
  const base = labelAmounts(atmScript({
    title: 'Cash machine', sub: 'Free cash withdrawals', welcome: 'Welcome',
    cards: 'Most UK cash machines are free to use; your own bank may still charge a foreign fee.',
    amounts: AMOUNTS, fee: 0, feeText: 'This machine doesn\'t charge a fee. Your bank may charge its own.',
    advice: 'London is nearly cashless: contactless works for the Tube, buses and almost every shop. £20 to £50 is plenty.',
    languages: ['English', 'Français', '日本語', '한국어'],
  }), ['£20', '£50', '£100', '£200']);
  const screens = base.screens.flatMap((s) => {
    const m = s.id.match(/^fee(\d)$/);
    if (!m) return [s];
    const i = Number(m[1]);
    return [
      { ...s, options: s.options.map((o, k) => (k === 0 ? { ...o, next: `dcc${i}` } : o)) },
      {
        id: `dcc${i}`, title: 'Currency conversion', text: 'Your card is from abroad. Would you like to be charged in **your home currency** at our exchange rate, or in **GBP**?',
        options: [
          { t: 'Charge me in GBP (decline conversion)', effects: [{ manners: 1, say: 'Smart: declining the conversion lets your own bank use the real exchange rate.', tone: 'good' as const }], next: `takecard${i}` },
          { t: 'Charge me in my home currency', effects: [{ card: -Math.round(AMOUNTS[i] * 0.08), say: 'That used the machine\'s rate, about 8% worse. Always choose the local currency (GBP).', tone: 'bad' as const }], next: `takecard${i}` },
        ],
      },
    ];
  });
  return { ...base, screens };
}

const BORDER = immigrationHall({
  id: 'lhr-border', name: 'Heathrow T2 · UK Border', local: 'Border Force', t: LHR,
  visitors: { text: 'All other passports', sub: 'Border Force desks' }, residents: { text: 'UK passports', sub: 'UK nationals' },
  egates: { text: 'ePassport gates', sub: 'UK, EU, US, Japan, Korea & more' },
  script: 'border', next: { location: 'lhr-bag', spawn: 'imm' }, nextLabel: 'Go to baggage reclaim', nextSign: { text: 'Baggage reclaim', sub: 'Way out' },
  announce: [{ text: 'Welcome to the United Kingdom. Eligible passport holders may use the ePassport gates.', lang: 'en-GB', every: 50 }],
});

const BAG = baggageHall({
  id: 'lhr-bag', name: 'Heathrow T2 · Baggage reclaim', t: LHR,
  carousels: [{ n: '7', flight: 'NH 211 · Tokyo Haneda' }, { n: '8', flight: 'KE 907 · Seoul Incheon' }], yours: '7',
  board: { title: 'Baggage reclaim', lines: ['NH 211  TOKYO HND   7', 'KE 907  SEOUL ICN   8', 'UA 918  WASHINGTON  9', 'LH 900  FRANKFURT  10'] },
  customs: { kind: 'channels', green: 'Nothing to declare', greenSub: 'Green channel', red: 'Goods to declare', redSub: 'Red channel', script: 'ukcustoms' },
  next: { location: 'lhr-arr', spawn: 'customs' }, nextLabel: 'Exit to arrivals',
});

const ARR = arrivalsHall({
  id: 'lhr-arr', name: 'Heathrow T2 · Arrivals', t: LHR,
  atm: { text: 'Cash machine', sub: 'Free cash withdrawals', color: 0x1f2937, accent: 0x0f766e, script: 'atm' },
  kiosks: [
    { text: 'Bureau de change', sub: 'Currency exchange', accent: 0xb45309, script: 'exchange', label: 'Bureau de change' },
    { text: 'Heathrow Express', sub: 'Tickets · 15 min to Paddington', accent: 0x4b2e83, script: 'hexdesk', label: 'Heathrow Express desk' },
    { text: 'Information', sub: 'Help · maps', accent: 0x1d4ed8, script: 'info', label: 'Information desk' },
  ],
  board: { title: 'Arrivals', lines: ['07:05  NH 211  TOKYO HND   LANDED', '07:20  KE 907  SEOUL ICN   ARRIVED', '07:45  UA 918  WASHINGTON  EXPECTED', '08:10  LH 900  FRANKFURT   ON TIME'] },
  trains: { text: 'Trains', sub: 'Elizabeth line · Heathrow Express · Underground', dir: 'down', to: { location: 'lhr-rail', spawn: 'esc' } },
  greeting: 'Welcome to London',
});

const sign = (at: SignDef['at'], text: string, sub?: string, o: Partial<SignDef> = {}): SignDef => ({ at, size: [4.4, 0.8], text, sub, bg: '#ffd200', fg: '#111111', ...o });

const RAIL: LocationDef = {
  id: 'lhr-rail', name: 'Heathrow Central (T2 & T3)', nameLocal: 'Elizabeth line · Heathrow Express', size: [44, 28], floor: 0xbdbab2, wall: 0xe8e6e0, ceiling: 4.5, ambient: 'station',
  announce: [{ text: 'The next Elizabeth line train to Abbey Wood, calling at Paddington, will depart from platform 3.', lang: 'en-GB', every: 45 }],
  spawns: { esc: { at: [-19, 0], heading: -Math.PI / 2 } },
  boxes: [
    // One gate line: Elizabeth line lanes (north, flaps 0..2) and Heathrow Express lanes (south, flaps 3..5), a wall between.
    ...gateLine(0, [-9, -6, -3, 3, 6, 9], 13, 0x6950a1),
    { at: [0, 1.5, 0], size: [0.4, 3, 3.6], color: 0xe8e6e0, solid: true },
    { at: [10, 2.2, 0], size: [20, 4.4, 0.4], color: 0xe8e6e0, solid: true },
    { at: [20.6, 0.5, -7], size: [0.3, 1, 12], color: 0xf2c94c, solid: true },
    { at: [21.6, 1.6, -7], size: [1.6, 2.8, 12], color: 0xf1f0f4 },
    { at: [21.6, 1.1, -7], size: [1.62, 0.3, 12], color: 0x6950a1 },
    { at: [20.6, 0.5, 7], size: [0.3, 1, 12], color: 0xf2c94c, solid: true },
    { at: [21.6, 1.6, 7], size: [1.6, 2.8, 12], color: 0xd9d4ea },
    { at: [21.6, 1.1, 7], size: [1.62, 0.3, 12], color: 0x4b2e83 },
  ],
  props: [{ kind: 'ticketMachine', at: [-8, 12.6], rotY: Math.PI, text: 'Heathrow Express', sub: 'Single £26', accent: 0x4b2e83, color: 0xece9f3 }],
  signs: [
    sign([-0.3, 3.4, -6], 'Elizabeth line', 'Paddington · central London · contactless', { rotY: -Math.PI / 2, bg: ELIZ, fg: '#ffffff', size: [5, 0.9] }),
    sign([-0.3, 3.4, 6], 'Heathrow Express', 'Paddington non-stop · tickets only', { rotY: -Math.PI / 2, bg: HEX, fg: '#ffffff', size: [5, 0.9] }),
    sign([12, 3.4, -0.3], 'Elizabeth line · platform 3', 'every 15 min · ~28 min', { rotY: Math.PI, bg: ELIZ, fg: '#ffffff', size: [5, 0.8], arrow: '↑' }),
    sign([12, 3.4, 0.3], 'Heathrow Express · platform 1', 'every 15 min · 15 min', { bg: HEX, fg: '#ffffff', size: [5, 0.8], arrow: '↓' }),
  ],
  interactables: [
    { id: 'hexmachine', kind: 'machine', script: 'hexmachine', at: [-8, 11.4], label: 'Heathrow Express ticket machine', radius: 2 },
    ...[-9, -6, -3].map((z, i) => ({ id: `el${i}`, kind: 'gate' as const, at: [-1, z] as [number, number], label: 'Tap in (contactless)', blocks: i, radius: 1.3, gate: { pay: 'contactless' as const, dir: 'in' as const, flag: 'eliz-in', also: 'rail-in' } })),
    ...[3, 6, 9].map((z, i) => ({ id: `hx${i}`, kind: 'gate' as const, at: [-1, z] as [number, number], label: 'Insert your Heathrow Express ticket', blocks: 3 + i, radius: 1.3, gate: { pay: 'ticket' as const, dir: 'in' as const, needs: 'hex-ticket', missing: 'Heathrow Express needs a ticket: buy one at the purple machine or online.', flag: 'hex-in', also: 'rail-in' } })),
    { id: 'eliz', kind: 'train', ride: 'eliz', at: [19.6, -7], label: 'Board the Elizabeth line', radius: 2, requires: 'eliz-in' },
    { id: 'hex', kind: 'train', ride: 'hex', at: [19.6, 7], label: 'Board the Heathrow Express', radius: 2, requires: 'hex-in' },
  ],
  walkers: [{ path: [[-19, -6], [-2, -6], [18, -8]], speed: 1.4 }, { path: [[18, 6], [-2, 6], [-19, 5]], speed: 1.3 }],
};

const PADDINGTON: LocationDef = {
  id: 'paddington', name: 'London Paddington', nameLocal: 'Way out', size: [40, 24], floor: 0xc9c4b8, wall: 0xe6e1d6, ceiling: 6, ambient: 'station',
  announce: [{ text: 'This is Paddington. Change here for the Bakerloo, Circle, District and Hammersmith and City lines.', lang: 'en-GB', every: 45 }],
  spawns: { train: { at: [-16, 0], heading: -Math.PI / 2 } },
  boxes: [
    // One gate line: Elizabeth line lanes (flaps 0..2) and Heathrow Express lanes (flaps 3..4).
    ...gateLine(-6, [-6, -3, 0, 3, 6], 11, 0x6950a1),
    // Paddington Bear statue on a plinth
    { at: [10, 0.4, -6], size: [1.2, 0.8, 1.2], color: 0x6b7280, solid: true },
    { at: [10, 1.25, -6], size: [0.6, 0.9, 0.5], color: 0x1d4ed8 },
    { at: [10, 1.9, -6], size: [0.6, 0.35, 0.6], color: 0xb45309 },
    { at: [10, 2.15, -6], size: [0.9, 0.08, 0.9], color: 0xdc2626 },
    { at: [19.8, 1.6, 0], size: [0.2, 3.2, 5], color: 0x1f2937 },
  ],
  signs: [
    { at: [-6.3, 3.4, -3], size: [4.6, 0.8], rotY: -Math.PI / 2, text: 'Elizabeth line exit', sub: 'Tap out with the same card', bg: ELIZ, fg: '#ffffff' },
    { at: [-6.3, 3.4, 4.5], size: [4.6, 0.8], rotY: -Math.PI / 2, text: 'Heathrow Express exit', sub: 'Insert ticket', bg: HEX, fg: '#ffffff' },
    { at: [10, 2.8, -5.3], size: [2.2, 0.5], text: 'Paddington Bear', sub: 'Please look after this bear', bg: '#1d4ed8', fg: '#ffffff' },
    { at: [19.6, 3.4, 0], size: [4, 0.8], rotY: -Math.PI / 2, text: 'Way out', sub: 'Praed Street · taxis', bg: '#ffd200', fg: '#111111' },
  ],
  interactables: [
    ...[-6, -3, 0].map((z, i) => ({ id: `eo${i}`, kind: 'gate' as const, at: [-7, z] as [number, number], label: 'Tap out (same card)', blocks: i, radius: 1.3, requires: 'eliz-in', gate: { pay: 'contactless' as const, dir: 'out' as const, fare: 1390, flag: 'out' } })),
    ...[3, 6].map((z, i) => ({ id: `ho${i}`, kind: 'gate' as const, at: [-7, z] as [number, number], label: 'Insert ticket', blocks: 3 + i, radius: 1.3, requires: 'hex-in', gate: { pay: 'ticket' as const, dir: 'out' as const, needs: 'hex-ticket', flag: 'out' } })),
    { id: 'bear', kind: 'spot', at: [10, -4.6], label: 'Say hello to Paddington Bear', radius: 1.8, sets: 'bear', emote: 'wave' },
    { id: 'exit', kind: 'spot', at: [18.6, 0], label: 'Head out to Praed Street', radius: 2, sets: 'outside', requires: 'out', blockedSay: 'Go through the ticket gates first.' },
  ],
  walkers: Array.from({ length: 8 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-4, -10 + k * 2.5], [18, 10 - k * 2.5]], speed: 1.3 + (k % 3) * 0.15 })),
};

export const LONDON_HEATHROW: GameMission = {
  ui: uiFrom(LHR),
  id: 'london-heathrow', city: 'london', title: 'Landing at Heathrow', icon: '🛬', minutes: 15, xp: 400,
  blurb: 'ePassport gates, green channel, the "home currency" ATM trap, Elizabeth line or Heathrow Express.',
  intro: 'Your flight NH 211 from Tokyo just landed at Heathrow Terminal 2. Get through the UK Border, reclaim your bag, choose the right customs channel, get cash without the conversion trap, and take the train to Paddington: cheaper Elizabeth line or faster Heathrow Express.',
  summary: 'You used the ePassport gates (or a Border Force desk), took the green channel, declined dynamic currency conversion, and rode to Paddington.',
  currency: GBP, wallet: { cash: 0, card: 60_000 }, lang: 'en-GB',
  start: { location: 'lhr-border', spawn: 'gate' },
  locations: { 'lhr-border': BORDER, 'lhr-bag': BAG, 'lhr-arr': ARR, 'lhr-rail': RAIL, paddington: PADDINGTON },
  objectives: [
    { id: 'imm', location: 'lhr-border', target: 'egates', flag: 'immigration', text: 'Get through the UK Border', hint: 'Eligible passports (UK, EU, US, Japan, Korea and more) can use the ePassport gates. Many visitors also need an ETA before flying.' },
    { id: 'bag', location: 'lhr-bag', target: 'carousel-7', flag: 'bag', text: 'Reclaim your bag (flight NH 211)', hint: 'NH 211 is on belt 7.' },
    { id: 'customs', location: 'lhr-bag', target: 'customs', flag: 'customs', text: 'Take the right customs channel', hint: 'Green: nothing to declare. Red: goods over your allowance.' },
    { id: 'cash', location: 'lhr-arr', target: 'atm', flag: 'cash', text: 'Get a little cash at the cash machine', hint: 'Watch for the "charge in your home currency?" question.' },
    { id: 'down', location: 'lhr-arr', target: 'escalator', flag: 'zone:escalator', text: 'Take the escalator down to the trains', hint: 'Stand on the right.' },
    { id: 'in', location: 'lhr-rail', target: 'el1', flag: 'rail-in', text: 'Choose your train: tap in for the Elizabeth line, or buy a Heathrow Express ticket and use its gates', hint: 'Elizabeth line ≈ £13.90 with contactless, ~28 min. Heathrow Express ≈ £26 walk-up, 15 min.' },
    { id: 'train', location: 'lhr-rail', target: 'eliz', flag: 'rode', text: 'Board your train to Paddington' },
    { id: 'out', location: 'paddington', target: 'eo1', flag: 'out', text: 'Exit through the gates at Paddington', hint: 'Elizabeth line: tap out with the same card.' },
    { id: 'bear', location: 'paddington', target: 'bear', flag: 'bear', text: 'Find Paddington Bear on your way out' },
  ],
  zones: {
    residents: { when: '!immigration', say: 'That lane is for UK passport holders. Visitors: ePassport gates if eligible, otherwise the Border Force desks.', tone: 'bad' },
    red: { say: 'Red channel is for goods over your allowance (e.g. lots of alcohol or tobacco). Nothing to declare? Use green.', tone: 'info' },
    escalator: { side: { want: 1, good: 'Standing on the right. Very London.', bad: 'Stand on the right; the left is for walking.' } },
  },
  etiquette: [
    { id: 'eta', when: 'immigration', q: 'Since 2025, what do many visitors (e.g. from the US, Japan, Korea, the EU) need before flying to the UK?', options: [
      { t: 'An ETA (Electronic Travel Authorisation), applied for online', ok: true, f: 'Yes. Check the UK government site before you fly; airlines may refuse boarding without one.' },
      { t: 'Nothing at all', f: 'Most visa-free visitors now need an ETA, applied for online before travel.' },
    ] },
    { id: 'quiet', when: 'rode', q: 'The carriage is quiet and you want to call a friend. What\'s the norm?', options: [
      { t: 'Keep it short and quiet, or text', ok: true, f: 'Londoners keep it low-key on trains; long loud calls get side-eye.' },
      { t: 'Put it on speaker', f: 'Loud calls and speakerphone are considered rude on London trains.' },
    ] },
  ],
  phrases: {
    cheers: { local: 'Cheers', ro: 'Cheers', en: 'Thanks (also: bye)' },
    sorry: { local: 'Sorry', ro: 'Sorry', en: 'Excuse me / pardon (all-purpose)' },
    single: { local: 'A single to Paddington, please', ro: 'A single', en: 'One-way ticket ("return" = round trip)' },
  },
  scripts: {
    atm: ukAtm(),
    border: {
      id: 'border', title: 'Border Force officer', sub: 'UK Border', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Morning. Passport, please. What brings you to the UK?' }, options: [{ t: 'Holiday, for a week', next: 'b' }, { t: 'Visiting a friend', next: 'b' }] },
        { id: 'b', staff: { text: 'Where are you staying? And do you have a return ticket?' }, options: [{ t: 'A hotel near Paddington. Yes, I fly home next Sunday.', next: 'c' }] },
        { id: 'c', staff: { text: 'Lovely. Enjoy your stay.' }, options: [{ t: 'Cheers, thank you!', effects: [{ phrase: 'cheers', flag: 'immigration', say: 'Through the border. Baggage reclaim next.', tone: 'good' }], next: null }] },
      ],
    },
    'border-egate': {
      id: 'border-egate', title: 'ePassport gate', sub: 'UK Border', tone: 'kiosk', start: 'a',
      screens: [
        { id: 'a', title: 'Place your passport', text: 'Remove hats and glasses.', options: [],
          action: { kind: 'drag', prompt: 'Place your passport photo page face down on the reader', item: '🛂', itemLabel: 'Passport', target: '▭', targetLabel: 'Reader', effects: [{ sfx: 'beep' }], next: 'b' } },
        { id: 'b', title: 'Look at the camera', text: 'Stand on the footprints.', options: [],
          action: { kind: 'hold', prompt: 'Look at the camera until the gate opens', target: '📷', targetLabel: 'Camera', seconds: 1.4, effects: [{ flag: 'immigration', manners: 1, opengate: true, say: 'The glass opens. Walk through: welcome to the UK!', tone: 'good' }], next: null } },
      ],
    },
    bag: { id: 'bag', title: 'Belt 7', sub: 'NH 211 · Tokyo Haneda', tone: 'light', start: 'a', screens: [{ id: 'a', text: 'Bags arrive on belt 7.', options: [{ t: 'Check the tag, take my bag', effects: [{ flag: 'bag', say: 'Bag in hand. Customs channels ahead.', tone: 'good' }], next: null }, { t: 'Grab the first one that looks similar', effects: [{ say: 'Check the tag first!', tone: 'bad', sfx: 'fail' }] }] }] },
    wrongbag: { id: 'wrongbag', title: 'Belt 8', sub: 'KE 907 · Seoul', tone: 'light', start: 'a', screens: [{ id: 'a', text: 'Wrong belt: NH 211 is on **belt 7**.', options: [{ t: 'OK', next: null }] }] },
    ukcustoms: { id: 'ukcustoms', title: 'Green channel', sub: 'Nothing to declare', tone: 'light', start: 'a', screens: [{ id: 'a', text: 'You walk through the green channel. An officer may stop you for a spot check.', options: [{ t: '(Walk through calmly)', effects: [{ flag: 'customs', say: 'Through customs. Welcome to London!', tone: 'good' }], next: null }] }] },
    exchange: { id: 'exchange', title: 'Bureau de change', tone: 'light', start: 'a', screens: [{ id: 'a', staff: { text: 'Hello! What would you like to change?' }, text: 'Airport bureaux usually have poor rates and fees. A cash machine (declining conversion) or contactless is cheaper.', options: [{ t: 'Just checking, thanks', next: null }] }] },
    info: { id: 'info', title: 'Information', tone: 'light', start: 'a', screens: [{ id: 'a', staff: { text: 'Hiya! Trains are downstairs: Elizabeth line is cheaper, Heathrow Express is quicker. Both go to Paddington.' }, options: [{ t: 'Cheers!', effects: [{ phrase: 'cheers' }], next: null }] }] },
    hexdesk: { id: 'hexdesk', title: 'Heathrow Express', tone: 'light', start: 'a', screens: [{ id: 'a', staff: { text: '15 minutes non-stop to Paddington. Walk-up singles are about £26; booking ahead online is cheaper. Machines by the gates downstairs.' }, options: [{ t: 'Thanks', next: null }] }] },
    kioskinfo: { id: 'kioskinfo', title: 'Counter', tone: 'light', start: 'a', screens: [{ id: 'a', staff: { text: 'Hiya, can I help?' }, options: [{ t: 'Just looking', next: null }] }] },
    hexmachine: {
      id: 'hexmachine', title: 'Heathrow Express', sub: 'Ticket machine', tone: 'kiosk', start: 'a',
      screens: [
        { id: 'a', title: 'Heathrow Express', text: 'Single to London Paddington, Standard class. Walk-up price about **£26** (cheaper if booked in advance).', options: [
          { t: 'Buy a single (£26, card)', sub: 'A single to Paddington', enable: 'card>=2600', effects: [{ phrase: 'single', pay: { amount: 2600, from: 'card' }, flag: 'hex-ticket', sfx: 'card', say: 'Ticket bought. Heathrow Express gates are on the right.', tone: 'good' }], next: null },
          { t: 'I\'ll take the Elizabeth line instead', next: null },
        ] },
      ],
    },
  },
  rides: {
    eliz: { label: 'Elizabeth line to Paddington', via: 'Hayes & Harlington, Southall, Hanwell, West Ealing, Ealing Broadway, Acton Main Line (time-lapse)', car: 'elizabeth', arrive: { location: 'paddington', spawn: 'train' }, flag: 'rode', doors: 'left',
      stops: [{ name: 'Heathrow Terminals 2 & 3', min: 0 }, { name: 'Hayes & Harlington', min: 6, tunnel: true }, { name: 'Southall', min: 3 }, { name: 'Hanwell', min: 2 }, { name: 'West Ealing', min: 2 }, { name: 'Ealing Broadway', min: 2 }, { name: 'Acton Main Line', min: 3 }, { name: 'Paddington', min: 7, tunnel: true }] },
    hex: { label: 'Heathrow Express to Paddington', via: 'Non-stop (time-lapse)', car: 'hex', arrive: { location: 'paddington', spawn: 'train' }, flag: 'rode', doors: 'left',
      stops: [{ name: 'Heathrow Central', min: 0 }, { name: 'London Paddington', min: 15 }] },
  },
};
