import type { Destination, StationGuide } from '../../core/types';

export const DESTINATIONS: Destination[] = [
  { id: 'gyeongbokgung', name: 'Gyeongbokgung Palace', nameLocal: '경복궁', kind: 'sight', pos: [37.5796, 126.9770], radius: 200, height: 20, model: { archetype: 'castle-keep', scale: 1.8 },
    blurb: 'The main royal palace of the Joseon dynasty, with the changing of the guard at Gwanghwamun Gate.', facts: { 'Nearest station': 'Gyeongbokgung (Line 3)', Entry: '≈ ₩3,000; free in hanbok' }, tips: ['Wearing a hanbok gets you in free; rental shops are nearby.'] },
  { id: 'myeongdong', name: 'Myeongdong', nameLocal: '명동', kind: 'shopping', pos: [37.5636, 126.9826], radius: 100, height: 40, model: { archetype: 'neon-district', scale: 1.5 },
    blurb: 'Cosmetics shops by day, street-food stalls by night.', facts: { 'Nearest station': 'Myeong-dong (Line 4)', Budget: 'Street food from ≈ ₩3,000' }, tips: ['Food stalls open from about 16:00.'] },
  { id: 'n-seoul-tower', name: 'N Seoul Tower', nameLocal: 'N서울타워', kind: 'tower', pos: [37.5512, 126.9882], radius: 60, height: 236, model: { archetype: 'needle-tower', scale: 0.9 },
    blurb: 'The tower on Namsan mountain with views over the whole city.', facts: { 'Access': 'Namsan cable car or bus 01 from Myeong-dong', Entry: 'Observatory ≈ ₩21,000' }, tips: ['Go at sunset and stay for the night view.'] },
  { id: 'bukchon', name: 'Bukchon Hanok Village', nameLocal: '북촌한옥마을', kind: 'district', pos: [37.5826, 126.9837], radius: 100, height: 10, model: { archetype: 'food-alley', scale: 1.4 },
    blurb: 'Hillside lanes of traditional hanok houses between two palaces.', facts: { 'Nearest station': 'Anguk (Line 3)', Entry: 'Free (residential area: visiting hours apply)' }, tips: ['People live here: keep quiet and respect the visiting hours.'] },
  { id: 'gangnam', name: 'Gangnam Station area', nameLocal: '강남', kind: 'district', pos: [37.4979, 127.0276], radius: 120, height: 80, model: { archetype: 'neon-district', scale: 1.6 },
    blurb: 'Seoul\'s glossy south: offices, shopping streets and nightlife.', facts: { 'Nearest station': 'Gangnam (Line 2, Sinbundang Line)' }, tips: ['COEX Mall and its Starfield Library are a short ride east on Line 2.'] },
  { id: 'gmp', name: 'Gimpo Airport', nameLocal: '김포국제공항', kind: 'airport', pos: [37.5583, 126.7906], radius: 1500, height: 0, model: { archetype: 'none' },
    blurb: 'Seoul\'s city airport: domestic flights and short hops to Tokyo Haneda, Osaka and Shanghai.', facts: { 'To Seoul Station': 'AREX all-stop, about 20 min, pay with T-money', 'Subway': 'Lines 5 and 9 and the Gimpo Goldline also stop here' },
    tips: ['Flying from Haneda? Gimpo is about 20 minutes from central Seoul, far closer than Incheon.'] },
  { id: 'icn', name: 'Incheon Airport', nameLocal: '인천국제공항', kind: 'airport', pos: [37.4602, 126.4407], radius: 0, height: 0, offMap: true, model: { archetype: 'airport', scale: 4 },
    blurb: 'Seoul\'s main international airport, about 50 km west of the centre.', facts: { 'AREX Express': '≈ ₩11,000, 43 min to Seoul Station', 'AREX all-stop': '≈ ₩4,750, about 60 min' }, tips: ['Buy a T-money card at the airport convenience stores.'] },
];

export const STATION_GUIDES: Record<string, StationGuide> = {
  seoul: { blurb: 'Seoul Station: Lines 1 and 4, the AREX to Incheon Airport and KTX high-speed trains.', tips: ['AREX platforms are deep underground: follow the airport signs.'], missions: ['sel-tmoney', 'sel-exits'] },
  gangnam: { blurb: 'Line 2 and the Sinbundang Line in Seoul\'s business and nightlife district.', missions: ['sel-etiquette'] },
};
