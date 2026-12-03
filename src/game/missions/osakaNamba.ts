import type { GameMission, LocationDef } from '../types';
import { darkSign, facade, gateLine } from './common';
import { JA_PHRASES, JPY } from './tokyoArrival';

/**
 * Osaka: Umeda → Namba on the Midōsuji Line, then Dotonbori. Buying a single
 * ticket from the fare chart (≈ ¥240), standing on the RIGHT of escalators
 * (Osaka's rule, the opposite of Tokyo), picking the platform for Tennoji,
 * the real ride across the 3D map, takoyaki at a stall, no public bins, and
 * the Glico sign at Ebisu Bridge. Fares approximate (2026).
 */
const MIDO = '#e5171f';

/** Umeda: Midōsuji Line concourse with ticket machines, gates, and the escalator down. */
const UMEDA: LocationDef = {
  id: 'umeda', name: 'Umeda Station · Midōsuji Line', nameLocal: '梅田駅 · 御堂筋線', size: [56, 28], floor: 0xd6d1c4, wall: 0xeef0ef, ceiling: 5, ambient: 'station',
  ui: { accent: '#e5171f', accentFg: '#ffffff', dark: '#1f2937', darkFg: '#ffffff' },
  announce: [{ text: '御堂筋線をご利用いただきまして、ありがとうございます。', lang: 'ja-JP', every: 50 }, { text: 'Thank you for using the Midosuji Line.', lang: 'en-US', every: 50 }],
  spawns: { entrance: { at: [-24, 6], heading: -Math.PI / 2 } },
  boxes: [
    // Gates at x = 6 (flaps 0..2); escalator area beyond.
    ...gateLine(6, [-3, 0, 3], 14, 0xe5171f),
    // Fare chart above the machines.
    { at: [-14, 3.4, -13.8], size: [8, 1.6, 0.1], color: 0xffffff },
    ...[-17, -15, -13, -11].map((x) => ({ at: [x, 0.9, -13.3] as [number, number, number], size: [1.6, 1.8, 0.9] as [number, number, number], color: 0xe5e7eb, solid: true })),
    ...[-17, -15, -13, -11].map((x) => ({ at: [x, 1.25, -12.83] as [number, number, number], size: [1.1, 0.6, 0.04] as [number, number, number], color: 0x1e3a8a, emissive: 0x0b1d4a })),
  ],
  props: [{ kind: 'escalator', at: [17, 2], rotY: Math.PI / 2, length: 9, rise: 5, dir: 'down', to: { location: 'umeda-plat', spawn: 'esc' } }],
  signs: [
    darkSign([-14, 3.4, -13.7], 'Fare chart · 運賃表', 'なんば 240 · 心斎橋 240 · 天王寺 290 · 新大阪 240', { bg: '#ffffff', fg: '#1d2a2f', size: [7.6, 1.4] }),
    darkSign([-14, 2.3, -12.7], 'Tickets', 'きっぷうりば', { bg: MIDO, size: [3.6, 0.6] }),
    darkSign([5.7, 3.4, 0], 'Midōsuji Line', '御堂筋線 · M16 Umeda', { rotY: -Math.PI / 2, bg: MIDO, size: [4.4, 0.9] }),
    darkSign([13, 4, 2], 'Platform', 'ホーム · for Namba / Tennoji', { rotY: -Math.PI / 2, bg: MIDO, size: [4.4, 0.8], arrow: '↓' }),
  ],
  interactables: [
    { id: 'machine', kind: 'machine', script: 'fare', at: [-14, -12], label: 'Buy a ticket from the machine', radius: 2.4 },
    ...[-3, 0, 3].map((z, i) => ({ id: `g${i}`, kind: 'gate' as const, at: [5, z] as [number, number], label: 'Insert your ticket', blocks: i, radius: 1.3, gate: { pay: 'ticket' as const, dir: 'in' as const, needs: 'ticket', missing: 'Buy a ticket first: check the fare to Namba on the chart above the machines.', flag: 'in' } })),
  ],
  zones: [{ id: 'escalator', at: [17, 2], size: [9, 1.4] }],
  walkers: Array.from({ length: 12 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-26, -8 + k * 1.4], [4, 8 - k * 1.2]], speed: 1.3 + (k % 3) * 0.15 })),
  standing: [{ at: [8, 10], heading: -Math.PI / 2, staff: true }],
};

