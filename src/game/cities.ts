/**
 * Cities with travel-game missions, plus a tiny summary of each city's missions
 * for the home screen and top bar (kept here so they don't load mission data).
 * Keep in sync with GAME_MISSIONS (checked in missions/index.ts).
 */
export interface GameTeaser {
  /** Missions in play order: [id, title, icon]. */
  missions: [string, string, string][];
  /** One line on what the first mission covers. */
  pitch: string;
  /** Skills practised, shown as chips. */
  skills: string[];
  /** Intro modal theme: gradient stops and the scene emoji. */
  theme: { from: string; to: string; scene: string };
}

export const GAME_INFO: Record<string, GameTeaser> = {
  tokyo: {
    missions: [['tokyo-arrival', 'Arrival day', '🛬'], ['tokyo-narita', 'Landing at Narita', '🛬'], ['tokyo-shrine', 'A shrine and a bowl of ramen', '⛩️'], ['tokyo-shinkansen', 'Your first Shinkansen', '🚄']],
    pitch: 'Land at Haneda, fill in your entry forms, get yen from the ATM, buy an IC card and ride into Shinjuku.',
    skills: ['🛂 Immigration', '🏧 Cash', '🎫 Tickets', '🚆 Trains', '🙇 Etiquette', '🗣️ Phrases'],
    theme: { from: '#ff6a4d', to: '#9f1239', scene: '🗼' },
  },
  osaka: {
    missions: [['osaka-kansai', 'Landing at Kansai', '🛬'], ['osaka-namba', 'Takoyaki in Dotonbori', '🐙']],
    pitch: 'Land at Kansai Airport, take the Nankai rapi:t to Namba, then ride the Midōsuji Line and order takoyaki in Dotonbori.',
    skills: ['🛂 Immigration', '🏧 Cash', '🎫 Tickets', '🚆 Trains', '↗️ Stand right', '🗣️ Kansai-ben'],
    theme: { from: '#ff8a3d', to: '#1d4ed8', scene: '🏯' },
  },
  kyoto: {
    missions: [['kyoto-temples', 'Bus 206 to Kiyomizu-dera', '⛩️']],
    pitch: 'Find the right bus stop, board at the back and pay at the front, then temple manners at Kiyomizu-dera and Gion\'s no-photo alleys.',
    skills: ['🚌 City bus', '🪙 Exact fare', '🙏 Temple manners', '💧 Otowa waterfall', '📵 Gion rules'],
    theme: { from: '#16a34a', to: '#7c2d12', scene: '⛩️' },
  },
  nyc: {
    missions: [['nyc-jfk', 'Landing at JFK', '🛬'], ['nyc-subway', 'Your first subway ride', '🚇']],
    pitch: 'Clear passport control at JFK, ride the AirTrain, tap OMNY and take the E train to Times Square.',
    skills: ['🛂 Immigration', '🏧 Cash', '💳 OMNY', '🚇 Subway', '💵 Tipping'],
    theme: { from: '#1d4ed8', to: '#0f172a', scene: '🗽' },
  },
  london: {
    missions: [['london-heathrow', 'Landing at Heathrow', '🛬'], ['london-tube', 'The Tube and a meal deal', '🚇']],
    pitch: 'Use the ePassport gates at Heathrow, dodge the cash machine currency trap and ride into Paddington.',
    skills: ['🛂 ePassport gates', '🏧 Cash', '💳 Contactless', '🚇 Tube', '🫖 Manners'],
    theme: { from: '#0019a8', to: '#dc241f', scene: '💂' },
  },
  seoul: {
    missions: [['seoul-incheon', 'Landing at Incheon', '🛬'], ['seoul-tmoney', 'T-money and Myeong-dong', '🚇']],
    pitch: 'Submit your e-Arrival card, clear Incheon, buy T-money and ride the AREX into Seoul.',
    skills: ['🛂 e-Arrival', '🏧 Cash', '💳 T-money', '🚆 AREX', '🙇 Etiquette', '🗣️ Phrases'],
    theme: { from: '#0ea5e9', to: '#4338ca', scene: '🏯' },
  },
};

export const GAME_CITIES = new Set(Object.keys(GAME_INFO));
