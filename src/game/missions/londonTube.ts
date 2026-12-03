import type { GameMission, LocationDef } from '../types';
import { darkSign, facade, gateLine } from './common';

/**
 * London: King's Cross St Pancras → Oxford Circus on the Victoria line.
 * Contactless pay as you go (tap in and out, card clash, daily cap), stand on
 * the right, mind the gap, then a meal deal. Fares approximate (2025, zone 1).
 */
const GBP = { symbol: '£', minor: 2, code: 'GBP' } as const;
const TFL_BLUE = '#0019a8';
const VIC = '#0098d4';

const KINGS_CROSS: LocationDef = {
  id: 'kings-cross', name: "King's Cross St Pancras", nameLocal: 'Underground ticket hall', size: [52, 26], floor: 0xbdb7ab, wall: 0xe6e1d6, ceiling: 4, ambient: 'station',
  announce: [{ text: 'Please keep your belongings with you at all times. Mind the gap between the train and the platform.', lang: 'en-GB', every: 40 }],
  spawns: { entrance: { at: [-22, 6], heading: -Math.PI / 2 } },
  boxes: [
    // Gate line with yellow readers (flaps 0..2)
    ...gateLine(-12, [-2, 1, 4], 13, 0xcfd8dc, 0x37474f, 0xd6d1c4),
    ...[-2, 1, 4].map((z) => ({ at: [-12.6, 1.05, z - 0.95] as [number, number, number], size: [0.4, 0.1, 0.3] as [number, number, number], color: 0xfacc15, emissive: 0x5a4600 })),
    // Escalator down (along x): belt, balustrades
    { at: [4, 0.03, -6], size: [14, 0.06, 2.4], color: 0x3a4045 },
    { at: [4, 0.5, -7.35], size: [14, 1, 0.3], color: 0x9aa5ab, solid: true },
    { at: [4, 0.5, -4.65], size: [14, 1, 0.3], color: 0x9aa5ab, solid: true },
    // Platform wall with the train
    { at: [16, 2, -12.5], size: [32, 4, 0.3], color: 0xd9d4c7 },
    { at: [16, 1.4, -11.2], size: [30, 2.6, 1.6], color: 0xe2e8f0 },
    { at: [16, 0.9, -11.2], size: [30.1, 0.35, 1.62], color: 0x0098d4 },
    { at: [16, 0.35, -10.1], size: [32, 0.7, 0.25], color: 0xf2c94c, solid: true },
    // Walls guiding to the escalator and platform
    { at: [-4, 2, -9], size: [0.3, 4, 8], color: 0xd6d1c4, solid: true },
  ],
  signs: [
    darkSign([-12.3, 3, 1], 'Underground', 'Tap in with contactless or Oyster', { rotY: -Math.PI / 2, bg: TFL_BLUE, size: [4.6, 0.8] }),
    darkSign([-3, 3, -6], 'Victoria line', 'Southbound · Oxford Circus, Brixton', { rotY: -Math.PI / 2, bg: VIC, size: [4.6, 0.8], arrow: '←' }),
    darkSign([4, 2.6, -7.6], 'Stand on the right', 'please', { bg: '#dc2626', size: [3, 0.6] }),
    darkSign([20, 3.4, -12.3], 'Victoria line', 'Southbound → Oxford Circus', { bg: VIC, size: [4.4, 0.8] }),
  ],
  decals: [{ at: [16, -9.6], size: [32, 0.4], color: 0xf2c94c }],
  interactables: [
    ...[-2, 1, 4].map((z, i) => ({ id: `in${i}`, kind: 'gate' as const, at: [-13, z] as [number, number], label: 'Tap in (contactless)', blocks: i, radius: 1.3, gate: { pay: 'contactless' as const, dir: 'in' as const, flag: 'tapped-in' } })),
    { id: 'board', kind: 'train', at: [18, -9.4], label: 'Board the southbound Victoria line', radius: 2, requires: 'tapped-in' },
  ],
  zones: [{ id: 'escalator', at: [4, -6], size: [12, 2.4] }, { id: 'gateline', at: [-15, 1], size: [3, 10] }, { id: 'platform', at: [16, -8.4], size: [28, 3] }],
  walkers: [{ path: [[-22, 2], [-13, 1], [10, -6], [20, -8]], speed: 1.6 }, { path: [[20, -8.5], [-2, -6], [-13, 4], [-22, 9]], speed: 1.4 }, { path: [[-20, -6], [-14, 8]], speed: 1.2 }],
  standing: [{ at: [-10.4, 8], heading: -Math.PI / 2, staff: true }],
};

