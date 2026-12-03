import type { Destination, StationGuide } from '../../core/types';

export const DESTINATIONS: Destination[] = [
  { id: 'times-square', name: 'Times Square', nameLocal: 'Times Sq', kind: 'district', pos: [40.758, -73.9855], radius: 110, height: 60, model: { archetype: 'neon-district', scale: 1.6 },
    blurb: 'Billboards, Broadway theatres and crowds at the "Crossroads of the World".', facts: { 'Nearest station': 'Times Sq–42 St (1 2 3 7 N Q R W S)', Entry: 'Free', 'Best time': 'After dark' },
    tips: ['Discount Broadway tickets: the TKTS booth under the red steps.', 'Costumed characters expect a tip for photos.'] },
  { id: 'central-park', name: 'Central Park', nameLocal: 'Central Park', kind: 'park', pos: [40.7812, -73.9665], radius: 60, height: 10, model: { archetype: 'shrine', scale: 0.01 },
    blurb: '843 acres of meadows, lakes and paths in the middle of Manhattan.', facts: { 'Nearest stations': '59 St–Columbus Circle (A B C D 1), 5 Av–59 St (N R W)', Entry: 'Free' },
    tips: ['Bethesda Terrace and the Bow Bridge are the classic photo spots.'] },
  { id: 'empire-state', name: 'Empire State Building', nameLocal: 'Empire State', kind: 'tower', pos: [40.7484, -73.9857], radius: 50, height: 443, model: { archetype: 'skyscraper', scale: 1, params: { height: 38, width: 5, color: '#cfd4d6', crown: true } },
    blurb: 'The 1931 Art Deco icon with observation decks on the 86th and 102nd floors.', facts: { 'Nearest station': '34 St–Herald Sq (B D F M N Q R W)', Entry: '≈ $45+' },
    tips: ['Sunset slots sell out: book a timed ticket online.'] },
  { id: 'statue-liberty', name: 'Statue of Liberty ferry (Battery Park)', nameLocal: 'Battery Park', kind: 'sight', pos: [40.7033, -74.017], radius: 60, height: 10, model: { archetype: 'shrine', scale: 0.01 },
    blurb: 'Ferries to Liberty Island and Ellis Island leave from Battery Park.', facts: { 'Nearest stations': 'South Ferry (1), Bowling Green (4 5)', Tickets: 'Statue City Cruises only (≈ $25+)' },
    tips: ['The free Staten Island Ferry passes close to the statue.'] },
  { id: 'brooklyn-bridge', name: 'Brooklyn Bridge', nameLocal: 'Brooklyn Bridge', kind: 'sight', pos: [40.7061, -73.9969], radius: 60, height: 84, model: { archetype: 'suspension-bridge', scale: 2.6, rotation: -0.6 },
    blurb: 'The 1883 suspension bridge with a pedestrian promenade above the traffic.', facts: { 'Nearest stations': 'Brooklyn Bridge–City Hall (4 5 6), High St (A C)', Entry: 'Free' },
    tips: ['Walk from Brooklyn towards Manhattan for the skyline view.'] },
  { id: 'grand-central', name: 'Grand Central Terminal', nameLocal: 'Grand Central', kind: 'sight', pos: [40.7527, -73.9772], radius: 80, height: 40, model: { archetype: 'heritage-station', scale: 2 },
    blurb: 'Beaux-Arts station with the celestial ceiling and whispering gallery.', facts: { 'Nearest station': 'Grand Central–42 St (4 5 6 7 S)', Entry: 'Free' },
    tips: ['The Oyster Bar\'s arches outside the entrance form the whispering gallery.'] },
  { id: 'one-wtc', name: 'One World Trade Center', nameLocal: 'One WTC', kind: 'tower', pos: [40.7127, -74.0134], radius: 70, height: 541, model: { archetype: 'skyscraper', scale: 1, params: { height: 54, width: 6, color: '#a9c1cf', crown: true } },
    blurb: 'The tallest building in the Western Hemisphere, with One World Observatory.', facts: { 'Nearest stations': 'WTC Cortlandt (1), Chambers St (A C), WTC (E)', Entry: 'Observatory ≈ $45+' },
    tips: ['The 9/11 Memorial pools next door are free to visit.'] },
  { id: 'jfk', name: 'JFK Airport', nameLocal: 'JFK', kind: 'airport', pos: [40.6413, -73.7781], radius: 2000, height: 0, model: { archetype: 'none' },
    blurb: 'New York\'s main international airport.', facts: { 'To Manhattan': 'AirTrain ($8.75) + E or A train ($2.90), about 60 to 75 min', Taxi: 'Flat fare to Manhattan ≈ $70 plus tolls and tip' },
    tips: ['Pay the subway with OMNY: tap a contactless card or phone at the turnstile.'] },
  { id: 'lga', name: 'LaGuardia Airport', nameLocal: 'LGA', kind: 'airport', pos: [40.7769, -73.874], radius: 1200, height: 0, model: { archetype: 'none' },
    blurb: 'New York\'s closest airport to Midtown, mostly US and Canada flights.', facts: { 'To the subway': 'Free Q70 LaGuardia Link bus to Jackson Heights (E, F, M, R, 7) or Woodside (7, LIRR)', Taxi: 'Metered to Midtown, often $40 to $60 plus tolls and tip' },
    tips: ['The Q70 is fare-free: just board, then tap OMNY when you enter the subway.'] },
];

export const STATION_GUIDES: Record<string, StationGuide> = {
  'times-square-42nd-street': { blurb: 'The busiest complex in the system: 1 2 3 7 N Q R W and the 42nd St Shuttle, plus the A C E via Port Authority.', tips: ['Follow the colour-coded line signs; the shuttle to Grand Central is the quickest way east.'], missions: ['nyc-omny', 'nyc-express'] },
  'grand-central-42nd-street': { blurb: 'Lexington Avenue express and local (4 5 6), the 7 and the shuttle, under the famous terminal.', missions: ['nyc-etiquette'] },
};
