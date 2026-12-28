import { expect, test } from "bun:test";

import { pickJudges, pointsForPosition, rankPlayers, scoreRound } from "./rules";

test("placement points follow the official table, 10th onward earns 1", () => {
  expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(pointsForPosition)).toEqual([20, 17, 15, 13, 11, 9, 7, 5, 3, 1, 1, 1]);
});

test("a tie for first and second gives 18.5 points each", () => {
  const scored = scoreRound([
    { id: "a", average: 8 },
    { id: "b", average: 8 },
    { id: "c", average: 6 },
    { id: "d", average: 5 },
  ]);
  expect(scored.map((s) => [s.id, s.place, s.points])).toEqual([
    ["a", 1, 18.5],
    ["b", 1, 18.5],
    ["c", 3, 15],
    ["d", 4, 13],
  ]);
});

test("judges rotate so turns stay evenly spread", () => {
  for (const [players, judges] of [[6, 2], [4, 2], [7, 3], [12, 3]] as const) {
    const seats = Array.from({ length: players }, (_, i) => `p${i}`);
    const counts: Record<string, number> = {};
    for (let round = 0; round < 10; round++) {
      const picked = pickJudges(seats, counts, judges);
      expect(new Set(picked).size).toBe(judges);
      for (const id of picked) counts[id] = (counts[id] ?? 0) + 1;
      const values = seats.map((id) => counts[id] ?? 0);
      expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1);
    }
  }
});

test("equal totals share a rank", () => {
  const ranks = rankPlayers(["a", "b", "c"], { a: 20, b: 35, c: 20 });
  expect(ranks.map((r) => [r.id, r.rank])).toEqual([["b", 1], ["a", 2], ["c", 2]]);
});
