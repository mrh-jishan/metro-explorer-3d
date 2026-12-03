import type { GameMission, LocationDef, SignDef } from '../types';
import { arrivalsHall, baggageHall, immigrationHall, uiFrom, type AirportTheme } from '../locations/airports';
import { atmScript, gateLine, labelAmounts } from './common';
import { MIDTOWN } from './nycSubway';

/**
 * JFK Terminal 4 arrival: CBP immigration, baggage and customs, arrivals
 * hall (bank ATM, ground transportation), escalator up to the AirTrain (free
 * within the airport; ≈ $8.75 paid when you exit at Jamaica with a contactless
 * card or OMNY), then the E train to Times Square-42 St.
 */
const USD = { symbol: '$', minor: 2, code: 'USD' } as const;
const JFK: AirportTheme = { sign: '#111827', signFg: '#ffffff', sign2: '#facc15', sign2Fg: '#111827', floor: 0xd8d6d0, wall: 0xeceae6 };

const atm = labelAmounts(atmScript({
  title: 'Bank ATM', sub: 'Terminal 4', welcome: 'Welcome',
  cards: 'Most ATMs take foreign Visa and Mastercard debit cards. Watch for the operator fee on screen.',
  amounts: [4000, 6000, 10_000, 20_000], fee: 350,
  feeText: 'This ATM charges **$3.50**. Your bank may add its own fee. Cards are accepted almost everywhere in New York, so you need little cash.',
  advice: 'A little cash helps for tips and small shops; cards and phones work for almost everything else.',
  languages: ['English', 'Español', '中文', '日本語'],
}), ['$40', '$60', '$100', '$200']);

const CBP = immigrationHall({
  id: 'jfk-cbp', name: 'JFK Terminal 4 · Passport control', local: 'U.S. Customs and Border Protection', t: JFK,
  visitors: { text: 'Visitors', sub: 'All other passports · ESTA / visa' }, residents: { text: 'U.S. Citizens', sub: '& Permanent Residents' },
  kiosks: { text: 'Mobile Passport Control', sub: 'App users: lane on the left' },
  script: 'cbp', next: { location: 'jfk-bag', spawn: 'imm' }, nextLabel: 'Go to baggage claim', nextSign: { text: 'Baggage claim', sub: 'Exit' },
  announce: [{ text: 'Welcome to the United States. Please have your passport ready and remain behind the line until called.', lang: 'en-US', every: 50 }],
});

const BAG = baggageHall({
  id: 'jfk-bag', name: 'JFK Terminal 4 · Baggage claim', t: JFK,
  carousels: [{ n: '5', flight: 'JL 4 · Tokyo Haneda' }, { n: '6', flight: 'BA 117 · London' }], yours: '5',
  board: { title: 'Baggage claim', lines: ['JL 4    TOKYO HND      5', 'BA 117  LONDON LHR     6', 'KE 81   SEOUL ICN      7', 'NH 10   TOKYO NRT      8'] },
  customs: { kind: 'channels', green: 'Exit', greenSub: 'Nothing to declare', red: 'Declare', redSub: 'Food · plants · over $10,000', script: 'cbpexit' },
  next: { location: 'jfk-arr', spawn: 'customs' }, nextLabel: 'Exit to the arrivals hall',
});

const ARR = arrivalsHall({
  id: 'jfk-arr', name: 'JFK Terminal 4 · Arrivals', t: JFK,
  atm: { text: 'Bank ATM', sub: 'Fee $3.50', color: 0xe5e7eb, accent: 0x1d4ed8, script: 'atm' },
  kiosks: [
    { text: 'Ground Transportation', sub: 'AirTrain · taxis · buses', accent: 0x15803d, script: 'ground', label: 'Ask at Ground Transportation' },
    { text: 'Currency exchange', sub: 'Exchange', accent: 0x7c5c2e, script: 'exchange', label: 'Currency exchange' },
    { text: 'SIM cards', sub: 'Prepaid data', accent: 0x7c3aed, script: 'sim', label: 'SIM card counter' },
  ],
  board: { title: 'Arrivals', lines: ['14:05  JL 4    TOKYO HND   ARRIVED', '14:20  BA 117  LONDON LHR  LANDED', '14:45  KE 81   SEOUL ICN   ON TIME', '15:10  NH 10   TOKYO NRT   ON TIME'] },
  trains: { text: 'AirTrain', sub: 'to Jamaica (E J Z, LIRR) · Howard Beach (A)', dir: 'up', to: { location: 'jfk-airtrain', spawn: 'esc' } },
  greeting: 'Welcome to New York',
});

