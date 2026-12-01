/**
 * Japanese public holidays (algorithmic, 2000–2099) and service-day helpers.
 * Rules: fixed days, Happy Monday days, equinoxes, substitute holidays
 * (a holiday on Sunday moves to the next non-holiday) and "sandwiched" days.
 */
const key = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const cache = new Map<number, Set<string>>();

function nthMonday(y: number, m: number, n: number): number {
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  return 1 + ((8 - first) % 7) + (n - 1) * 7;
}

export function holidays(y: number): Set<string> {
  const hit = cache.get(y);
  if (hit) return hit;
  const base: [number, number][] = [
    [1, 1], [2, 11], [2, 23], [4, 29], [5, 3], [5, 4], [5, 5], [8, 11], [11, 3], [11, 23],
    [1, nthMonday(y, 1, 2)], [7, nthMonday(y, 7, 3)], [9, nthMonday(y, 9, 3)], [10, nthMonday(y, 10, 2)],
    [3, Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4))],
    [9, Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4))],
  ];
  const set = new Set(base.map(([m, d]) => key(y, m, d)));
  const dow = (m: number, d: number) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  // Substitute holidays
  for (const [m, d] of base) {
    if (dow(m, d) !== 0) continue;
    const t = new Date(Date.UTC(y, m - 1, d + 1));
    while (set.has(key(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()))) t.setUTCDate(t.getUTCDate() + 1);
    set.add(key(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()));
  }
  // Citizens' holiday: a weekday between two holidays
  for (const k of [...set]) {
    const [, m, d] = k.split('-').map(Number);
    const mid = new Date(Date.UTC(y, m - 1, d + 1)), after = new Date(Date.UTC(y, m - 1, d + 2));
    const mk = key(y, mid.getUTCMonth() + 1, mid.getUTCDate()), ak = key(y, after.getUTCMonth() + 1, after.getUTCDate());
    if (!set.has(mk) && set.has(ak) && mid.getUTCDay() !== 0) set.add(mk);
  }
  cache.set(y, set);
  return set;
}

/** Current wall-clock parts in a time zone. */
export function zonedNow(tz: string, now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((p) => [p.type, p.value]));
  return { y: +parts.year, m: +parts.month, d: +parts.day, hh: +parts.hour, mm: +parts.minute, ss: +parts.second };
}

export type DayType = 'weekday' | 'saturday' | 'holiday';

/**
 * Railways run on a "service day" that ends around 03:00, so a train at
 * 00:20 belongs to the previous day's timetable.
 */
export function serviceDay(tz: string, now = new Date()) {
  const z = zonedNow(tz, now);
  let minutes = z.hh * 60 + z.mm + z.ss / 60;
  const date = new Date(Date.UTC(z.y, z.m - 1, z.d));
  if (z.hh < 3) { date.setUTCDate(date.getUTCDate() - 1); minutes += 24 * 60; }
  const y = date.getUTCFullYear(), m = date.getUTCMonth() + 1, d = date.getUTCDate();
  const dow = date.getUTCDay();
  const type: DayType = holidays(y).has(key(y, m, d)) || dow === 0 ? 'holiday' : dow === 6 ? 'saturday' : 'weekday';
  return { date: key(y, m, d), type, minutes };
}
