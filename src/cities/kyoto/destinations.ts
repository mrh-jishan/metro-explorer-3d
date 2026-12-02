import type { Destination, StationGuide } from '../../core/types';

export const DESTINATIONS: Destination[] = [
  { id: 'fushimi-inari', name: 'Fushimi Inari Taisha', nameLocal: '伏見稲荷大社', kind: 'shrine', pos: [34.96714, 135.77267], radius: 140, height: 25, model: { archetype: 'shrine', scale: 1.6 },
    blurb: 'Thousands of vermilion torii gates climb Mount Inari behind this shrine to Inari, the kami of rice and prosperity.', facts: { 'Nearest station': 'Inari (JR Nara Line), right outside', Entry: 'Free, open 24 hours', 'Time needed': '1 to 3 hours' },
    tips: ['Come early morning or after 17:00 to walk the gates without crowds.', 'The full loop to the summit takes 2 to 3 hours.'], missions: ['shrine'] },
  { id: 'kiyomizu', name: 'Kiyomizu-dera', nameLocal: '清水寺', kind: 'temple', pos: [34.99485, 135.78504], radius: 140, height: 30, model: { archetype: 'temple-complex', scale: 1.6 },
    blurb: 'Famous for its wooden stage jutting out over the hillside, 13 m above the trees.', facts: { 'Nearest station': 'Kiyomizu-Gojō (Keihan), then 20 min uphill', Entry: '≈ ¥500' },
    tips: ['Walk down through Sannenzaka and Ninenzaka, two preserved old streets.'], missions: ['shrine'] },
  { id: 'kinkakuji', name: 'Kinkaku-ji (Golden Pavilion)', nameLocal: '金閣寺', kind: 'temple', pos: [35.03937, 135.72924], radius: 100, height: 15, model: { archetype: 'castle-keep', scale: 0.9 },
    blurb: 'A Zen temple whose top two floors are covered in gold leaf, reflected in a mirror pond.', facts: { 'Nearest access': 'Bus from Kyoto Station (no nearby railway)', Entry: '≈ ¥500' },
    tips: ['Buses are crowded: consider a taxi from Kitaōji Station (Karasuma Line).'] },
  { id: 'gion', name: 'Gion', nameLocal: '祇園', kind: 'district', pos: [35.00367, 135.77508], radius: 110, height: 15, model: { archetype: 'food-alley', scale: 1.8, rotation: 0.3 },
    blurb: 'The geisha district: wooden machiya houses, tea houses and lantern-lit Hanami-kōji.', facts: { 'Nearest station': 'Gion-Shijō (Keihan), Kyoto-Kawaramachi (Hankyu)', Entry: 'Free' },
    tips: ['Do not photograph geiko or maiko without permission; private alleys are off limits.'], missions: ['restaurant'] },
  { id: 'arashiyama', name: 'Arashiyama Bamboo Grove', nameLocal: '嵐山竹林の小径', kind: 'park', pos: [35.01703, 135.67150], radius: 80, height: 10, model: { archetype: 'shrine', scale: 0.8 },
    blurb: 'A path through towering bamboo near Tenryū-ji and the Togetsukyō Bridge.', facts: { 'Nearest stations': 'Arashiyama (Randen), Saga-Arashiyama (JR Sagano Line)', Entry: 'Free' },
    tips: ['Go before 8:00 for a quiet walk.'] },
  { id: 'nishiki', name: 'Nishiki Market', nameLocal: '錦市場', kind: 'food', pos: [35.00502, 135.76490], radius: 60, height: 10, model: { archetype: 'food-alley', scale: 1.1 },
    blurb: '"Kyoto\'s kitchen": a narrow covered street of pickles, tofu, sweets and seafood stalls.', facts: { 'Nearest station': 'Shijō (Karasuma Line), Karasuma (Hankyu)', Budget: '≈ ¥1,500 to ¥3,000' },
    tips: ['Eat at the stall where you buy; walking while eating is discouraged here.'], missions: ['restaurant'] },
  { id: 'nijo', name: 'Nijō Castle', nameLocal: '二条城', kind: 'sight', pos: [35.01422, 135.74822], radius: 160, height: 20, model: { archetype: 'castle-keep', scale: 1.6 },
    blurb: 'The Tokugawa shoguns\' Kyoto residence, famous for its "nightingale floors" that chirp underfoot.', facts: { 'Nearest station': 'Nijōjō-mae (Tōzai Line)', Entry: '≈ ¥1,300' },
    tips: ['Walk slowly in Ninomaru Palace to hear the floors sing.'] },
];

export const STATION_GUIDES: Record<string, StationGuide> = {
  kyoto: { blurb: 'Kyoto Station: Shinkansen, JR lines, the Karasuma subway and Kintetsu, plus the main bus terminal.', missions: ['shinkansen', 'luggage'] },
};
