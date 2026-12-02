import type { GameMission, LocationDef } from '../types';
import { atmScript, darkSign, facade, gateLine, labelAmounts } from './common';

/**
 * Seoul: Seoul Station → Myeong-dong on Line 4. Cash from a global ATM,
 * a T-money card from a convenience store (cash top-up), tapping in and out,
 * pink seats, exit numbers, and ordering at a restaurant. Fares approximate (2025).
 */
const KRW = { symbol: '₩', minor: 0, code: 'KRW' } as const;
const L4 = '#00a5de';

const atm = labelAmounts(atmScript({
  title: 'Global ATM', sub: '글로벌 ATM', welcome: '환영합니다 · Welcome',
  cards: 'Look for "Global ATM" or the logos of your card. Visa, Mastercard and UnionPay work at most bank and convenience store ATMs.',
  amounts: [50_000, 100_000, 200_000, 300_000], fee: 3_600,
  feeText: 'This ATM charges **₩3,600** for overseas cards. Your bank may add its own fee.',
  advice: 'Most places take cards, but you need cash to top up T-money. ₩100,000 is a good start.',
  languages: ['English', '한국어', '中文', '日本語'],
}), ['₩50,000', '₩100,000', '₩200,000', '₩300,000']);

const SEOUL_STN: LocationDef = {
  id: 'seoul-stn', name: 'Seoul Station', nameLocal: '서울역', size: [54, 30], floor: 0xcfcac0, wall: 0xeceeed, ceiling: 6, ambient: 'station',
  announce: [
    { text: '이번 열차는 당고개행 열차입니다. 승객 여러분께서는 안전선 밖으로 한 걸음 물러서 주시기 바랍니다.', lang: 'ko-KR', every: 45 },
    { text: 'The train bound for Danggogae is now approaching. Please step back from the platform screen doors.', lang: 'en-US', every: 45 },
  ],
  spawns: { arrival: { at: [-24, 8], heading: -Math.PI / 2 } },
  boxes: [
    ...gateLine(8, [-2, 1, 4], 15, 0x0ea5e9),
    // ATM pair and the convenience store kiosk (CU-style).
    { at: [-18, 0.85, -13.9], size: [1.1, 1.7, 0.9], color: 0xf4f4f2, solid: true }, { at: [-16.6, 0.85, -13.9], size: [1.1, 1.7, 0.9], color: 0xf4f4f2, solid: true },
    { at: [-18, 1.15, -13.42], size: [0.7, 0.45, 0.04], color: 0x7c3aed, emissive: 0x2e1065 }, { at: [-16.6, 1.15, -13.42], size: [0.7, 0.45, 0.04], color: 0x7c3aed, emissive: 0x2e1065 },
    { at: [-6, 0.55, -12.8], size: [6, 1.1, 1.4], color: 0x7c3aed, solid: true },
    { at: [-6, 1.6, -14.4], size: [6, 3.2, 1], color: 0xede9fe, solid: true },
    // Platform screen doors and the Line 4 train.
    { at: [20, 1.1, -10], size: [22, 2.2, 0.15], color: 0xbfe6f5, solid: true },
    { at: [20, 1.6, -11.6], size: [22, 3, 2.4], color: 0xe2e8f0 },
    { at: [20, 1.1, -11.6], size: [22.1, 0.3, 2.42], color: 0x00a5de },
    // Seats on the platform and a wall
    { at: [20, 0.25, 4], size: [4, 0.5, 0.8], color: 0x64748b, solid: true },
  ],
  signs: [
    darkSign([-17.3, 2.4, -13.4], 'Global ATM', '글로벌 ATM', { bg: '#7c3aed', size: [3, 0.7] }),
    darkSign([-6, 2.6, -13.85], 'Convenience store', '편의점 · T-money', { bg: '#7c3aed', size: [4.4, 0.8] }),
    darkSign([7.7, 3.4, 1], 'Line 4', '4호선 · Tap in', { rotY: -Math.PI / 2, bg: L4, size: [4, 0.9] }),
    darkSign([20, 2.6, -9.85], '당고개 방면 · for Danggogae', 'Hoehyeon · Myeong-dong', { bg: L4, size: [6, 0.8] }),
    darkSign([20, 3.8, 0], 'Line 4 platform', '4호선 승강장', { bg: L4, size: [4.4, 0.8] }),
  ],
  decals: [{ at: [20, -9.4], size: [22, 0.4], color: 0xf2c94c }],
  interactables: [
    { id: 'atm', kind: 'machine', script: 'atm', at: [-17.3, -12.8], label: 'Use the Global ATM', radius: 1.8 },
    { id: 'store', kind: 'counter', script: 'tmoney', at: [-6, -11.4], label: 'Buy a T-money card', radius: 2.2 },
    ...[-2, 1, 4].map((z, i) => ({ id: `g${i}`, kind: 'gate' as const, at: [7, z] as [number, number], label: 'Tap your T-money', blocks: i, radius: 1.3, gate: { pay: 'ic' as const, dir: 'in' as const, fare: 1550, flag: 'tapped-in' } })),
    { id: 'board', kind: 'train', at: [20, -9.2], label: 'Board the train for Danggogae', radius: 2, requires: 'tapped-in' },
  ],
  zones: [{ id: 'platform', at: [20, -6], size: [22, 6] }],
  walkers: Array.from({ length: 10 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-24, -8 + k * 1.6], [6, 10 - k * 1.8]], speed: 1.2 + (k % 3) * 0.2 })),
  standing: [{ at: [-6, -13.6], heading: 0, shirt: 0x7c3aed, emote: 'bow' }, { at: [10, 8], heading: -Math.PI / 2, staff: true }],
};

