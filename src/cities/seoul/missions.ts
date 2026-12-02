import type { Mission } from '../../types';

export const MISSIONS: Mission[] = [
  {
    id: 'sel-tmoney', title: 'Using a T-money card', short: 'Buy, top up and tap for subway and bus.', icon: '💳', minutes: 5, xp: 100, color: '#00A84D', place: 'seoul',
    steps: [
      { type: 'info', title: 'One card for subway and bus', art: '💳', body: '<p><b>T-money</b> is Seoul\'s rechargeable transit card, sold in convenience stores (GS25, CU, 7-Eleven). Top it up with <b>cash</b> at stations or in the same stores.</p><ul class="checklist"><li>Tap in and tap out on the subway</li><li>On buses, tap when boarding AND when getting off</li><li>Free transfers between subway and bus within 30 minutes</li></ul>' },
      { type: 'choice', q: 'You get off a bus without tapping out, then take the subway 10 minutes later. What happens?', options: [
        { t: 'You lose the free transfer and pay a new base fare', ok: true, f: 'The transfer discount only works if you tap out when leaving the bus.' },
        { t: 'Nothing changes', f: 'Without tapping out, the system can\'t link your trips, so the transfer isn\'t free.' },
      ] },
      { type: 'choice', q: 'Can you top up T-money with a credit card at the station machine?', options: [
        { t: 'Usually not: top-up is cash', ok: true, f: 'Station top-up machines generally take cash only. Keep some won handy.' },
        { t: 'Yes, any card works', f: 'Most top-ups are cash. Some apps and cards differ, but plan for cash.' },
      ] },
    ],
  },
  {
    id: 'sel-exits', title: 'Transfers and exit numbers', short: 'Navigate big stations by line colour and exit number.', icon: '🧭', minutes: 5, xp: 110, color: '#EF7C1C', place: 'seoul',
    steps: [
      { type: 'info', title: 'Numbers lead the way', art: '🔢', body: '<p>Seoul stations have <b>numbered exits</b> (출구). Maps, shops and friends will tell you "Exit 3" rather than a street. Line colours and numbers guide transfers.</p>' },
      { type: 'choice', q: 'A café\'s directions say "Myeongdong Station, Exit 6". What do you do on arrival?', options: [
        { t: 'Follow the yellow signs for Exit 6 before going up', ok: true, f: 'Exits can be hundreds of metres apart. Pick the right one underground.' },
        { t: 'Take the first exit and ask around', f: 'You might come up on the wrong side of a big road. Follow the exit number.' },
      ] },
      { type: 'sequence', q: 'Transfer from Line 2 to Line 4 at Dongdaemun History & Culture Park', items: ['Get off and look for the blue Line 4 signs', 'Follow the "Transfer" (환승) arrows', 'Check the direction board for your next station', 'Board on the correct side'], explain: 'Transfers inside the gates are free and need no extra tap.' },
    ],
  },
  {
    id: 'sel-etiquette', title: 'Seoul subway etiquette', short: 'Priority seats, pink seats and quiet cars.', icon: '🙂', minutes: 4, xp: 80, color: '#996CAC', place: 'gangnam',
    steps: [
      { type: 'choice', q: 'There\'s a free pink seat in the middle of the car. Should you take it?', options: [
        { t: 'Leave it free: it\'s reserved for pregnant women', ok: true, f: 'Pink seats are kept free for pregnant passengers, even when the car is crowded.' },
        { t: 'Yes, any free seat is fine', f: 'Pink seats are for pregnant passengers. Leave them free.' },
      ] },
      { type: 'choice', q: 'The seats at the ends of the car are free. Take one?', options: [
        { t: 'Only if you are elderly, disabled or pregnant', ok: true, f: 'End seats are priority seats, and people take this seriously.' },
        { t: 'Yes, they\'re the comfiest', f: 'They\'re priority seats for elderly, disabled and pregnant passengers.' },
      ] },
    ],
  },
];
