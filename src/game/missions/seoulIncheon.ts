import type { GameMission, LocationDef, SignDef } from '../types';
import { arrivalsHall, baggageHall, immigrationHall, uiFrom, type AirportTheme } from '../locations/airports';
import { atmScript, gateLine, labelAmounts } from './common';

/**
 * Incheon Terminal 1 arrival: immigration (arrival card, fingerprints,
 * photo), baggage and customs (green / red), 1F arrivals (Global ATM, CU
 * convenience store for T-money, exchange, SIM), down to the Transportation
 * Center (B1): AREX all-stop with T-money (≈ ₩4,750, ~1 h) or the Express
 * (₩13,000 ticket, 43 min) to Seoul Station. Signs: white on charcoal.
 */
const KRW = { symbol: '₩', minor: 0, code: 'KRW' } as const;
const ICN: AirportTheme = { sign: '#22313f', signFg: '#ffffff', sign2: '#f6c90e', sign2Fg: '#22313f', floor: 0xe6e4df, wall: 0xf2f2ef };
const AREX = '#0065b3';

const atm = labelAmounts(atmScript({
  title: 'Global ATM', sub: '글로벌 ATM', welcome: '환영합니다 · Welcome',
  cards: 'Look for "Global ATM": Visa, Mastercard and UnionPay work. Many other ATMs only take Korean cards.',
  amounts: [50_000, 100_000, 200_000, 300_000], fee: 3_600,
  feeText: 'This ATM charges **₩3,600** for overseas cards. Your bank may add its own fee.',
  advice: 'You\'ll need cash for T-money (card and top-ups are cash only). ₩100,000 is a good start.',
  languages: ['English', '한국어', '中文', '日本語'],
}), ['₩50,000', '₩100,000', '₩200,000', '₩300,000']);

const IMM = immigrationHall({
  id: 'icn-imm', name: 'Incheon T1 · Immigration', local: '입국심사', t: ICN,
  visitors: { text: 'Foreigners', sub: '외국인 · Foreign passports' }, residents: { text: 'Korean nationals', sub: '내국인 · Smart Entry' },
  formDesk: { text: 'e-Arrival help desk', sub: '전자입국신고 · Free Wi-Fi', script: 'kdocs' },
  script: 'kimm', next: { location: 'icn-bag', spawn: 'imm' }, nextLabel: 'Go to baggage claim', nextSign: { text: 'Baggage claim', sub: '수하물 찾는 곳' },
  announce: [{ text: '입국심사를 받으실 승객께서는 여권을 준비해 주시기 바랍니다.', lang: 'ko-KR', every: 50 }, { text: 'Please have your passport ready for immigration.', lang: 'en-US', every: 50 }],
});

const BAG = baggageHall({
  id: 'icn-bag', name: 'Incheon T1 · Baggage claim', local: '수하물 찾는 곳', t: ICN,
  carousels: [{ n: '12', flight: 'OZ 201 · Los Angeles' }, { n: '13', flight: 'KE 82 · New York' }], yours: '12',
  board: { title: 'Baggage 수하물', lines: ['OZ 201  LOS ANGELES   12', 'KE 82   NEW YORK      13', 'JL 95   TOKYO HND     14', 'NH 863  TOKYO HND     15'] },
  customs: { kind: 'channels', green: '신고 물품 없음', greenSub: 'Nothing to declare', red: '신고 물품 있음', redSub: 'Goods to declare', script: 'kcustoms' },
  next: { location: 'icn-arr', spawn: 'customs' }, nextLabel: 'Exit to the arrivals hall',
});