const OXFORD: LocationDef = {
  id: 'oxford-circus', name: 'Oxford Circus', nameLocal: 'Way out', size: [36, 22], floor: 0xbdb7ab, wall: 0xe6e1d6, ceiling: 4, ambient: 'station',
  announce: [{ text: 'This station is Oxford Circus. Change here for the Central and Bakerloo lines.', lang: 'en-GB', every: 40 }],
  spawns: { platform: { at: [-14, 0], heading: -Math.PI / 2 } },
  boxes: [...gateLine(0, [-3, 0, 3], 11, 0xcfd8dc, 0x37474f, 0xd6d1c4), { at: [17.8, 1.6, 0], size: [0.2, 3.2, 5], color: 0x1f2937 }],
  signs: [darkSign([-0.3, 3, 0], 'Way out', 'Tap out with the same card', { rotY: -Math.PI / 2, bg: TFL_BLUE, size: [4.4, 0.8] }), darkSign([17.6, 3, 0], 'Oxford Street', 'Regent Street', { rotY: -Math.PI / 2, bg: TFL_BLUE, size: [3.6, 0.7] })],
  interactables: [
    ...[-3, 0, 3].map((z, i) => ({ id: `out${i}`, kind: 'gate' as const, at: [-1, z] as [number, number], label: 'Tap out (same card)', blocks: i, radius: 1.3, gate: { pay: 'contactless' as const, dir: 'out' as const, fare: 290, flag: 'tapped-out' } })),
    { id: 'street', kind: 'door', at: [16.4, 0], label: 'Up to Oxford Street', to: { location: 'oxford-st', spawn: 'station' }, radius: 2, requires: 'tapped-out' },
  ],
  walkers: Array.from({ length: 8 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-16, -8 + k * 2], [16, 8 - k * 2]], speed: 1.4 + (k % 3) * 0.15 })),
};

const STREET: LocationDef = {
  id: 'oxford-st', name: 'Oxford Street', nameLocal: 'W1', size: [44, 34], floor: 0x8e9196, wall: 0xcbd5db, outdoor: true, sky: 0xc5cdd3, ambient: 'street',
  spawns: { station: { at: [-14, 10], heading: 0 }, shop: { at: [8, -6], heading: Math.PI } },
  boxes: [
    facade(-16, -12, 12, 8, 16, 0xd8cfc0), facade(-2, -12, 10, 8, 14, 0xcbbfae), facade(10, -11.5, 10, 9, 12, 0xe7e2d8), facade(20, -12, 4, 8, 18, 0xb9ad9a),
    facade(-14, 13.5, 14, 5, 14, 0xd8cfc0), facade(12, 13.5, 16, 5, 16, 0xcbbfae),
    { at: [0, 0.05, 1], size: [44, 0.1, 8], color: 0x4b5258 },
    { at: [10, 1.5, -6.95], size: [6, 3, 0.1], color: 0x9fd3e6 },
    // A red bus parked on the road
    { at: [-4, 1.9, 2.5], size: [10, 3.8, 2.5], color: 0xd2232a, solid: true },
    { at: [-4, 2.6, 2.5], size: [10.05, 0.6, 2.52], color: 0x1f2937 },
  ],
  signs: [darkSign([10, 3.3, -6.9], 'Express supermarket', 'meal deals', { bg: '#1e40af', size: [4.4, 0.7] }), darkSign([-14, 3, 10.9], 'UNDERGROUND', 'Oxford Circus', { rotY: Math.PI, bg: TFL_BLUE, size: [3.6, 0.7] })],
  interactables: [{ id: 'shop', kind: 'door', at: [10, -5.8], label: 'Go into the supermarket', to: { location: 'supermarket', spawn: 'door' }, radius: 2, sets: 'in-shop' }],
  walkers: Array.from({ length: 14 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-20, -5 + (k % 3)], [20, -5 + (k % 3)]], speed: 1.3 + (k % 4) * 0.12 })),
};