/** Umeda platform: an island with trains to Tennoji (south, via Namba) and to Shin-Osaka (north). */
const PLATFORM: LocationDef = {
  id: 'umeda-plat', name: 'Umeda · Midōsuji Line platform', nameLocal: '梅田 · ホーム', size: [44, 16], floor: 0xcbc6bb, wall: 0xe8eae9, ceiling: 4, ambient: 'station',
  ui: { accent: '#e5171f', accentFg: '#ffffff', dark: '#1f2937', darkFg: '#ffffff' },
  announce: [{ text: 'まもなく、1番線に、天王寺方面、なかもず行きが参ります。', lang: 'ja-JP', every: 40 }, { text: 'The train for Nakamozu, via Namba and Tennoji, is arriving at track 1.', lang: 'en-US', every: 40 }],
  spawns: { esc: { at: [-16, 0], heading: -Math.PI / 2 } },
  boxes: [
    // Platform screen doors both sides.
    { at: [2, 1.1, -6.2], size: [34, 2.2, 0.15], color: 0xfecaca, solid: true },
    { at: [2, 1.1, 6.2], size: [34, 2.2, 0.15], color: 0xfecaca, solid: true },
  ],
  signs: [
    darkSign([4, 2.6, -6.05], '1 · 天王寺方面 · for Tennoji', 'Shinsaibashi · Namba · Tennoji', { bg: MIDO, size: [6.4, 0.8] }),
    darkSign([4, 2.6, 6.05], '2 · 新大阪方面 · for Shin-Osaka', 'Nakatsu · Shin-Osaka · Senri-Chūō', { rotY: Math.PI, bg: MIDO, size: [6.4, 0.8] }),
  ],
  decals: [{ at: [4, -5.4], size: [3, 0.6], color: 0xf2c94c }, { at: [4, 5.4], size: [3, 0.6], color: 0xf2c94c }],
  interactables: [
    { id: 'board', kind: 'train', at: [4, -5.2], label: 'Board the train for Tennoji', radius: 2, requires: 'in' },
    { id: 'wrong', kind: 'spot', at: [4, 5.2], label: 'Board the train for Shin-Osaka', radius: 2, say: 'That train goes north to Shin-Osaka. Namba is south: track 1, for Tennoji (天王寺方面).', tone: 'bad' },
  ],
  walkers: [{ path: [[-14, -3], [14, -3]], speed: 1.2 }, { path: [[14, 3], [-14, 3]], speed: 1.3 }],
  standing: [{ at: [2, -4.2], heading: 0 }, { at: [3, -4.2], heading: 0, shirt: 0x9f1239 }, { at: [8, 4.2], heading: Math.PI }],
};

/** Namba (Midōsuji): exit gates, then the numbered exit for Dotonbori. */
const NAMBA: LocationDef = {
  id: 'namba-m', name: 'Namba Station · Midōsuji Line', nameLocal: 'なんば駅', size: [44, 26], floor: 0xcfcac0, wall: 0xeceeed, ceiling: 4.5, ambient: 'station',
  ui: { accent: '#e5171f', accentFg: '#ffffff', dark: '#1f2937', darkFg: '#ffffff' },
  announce: [{ text: 'なんば、なんばです。', lang: 'ja-JP', every: 40 }, { text: 'This is Namba.', lang: 'en-US', every: 40 }],
  spawns: { platform: { at: [-18, 0], heading: -Math.PI / 2 } },
  boxes: [
    ...gateLine(-8, [-3, 0, 3], 12, 0xe5171f),
    ...[[8, -12.85], [18, -12.85], [8, 12.85]].map(([x, z]) => ({ at: [x, 1.6, z] as [number, number, number], size: [5, 3.2, 0.2] as [number, number, number], color: 0x1f2937 })),
  ],
  signs: [
    darkSign([-8.3, 3, 0], 'Exits', '出口 · insert your ticket', { rotY: -Math.PI / 2, bg: MIDO, size: [3.8, 0.8] }),
    darkSign([8, 2.6, -12.6], 'Exits 14 · 15', '道頓堀 · Dotonbori · Ebisu Bridge', { bg: '#f5c400', fg: '#1d2a2f', size: [5, 0.8] }),
    darkSign([18, 2.6, -12.6], 'Exit 25', '難波御堂筋 · Takashimaya', { bg: '#f5c400', fg: '#1d2a2f', size: [4.4, 0.8] }),
    darkSign([8, 2.6, 12.6], 'Exits 4 · 5', 'Namba Parks · Nankai', { rotY: Math.PI, bg: '#f5c400', fg: '#1d2a2f', size: [4.4, 0.8] }),
  ],
  interactables: [
    ...[-3, 0, 3].map((z, i) => ({ id: `out${i}`, kind: 'gate' as const, at: [-9, z] as [number, number], label: 'Insert your ticket', blocks: i, radius: 1.3, gate: { pay: 'ticket' as const, dir: 'out' as const, needs: 'ticket', flag: 'out' } })),
    { id: 'exit14', kind: 'door', at: [8, -11.6], label: 'Go up Exit 14 (Dotonbori)', to: { location: 'dotonbori', spawn: 'exit' }, radius: 2, sets: 'at-dotonbori', requires: 'out' },
  ],
  zones: [{ id: 'exit25', at: [18, -11.6], size: [5, 2] }, { id: 'exit4', at: [8, 11.6], size: [5, 2] }],
  walkers: Array.from({ length: 8 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-18, -6 + k * 1.6], [18, 6 - k * 1.6]], speed: 1.3 })),
};

