import type { BoxDef, GameMission, LocationDef } from '../types';
import { darkSign, gateLine } from './common';
import { JA_PHRASES, JPY } from './tokyoArrival';

/**
 * Tokyo Station → Shinkansen. Buy a reserved seat, pick an ekiben, pass the
 * Shinkansen transfer gates, queue at your car number, ride, find your seat.
 * Fares are approximate (Nozomi, reserved, Tokyo to Kyoto).
 */
const SK_BLUE = '#1f4fa8';

const CONCOURSE: LocationDef = {
  id: 'tokyo-station', name: 'Tokyo Station', nameLocal: '東京駅', size: [56, 34], floor: 0xd6d1c4, wall: 0xeef0ef, ceiling: 7, ambient: 'station',
  announce: [
    { text: '東海道新幹線をご利用いただきまして、ありがとうございます。', lang: 'ja-JP', every: 50 },
    { text: 'Thank you for using the Tokaido Shinkansen. Please have your tickets ready.', lang: 'en-US', every: 50 },
  ],
  spawns: { entrance: { at: [-24, 8], heading: -Math.PI / 2 } },
  props: [{ kind: 'goods', text: 'bento', at: [-2, 13.7], rotY: Math.PI, width: 7.4, accent: 0xb45309 }],
  boxes: [
    // Shinkansen ticket gates at x = 14 (flaps 0..2)
    ...gateLine(14, [-3, 0, 3], 17, 0x1f4fa8),
    // Ticket machines (blue) on the north wall
    ...[-14, -12.4, -10.8].map((x) => ({ at: [x, 0.9, -15.9] as [number, number, number], size: [1.3, 1.8, 1] as [number, number, number], color: 0xdbe4f3, solid: true })),
    ...[-14, -12.4, -10.8].map((x) => ({ at: [x, 1.2, -15.37] as [number, number, number], size: [0.9, 0.6, 0.04] as [number, number, number], color: 0x1f4fa8, emissive: 0x0a1a44 })),
    // Ekiben shop
    { at: [-2, 0.55, 12.5], size: [8, 1.1, 1.6], color: 0xf5e6c8, solid: true },
    { at: [-2, 1.15, 12.5], size: [7.6, 0.1, 1.4], color: 0xb45309 },
    { at: [-2, 1.6, 14.6], size: [8, 3.2, 1], color: 0xe9d5b4, solid: true },
    // Bento laid out on the counter
    ...[-5, -4, -3, -2, -1, 0, 1].map((x, i): BoxDef => ({ at: [x + 0.5, 1.23, 12.2], size: [0.5, 0.06, 0.34], color: [0x7f1d1d, 0x1f2937, 0x14532d, 0xb45309][i % 4] })),
    // Pillars
    ...[-18, -6, 6].flatMap((x) => [-6, 6].map((z) => ({ at: [x, 3.5, z] as [number, number, number], size: [0.9, 7, 0.9] as [number, number, number], color: 0xe2e5e4, solid: true }))),
    // Beyond the gates: stairs up to the platform (doorway)
    { at: [27.8, 1.6, 0], size: [0.2, 3.2, 5], color: 0x1f2937 },
  ],
  signs: [
    darkSign([-12.4, 2.7, -15.35], 'Shinkansen tickets', '新幹線 きっぷ', { bg: SK_BLUE, size: [5, 0.8] }),
    darkSign([13.7, 3.6, 0], 'Shinkansen transfer gates', '新幹線のりかえ口', { rotY: -Math.PI / 2, bg: SK_BLUE, size: [5.4, 0.9] }),
    darkSign([-2, 2.6, 11.7], 'Ekiben', '駅弁 · station bento', { rotY: Math.PI, bg: '#b45309', size: [3.6, 0.7] }),
    darkSign([27.6, 3.6, 0], 'Platforms 14-19', 'Tōkaidō Shinkansen · for Shin-Osaka', { rotY: -Math.PI / 2, bg: SK_BLUE, size: [5.6, 0.9], arrow: '→' }),
  ],
  interactables: [
    { id: 'tickets', kind: 'machine', script: 'skticket', at: [-12.4, -14.6], label: 'Use a Shinkansen ticket machine', radius: 2.4 },
    { id: 'ekiben', kind: 'shelf', shop: 'ekiben', at: [-2, 11.2], label: 'Browse ekiben', radius: 2.2 },
    { id: 'pay', kind: 'counter', script: 'ekipay', requires: 'bag', blockedSay: 'Pick a bento first.', at: [1.6, 11.2], label: 'Pay for your ekiben', radius: 1.4 },
    ...[-3, 0, 3].map((z, i) => ({ id: `g${i}`, kind: 'gate' as const, at: [13, z] as [number, number], label: 'Insert your tickets', blocks: i, radius: 1.5, gate: { pay: 'ticket' as const, dir: 'in' as const, needs: 'skticket', missing: 'You need both tickets: the basic fare ticket and the Shinkansen express ticket.', flag: 'sk-in' } })),
    { id: 'platform', kind: 'door', at: [26.4, 0], label: 'Go up to the platform', to: { location: 'sk-platform', spawn: 'stairs' }, radius: 2.2, requires: 'sk-in' },
  ],
  walkers: Array.from({ length: 12 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-24 + (k % 4) * 3, -12 + k * 2], [10, 14 - k * 2.2]], speed: 1.1 + (k % 3) * 0.2 })),
  standing: [{ at: [15.6, 6], heading: -Math.PI / 2, staff: true }, { at: [-2, 13.6], heading: Math.PI, shirt: 0xb45309, emote: 'bow' }],
};

