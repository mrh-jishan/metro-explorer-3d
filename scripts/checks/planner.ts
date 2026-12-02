import { LINES, OPERATORS } from '../../src/cities/tokyo/lines';
import network from '../../src/cities/tokyo/network.json';
import { buildNetwork, departures, trainsOn, type TrainState } from '../../src/sim/network';
import { planJourney } from '../../src/sim/planner';

import { THROUGH_SERVICES } from '../../src/cities/tokyo/lines';
const net = buildNetwork({ lines: LINES, operators: OPERATORS, network, throughServices: THROUGH_SERVICES, meta: { allNight: false } } as any);
const fmt = (s: number) => `${Math.round(s / 60)} min`;
for (const [a, b] of [['haneda-airport-terminal-1-2', 'asakusa'], ['haneda-airport-terminal-1-2', 'shinagawa'], ['shibuya', 'asakusa'], ['shinjuku', 'tokyo'], ['ueno', 'roppongi'], ['haneda-airport-terminal-1-2', 'shinjuku'], ['ikebukuro', 'tsukiji'], ['shinagawa', 'akihabara']]) {
  const j = planJourney(net, a, b, 'day');
  if (!j) { console.log(`${a} → ${b}: NO ROUTE`); continue; }
  console.log(`${a} → ${b}: ${fmt(j.totalSec)}, ¥${j.fare}, ${j.transfers} transfer(s), ${j.km.toFixed(1)} km`);
  for (const l of j.legs) console.log(`   ${l.through ? '(stay on) ' : ''}${l.line.id.padEnd(4)} ${net.station[l.from].name} → ${net.station[l.to].name} (${l.stops.length - 1} stops, ${fmt(l.rideSec)}) towards ${l.line.heads[l.dir]}`);
}
const t: TrainState[] = [];
for (const l of net.lines) trainsOn(l, 12 * 3600, 'day', t);
console.log('trains at noon:', t.length);
console.log('Shinjuku departures:', departures(net, 'shinjuku', 12 * 3600, 'day', 1).slice(0, 6).map((d) => `${d.line.id}→${d.head} ${Math.round(d.inSec)}s`).join(' | '));
const lonely = net.stations.filter((s) => s.lines.length === 0);
console.log('stations without lines:', lonely.length);

import { planOptions } from '../../src/sim/planner';
for (const [a, b] of [['shinagawa', 'akihabara'], ['shibuya', 'asakusa'], ['shinjuku', 'tokyo'], ['ikebukuro', 'tsukiji']]) {
  console.log(`\noptions ${a} → ${b}:`);
  for (const o of planOptions(net, a, b, 'day')) {
    console.log(`  [${o.tags.join(',') || '-'}] ${fmt(o.journey.totalSec)} ¥${o.journey.fare} ${o.journey.transfers}x  ${o.journey.legs.map((l) => l.line.id).join(' > ')}`);
  }
}
