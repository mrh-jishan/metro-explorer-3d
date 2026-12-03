# Metro Explorer 3D

Real-geography 3D metro systems for six cities, with live trains where the
operator publishes them, timetables, a journey planner, ride mode, road traffic,
real 3D buildings and interactive lessons for first-time visitors.

| City | Lines | Live data | Real 3D buildings | Currency |
|---|---|---|---|---|
| Tokyo | 28 rail + Toei Bus | ODPT (Toei; Tokyo Metro with a key) | PLATEAU (MLIT) | ¥ |
| Osaka | subway, JR, private lines | simulated | PLATEAU | ¥ |
| Kyoto | 10 (subway, JR, Hankyu, Randen, Eizan, Kintetsu) | simulated | PLATEAU | ¥ |
| New York | subway | MTA GTFS-realtime (no key) | NYC Open Data footprints | $ |
| London | Tube + Elizabeth line | TfL Unified API (no key) | OpenStreetMap | £ |
| Seoul | lines 1–9 | simulated | OpenStreetMap | ₩ |

The engine is city-agnostic: a city is a data pack (see "Adding a city").

```bash
npm install
cp .env.example .env        # optional: ODPT_KEY (Tokyo Metro), CONTACT_EMAIL
npm run dev                 # app on http://localhost:5173 + API on :8787
npm run build               # typecheck app, server and scripts; production build
npm start                   # production: serves dist/ and /api from one Node process
npm run import:city <id>    # re-import rail/terrain data from OpenStreetMap
npm run check:planner       # sanity-check journeys against known routes
npm run check:collisions    # audit: trains of different lines must never overlap
```

## Deployment

Production: https://metro-explorer-3d.vercel.app

GitHub Actions (`.github/workflows/deploy.yml`) runs CI (typecheck, build,
planner and collision checks) on every push and pull request, then deploys:
pushes to `main` go to production, pull requests get a preview link posted
on the PR. Repository secrets: `VERCEL_TOKEN` (required, from
vercel.com/account/tokens), `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID` (from
`.vercel/project.json` after `npx vercel link`). Vercel's own Git builds are
off (`vercel.json`), so each commit deploys once. Set `CONTACT_EMAIL` and
`ODPT_KEY` in the Vercel project's environment variables.

`npm run build:vercel` builds the Vercel output (Build Output API): the static
app plus the whole API as one streaming function (`server/entry/vercel.ts`).
Live streams reconnect every 5 minutes (function time limit); caches live in
`/tmp` per instance. `npm start` still runs everything as one Node server.

## What's in the 3D city

- **Rail:** lines from OpenStreetMap with real geometry. Tunnel and viaduct
  sections come from OSM tags: subways run through tunnels (pillars, lamps,
  cable trays, lit stations with platforms and people), elevated lines on
  viaducts. Parallel lines get their own lanes and pass over or under each
  other on flyovers, so trains never overlap (`npm run check:collisions`).
- **Buses:** Toei Bus in Tokyo (278 routes, 3,000+ stops, live positions) from
  ODPT. Buses join the planner through walking links between stops and stations.
- **Buildings:** close up, real 3D buildings replace the generated city:
  - Tokyo, Osaka, Kyoto: PLATEAU 3D Tiles (`src/engine/layers/realBuildings.ts`,
    ward lists in `src/cities/<id>/plateau.json`, `node scripts/plateau-catalog.ts <id>`).
    Each tile is grounded in a worker before it is shown, so tiles never blink.
  - New York, London, Seoul: footprints streamed at runtime as map tiles from
    our server (`/api/buildings/<source>/<x>/<y>`, `server/buildings.ts`), which
    fetches NYC Open Data or OpenStreetMap on demand, keeps only buildings,
    clips and packs them, and caches the result. Extruded in a worker.
- **Airports:** real ground plans from OpenStreetMap (runways with edge and
  centre lines, threshold markings and runway numbers, taxiways, aprons,
  terminals) for Haneda, JFK, LaGuardia, London City, Itami and Gimpo
  (`src/engine/layers/airports.ts`, data from `node scripts/import-airports.ts <city>`
  into `src/cities/<id>/airports.json`). They stay visible with real buildings
  on. Airports beyond the map (Narita, Heathrow, Incheon, Kansai) get a marker
  on the map's edge pointing toward them, with the distance.
- **Vehicles:** articulated trains in operator liveries with LED destination
  displays, Shinkansen with noses, buses, and road traffic in lanes
  (`src/engine/models.ts`).
