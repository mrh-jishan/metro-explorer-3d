import type { GameMission, LocationDef } from '../types';
import { darkSign } from './common';
import { JA_PHRASES, JPY } from './tokyoArrival';

/**
 * A morning at a Shinto shrine, then lunch at a ramen shop with a ticket
 * machine. Shrine layout: torii at the south, gravel approach, purification
 * fountain (temizuya), offering hall (haiden), fortune stall.
 */
const SHRINE: LocationDef = {
  id: 'shrine', name: 'Shinto shrine', nameLocal: '神社', size: [44, 64], floor: 0xd6cdb8, wall: 0x7a8f6a, outdoor: true, sky: 0xd8e8e0, ambient: 'shrine',
  spawns: { gate: { at: [0, 29], heading: 0 }, back: { at: [14, -22], heading: Math.PI / 2 } },
  boxes: [
    // Big wooden torii at the entrance (two posts, two beams).
    { at: [-3.6, 4, 24], size: [0.7, 8, 0.7], color: 0x7b5a3a, solid: true },
    { at: [3.6, 4, 24], size: [0.7, 8, 0.7], color: 0x7b5a3a, solid: true },
    { at: [0, 8.3, 24], size: [11, 0.6, 0.9], color: 0x6a4a2e },
    { at: [0, 7.1, 24], size: [8.6, 0.4, 0.5], color: 0x6a4a2e },
    // Forest on both sides of the approach.
    ...[-1, 1].flatMap((sd) => [20, 8, -4].map((z) => ({ at: [sd * 16, 6, z] as [number, number, number], size: [10, 12, 10] as [number, number, number], color: 0x4f6b3f, solid: true }))),
    // Gravel approach edges (stone curbs).
    { at: [-4.2, 0.1, 4], size: [0.3, 0.2, 40], color: 0x9ca3af },
    { at: [4.2, 0.1, 4], size: [0.3, 0.2, 40], color: 0x9ca3af },
    // Temizuya: roofed stone basin.
    { at: [-8, 0.5, 0], size: [3, 1, 1.4], color: 0x8b9298, solid: true },
    { at: [-8, 0.95, 0], size: [2.7, 0.1, 1.1], color: 0x5fa8d3 },
    ...[[-9.6, -1], [-6.4, -1], [-9.6, 1], [-6.4, 1]].map(([x, z]) => ({ at: [x, 1.6, z] as [number, number, number], size: [0.2, 3.2, 0.2] as [number, number, number], color: 0x7b5a3a })),
    { at: [-8, 3.3, 0], size: [4.2, 0.3, 3], color: 0x3f4a44 },
    // Haiden (offering hall) with offering box and bell rope.
    { at: [0, 0.4, -24], size: [14, 0.8, 8], color: 0x8a7a64, solid: true },
    { at: [0, 3.6, -26], size: [12, 5.6, 4], color: 0xa7835a, solid: true },
    { at: [0, 7.2, -24.5], size: [16, 0.8, 9], color: 0x3a3f3c },
    { at: [0, 1.45, -19.6], size: [3, 1.3, 1.1], color: 0x6a4a2e, solid: true },
    { at: [0, 2.6, -19.6], size: [3.1, 0.12, 1.2], color: 0x3b2a1d },
    { at: [0, 4.4, -20.2], size: [0.12, 3.4, 0.12], color: 0xd9c38c },
    { at: [0, 5.9, -20.2], size: [0.5, 0.5, 0.5], color: 0xc9a227 },
    // Omikuji stall and the rack for tying bad fortunes.
    { at: [9, 0.6, -10], size: [3, 1.2, 1.3], color: 0xf4efe6, solid: true },
    { at: [9, 2.2, -10.4], size: [3.4, 0.2, 2], color: 0x9f1239 },
    { at: [13, 1, -6], size: [3, 2, 0.15], color: 0x7b5a3a },
    // Path to the ramen shop (east gate).
    { at: [21.85, 1.6, -22], size: [0.2, 3.2, 3], color: 0x1f2937 },
  ],
  signs: [
    darkSign([0, 6.3, 24.3], 'Shrine', '神社 · bow once before entering', { size: [4, 0.8], bg: '#7b1d1d' }),
    darkSign([-8, 2.6, 1.3], 'Temizuya', '手水舎 · purify your hands', { size: [3.4, 0.7], rotY: Math.PI, bg: '#334155' }),
    darkSign([0, 6.2, -23.7], 'Offering hall', '拝殿', { size: [4, 0.8], bg: '#7b1d1d' }),
    darkSign([9, 2.6, -9.3], 'Omikuji', 'おみくじ · fortunes ¥200', { size: [3.2, 0.7], bg: '#9f1239' }),
    darkSign([21.6, 3.6, -22], 'Ramen', 'ラーメン · east gate', { rotY: -Math.PI / 2, size: [3, 0.7], bg: '#b45309', arrow: '→' }),
  ],
  decals: [{ at: [0, 4], size: [8.2, 40], color: 0xcfc6b0 }, { at: [0, 4], size: [2.4, 40], color: 0xc4b99f }],
  interactables: [
    { id: 'torii', kind: 'spot', at: [0, 25.6], label: 'Bow before the torii', radius: 2.4, sets: 'bowed', emote: 'bow', requires: '!bowed' },
    { id: 'temizuya', kind: 'machine', script: 'temizuya', at: [-8, 1.4], label: 'Purify your hands', radius: 1.8 },
    { id: 'haiden', kind: 'machine', script: 'pray', at: [0, -18.4], label: 'Make an offering and pray', radius: 2, requires: 'purified', blockedSay: 'Purify your hands at the temizuya first.' },
    { id: 'omikuji', kind: 'machine', script: 'omikuji', at: [9, -8.8], label: 'Draw a fortune (¥200)', radius: 1.8 },
    { id: 'east', kind: 'door', at: [20.6, -22], label: 'Walk to the ramen shop', to: { location: 'ramen', spawn: 'door' }, radius: 2.2, sets: 'in-ramen' },
  ],
  zones: [{ id: 'center', at: [0, 10], size: [1.6, 20] }, { id: 'approach', at: [0, 16], size: [8, 6] }],
  walkers: [
    { path: [[-3, 22], [-3, -16], [-3, 22]], speed: 1.0 },
    { path: [[3, -16], [3, 22], [3, -16]], speed: 0.9, shirt: 0xf2f2f2 },
    { path: [[-6, -4], [-8, 2], [-2, 8], [-6, -4]], speed: 0.8 },
  ],
  standing: [{ at: [10.2, -10.9], heading: 0, shirt: 0xf8fafc, emote: 'bow' }, { at: [-2, -18], heading: Math.PI, emote: 'pray' }],
};