const ARR = arrivalsHall({
  id: 'icn-arr', name: 'Incheon T1 · Arrivals (1F)', local: '입국장', t: ICN,
  atm: { text: 'Global ATM', sub: '글로벌 ATM', color: 0xf4f4f2, accent: 0x7c3aed, script: 'atm' },
  kiosks: [
    { text: 'CU convenience store', sub: 'T-money cards · 편의점', accent: 0x7c3aed, script: 'tmoney', label: 'Buy T-money at CU' },
    { text: 'Currency exchange', sub: '환전 · Bank', accent: 0x0369a1, script: 'exchange', label: 'Currency exchange' },
    { text: 'SIM · eSIM · Wi-Fi', sub: '유심 · 와이파이', accent: 0xdb2777, script: 'sim', label: 'SIM counter' },
  ],
  board: { title: 'Arrivals 도착', lines: ['09:10  OZ 201  LOS ANGELES  도착 ARRIVED', '09:25  KE 82   NEW YORK     도착 ARRIVED', '09:40  JL 95   TOKYO HND    착륙 LANDED', '10:05  NH 863  TOKYO HND    정시 ON TIME'] },
  trains: { text: 'Airport Railroad (AREX)', sub: '공항철도 · Transportation Center B1', dir: 'down', to: { location: 'icn-arex', spawn: 'esc' } },
  greeting: '환영합니다 · Welcome to Korea',
  announce: [{ text: '인천국제공항에 오신 것을 환영합니다. 공항철도는 지하 1층 교통센터에서 이용하실 수 있습니다.', lang: 'ko-KR', every: 60 }, { text: 'Welcome to Incheon International Airport. The Airport Railroad is in the Transportation Center, basement level.', lang: 'en-US', every: 60 }],
});

const sign = (at: SignDef['at'], text: string, sub?: string, o: Partial<SignDef> = {}): SignDef => ({ at, size: [4.4, 0.8], text, sub, bg: '#22313f', fg: '#ffffff', ...o });

const AREX_STN: LocationDef = {
  id: 'icn-arex', name: 'Incheon Airport T1 Station', nameLocal: '인천공항1터미널역 · 공항철도', size: [44, 28], floor: 0xdcdad4, wall: 0xf0f0ec, ceiling: 5, ambient: 'station',
  announce: [{ text: '서울역행 일반열차가 곧 출발합니다.', lang: 'ko-KR', every: 45 }, { text: 'The all-stop train bound for Seoul Station will depart shortly.', lang: 'en-US', every: 45 }],
  spawns: { esc: { at: [-19, 0], heading: -Math.PI / 2 } },
  boxes: [
    // One gate line: all-stop (T-money) lanes north (flaps 0..2), Express ticket lanes south (flaps 3..5).
    ...gateLine(0, [-9, -6, -3, 3, 6, 9], 13, 0x0065b3),
    { at: [0, 1.5, 0], size: [0.4, 3, 3.6], color: 0xf0f0ec, solid: true },
    { at: [10, 2.5, 0], size: [20, 5, 0.4], color: 0xf0f0ec, solid: true },
    { at: [20.6, 0.7, -7], size: [0.15, 1.4, 12], color: 0xbfe6f5, solid: true },
    { at: [21.6, 1.6, -7], size: [1.6, 2.8, 12], color: 0xeef3f8 },
    { at: [21.6, 1.1, -7], size: [1.62, 0.3, 12], color: 0x0065b3 },
    { at: [20.6, 0.7, 7], size: [0.15, 1.4, 12], color: 0xbfe6f5, solid: true },
    { at: [21.6, 1.6, 7], size: [1.6, 2.8, 12], color: 0xeef3f8 },
    { at: [21.6, 1.1, 7], size: [1.62, 0.3, 12], color: 0xf97316 },
  ],
  props: [{ kind: 'ticketMachine', at: [-8, 12.6], rotY: Math.PI, text: '직통열차 Express', sub: '₩13,000', accent: 0xf97316, color: 0xf3f4f6 }],
  signs: [
    sign([-0.3, 3.4, -6], '일반열차 All-stop', 'T-money · Seoul Station ~1 h', { rotY: -Math.PI / 2, bg: AREX, size: [5, 0.9] }),
    sign([-0.3, 3.4, 6], '직통열차 Express', 'Ticket only · Seoul Station 43 min', { rotY: -Math.PI / 2, bg: '#f97316', size: [5, 0.9] }),
    sign([12, 3.6, -0.3], 'All-stop platform', '서울역 방면 · for Seoul Station', { rotY: Math.PI, bg: AREX, size: [5, 0.8], arrow: '↑' }),
    sign([12, 3.6, 0.3], 'Express platform', '직통 · non-stop', { bg: '#f97316', size: [5, 0.8], arrow: '↓' }),
  ],
  interactables: [
    { id: 'exmachine', kind: 'machine', script: 'expressmachine', at: [-8, 11.4], label: 'Express ticket machine', radius: 2 },
    ...[-9, -6, -3].map((z, i) => ({ id: `as${i}`, kind: 'gate' as const, at: [-1, z] as [number, number], label: 'Tap your T-money', blocks: i, radius: 1.3, gate: { pay: 'ic' as const, dir: 'in' as const, min: 1500, flag: 'tapped-in', also: 'rail-in' } })),
    ...[3, 6, 9].map((z, i) => ({ id: `ex${i}`, kind: 'gate' as const, at: [-1, z] as [number, number], label: 'Tap your Express ticket', blocks: 3 + i, radius: 1.3, gate: { pay: 'ticket' as const, dir: 'in' as const, needs: 'arex-ticket', missing: 'The Express needs a ticket from the orange machine (₩13,000).', flag: 'express-in', also: 'rail-in' } })),
    { id: 'allstop', kind: 'train', ride: 'allstop', at: [19.6, -7], label: 'Board the all-stop train', radius: 2, requires: 'tapped-in' },
    { id: 'express', kind: 'train', ride: 'express', at: [19.6, 7], label: 'Board the Express', radius: 2, requires: 'express-in' },
  ],
  walkers: [{ path: [[-19, -6], [-2, -6], [18, -8]], speed: 1.3 }, { path: [[18, 6], [-2, 6], [-19, 5]], speed: 1.2 }],
  standing: [{ at: [2, 12], heading: -Math.PI / 2, staff: true }],
};

