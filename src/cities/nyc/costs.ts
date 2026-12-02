import type { CostGuide } from '../../core/costs';

// Prices in US cents (approximate). The UI formats them as dollars.
export const COSTS: CostGuide = {
  currency: 'USD', symbol: '$', perUsd: 100,
  routes: [
    { title: 'JFK Airport → Midtown Manhattan', options: [
      { name: 'AirTrain + E train', to: 'Midtown', price: 1140, mins: 70, tag: 'Best value', note: 'AirTrain $8.50 + subway $2.90' },
      { name: 'AirTrain + LIRR', to: 'Penn Station', price: 1600, mins: 50, tag: 'Fastest by rail', note: 'Off-peak LIRR fare' },
      { name: 'Taxi (flat fare)', to: 'Manhattan', price: 9000, mins: 60, note: 'Flat fare plus tolls, surcharges and tip' },
    ] },
  ],
  styles: {
    budget: { label: 'Budget', hotel: 12000, food: 4000, transit: 600, sights: 2000, desc: 'Hostels, delis and pizza slices, free sights' },
    mid: { label: 'Comfort', hotel: 28000, food: 9000, transit: 1200, sights: 6000, desc: 'Mid-range hotels, casual restaurants, a few paid attractions' },
    premium: { label: 'Premium', hotel: 60000, food: 20000, transit: 6000, sights: 15000, desc: 'Upscale hotels, fine dining, taxis and Broadway shows' },
  },
  airports: [
    { id: 'jfk', name: 'JFK', oneWay: { budget: 1140, mid: 1600, premium: 9000 } },
    { id: 'lga', name: 'LaGuardia', oneWay: { budget: 290, mid: 290, premium: 5000 } },
  ],
  extras: [{ id: 'broadway', label: 'One Broadway show', price: 15000, defaultOn: false }],
};
