import type { CostGuide } from '../../core/costs';

export const COSTS: CostGuide = {
  currency: 'JPY', symbol: '¥', perUsd: 150,
  routes: [
    {
      title: 'Kansai Airport (KIX) → central Osaka',
      options: [
        { name: 'Nankai rapi:t', to: 'Namba', price: 1500, mins: 40, tag: 'Fastest to Namba', note: 'Reserved seats, luggage space' },
        { name: 'Nankai Airport Express', to: 'Namba', price: 970, mins: 45, tag: 'Best value', note: 'Commuter train, no reservation' },
        { name: 'JR Kansai Airport Rapid', to: 'Tennōji / Osaka', price: 1210, mins: 65, note: 'Through to the Loop Line' },
        { name: 'Airport limousine bus', to: 'Umeda / Namba hotels', price: 1800, mins: 60, tag: 'Easiest with bags', note: 'Traffic dependent' },
      ],
    },
    {
      title: 'Osaka → Kyoto',
      options: [
        { name: 'JR Special Rapid', to: 'Kyoto', price: 580, mins: 29, tag: 'Fastest', note: 'From JR Osaka' },
        { name: 'Hankyu Kyoto Line', to: 'Kawaramachi (Gion)', price: 410, mins: 45, tag: 'Cheapest', note: 'From Osaka-Umeda, ends near Gion' },
        { name: 'Shinkansen', to: 'Kyoto', price: 1450, mins: 14, note: 'From Shin-Osaka; only worth it with a rail pass' },
      ],
    },
  ],
  styles: {
    budget: { label: 'Budget', hotel: 5500, food: 3000, transit: 900, sights: 900, desc: 'Hostels, street food in Dōtonbori, mostly free sights' },
    mid: { label: 'Comfort', hotel: 13000, food: 6000, transit: 1300, sights: 2500, desc: 'Business hotels, casual restaurants, a few paid attractions' },
    premium: { label: 'Premium', hotel: 35000, food: 13000, transit: 3500, sights: 9000, desc: 'Upscale hotels, fine dining, USJ express passes' },
  },
  airports: [
    { id: 'kix', name: 'Kansai (KIX)', oneWay: { budget: 970, mid: 1500, premium: 1800 } },
    { id: 'itm', name: 'Itami (ITM)', oneWay: { budget: 500, mid: 500, premium: 700 } },
  ],
  extras: [{ id: 'usj', label: 'Universal Studios Japan, one day', price: 9800, defaultOn: true }],
};
