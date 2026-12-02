import type { GameMission, LocationDef } from '../types';
import { darkSign, facade, gateLine } from './common';

/**
 * New York: first subway ride. Pick the right entrance (Uptown vs Downtown),
 * tap OMNY with a contactless card, choose the local 1 over the express 2/3
 * to reach 79 St, then order at a deli. Fares: $2.90 flat (2025).
 */
const USD = { symbol: '$', minor: 2, code: 'USD' } as const;
const MTA_RED = '#ee352e';

export const MIDTOWN: LocationDef = {
  id: 'midtown', name: '7th Ave & W 42nd St', nameLocal: 'Times Square', size: [50, 40], floor: 0x7f868b, wall: 0xcbd5db, outdoor: true, sky: 0xc9dbe6, ambient: 'street',
  spawns: { hotel: { at: [-18, 14], heading: 0 } },
  boxes: [
    facade(-22, -15, 8, 10, 40, 0x6b7c88), facade(-10, -16, 10, 8, 32, 0x8b9aa5), facade(14, -16, 12, 8, 46, 0x4b5b67), facade(22, 12, 6, 16, 28, 0x9aa7b0), facade(-23, 14, 4, 12, 20, 0xb08968),
    // Billboards glow
    { at: [-10, 14, -11.9], size: [9, 6, 0.2], color: 0xff3d71, emissive: 0x661633 },
    { at: [14, 18, -11.9], size: [10, 7, 0.2], color: 0x00b4d8, emissive: 0x00485a },
    // Road
    { at: [0, 0.05, 0], size: [50, 0.1, 10], color: 0x4b5258 },
    // Two subway entrances (stair railings + green globes)
    { at: [-4, 0.6, 9], size: [3, 1.2, 0.15], color: 0x14532d, solid: true }, { at: [-5.5, 0.6, 10.5], size: [0.15, 1.2, 3], color: 0x14532d, solid: true }, { at: [-2.5, 0.6, 10.5], size: [0.15, 1.2, 3], color: 0x14532d, solid: true },
    { at: [-5.5, 2.2, 9], size: [0.4, 0.4, 0.4], color: 0x22c55e, emissive: 0x0f5132 }, { at: [-2.5, 2.2, 9], size: [0.4, 0.4, 0.4], color: 0x22c55e, emissive: 0x0f5132 },
    { at: [8, 0.6, 9], size: [3, 1.2, 0.15], color: 0x14532d, solid: true }, { at: [6.5, 0.6, 10.5], size: [0.15, 1.2, 3], color: 0x14532d, solid: true }, { at: [9.5, 0.6, 10.5], size: [0.15, 1.2, 3], color: 0x14532d, solid: true },
    { at: [6.5, 2.2, 9], size: [0.4, 0.4, 0.4], color: 0x22c55e, emissive: 0x0f5132 }, { at: [9.5, 2.2, 9], size: [0.4, 0.4, 0.4], color: 0x22c55e, emissive: 0x0f5132 },
  ],
  signs: [
    darkSign([-4, 2.9, 8.9], 'Downtown & Brooklyn', '1 2 3 · 24 hours', { size: [3.6, 0.7] }),
    darkSign([8, 2.9, 8.9], 'Uptown & The Bronx', '1 2 3 · 24 hours', { size: [3.6, 0.7] }),
    darkSign([-18, 4, 17.9], 'Hotel', 'your hotel', { rotY: Math.PI, bg: '#7c2d12', size: [2.6, 0.7] }),
  ],
  decals: Array.from({ length: 8 }, (_, i) => ({ at: [-7 + i * 2, 0] as [number, number], size: [0.9, 8] as [number, number], color: 0xf4f4f2 })),
  interactables: [
    { id: 'downtown', kind: 'door', at: [-4, 10.4], label: 'Take the Downtown stairs', to: { location: 'ts-station', spawn: 'downtown' }, radius: 1.6, sets: 'wrong-side' },
    { id: 'uptown', kind: 'door', at: [8, 10.4], label: 'Take the Uptown stairs', to: { location: 'ts-station', spawn: 'uptown' }, radius: 1.6, sets: 'uptown' },
  ],
  zones: [{ id: 'crossing', at: [0, 0], size: [16, 9] }],
  walkers: Array.from({ length: 16 }, (_, k): { path: [number, number][]; speed: number } => ({ path: k % 2 ? [[-22 + k * 2.6, -9], [-22 + k * 2.6, 16]] : [[-24, 7 - (k % 3)], [24, 7 - (k % 3)]], speed: 1.3 + (k % 4) * 0.12 })),
};