const MYEONGDONG: LocationDef = {
  id: 'myeongdong-stn', name: 'Myeong-dong Station', nameLocal: '명동역', size: [44, 28], floor: 0xcfcac0, wall: 0xeceeed, ceiling: 4, ambient: 'station',
  announce: [{ text: '이번 역은 명동, 명동역입니다. 내리실 문은 오른쪽입니다.', lang: 'ko-KR', every: 40 }, { text: 'This stop is Myeong-dong. The doors are on your right.', lang: 'en-US', every: 40 }],
  spawns: { platform: { at: [-18, 0], heading: -Math.PI / 2 } },
  boxes: [
    ...gateLine(-8, [-2, 1, 4], 13, 0x0ea5e9),
    ...[[6, -13.85], [16, -13.85], [16, 13.85], [6, 13.85]].map(([x, z]) => ({ at: [x, 1.6, z] as [number, number, number], size: [5, 3.2, 0.2] as [number, number, number], color: 0x1f2937 })),
  ],
  signs: [
    darkSign([-8.3, 3, 1], 'Exits', '나가는 곳 · tap out', { rotY: -Math.PI / 2, bg: L4, size: [3.6, 0.8] }),
    darkSign([6, 2.6, -13.6], 'Exit 5', '5번 출구 · Euljiro', { bg: '#f2c94c', fg: '#1d2a2f', size: [3.6, 0.7] }),
    darkSign([16, 2.6, -13.6], 'Exit 6', '6번 출구 · Myeong-dong shopping street', { bg: '#f2c94c', fg: '#1d2a2f', size: [4.6, 0.7] }),
    darkSign([16, 2.6, 13.6], 'Exit 7', '7번 출구', { rotY: Math.PI, bg: '#f2c94c', fg: '#1d2a2f', size: [3.6, 0.7] }),
    darkSign([6, 2.6, 13.6], 'Exit 8', '8번 출구 · Namsan', { rotY: Math.PI, bg: '#f2c94c', fg: '#1d2a2f', size: [3.6, 0.7] }),
  ],
  interactables: [
    ...[-2, 1, 4].map((z, i) => ({ id: `out${i}`, kind: 'gate' as const, at: [-9, z] as [number, number], label: 'Tap out', blocks: i, radius: 1.3, gate: { pay: 'ic' as const, dir: 'out' as const, flag: 'tapped-out' } })),
    { id: 'exit6', kind: 'door', at: [16, -12.6], label: 'Go up Exit 6', to: { location: 'myeongdong', spawn: 'exit6' }, radius: 2, requires: 'tapped-out' },
  ],
  zones: [{ id: 'exit5', at: [6, -12.4], size: [5, 2] }, { id: 'exit7', at: [16, 12.4], size: [5, 2] }, { id: 'exit8', at: [6, 12.4], size: [5, 2] }, { id: 'exit6z', at: [16, -12.4], size: [5, 2] }],
  walkers: Array.from({ length: 8 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-18, -6 + k * 1.6], [18, 6 - k * 1.6]], speed: 1.3 })),
};