const PLATFORM: LocationDef = {
  id: 'sk-platform', name: 'Shinkansen platform 17', nameLocal: '新幹線 17番線', size: [16, 70], floor: 0xcfd2d4, wall: 0xe8ebec, ceiling: 6, ambient: 'platform',
  announce: [
    { text: 'まもなく、17番線に、のぞみ号、新大阪行きが参ります。', lang: 'ja-JP', every: 40 },
    { text: 'The Nozomi Superexpress bound for Shin-Osaka will soon arrive at track 17.', lang: 'en-US', every: 40 },
  ],
  spawns: { stairs: { at: [-4, 30], heading: 0 } },
  boxes: [
    // The train alongside (east), with platform doors.
    { at: [7.2, 1.7, 0], size: [1.6, 3.4, 66], color: 0xf7f7f5 },
    { at: [7.2, 1.25, 0], size: [1.62, 0.28, 66], color: 0x1f4fa8 },
    { at: [7.2, 2.4, 0], size: [1.62, 0.7, 66], color: 0x24313a },
    { at: [6.2, 0.6, 0], size: [0.12, 1.2, 66], color: 0xbfd4dc, solid: true },
    // Benches and a kiosk
    { at: [-5, 0.25, 10], size: [1, 0.5, 4], color: 0x6b7280, solid: true },
    { at: [-5.5, 1.1, -12], size: [2.4, 2.2, 3], color: 0x16a34a, solid: true },
  ],
  signs: [
    ...[-24, -12, 0, 12, 24].map((z, i) => darkSign([-0.5, 3.6, z], `Car ${3 + i * 2}`, `${3 + i * 2}号車 · Reserved 指定席`, { rotY: Math.PI / 2, bg: SK_BLUE, size: [3.6, 0.8] })),
    darkSign([-0.5, 3.6, 30], 'Track 17', 'のぞみ Nozomi · for Shin-Osaka', { rotY: Math.PI / 2, bg: '#1d2a2f', size: [4.6, 0.8] }),
  ],
  decals: [
    ...[-24, -12, 0, 12, 24].flatMap((z) => [{ at: [4.6, z - 0.7] as [number, number], size: [1.6, 0.16] as [number, number], color: 0x1f4fa8 }, { at: [4.6, z + 0.7] as [number, number], size: [1.6, 0.16] as [number, number], color: 0x1f4fa8 }]),
    { at: [5.6, 0], size: [0.4, 66], color: 0xf2c94c },
  ],
  interactables: [
    { id: 'board', kind: 'train', at: [5.2, 0], label: 'Board car 7 when the doors open', radius: 1.8, requires: 'zone:car7' },
  ],
  zones: [{ id: 'car7', at: [4.6, 0], size: [2, 2.6] }, { id: 'car5', at: [4.6, -12], size: [2, 2.6] }, { id: 'car9', at: [4.6, 12], size: [2, 2.6] }],
  standing: [
    // The cleaning crew waits in a row, bowing to the arriving train.
    ...[-3, -1.5, 0, 1.5, 3].map((dz) => ({ at: [5, 18 + dz] as [number, number], heading: -Math.PI / 2, shirt: 0xdb2777, emote: 'bow' as const })),
    { at: [3.6, -1.2], heading: -Math.PI / 2, shirt: 0x334155 }, { at: [3.6, 1.2], heading: -Math.PI / 2, shirt: 0x9a3412 },
  ],
  walkers: [{ path: [[-3, 28], [-3, -28]], speed: 1.2 }, { path: [[-1, -26], [-1, 26]], speed: 1.0 }],
};