const SHOP: LocationDef = {
  id: 'supermarket', name: 'Express supermarket', nameLocal: 'meal deal', size: [14, 12], floor: 0xe5e7eb, wall: 0xf8fafc, ceiling: 3, ambient: 'shop',
  spawns: { door: { at: [0, 4.8], heading: 0 } },
  boxes: [
    { at: [5.6, 0.55, 2], size: [1.2, 1.1, 3], color: 0x334155, solid: true },
  ],
  props: [
    { kind: 'goods', text: 'sandwich', at: [-5.6, -2], rotY: Math.PI / 2, width: 6, accent: 0x1e40af },
    { kind: 'goods', text: 'snacks', at: [-1, -1.5], width: 4, count: 2 },
    { kind: 'goods', text: 'drinks', at: [3, -5.3], width: 6, accent: 0x1e40af },
  ],
  signs: [darkSign([-5.5, 2.4, -2], 'Sandwiches', 'meal deal: main', { rotY: Math.PI / 2, bg: '#1e40af', size: [2.6, 0.6] }), darkSign([-1, 2.2, -1.5], 'Crisps & snacks', 'meal deal: snack', { bg: '#1e40af', size: [2.8, 0.6] }), darkSign([3, 2.6, -5.85], 'Drinks', 'meal deal: drink', { bg: '#1e40af', size: [2.4, 0.6] })],
  interactables: [
    { id: 'mains', kind: 'shelf', shop: 'mains', at: [-4.6, -2], label: 'Pick a sandwich', radius: 1.5 },
    { id: 'snacks', kind: 'shelf', shop: 'snacks', at: [-1, -0.6], label: 'Pick a snack', radius: 1.5 },
    { id: 'drinks', kind: 'shelf', shop: 'drinks', at: [3, -4.5], label: 'Pick a drink', radius: 1.6 },
    { id: 'till', kind: 'counter', script: 'till', requires: 'bag', blockedSay: 'Pick your meal deal first: a main, a snack and a drink.', at: [4.6, 2], label: 'Join the queue for the tills', radius: 1.8 },
    { id: 'out', kind: 'door', at: [0, 5.4], label: 'Leave', to: { location: 'oxford-st', spawn: 'shop' }, radius: 1.2 },
  ],
  standing: [{ at: [6.4, 2], heading: -Math.PI / 2, shirt: 0x1e40af }, { at: [4.4, 4.2], heading: 0, shirt: 0x6b7280 }],
};