const STREET: LocationDef = {
  id: 'myeongdong', name: 'Myeong-dong', nameLocal: '명동', size: [40, 40], floor: 0xa8a29e, wall: 0xcbd5db, outdoor: true, sky: 0xcfdde8, ambient: 'street',
  spawns: { exit6: { at: [0, 11], heading: 0 }, restaurant: { at: [-8, -6], heading: Math.PI } },
  boxes: [
    facade(-14, -14, 10, 10, 16, 0xe7e5e4), facade(-2, -15, 8, 8, 12, 0xd6d3d1), facade(12, -14, 12, 10, 20, 0xc7c2bd),
    facade(-15, 6, 8, 16, 14, 0xd6d3d1), facade(15, 6, 8, 16, 18, 0xe7e5e4),
    // Street food carts
    { at: [-3, 0.6, 2], size: [2, 1.2, 1], color: 0xf97316, solid: true }, { at: [4, 0.6, -2], size: [2, 1.2, 1], color: 0xef4444, solid: true },
    { at: [-8, 1.5, -8.95], size: [5, 3, 0.1], color: 0x9fd3e6 },
  ],
  signs: [
    darkSign([-8, 3.4, -8.9], 'Bibimbap · Kimbap', '비빔밥 · 김밥', { bg: '#b91c1c', size: [4.4, 0.8] }),
    darkSign([12, 9, -8.9], 'Cosmetics', '화장품', { bg: '#db2777', size: [3.6, 1] }),
    darkSign([0, 2.6, 19.8], 'Exit 6', '6번 출구', { rotY: Math.PI, bg: '#f2c94c', fg: '#1d2a2f', size: [2.4, 0.6] }),
  ],
  interactables: [{ id: 'restaurant', kind: 'door', at: [-8, -7.8], label: 'Go into the restaurant', to: { location: 'sikdang', spawn: 'door' }, radius: 2, sets: 'in-restaurant' }],
  walkers: Array.from({ length: 16 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-8 + (k % 4) * 4, 18], [-8 + (k % 4) * 4, -8]], speed: 1 + (k % 3) * 0.15 })),
};