/** Dotonbori: the canal, the takoyaki stall, and the Glico sign by Ebisu Bridge. */
const DOTONBORI: LocationDef = {
  id: 'dotonbori', name: 'Dotonbori', nameLocal: '道頓堀', size: [48, 36], floor: 0x9ca3af, wall: 0xcbd5db, outdoor: true, sky: 0x1e1b4b, ambient: 'street',
  spawns: { exit: { at: [-18, 10], heading: -Math.PI / 2 } },
  boxes: [
    // The canal across the north, the bridge, and the shopfronts along the south bank.
    { at: [0, 0.02, -12], size: [48, 0.04, 8], color: 0x1e3a5f },
    { at: [0, 0.5, -7.9], size: [17, 1, 0.2], color: 0x6b7280, solid: true }, { at: [16, 0.5, -7.9], size: [14, 1, 0.2], color: 0x6b7280, solid: true }, { at: [-17, 0.5, -7.9], size: [14, 1, 0.2], color: 0x6b7280, solid: true },
    { at: [9.5, 0.12, -12], size: [4, 0.24, 8.2], color: 0x78716c },
    { at: [7.4, 0.6, -12], size: [0.2, 1.2, 8.2], color: 0x57534e, solid: true }, { at: [11.6, 0.6, -12], size: [0.2, 1.2, 8.2], color: 0x57534e, solid: true },
    facade(-16, 15, 14, 6, 14, 0x3f3f46), facade(0, 15, 14, 6, 18, 0x27272a), facade(16, 15, 14, 6, 12, 0x3f3f46),
    // Glico runner billboard on the far bank (lit), the giant crab and the takoyaki octopus.
    { at: [9.5, 7, -16.7], size: [6, 7, 0.3], color: 0x0ea5e9, emissive: 0x075985 },
    { at: [9.5, 7.4, -16.5], size: [2.2, 4, 0.1], color: 0xffffff, emissive: 0x9ca3af },
    { at: [-4, 6, 11.9], size: [6, 2.6, 1.2], color: 0xdc2626, emissive: 0x7f1d1d },
    // Takoyaki stall with its counter, griddle, and a bin for its own customers.
    { at: [-6, 0.55, 6], size: [4, 1.1, 1.2], color: 0xb45309, solid: true },
    { at: [-6, 1.15, 6], size: [3, 0.1, 0.8], color: 0x111827 },
    { at: [-6, 3.2, 6.6], size: [4.4, 0.8, 0.3], color: 0xf59e0b, emissive: 0x92400e },
    { at: [-3.4, 0.45, 5.4], size: [0.5, 0.9, 0.5], color: 0x4b5563, solid: true },
  ],
  signs: [
    darkSign([-6, 3.2, 6.45], 'たこ焼き · Takoyaki', '8 pieces ¥700', { rotY: Math.PI, bg: '#b45309', size: [3.6, 0.8] }),
    darkSign([9.5, 2.2, -7.7], 'Ebisu Bridge · 戎橋', 'Glico sign · photo spot', { rotY: Math.PI, bg: '#0ea5e9', size: [4, 0.7] }),
    darkSign([-18, 2.6, 13.2], 'Namba Station', 'なんば駅 · Exit 14', { rotY: Math.PI, bg: MIDO, size: [3.6, 0.7] }),
  ],
  interactables: [
    { id: 'stall', kind: 'counter', script: 'takoyaki', at: [-6, 4.6], label: 'Order at the takoyaki stall', radius: 2 },
    { id: 'bin', kind: 'spot', at: [-3.4, 4.6], label: 'Return your tray to the stall\'s bin', radius: 1.4, requires: 'ate', sets: 'binned', say: 'Thanks! Street-side bins are rare in Japan: use the stall\'s bin or carry rubbish with you.', tone: 'good' },
    { id: 'glico', kind: 'spot', at: [9.5, -9.4], label: 'Strike the Glico pose for a photo', radius: 2, sets: 'glico', emote: 'wave', say: 'Classic! Arms up like the Glico runner. Welcome to Osaka.', tone: 'good' },
  ],
  walkers: Array.from({ length: 18 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-22, -4 + (k % 6) * 1.6], [22, -4 + (k % 6) * 1.6]], speed: 0.9 + (k % 4) * 0.15 })),
  standing: [{ at: [-6, 7.2], heading: Math.PI, shirt: 0xb45309, emote: 'bow' }, { at: [-8, 4.4], heading: 0, shirt: 0x334155 }],
};

