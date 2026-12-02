import type { Mission } from '../../types';

export const MISSIONS: Mission[] = [
  {
    id: 'ldn-contactless', title: 'Contactless and fare caps', short: 'Tap in, tap out, and let the daily cap work for you.', icon: '💳', minutes: 5, xp: 100, color: '#003688', place: 'oxford-circus',
    steps: [
      { type: 'info', title: 'Tap in AND out', art: '🟡', body: '<p>On the Tube you pay with a <b>contactless card or phone</b> (or an Oyster card) on the yellow readers. Unlike New York, fares depend on zones and time, so you must <b>tap out</b> too.</p><ul class="checklist"><li>Tap in at the start, tap out at the end</li><li>Use the same card or device both times</li><li>Daily and weekly caps limit what you pay</li></ul>' },
      { type: 'choice', q: 'You forget to tap out at your destination. What happens?', options: [
        { t: 'You may be charged a maximum fare', ok: true, f: 'Without a tap out, the system can\'t work out your journey and charges the maximum. You can claim a refund online, but tapping out avoids it.' },
        { t: 'Nothing: the ride is free', f: 'An incomplete journey is charged the maximum fare. Always tap out.' },
      ] },
      { type: 'choice', q: 'You took 6 Tube rides today in zones 1–2. Will you pay for all 6?', options: [
        { t: 'No, the daily cap stops charges at a set amount', ok: true, f: 'Once you hit the daily cap for your zones, further rides that day are free.' },
        { t: 'Yes, every ride is charged', f: 'Pay as you go is capped daily and weekly, as long as you use the same card.' },
      ] },
    ],
  },
  {
    id: 'ldn-etiquette', title: 'Tube etiquette', short: 'Stand on the right, mind the gap.', icon: '🚇', minutes: 4, xp: 80, color: '#E32017', place: 'bank',
    steps: [
      { type: 'choice', q: 'On a Tube escalator, which side do you stand on?', options: [
        { t: 'The right; the left is for walking', ok: true, f: 'Standing on the left blocks people walking up. Stand right, walk left.' },
        { t: 'Either side', f: 'Londoners stand on the right and walk on the left. Blocking the left causes queues.' },
      ] },
      { type: 'choice', q: 'You hear "Mind the gap". What does it mean?', options: [
        { t: 'Watch the space between train and curved platform', ok: true, f: 'Some platforms curve, leaving a wide gap. Step over it carefully.' },
        { t: 'A train is delayed', f: 'It\'s a warning about the space between the train and the platform edge.' },
      ] },
      { type: 'info', title: 'Good to know', art: '🧭', body: '<ul class="checklist"><li>Let passengers off first</li><li>Move down inside the carriage</li><li>Priority seats and "Baby on board" badges: offer your seat</li><li>Night Tube runs on some lines on Friday and Saturday nights</li></ul>' },
    ],
  },
  {
    id: 'ldn-heathrow', title: 'Heathrow into London', short: 'Elizabeth line, Piccadilly line or Heathrow Express?', icon: '✈️', minutes: 4, xp: 90, color: '#6950A1', place: 'paddington',
    steps: [
      { type: 'choice', q: 'Your hotel is near Tottenham Court Road. Fastest good-value option?', options: [
        { t: 'Elizabeth line straight to Tottenham Court Road', ok: true, f: 'About 40 minutes with no change, around £13 with contactless.' },
        { t: 'Heathrow Express', f: 'It only goes to Paddington, so you\'d have to change for the last part. Fast, but costs about twice as much.' },
        { t: 'Taxi', f: 'Usually £70 or more, and often slower in traffic.' },
      ] },
      { type: 'choice', q: 'On a tight budget with plenty of time?', options: [
        { t: 'The Piccadilly line', ok: true, f: 'The cheapest rail option (about £5.60), roughly 50 minutes to central London.' },
        { t: 'The Elizabeth line', f: 'Faster, but more expensive than the Piccadilly line.' },
      ] },
    ],
  },
];