const SEOUL_ARRIVE: LocationDef = {
  id: 'arex-seoul', name: 'Seoul Station · AREX', nameLocal: '서울역 공항철도', size: [36, 22], floor: 0xcfcac0, wall: 0xeceeed, ceiling: 5, ambient: 'station',
  announce: [{ text: '이번 역은 종착역인 서울역입니다. 내리실 문은 오른쪽입니다.', lang: 'ko-KR', every: 40 }, { text: 'This is the last stop, Seoul Station. Please take all your belongings.', lang: 'en-US', every: 40 }],
  spawns: { train: { at: [-14, 0], heading: -Math.PI / 2 } },
  boxes: [...gateLine(-4, [-6, -3, 0, 3, 6], 10, 0x0065b3), { at: [17.8, 1.6, 0], size: [0.2, 3.2, 5], color: 0x1f2937 }],
  signs: [
    sign([-4.3, 3.2, -3], 'Exit · tap out', '나가는 곳', { rotY: -Math.PI / 2, bg: AREX, size: [4, 0.8] }),
    sign([17.6, 3.2, 0], 'Line 1 · Line 4 · KTX', '1호선 · 4호선 · Seoul Station', { rotY: -Math.PI / 2, size: [5, 0.8] }),
  ],
  interactables: [
    ...[-6, -3, 0].map((z, i) => ({ id: `ao${i}`, kind: 'gate' as const, at: [-5, z] as [number, number], label: 'Tap out (T-money)', blocks: i, radius: 1.3, requires: 'tapped-in', gate: { pay: 'ic' as const, dir: 'out' as const, fare: 4750, flag: 'out' } })),
    ...[3, 6].map((z, i) => ({ id: `eo${i}`, kind: 'gate' as const, at: [-5, z] as [number, number], label: 'Tap your Express ticket', blocks: 3 + i, radius: 1.3, requires: 'express-in', gate: { pay: 'ticket' as const, dir: 'out' as const, needs: 'arex-ticket', flag: 'out' } })),
    { id: 'exit', kind: 'spot', at: [16.4, 0], label: 'Head into Seoul Station', radius: 2, sets: 'arrived', requires: 'out', blockedSay: 'Tap out at the gates first.' },
  ],
  walkers: Array.from({ length: 6 }, (_, k): { path: [number, number][]; speed: number } => ({ path: [[-2, -8 + k * 3], [16, 8 - k * 3]], speed: 1.3 })),
};

