import type { GameMission, ScriptOption } from '../types';
import { HND_UI } from '../locations/haneda';
import { TOKYO_LOCATIONS } from '../locations/tokyo';
import { atmScript, labelAmounts } from './common';
import { japanEntryObjectives, japanEntryScripts, japanForms, traveller } from './japanEntry';

const T = traveller('NH 106', 'Los Angeles');

export const JPY = { symbol: '¥', minor: 0, code: 'JPY' } as const;

/** Phrases used across the Tokyo missions. */
export const JA_PHRASES = {
  sumimasen: { local: 'すみません', ro: 'Sumimasen', en: 'Excuse me / sorry' },
  arigato: { local: 'ありがとうございます', ro: 'Arigatō gozaimasu', en: 'Thank you' },
  daijobu: { local: '大丈夫です', ro: 'Daijōbu desu', en: 'No thanks, I\'m fine' },
  onegai: { local: 'お願いします', ro: 'Onegaishimasu', en: 'Yes please' },
  fukuro: { local: '袋いりますか？', ro: 'Fukuro irimasu ka?', en: 'Do you need a bag?' },
  atatame: { local: '温めますか？', ro: 'Atatamemasu ka?', en: 'Shall I heat it up?' },
  doko: { local: '〜はどこですか？', ro: '... wa doko desu ka?', en: 'Where is ...?' },
  itadakimasu: { local: 'いただきます', ro: 'Itadakimasu', en: 'Said before eating' },
  gochiso: { local: 'ごちそうさまでした', ro: 'Gochisōsama deshita', en: 'Thanks for the meal' },
  kore: { local: 'これをください', ro: 'Kore o kudasai', en: 'This one, please' },
};

const atm = labelAmounts(atmScript({
  title: '7 Bank ATM', sub: 'セブン銀行', welcome: 'ようこそ · Welcome',
  cards: 'Overseas Visa, Mastercard, UnionPay, JCB and Amex cards work at 7 Bank ATMs.',
  amounts: [10_000, 20_000, 30_000, 50_000], fee: 220,
  feeText: 'This ATM charges **¥220**. Your bank may add its own foreign transaction fee.',
  advice: 'Many restaurants and small shops take cash only. ¥20,000 to ¥30,000 is a comfortable start.',
  languages: ['English', '日本語', '中文', '한국어'],
}), ['¥10,000', '¥20,000', '¥30,000', '¥50,000']);