const STATION: LocationDef = {
  id: 'ts-station', name: 'Times Sq-42 St', nameLocal: '1 2 3 uptown platform', size: [44, 22], floor: 0x9a9f98, wall: 0xe9e4d6, ceiling: 3.6, ambient: 'subway',
  announce: [{ text: 'Stand clear of the closing doors, please.', lang: 'en-US', every: 35 }, { text: 'This is an uptown 1 train. The next stop is 50th Street.', lang: 'en-US', every: 35 }],
  spawns: { uptown: { at: [-18, 6], heading: -Math.PI / 2 }, downtown: { at: [-18, 6], heading: -Math.PI / 2 } },
  boxes: [
    // Turnstiles with OMNY readers (flaps 0..2)
    ...gateLine(-10, [2, 5, 8], 11, 0x52525b, 0x3f3f46, 0xd6d3c4),
    // Tiled pillars along the platform edge (I-beams)
    ...[-2, 4, 10, 16].map((x) => ({ at: [x, 1.8, -2] as [number, number, number], size: [0.35, 3.6, 0.35] as [number, number, number], color: 0x1f2937, solid: true })),
    // Tracks pit edge (solid low wall so you can't fall in) and the trains.
    { at: [8, 0.5, -6], size: [36, 1, 0.3], color: 0xf2c94c, solid: true },
    { at: [8, 1.6, -8.2], size: [30, 2.8, 2.4], color: 0xb8c0c6 },
    { at: [8, 1.1, -8.2], size: [30.1, 0.3, 2.42], color: 0xee352e },
    // Booth
    { at: [-16, 1.2, -6], size: [3, 2.4, 2], color: 0x4b5563, solid: true },
  ],
  signs: [
    darkSign([-9.7, 2.8, 5], 'OMNY', 'tap your card or phone · $2.90', { rotY: -Math.PI / 2, size: [3.6, 0.7] }),
    darkSign([4, 3, -1.8], '1 Local', 'stops at 79 St', { bg: MTA_RED, size: [3, 0.7] }),
    darkSign([12, 3, -1.8], '2 3 Express', 'next stop 72 St', { bg: MTA_RED, size: [3, 0.7] }),
    darkSign([-16, 2.8, -4.9], 'Station agent', 'help', { bg: '#334155', size: [2.4, 0.5] }),
  ],
  decals: [{ at: [8, -5.2], size: [36, 0.5], color: 0xf2c94c }],
  interactables: [
    ...[2, 5, 8].map((z, i) => ({ id: `t${i}`, kind: 'gate' as const, at: [-11, z] as [number, number], label: 'Tap OMNY (contactless)', blocks: i, radius: 1.3, gate: { pay: 'contactless' as const, dir: 'in' as const, fare: 290, flag: 'tapped' } })),
    { id: 'one', kind: 'train', at: [4, -4.4], label: 'Board the 1 (local)', radius: 1.8, requires: 'tapped' },
    { id: 'two', kind: 'npc', script: 'express', at: [12, -4.4], label: 'Board the 2 (express)', radius: 1.8, requires: 'tapped' },
    { id: 'agent', kind: 'npc', script: 'agent', at: [-16, -4.6], label: 'Ask the station agent', radius: 1.8 },
    { id: 'back', kind: 'door', at: [-20, 9.5], label: 'Back up to the street', to: { location: 'midtown', spawn: 'hotel' }, radius: 1.4 },
  ],
  zones: [{ id: 'platform', at: [8, -2], size: [36, 6] }],
  walkers: [{ path: [[-4, 0], [18, 0]], speed: 1.4 }, { path: [[16, 2], [-6, 2]], speed: 1.2 }, { path: [[0, -3.6], [14, -3.6]], speed: 1 }],
  standing: [{ at: [-16, -4.6], heading: Math.PI, staff: true }, { at: [6, -3.2], heading: 0, shirt: 0x6c5ce7 }],
};