const CAR: LocationDef = {
  id: 'sk-car', name: 'Car 7 · Nozomi', nameLocal: '7号車', size: [5, 26], floor: 0x7c8b97, wall: 0xf1f1ee, ceiling: 2.5, ambient: 'subway',
  announce: [{ text: '本日も新幹線をご利用くださいまして、ありがとうございます。次は品川です。', lang: 'ja-JP', every: 45 }, { text: 'We will soon make a brief stop at Shinagawa.', lang: 'en-US', every: 45 }],
  spawns: { door: { at: [0, 12], heading: 0 } },
  boxes: [
    // Rows of 3 + 2 seats (A B C | D E), facing forward (-z).
    ...Array.from({ length: 8 }, (_, r) => -9 + r * 2.4).flatMap((z) => [
      { at: [-1.45, 0.45, z] as [number, number, number], size: [1.7, 0.9, 0.9] as [number, number, number], color: 0x2f4a7a, solid: true },
      { at: [-1.45, 0.95, z + 0.4] as [number, number, number], size: [1.7, 1.1, 0.15] as [number, number, number], color: 0x2f4a7a },
      { at: [1.65, 0.45, z] as [number, number, number], size: [1.2, 0.9, 0.9] as [number, number, number], color: 0x2f4a7a, solid: true },
      { at: [1.65, 0.95, z + 0.4] as [number, number, number], size: [1.2, 1.1, 0.15] as [number, number, number], color: 0x2f4a7a },
    ]),
    // Windows
    { at: [2.48, 1.3, 0], size: [0.05, 0.7, 24], color: 0x9ccbe0 },
    { at: [-2.48, 1.3, 0], size: [0.05, 0.7, 24], color: 0x9ccbe0 },
  ],
  signs: [darkSign([0, 2.1, -12.4], 'Car 7 · Rows 1-16', '7号車', { bg: SK_BLUE, size: [3, 0.5] }), darkSign([2.3, 1.9, -4.2], '7 D E', 'row 7', { rotY: -Math.PI / 2, bg: '#334155', size: [1, 0.3] })],
  interactables: [{ id: 'seat', kind: 'counter', script: 'seat', at: [1.4, -4.2], label: 'Take seat 7E', radius: 1.2 }],
  zones: [{ id: 'row7', at: [1.4, -4.2], size: [2, 1.4] }],
  standing: [{ at: [-1.6, -6.6], heading: 0, shirt: 0x1f2937 }, { at: [1.9, -1.8], heading: 0, shirt: 0x9f1239 }, { at: [-1.2, 0.6], heading: 0, shirt: 0xe2e8f0 }],
};