export const OSAKA_NAMBA: GameMission = {
  id: 'osaka-namba', city: 'osaka', title: 'Takoyaki in Dotonbori', icon: '🐙', minutes: 12, xp: 300,
  ui: { accent: '#e5171f', accentFg: '#ffffff', dark: '#1f2937', darkFg: '#ffffff' },
  blurb: 'Buy a ticket from the fare chart, stand on the right, ride the Midōsuji Line to Namba and order takoyaki.',
  intro: 'You\'re at Umeda in north Osaka. Buy a ticket to Namba, ride the Midōsuji Line south, come up at Dotonbori and order takoyaki like a local.',
  summary: 'You read the fare chart and bought a ticket, stood on the right like Osakans, took the Midōsuji Line toward Tennoji, found the Dotonbori exit, ordered takoyaki in Japanese and kept the street clean.',
  currency: JPY, wallet: { cash: 5000, card: 50_000 }, lang: 'ja-JP',
  start: { location: 'umeda', spawn: 'entrance' },
  locations: { umeda: UMEDA, 'umeda-plat': PLATFORM, 'namba-m': NAMBA, dotonbori: DOTONBORI },
  objectives: [
    { id: 'ticket', location: 'umeda', target: 'machine', flag: 'ticket', text: 'Buy a ticket to Namba', hint: 'Find なんば (Namba) on the fare chart above the machines, then press that fare.' },
    { id: 'in', location: 'umeda', target: 'g1', flag: 'in', text: 'Go through the ticket gates', hint: 'Insert the ticket and take it back out on the other side: you need it to exit.' },
    { id: 'down', location: 'umeda', target: 'escalator', flag: 'zone:escalator', text: 'Take the escalator down to the platform', hint: 'Osaka stands on the RIGHT.' },
    { id: 'ride', location: 'umeda-plat', target: 'board', flag: 'rode', text: 'Board the train for Tennoji (天王寺方面)', hint: 'Namba is south of Umeda: track 1.' },
    { id: 'out', location: 'namba-m', target: 'out1', flag: 'out', text: 'Exit with your ticket', hint: 'The gate keeps your ticket at your final stop.' },
    { id: 'exit', location: 'namba-m', target: 'exit14', flag: 'at-dotonbori', text: 'Go up Exit 14 toward Dotonbori' },
    { id: 'eat', location: 'dotonbori', target: 'stall', flag: 'ate', text: 'Order takoyaki at the stall' },
    { id: 'bin', location: 'dotonbori', target: 'bin', flag: 'binned', text: 'Return your tray: there are no public bins' },
    { id: 'glico', location: 'dotonbori', target: 'glico', flag: 'glico', text: 'Find the Glico sign at Ebisu Bridge' },
  ],
  zones: {
    escalator: { side: { want: 1, good: 'Standing on the right. In Osaka that\'s exactly right (Tokyo is the other way).', bad: 'In Osaka people stand on the RIGHT and walk up the left, the opposite of Tokyo.' } },
    exit25: { when: '!at-dotonbori', say: 'Exit 25 comes up on Midōsuji avenue. For Dotonbori, take Exit 14.', tone: 'bad' },
    exit4: { when: '!at-dotonbori', say: 'Exits 4 and 5 lead to Namba Parks. For Dotonbori, take Exit 14.', tone: 'bad' },
  },
  etiquette: [
    { id: 'walk', when: 'ate', q: 'You have a hot tray of takoyaki. Where do you eat it?', options: [
      { t: 'Standing by the stall, then move on', ok: true, f: 'Right. Eating while walking is frowned on in much of Japan; stalls usually have a spot to eat.' },
      { t: 'While walking through the crowd', f: 'Eat by the stall instead: walking and eating is considered rude, and the crowd is thick.' },
    ] },
    { id: 'hot', when: 'ate', q: 'The takoyaki is straight off the griddle. Any tips?', options: [
      { t: 'Wait a moment, or break it open first: the inside is molten', ok: true, f: 'Yes. Every visitor burns their mouth once: "atsui!" (hot!).' },
      { t: 'Pop a whole one in right away', f: 'Ouch. The batter inside stays scalding; let it cool a little.' },
    ] },
  ],
  phrases: {
    ...JA_PHRASES,
    ookini: { local: 'おおきに', ro: 'Ōkini', en: 'Thanks (Osaka dialect)' },
    hitotsu: { local: 'たこ焼き一つください', ro: 'Takoyaki hitotsu kudasai', en: 'One takoyaki, please' },
    nanbo: { local: 'なんぼ？', ro: 'Nanbo?', en: 'How much? (Osaka dialect)' },
    meccha: { local: 'めっちゃうまい！', ro: 'Meccha umai!', en: 'So tasty! (casual)' },
  },
  scripts: {
    fare: {
      id: 'fare', title: 'Ticket machine', sub: '券売機 · Osaka Metro', tone: 'kiosk', start: 'a',
      screens: [
        { id: 'a', title: 'Tickets', text: 'Look up at the fare chart: find **なんば (Namba)**. Which fare do you press? You have {cash} in cash.', options: [
          { t: '¥190', effects: [{ say: '¥190 is for stations closer to Umeda. Check なんば on the chart: ¥240.', tone: 'bad', sfx: 'fail' }] },
          { t: '¥240', enable: 'cash>=240', next: 'pay' },
          { t: '¥290', effects: [{ say: '¥290 would get you further (Tennoji). Overpaying works, but Namba is ¥240.', tone: 'info' }] },
          { t: 'English', sub: 'Language button', effects: [{ log: { who: 'note', text: 'Most machines have an English button; the fare chart is usually in Japanese with station numbers.' } }] },
        ] },
        { id: 'pay', title: '¥240', text: 'Insert coins or a note; change comes back.', options: [], action: { kind: 'drag', prompt: 'Put ¥1,000 into the note slot', item: '💴', itemLabel: '¥1,000', target: '▭', targetLabel: 'Note slot', effects: [{ pay: { amount: 240, from: 'cash' }, sfx: 'coin' }], next: 'take' } },
        { id: 'take', title: 'Take your ticket and change', options: [], action: { kind: 'drag', prompt: 'Take your ticket and ¥760 change', item: '🎫', itemLabel: 'Ticket + change', target: '👛', targetLabel: 'Wallet', effects: [{ flag: 'ticket', say: 'Ticket to Namba (¥240). Keep it to exit.', tone: 'good' }], next: null } },
      ],
    },
    takoyaki: {
      id: 'takoyaki', title: 'Takoyaki stall', sub: 'たこ焼き屋', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Irasshai! Takoyaki, eight for ¥700!', local: 'いらっしゃい！' }, options: [
          { t: 'Takoyaki hitotsu kudasai', sub: 'One takoyaki, please', effects: [{ phrase: 'hitotsu' }], next: 'sauce' },
          { t: 'Nanbo?', sub: 'How much? (Osaka dialect)', effects: [{ phrase: 'nanbo', log: { who: 'staff', text: 'Ha! ¥700 for eight. You sound like a local.' }, manners: 1 }] },
        ] },
        { id: 'sauce', staff: { text: 'Sauce and mayo? Aonori (seaweed) and bonito flakes?' }, options: [
          { t: 'Zenbu de! (Everything, please)', effects: [{ log: { who: 'staff', text: 'Coming up!' } }], next: 'pay' },
          { t: 'Just sauce, please', next: 'pay' },
        ] },
        { id: 'pay', staff: { text: '¥700, please. Cash only, sorry!' }, text: 'Many stalls are cash only. You have {cash}.', options: [], action: { kind: 'drag', prompt: 'Put the money on the counter tray', item: '💴', itemLabel: '¥700', target: '🍽️', targetLabel: 'Tray', effects: [{ pay: { amount: 700, from: 'cash' }, sfx: 'coin' }], next: 'eat' } },
        { id: 'eat', staff: { text: 'Here you go. Careful, they\'re hot!', local: 'あついで！' }, options: [
          { t: 'Meccha umai! Ōkini!', sub: 'So tasty! Thanks (Osaka dialect)', effects: [{ phrase: 'meccha' }, { phrase: 'ookini', emote: 'bow', manners: 1, flag: 'ate', say: 'Takoyaki: crispy outside, molten inside. Now, where does the tray go?', tone: 'good' }], next: null },
        ] },
      ],
    },
  },
  rides: { main: { car: 'osaka-metro', from: 'umeda', to: 'namba', label: 'Midōsuji Line for Tennoji', via: 'Yodoyabashi, Hommachi, Shinsaibashi, Namba (time-lapse)', arrive: { location: 'namba-m', spawn: 'platform' }, flag: 'rode', line: 'M' } },
};