const SIKDANG: LocationDef = {
  id: 'sikdang', name: 'Bibimbap restaurant', nameLocal: '식당', size: [14, 10], floor: 0xb08968, wall: 0xf5efe6, ceiling: 3, ambient: 'restaurant',
  spawns: { door: { at: [0, 3.8], heading: 0 } },
  boxes: [
    ...[[-4, -1.5], [0, -1.5], [4, -1.5]].map(([x, z]) => ({ at: [x, 0.37, z] as [number, number, number], size: [1.6, 0.74, 1] as [number, number, number], color: 0x6b4423, solid: true })),
    ...[[-4, -1.5], [0, -1.5], [4, -1.5]].map(([x, z]) => ({ at: [x + 0.55, 0.8, z] as [number, number, number], size: [0.12, 0.06, 0.12] as [number, number, number], color: 0xdc2626 })),
    { at: [5.6, 0.55, 2.4], size: [1.6, 1.1, 1], color: 0x334155, solid: true },
    { at: [-6.4, 0.6, 2], size: [0.8, 1.2, 0.6], color: 0xe5e7eb, solid: true },
  ],
  signs: [darkSign([-6.4, 2, 2], 'Water · self service', '물은 셀프', { rotY: Math.PI / 2, bg: '#0369a1', size: [2.6, 0.6] }), darkSign([5.6, 2.2, 2.9], 'Pay here', '계산대', { rotY: Math.PI, bg: '#334155', size: [2.2, 0.6] })],
  interactables: [
    { id: 'water', kind: 'spot', at: [-5.6, 2], label: 'Get water (self service)', radius: 1.3, sets: 'water', requires: '!water' },
    { id: 'table', kind: 'counter', script: 'order', at: [0, -0.5], label: 'Sit down and press the call bell', radius: 1.6 },
    { id: 'cashier', kind: 'counter', script: 'pay', at: [5.6, 1.6], label: 'Pay at the counter', radius: 1.6, requires: 'ate', blockedSay: 'Order and eat first; you pay at the counter when you leave.' },
  ],
  standing: [{ at: [6.6, 2.4], heading: -Math.PI / 2, shirt: 0xb91c1c, emote: 'bow' }, { at: [-4, -2.6], heading: 0, shirt: 0x334155 }],
};