const sign = (at: SignDef['at'], text: string, sub?: string, o: Partial<SignDef> = {}): SignDef => ({ at, size: [4.4, 0.8], text, sub, bg: '#111827', fg: '#ffffff', ...o });

const AIRTRAIN: LocationDef = {
  id: 'jfk-airtrain', name: 'AirTrain · Terminal 4 station', nameLocal: 'AirTrain JFK', size: [30, 16], floor: 0xc9ccd0, wall: 0xe8eaec, ceiling: 5, ambient: 'platform',
  announce: [{ text: 'The next train to Jamaica Station is now arriving. Free transfer within the airport; pay your fare when you exit at Jamaica or Howard Beach.', lang: 'en-US', every: 45 }],
  spawns: { esc: { at: [-12, 0], heading: -Math.PI / 2 } },
  boxes: [
    { at: [4, 0.7, -6.4], size: [20, 1.4, 0.15], color: 0xbfd4dc, solid: true },
    { at: [4, 1.5, -7.4], size: [18, 3, 1.6], color: 0xe2e8f0 },
    { at: [4, 1.1, -7.4], size: [18.1, 0.3, 1.62], color: 0x1d4ed8 },
    { at: [4, 2.5, 0], size: [0.3, 5, 6], color: 0xe8eaec, solid: true },
  ],
  signs: [
    sign([-2, 3.4, -6.2], 'To Jamaica', 'Subway E J Z · LIRR', { size: [4.6, 0.8], bg: '#15803d' }),
    sign([10, 3.4, -6.2], 'To Howard Beach', 'Subway A', { size: [4.6, 0.8], bg: '#1d4ed8' }),
    sign([-12, 3.4, 7.8], 'AirTrain is free within the airport', 'Pay $8.75 when you exit at Jamaica or Howard Beach', { rotY: Math.PI, size: [7, 0.8] }),
  ],
  decals: [{ at: [4, -5.8], size: [20, 0.3], color: 0xf2c94c }],
  interactables: [
    { id: 'jamaica', kind: 'train', ride: 'airtrain', at: [-2, -5.4], label: 'Board the AirTrain to Jamaica', radius: 2 },
    { id: 'howard', kind: 'npc', script: 'howard', at: [10, -5.4], label: 'Board the AirTrain to Howard Beach', radius: 2 },
  ],
  standing: [{ at: [-3, -4.4], heading: 0, shirt: 0x9f1239 }, { at: [-1, -4.6], heading: 0, shirt: 0x334155 }],
  walkers: [{ path: [[-12, 3], [10, 3]], speed: 1.2 }],
};

