import type { Mission } from '../../types';

export const MISSIONS: Mission[] = [
  {
    id: 'nyc-omny', title: 'Paying with OMNY', short: 'Tap to ride, the fare cap, and turnstile basics.', icon: '💳', minutes: 5, xp: 100, color: '#0039A6', place: 'times-square-42nd-street',
    steps: [
      { type: 'info', title: 'Tap and go', art: '📱', body: '<p>New York\'s subway uses <b>OMNY</b>: tap a contactless bank card, phone or watch on the reader at the turnstile. One fare covers the whole subway, however far you ride, including free transfers between lines inside the station.</p><ul class="checklist"><li>Flat fare ≈ $2.90 per ride</li><li>Tap the same card or phone every time</li><li>After 12 paid rides in 7 days, the rest of the week is free</li></ul>' },
      { type: 'choice', q: 'You and a friend have one phone with OMNY. Can you both tap through with it?', options: [
        { t: 'No, each rider needs their own card or device', ok: true, f: 'Each card or device pays one fare at a time and tracks its own weekly cap. Use separate cards so you both get the cap.' },
        { t: 'Yes, tap twice in a row', f: 'Tapping twice charges two fares, but the weekly cap only counts one person. Use separate cards.' },
      ] },
      { type: 'choice', q: 'The reader says "GO". What next?', options: [
        { t: 'Push through the turnstile straight away', ok: true, f: 'The turnstile unlocks for a few seconds. Walk through promptly.' },
        { t: 'Tap again to be sure', f: 'Tapping again may charge a second fare (or say "already paid"). One tap is enough.' },
      ] },
      { type: 'info', title: 'You\'re set', art: '🗽', body: '<ul class="checklist"><li>Tap once per entry; no tap on exit</li><li>Free transfers between subway lines inside stations</li><li>Weekly fare cap after 12 rides</li></ul>' },
    ],
  },
  {
    id: 'nyc-express', title: 'Express or local?', short: 'Read the bullets and pick the right train.', icon: '🚇', minutes: 6, xp: 120, color: '#EE352E', place: 'times-square-42nd-street',
    steps: [
      { type: 'info', title: 'Circles and diamonds', art: '🔴', body: '<p>Many Manhattan avenues have four tracks: <b>local</b> trains stop everywhere, <b>express</b> trains skip stations. Station signs show which lines stop there; express stops have both.</p><ul class="checklist"><li>2 and 3 are express on 7th Avenue; the 1 is local</li><li>A is express on 8th Avenue; C and E are local</li><li>Uptown = north, Downtown = south</li></ul>' },
      { type: 'choice', q: 'You\'re at Times Square going to 79th Street on the West Side. Which train?', options: [
        { t: 'The 1 (local)', ok: true, f: '79 St is a local stop, so only the 1 stops there. The 2 and 3 skip it.' },
        { t: 'The 2 (express)', f: 'The 2 skips 79 St. You would have to change back to the 1 at 72 St.' },
      ] },
      { type: 'choice', q: 'The platform sign says "Uptown & The Bronx". You want to go to Brooklyn. What do you do?', options: [
        { t: 'Find the "Downtown & Brooklyn" entrance, often across the street', ok: true, f: 'Many stations have separate entrances for each direction with no free crossover. Check the sign above the stairs before you tap.' },
        { t: 'Board any train and switch later', f: 'You would head the wrong way. Check the direction sign before tapping in.' },
      ] },
      { type: 'sequence', q: 'Catch the right train', items: ['Check the line (bullet) and direction on the entrance sign', 'Tap in with OMNY', 'Read the platform sign for local or express', 'Check the train\'s bullet and destination as it arrives', 'Board and listen for service changes'], explain: 'Weekend and late-night service changes are common: watch for posted notices.' },
    ],
  },
  {
    id: 'nyc-etiquette', title: 'Subway etiquette', short: 'Doors, seats and backpacks on a busy train.', icon: '🙂', minutes: 4, xp: 80, color: '#00933C', place: 'grand-central-42nd-street',
    steps: [
      { type: 'choice', q: 'The train is packed and you have a backpack. Best move?', options: [
        { t: 'Take it off and hold it low', ok: true, f: 'It frees space and stops you knocking into people.' },
        { t: 'Keep it on your back', f: 'Backpacks take up a lot of room on a crowded car. Take it off.' },
      ] },
      { type: 'choice', q: 'The doors are closing. Hold them for your friend?', options: [
        { t: 'No, wait for the next train', ok: true, f: 'Holding doors delays the whole line. Trains are frequent.' },
        { t: 'Yes, stick an arm in', f: 'Holding doors is dangerous and delays service.' },
      ] },
      { type: 'info', title: 'Good to know', art: '🧭', body: '<ul class="checklist"><li>Let people off before boarding</li><li>Move into the car; don\'t block the doors</li><li>Offer priority seats to those who need them</li><li>Empty car at rush hour? There\'s usually a reason: pick another</li></ul>' },
    ],
  },
];