export const TOKYO_SHINKANSEN: GameMission = {
  id: 'tokyo-shinkansen', city: 'tokyo', title: 'Your first Shinkansen', icon: '🚄', minutes: 12, xp: 350,
  blurb: 'Reserved seat, ekiben, transfer gates, car numbers, and manners on board.',
  intro: 'You\'re heading to Kyoto on the Nozomi. Buy a reserved seat at Tokyo Station, pick up an ekiben (station bento), pass the Shinkansen gates, queue at your car number and find your seat.',
  summary: 'You bought a reserved Nozomi seat (window E side for Mt Fuji), an ekiben, passed the Shinkansen gates with both tickets, queued at car 7 and settled into seat 7E.',
  currency: JPY, wallet: { cash: 40_000, card: 200_000 }, lang: 'ja-JP',
  start: { location: 'tokyo-station', spawn: 'entrance' },
  locations: { 'tokyo-station': CONCOURSE, 'sk-platform': PLATFORM, 'sk-car': CAR },
  objectives: [
    { id: 'ticket', location: 'tokyo-station', target: 'tickets', flag: 'skticket', text: 'Buy a reserved Shinkansen ticket to Kyoto', hint: 'Blue Shinkansen ticket machines are on the north side.' },
    { id: 'bento', location: 'tokyo-station', target: 'ekiben', flag: 'ekiben', text: 'Buy an ekiben for the ride', hint: 'Eating on the Shinkansen is completely normal, unlike on city trains.' },
    { id: 'gates', location: 'tokyo-station', target: 'g1', flag: 'sk-in', text: 'Pass the Shinkansen transfer gates', hint: 'Insert both tickets together; take them back from the top of the gate.' },
    { id: 'car', location: 'sk-platform', target: 'car7', flag: 'zone:car7', text: 'Queue at the markings for car 7', hint: 'Car numbers are shown on the signs and the floor. Your car stops exactly there.' },
    { id: 'ride', location: 'sk-platform', target: 'board', flag: 'rode', text: 'Board when the doors open', hint: 'Let the cleaning crew finish: the train is cleaned in about 7 minutes at Tokyo.' },
    { id: 'seat', location: 'sk-car', target: 'seat', flag: 'seated', text: 'Find seat 7E and settle in' },
  ],
  zones: {
    car5: { say: 'This is car 5. Your ticket says car 7.', tone: 'bad' },
    car9: { say: 'This is car 9. Your ticket says car 7.', tone: 'bad' },
    car7: { say: 'Car 7. The doors will stop right here.', tone: 'good' },
  },
  etiquette: [
    { id: 'luggage', when: 'skticket', q: 'You have a big suitcase (sides adding up to more than 160 cm). What do you need on the Tōkaidō Shinkansen?', options: [
      { t: 'Reserve a seat with an oversized baggage area', ok: true, f: 'Right. Since 2020, very large bags need a seat reserved with the oversized baggage area, or a fee applies.' },
      { t: 'Nothing: just put it in the aisle', f: 'Bags can\'t block the aisle. Oversized bags need a reserved baggage-area seat.' },
    ] },
    { id: 'crew', when: 'zone:car7', q: 'The train has arrived but the doors stay closed while the crew cleans. What do you do?', options: [
      { t: 'Wait in line until they finish and bow; then board', ok: true, f: 'Yes. The crew cleans the whole train in about 7 minutes, then bows to the passengers.' },
      { t: 'Knock on the door to be let in', f: 'Please wait: the cleaning crew is turning the seats and tidying the cars.' },
    ] },
    { id: 'calls', when: 'seated', q: 'Your phone rings during the ride. Where do you take the call?', options: [
      { t: 'In the deck area between cars', ok: true, f: 'Right: keep your phone on silent and step out to the deck to talk.' },
      { t: 'At my seat, quietly', f: 'Calls are taken in the deck between cars, not at your seat.' },
    ] },
  ],
  phrases: { ...JA_PHRASES, recline: { local: '少し倒してもいいですか？', ro: 'Sukoshi taoshite mo ii desu ka?', en: 'May I recline a little?' } },
  catalogs: {
    ekiben: [
      { id: 'makunouchi', name: 'Makunouchi bento', local: '幕の内弁当', price: 1250 },
      { id: 'gyu', name: 'Beef rice bento', local: '牛めし', price: 1450 },
      { id: 'sando', name: 'Katsu sando', local: 'カツサンド', price: 980 },
      { id: 'tea', name: 'Green tea', local: '緑茶', price: 160 },
    ],
  },
  scripts: {
    skticket: {
      id: 'skticket', title: 'Shinkansen ticket machine', sub: 'JR 指定席券売機', tone: 'kiosk', start: 'lang',
      screens: [
        { id: 'lang', title: 'きっぷ · Tickets', options: [{ t: 'English', next: 'to' }, { t: '日本語', next: 'to' }] },
        { id: 'to', title: 'Destination', text: 'Choose your destination.', options: [{ t: 'Kyoto', sub: '京都', next: 'train' }, { t: 'Shin-Osaka', sub: '新大阪', effects: [{ say: 'Your plan says Kyoto. Choose Kyoto.', tone: 'info' }] }] },
        { id: 'train', title: 'Train type', text: 'Nozomi is the fastest (about 2 h 15 min to Kyoto). Note: the Japan Rail Pass doesn\'t cover Nozomi without an extra ticket.', options: [{ t: 'Nozomi', sub: 'のぞみ', next: 'seat' }, { t: 'Hikari', sub: 'ひかり', next: 'seat' }] },
        { id: 'seat', title: 'Seat', text: 'Heading west, **seat E** (the right side) has the views of Mt Fuji on a clear day.', options: [
          { t: 'Reserved, window seat E', sub: '指定席 · E', next: 'pay' },
          { t: 'Non-reserved (cars 1-3)', sub: '自由席', effects: [{ say: 'Non-reserved works, but at busy times you may stand. Let\'s take a reserved seat.', tone: 'info' }] },
        ] },
        { id: 'pay', title: 'Tokyo → Kyoto · Car 7, seat 7E', text: 'Total about **¥14,170**: a basic fare ticket plus a Shinkansen express ticket. Pay by card or cash.', options: [
          { t: 'Pay by card', enable: 'card>=14170', effects: [{ pay: { amount: 14_170, from: 'card' }, sfx: 'card' }], next: 'take' },
          { t: 'Pay cash', enable: 'cash>=14170', effects: [{ pay: { amount: 14_170, from: 'cash' }, sfx: 'coin' }], next: 'take' },
        ] },
        { id: 'take', title: 'Take your tickets', text: 'Two tickets come out: 乗車券 (fare) and 特急券 (express, with your seat). Keep both until you exit at Kyoto.', options: [{ t: 'Take both tickets', effects: [{ flag: 'skticket', sfx: 'card', say: 'Car 7, seat 7E. Keep both tickets.', tone: 'good' }], next: null }] },
      ],
    },
    ekipay: {
      id: 'ekipay', title: 'Ekiben shop', sub: '駅弁屋', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Irasshaimase!', local: 'いらっしゃいませ！' }, text: 'That\'s **{total}**.', options: [
          { t: 'Kore o kudasai', sub: 'This one, please (pay cash)', enable: 'cash>=basket', effects: [{ phrase: 'kore', pay: { amount: 'basket', from: 'cash' }, sfx: 'coin' }], next: 'b' },
          { t: 'Pay by card', enable: 'card>=basket', effects: [{ pay: { amount: 'basket', from: 'card' }, sfx: 'card' }], next: 'b' },
        ] },
        { id: 'b', staff: { text: 'Arigatō gozaimashita!', local: 'ありがとうございました！' }, options: [{ t: 'Arigatō gozaimasu', effects: [{ phrase: 'arigato', emote: 'bow', bag: 'clear', flag: 'ekiben', say: 'Lunch for the ride, sorted.', tone: 'good' }], next: null }] },
      ],
    },
    seat: {
      id: 'seat', title: 'Seat 7E', sub: '7号車 7番 E席', tone: 'light', start: 'bag',
      screens: [
        { id: 'bag', text: 'Where does your carry-on bag go?', options: [
          { t: 'On the rack above the seat', effects: [{ log: { who: 'note', text: 'Racks above the seats fit carry-on bags.' } }], next: 'recline' },
          { t: 'In the aisle next to me', effects: [{ log: { who: 'note', text: 'Never in the aisle: use the rack, or the oversized baggage area if you reserved it.' } }], next: 'recline' },
        ] },
        { id: 'recline', text: 'You\'d like to recline. Someone is sitting behind you.', options: [
          { t: 'Sukoshi taoshite mo ii desu ka?', sub: 'May I recline a little?', effects: [{ phrase: 'recline', manners: 2, emote: 'nod', log: { who: 'staff', text: 'Dōzo. (Please, go ahead.)', local: 'どうぞ。' } }], next: 'eat' },
          { t: '(Recline all the way without looking)', effects: [{ log: { who: 'note', text: 'A quick word (or glance) to the person behind is good manners.' } }], next: 'eat' },
        ] },
        { id: 'eat', text: 'Time for your ekiben.', options: [
          { t: 'Itadakimasu', sub: 'Said before eating', effects: [{ phrase: 'itadakimasu', emote: 'pray', flag: 'seated', manners: 1, say: 'Next stop Shinagawa, then Shin-Yokohama. Enjoy the ride!', tone: 'good' }], next: null },
        ] },
      ],
    },
  },
  rides: { main: { car: 'shinkansen', from: 'tokyo', to: 'shinagawa', label: 'Riding the Tōkaidō Shinkansen', via: 'First stop: Shinagawa (time-lapse)', arrive: { location: 'sk-car', spawn: 'door' }, flag: 'rode', line: 'JT' } },
};