const RAMEN: LocationDef = {
  id: 'ramen', name: 'Ramen shop', nameLocal: 'ラーメン屋', size: [14, 10], floor: 0x8b6b4a, wall: 0xf1e6d2, ceiling: 3, ambient: 'restaurant',
  spawns: { door: { at: [-5.5, 3.8], heading: 0 } },
  boxes: [
    // Ticket machine by the door.
    { at: [-6.3, 0.9, 1], size: [0.9, 1.8, 1.4], color: 0xe5e7eb, solid: true },
    { at: [-5.84, 1.2, 1], size: [0.04, 0.7, 1.1], color: 0xfef3c7, emissive: 0x3a2a00 },
    // Counter with stools, and the open kitchen behind.
    { at: [2, 0.55, -1.5], size: [9, 1.1, 0.8], color: 0x6b4423, solid: true },
    { at: [2, 1.12, -1.5], size: [9.2, 0.06, 1], color: 0xc69c6d },
    ...[-1.5, 0, 1.5, 3, 4.5, 6].map((x) => ({ at: [x, 0.38, -0.5] as [number, number, number], size: [0.4, 0.76, 0.4] as [number, number, number], color: 0x9f1239 })),
    { at: [2, 0.9, -4.2], size: [10, 1.8, 1], color: 0xa3a3a3, solid: true },
    { at: [0, 1.3, -4.1], size: [0.9, 0.5, 0.6], color: 0x52525b },
  ],
  signs: [
    darkSign([-6.2, 2.4, 1], 'Tickets first', '食券 · buy at the machine', { rotY: Math.PI / 2, size: [2.6, 0.6], bg: '#b45309' }),
    darkSign([2, 2.5, -4.7], 'Ramen', 'らーめん', { size: [3, 0.7], bg: '#7c2d12' }),
  ],
  interactables: [
    { id: 'machine', kind: 'machine', script: 'shokken', at: [-5.2, 1], label: 'Use the meal ticket machine', radius: 1.6 },
    { id: 'seat', kind: 'counter', script: 'eat', at: [1.5, -0.3], label: 'Sit at the counter', radius: 1.6, requires: 'ticket', blockedSay: 'Buy a meal ticket at the machine by the door first.' },
    { id: 'out', kind: 'door', at: [-5.5, 4.6], label: 'Leave', to: { location: 'shrine', spawn: 'back' }, radius: 1.2 },
  ],
  standing: [{ at: [1, -3.2], heading: 0, shirt: 0xf8fafc, emote: 'bow' }, { at: [4.5, -3.2], heading: 0, shirt: 0x1f2937 }, { at: [-1.5, -0.4], heading: Math.PI, shirt: 0x3b7dd8 }],
};

