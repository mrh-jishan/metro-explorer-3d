import type { GameMission } from '../types';
import type { Item } from '../state';

/** Tokyo arrival day: from the arrivals hall at Haneda to lunch in Shinjuku. */
export const TOKYO_ARRIVAL: GameMission = {
  id: 'tokyo-arrival',
  city: 'tokyo',
  title: 'Arrival day in Tokyo',
  intro: 'You just landed at Haneda. Get some yen, buy an IC card, take the train to Shinjuku, find the right exit and grab lunch at a convenience store, like a local.',
  start: { location: 'haneda', spawn: 'arrivals' },
  xp: 400,
  objectives: [
    { id: 'cash', location: 'haneda', target: 'atm', flag: 'cash', text: 'Get some yen from the ATM', hint: 'Japan still runs on cash in many places. 7 Bank ATMs (yellow sign) take overseas cards.' },
    { id: 'ic', location: 'haneda', target: 'ticket', flag: 'ic', text: 'Buy an IC card at a ticket machine', hint: 'Follow the "Trains" sign through the moving walkway. An IC card (PASMO or Suica) works on almost every train and bus.' },
    { id: 'in', location: 'haneda', target: 'gate2', flag: 'gate-in', text: 'Tap in at the Keikyu ticket gates', hint: 'Touch your IC card on the reader on the right side of the gate.' },
    { id: 'p1', location: 'haneda', target: 'platform1', flag: 'zone:platform1', text: 'Find Platform 1 for Shinagawa', hint: 'Platform 1 is for Shinagawa and Yokohama (品川・横浜方面).' },
    { id: 'queue', location: 'haneda', target: 'queue', flag: 'zone:queue', text: 'Line up at the green queue markings', hint: 'People wait in lines beside each door, leaving the middle clear for passengers getting off.' },
    { id: 'ride', location: 'haneda', target: 'board', flag: 'rode', text: 'Board the train and ride to Shinjuku', hint: 'Keikyu to Shinagawa, then the JR Yamanote Line to Shinjuku. Your IC card covers both.' },
    { id: 'out', location: 'shinjuku', target: 'gate-a', flag: 'gate-out', text: 'Tap out at the exit gates', hint: 'The fare is taken when you tap out.' },
    { id: 'east', location: 'shinjuku', target: 'exit-east', flag: 'zone:exit-east', text: 'Find the East Exit (東口)', hint: 'Shinjuku has over 200 exits. Follow the yellow signs: 東口 means East Exit.' },
    { id: 'shop', location: 'street', target: 'konbini', flag: 'in-konbini', text: 'Go into the convenience store', hint: 'Convenience stores (konbini) are everywhere: food, drinks, ATMs, even bills.' },
    { id: 'buy', location: 'konbini', target: 'counter', flag: 'bought', text: 'Buy lunch: pick food and a drink, then pay at the register', hint: 'Browse the shelves first, then go to the register.' },
  ],
  etiquette: [
    {
      id: 'walkway', when: 'zone:walkway',
      q: 'You step onto the moving walkway with your suitcase. Where do you stand?',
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
  ride: { from: 'haneda-airport-terminal-3', to: 'shinjuku', arrive: { location: 'shinjuku', spawn: 'platform' }, flag: 'rode', operator: 'keikyu' },
};

/** Fare charged when tapping out at Shinjuku (Keikyu + JR, IC fare, approximate). */
export const FARE_HANEDA_SHINJUKU = 540;

/** What the convenience store sells, by shelf. Prices are typical (tax included). */
export const KONBINI_SHELVES: Record<string, Item[]> = {
  'shelf-food': [
    { id: 'onigiri-salmon', name: 'Salmon onigiri', nameLocal: '鮭おにぎり', price: 180 },
    { id: 'onigiri-tuna', name: 'Tuna mayo onigiri', nameLocal: 'ツナマヨおにぎり', price: 160 },
    { id: 'bento', name: 'Karaage bento', nameLocal: '唐揚げ弁当', price: 598, heat: true },
    { id: 'sando', name: 'Egg sandwich', nameLocal: 'たまごサンド', price: 298 },
  ],
  'shelf-drinks': [
    { id: 'water', name: 'Water', nameLocal: '水', price: 110 },
    { id: 'tea', name: 'Green tea', nameLocal: '緑茶', price: 160 },
    { id: 'coffee', name: 'Canned coffee', nameLocal: '缶コーヒー', price: 140 },
  ],
  'shelf-snacks': [
    { id: 'chips', name: 'Potato chips', nameLocal: 'ポテトチップス', price: 170 },
    { id: 'pocky', name: 'Chocolate sticks', nameLocal: 'チョコスティック', price: 180 },
  ],
};

/** Phrases taught along the way (romaji, Japanese, meaning). */
export const PHRASES: Record<string, { jp: string; ro: string; en: string }> = {
  sumimasen: { jp: 'すみません', ro: 'Sumimasen', en: 'Excuse me / sorry' },
  arigato: { jp: 'ありがとうございます', ro: 'Arigatō gozaimasu', en: 'Thank you' },
  daijobu: { jp: '大丈夫です', ro: 'Daijōbu desu', en: 'No thanks, I\'m fine' },
  onegai: { jp: 'お願いします', ro: 'Onegaishimasu', en: 'Yes please' },
  fukuro: { jp: '袋いりますか？', ro: 'Fukuro irimasu ka?', en: 'Do you need a bag?' },
  atatame: { jp: '温めますか？', ro: 'Atatamemasu ka?', en: 'Shall I heat it up?' },
  higashiguchi: { jp: '東口', ro: 'Higashi-guchi', en: 'East Exit' },
  doko: { jp: '〜はどこですか？', ro: '... wa doko desu ka?', en: 'Where is ...?' },
};
