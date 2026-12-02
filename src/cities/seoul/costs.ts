import type { CostGuide } from '../../core/costs';

export const COSTS: CostGuide = {
  currency: 'KRW', symbol: '₩', perUsd: 1380,
  routes: [{ title: 'Incheon Airport → central Seoul', options: [
    { name: 'AREX Express', to: 'Seoul Station', price: 11000, mins: 43, tag: 'Fastest', note: 'Nonstop, reserved seats' },
    { name: 'AREX all-stop', to: 'Seoul Station', price: 4750, mins: 60, tag: 'Cheapest', note: 'Commuter train, T-money' },
    { name: 'Airport limousine bus', to: 'Hotels', price: 17000, mins: 75, note: 'Door to door to many hotels' },
  ] }],
  styles: {
    budget: { label: 'Budget', hotel: 45000, food: 30000, transit: 6000, sights: 10000, desc: 'Guesthouses, street food and markets' },
    mid: { label: 'Comfort', hotel: 120000, food: 60000, transit: 8000, sights: 25000, desc: 'Mid-range hotels, Korean BBQ, a few paid sights' },
    premium: { label: 'Premium', hotel: 350000, food: 150000, transit: 40000, sights: 60000, desc: 'Luxury hotels, fine dining, taxis' },
  },
  airports: [{ id: 'icn', name: 'Incheon', oneWay: { budget: 4750, mid: 11000, premium: 17000 } }],
  extras: [],
};