- **Planner:** several options per trip, labelled Fastest / Cheapest / Fewest
  transfers, including through services (`planOptions` in `src/sim/planner.ts`).
- **Lessons:** missions per city (IC cards, OMNY, contactless and fare caps,
  T-money, etiquette, airport transfers, buses) and station guides.

## Travel game

**▶ Play the travel game** (home screen of Tokyo, New York, London or Seoul, or
`#/<city>/play`) turns the cities into third-person missions for first-time
visitors, with real phrases, real etiquette and the real train ride in between:

| Mission | City | What you practise |
|---|---|---|
| Arrival day | Tokyo | Haneda T3: entry documents (Visit Japan Web QR, or the paper ED card and customs declaration you fill in), immigration (hand over passport, fingerprints, photo), carousel and tag check, customs e-gates (QR) or staffed counter (paper), 7 Bank ATM, then your choice into the city: Keikyu + JR (PASMO, gates, Platform 1, fare adjustment), Tokyo Monorail + JR Yamanote, Limousine Bus from stop 5 (≈ ¥1,400, bag tag) or a fixed-fare taxi (≈ ¥8,300, automatic doors); East Exit, konbini phrases, cash on the tray |
| Landing at Narita | Tokyo | Narita T1: the same entry steps, then N'EX straight to Shinjuku (≈ ¥3,250 reserved), Keisei Skyliner (≈ ¥2,580) or Keisei Limited Express (≈ ¥1,050 by IC card) to Nippori and the JR Yamanote Line across the 3D map; reserved seats, luggage racks |
| Landing at Kansai | Osaka | KIX T1: the same Japan entry steps, 7 Bank ATM, up to Kansai Airport Station (JR left, Nankai right), Nankai rapi:t (≈ ¥1,490 reserved) or Airport Express (≈ ¥970 by ICOCA) to Namba, ticket vs IC exit lanes, Dotonbori exit |
| Takoyaki in Dotonbori | Osaka | fare chart and ticket machine (≈ ¥240 to Namba), stand on the RIGHT (Osaka), platform direction (for Tennoji), Midōsuji Line across the 3D map, numbered exits, takoyaki in Kansai dialect, no public bins, the Glico sign |
| Bus 206 to Kiyomizu-dera | Kyoto | bus terminal stops (D2), board at the back and pay ¥230 at the front (ICOCA or exact coins), temple admission (¥500), praying without clapping at a Buddhist temple, one stream at Otowa waterfall, Gion's private no-photo alleys |
| Landing at JFK | New York | CBP passport control, food declaration, bank ATM fee, AirTrain (free inside, ≈ $8.75 at Jamaica), OMNY, E train to Times Square |
| Landing at Heathrow | London | ePassport gates and the ETA, green / red channels, declining "home currency" conversion at the cash machine, Elizabeth line (≈ £13.90) or Heathrow Express (≈ £26) to Paddington |
| Landing at Incheon | Seoul | e-Arrival card (online before flying, or on your phone at the help desk; K-ETA holders exempt), immigration (fingerprints, photo), customs, Global ATM, T-money at CU (cash only), AREX all-stop (≈ ₩4,750) or Express (₩13,000) to Seoul Station |
| A shrine and a bowl of ramen | Tokyo | torii bow, temizuya steps, offering and two bows / two claps / one bow, omikuji, meal-ticket machine, itadakimasu / gochisōsama, no tipping |
| Your first Shinkansen | Tokyo | reserved seat (E side for Mt Fuji), oversized luggage rule, ekiben, two-ticket transfer gates, car numbers, cleaning crew, asking before reclining |
| Your first subway ride | New York | Uptown vs Downtown entrances, OMNY ($2.90, weekly cap), local 1 vs express 2/3, deli ordering ("regular" coffee), tipping |
| The Tube and a meal deal | London | contactless tap in/out, card clash, daily cap, stand on the right, mind the gap, queueing, meal deal, "You alright?" |
| T-money and Myeong-dong | Seoul | global ATM, T-money from a convenience store (cash top-up), Line 4, pink seats, exit numbers, call bell, pay at the counter |

