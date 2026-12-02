/**
 * Push delivery of live vehicles over Server-Sent Events.
 *
 *   GET  /api/rt/<city>/stream              opens the stream (text/event-stream)
 *   POST /api/rt/<city>/stream/<id>?lines=a,b   which lines this viewer has on screen
 *
 * One upstream loop per city, shared by every viewer and running only while
 * someone is connected (upstream calls stay cached by each source, so they
 * are never polled faster than before). Each viewer gets:
 *   - only the lines it has on screen (all lines until it says otherwise),
 *   - only what changed since the last event (vehicles added/changed/removed).
 * Events: `hello` {id}, `trains` / `buses` (delta), `alerts` (full), and a
 * comment heartbeat every 20 s so proxies keep the connection open.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';

export interface Vehicle { id: string; line: string; [k: string]: unknown }
export interface Snapshot { date: string; valid: string; items: Vehicle[] }
export interface HubSource {
  trains?: () => Promise<Snapshot>;
  buses?: () => Promise<Snapshot>;
  alerts?: () => Promise<unknown>;
}

type Kind = 'trains' | 'buses';
interface Sub {
  id: string;
  res: ServerResponse;
  lines: Set<string> | null; // null = everything
  sent: Record<Kind, Map<string, string>>; // vehicle id → serialised state last sent
  valid: Record<Kind, string>; // validity last sent (re-sent when it moves, so the viewer's copy stays fresh)
  first: Record<Kind, boolean>;
  alertsSent: string;
}

const CHECK_MS = 5_000;
const HEARTBEAT_MS = 20_000;
let nextId = 1;

class Hub {
  private subs = new Map<string, Sub>();
  private timer: NodeJS.Timeout | null = null;
  private beat: NodeJS.Timeout | null = null;
  private last: Partial<Record<Kind, Snapshot>> = {};
  private lastAlerts = '';
  private busy = false;
  /** Bytes a full JSON poll would have sent vs. what we pushed (for the log). */
  stats = { pushed: 0, fullEquivalent: 0 };

  private readonly src: HubSource;
  constructor(src: HubSource) { this.src = src; }

  open(req: IncomingMessage, res: ServerResponse) {
    const id = `s${nextId++}`;
    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' });
    res.write('retry: 5000\n\n');
    const sub: Sub = { id, res, lines: null, sent: { trains: new Map(), buses: new Map() }, valid: { trains: '', buses: '' }, first: { trains: true, buses: true }, alertsSent: '' };
    this.subs.set(id, sub);
    this.send(sub, 'hello', { id });
    // Catch up immediately from what we already have.
    for (const k of ['trains', 'buses'] as const) if (this.last[k]) this.deliver(sub, k);
    if (this.lastAlerts) this.sendAlerts(sub);
    req.on('close', () => { this.subs.delete(id); if (!this.subs.size) this.stop(); });
    this.start();
  }

  setLines(id: string, lines: string[] | null): boolean {
    const sub = this.subs.get(id);
    if (!sub) return false;
    sub.lines = lines ? new Set(lines) : null;
    for (const k of ['trains', 'buses'] as const) if (this.last[k]) this.deliver(sub, k);
    return true;
  }

  private start() {
    if (this.timer) return;
    void this.tick();
    this.timer = setInterval(() => void this.tick(), CHECK_MS);
    this.beat = setInterval(() => { for (const s of this.subs.values()) s.res.write(': hb\n\n'); }, HEARTBEAT_MS);
  }

  private stop() {
    if (this.timer) clearInterval(this.timer);
    if (this.beat) clearInterval(this.beat);
    this.timer = this.beat = null;
  }

  private async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      for (const k of ['trains', 'buses'] as const) {
        const fn = this.src[k];
        if (!fn) continue;
        const snap = await fn().catch(() => null);
        if (!snap) continue;
        this.last[k] = snap;
        for (const sub of this.subs.values()) this.deliver(sub, k);
      }
      if (this.src.alerts) {
        const a = JSON.stringify(await this.src.alerts().catch(() => null));
        if (a && a !== 'null' && a !== this.lastAlerts) { this.lastAlerts = a; for (const s of this.subs.values()) this.sendAlerts(s); }
      }
    } finally { this.busy = false; }
  }

  private deliver(sub: Sub, kind: Kind) {
    const snap = this.last[kind]!;
    const sent = sub.sent[kind];
    const upsert: Vehicle[] = [];
    const seen = new Set<string>();
    for (const v of snap.items) {
      if (sub.lines && !sub.lines.has(v.line)) continue;
      seen.add(v.id);
      // Compare without the per-vehicle validity (some sources roll it forward on every
      // call); the event's own `valid` keeps the viewer's copy fresh instead.
      const { valid: _v, ...rest } = v as Vehicle & { valid?: string };
      const s = JSON.stringify(rest);
      if (sent.get(v.id) !== s) { upsert.push(v); sent.set(v.id, s); }
    }
    const remove = [...sent.keys()].filter((id) => !seen.has(id));
    for (const id of remove) sent.delete(id);
    // Nothing changed for this viewer and the validity didn't move: stay quiet.
    if (!upsert.length && !remove.length && sub.valid[kind] === snap.valid && !sub.first[kind]) return;
    sub.valid[kind] = snap.valid;
    const full = sub.first[kind];
    sub.first[kind] = false;
    const liveLines = [...new Set(snap.items.map((v) => v.line))];
    const bytes = this.send(sub, kind, { date: snap.date, valid: snap.valid, liveLines, full, upsert, remove });
    this.stats.pushed += bytes;
    this.stats.fullEquivalent += JSON.stringify(snap).length;
  }

  private sendAlerts(sub: Sub) {
    sub.res.write(`event: alerts\ndata: ${this.lastAlerts}\n\n`);
  }

  private send(sub: Sub, event: string, data: unknown): number {
    const s = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    sub.res.write(s);
    return s.length;
  }
}

const hubs = new Map<string, Hub>();
export function hubFor(city: string, make: () => HubSource): Hub {
  let h = hubs.get(city);
  if (!h) { h = new Hub(make()); hubs.set(city, h); }
  return h;
}
export function hubStats() {
  return [...hubs].map(([c, h]) => ({ city: c, ...h.stats }));
}
