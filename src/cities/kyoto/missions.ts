import type { Mission } from '../../types';

export const KYOTO_MISSIONS: Mission[] = [
  {
    id: 'kyo-bus', title: 'Riding a Kyoto city bus', short: 'Board at the back, pay at the front.', icon: '🚌', minutes: 4, xp: 90, color: '#3CB371', place: 'kyoto',
    steps: [
      { type: 'sequence', q: 'Ride a Kyoto city bus', items: ['Board through the rear (middle) door', 'Find a seat or hold on; watch the next-stop display', 'Press the stop button before your stop', 'Walk to the front and pay the flat fare by IC card or cash', 'Get off through the front door'], explain: 'City buses have a flat fare inside the central area (≈ ¥230). Have small change ready if paying cash.' },
      { type: 'choice', q: 'The bus to Kiyomizu-dera is packed with tourists. Smarter option?', options: [
        { t: 'Take the train or a taxi part of the way and walk', ok: true, f: 'Kyoto buses get very crowded. The Keihan Line to Kiyomizu-Gojō plus a walk is often faster.' },
        { t: 'Squeeze on with big luggage', f: 'Large suitcases are a problem on crowded buses. Store or forward them first.' },
      ] },
    ],
  },
];