export const TOKYO_SHRINE: GameMission = {
  id: 'tokyo-shrine', city: 'tokyo', title: 'A shrine and a bowl of ramen', icon: '⛩️', minutes: 12, xp: 300,
  blurb: 'Shrine manners (bow, purify, pray, fortunes), then a ramen shop with a ticket machine.',
  intro: 'Visit a Shinto shrine the way locals do: bow at the gate, purify your hands, pray and draw a fortune. Then order ramen from a ticket machine and eat at the counter.',
  summary: 'You bowed at the torii, purified at the temizuya, prayed with two bows and two claps, drew an omikuji and ate ramen like a regular.',
  currency: JPY, wallet: { cash: 8_000, card: 80_000 }, lang: 'ja-JP',
  start: { location: 'shrine', spawn: 'gate' },
  locations: { shrine: SHRINE, ramen: RAMEN },
  objectives: [
    { id: 'bow', location: 'shrine', target: 'torii', flag: 'bowed', text: 'Bow once before passing the torii gate', hint: 'A torii marks the entrance to sacred ground. A small bow before walking through is customary.' },
    { id: 'purify', location: 'shrine', target: 'temizuya', flag: 'purified', text: 'Purify your hands and mouth at the temizuya', hint: 'The roofed fountain on the left of the approach.' },
    { id: 'pray', location: 'shrine', target: 'haiden', flag: 'prayed', text: 'Make an offering and pray at the hall', hint: 'Coin in the box, ring the bell, then two bows, two claps, one bow.' },
    { id: 'fortune', location: 'shrine', target: 'omikuji', flag: 'fortune', text: 'Draw an omikuji fortune', hint: 'The fortune stall is on the right.' },
    { id: 'ramen', location: 'shrine', target: 'east', flag: 'in-ramen', text: 'Head to the ramen shop by the east gate' },
    { id: 'ticket', location: 'ramen', target: 'machine', flag: 'ticket', text: 'Buy a meal ticket at the machine', hint: 'Many ramen shops sell tickets (食券) at a machine by the door. Pay first, then sit.' },
    { id: 'eat', location: 'ramen', target: 'seat', flag: 'ate', text: 'Hand over your ticket and eat at the counter' },
  ],
  zones: {
    center: { say: 'The centre of the path is said to be for the gods. Visitors walk along the sides.', tone: 'info' },
  },
  etiquette: [
    { id: 'path', when: 'zone:approach', q: 'Walking up the shrine approach, where should you walk?', options: [
      { t: 'Along the side of the path', ok: true, f: 'Right. The middle (seichū) is traditionally kept for the deity.' },
      { t: 'Right down the middle, it\'s the widest part', f: 'The centre is traditionally kept for the gods. Walk along the side.' },
    ] },
    { id: 'photo', when: 'prayed', q: 'You\'d like a photo of the altar inside the hall. Is that fine?', options: [
      { t: 'No: photos of the inner hall are usually not allowed; photograph the outside', ok: true, f: 'Yes. Look for signs; many shrines ask you not to photograph inside the buildings or people praying.' },
      { t: 'Yes, with flash for a better picture', f: 'Photography inside halls is usually not allowed, and flash is especially rude.' },
    ] },
    { id: 'tip', when: 'ate', q: 'The ramen was great. Do you leave a tip on the counter?', options: [
      { t: 'No, just say "gochisōsama deshita" as you leave', ok: true, f: 'Right. Tipping isn\'t done in Japan; staff may even chase you to return the money.' },
      { t: 'Yes, 10 to 15 percent', f: 'Tipping isn\'t customary in Japan and can cause confusion. A heartfelt "gochisōsama deshita" is the thanks.' },
    ] },
  ],
  phrases: JA_PHRASES,
  scripts: {
    temizuya: {
      id: 'temizuya', title: 'Temizuya', sub: '手水舎 · purification', tone: 'kiosk', start: 's1',
      screens: [
        { id: 's1', title: 'Step 1', text: 'Take the ladle in your **right** hand and fill it. Which hand do you rinse first?', options: [
          { t: 'Pour water over my left hand', next: 's2', effects: [{ sfx: 'beep' }] },
          { t: 'Drink from the ladle', effects: [{ say: 'Never drink straight from the ladle. Start by rinsing your left hand.', tone: 'bad', sfx: 'fail' }] },
        ] },
        { id: 's2', title: 'Step 2', text: 'Switch the ladle to your left hand. Now?', options: [
          { t: 'Rinse my right hand', next: 's3' },
          { t: 'Put the ladle back', effects: [{ say: 'Not yet: rinse your right hand next.', tone: 'info' }] },
        ] },
        { id: 's3', title: 'Step 3', text: 'Switch back to the right hand. Pour a little water into your cupped **left** hand and...', options: [
          { t: 'Rinse my mouth, then spit discreetly beside the basin', next: 's4' },
          { t: 'Spit back into the basin', effects: [{ say: 'Never back into the basin: spit to the side, on the ground by the drain.', tone: 'bad', sfx: 'fail' }] },
        ] },
        { id: 's4', title: 'Step 4', text: 'Last: tilt the ladle upright so the remaining water runs down the handle, then put it back face down.', options: [
          { t: 'Done', effects: [{ flag: 'purified', manners: 1, say: 'Purified. On to the offering hall.', tone: 'good' }], next: null },
        ] },
      ],
    },
    pray: {
      id: 'pray', title: 'Offering hall', sub: '拝殿 · prayer', tone: 'kiosk', start: 'coin',
      screens: [
        { id: 'coin', title: 'Offering', text: 'Toss a coin gently into the offering box. ¥5 (go-en) is popular: it sounds like "good fortune / connection". You have {cash}.', options: [
          { t: 'Toss in ¥5', enable: 'cash>=5', effects: [{ pay: { amount: 5, from: 'cash' }, sfx: 'coin' }], next: 'bell' },
          { t: 'Toss in ¥100', enable: 'cash>=100', effects: [{ pay: { amount: 100, from: 'cash' }, sfx: 'coin' }], next: 'bell' },
        ] },
        { id: 'bell', title: 'Ring the bell', text: 'Shake the rope to ring the bell, announcing yourself.', options: [], action: { kind: 'tap', prompt: 'Shake the rope to ring the bell', target: '🔔', targetLabel: 'Bell rope', count: 2, effects: [{ sfx: 'bell' }], next: 'order' } },
        { id: 'order', title: 'Bows and claps', text: 'The usual order at most shrines?', options: [
          { t: 'Two bows, two claps, pray, one bow', effects: [{ emote: 'bow' }], next: 'claps' },
          { t: 'One bow, three claps', effects: [{ say: 'Most shrines use ni-rei, ni-hakushu, ichi-rei: two bows, two claps, one bow.', tone: 'info', sfx: 'fail' }] },
          { t: 'Pray with palms together, like at a temple, no claps', effects: [{ say: 'That\'s for Buddhist temples. At shrines you clap twice.', tone: 'info', sfx: 'fail' }] },
        ] },
        { id: 'claps', title: 'Clap twice', options: [], action: { kind: 'tap', prompt: 'Clap twice', target: '👏', targetLabel: 'Clap', count: 2, effects: [{ emote: 'clap' }], next: 'wish' } },
        { id: 'wish', title: 'Pray', text: 'Hands together, make your wish quietly.', options: [{ t: '(Make a wish)', effects: [{ emote: 'pray' }], next: 'final' }] },
        { id: 'final', title: 'One deep bow', options: [{ t: 'Bow', effects: [{ emote: 'bow', flag: 'prayed', manners: 2, say: 'Beautifully done.', tone: 'good' }], next: null }] },
      ],
    },
    omikuji: {
      id: 'omikuji', title: 'Omikuji', sub: 'おみくじ · fortune', tone: 'kiosk', start: 'pay',
      screens: [
        { id: 'pay', title: 'Fortunes ¥200', text: 'Put ¥200 in the box, shake the hexagonal box until a numbered stick comes out, and take the paper with that number.', options: [
          { t: 'Pay ¥200 and shake', enable: 'cash>=200', effects: [{ pay: { amount: 200, from: 'cash' }, sfx: 'coin' }], next: 'read' },
        ] },
        { id: 'read', title: '凶 · Kyō (bad luck)', text: 'Oh no, bad luck! What do people usually do with a bad fortune?', options: [
          { t: 'Tie it to the rack at the shrine to leave the bad luck behind', effects: [{ flag: 'fortune', manners: 1, say: 'Tied. Good fortunes are usually taken home.', tone: 'good' }], next: null },
          { t: 'Throw it in the bin', effects: [{ say: 'People tie bad fortunes to the rack (or a pine tree) so the bad luck stays at the shrine.', tone: 'info' }] },
        ] },
      ],
    },
    shokken: {
      id: 'shokken', title: 'Meal ticket machine', sub: '食券機', tone: 'kiosk', start: 'menu',
      screens: [
        { id: 'menu', title: '食券 · Choose your meal', text: 'Put money in first, then press a button. Big buttons at the top left are usually the house specials. You have {cash}.', options: [
          { t: 'Shōyu ramen · ¥900', sub: '醤油らーめん', enable: 'cash>=900', effects: [{ pay: { amount: 900, from: 'cash' }, sfx: 'coin' }], next: 'extra' },
          { t: 'Tonkotsu ramen · ¥950', sub: '豚骨らーめん', enable: 'cash>=950', effects: [{ pay: { amount: 950, from: 'cash' }, sfx: 'coin' }], next: 'extra' },
        ] },
        { id: 'extra', title: 'Toppings?', options: [
          { t: 'Seasoned egg · ¥150', sub: '味玉', enable: 'cash>=150', effects: [{ pay: { amount: 150, from: 'cash' }, sfx: 'coin' }], next: 'done' },
          { t: 'No thanks', next: 'done' },
        ] },
        { id: 'done', title: 'Take your tickets and change', options: [{ t: 'Take them', effects: [{ flag: 'ticket', say: 'Ticket in hand. Find a seat at the counter.', tone: 'good' }], next: null }] },
      ],
    },
    eat: {
      id: 'eat', title: 'Counter', sub: 'カウンター', tone: 'light', start: 'hand',
      screens: [
        { id: 'hand', staff: { text: 'Irasshaimase! Tickets, please. Noodles firm, regular or soft?', local: 'いらっしゃいませ！麺の硬さは？' }, text: 'Put your ticket on the counter and choose noodle firmness.', options: [
          { t: 'Katame', sub: 'Firm', effects: [{ emote: 'nod' }], next: 'serve' },
          { t: 'Futsū', sub: 'Regular', effects: [{ emote: 'nod' }], next: 'serve' },
          { t: 'Yawarakame', sub: 'Soft', effects: [{ emote: 'nod' }], next: 'serve' },
        ] },
        { id: 'serve', staff: { text: 'Here you are!', local: 'お待たせしました！' }, text: 'Your bowl arrives. Before you start:', options: [
          { t: 'Itadakimasu', sub: 'Said before eating', effects: [{ phrase: 'itadakimasu', manners: 1, emote: 'pray', log: { who: 'note', text: 'Hands together, "itadakimasu": thanks for the food.' } }], next: 'eat' },
          { t: '(Just start eating)', next: 'eat' },
        ] },
        { id: 'eat', text: 'How do you eat the noodles?', options: [
          { t: 'Slurp them: it\'s fine and cools them down', effects: [{ log: { who: 'note', text: 'Slurping noodles is perfectly normal in Japan.' }, manners: 1 }], next: 'leave' },
          { t: 'Cut them with chopsticks into small pieces', effects: [{ log: { who: 'note', text: 'No need: slurping long noodles is normal (and quicker).' } }], next: 'leave' },
        ] },
        { id: 'leave', text: 'Finished. As you get up:', options: [
          { t: 'Gochisōsama deshita!', sub: 'Thanks for the meal', effects: [{ phrase: 'gochiso', manners: 1, emote: 'bow', flag: 'ate', say: 'Staff: "Arigatō gozaimashita!" Great meal.', tone: 'good' }], next: null },
          { t: '(Leave quietly)', effects: [{ flag: 'ate' }], next: null },
        ] },
      ],
    },
  },
};
