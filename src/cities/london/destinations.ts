import type { Destination, StationGuide } from '../../core/types';

export const DESTINATIONS: Destination[] = [
  { id: 'big-ben', name: 'Big Ben & Parliament', nameLocal: 'Westminster', kind: 'sight', pos: [51.5007, -0.1246], radius: 90, height: 96, model: { archetype: 'heritage-station', scale: 1.8, rotation: 1.57 },
    blurb: 'The Elizabeth Tower and the Houses of Parliament on the Thames.', facts: { 'Nearest station': 'Westminster (Jubilee, District, Circle)', Entry: 'Free to view; tours bookable' }, tips: ['Cross Westminster Bridge for the classic view.'] },
  { id: 'london-eye', name: 'London Eye', nameLocal: 'London Eye', kind: 'sight', pos: [51.5033, -0.1196], radius: 60, height: 135, model: { archetype: 'theme-park', scale: 0.6 },
    blurb: 'A 135 m observation wheel on the South Bank.', facts: { 'Nearest station': 'Waterloo, Westminster', Entry: '≈ £30+' }, tips: ['Book a timed slot online to skip most of the queue.'] },
  { id: 'tower-bridge', name: 'Tower Bridge', nameLocal: 'Tower Bridge', kind: 'sight', pos: [51.5055, -0.0754], radius: 60, height: 65, model: { archetype: 'suspension-bridge', scale: 1.6, rotation: 1.57 },
    blurb: 'The Victorian bascule bridge next to the Tower of London.', facts: { 'Nearest station': 'Tower Hill (District, Circle)', Entry: 'Bridge free; exhibition ≈ £13' }, tips: ['Bridge lift times are published online.'] },
  { id: 'british-museum', name: 'British Museum', nameLocal: 'British Museum', kind: 'museum', pos: [51.5194, -0.1270], radius: 80, height: 30, model: { archetype: 'heritage-station', scale: 1.4 },
    blurb: 'Two million years of history, from the Rosetta Stone to the Parthenon sculptures.', facts: { 'Nearest stations': 'Tottenham Court Road, Holborn, Russell Square', Entry: 'Free' }, tips: ['Weekday mornings are quietest.'] },
  { id: 'buckingham', name: 'Buckingham Palace', nameLocal: 'Buckingham Palace', kind: 'sight', pos: [51.5014, -0.1419], radius: 120, height: 25, model: { archetype: 'castle-keep', scale: 1.6 },
    blurb: 'The monarch\'s London residence; the Changing of the Guard happens on set days.', facts: { 'Nearest stations': 'Green Park, St James\'s Park, Victoria', Entry: 'State Rooms in summer ≈ £35' }, tips: ['Check the guard-change schedule; it doesn\'t happen every day.'] },
  { id: 'lcy', name: 'London City Airport', nameLocal: 'LCY', kind: 'airport', pos: [51.5048, 0.0495], radius: 900, height: 0, model: { archetype: 'none' },
    blurb: 'A small airport in the Docklands, a short DLR ride from the City; mostly European flights.', facts: { 'To the City': 'DLR to Bank, about 22 min, pay with contactless', 'Check-in': 'Gates close about 15 to 20 min before departure' },
    tips: ['Tap the same card in and out on the DLR to get the right fare and daily cap.'] },
  { id: 'heathrow', name: 'Heathrow Airport', nameLocal: 'Heathrow', kind: 'airport', pos: [51.47, -0.4543], radius: 0, height: 0, offMap: true, model: { archetype: 'airport', scale: 4 },
    blurb: 'London\'s main international airport, west of the city.', facts: { 'Elizabeth line': '≈ £13, about 35 min to central London', Piccadilly: '≈ £5.60, about 50 min', 'Heathrow Express': '≈ £25, 15 min to Paddington' },
    tips: ['Tap in and out with a contactless card; daily fares are capped.'] },
];

export const STATION_GUIDES: Record<string, StationGuide> = {
  'oxford-circus': { blurb: 'Central, Victoria and Bakerloo lines under London\'s busiest shopping street.', tips: ['Very crowded on Saturday afternoons; Bond Street (Elizabeth line) is a calmer alternative.'], missions: ['ldn-contactless'] },
  bank: { blurb: 'A huge interchange (Central, Northern, Waterloo & City, DLR) under the City of London.', tips: ['Long walks between lines; allow 5 to 10 minutes.'], missions: ['ldn-etiquette'] },
  paddington: { blurb: 'Elizabeth line, Heathrow Express and four Tube lines.', missions: ['ldn-heathrow'] },
};
