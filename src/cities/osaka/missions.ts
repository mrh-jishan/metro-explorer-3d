import type { Mission } from '../../types';

export const OSAKA_MISSIONS: Mission[] = [
  {
    id: 'osa-escalator', title: 'Osaka manners: ICOCA and escalators', short: 'Kansai\'s IC card and the "stand on the right" rule.', icon: '🐙', minutes: 4, xp: 90, color: '#E5171F', place: 'osaka',
    steps: [
      { type: 'info', title: 'ICOCA', art: '💳', body: '<p>Kansai\'s IC card is <b>ICOCA</b>, but Suica and PASMO from Tokyo work here too. Tap in and out exactly as in Tokyo.</p>' },
      { type: 'choice', q: 'On an escalator in Osaka, which side do people stand on?', options: [
        { t: 'The right, the opposite of Tokyo', ok: true, f: 'Osaka stands on the right and walks on the left. Tokyo is the reverse. (Officially, everyone is asked to stand still on both sides.)' },
        { t: 'The left, like Tokyo', f: 'Osaka is the famous exception: stand on the right here.' },
      ] },
      { type: 'choice', q: 'You want takoyaki in Dōtonbori. Pay how?', options: [
        { t: 'Cash or IC card at most stalls', ok: true, f: 'Many street stalls take cash, and more and more accept IC cards.' },
        { t: 'Credit card only', f: 'Small stalls often prefer cash. Carry some yen.' },
      ] },
    ],
  },
];