const UWS: LocationDef = {
  id: 'uws', name: 'Broadway & W 79th St', nameLocal: 'Upper West Side', size: [44, 36], floor: 0x868d92, wall: 0xcbd5db, outdoor: true, sky: 0xc9dbe6, ambient: 'street',
  spawns: { subway: { at: [-12, 6], heading: 0 }, deli: { at: [8, -7], heading: Math.PI } },
  boxes: [
    facade(-18, -13, 10, 8, 18, 0xa16a4a), facade(-6, -13, 10, 8, 22, 0x9c7b5f), facade(8, -12.5, 10, 9, 14, 0xbfa48a), facade(20, -13, 6, 8, 20, 0x8a6f5a),
    facade(-18, 14, 10, 6, 16, 0xb08968), facade(16, 14, 14, 6, 18, 0x9c7b5f),
    { at: [0, 0.05, 1], size: [44, 0.1, 9], color: 0x4b5258 },
    { at: [8, 1.5, -7.95], size: [6, 3, 0.1], color: 0x9fd3e6 },
    { at: [8, 3.4, -7.9], size: [7, 0.6, 0.15], color: 0xfacc15 },
    { at: [-12, 0.6, 12.4], size: [3, 1.2, 0.15], color: 0x14532d, solid: true },
  ],
  signs: [darkSign([8, 3.4, -7.8], 'DELI · GROCERY', 'coffee · bagels · 24 hrs', { size: [4, 0.6], bg: '#facc15', fg: '#1d2a2f' }), darkSign([-12, 2.6, 12.3], '79 St', '1 train', { rotY: Math.PI, size: [2.4, 0.6], bg: '#14532d' })],
  interactables: [{ id: 'deli', kind: 'door', at: [8, -6.8], label: 'Go into the deli', to: { location: 'deli', spawn: 'door' }, radius: 2, sets: 'in-deli' }],
  walkers: Array.from({ length: 10 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-20, -6 + (k % 3)], [20, -6 + (k % 3)]], speed: 1.3 + (k % 3) * 0.1 })),
};

const DELI: LocationDef = {
  id: 'deli', name: 'Deli', nameLocal: 'bodega', size: [12, 10], floor: 0xd9d4c7, wall: 0xf5f0e6, ceiling: 3, ambient: 'shop',
  spawns: { door: { at: [0, 3.8], heading: 0 } },
  boxes: [
    { at: [-5, 0.9, -1], size: [1, 1.8, 6], color: 0xe5e7eb, solid: true },
    { at: [1, 0.55, -2.8], size: [6, 1.1, 1], color: 0x7c5a3a, solid: true },
    { at: [1, 1.15, -2.8], size: [6.2, 0.08, 1.2], color: 0xd6d3d1 },
    { at: [5, 1.1, -1], size: [1.2, 2.2, 4], color: 0xdbeafe, solid: true },
  ],
  signs: [darkSign([1, 2.4, -4.6], 'Order here', 'bagels · sandwiches · coffee', { size: [3.4, 0.6], bg: '#7c2d12' })],
  interactables: [
    { id: 'counter', kind: 'counter', script: 'order', at: [1, -1.6], label: 'Order at the counter', radius: 1.6 },
    { id: 'out', kind: 'door', at: [0, 4.6], label: 'Leave', to: { location: 'uws', spawn: 'deli' }, radius: 1.2 },
  ],
  standing: [{ at: [1, -3.8], heading: 0, shirt: 0xe2e8f0, emote: 'wave' }, { at: [-2, -0.5], heading: Math.PI, shirt: 0x334155 }],
};

