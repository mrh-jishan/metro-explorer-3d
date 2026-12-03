import type { Destination, StationGuide } from '../../core/types';

export const DESTINATIONS: Destination[] = [
  {
    id: 'osaka-castle', name: 'Osaka Castle', nameLocal: '大阪城', kind: 'sight', pos: [34.68732, 135.52598], radius: 200, height: 55,
    model: { archetype: 'castle-keep', scale: 2.4 },
    blurb: 'The landmark castle keep (rebuilt in 1931) stands on huge stone walls in a park ringed by moats. Inside is a museum about Toyotomi Hideyoshi.',
    facts: { 'Nearest station': 'Osakajōkōen (JR Loop Line), Tanimachi 4-chōme (Tanimachi/Chūō)', Entry: 'Main tower ≈ ¥600', 'Best time': 'Late March to early April for cherry blossoms' },
    tips: ['The walk from the station to the keep takes about 20 minutes.', 'Nishinomaru Garden is the best cherry-blossom spot inside the castle grounds.'],
  },
  {
    id: 'dotonbori', name: 'Dōtonbori', nameLocal: '道頓堀', kind: 'food', pos: [34.66872, 135.50132], radius: 90, height: 30,
    model: { archetype: 'neon-district', scale: 1.4 },
    blurb: 'Osaka\'s neon canal street: giant moving crab and octopus signs, the Glico running man, and endless takoyaki and okonomiyaki.',
    facts: { 'Nearest station': 'Namba (Midōsuji, Yotsubashi, Sennichimae)', Budget: 'Street food from ≈ ¥500', 'Best time': 'After dark' },
    tips: ['Kuidaore means "eat until you drop": try takoyaki, kushikatsu and okonomiyaki.', 'Do not double-dip kushikatsu in the shared sauce.'],
    missions: ['restaurant'],
  },
  {
    id: 'umeda-sky', name: 'Umeda Sky Building', nameLocal: '梅田スカイビル', kind: 'sight', pos: [34.70529, 135.49045], radius: 70, height: 173,
    model: { archetype: 'twin-tower', scale: 1.1 },
    blurb: 'Two towers joined at the top by the open-air Floating Garden Observatory, 173 m up.',
    facts: { 'Nearest station': 'Osaka / Umeda, 10 min walk', Entry: '≈ ¥2,000', 'Best time': 'Sunset' },
    tips: ['Take the escalator that crosses the gap between the towers.'],
  },
  {
    id: 'tsutenkaku', name: 'Tsūtenkaku', nameLocal: '通天閣', kind: 'tower', pos: [34.65253, 135.50628], radius: 60, height: 108,
    model: { archetype: 'lattice-tower', scale: 0.7, params: { color: '#9aa7ad', bands: '#f6f6f2' } },
    blurb: 'The retro tower of Shinsekai, a nostalgic neighbourhood famous for kushikatsu.',
    facts: { 'Nearest station': 'Ebisuchō (Sakaisuji), Dōbutsuen-mae (Midōsuji)', Entry: '≈ ¥1,000' },
    tips: ['Rub the feet of Billiken, the god of things as they ought to be, for luck.'],
    missions: ['restaurant'],
  },
  {
    id: 'kuromon', name: 'Kuromon Market', nameLocal: '黒門市場', kind: 'food', pos: [34.66573, 135.50676], radius: 60, height: 10,
    model: { archetype: 'food-alley', scale: 1.1 },
    blurb: '"Osaka\'s kitchen": a covered market of seafood, wagyu skewers and fruit stalls.',
    facts: { 'Nearest station': 'Nippombashi (Sakaisuji, Sennichimae)', Budget: '≈ ¥2,000 to ¥5,000' },
    tips: ['Go in the morning; many stalls close by late afternoon.'],
    missions: ['restaurant'],
  },
  {
    id: 'shitennoji', name: 'Shitennō-ji', nameLocal: '四天王寺', kind: 'temple', pos: [34.65413, 135.51647], radius: 120, height: 40,
    model: { archetype: 'temple-complex', scale: 1.4 },
    blurb: 'One of Japan\'s oldest temples, founded in 593 by Prince Shōtoku.',
    facts: { 'Nearest station': 'Shitennōji-mae Yūhigaoka (Tanimachi)', Entry: 'Grounds free, inner precinct ≈ ¥300' },
    tips: ['On the 21st of each month a large flea market fills the grounds.'],
    missions: ['shrine'],
  },
  {
    id: 'usj', name: 'Universal Studios Japan', nameLocal: 'ユニバーサル・スタジオ・ジャパン', kind: 'sight', pos: [34.66570, 135.43237], radius: 380, height: 40,
    model: { archetype: 'theme-park', scale: 6, params: { accent: '#3a6fd6' } },
    blurb: 'A movie-themed park on Osaka Bay, reached by the JR Yumesaki Line.',
    facts: { 'Nearest station': 'Universal City (JR Yumesaki Line)', Tickets: 'Date-specific, buy online in advance' },
    tips: ['From Osaka Station, some Loop Line trains run straight through to Universal City.'],
  },
  {
    id: 'kaiyukan', name: 'Kaiyūkan Aquarium', nameLocal: '海遊館', kind: 'sight', pos: [34.65450, 135.42892], radius: 90, height: 30,
    model: { archetype: 'dome-stadium', scale: 1.1 },
    blurb: 'One of the world\'s largest aquariums, built around a giant central tank with whale sharks.',
    facts: { 'Nearest station': 'Ōsakakō (Chūō Line), 5 min walk', Entry: '≈ ¥2,700' },
    tips: ['Combine with the Tempozan Ferris Wheel next door.'],
  },
  {
    id: 'itm', name: 'Itami Airport', nameLocal: '大阪国際空港 (伊丹)', kind: 'airport', pos: [34.7855, 135.4382], radius: 1500, height: 0,
    model: { archetype: 'none' },
    blurb: 'Osaka\'s domestic airport, just north of the city. International flights use Kansai Airport.',
    facts: { 'To Umeda': 'Airport Limousine Bus to Osaka Station ≈ ¥700, about 25 to 30 min', 'Monorail': 'Osaka Monorail to Hotarugaike (Hankyu) or Senri-Chūō' },
    tips: ['Flying in from Tokyo? Itami is far closer to central Osaka than Kansai Airport.'],
  },
  {
    id: 'kix', name: 'Kansai Airport', nameLocal: '関西国際空港', kind: 'airport', pos: [34.4342, 135.2328], radius: 0, height: 0, offMap: true,
    model: { archetype: 'airport', scale: 4 },
    blurb: 'Osaka\'s main international airport, on an island in Osaka Bay, about 50 km from the centre.',
    facts: { 'To Namba': 'Nankai rapi:t ≈ 40 min, ≈ ¥1,500', 'To Tennōji / Osaka': 'JR Kansai Airport Rapid ≈ 50 to 70 min, ≈ ¥1,100 to ¥1,200', 'To Kyoto': 'JR Haruka ≈ 80 min' },
    tips: ['ICOCA (the Kansai IC card) works across Osaka; Suica and PASMO work too.'],
    missions: ['suica'],
  },
];

export const STATION_GUIDES: Record<string, StationGuide> = {
  osaka: {
    blurb: 'The Umeda complex: JR Osaka, Hankyu and Hanshin Osaka-Umeda and three subway stations, linked by a huge underground mall.',
    tips: ['Umeda\'s underground is a maze: follow the line colours and "JR" or "Hankyu" signs, and allow 10 minutes to change.'],
    missions: ['shinjuku-exit'],
  },
  namba: { blurb: 'Gateway to Dōtonbori and Shinsaibashi; Nankai trains leave here for Kansai Airport.', missions: ['restaurant'] },
  tennoji: { blurb: 'Southern hub with Abeno Harukas, Japan\'s tallest building, and Shitennō-ji nearby.' },
  'shin-osaka': { blurb: 'Shinkansen station for Tokyo, Kyoto, Hiroshima and Hakata. Midōsuji Line to the centre.', missions: ['shinkansen'] },
};
