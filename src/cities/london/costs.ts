import type { CostGuide } from '../../core/costs';

// Prices in pence (approximate). The UI formats them as pounds.
export const COSTS: CostGuide = {
  currency: 'GBP', symbol: '£', perUsd: 79,
  routes: [{ title: 'Heathrow → central London', options: [
    { name: 'Elizabeth line', to: 'Paddington / Tottenham Court Road', price: 1300, mins: 35, tag: 'Best balance', note: 'Contactless pay as you go' },
    { name: 'Piccadilly line', to: 'Piccadilly Circus', price: 560, mins: 50, tag: 'Cheapest', note: 'Contactless, off-peak' },
    { name: 'Heathrow Express', to: 'Paddington', price: 2500, mins: 15, tag: 'Fastest', note: 'Advance fares are cheaper' },
  ] }],
  styles: {
    budget: { label: 'Budget', hotel: 6000, food: 3000, transit: 850, sights: 1000, desc: 'Hostels, pubs and markets, free museums' },
    mid: { label: 'Comfort', hotel: 16000, food: 6000, transit: 850, sights: 3500, desc: 'Mid-range hotels, restaurants, a few paid attractions' },
    premium: { label: 'Premium', hotel: 40000, food: 15000, transit: 4000, sights: 9000, desc: 'Luxury hotels, fine dining, taxis and West End shows' },
  },
  airports: [{ id: 'lhr', name: 'Heathrow', oneWay: { budget: 560, mid: 1300, premium: 2500 } }],
  extras: [{ id: 'show', label: 'One West End show', price: 8000, defaultOn: false }],
};