export const NYC_SUBWAY: GameMission = {
  id: 'nyc-subway', city: 'nyc', title: 'Your first subway ride', icon: '🗽', minutes: 10, xp: 300,
  blurb: 'Uptown or downtown, OMNY, local vs express, and ordering at a deli.',
  intro: 'You\'re at Times Square and want breakfast near the Museum of Natural History (79 St). Find the right entrance, pay with OMNY, pick the right train and order at a deli like a New Yorker.',
  summary: 'You took the Uptown entrance, tapped OMNY, chose the local 1 to 79 St (the 2 and 3 skip it) and ordered at a deli.',
  currency: USD, wallet: { cash: 4000, card: 50_000 }, lang: 'en-US',
  start: { location: 'midtown', spawn: 'hotel' },
  locations: { midtown: MIDTOWN, 'ts-station': STATION, uws: UWS, deli: DELI },
  objectives: [
    { id: 'uptown', location: 'midtown', target: 'uptown', flag: 'uptown', text: 'Take the "Uptown & The Bronx" entrance', hint: 'Many stations have separate entrances per direction. 79 St is uptown (north). Green globes mean open 24/7.' },
    { id: 'tap', location: 'ts-station', target: 't1', flag: 'tapped', text: 'Tap your contactless card on the OMNY reader', hint: 'One flat fare ($2.90) for any distance. No tap needed on the way out.' },
    { id: 'train', location: 'ts-station', target: 'one', flag: 'rode', text: 'Take the train that stops at 79 St', hint: 'Read the signs: local trains stop everywhere, express trains skip stations.' },
    { id: 'deli', location: 'uws', target: 'deli', flag: 'in-deli', text: 'Find the deli on the corner' },
    { id: 'order', location: 'deli', target: 'counter', flag: 'ordered', text: 'Order breakfast at the counter' },
  ],
  zones: { platform: { say: 'Uptown platform. The 1 stops at every station; the 2 and 3 run express.', tone: 'info' } },
  etiquette: [
    { id: 'wrong', when: 'wrong-side', q: 'Oops, the Downtown stairs. Once you tap in on the wrong side, can you just cross over?', options: [
      { t: 'Not always: some stations have no free crossover, so check the sign before tapping', ok: true, f: 'Right. At many stations you\'d pay again to switch sides. Here the mezzanine connects both, so you\'re fine.' },
      { t: 'Yes, every station connects both platforms', f: 'Not every station does. Check "Uptown" / "Downtown" above the stairs before you tap.' },
    ] },
    { id: 'backpack', when: 'ride-start', q: 'The car is packed and you\'re wearing a big backpack. What do you do?', options: [
      { t: 'Take it off and hold it low, by my feet', ok: true, f: 'Yes. It frees space and stops you bumping people.' },
      { t: 'Keep it on, I\'m only going a few stops', f: 'Backpacks take up a lot of room in a crowd. Take it off.' },
    ] },
    { id: 'doors', when: 'rode', q: 'Your friend is running for the train as the doors start closing. Hold them?', options: [
      { t: 'No, the next train is minutes away', ok: true, f: 'Right. Holding doors delays the whole line ("Stand clear of the closing doors").' },
      { t: 'Yes, stick an arm in the door', f: 'It\'s dangerous and delays everyone behind you.' },
    ] },
    { id: 'tip', when: 'ordered', q: 'At a sit-down restaurant in New York, how much do people usually tip?', options: [
      { t: 'About 18 to 20 percent of the bill', ok: true, f: 'Yes. Servers rely on tips. At a deli counter, tipping is optional (a dollar or change in the jar).' },
      { t: 'Nothing, service is included', f: 'In the US service is usually not included: 18 to 20% is standard at sit-down restaurants.' },
    ] },
  ],
  phrases: {
    regular: { local: 'A regular coffee', ro: 'Regular', en: 'In NYC "regular" means with milk and sugar' },
    canIget: { local: 'Can I get a ...?', ro: 'Can I get ...', en: 'The usual way to order at a counter' },
    everything: { local: 'Everything bagel', ro: 'Everything', en: 'Sesame, poppy, garlic, onion and salt' },
    standClear: { local: 'Stand clear of the closing doors', ro: 'Stand clear', en: 'Doors are closing: step back' },
  },
  scripts: {
    express: {
      id: 'express', title: '2 train (express)', sub: 'Uptown', tone: 'light', start: 'a',
      screens: [{ id: 'a', text: 'The 2 is an **express**: next stop 72 St, then 96 St. It skips 79 St. Take the 1 (local) instead.', options: [{ t: 'I\'ll take the 1', effects: [{ phrase: 'standClear' }], next: null }] }],
    },
    agent: {
      id: 'agent', title: 'Station agent', sub: 'MTA', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Morning! How can I help?' }, options: [
          { t: 'Which train goes to 79th Street?', next: 'b' },
          { t: 'Is OMNY cheaper than a MetroCard?', next: 'c' },
        ] },
        { id: 'b', staff: { text: 'Uptown 1, it\'s the local. The 2 and 3 skip 79th.' }, options: [{ t: 'Thanks!', next: null }] },
        { id: 'c', staff: { text: 'Same fare, $2.90. Tap the same card every time: after 12 paid rides in 7 days, the rest of the week is free.' }, options: [{ t: 'Good to know, thanks', next: null }] },
      ],
    },
    order: {
      id: 'order', title: 'Deli counter', sub: 'bodega', tone: 'light', start: 'greet',
      screens: [
        { id: 'greet', staff: { text: 'What can I get you?' }, text: 'Counter staff move fast. Know your order.', options: [
          { t: 'Can I get an everything bagel with cream cheese?', effects: [{ phrase: 'canIget' }, { phrase: 'everything' }], next: 'coffee' },
          { t: 'Um... what do you have... let me think...', effects: [{ log: { who: 'note', text: 'Take a moment at the side, then order when you\'re ready.' } }] },
        ] },
        { id: 'coffee', staff: { text: 'Toasted? Anything to drink?' }, options: [
          { t: 'Yes, toasted. And a regular coffee.', effects: [{ phrase: 'regular', log: { who: 'note', text: 'Careful: in New York a "regular" coffee comes with milk and sugar.' } }], next: 'pay' },
          { t: 'Yes, toasted. And a black coffee.', next: 'pay' },
        ] },
        { id: 'pay', staff: { text: 'That\'s $7.50.' }, options: [
          { t: 'Tap my card', enable: 'card>=750', effects: [{ pay: { amount: 750, from: 'card' }, sfx: 'beep' }], next: 'tip' },
          { t: 'Pay cash', enable: 'cash>=750', effects: [{ pay: { amount: 750, from: 'cash' }, sfx: 'coin' }], next: 'tip' },
        ] },
        { id: 'tip', text: 'There\'s a tip jar on the counter.', options: [
          { t: 'Drop in a dollar', enable: 'cash>=100', effects: [{ pay: { amount: 100, from: 'cash' }, manners: 1, sfx: 'coin' }], next: 'end' },
          { t: 'Skip it this time', next: 'end' },
        ] },
        { id: 'end', staff: { text: 'Have a good one!' }, options: [{ t: 'Thanks, you too!', effects: [{ flag: 'ordered', emote: 'wave', say: 'Breakfast secured. The museum is a block away.', tone: 'good' }], next: null }] },
      ],
    },
  },
  rides: { main: { car: 'nyc-subway', from: 'times-square-42nd-street', to: '79th-street', label: 'Riding the uptown 1', via: 'Local: 50 St, 59 St, 66 St, 72 St, 79 St (time-lapse)', arrive: { location: 'uws', spawn: 'subway' }, flag: 'rode', line: '1' } },
};
