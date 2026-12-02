import type { CostGuide } from '../../core/costs';

export const COSTS: CostGuide = {
  currency: 'JPY', symbol: '¥', perUsd: 150,
  routes: [
    { title: 'Kansai Airport (KIX) → Kyoto', options: [
      { name: 'JR Limited Express Haruka', to: 'Kyoto Station', price: 3640, mins: 80, tag: 'Fastest', note: 'Reserved seat' },
      { name: 'Airport limousine bus', to: 'Kyoto Station', price: 2800, mins: 95, tag: 'Easiest with bags', note: 'Traffic dependent' },
    ] },
    { title: 'Kyoto Station → sights', options: [
      { name: 'JR Nara Line', to: 'Fushimi Inari', price: 150, mins: 5, tag: 'Cheapest', note: 'Inari Station, at the shrine gate' },
      { name: 'City bus', to: 'Kiyomizu-dera / Gion', price: 230, mins: 20, note: 'Flat fare, often crowded' },
      { name: 'JR Sagano Line', to: 'Arashiyama', price: 240, mins: 15, note: 'Saga-Arashiyama Station' },
    ] },
  ],
  styles: {
    budget: { label: 'Budget', hotel: 6000, food: 3000, transit: 700, sights: 1500, desc: 'Guesthouses, market food, temples with small entry fees' },
    mid: { label: 'Comfort', hotel: 16000, food: 6500, transit: 1100, sights: 3000, desc: 'Business hotels or simple ryokan, casual restaurants' },
    premium: { label: 'Premium', hotel: 50000, food: 18000, transit: 4000, sights: 8000, desc: 'Luxury ryokan with kaiseki dinner, taxis, private tours' },
  },
  airports: [{ id: 'kix', name: 'Kansai (KIX)', oneWay: { budget: 2800, mid: 3640, premium: 3640 } }],
  extras: [{ id: 'kimono', label: 'Kimono rental for a day', price: 4500, defaultOn: false }],
};
