import type { Mission } from '../../types';

// Mission content. Facts are written for first-time visitors; prices are approximate.
// Step types: info | choice | sequence | ticketMachine | gate | foodTicket | station

export const MISSIONS: Mission[] = [
  {
    id: 'narita-arrival',
    title: 'Arriving at Narita Airport',
    short: 'Immigration, customs, cash, data, and the train into Tokyo.',
    icon: '✈️', minutes: 8, xp: 100, color: '#3a86c8', place: 'narita',
    steps: [
      {
        type: 'info', title: 'Welcome to Japan!', art: '🛬',
        body: `<p>You've just landed at Narita Terminal 1 after a long flight. Before you reach the arrivals hall you'll pass through four stops:</p>
        <ol class="flow"><li><b>Quarantine</b><span>Walk through, usually no action needed</span></li><li><b>Immigration</b><span>Passport, fingerprints, photo</span></li><li><b>Baggage claim</b><span>Find your flight on the screens</span></li><li><b>Customs</b><span>Declare or scan your QR code</span></li></ol>
        <p>Let's get through without a hitch.</p>`,
      },
      {
        type: 'choice', q: 'Before landing, what will make immigration and customs fastest?',
        options: [
          { t: 'Visit Japan Web QR codes, filled in before the flight', ok: true, f: 'Register your arrival details on Visit Japan Web and show the QR codes at immigration and customs. Paper forms still exist, but the QR route is faster.' },
          { t: 'A printed copy of my hotel booking', f: 'Useful to have, but nobody asks for it at the counter. Visit Japan Web is the time-saver.' },
          { t: 'Japanese yen in cash', f: 'Handy later, but it won\'t help at immigration.' },
        ],
      },
      {
        type: 'choice', q: 'Two queues appear at immigration. Which one is yours?',
        scene: `<div class="signs"><span class="sign-blue">日本人<br><small>Japanese Nationals</small></span><span class="sign-blue">外国人<br><small>Foreign Nationals</small></span></div>`,
        options: [
          { t: '外国人 Foreign Nationals', ok: true, f: 'The officer will scan your passport and take your fingerprints and photo. Remove your hat and glasses.' },
          { t: '日本人 Japanese Nationals', f: 'That lane is for Japanese passport holders and residents.' },
        ],
      },
      {
        type: 'choice', q: 'You need cash for small shops and shrines. Where can you most reliably withdraw yen with a foreign card?',
        options: [
          { t: '7-Eleven (Seven Bank) or Japan Post ATMs', ok: true, f: 'These networks reliably accept foreign Visa, Mastercard and other cards, with English menus. There\'s a 7-Eleven in almost every neighbourhood.' },
          { t: 'Any local bank\'s ATM', f: 'Many local bank ATMs don\'t accept foreign cards. Stick to 7-Eleven, Japan Post or airport ATMs.' },
          { t: 'You won\'t need cash. Japan is card-only now', f: 'Cards are widely accepted, but small restaurants, temples and rural places are often cash-only. Carry some yen.' },
        ],
      },
      {
        type: 'choice', q: 'How will you stay connected for maps and translation?',
        options: [
          { t: 'An eSIM installed before leaving home', ok: true, f: 'The easiest option for most modern phones: activate it on landing and you\'re online.' },
          { t: 'A pocket Wi-Fi router collected at the airport', ok: true, f: 'Great for groups sharing one connection. Remember to return it.' },
          { t: 'Rely on free public Wi-Fi', f: 'Free Wi-Fi is patchy and needs sign-ups. You\'ll want data for navigating stations.' },
        ],
      },
      {
        type: 'choice', q: 'Your hotel is near Ueno. Which transfer from Narita fits best?',
        options: [
          { t: 'Keisei Skyliner → Keisei-Ueno · ≈ 45 min · ≈ ¥2,580', ok: true, f: 'The Skyliner runs nonstop to Nippori and Keisei-Ueno. Reserved seats, room for luggage.' },
          { t: 'Narita Express → Tokyo Station', f: 'A great train, but it goes to Tokyo Station and Shinjuku. You\'d need to change to reach Ueno.' },
          { t: 'Taxi', f: 'It works, but at ≈ ¥20,000+ it costs about eight times the Skyliner fare.' },
        ],
      },
      {
        type: 'info', title: 'Arrival checklist ✓', art: '🎒',
        body: `<ul class="checklist"><li>Visit Japan Web QR codes ready</li><li>Foreign Nationals lane at immigration</li><li>Cash from 7-Eleven / Japan Post ATMs</li><li>eSIM or pocket Wi-Fi working</li><li>Transfer chosen for your hotel area</li></ul><p>Next up: get an IC card so you can tap onto any train.</p>`,
      },
    ],
  },

  {
    id: 'suica',
    title: 'Using a Suica card',
    short: 'Charge an IC card at a real-style machine and tap through the gate.',
    icon: '💳', minutes: 10, xp: 120, color: '#5ab33f', place: 'shinjuku',
    steps: [
      {
        type: 'info', title: 'One card for (almost) everything', art: '💳',
        body: `<p><b>IC cards</b> like <b>Suica</b> and <b>PASMO</b> are prepaid cards you tap on trains, subways, buses, convenience stores and vending machines. No need to work out a fare for every ride.</p>
        <div class="cards3"><div><b>Welcome Suica</b><span>Made for short-term visitors, no deposit. Sold at airports and major stations.</span></div><div><b>Mobile Suica / PASMO</b><span>Add to Apple Wallet (iPhone) or a supported phone app, then top up by card.</span></div><div><b>Regular Suica / PASMO</b><span>Physical card from ticket machines. Availability varies.</span></div></div>
        <p class="muted">Options change from time to time, so check at the airport.</p>`,
      },
      {
        type: 'choice', q: 'Can you use the same Suica on the JR Yamanote Line and the Tokyo Metro subway?',
        options: [
          { t: 'Yes, IC cards work across almost all Tokyo railways', ok: true, f: 'JR, Tokyo Metro, Toei, private railways and most buses all accept Suica and PASMO, and the fare is calculated automatically.' },
          { t: 'No, Suica is JR-only', f: 'Suica is issued by JR East, but it works on nearly every railway and bus in Tokyo.' },
        ],
      },
      { type: 'ticketMachine', task: 'Your card balance is low. Charge <b>¥3,000</b> onto your IC card.', amount: 3000, balance: 420 },
      { type: 'gate', task: 'Now tap through the ticket gate to reach the Yamanote Line.', balance: 3420, fare: 210 },
      {
        type: 'choice', q: 'At your destination, the exit gate beeps and the flaps close. "Insufficient balance." What now?',
        options: [
          { t: 'Use the Fare Adjustment machine (のりこし精算) next to the gates', ok: true, f: 'Insert your card, pay the difference or top up, then exit normally.' },
          { t: 'Ask the staff at the window beside the gates', ok: true, f: 'Staff will settle the fare for you. That\'s exactly what they\'re there for.' },
          { t: 'Squeeze through behind someone else', f: 'Please don\'t. Your card would also stay "entered" and cause problems on your next trip.' },
        ],
      },
      {
        type: 'info', title: 'You\'re a confident commuter', art: '🚃',
        body: `<ul class="checklist"><li>Top up at any ticket machine: <b>チャージ</b> = charge</li><li>Tap the reader on your <b>right</b> side and keep walking</li><li>Low balance? Fare Adjustment machine or staff window</li><li>Also works at convenience stores and vending machines</li></ul>`,
      },
    ],
  },

  {
    id: 'shinkansen',
    title: 'Shinkansen: Tokyo → Osaka',
    short: 'Pick the right train, seat, platform and car.',
    icon: '🚄', minutes: 12, xp: 140, color: '#1f4fa8', place: 'tokyo',
    steps: [
      {
        type: 'info', title: 'The Tōkaidō Shinkansen', art: '🚄',
        body: `<p>Bullet trains link Tokyo and Osaka every few minutes. There are three types:</p>
        <table class="mini"><tr><th>Train</th><th>Stops</th><th>Tokyo → Shin-Osaka</th></tr><tr><td><b>Nozomi</b></td><td>Fewest</td><td>≈ 2 h 30</td></tr><tr><td><b>Hikari</b></td><td>Some</td><td>≈ 3 h</td></tr><tr><td><b>Kodama</b></td><td>All</td><td>≈ 4 h</td></tr></table>
        <p>Trains arrive at <b>Shin-Osaka</b>, not Osaka Station. It's one stop on the JR Kyoto Line or the Midōsuji subway into the city.</p>`,
      },
      {
        type: 'choice', q: 'You have a Japan Rail Pass. Which train can you board without paying anything extra?',
        options: [
          { t: 'Hikari (or Kodama)', ok: true, f: 'The JR Pass covers Hikari and Kodama on the Tōkaidō Shinkansen.' },
          { t: 'Nozomi', f: 'Nozomi needs a separate supplement ticket even with a JR Pass. Hikari is included.' },
          { t: 'Any of them', f: 'Not quite. Nozomi needs an extra supplement for JR Pass holders.' },
        ],
      },
      {
        type: 'choice', q: 'It\'s a Friday evening in cherry-blossom season. What\'s the smart move?',
        options: [
          { t: 'Reserve a seat in advance', ok: true, f: 'Reserved seats sell out at busy times. During the biggest holidays, Nozomi trains can be all-reserved with no unreserved cars at all.' },
          { t: 'Just turn up and use the unreserved cars', f: 'Possible on quiet days, but at busy times you may stand for 2.5 hours, and during peak holidays there may be no unreserved cars.' },
        ],
      },
      {
        type: 'choice', q: 'You want to see Mt. Fuji on the way to Osaka. Which seat?',
        scene: `<div class="seatmap"><span>A</span><span>B</span><span>C</span><i></i><span>D</span><span>E</span></div><p class="muted center">Seat letters on the Tōkaidō Shinkansen, facing forward</p>`,
        options: [
          { t: 'Seat E (window, right side)', ok: true, f: 'Heading west from Tokyo, Fuji appears on the right, about 40–45 minutes after departure on a clear day.' },
          { t: 'Seat A (window, left side)', f: 'The A side faces the ocean side. Fuji is on the E side going towards Osaka.' },
          { t: 'Seat C (aisle)', f: 'You\'d be looking at the aisle. Grab seat E.' },
        ],
      },
      {
        type: 'choice', q: 'Your suitcase measures 175 cm in total (height + width + depth). What must you do?',
        options: [
          { t: 'Book a "seat with oversized baggage area"', ok: true, f: 'On the Tōkaidō/Sanyō/Kyūshū Shinkansen, bags of 160–250 cm need this reservation (it costs nothing extra), otherwise you may be charged a fee on board. Bags over 250 cm aren\'t allowed.' },
          { t: 'Nothing, just put it on the overhead rack', f: 'Over 160 cm in total needs a seat with an oversized baggage area. It won\'t fit on the rack anyway.' },
          { t: 'Check it in like on a plane', f: 'There\'s no baggage check-in on the Shinkansen. Reserve the oversized baggage seat.' },
        ],
      },
      {
        type: 'sequence', q: 'Put the boarding steps in order',
        items: [
          'Find your train on the departure board and note the track number',
          'Pass the Shinkansen ticket gate (insert all your tickets or tap)',
          'Walk to the floor marking for your car number on the platform',
          'Queue in line and let arriving passengers off first',
          'Board, store your luggage and find your seat',
        ],
        explain: 'The Shinkansen leaves exactly on time, and stops can be as short as a minute, so be on the platform early.',
      },
      {
        type: 'info', title: 'Enjoy the ride 🍱', art: '🗻',
        body: `<ul class="checklist"><li>Buy an <b>ekiben</b> (station bento). Eating on board is normal</li><li>You can rotate seat rows to face your friends</li><li>Take phone calls in the area between cars</li><li>Take your rubbish with you to the bins on the platform</li></ul>`,
      },
    ],
  },

  {
    id: 'shinjuku-exit',
    title: 'Finding the right exit at Shinjuku',
    short: 'A navigation game inside the world\'s busiest station.',
    icon: '🧭', minutes: 15, xp: 160, color: '#f6c744', place: 'shinjuku',
    steps: [
      {
        type: 'info', title: 'How to read Japanese station signs', art: '🪧',
        body: `<div class="sign-demo"><span class="s-exit">出口 Exit<small>West Exit 西口 →</small></span><span class="s-line" style="--c:#86c95f">JY Yamanote Line</span><span class="s-line" style="--c:#f08c2e">JC Chūō Line</span><span class="s-transfer">のりかえ Transfer</span></div>
        <ul class="checklist"><li><b>Yellow</b> signs = exits, with the area names they lead to</li><li><b>Coloured line badges</b> = platforms and transfers</li><li>Decide your exit <b>before</b> leaving the ticket gates</li><li>Shinjuku has well over 100 exits. Pick the wrong one and you can lose 20 minutes</li></ul>`,
      },
      { type: 'station' },
      {
        type: 'choice', q: 'You\'re lost somewhere in the underground passages. Best move?',
        options: [
          { t: 'Look for a yellow exit sign or a station map board', ok: true, f: 'Maps are posted near every gate and stairway, and most show "You are here" with exit names in English.' },
          { t: 'Ask at an information counter or a staff member', ok: true, f: 'Staff are used to helping visitors, so "Sumimasen, West Exit?" works fine.' },
          { t: 'Exit through any gate and walk around outside', f: 'In Shinjuku the wrong side can mean crossing the whole station again, sometimes through gates.' },
        ],
      },
      {
        type: 'info', title: 'Station master in training', art: '🏅',
        body: `<p>You now know Shinjuku's three key exits:</p><ul class="checklist"><li><b>West Exit 西口</b>: skyscrapers, Metropolitan Gov't Building, Omoide Yokochō</li><li><b>East Exit 東口</b>: Kabukichō, Shinjuku-dōri shopping</li><li><b>New South Exit 新南改札</b>: Busta Shinjuku highway buses, Takashimaya</li></ul>`,
      },
    ],
  },

  {
    id: 'restaurant',
    title: 'Your first Japanese restaurant',
    short: 'Buy a meal from a ticket machine and learn the table manners.',
    icon: '🍜', minutes: 5, xp: 100, color: '#e2483d', place: 'omoide',
    steps: [
      {
        type: 'choice', q: 'As you step in, the staff shout "Irasshaimase!" What do you do?',
        options: [
          { t: 'Smile or nod. No reply is needed', ok: true, f: 'It means "welcome!" Staff say it to everyone, and customers don\'t answer back. Then show the number of people with your fingers.' },
          { t: 'Shout "Irasshaimase!" back', f: 'Friendly, but that\'s what staff say. A smile or nod is perfect.' },
          { t: 'Bow deeply and wait', f: 'No need for a deep bow. A small nod and showing how many people are in your group is enough.' },
        ],
      },
      { type: 'foodTicket', task: 'This ramen shop uses a ticket machine (食券機). Order a <b>shōyu ramen</b> and a <b>seasoned egg</b>.' },
      {
        type: 'choice', q: 'At a sit-down restaurant, how do you call a server?',
        options: [
          { t: 'Raise your hand and say "Sumimasen!"', ok: true, f: '"Sumimasen" means "excuse me". Many tables also have a call button (呼び出し), so press it if you see one.' },
          { t: 'Wait silently until they notice you', f: 'Staff usually won\'t interrupt you. Calling "Sumimasen!" is normal and polite.' },
          { t: 'Snap your fingers', f: 'Considered rude almost everywhere. A raised hand and "Sumimasen" is the way.' },
        ],
      },
      {
        type: 'choice', q: 'Great meal! Should you leave a ¥1,000 tip on the table?',
        options: [
          { t: 'No, tipping isn\'t customary in Japan', ok: true, f: 'Good service is standard. Staff may even chase you down the street to return your "forgotten" money. Some izakaya add a small table charge (otōshi) instead.' },
          { t: 'Yes, 15–20% like in the US', f: 'Tipping isn\'t part of the culture in Japan and can cause confusion.' },
        ],
      },
      {
        type: 'choice', q: 'Which of these is the polite way to handle chopsticks?',
        options: [
          { t: 'Rest them on the chopstick rest when pausing', ok: true, f: 'Never stand them upright in rice or pass food chopstick-to-chopstick. Both resemble funeral rituals.' },
          { t: 'Stand them upright in your rice bowl', f: 'This resembles an offering at funerals. Lay them on the rest instead.' },
          { t: 'Pass a piece of food to a friend\'s chopsticks', f: 'This mirrors a funeral rite. Place the food on their plate instead.' },
        ],
      },
      {
        type: 'info', title: 'Phrases for the table', art: '🗣️',
        body: `<div class="phrases"><div><b>Sumimasen</b><span>Excuse me (to call staff)</span></div><div><b>Kore o kudasai</b><span>This one, please (pointing at the menu)</span></div><div><b>Okaikei onegaishimasu</b><span>The bill, please</span></div><div><b>Gochisōsama deshita</b><span>Thank you for the meal (on leaving)</span></div></div>
        <p class="muted">Slurping noodles is totally fine. In most places you pay at the register by the door, not at the table.</p>`,
      },
    ],
  },

  {
    id: 'shrine',
    title: 'Shrine & temple etiquette',
    short: 'Purification, the 2-bow-2-clap prayer, and temple differences.',
    icon: '⛩️', minutes: 10, xp: 120, color: '#c8372d', place: 'meiji',
    steps: [
      {
        type: 'info', title: 'Shrine or temple?', art: '⛩️',
        body: `<div class="cards2"><div><b>⛩️ Shrine · 神社 jinja</b><span>Shinto. Marked by a <b>torii</b> gate. You clap when praying. Example: Meiji Jingū.</span></div><div><b>🛕 Temple · 寺 tera</b><span>Buddhist. Incense burners, pagodas, guardian gates. <b>No clapping.</b> Example: Sensō-ji.</span></div></div>`,
      },
      {
        type: 'choice', q: 'You pass under the torii at Meiji Jingū. Where do you walk?',
        options: [
          { t: 'Along the side of the path', ok: true, f: 'The centre of the path (seichū) is said to be the way of the kami. Many people also bow once at the torii.' },
          { t: 'Right down the middle', f: 'The centre is traditionally reserved for the kami, so keep to the side.' },
        ],
      },
      {
        type: 'sequence', q: 'Purify yourself at the temizuya (water basin)',
        items: [
          'Take the ladle in your right hand and rinse your left hand',
          'Switch hands and rinse your right hand',
          'Pour water into your cupped left hand and rinse your mouth (never touch the ladle to your lips)',
          'Rinse your left hand once more',
          'Tilt the ladle upright so water runs down the handle, then put it back',
        ],
        explain: 'One scoop of water should last the whole ritual. Some shrines now use flowing water without ladles. Just rinse your hands.',
      },
      {
        type: 'sequence', q: 'Pray at the shrine: nirei, nihakushu, ichirei',
        items: [
          'Toss a coin gently into the offering box (saisen)',
          'Ring the bell if there is one',
          'Bow deeply twice',
          'Clap your hands twice',
          'Make your wish silently with your hands together',
          'Bow deeply once more',
        ],
        explain: '"Two bows, two claps, one bow." A ¥5 coin (go-en) is a popular offering because it sounds like "good connection".',
      },
      {
        type: 'choice', q: 'Later you visit Sensō-ji, a Buddhist temple. Do you clap when praying?',
        options: [
          { t: 'No, put your hands together quietly and bow', ok: true, f: 'Clapping is for Shinto shrines. At temples, pray silently with palms together.' },
          { t: 'Yes, two claps like at a shrine', f: 'Sensō-ji is a temple. Clapping is for shrines, so pray quietly here.' },
        ],
      },
      {
        type: 'info', title: 'Souvenirs with meaning', art: '🎋',
        body: `<div class="phrases"><div><b>Omikuji おみくじ</b><span>Paper fortune (≈ ¥100–200). Tie bad ones to the rack.</span></div><div><b>Ema 絵馬</b><span>Wooden plaque to write your wish on.</span></div><div><b>Omamori お守り</b><span>Protective charm for luck, health or safe travel.</span></div><div><b>Goshuin 御朱印</b><span>Hand-written temple/shrine stamp, collected in a special book.</span></div></div>
        <p class="muted">Photos are usually fine outdoors, but many halls prohibit photography inside. Check the signs.</p>`,
      },
    ],
  },

  {
    id: 'luggage',
    title: 'Luggage on Japanese trains',
    short: 'Rush hours, luggage forwarding, size rules and lockers.',
    icon: '🧳', minutes: 5, xp: 90, color: '#8a5cff', place: 'tokyo',
    steps: [
      {
        type: 'choice', q: 'It\'s 8:15 am on a weekday and you have two large suitcases. Ride the Yamanote Line now?',
        options: [
          { t: 'Better to wait until after ≈ 9:30, or use a taxi or luggage forwarding', ok: true, f: 'Rush hours (≈ 7:30–9:30 and 17:30–19:30) are packed shoulder to shoulder. Big suitcases are a real struggle then.' },
          { t: 'Sure, trains run every few minutes', f: 'They do, but rush-hour trains are packed. Plan around the peak.' },
        ],
      },
      {
        type: 'choice', q: 'Your route: Tokyo → one night in Hakone → Kyoto. What\'s the smart plan for your big suitcase?',
        options: [
          { t: 'Forward it to your Kyoto hotel (takkyūbin) and carry an overnight bag', ok: true, f: 'Luggage forwarding from hotels, airports and convenience stores costs ≈ ¥2,000–3,000 per bag and usually arrives the next day.' },
          { t: 'Drag it up the mountain railways in Hakone', f: 'Possible, but Hakone\'s trains, ropeways and steep paths make it hard work.' },
        ],
      },
      {
        type: 'choice', q: 'Your carry-on suitcase is 150 cm in total (H+W+D). Do you need a special Shinkansen reservation?',
        options: [
          { t: 'No, under 160 cm needs no special reservation', ok: true, f: 'Only 160–250 cm bags need the "seat with oversized baggage area". 150 cm fits on the overhead rack.' },
          { t: 'Yes, every suitcase needs one', f: 'Only bags of 160–250 cm in total need the oversized baggage reservation.' },
        ],
      },
      {
        type: 'choice', q: 'You check out at 10 am but your flight is at 9 pm. Where do you leave your bags?',
        options: [
          { t: 'Your hotel front desk, a coin locker, or a luggage storage service', ok: true, f: 'Most hotels hold bags for free. Big coin lockers fill by mid-morning, so arrive early or book a storage service.' },
          { t: 'Carry them around all day', f: 'You could, but Tokyo has plenty of storage options. Enjoy your last day hands-free.' },
        ],
      },
      {
        type: 'info', title: 'Travel light, travel happy', art: '🧳',
        body: `<ul class="checklist"><li>Avoid rush hours with big luggage</li><li>Use <b>takkyūbin</b> to forward suitcases between hotels</li><li>Shinkansen: 160–250 cm bags need the oversized baggage seat</li><li>Coin lockers accept IC cards. Large ones go early</li></ul>`,
      },
    ],
  },
];