- Finding it: ▶ Play in the top bar on every screen, the Play button on each
  city's home panel, and a one-time welcome modal on a visitor's first load
  (cities without missions point to Tokyo's).
- Look and feel: airport missions take the airport's sign palette for the
  interface (panel headers, place pill, toasts, highlights), e.g. Heathrow's
  yellow and black, Japan's charcoal and yellow.
- Fair play: ticket gate lines and e-gates have no gaps (flaps or glass are the
  only way through), queues are closed serpentines, and officers send
  queue-jumpers to the back of the line.
- Controls: W A S D or the joystick to move; hold Shift, press R or 🏃 to run;
  drag or the arrow keys to turn and tilt the camera; mouse wheel, pinch or
  ＋/－ to zoom; V or 🎥 to switch views (Normal, Far, Overhead, Close);
  ⟲ ⟳ to rotate on touch screens; E or the on-screen button to interact.
- Engine (`src/game/engine/`): Three.js at metre scale, Rapier physics
  (WebAssembly, loaded only when the game opens), kinematic character
  controller, third-person camera that rises over your shoulder in tight
  rooms, keyboard / mouse / touch joystick.
- Airports (`src/game/locations/airports.ts`, `haneda.ts`): immigration hall
  (queue lanes, officer booths, e-gates or kiosks), baggage hall (carousels with
  flight screens, customs e-gates or green / red channels) and arrivals hall
  (branded ATMs, kiosks, arrivals board, escalator to the trains), themed per
  airport (Heathrow's black-on-yellow signs, Japan / Korea white on charcoal).
- Props (`src/game/engine/prefabs.ts`): detailed ATMs (screen, keypad, card and
  cash slots), ticket machines, escalators you ride (moving steps, a real hole
  in the floor, carried at step speed), booths, e-gates, carousels with moving
  bags, queue lanes, kiosks, boards.
- Trains (`src/game/locations/trains.ts`): every ride happens inside a walkable
  car styled after the real stock (Japanese commuter, Shinkansen, NYC subway,
  Tube, Elizabeth line, Heathrow Express, N'EX, Skyliner, AREX, Seoul metro,
  AirTrain, airport coach): windows
  show the scenery or tunnel passing at the train's speed, door displays show
  the next station, announcements are spoken. Lines on the map also run in the
  3D city meanwhile ("View outside").
- People: skinned characters generated in code (19-bone skeleton, smooth
  joints, idle / walk / run blended by speed, bow / wave / clap / pray / nod).
- Sound: synthesised with Web Audio (ambience per place, footsteps, gate and
  machine sounds, an original door chime, shrine bell) plus spoken
  announcements and staff lines in the local language (speech synthesis).
- Hands-on steps: physical moments are actions, not menu text: drag your
  passport to the officer, your suitcase onto a trolley, your card into the
  ATM and the cash into your wallet, your IC card to the reader or coins onto
  the tray; press and hold on the fingerprint scanner and camera; tap to ring
  the shrine bell and clap. Spoken answers stay as choices.
- Forms (`FormDef`): arrival paperwork you fill in field by field against your
  passport card (Japan ED card and customs declaration C5360, Korea e-Arrival);
  wrong answers are explained before you can submit.
- Transport choices: objectives can depend on what you chose (`when`), so one
  mission covers several real ways into town (train, monorail, bus, taxi).
- Data (`src/game/missions/`, `src/game/locations/`): a mission is data:
  locations (rooms, solid boxes, signs, floor markings, people, interactables,
  zones), scripts (machine screens and conversations with conditions and
  effects), shops, gates (IC, contactless with daily cap, paper tickets),
  etiquette checks, phrases, currency and the real ride segment.
- Testing: add `?debug` to the URL to expose `window.__game`,
  `window.__mission` and `window.__save`.

## Live data

`server/` is a small Node server. API keys never reach the browser, and only
processed slices are served, never raw datasets.

| Source | City | Without key | With key |
|---|---|---|---|
| ODPT (Toei) | Tokyo | live trains, buses, status, timetables | same |
| ODPT (Tokyo Metro) | Tokyo | none | timetables, status; live trains if published (`ODPT_KEY`) |
| ODPT (JR East, Keikyū) | Tokyo | not used: live data is Challenge-licence only | |
| MTA GTFS-realtime | New York | live trains, arrivals | |
| TfL Unified API | London | live arrivals (Tube, Elizabeth line) | |

Cities and lines without live data are simulated from per-direction timetable
profiles and labelled "Simulated" / "est." in the UI.

### Push delivery

Live vehicles arrive over **Server-Sent Events** (`server/stream.ts`):

- `GET /api/rt/:city/stream` opens the stream. One upstream loop per city is
  shared by every viewer and runs only while someone is connected.
- Each viewer receives only **what changed** (vehicles added, changed, removed)
  and only for the **lines on screen**: the map reports them with
  `POST /api/rt/:city/stream/:id?lines=a,b`.
- Alerts are pushed too. If a stream can't be opened, the app falls back to
  polling `/trains`, `/buses` and `/alerts`.

Request/response endpoints: `/api/rt/:city/status`, `/network`,
`/departures/:station`, `/geocode?q=`, and `/api/buildings/...`.

ODPT developer guideline compliance: data timestamps (`dc:date`) shown, expired
data never displayed, timetable fetch dates, official line colours, and the
attribution, disclaimer and contact address (`CONTACT_EMAIL`) on the Data page.

## Ride mode

Board any train: click it on the map, use **Ride ▸** on a departure board,
**Ride** on a line page, or **Ride this journey** in the planner (transfers
happen automatically). Views: Cab, Chase, Aerial (drag to look around). The HUD
shows speed, next station, upcoming stops and places on your left and right.
Lines with live data ride the real train. The camera is locked to the train, so
uneven frame times never shake the view. Code: `src/engine/ride.ts`,
`src/state/ride.ts`, `src/components/RideHud.tsx`.

## Search

The top-bar search (shortcut `/`) finds stations, bus stops, lines and
destinations locally, and any other place through `/api/rt/:city/geocode`
(OpenStreetMap Nominatim, cached and rate-limited server-side).

## Performance

Target: 60 fps at full resolution (the FPS readout sits bottom right; click it
for details). Ride geometry is merged by material, all vehicles share
range-limited instance buffers, tunnel furniture is instanced, vehicles and
track are distance-culled, building tiles load only around the camera and are
built in workers, and labels update only when the camera moves.

## Architecture

```
src/
  core/          shared types (CityPack, LineMeta, Destination…) and projection
  cities/        one folder per city + index.ts registry (lazy-loaded packs)
    <id>/
      source.ts        import bbox and centre
      lines.ts         one OSM relation per line + colours, operators, fares, headways
      network.json     generated: track geometry, stop chainage, stations
      terrain.json     generated: roads, water, sea, islands, parks
      destinations.ts  major destinations with real coordinates and 3D designs
      missions.ts      interactive lessons
      costs.ts         travel cost guide
  sim/           pure TypeScript, no rendering: timetables, planner, dispatcher
  state/         @preact/signals stores: city, sim clock, realtime, ride, UI
  engine/        Three.js renderer, knows nothing about Preact
    engine.ts        camera, controls, picking, frame loop, public API
    track.ts         ride geometry: tunnels, viaducts, stations, lanes, flyovers
    layers/          terrain, transit, buildings, real buildings, traffic, labels
  components/    Preact UI, reads signals directly
server/          API: ODPT, MTA, TfL adapters, push stream, building tiles, geocoding
scripts/         OSM importer, PLATEAU catalogue, stop lists, checks
```

Data flows in one direction: **city pack → `network` (computed signal) →
engine + UI**. `MapView` binds signals to the engine API with
`useSignalEffect`. The sim clock advances every frame but only publishes
`simMinute`, so UI clocks re-render once per simulated minute.

## Adding a city

1. `src/cities/<id>/source.ts`: bounding box and centre.
2. `src/cities/<id>/lines.ts`: operators with fare bands; one entry per line with
   its OSM route relation id (find ids at overpass-turbo.eu), colour, headways and speed.
3. `npm run import:city <id>` writes `network.json` and `terrain.json`.
4. Add `destinations.ts`, `missions.ts`, `costs.ts` and `index.ts`
   (set `footprints` for real buildings outside Japan).
5. Register the loader in `src/cities/index.ts` and set `available: true`.
6. Optional live data: an adapter in `server/` and an entry in `streamSource()`.

Buildings, traffic, labels, the timetable and the planner all work from the
generated data with no per-city code.

## Data

Rail, map and London/Seoul building data © OpenStreetMap contributors, ODbL
(building tiles via OpenFreeMap / OpenMapTiles). 3D buildings in Japan:
3D都市モデル（Project PLATEAU）国土交通省, processed for display. New York
buildings: NYC Open Data, Building Footprints. Transit data: Public
Transportation Open Data Center (ODPT), MTA, Transport for London (powered by
TfL Open Data). Fares, headways and prices are approximate and marked "≈" in
the UI.
