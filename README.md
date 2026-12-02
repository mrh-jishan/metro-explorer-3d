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
- **Vehicles:** articulated trains in operator liveries with LED destination
  displays, Shinkansen with noses, buses, and road traffic in lanes
  (`src/engine/models.ts`).
- **Planner:** several options per trip, labelled Fastest / Cheapest / Fewest
  transfers, including through services (`planOptions` in `src/sim/planner.ts`).
- **Lessons:** missions per city (IC cards, OMNY, contactless and fare caps,
  T-money, etiquette, airport transfers, buses) and station guides.

## Travel game

**▶ Play: Arrival day** (Tokyo home screen, or `#/tokyo/play`) turns the city
into a third-person mission for first-time visitors: land at Haneda, withdraw
yen at a 7 Bank ATM (and remember your card), buy a PASMO at a cash-only
ticket machine, tap through the Keikyu gates, find Platform 1 and queue
properly, ride the real Keikyu and JR route to Shinjuku (ride mode, time-lapse,
skippable), tap out, find the East Exit (東口) and buy lunch at a convenience
store using basic Japanese. Etiquette questions pop up at the right moments;
manners, phrases learned and money spent are scored at the end.

- Engine (`src/game/engine/`): Three.js at metre scale, Rapier physics
  (WebAssembly, loaded only when the game opens), kinematic character
  controller, procedural walk animation, third-person camera that never clips
  through walls, keyboard / mouse / touch joystick.
- Data (`src/game/locations/`, `src/game/missions/`): locations are layouts
  (rooms, solid boxes, signs, floor markings, people, interactables, trigger
  zones) and missions are objectives that complete when a flag is set, plus
  etiquette checks, so other cities are new data files.
- UI (`src/game/ui/`): objective, wallet, minimap, phone (wallet, phrasebook,
  mission), and the interaction screens (ATM, ticket machine, shelves, register
  dialogue, information desk, etiquette questions). Progress is saved locally.
- Testing: add `?debug` to the URL to expose the engine as `window.__game`
  (for example `__game.teleport(x, z)`).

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