const JAMAICA: LocationDef = {
  id: 'jfk-jamaica', name: 'Jamaica Station', nameLocal: 'AirTrain · Sutphin Blvd-Archer Av (E J Z)', size: [44, 20], floor: 0xbdbab2, wall: 0xe5e2da, ceiling: 4, ambient: 'station',
  announce: [{ text: 'This is Jamaica. Exit here for the E, J and Z subway and the Long Island Rail Road. Have your fare ready.', lang: 'en-US', every: 45 }],
  spawns: { train: { at: [-19, 0], heading: -Math.PI / 2 } },
  boxes: [
    // AirTrain exit gates (flaps 0..2) and subway turnstiles (flaps 3..5 + cabinets after)
    ...gateLine(-12, [-3, 0, 3], 10, 0x1d4ed8),
    ...gateLine(8, [-3, 0, 3], 10, 0x52525b, 0x3f3f46, 0xd6d3c4),
    { at: [18, 0.5, -6.5], size: [8, 1, 0.3], color: 0xf2c94c, solid: true },
    { at: [18, 1.6, -8.2], size: [8, 2.8, 2.4], color: 0xb8c0c6 },
    { at: [18, 1.1, -8.2], size: [8.1, 0.3, 2.42], color: 0x0039a6 },
  ],
  signs: [
    sign([-12.3, 3, 0], 'AirTrain exit', 'Pay fare $8.75 · tap contactless or OMNY', { rotY: -Math.PI / 2, size: [5, 0.8], bg: '#1d4ed8' }),
    sign([7.7, 3, 0], 'Subway', 'E to Manhattan · OMNY $2.90', { rotY: -Math.PI / 2, size: [4.6, 0.8], bg: '#0039a6' }),
    sign([18, 3, -6.2], 'E · Manhattan', 'Times Sq-42 St', { size: [4, 0.7], bg: '#0039a6' }),
  ],
  interactables: [
    ...[-3, 0, 3].map((z, i) => ({ id: `at${i}`, kind: 'gate' as const, at: [-13, z] as [number, number], label: 'Tap to pay the AirTrain fare', blocks: i, radius: 1.3, gate: { pay: 'contactless' as const, dir: 'out' as const, fare: 875, flag: 'airtrain-paid' } })),
    ...[-3, 0, 3].map((z, i) => ({ id: `sub${i}`, kind: 'gate' as const, at: [7, z] as [number, number], label: 'Tap OMNY for the subway', blocks: 9 + i, radius: 1.3, gate: { pay: 'contactless' as const, dir: 'in' as const, fare: 290, flag: 'subway-in' } })),
    { id: 'e', kind: 'train', ride: 'e', at: [18, -5.6], label: 'Board the E to Manhattan', radius: 2, requires: 'subway-in' },
  ],
  walkers: [{ path: [[-19, -4], [-14, 0], [6, 2], [16, -4]], speed: 1.4 }, { path: [[16, 4], [-18, 5]], speed: 1.2 }],
};