export const SEOUL_INCHEON: GameMission = {
  ui: uiFrom(ICN),
  id: 'seoul-incheon', city: 'seoul', title: 'Landing at Incheon', icon: '🛬', minutes: 15, xp: 400,
  blurb: 'Immigration, customs, Global ATM, T-money at CU, AREX all-stop or Express to Seoul Station.',
  intro: 'Your flight OZ 201 just landed at Incheon Terminal 1. Clear immigration and customs, get won from a Global ATM, buy a T-money card at the convenience store, and take the Airport Railroad (AREX) to Seoul Station.',
  summary: 'You cleared immigration (fingerprints and photo) and customs, used a Global ATM, bought T-money with cash and rode AREX to Seoul Station. Next: "T-money and Myeong-dong".',
  currency: KRW, wallet: { cash: 0, card: 1_000_000 }, lang: 'ko-KR',
  start: { location: 'icn-imm', spawn: 'gate' },
  locations: { 'icn-imm': IMM, 'icn-bag': BAG, 'icn-arr': ARR, 'icn-arex': AREX_STN, 'arex-seoul': SEOUL_ARRIVE },
  objectives: [
    { id: 'docs', location: 'icn-imm', target: 'forms', flag: 'docs', text: 'Check your e-Arrival card at the help desk', hint: 'Since 2026 most visitors submit the e-Arrival card online before flying (K-ETA holders are exempt).' },
    { id: 'imm', location: 'icn-imm', target: 'officer', flag: 'immigration', text: 'Clear immigration in the Foreigners lane', hint: 'Passport ready; fingerprints and a photo are taken.' },
    { id: 'bag', location: 'icn-bag', target: 'carousel-12', flag: 'bag', text: 'Collect your bag (flight OZ 201)', hint: 'OZ 201 is on carousel 12.' },
    { id: 'customs', location: 'icn-bag', target: 'customs', flag: 'customs', text: 'Exit through the green channel', hint: '신고 물품 없음 = nothing to declare.' },
    { id: 'cash', location: 'icn-arr', target: 'atm', flag: 'cash', text: 'Withdraw won at the Global ATM', hint: 'T-money top-ups are cash only.' },
    { id: 'tmoney', location: 'icn-arr', target: 'kiosk0', flag: 'tmoney', text: 'Buy and top up a T-money card at CU' },
    { id: 'down', location: 'icn-arr', target: 'escalator', flag: 'zone:escalator', text: 'Take the escalator down to the Transportation Center (B1)' },
    { id: 'in', location: 'icn-arex', target: 'as1', flag: 'rail-in', text: 'Choose your train: tap T-money for the all-stop, or buy an Express ticket', hint: 'All-stop ≈ ₩4,750 with T-money, ~1 h. Express ₩13,000, 43 min.' },
    { id: 'ride', location: 'icn-arex', target: 'allstop', flag: 'rode', text: 'Board your train to Seoul Station' },
    { id: 'out', location: 'arex-seoul', target: 'ao1', flag: 'out', text: 'Tap out at Seoul Station' },
    { id: 'arrive', location: 'arex-seoul', target: 'exit', flag: 'arrived', text: 'Head into Seoul Station' },
  ],
  zones: {
    residents: { when: '!immigration', say: 'That lane is for Korean nationals. Visitors use the Foreigners (외국인) lane.', tone: 'bad' },
    red: { say: 'Red channel (신고 물품 있음) is for goods to declare. Nothing to declare? Use the green channel.', tone: 'info' },
    escalator: { side: { want: 1, good: 'Standing on the right, walking on the left: common in Seoul (though officially people are asked to stand on both sides).', bad: 'In Seoul most people stand on the right and walk on the left.' } },
  },
  etiquette: [
    { id: 'priority', when: 'ride-start', q: 'An older woman gets on and the car is full. You\'re in a regular seat. What do you do?', options: [
      { t: 'Offer her your seat', ok: true, f: 'Respect for elders is strong in Korea; offering your seat is appreciated (and expected).' },
      { t: 'Stay seated, it\'s not a priority seat', f: 'In Korea people commonly give up any seat to elders.' },
    ] },
    { id: 'line', when: 'tmoney', q: 'Paying at the CU counter, how do you hand over money politely?', options: [
      { t: 'With two hands (or one hand, the other touching the wrist)', ok: true, f: 'Yes: giving and receiving with both hands is polite in Korea.' },
      { t: 'Toss it on the counter', f: 'Hand money over with both hands; tossing is rude.' },
    ] },
  ],
  phrases: {
    annyeong: { local: '안녕하세요', ro: 'Annyeonghaseyo', en: 'Hello' },
    gamsa: { local: '감사합니다', ro: 'Gamsahamnida', en: 'Thank you' },
    chungjeon: { local: '충전해 주세요', ro: 'Chungjeon hae juseyo', en: 'Please top up (my card)' },
    hwanyeong: { local: '환영합니다', ro: 'Hwanyeonghamnida', en: 'Welcome' },
  },
  traveller: { name: 'MORGAN ALEX', nationality: 'Australia', passport: 'PA4827316', born: '14 MAR 1994', sex: 'M', flight: 'OZ 201', from: 'Los Angeles', stay: '7 days', hotel: 'Hotel Namsan Myeongdong', address: '12 Myeongdong-gil, Jung-gu, Seoul', phone: '02-123-4567', purpose: 'Tourism' },
  forms: {
    earrival: {
      id: 'earrival', title: 'e-Arrival card', local: '전자입국신고서',
      intro: 'Most visitors must submit this online within three days before arrival (K-ETA holders are exempt). Forgot? Fill it in on your phone now, using the airport Wi-Fi.',
      fields: [
        { id: 'name', label: 'Name (as in passport)', options: ['MORGAN ALEX', 'ALEX', 'Hotel Namsan Myeongdong'], answer: 'MORGAN ALEX', why: 'Your full name exactly as in your passport.' },
        { id: 'pass', label: 'Passport number', options: ['PA4827316', 'OZ 201', '02-123-4567'], answer: 'PA4827316', why: 'The number on your passport photo page.' },
        { id: 'flight', label: 'Arrival flight', options: ['OZ 201', 'PA4827316', 'Incheon'], answer: 'OZ 201', why: 'The flight you arrived on.' },
        { id: 'purpose', label: 'Purpose of visit', options: ['Tourism', 'Business', 'Employment', 'Study'], answer: 'Tourism', why: 'You\'re here as a tourist.' },
        { id: 'addr', label: 'Address in Korea', options: ['Hotel Namsan Myeongdong, 12 Myeongdong-gil, Jung-gu, Seoul', 'Seoul', 'Incheon Airport'], answer: 'Hotel Namsan Myeongdong, 12 Myeongdong-gil, Jung-gu, Seoul', why: 'Give the full address where you\'re staying.' },
        { id: 'stay', label: 'Length of stay', options: ['7 days', 'Not sure'], answer: '7 days', why: 'Give a specific length.' },
      ],
      done: [{ flag: 'docs', sfx: 'ok', say: 'e-Arrival submitted. Now join the Foreigners lane.', tone: 'good' }],
    },
  },
  scripts: {
    kdocs: {
      id: 'kdocs', title: 'e-Arrival help desk', sub: '전자입국신고', tone: 'light', start: 'a',
      screens: [{ id: 'a', staff: { text: 'Annyeonghaseyo! Did you submit your e-Arrival card online?', local: '안녕하세요!' }, options: [
        { t: 'Yes, I submitted it before flying (or I have a K-ETA)', show: '!docs', effects: [{ flag: 'docs', manners: 1, say: 'All set. Foreigners lane, please.', tone: 'good' }], next: null },
        { t: 'No: fill it in on my phone now', show: '!docs', form: 'earrival' },
        { t: 'Done, thanks!', show: 'docs', next: null },
      ] }],
    },
    atm,
    kimm: {
      id: 'kimm', title: 'Immigration officer', sub: '입국심사', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Passport, please.', local: '여권 주세요.' }, options: [], action: { kind: 'drag', prompt: 'Hand your passport to the officer', item: '🛂', itemLabel: 'Passport', target: '👮', targetLabel: 'Officer', done: '(You hand over your passport.)', next: 'b' } },
        { id: 'b', staff: { text: 'Both index fingers on the scanner, please.', local: '양손 검지를 올려 주세요.' }, options: [], action: { kind: 'hold', prompt: 'Place both index fingers on the scanner and hold', target: '☝️☝️', targetLabel: 'Fingerprint scanner', seconds: 1.6, done: '(Fingerprints scanned.)', next: 'c' } },
        { id: 'c', staff: { text: 'Look at the camera, please.', local: '카메라를 봐 주세요.' }, options: [], action: { kind: 'hold', prompt: 'Look at the camera and hold still', target: '📷', targetLabel: 'Camera', seconds: 1.2, done: '(Photo taken.)', next: 'd' } },
        { id: 'd', staff: { text: 'Purpose of your visit?' }, options: [{ t: 'Sightseeing, for a week', next: 'e' }] },
        { id: 'e', staff: { text: 'Welcome to Korea.', local: '환영합니다.' }, options: [{ t: 'Gamsahamnida!', sub: 'Thank you', effects: [{ phrase: 'gamsa' }, { phrase: 'hwanyeong', emote: 'bow', flag: 'immigration', say: 'Entry approved. Baggage claim next.', tone: 'good' }], next: null }] },
      ],
    },
    bag: { id: 'bag', title: 'Carousel 12', sub: 'OZ 201 · Los Angeles', tone: 'light', start: 'a', screens: [{ id: 'a', text: 'Bags arrive on carousel 12.', options: [{ t: 'Check the tag, take my bag', effects: [{ flag: 'bag', say: 'Bag collected. Customs ahead.', tone: 'good' }], next: null }, { t: 'Grab the first similar one', effects: [{ say: 'Check the tag first!', tone: 'bad', sfx: 'fail' }] }] }] },
    wrongbag: { id: 'wrongbag', title: 'Carousel 13', sub: 'KE 82 · New York', tone: 'light', start: 'a', screens: [{ id: 'a', text: 'Wrong carousel: OZ 201 is on **carousel 12**.', options: [{ t: 'OK', next: null }] }] },
    kcustoms: { id: 'kcustoms', title: 'Green channel', sub: '신고 물품 없음', tone: 'light', start: 'a', screens: [{ id: 'a', text: 'You walk through the green channel. Officers may X-ray or check bags at random.', options: [{ t: '(Walk through)', effects: [{ flag: 'customs', say: 'Welcome to Korea!', tone: 'good' }], next: null }] }] },
    tmoney: {
      id: 'tmoney', title: 'CU convenience store', sub: '편의점', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Annyeonghaseyo!', local: '안녕하세요!' }, options: [{ t: 'Annyeonghaseyo! T-money card, please.', effects: [{ phrase: 'annyeong', emote: 'bow' }], next: 'b' }] },
        { id: 'b', staff: { text: 'The card is ₩4,000, cash only.', local: '사천 원입니다. 현금만 돼요.' }, text: 'You have {cash} in cash.', options: [
          { t: 'Pay ₩4,000 in cash', enable: 'cash>=4000', effects: [{ pay: { amount: 4000, from: 'cash' }, ic: { issue: 'T-money', balance: 0 }, sfx: 'coin' }], next: 'c' },
          { t: 'Pay by card', effects: [{ log: { who: 'staff', text: 'Sorry, cash only. There\'s a Global ATM over there.' } }] },
        ] },
        { id: 'c', text: 'Top it up: "Chungjeon hae juseyo" with cash.', options: [10_000, 20_000].map((a) => ({ t: `Chungjeon hae juseyo · ₩${a.toLocaleString('en-US')}`, sub: 'Please top up', enable: `cash>=${a}`, effects: [{ phrase: 'chungjeon' }, { cash: -a, ic: { add: a }, sfx: 'coin' as const }], next: 'd' })) },
        { id: 'd', staff: { text: 'Done! Have a good trip.', local: '네, 됐습니다!' }, options: [{ t: 'Gamsahamnida!', effects: [{ phrase: 'gamsa', emote: 'bow', flag: 'tmoney', say: 'T-money ready: {ic}.', tone: 'good' }], next: null }] },
      ],
    },
    exchange: { id: 'exchange', title: 'Currency exchange', tone: 'light', start: 'a', screens: [{ id: 'a', staff: { text: 'Hello! Exchange here.' }, text: 'Airport banks give fair rates; exchange shops in Myeong-dong are often a bit better.', options: [{ t: 'Thanks, I used the ATM', next: null }] }] },
    sim: { id: 'sim', title: 'SIM · eSIM · Wi-Fi', tone: 'light', start: 'a', screens: [{ id: 'a', staff: { text: 'Data SIM or pocket Wi-Fi? Passport, please.' }, options: [{ t: 'I\'m all set, thanks', next: null }] }] },
    kioskinfo: { id: 'kioskinfo', title: 'Counter', tone: 'light', start: 'a', screens: [{ id: 'a', staff: { text: 'Annyeonghaseyo! Can I help?' }, options: [{ t: 'Just looking', next: null }] }] },
    expressmachine: {
      id: 'expressmachine', title: 'AREX Express', sub: '직통열차 승차권', tone: 'kiosk', start: 'a',
      screens: [{ id: 'a', title: 'Express to Seoul Station', text: 'Non-stop, 43 minutes, reserved seat. **₩13,000**.', options: [
        { t: 'Buy a ticket (card)', enable: 'card>=13000', effects: [{ pay: { amount: 13_000, from: 'card' }, flag: 'arex-ticket', sfx: 'card', say: 'Express ticket bought. Orange gates on the right.', tone: 'good' }], next: null },
        { t: 'I\'ll take the all-stop with T-money', next: null },
      ] }],
    },
  },
  rides: {
    allstop: { label: 'AREX all-stop to Seoul Station', via: 'Airport line, Gimpo, Hongik Univ., Gongdeok (time-lapse)', car: 'arex-allstop', arrive: { location: 'arex-seoul', spawn: 'train' }, flag: 'rode', doors: 'right',
      stops: [
        { name: 'Incheon Int\'l Airport T1', local: '인천공항1터미널', min: 0 }, { name: 'Airport Cargo Terminal', local: '공항화물청사', min: 3 }, { name: 'Unseo', local: '운서', min: 3 },
        { name: 'Yeongjong', local: '영종', min: 4 }, { name: 'Cheongna Int\'l City', local: '청라국제도시', min: 6 }, { name: 'Geomam', local: '검암', min: 5 },
        { name: 'Gyeyang', local: '계양', min: 4 }, { name: 'Gimpo Int\'l Airport', local: '김포공항', min: 6, tunnel: true }, { name: 'Magongnaru', local: '마곡나루', min: 2, tunnel: true },
        { name: 'Digital Media City', local: '디지털미디어시티', min: 5, tunnel: true }, { name: 'Hongik Univ.', local: '홍대입구', min: 3, tunnel: true }, { name: 'Gongdeok', local: '공덕', min: 3, tunnel: true },
        { name: 'Seoul Station', local: '서울역', min: 4, tunnel: true },
      ] },
    express: { label: 'AREX Express to Seoul Station', via: 'Non-stop, 43 min (time-lapse)', car: 'arex-express', arrive: { location: 'arex-seoul', spawn: 'train' }, flag: 'rode', doors: 'right',
      stops: [{ name: 'Incheon Int\'l Airport T1', local: '인천공항1터미널', min: 0 }, { name: 'Seoul Station', local: '서울역', min: 43 }] },
  },
};
