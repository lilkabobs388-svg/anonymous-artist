// Approved gameplay rules. Pure logic: no React, no React Native.

export const MIN_PLAYERS = 4;
export const MAX_PLAYERS = 10;
export const MIN_ARTISTS = 2;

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

/** A judge count is allowed only if it leaves at least two artists. */
export function judgeOptionAllowed(players: number, judges: number): boolean {
  return players - judges >= MIN_ARTISTS;
}

/**
 * The judges for a whole game, drawn by chance once when it starts. They stay the same every round;
 * a new game or rematch draws again.
 */
export function drawJudges(seats: string[], judges: number, rand: () => number): string[] {
  const pool = [...seats];
  const picked: string[] = [];
  while (picked.length < judges && pool.length > 0) picked.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return picked;
}

export const HINT_COST = 5;

/** Why a player can't buy a hint right now, or null when they can. One hint per round is a stand-in, not a decision. */
export function hintBlocked(p: { isJudge: boolean; total: number; boughtThisRound: boolean }): "judge" | "bought" | "points" | null {
  if (p.isJudge) return "judge";
  if (p.boughtThisRound) return "bought";
  if (p.total < HINT_COST) return "points";
  return null;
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