export const LONDON_TUBE: GameMission = {
  id: 'london-tube', city: 'london', title: 'The Tube and a meal deal', icon: '🎡', minutes: 10, xp: 300,
  blurb: 'Contactless and the daily cap, stand on the right, mind the gap, and a meal deal.',
  intro: 'You arrived at St Pancras on the Eurostar. Take the Tube to Oxford Circus with your contactless card, then grab lunch the British way: a meal deal.',
  summary: 'You tapped in and out with one card (no card clash), stood on the right, minded the gap, rode the Victoria line and bought a meal deal.',
  currency: GBP, wallet: { cash: 2000, card: 30_000 }, lang: 'en-GB', fareCap: 890,
  start: { location: 'kings-cross', spawn: 'entrance' },
  locations: { 'kings-cross': KINGS_CROSS, 'oxford-circus': OXFORD, 'oxford-st': STREET, supermarket: SHOP },
  objectives: [
    { id: 'in', location: 'kings-cross', target: 'in1', flag: 'tapped-in', text: 'Tap in with your contactless card', hint: 'Touch the yellow reader. Use one card only, and tap out at the end with the same card.' },
    { id: 'esc', location: 'kings-cross', target: 'escalator', flag: 'zone:escalator', text: 'Take the escalator down to the Victoria line' },
    { id: 'ride', location: 'kings-cross', target: 'board', flag: 'rode', text: 'Board the southbound Victoria line to Oxford Circus', hint: 'Southbound: Euston, Warren Street, Oxford Circus.' },
    { id: 'out', location: 'oxford-circus', target: 'out1', flag: 'tapped-out', text: 'Tap out with the same card', hint: 'If you don\'t tap out, you may be charged a maximum fare.' },
    { id: 'shop', location: 'oxford-st', target: 'shop', flag: 'in-shop', text: 'Find the supermarket on Oxford Street' },
    { id: 'deal', location: 'supermarket', target: 'till', flag: 'bought', text: 'Buy a meal deal: a main, a snack and a drink' },
  ],
  zones: {
    escalator: { side: { want: 1, good: 'Standing on the right. Exactly what Londoners do.', bad: 'Careful: in London you stand on the RIGHT, the left is for walking.' } },
    gateline: { say: 'Card clash tip: hold only one contactless card to the reader, or keep your phone and bank card apart. Otherwise the wrong one may be charged.', tone: 'info' },
    platform: { speak: { text: 'Mind the gap.', lang: 'en-GB' } },
  },
  etiquette: [
    { id: 'clash', when: 'zone:gateline', q: 'Your phone (with Apple Pay) and your bank card are in the same wallet. What do you tap?', options: [
      { t: 'Take out one card (or the phone) and tap only that', ok: true, f: 'Right: two cards together can cause "card clash", charging the wrong one or failing. Tap out with the same card too.' },
      { t: 'Tap the whole wallet, it picks one', f: 'That can charge the wrong card. Tap one card or device only, and use the same one to tap out.' },
    ] },
    { id: 'gap', when: 'zone:platform', q: 'The train arrives. Doors open. People are getting off. You...', options: [
      { t: 'Stand to the side, let them off, then board and move down inside', ok: true, f: 'Yes, and mind the gap: some platforms curve, leaving a wide gap.' },
      { t: 'Stand in front of the doors so you get on first', f: 'Blocking the doors slows everyone. Let people off first.' },
    ] },
    { id: 'queue', when: 'bought', q: 'Back at the tills there\'s one long queue for several tills. Someone joins in front of you. You...', options: [
      { t: 'Politely say "Sorry, I think there\'s a queue"', ok: true, f: 'Very British. Queues are taken seriously, and "sorry" softens almost anything.' },
      { t: 'Push past them', f: 'Queue-jumping is a serious faux pas in Britain. A polite "Sorry, there\'s a queue" works.' },
    ] },
  ],
  phrases: {
    cheers: { local: 'Cheers', ro: 'Cheers', en: 'Thanks (also: bye, and a toast)' },
    sorry: { local: 'Sorry', ro: 'Sorry', en: 'Excuse me / pardon / I apologise (all-purpose)' },
    alright: { local: 'You alright?', ro: 'You alright?', en: 'Hello / how are you (not a question about your health)' },
    mindgap: { local: 'Mind the gap', ro: 'Mind the gap', en: 'Watch the space between the train and the platform' },
    cash: { local: 'Card or cash?', ro: 'Card or cash?', en: 'How will you pay?' },
  },
  catalogs: {
    mains: [{ id: 'blt', name: 'BLT sandwich', local: 'main', price: 300 }, { id: 'wrap', name: 'Chicken wrap', local: 'main', price: 325 }, { id: 'pasta', name: 'Pasta salad', local: 'main', price: 300 }],
    snacks: [{ id: 'crisps', name: 'Crisps', local: 'snack', price: 125 }, { id: 'fruit', name: 'Fruit pot', local: 'snack', price: 150 }],
    drinks: [{ id: 'water', name: 'Still water', local: 'drink', price: 110 }, { id: 'cola', name: 'Cola', local: 'drink', price: 160 }],
  },
  scripts: {
    till: {
      id: 'till', title: 'Tills', sub: 'One queue for all tills', tone: 'light', start: 'queue',
      screens: [
        { id: 'queue', staff: { text: 'Next customer, please! Till number three.' }, text: 'Your turn. You picked: {basket}.', options: [{ t: '(Walk to till three)', next: 'greet' }] },
        { id: 'greet', staff: { text: 'You alright? Is that a meal deal?' }, options: [
          { t: 'Yes please. Fine, thanks, you?', sub: '"You alright?" just means hello', effects: [{ phrase: 'alright' }], next: 'price' },
          { t: 'Am I alright? Yes, I\'m not ill...', effects: [{ phrase: 'alright', log: { who: 'note', text: '"You alright?" is a greeting, like "how are you". Reply "Fine, thanks, you?"' } }], next: 'price' },
        ] },
        { id: 'price', staff: { text: 'That\'s £4.00 for the meal deal. Card or cash?' }, text: 'Separately the items would cost {total}. A meal deal bundles a main, snack and drink for one price.', options: [
          { t: 'Card, please (tap)', enable: 'card>=400', effects: [{ phrase: 'cash', pay: { amount: 400, from: 'card' }, sfx: 'beep' }], next: 'bag' },
          { t: 'Cash', enable: 'cash>=400', effects: [{ phrase: 'cash', pay: { amount: 400, from: 'cash' }, sfx: 'coin' }], next: 'bag' },
        ] },
        { id: 'bag', staff: { text: 'Need a bag? They\'re 10p.' }, options: [
          { t: 'No thanks, I\'ve got one. Cheers!', effects: [{ phrase: 'cheers', manners: 1 }], next: 'end' },
          { t: 'Yes please', enable: 'card>=10', effects: [{ pay: { amount: 10, from: 'card' } }], next: 'end' },
        ] },
        { id: 'end', staff: { text: 'Cheers, have a good one!' }, options: [{ t: 'Cheers, you too!', effects: [{ phrase: 'cheers', bag: 'clear', flag: 'bought', emote: 'wave', say: 'Meal deal acquired. Very London.', tone: 'good' }], next: null }] },
      ],
    },
  },
  rides: { main: { car: 'tube', from: 'king-s-cross-st-pancras', to: 'oxford-circus', label: 'Riding the Victoria line', via: 'Southbound: Euston, Warren Street, Oxford Circus (time-lapse)', arrive: { location: 'oxford-circus', spawn: 'platform' }, flag: 'rode', line: 'victoria' } },
};
