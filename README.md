# Metro Explorer 3D

Real-geography 3D metro systems with live timetables, a journey planner, road
traffic and interactive lessons for first-time visitors. Tokyo ships first; the
engine is city-agnostic.

```bash
npm install
cp .env.example .env        # add ODPT_KEY and CONTACT_EMAIL
npm run dev                 # app on http://localhost:5173 + realtime API on :8787
npm run build               # typecheck app + server, production build
npm start                   # production: serves dist/ and /api from one Node process
npm run import:city tokyo   # re-import rail/terrain data from OpenStreetMap
npm run check:planner       # sanity-check journeys against known routes
```

## What's in the 3D city

- **Rail:** 28 lines from OpenStreetMap with real geometry. Tunnel and viaduct
  sections come from OSM tags, so subways ride through tunnels with lit
  underground stations, and elevated lines run on viaducts.
- **Buses:** Toei Bus (278 routes, 3,000+ stops, live positions) from ODPT,
  served at runtime by `server/odpt/bus.ts`. Buses join the planner through
  walking links between stops and stations.
- **Buildings:** close up, real 3D buildings stream from PLATEAU (MLIT) 3D Tiles
  (`src/engine/layers/realBuildings.ts`, ward list in
  `src/cities/tokyo/plateau.json`, regenerate with `node scripts/plateau-catalog.ts tokyo`).
  Each building is grounded onto the flat map. Far away, procedural buildings.
- **Vehicles:** articulated trains (each car follows the track between its
  bogies), Shinkansen with noses, buses, and road traffic (sedans, taxis, vans)
  driving on the left in lanes (`src/engine/models.ts`).
- **Planner:** several options per trip, labelled Fastest / Cheapest / Fewest
  transfers, including parallel lines (`planOptions` in `src/sim/planner.ts`).

## Search

The top-bar search (shortcut `/`) finds stations, bus stops, lines and
destinations locally, and any other place through `/api/rt/:city/geocode`
(OpenStreetMap Nominatim, cached and rate-limited server-side).

## Performance

Measured with the FPS overlay (click it for details). Key techniques: ride
geometry merged by material, shared range-limited instance buffers for all
vehicles, shadows only from vehicles, distance culling of vehicles and track,
single-block trains when zoomed out, label updates only on camera movement,
a building height grid for camera occlusion, and adaptive resolution that
holds 60 fps.

## Ride mode

Board any train and travel with it through the city: click a train on the map,
use **Ride ▸** on a departure board, **Ride** on a line page, or **Ride this
journey** in the planner (transfers happen automatically). Views: Cab, Chase,
Aerial (drag to look around). The HUD shows speed, next station, upcoming stops
and destinations passing on your left and right. Lines with ODPT live data ride
the real train at real speed; other lines ride the simulated timetable (1× by
default, time-lapse available). Code: `src/engine/ride.ts`, `src/state/ride.ts`,
`src/components/RideHud.tsx`.

## Real-time data (ODPT)

`server/` is a small Node server that proxies the
[Public Transportation Open Data Center](https://developer.odpt.org) API. The
key never reaches the browser, and only processed slices are served
(never full raw datasets), as the Basic License requires.

| Operator | Without key | With `ODPT_KEY` |
|---|---|---|
| Toei Subway (A, I, S, E) | live trains, status, timetables (public API) | same |
| Tokyo Metro (9 lines) | none | timetables, status; live trains if published |
| JR East, Keikyū | none | not used: live data is Challenge-licence only |

Endpoints: `/api/rt/:city/status`, `/trains` (cached until `dct:valid`, max 30 s),
`/alerts`, `/departures/:station`. Lines without live data stay simulated and are
labelled "est." / "Simulated" in the UI. Static data is cached in
`data-cache/odpt-runtime/` and refreshed daily.

ODPT developer guideline compliance built in: data timestamps (`dc:date`) shown
in the time bar and alerts, expired data never displayed, fetch date for
timetables, official line colours applied at runtime, and the attribution,
disclaimer and contact address on the Data page (`CONTACT_EMAIL`).

**Stack:** Vite · Preact · `@preact/signals` · TypeScript (strict) · Three.js

## Architecture

```
src/
  core/          shared types (CityPack, LineMeta, Destination…) and the lat/lon → metres projection
  cities/        one folder per city + index.ts registry (lazy-loaded packs)
    tokyo/
      source.ts        import bbox and centre
      lines.ts         one OSM relation per line + colours, operators, fares, headways
      network.json     generated: track geometry, stop chainage, stations
      terrain.json     generated: roads, water, sea, islands, parks
      destinations.ts  major destinations with real coordinates and 3D designs
      missions.ts      interactive lessons
      costs.ts         travel cost guide
  server/        realtime API (ODPT adapter, Japanese holiday calendar, static file server)
  sim/           pure TypeScript, no rendering
    network.ts       per-direction timetable profiles, train positions, departures, fares
    planner.ts       Dijkstra journey planner (waits, transfers, fares)
  state/         @preact/signals stores: city, sim clock, routing/selection/layers, progress
  engine/        Three.js renderer, knows nothing about Preact
    engine.ts        camera, controls, picking, frame loop, public API
    archetypes.ts    reusable destination designs (lattice-tower, temple-complex, …)
    layers/          terrain, transit, buildings (procedural), traffic, destinations, labels
  components/    Preact UI, reads signals directly
  missions/      mission runner and step simulators
scripts/import-osm.ts   OpenStreetMap → city pack importer
```

Data flows in one direction: **city pack → `network` (computed signal) →
engine + UI**. `MapView` binds signals to the engine API with
`useSignalEffect`. The sim clock advances every frame but only publishes
`simMinute`, so UI clocks re-render once per simulated minute rather than at 60 fps.

## Adding a city

1. `src/cities/<id>/source.ts`: bounding box and centre.
2. `src/cities/<id>/lines.ts`: operators with fare bands; one entry per line with
   its OSM route relation id (find ids at overpass-turbo.eu), colour, headways and speed.
3. `npm run import:city <id>` writes `network.json` and `terrain.json`.
4. Add `destinations.ts` (archetype + params per place), `missions.ts`, `costs.ts`, `index.ts`.
5. Register the loader in `src/cities/index.ts` and set `available: true`.

Buildings, traffic, labels, the timetable and the planner all work from the
generated data with no per-city code.

## Data

Rail and map data © OpenStreetMap contributors, ODbL. 3D buildings:
3D都市モデル（Project PLATEAU）国土交通省, processed for display. Transit data:
Public Transportation Open Data Center (ODPT). Fares, headways and
prices are approximate and marked "≈" in the UI.