export const NYC_JFK: GameMission = {
  ui: uiFrom(JFK),
  id: 'nyc-jfk', city: 'nyc', title: 'Landing at JFK', icon: '🛬', minutes: 15, xp: 400,
  blurb: 'CBP passport control, customs, a bank ATM, the AirTrain and the E train into Manhattan.',
  intro: 'Your flight JL 4 from Tokyo just landed at JFK Terminal 4. Get through passport control and customs, grab a little cash, take the AirTrain to Jamaica and the E train to Times Square.',
  summary: 'You cleared CBP and customs, used a bank ATM (and its fee), rode the AirTrain (free inside the airport, paid at Jamaica) and took the E train to Times Square.',
  currency: USD, wallet: { cash: 0, card: 100_000 }, lang: 'en-US',
  start: { location: 'jfk-cbp', spawn: 'gate' },
  locations: { 'jfk-cbp': CBP, 'jfk-bag': BAG, 'jfk-arr': ARR, 'jfk-airtrain': AIRTRAIN, 'jfk-jamaica': JAMAICA, midtown: MIDTOWN },
  objectives: [
    { id: 'imm', location: 'jfk-cbp', target: 'officer', flag: 'immigration', text: 'Clear passport control in the Visitors lane', hint: 'Have your passport (and ESTA approval or visa) ready. Fingerprints and a photo are taken.' },
    { id: 'bag', location: 'jfk-bag', target: 'carousel-5', flag: 'bag', text: 'Collect your bag (flight JL 4)', hint: 'Check the board: JL 4 is on carousel 5.' },
    { id: 'customs', location: 'jfk-bag', target: 'customs', flag: 'customs', text: 'Exit through customs', hint: 'Food, plants and animal products must be declared.' },
    { id: 'cash', location: 'jfk-arr', target: 'atm', flag: 'cash', text: 'Get a little cash at the ATM (optional for tips)', hint: 'Cards work almost everywhere; small cash helps for tips.' },
    { id: 'up', location: 'jfk-arr', target: 'escalator', flag: 'zone:escalator', text: 'Take the escalator up to the AirTrain', hint: 'Follow the AirTrain signs.' },
    { id: 'airtrain', location: 'jfk-airtrain', target: 'jamaica', flag: 'airtrain', text: 'Take the AirTrain to Jamaica', hint: 'Jamaica connects to the E train; Howard Beach to the A train.' },
    { id: 'pay', location: 'jfk-jamaica', target: 'at1', flag: 'airtrain-paid', text: 'Pay the AirTrain fare as you exit', hint: 'Tap a contactless card or phone (OMNY) at the exit gates.' },
    { id: 'in', location: 'jfk-jamaica', target: 'sub1', flag: 'subway-in', text: 'Tap into the subway (OMNY)' },
    { id: 'e', location: 'jfk-jamaica', target: 'e', flag: 'manhattan', text: 'Ride the E train to Times Square-42 St' },
  ],
  zones: {
    residents: { when: '!immigration', say: 'This lane is for U.S. citizens and permanent residents. Visitors use the lane on the left.', tone: 'bad' },
    red: { say: 'Red channel: only if you have food, plants, animal products or over $10,000 to declare.', tone: 'info' },
    escalator: { side: { want: 1, good: 'Standing on the right, walking on the left: the usual US habit.', bad: 'In the US people usually stand on the right and pass on the left.' } },
  },
  etiquette: [
    { id: 'fruit', when: 'bag', q: 'You still have an apple from the plane in your bag. What do you do?', options: [
      { t: 'Declare it, or throw it in the agriculture bin before customs', ok: true, f: 'Right. Undeclared fruit can mean a fine; the bins before customs are there for this.' },
      { t: 'Keep it in the bag, it\'s just an apple', f: 'Fresh fruit must be declared. Undeclared food can lead to a fine.' },
    ] },
    { id: 'phone', when: 'immigration', q: 'Can you take a photo of the passport control hall to post later?', options: [
      { t: 'No, photography isn\'t allowed in the CBP area', ok: true, f: 'Correct. Phones away until you\'re past customs.' },
      { t: 'Yes, quickly', f: 'Photos aren\'t allowed in the federal inspection area.' },
    ] },
  ],
  phrases: {
    purpose: { local: 'Tourism / vacation', ro: 'Purpose of visit', en: 'What CBP asks first' },
    staying: { local: 'I\'m staying at a hotel in Midtown', ro: 'Where are you staying?', en: 'Have your address ready' },
    nothing: { local: 'Nothing to declare', ro: 'Nothing to declare', en: 'No food, plants, or large amounts of cash' },
  },
  scripts: {
    atm,
    cbp: {
      id: 'cbp', title: 'CBP Officer', sub: 'Passport control', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Next! Passport, please.' }, options: [{ t: '(Hand over your passport)', next: 'b' }] },
        { id: 'b', staff: { text: 'What\'s the purpose of your trip?' }, options: [{ t: 'Tourism, a one-week vacation', effects: [{ phrase: 'purpose' }], next: 'c' }, { t: 'Just passing through', effects: [{ log: { who: 'note', text: 'Answer clearly and honestly; short answers are best.' } }], next: 'c' }] },
        { id: 'c', staff: { text: 'Where are you staying?' }, options: [{ t: 'At a hotel in Midtown Manhattan', effects: [{ phrase: 'staying' }], next: 'd' }] },
        { id: 'd', staff: { text: 'Four fingers of your right hand on the scanner. Now your thumb. Look at the camera.' }, options: [{ t: '(Fingerprints and photo)', effects: [{ sfx: 'beep' }], next: 'e' }] },
        { id: 'e', staff: { text: 'Bringing any food with you?' }, options: [{ t: 'Just snacks, packaged', next: 'f' }, { t: 'An apple from the plane', effects: [{ log: { who: 'note', text: 'Declare it, or bin it before customs.' } }], next: 'f' }] },
        { id: 'f', staff: { text: 'Welcome to the United States.' }, options: [{ t: 'Thank you!', effects: [{ flag: 'immigration', manners: 1, say: 'Admitted. On to baggage claim.', tone: 'good' }], next: null }] },
      ],
    },
    bag: {
      id: 'bag', title: 'Carousel 5', sub: 'JL 4 · Tokyo Haneda', tone: 'light', start: 'a',
      screens: [{ id: 'a', text: 'Bags come out. Many look the same.', options: [
        { t: 'Check the tag, then take my suitcase', effects: [{ flag: 'bag', say: 'Got it. Customs exit is ahead.', tone: 'good' }], next: null },
        { t: 'Grab the first black suitcase', effects: [{ say: 'Check the tag first!', tone: 'bad', sfx: 'fail' }] },
      ] }],
    },
    wrongbag: { id: 'wrongbag', title: 'Carousel 6', sub: 'BA 117 · London', tone: 'light', start: 'a', screens: [{ id: 'a', text: 'Wrong carousel: JL 4 is on **carousel 5**.', options: [{ t: 'OK', next: null }] }] },
    cbpexit: {
      id: 'cbpexit', title: 'Customs exit', sub: 'CBP', tone: 'light', start: 'a',
      screens: [{ id: 'a', staff: { text: 'Anything to declare? Food, plants, more than $10,000?' }, options: [
        { t: 'Nothing to declare', effects: [{ phrase: 'nothing', flag: 'customs', say: 'Waved through. Welcome to New York!', tone: 'good' }], next: null },
      ] }],
    },
    ground: {
      id: 'ground', title: 'Ground Transportation', tone: 'light', start: 'a',
      screens: [{ id: 'a', staff: { text: 'Hi! Taxi to Manhattan is a flat fare plus tolls and tip. Cheapest is AirTrain to Jamaica and the subway. Escalator\'s right there.' }, options: [{ t: 'AirTrain and subway it is. Thanks!', next: null }] }],
    },
    exchange: { id: 'exchange', title: 'Currency exchange', tone: 'light', start: 'a', screens: [{ id: 'a', staff: { text: 'We can exchange cash for you.' }, text: 'Airport exchange rates are usually poor. An ATM or your card is cheaper.', options: [{ t: 'No thanks', next: null }] }] },
    sim: { id: 'sim', title: 'SIM cards', tone: 'light', start: 'a', screens: [{ id: 'a', staff: { text: 'Prepaid data SIMs and eSIMs here.' }, options: [{ t: 'I\'m covered, thanks', next: null }] }] },
    kioskinfo: { id: 'kioskinfo', title: 'Counter', tone: 'light', start: 'a', screens: [{ id: 'a', staff: { text: 'Hi, how can I help?' }, options: [{ t: 'Just looking', next: null }] }] },
    howard: { id: 'howard', title: 'AirTrain to Howard Beach', tone: 'light', start: 'a', screens: [{ id: 'a', text: 'Howard Beach connects to the A train. For the E train to Times Square, take the **Jamaica** AirTrain.', options: [{ t: 'Right, Jamaica', next: null }] }] },
  },
  rides: {
    airtrain: { label: 'AirTrain to Jamaica', via: 'Terminal 5 · Federal Circle · Jamaica (time-lapse)', car: 'airtrain', arrive: { location: 'jfk-jamaica', spawn: 'train' }, flag: 'airtrain',
      stops: [{ name: 'Terminal 4', min: 0 }, { name: 'Terminal 5', min: 2 }, { name: 'Federal Circle', min: 4 }, { name: 'Jamaica Station', min: 8 }], doors: 'right' },
    e: { label: 'E train to Manhattan', via: 'Queens to Times Square-42 St (time-lapse)', car: 'nyc-subway', arrive: { location: 'midtown', spawn: 'hotel' }, flag: 'manhattan',
      from: 'sutphin-boulevard-archer-avenue-jfk-airport', to: 'times-square-42nd-street', line: 'E' },
  },
};