export const SEOUL_TMONEY: GameMission = {
  id: 'seoul-tmoney', city: 'seoul', title: 'T-money and Myeong-dong', icon: '🏮', minutes: 10, xp: 300,
  blurb: 'Cash, a T-money card from a convenience store, Line 4, exit numbers and a bibimbap lunch.',
  intro: 'You\'re at Seoul Station. Get some won, buy a T-money card, take Line 4 to Myeong-dong, find Exit 6 and order bibimbap.',
  summary: 'You withdrew won, bought and topped up a T-money card (cash only), rode Line 4 toward Danggogae, found Exit 6 and ordered bibimbap in Korean.',
  currency: KRW, wallet: { cash: 0, card: 1_000_000 }, lang: 'ko-KR',
  start: { location: 'seoul-stn', spawn: 'arrival' },
  locations: { 'seoul-stn': SEOUL_STN, 'myeongdong-stn': MYEONGDONG, myeongdong: STREET, sikdang: SIKDANG },
  objectives: [
    { id: 'cash', location: 'seoul-stn', target: 'atm', flag: 'cash', text: 'Withdraw some won at the Global ATM', hint: 'T-money top-ups are cash only.' },
    { id: 'tmoney', location: 'seoul-stn', target: 'store', flag: 'tmoney', text: 'Buy and top up a T-money card at the convenience store' },
    { id: 'in', location: 'seoul-stn', target: 'g1', flag: 'tapped-in', text: 'Tap in at the Line 4 gates', hint: 'The base fare is charged when you tap in; extra distance is charged when you tap out.' },
    { id: 'ride', location: 'seoul-stn', target: 'board', flag: 'rode', text: 'Take Line 4 toward Danggogae to Myeong-dong', hint: 'Two stops: Hoehyeon, then Myeong-dong.' },
    { id: 'out', location: 'myeongdong-stn', target: 'out1', flag: 'tapped-out', text: 'Tap out', hint: 'Tapping out also unlocks transfer discounts to buses within 30 minutes.' },
    { id: 'exit', location: 'myeongdong-stn', target: 'exit6', flag: 'zone:exit6z', text: 'Find Exit 6 (6번 출구)', hint: 'Korean stations number every exit. Directions and maps always say which exit.' },
    { id: 'eat', location: 'myeongdong', target: 'restaurant', flag: 'in-restaurant', text: 'Go into the bibimbap restaurant' },
    { id: 'order', location: 'sikdang', target: 'table', flag: 'ate', text: 'Order with the call bell and eat' },
    { id: 'pay', location: 'sikdang', target: 'cashier', flag: 'paid', text: 'Pay at the counter on your way out' },
  ],
  zones: {
    exit5: { when: '!zone:exit6z', say: 'Exit 5 (Euljiro side). You want Exit 6.', tone: 'bad' },
    exit7: { when: '!zone:exit6z', say: 'Exit 7. You want Exit 6, across the hall.', tone: 'bad' },
    exit8: { when: '!zone:exit6z', say: 'Exit 8 (Namsan side). You want Exit 6.', tone: 'bad' },
    exit6z: { say: '6번 출구 · Exit 6. Up to Myeong-dong street.', tone: 'good' },
  },
  etiquette: [
    { id: 'pink', when: 'ride-start', q: 'The car is busy, but there\'s an empty pink seat in the middle of the bench. Sit?', options: [
      { t: 'No: pink seats are kept for pregnant passengers', ok: true, f: 'Right. People leave them empty even when it\'s crowded. The end seats are priority seats for elderly and disabled passengers.' },
      { t: 'Yes, any empty seat is fair game', f: 'Pink seats are reserved for pregnant women, and people take it seriously. Leave it free.' },
    ] },
    { id: 'elders', when: 'ate', q: 'You\'re eating with an older Korean colleague and want a drink. What\'s polite?', options: [
      { t: 'Pour for them first, and accept their pour with two hands', ok: true, f: 'Yes. Pour for others (elders first) and receive with both hands; turning your head slightly to drink is also polite.' },
      { t: 'Pour your own glass first', f: 'In Korea you usually pour for others, especially elders, and let them pour for you.' },
    ] },
    { id: 'tip', when: 'paid', q: 'Do you leave a tip in Korean restaurants?', options: [
      { t: 'No, tipping isn\'t expected', ok: true, f: 'Right. Prices include service; a "kamsahamnida" is enough.' },
      { t: 'Yes, 15 percent', f: 'Tipping isn\'t part of Korean dining culture.' },
    ] },
  ],
  phrases: {
    annyeong: { local: '안녕하세요', ro: 'Annyeonghaseyo', en: 'Hello' },
    gamsa: { local: '감사합니다', ro: 'Gamsahamnida', en: 'Thank you' },
    igeo: { local: '이거 주세요', ro: 'Igeo juseyo', en: 'This one, please' },
    jeogiyo: { local: '저기요', ro: 'Jeogiyo!', en: 'Excuse me! (to call staff)' },
    eolma: { local: '얼마예요?', ro: 'Eolmaeyo?', en: 'How much is it?' },
    chungjeon: { local: '충전해 주세요', ro: 'Chungjeon hae juseyo', en: 'Please top up (my card)' },
  },
  scripts: {
    atm,
    tmoney: {
      id: 'tmoney', title: 'Convenience store', sub: '편의점', tone: 'light', start: 'greet',
      screens: [
        { id: 'greet', staff: { text: 'Annyeonghaseyo!', local: '안녕하세요!' }, options: [
          { t: 'Annyeonghaseyo! T-money card, please.', sub: 'Hello!', effects: [{ phrase: 'annyeong', emote: 'bow' }], next: 'card' },
        ] },
        { id: 'card', staff: { text: 'The card is ₩4,000. Cash only for top-ups.', local: '카드는 사천 원이에요.' }, text: 'You have {cash} in cash.', options: [
          { t: 'Pay ₩4,000 cash', enable: 'cash>=4000', effects: [{ pay: { amount: 4000, from: 'cash' }, ic: { issue: 'T-money', balance: 0 }, sfx: 'coin' }], next: 'top' },
          { t: 'Pay by card', effects: [{ log: { who: 'staff', text: 'Sorry, cash only for T-money.' } }] },
        ] },
        { id: 'top', text: 'Now top it up. Say "chungjeon hae juseyo" (please top up) and hand over cash.', options: [10_000, 20_000].map((a) => ({
          t: `Chungjeon hae juseyo · ₩${a.toLocaleString('en-US')}`, sub: 'Please top up', enable: `cash>=${a}`,
          effects: [{ phrase: 'chungjeon' }, { cash: -a, ic: { add: a }, sfx: 'coin' as const }], next: 'thanks',
        })) },
        { id: 'thanks', staff: { text: 'Done! Have a nice day.', local: '네, 됐습니다!' }, options: [
          { t: 'Gamsahamnida!', sub: 'Thank you', effects: [{ phrase: 'gamsa', manners: 1, emote: 'bow', flag: 'tmoney', say: 'T-money ready: {ic} on the card.', tone: 'good' }], next: null },
        ] },
      ],
    },
    order: {
      id: 'order', title: 'Your table', sub: '테이블', tone: 'light', start: 'bell',
      screens: [
        { id: 'bell', text: 'There\'s a small button on the table. How do you get the server\'s attention?', options: [
          { t: 'Press the call bell (or say "Jeogiyo!")', effects: [{ phrase: 'jeogiyo', sfx: 'bell', manners: 1 }], next: 'menu' },
          { t: 'Wave and wait for eye contact', effects: [{ log: { who: 'note', text: 'Servers expect the bell or a polite "jeogiyo!" (excuse me).' } }] },
        ] },
        { id: 'menu', staff: { text: 'Ne! What would you like?', local: '네! 뭐 드릴까요?' }, options: [
          { t: 'Igeo juseyo (pointing at dolsot bibimbap)', sub: 'This one, please', effects: [{ phrase: 'igeo' }], next: 'banchan' },
        ] },
        { id: 'banchan', staff: { text: 'Here you go. Side dishes are refillable.', local: '맛있게 드세요!' }, text: 'Little side dishes (banchan) arrive with your bibimbap. Refills are free. You...', options: [
          { t: 'Ask politely for more kimchi when it runs out', effects: [{ manners: 1, log: { who: 'note', text: 'Banchan refills are free; just ask (or there may be a self-service bar).' } }], next: 'eat' },
          { t: 'Offer to pay for the side dishes', effects: [{ log: { who: 'note', text: 'Banchan are included with the meal.' } }], next: 'eat' },
        ] },
        { id: 'eat', text: 'Mix it all with the gochujang and eat with a spoon. Delicious.', options: [{ t: 'Finish the meal', effects: [{ flag: 'ate' }], next: null }] },
      ],
    },
    pay: {
      id: 'pay', title: 'Counter', sub: '계산대', tone: 'light', start: 'a',
      screens: [
        { id: 'a', text: 'In many Korean restaurants you pay at the counter by the door, not at the table.', options: [{ t: 'Eolmaeyo?', sub: 'How much is it?', effects: [{ phrase: 'eolma' }], next: 'b' }] },
        { id: 'b', staff: { text: '₩11,000.', local: '만 천 원입니다.' }, options: [
          { t: 'Pay by card', enable: 'card>=11000', effects: [{ pay: { amount: 11_000, from: 'card' }, sfx: 'beep' }], next: 'c' },
          { t: 'Pay cash', enable: 'cash>=11000', effects: [{ pay: { amount: 11_000, from: 'cash' }, sfx: 'coin' }], next: 'c' },
        ] },
        { id: 'c', staff: { text: 'Gamsahamnida! Annyeonghi gaseyo.', local: '감사합니다! 안녕히 가세요.' }, options: [{ t: 'Gamsahamnida!', sub: 'Thank you', effects: [{ phrase: 'gamsa', emote: 'bow', manners: 1, flag: 'paid', say: 'Full and happy. Myeong-dong awaits.', tone: 'good' }], next: null }] },
      ],
    },
  },
  rides: { main: { car: 'seoul-metro', from: 'seoul', to: 'myeong-dong', label: 'Riding Line 4', via: 'Toward Danggogae: Hoehyeon, Myeong-dong (time-lapse)', arrive: { location: 'myeongdong-stn', spawn: 'platform' }, flag: 'rode', line: '4' } },
};