/** Tokyo arrival day: from the arrivals hall at Haneda to lunch in Shinjuku. */
export const TOKYO_ARRIVAL: GameMission = {
  ui: HND_UI,
  id: 'tokyo-arrival',
  city: 'tokyo',
  title: 'Arrival day in Tokyo',
  blurb: 'Haneda to Shinjuku: cash, an IC card, the train, the right exit and lunch.',
  icon: '✈️',
  minutes: 20,
  intro: 'Your flight NH 106 from Los Angeles just landed at Haneda Terminal 3. Get your entry documents ready (Visit Japan Web QR or paper forms), clear immigration and customs, get some yen, then choose how to reach your hotel in Shinjuku: Keikyu, Monorail, Limousine Bus or taxi. Finish with lunch at a convenience store, like a local.',
  summary: 'You cleared immigration and customs, withdrew cash, bought an IC card, rode Keikyu and JR, found the East Exit and bought lunch in Japanese.',
  currency: JPY,
  wallet: { cash: 0, card: 120_000 },
  lang: 'ja-JP',
  start: { location: 'hnd-imm', spawn: 'gate' },
  locations: TOKYO_LOCATIONS,
  xp: 400,
  objectives: [
    ...japanEntryObjectives({ imm: 'hnd-imm', bag: 'hnd-bag', flight: 'NH 106', carousel: '3' }),
    { id: 'cash', location: 'hnd-lobby', target: 'atm', flag: 'cash', text: 'Get some yen from the 7 Bank ATM', hint: 'Japan still runs on cash in many places. 7 Bank ATMs take overseas cards.' },
    { id: 'mode', location: 'hnd-lobby', target: 'kiosk0', flag: 'mode', text: 'Choose how to get to Shinjuku at Transport information', hint: 'Train, monorail, bus or taxi: each has its own price, time and steps.' },
    // Keikyu train
    { id: 'down', when: 'mode-keikyu', location: 'hnd-lobby', target: 'escalator', flag: 'zone:escalator', text: 'Take the escalator down to the Keikyu Line (B1)', hint: 'Stand on the left.' },
    { id: 'ic', when: 'mode-keikyu', location: 'hnd-keikyu', target: 'ticket', flag: 'ic', text: 'Buy an IC card at a ticket machine', hint: 'An IC card (PASMO or Suica) works on almost every train and bus.' },
    { id: 'in', when: 'mode-keikyu', location: 'hnd-keikyu', target: 'gate2', flag: 'gate-in', text: 'Tap in at the Keikyu ticket gates' },
    { id: 'p1', when: 'mode-keikyu', location: 'hnd-keikyu', target: 'platform1', flag: 'zone:platform1', text: 'Find Platform 1 for Shinagawa', hint: '品川・横浜方面 = for Shinagawa, Yokohama.' },
    { id: 'queue', when: 'mode-keikyu', location: 'hnd-keikyu', target: 'queue', flag: 'zone:queue', text: 'Line up at the green queue markings' },
    { id: 'ride', when: 'mode-keikyu', location: 'hnd-keikyu', target: 'board', flag: 'rode', text: 'Board the train and ride to Shinjuku', hint: 'Keikyu to Shinagawa, then the JR Yamanote Line. Your IC card covers both.' },
    // Tokyo Monorail
    { id: 'm-go', when: 'mode-mono', location: 'hnd-lobby', target: 'monorail', flag: 'in-mono', text: 'Head to the Tokyo Monorail', hint: 'Follow the blue monorail signs.' },
    { id: 'm-ic', when: 'mode-mono', location: 'hnd-monorail', target: 'monoticket', flag: 'ic', text: 'Buy an IC card at the ticket machine' },
    { id: 'm-in', when: 'mode-mono', location: 'hnd-monorail', target: 'mg1', flag: 'gate-in', text: 'Tap in at the monorail gates' },
    { id: 'm-ride', when: 'mode-mono', location: 'hnd-monorail', target: 'mono', flag: 'rode', text: 'Ride the monorail to Hamamatsucho, then JR to Shinjuku', hint: 'Transfer at Hamamatsucho to the Yamanote Line (same IC card).' },
    // Limousine Bus
    { id: 'b-ticket', when: 'mode-bus', location: 'hnd-lobby', target: 'kiosk2', flag: 'limo-ticket', text: 'Buy a Limousine Bus ticket at the counter', hint: 'About ¥1,400 to Busta Shinjuku. Cash or card.' },
    { id: 'b-curb', when: 'mode-bus', location: 'hnd-lobby', target: 'curb', flag: 'in-curb', text: 'Go outside to bus stop 5' },
    { id: 'b-ride', when: 'mode-bus', location: 'hnd-curb', target: 'bus', flag: 'rode', text: 'Hand your bag to the staff and board the bus', hint: 'Keep the luggage claim tag; you\'ll need it to collect your bag.' },
    // Taxi
    { id: 't-curb', when: 'mode-taxi', location: 'hnd-lobby', target: 'curb', flag: 'in-curb', text: 'Go outside to the taxi rank' },
    { id: 't-ride', when: 'mode-taxi', location: 'hnd-curb', target: 'taxi', flag: 'rode', text: 'Take a taxi to your hotel area', hint: 'Fixed fare to Shinjuku. The rear door opens by itself.' },
    // Shinjuku (trains arrive inside the station; buses and taxis outside)
    { id: 'out', when: 'mode-train', location: 'shinjuku', target: 'gate-a', flag: 'gate-out', text: 'Tap out at the exit gates', hint: 'The fare is taken when you tap out. Short on balance? Use the yellow fare adjustment machine (精算機) beside the gates.' },
    { id: 'east', when: 'mode-train', location: 'shinjuku', target: 'exit-east', flag: 'zone:exit-east', text: 'Find the East Exit (東口)', hint: 'Shinjuku has over 200 exits. Follow the yellow signs: 東口 means East Exit.' },
    { id: 'shop', location: 'street', target: 'konbini', flag: 'in-konbini', text: 'Go into the convenience store', hint: 'Convenience stores (konbini) are everywhere: food, drinks, ATMs, even bills.' },
    { id: 'buy', location: 'konbini', target: 'counter', flag: 'bought', text: 'Buy lunch: pick food and a drink, then pay at the register', hint: 'Browse the shelves first, then go to the register.' },
  ],
  zones: {
    escalator: { side: { want: -1, good: 'Standing on the left of the escalator. Exactly like Tokyo locals.', bad: 'Tip: in Tokyo, stand on the left of escalators; the right side is for walking.' } },
    residents: { when: '!immigration', say: 'This lane is for Japanese nationals and residents. Visitors use the Foreign Passports lane on the left.', tone: 'bad' },
    platform2: { when: '!zone:platform1', say: 'This is Platform 2, towards the other terminals. Platform 1 (for Shinagawa) is on the other side of the wall.', tone: 'bad' },
    'exit-west': { when: '!zone:exit-east', say: 'This is the West Exit. Look for 東口 (East Exit).', tone: 'bad' },
    'exit-south': { when: '!zone:exit-east', say: 'This is the South Exit. Look for 東口 (East Exit).', tone: 'bad' },
    'exit-east': { say: '東口 · East Exit. Head up to the street.', tone: 'good' },
  },
  etiquette: [
    {
      id: 'taxidoor', when: 'mode-taxi',
      q: 'A taxi pulls up. How do you get in?',
      options: [
        { t: 'Wait: the driver opens the rear door automatically', ok: true, f: 'Right. Japanese taxi doors open and close automatically; don\'t pull or slam them.' },
        { t: 'Open the front passenger door and sit next to the driver', f: 'Passengers sit in the back, and the driver opens the rear door for you.' },
      ],
    },
    {
      id: 'bustag', when: 'limo-ticket',
      q: 'At the bus stop, staff take your suitcase and give you a small tag. What is it?',
      options: [
        { t: 'A luggage claim tag: show it to collect my bag at Shinjuku', ok: true, f: 'Exactly. Keep it safe until you get your bag back.' },
        { t: 'A receipt I can throw away', f: 'It\'s the claim tag for your bag. Keep it!' },
      ],
    },
    {
      id: 'escalator', when: 'zone:escalator',
      q: 'You step onto the escalator with your suitcase. Where do you stand?',
      options: [
        { t: 'On the left, so people can walk past on the right', ok: true, f: 'Right. In Tokyo people stand on the left and walk on the right (Osaka is the opposite).' },
        { t: 'In the middle, with my suitcase beside me', f: 'That blocks everyone. Stand on the left and keep your bag in front or behind you.' },
        { t: 'On the right', f: 'In Tokyo the right side is for walking. Stand on the left.' },
      ],
    },
    {
      id: 'doors', when: 'zone:queue',
      q: 'The train arrives and the doors open. What do you do?',
      options: [
        { t: 'Wait beside the door and let everyone get off first', ok: true, f: 'Exactly. Boarding starts once the people getting off are out.' },
        { t: 'Step in right away to get a seat', f: 'Pushing in before people get off is considered very rude. Let them off first.' },
      ],
    },
    {
      id: 'phone', when: 'ride-start',
      q: 'Your phone rings on the train. What do you do?',
      options: [
        { t: 'Decline the call and send a message instead', ok: true, f: 'Right. Phone calls on trains are frowned on; keep your phone on silent ("manner mode").' },
        { t: 'Answer quietly and keep it short', f: 'Even quiet calls are considered rude on Japanese trains. Text instead.' },
        { t: 'Answer on speaker so you can hold your bag', f: 'Please don\'t. Calls on trains are avoided, and speakers even more so.' },
      ],
    },
    {
      id: 'trash', when: 'bought',
      q: 'You finish your onigiri outside. There are no bins on the street. What do you do?',
      options: [
        { t: 'Keep the wrapper until I find a bin (konbini usually have them)', ok: true, f: 'Yes. Public bins are rare in Japan; people carry their rubbish home or use bins at convenience stores.' },
        { t: 'Leave it on a bench', f: 'Littering is a big no. Carry it with you until you find a bin.' },
      ],
    },
  ],
  rides: {
    main: { car: 'jp-commuter', from: 'haneda-airport-terminal-3', to: 'shinjuku', label: 'Keikyu to Shinjuku', via: 'Keikyu to Shinagawa, then the Yamanote Line (time-lapse)', arrive: { location: 'shinjuku', spawn: 'platform' }, flag: 'rode', operator: 'keikyu', doors: 'left' },
    mono: { car: 'jp-commuter', from: 'haneda-airport-terminal-3', to: 'shinjuku', label: 'Tokyo Monorail, then JR', via: 'Monorail to Hamamatsucho, then the Yamanote Line (time-lapse)', arrive: { location: 'shinjuku', spawn: 'platform' }, flag: 'rode', operator: 'tokyo-monorail' },
    limo: { car: 'coach', label: 'Airport Limousine Bus to Shinjuku', via: 'Shuto Expressway to Busta Shinjuku (time-lapse)', arrive: { location: 'street', spawn: 'station' }, flag: 'rode',
      stops: [{ name: 'Haneda Airport T3', local: '羽田空港第3ターミナル', min: 0 }, { name: 'Shinjuku (Busta Shinjuku)', local: 'バスタ新宿', min: 45 }] },
  },
  phrases: JA_PHRASES,
  catalogs: {
    food: [
      { id: 'onigiri-salmon', name: 'Salmon onigiri', local: '鮭おにぎり', price: 180, heat: true },
      { id: 'onigiri-tuna', name: 'Tuna mayo onigiri', local: 'ツナマヨおにぎり', price: 160, heat: true },
      { id: 'bento', name: 'Karaage bento', local: '唐揚げ弁当', price: 598, heat: true },
      { id: 'sando', name: 'Egg sandwich', local: 'たまごサンド', price: 298 },
    ],
    drinks: [
      { id: 'water', name: 'Water', local: '水', price: 110 },
      { id: 'tea', name: 'Green tea', local: '緑茶', price: 160 },
      { id: 'coffee', name: 'Canned coffee', local: '缶コーヒー', price: 140 },
    ],
    snacks: [
      { id: 'chips', name: 'Potato chips', local: 'ポテトチップス', price: 170 },
      { id: 'pocky', name: 'Chocolate sticks', local: 'チョコスティック', price: 180 },
    ],
  },
  forms: japanForms(T),
  traveller: T,
  scripts: {
    ...japanEntryScripts({ flight: 'NH 106', carousel: '3', otherFlight: 'JL 44 · London', otherCarousel: '4' }),
    atm,
    transport: {
      id: 'transport', title: 'Transport information', sub: '交通案内', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Hello! Where are you going?', local: 'こんにちは！どちらまで？' }, options: [{ t: 'Shinjuku, please. What are my options?', show: '!mode', next: 'b' }, { t: 'Thanks, I\'ve decided', show: 'mode', next: null }] },
        { id: 'b', staff: { text: 'Four ways to Shinjuku. Trains are cheapest; the bus is easiest with luggage; taxis are the most comfortable.' }, text: 'Choose one:', options: [
          { t: 'Keikyu Line train', sub: '≈ ¥540 with an IC card · ~45 min · change at Shinagawa · escalator down to B1', effects: [{ flag: 'mode-keikyu' }, { flag: 'mode-train' }, { flag: 'mode', say: 'Keikyu it is: escalator down to B1.', tone: 'good' }], next: null },
          { t: 'Tokyo Monorail + JR', sub: '≈ ¥700 · ~45 min · change at Hamamatsucho · monorail entrance on this floor', effects: [{ flag: 'mode-mono' }, { flag: 'mode-train' }, { flag: 'mode', say: 'Monorail: follow the blue signs on this floor.', tone: 'good' }], next: null },
          { t: 'Airport Limousine Bus', sub: '≈ ¥1,400 · 35-75 min (traffic) · straight to Busta Shinjuku · staff load your bags', effects: [{ flag: 'mode-bus' }, { flag: 'mode', say: 'Bus: buy a ticket at the Limousine Bus counter, then stop 5 outside.', tone: 'good' }], next: null },
          { t: 'Taxi', sub: '≈ ¥8,300 fixed fare to Shinjuku (late-night surcharge) · ~40 min · door to door', effects: [{ flag: 'mode-taxi' }, { flag: 'mode', say: 'Taxi: the rank is outside, through the west doors.', tone: 'good' }], next: null },
        ] },
      ],
    },
    limo: {
      id: 'limo', title: 'Limousine Bus tickets', sub: 'リムジンバス乗車券', tone: 'light', start: 'a',
      screens: [
        { id: 'a', staff: { text: 'Shinjuku? The next bus leaves stop 5 in about 15 minutes. ¥1,400.', local: '新宿行きは5番乗り場です。' }, options: [
          { t: 'Pay ¥1,400 in cash', enable: 'cash>=1400&mode-bus', effects: [{ pay: { amount: 1400, from: 'cash' }, sfx: 'coin' }], next: 'b' },
          { t: 'Pay by card', enable: 'card>=1400&mode-bus', effects: [{ pay: { amount: 1400, from: 'card' }, sfx: 'card' }], next: 'b' },
          { t: 'Just asking, thanks', next: null },
        ] },
        { id: 'b', staff: { text: 'Here\'s your ticket. Staff at the stop will load your suitcase.' }, options: [{ t: 'Arigatō gozaimasu', effects: [{ phrase: 'arigato', emote: 'bow', flag: 'limo-ticket', say: 'Ticket in hand. Out through the west doors to stop 5.', tone: 'good' }], next: null }] },
      ],
    },
    taxi: {
      id: 'taxi', title: 'Taxi', sub: 'タクシー', tone: 'light', start: 'a',
      screens: [
        { id: 'a', text: 'A taxi pulls up at the rank. The rear door swings open by itself.', options: [
          { t: '(Wait for the door, get in the back)', show: 'mode-taxi', effects: [{ manners: 1 }], next: 'b' },
          { t: 'I\'m taking another option', next: null },
        ] },
        { id: 'b', staff: { text: 'Dochira made? (Where to?)', local: 'どちらまで？' }, options: [
          { t: '(Show the hotel address on your phone) Kono hoteru made onegaishimasu', sub: 'To this hotel, please', effects: [{ phrase: 'onegai', manners: 1, log: { who: 'note', text: 'Showing the address in Japanese is the easiest way; many drivers use the navigation.' } }], next: 'c' },
          { t: 'Shinjuku!', effects: [{ log: { who: 'note', text: 'Shinjuku is huge; the driver asks for the exact address. Show it on your phone.' } }], next: 'c' },
        ] },
        { id: 'c', staff: { text: 'Fixed fare to Shinjuku ward: ¥8,300. Card is fine.' }, text: 'About 40 minutes later, you arrive near Shinjuku Station East Exit.', options: [
          { t: 'Pay by card', enable: 'card>=8300', effects: [{ pay: { amount: 8300, from: 'card' }, sfx: 'card' }], next: 'd' },
          { t: 'Pay in cash', enable: 'cash>=8300', effects: [{ pay: { amount: 8300, from: 'cash' }, sfx: 'coin' }], next: 'd' },
        ] },
        { id: 'd', staff: { text: 'Arigatō gozaimashita.', local: 'ありがとうございました。' }, text: 'No tip needed in Japan; the door opens for you again.', options: [
          { t: 'Arigatō gozaimasu', effects: [{ phrase: 'arigato', emote: 'bow', flag: 'rode', goto: { location: 'street', spawn: 'station' } }], next: null },
        ] },
      ],
    },
    pasmo: {
      id: 'pasmo', title: 'Ticket machine', sub: '京急線 · Keikyu Line', tone: 'kiosk', start: 'lang',
      screens: [
        { id: 'lang', title: 'きっぷ · Tickets', text: 'Touch "English" at the top right of the screen.', options: [{ t: 'English', next: 'menu' }, { t: '日本語', next: 'menu' }] },
        { id: 'menu', title: 'What would you like?', options: [
          { t: 'Buy a ticket', sub: 'きっぷ', next: 'paper' },
          { t: 'New IC card (PASMO)', sub: 'PASMO 新規購入', next: 'new' },
          { t: 'Charge an IC card', sub: 'チャージ', enable: 'icOwned', next: 'charge' },
          { t: 'Check the fare to Shinjuku', next: 'fare' },
        ] },
        { id: 'fare', title: 'Haneda T3 → Shinjuku', text: 'Keikyu to Shinagawa, then the JR Yamanote Line. About **¥540** with an IC card. An IC card covers both companies with one tap.', options: [{ t: 'Back', next: 'menu' }] },
        { id: 'paper', title: 'Paper ticket', text: 'Paper tickets only cover one company: you\'d need another ticket at Shinagawa. An IC card is simpler.', options: [{ t: 'Get an IC card instead', next: 'new' }, { t: 'Back', next: 'menu' }] },
        { id: 'new', title: 'New PASMO', text: 'Includes a ¥500 deposit, refunded when you return the card. **Cash only.** You have {cash}.', options: [
          ...[1000, 2000, 3000, 5000].map((a): ScriptOption => ({
            t: `¥${a.toLocaleString('en-US')}`, sub: `¥${(a - 500).toLocaleString('en-US')} to ride`, enable: `cash>=${a}`,
            effects: [{ cash: -a, ic: { issue: 'PASMO', balance: a - 500 }, flag: 'ic', sfx: 'coin', say: `PASMO issued with ¥${(a - 500).toLocaleString('en-US')} to ride (plus a ¥500 refundable deposit).`, tone: 'good' }],
            next: null,
          })),
          { t: 'I have no cash yet', sub: 'The ATM is in the arrivals hall', show: '!cash>=1000', effects: [{ say: 'Ticket machines take cash only. Get yen from the ATM in the arrivals hall first.', tone: 'bad' }], next: null },
        ] },
        { id: 'charge', title: 'Charge', text: 'Cash: {cash} · IC: {ic}', options: [1000, 2000, 3000].map((a) => ({ t: `¥${a.toLocaleString('en-US')}`, enable: `cash>=${a}`, effects: [{ cash: -a, ic: { add: a }, sfx: 'coin' as const, say: 'Charged. Balance {ic}.', tone: 'good' as const }], next: null })) },
      ],
    },
    adjust: {
      id: 'adjust', title: 'Fare adjustment machine', sub: '精算機 · のりこし精算', tone: 'kiosk', start: 'card',
      screens: [
        { id: 'card', title: 'Insert your IC card', text: 'Short on fare? Charge your card here, then tap out. Balance: {ic}. Fare to here: about ¥540.', options: [
          { t: 'Charge ¥1,000', enable: 'cash>=1000', effects: [{ cash: -1000, ic: { add: 1000 }, sfx: 'coin', say: 'Charged. Balance {ic}. Now tap out at the gates.', tone: 'good' }], next: null },
          { t: 'Charge ¥2,000', enable: 'cash>=2000', effects: [{ cash: -2000, ic: { add: 2000 }, sfx: 'coin', say: 'Charged. Balance {ic}. Now tap out at the gates.', tone: 'good' }], next: null },
          { t: 'Cancel', next: null },
        ] },
      ],
    },
    sim: {
      id: 'sim', title: 'SIM and Wi-Fi', sub: 'SIMカード · ポケットWi-Fi', tone: 'light', start: 'a',
      screens: [{ id: 'a', staff: { text: 'Hello! Data SIM, eSIM or pocket Wi-Fi? We need to see your passport.' }, text: 'Many travellers buy an eSIM online before flying. You can also rent pocket Wi-Fi here.', options: [{ t: 'Thanks, I already have an eSIM', next: null }, { t: 'Just looking, thanks', next: null }] }],
    },
    kioskinfo: {
      id: 'kioskinfo', title: 'Counter', tone: 'light', start: 'a',
      screens: [{ id: 'a', staff: { text: 'Hello! How can I help?' }, options: [{ t: 'Just looking, thanks', next: null }] }],
    },
    exchange: {
      id: 'exchange', title: 'Currency exchange', sub: '両替', tone: 'light', start: 'a',
      screens: [{ id: 'a', staff: { text: 'Welcome! We exchange cash. Rates are posted on the board.', local: 'いらっしゃいませ。' }, text: 'Exchange counters work, but ATMs usually give a better rate.', options: [{ t: 'I\'ll use the ATM, thank you', next: null }] }],
    },
    info: {
      id: 'info', title: 'Information', sub: '案内所', tone: 'light', start: 'ask',
      screens: [
        { id: 'ask', text: 'Start politely, then ask. Which do you say?', options: [
          { t: 'Sumimasen, eki wa doko desu ka?', sub: 'Excuse me, where is the station?', effects: [{ phrase: 'sumimasen' }, { phrase: 'doko' }, { manners: 1, emote: 'bow' }], next: 'answer' },
          { t: 'Hey! Trains?', effects: [{ phrase: 'sumimasen' }], next: 'answer' },
        ] },
        { id: 'answer', staff: { text: 'Take the escalator down to B1: Keikyu Line and Monorail. Ticket machines are by the gates.', local: '電車は地下1階です。エスカレーターでどうぞ。' }, text: 'Useful pattern: **Sumimasen, [place] wa doko desu ka?** "Excuse me, where is [place]?"', options: [{ t: 'Arigatō gozaimasu!', sub: 'Thank you', effects: [{ phrase: 'arigato', emote: 'bow' }], next: null }] },
      ],
    },
    register: {
      id: 'register', title: 'Register', sub: 'レジ', tone: 'light', start: 'greet',
      screens: [
        { id: 'greet', staff: { text: 'Irasshaimase! (Welcome!)', local: 'いらっしゃいませ！' }, text: 'The clerk greets you as you put your items down.', options: [
          { t: '(Smile and nod)', effects: [{ manners: 1, emote: 'nod', log: { who: 'note', text: 'Nice. "Irasshaimase" is a greeting to customers; you don\'t say it back.' } }], next: 'heat' },
          { t: 'Irasshaimase!', effects: [{ log: { who: 'note', text: 'The clerk smiles. Only staff say "irasshaimase"; a nod is enough.' } }], next: 'heat' },
        ] },
        { id: 'heat', staff: { text: 'Atatamemasu ka? (Shall I heat it up?)', local: '温めますか？' }, options: [
          { t: 'Hai, onegaishimasu', sub: 'Yes please', show: 'heat', effects: [{ phrase: 'onegai' }, { phrase: 'atatame' }], next: 'bag' },
          { t: 'Daijōbu desu', sub: 'No thanks', show: 'heat', effects: [{ phrase: 'daijobu' }, { phrase: 'atatame' }], next: 'bag' },
          { t: '(Nothing to heat: continue)', show: '!heat', next: 'bag' },
        ] },
        { id: 'bag', staff: { text: 'Fukuro irimasu ka? (Do you need a bag? Bags cost a few yen.)', local: '袋いりますか？' }, options: [
          { t: 'Daijōbu desu', sub: 'No thanks', effects: [{ phrase: 'daijobu' }, { phrase: 'fukuro' }], next: 'pay' },
          { t: 'Hai, onegaishimasu', sub: 'Yes please (+¥5)', effects: [{ phrase: 'onegai' }, { phrase: 'fukuro' }, { extra: 5 }], next: 'pay' },
        ] },
        { id: 'pay', text: 'That\'s **{total}**. How will you pay?', options: [
          { t: 'Pay with my IC card', sub: 'IC: {ic}', enable: 'ic>=basket', next: 'tapic' },
          { t: 'Pay cash on the tray', sub: 'Cash: {cash}', enable: 'cash>=basket', next: 'tray' },
          { t: 'Hand the cash to the clerk', enable: 'cash>=basket', effects: [{ pay: { amount: 'basket', from: 'cash' }, sfx: 'coin', log: { who: 'note', text: 'The clerk gestures to the tray. Put money on the tray next time.' } }], next: 'thanks' },
        ] },
        { id: 'tapic', options: [], action: { kind: 'drag', prompt: 'Touch your IC card to the reader', item: '💳', itemLabel: 'IC card', target: '📟', targetLabel: 'Reader', effects: [{ pay: { amount: 'basket', from: 'ic' }, sfx: 'ok', log: { who: 'note', text: 'Piko! Paid with your IC card.' } }], next: 'thanks' } },
        { id: 'tray', options: [], action: { kind: 'drag', prompt: 'Place the money on the small tray (not in the clerk\'s hand)', item: '💴', itemLabel: 'Cash', target: '🍽️', targetLabel: 'Cash tray', effects: [{ pay: { amount: 'basket', from: 'cash' }, manners: 1, sfx: 'coin', log: { who: 'note', text: 'Right: in Japan you place money on the small tray.' } }], next: 'thanks' } },
        { id: 'thanks', staff: { text: 'Arigatō gozaimashita! (Thank you very much!)', local: 'ありがとうございました！' }, options: [
          { t: 'Arigatō gozaimasu', sub: 'Thank you', effects: [{ phrase: 'arigato', manners: 1, emote: 'bow', bag: 'clear', flag: 'bought', say: 'Lunch sorted. Enjoy your onigiri!', tone: 'good' }], next: null },
          { t: '(Leave without a word)', effects: [{ bag: 'clear', flag: 'bought', say: 'Lunch sorted. A quick "arigatō gozaimasu" goes a long way.', tone: 'info' }], next: null },
        ] },
      ],
    },
  },
};
