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
}

export const GAME_INFO: Record<string, GameTeaser> = {
  tokyo: {
    missions: [['tokyo-arrival', 'Arrival day', '🛬'], ['tokyo-narita', 'Landing at Narita', '🛬'], ['tokyo-shrine', 'A shrine and a bowl of ramen', '⛩️'], ['tokyo-shinkansen', 'Your first Shinkansen', '🚄']],
    pitch: 'Land at Haneda, fill in your entry forms, get yen from the ATM, buy an IC card and ride into Shinjuku.',
    skills: ['🛂 Immigration', '🏧 Cash', '🎫 Tickets', '🚆 Trains', '🙇 Etiquette', '🗣️ Phrases'],
  },
  nyc: {
    missions: [['nyc-jfk', 'Landing at JFK', '🛬'], ['nyc-subway', 'Your first subway ride', '🚇']],
    pitch: 'Clear passport control at JFK, ride the AirTrain, tap OMNY and take the E train to Times Square.',
    skills: ['🛂 Immigration', '🏧 Cash', '💳 OMNY', '🚇 Subway', '💵 Tipping'],
  },
  london: {
    missions: [['london-heathrow', 'Landing at Heathrow', '🛬'], ['london-tube', 'The Tube and a meal deal', '🚇']],
    pitch: 'Use the ePassport gates at Heathrow, dodge the cash machine currency trap and ride into Paddington.',
    skills: ['🛂 ePassport gates', '🏧 Cash', '💳 Contactless', '🚇 Tube', '🫖 Manners'],
  },
  seoul: {
    missions: [['seoul-incheon', 'Landing at Incheon', '🛬'], ['seoul-tmoney', 'T-money and Myeong-dong', '🚇']],
    pitch: 'Submit your e-Arrival card, clear Incheon, buy T-money and ride the AREX into Seoul.',
    skills: ['🛂 e-Arrival', '🏧 Cash', '💳 T-money', '🚆 AREX', '🙇 Etiquette', '🗣️ Phrases'],
  },
};

export const GAME_CITIES = new Set(Object.keys(GAME_INFO));
