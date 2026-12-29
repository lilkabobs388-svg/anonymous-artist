import { expect, test } from "bun:test";

import { drawJudges, hintBlocked, HINT_COST, judgeOptionAllowed, MAX_PLAYERS, pointsForPosition, rankPlayers, scoreRound } from "./rules";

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

test("3 judges is unavailable with 4 players; both options work from 5 to 10", () => {
  expect(judgeOptionAllowed(4, 2)).toBe(true);
  expect(judgeOptionAllowed(4, 3)).toBe(false);
  for (let players = 5; players <= MAX_PLAYERS; players++) {
    expect(judgeOptionAllowed(players, 2)).toBe(true);
    expect(judgeOptionAllowed(players, 3)).toBe(true);
  }
  expect(MAX_PLAYERS).toBe(10);
});

test("the draw picks the asked number of different judges from the room", () => {
  const seats = ["a", "b", "c", "d", "e", "f"];
  for (const judges of [2, 3]) {
    for (let i = 0; i < 50; i++) {
      const picked = drawJudges(seats, judges, Math.random);
      expect(picked.length).toBe(judges);
      expect(new Set(picked).size).toBe(judges);
      expect(picked.every((id) => seats.includes(id))).toBe(true);
    }
  }
});

test("a hint costs 5 points and needs at least 5; judges can never buy one", () => {
  expect(HINT_COST).toBe(5);
  expect(hintBlocked({ isJudge: false, total: 5, boughtThisRound: false })).toBeNull();
  expect(hintBlocked({ isJudge: false, total: 4.5, boughtThisRound: false })).toBe("points");
  expect(hintBlocked({ isJudge: false, total: 0, boughtThisRound: false })).toBe("points");
  expect(hintBlocked({ isJudge: true, total: 40, boughtThisRound: false })).toBe("judge");
});

test("equal totals share a rank", () => {
  const ranks = rankPlayers(["a", "b", "c"], { a: 20, b: 35, c: 20 });
  expect(ranks.map((r) => [r.id, r.rank])).toEqual([["b", 1], ["a", 2], ["c", 2]]);
});
