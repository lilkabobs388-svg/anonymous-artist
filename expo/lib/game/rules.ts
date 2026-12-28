// Approved gameplay rules. Pure logic: no React, no React Native.

export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 12;

/** Points for 1st to 9th place; 10th onward earns 1. */
export const PLACEMENT_POINTS = [20, 17, 15, 13, 11, 9, 7, 5, 3] as const;

export function pointsForPosition(position: number): number {
  return PLACEMENT_POINTS[position - 1] ?? 1;
}

export type Scored = { id: string; average: number; place: number; points: number };

/** Places entries by average rating. Tied entries share a place and the average of the points for the positions they occupy. */
export function scoreRound(entries: { id: string; average: number }[]): Scored[] {
  const sorted = [...entries].sort((a, b) => b.average - a.average);
  const out: Scored[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && Math.abs(sorted[j + 1].average - sorted[i].average) < 1e-9) j++;
    let sum = 0;
    for (let p = i; p <= j; p++) sum += pointsForPosition(p + 1);
    const points = sum / (j - i + 1);
    for (let p = i; p <= j; p++) out.push({ ...sorted[p], place: i + 1, points });
    i = j + 1;
  }
  return out;
}

/**
 * Judges for the next round: the players who have judged least, in seat order, so turns rotate fairly.
 * `seats` is every player in seat order; `counts` is how often each has judged so far.
 */
export function pickJudges(seats: string[], counts: Record<string, number>, judges: number): string[] {
  const n = seats.length;
  const start = (((n - judges) % n) + n) % n;
  return seats
    .map((id, seat) => ({ id, count: counts[id] ?? 0, order: (seat - start + n) % n }))
    .sort((a, b) => a.count - b.count || a.order - b.order)
    .slice(0, judges)
    .map((s) => s.id);
}

export type Standing = { id: string; total: number; rank: number };

/** Standings by cumulative points; equal totals share a rank. */
export function rankPlayers(seats: string[], totals: Record<string, number>): Standing[] {
  const rows = seats.map((id, seat) => ({ id, total: totals[id] ?? 0, seat }));
  rows.sort((a, b) => b.total - a.total || a.seat - b.seat);
  return rows.map((r) => ({ id: r.id, total: r.total, rank: 1 + rows.filter((o) => o.total > r.total).length }));
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}

export function formatPoints(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}
