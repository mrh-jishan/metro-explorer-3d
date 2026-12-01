import type { CostGuide } from '../../core/costs';

// Approximate example prices in yen. Verify before travelling.
export const COSTS: CostGuide = {
  currency: 'JPY',
  symbol: '¥',
  perUsd: 150,
  routes: [
    {
      title: 'Narita Airport → central Tokyo',
      options: [
        { name: 'Keisei Skyliner', to: 'Nippori / Ueno', price: 2580, mins: 45, tag: 'Fastest to Ueno', note: 'Reserved seats, luggage space' },
        { name: "Narita Express (N'EX)", to: 'Tokyo / Shinjuku', price: 3100, mins: 55, tag: 'No transfers west', note: 'Direct to Tokyo Station, Shinjuku and beyond' },
        { name: 'Keisei Access Express', to: 'Asakusa / Nihombashi', price: 1400, mins: 70, tag: 'Budget train', note: 'Regular commuter train, no reserved seats' },
        { name: 'Airport bus', to: 'Tokyo Station / hotels', price: 1500, mins: 80, tag: 'Easiest with bags', note: 'Bags stowed underneath, traffic dependent' },
        { name: 'Taxi (fixed fare)', to: 'Central Tokyo', price: 22000, mins: 70, note: 'Door to door, for groups with lots of luggage' },
      ],
    },
    {
      title: 'Haneda Airport → central Tokyo',
      options: [
        { name: 'Keikyū Line', to: 'Shinagawa', price: 330, mins: 18, tag: 'Best value', note: 'Through-trains continue to Asakusa' },
        { name: 'Tokyo Monorail', to: 'Hamamatsuchō', price: 520, mins: 18, tag: 'Bay views', note: 'Change to the Yamanote Line' },
        { name: 'Airport bus', to: 'Shinjuku / Tokyo / hotels', price: 1300, mins: 50, note: 'Good for late arrivals with big bags' },
        { name: 'Taxi (fixed fare)', to: 'Central Tokyo', price: 8500, mins: 30, note: 'Late-night surcharge after 22:00' },
      ],
    },
    {
      title: 'Tokyo → Osaka',
      options: [
        { name: 'Shinkansen Nozomi', to: 'Shin-Osaka', price: 14700, mins: 150, tag: 'Fastest by rail', note: 'Reserved seat. JR Pass needs a supplement' },
        { name: 'Shinkansen Hikari', to: 'Shin-Osaka', price: 14400, mins: 175, tag: 'JR Pass OK', note: 'Covered by the Japan Rail Pass' },
        { name: 'Night highway bus', to: 'Osaka / Umeda', price: 6000, mins: 480, tag: 'Cheapest', note: 'Saves a hotel night, but you sleep sitting up' },
        { name: 'Low-cost flight', to: 'Kansai (KIX)', price: 9000, mins: 210, note: 'Door to door incl. airport transfers. Baggage fees extra' },
      ],
    },
  ],
  styles: {
    budget: { label: 'Budget', hotel: 6000, food: 3500, transit: 1000, sights: 1000, desc: 'Hostels and capsule hotels, convenience stores and ramen, mostly free sights' },
    mid: { label: 'Comfort', hotel: 15000, food: 6500, transit: 1500, sights: 2500, desc: 'Business hotels, casual restaurants, a few paid attractions' },
    premium: { label: 'Premium', hotel: 40000, food: 14000, transit: 4000, sights: 6000, desc: 'Upscale hotels, fine dining, taxis and guided tours' },
  },
  airports: [
    { id: 'narita', name: 'Narita', oneWay: { budget: 1400, mid: 2580, premium: 3100 } },
    { id: 'haneda', name: 'Haneda', oneWay: { budget: 520, mid: 520, premium: 1300 } },
  ],
  extras: [{ id: 'osaka', label: 'Tokyo ⇄ Osaka Shinkansen round trip', price: 29400, defaultOn: true }],
};
