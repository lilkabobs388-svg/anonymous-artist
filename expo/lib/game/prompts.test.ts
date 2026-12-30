import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { join } from "node:path";

import { seeded } from "./doodles";
import sketches from "./sketches.gen.json";
import { CATEGORIES, DIFFICULTIES, pickPrompts, PROMPTS } from "./prompts";

test("the library has at least 100 prompts, each with a category and a difficulty", () => {
  expect(PROMPTS.length).toBeGreaterThanOrEqual(100);
  expect(new Set(PROMPTS.map((p) => p.id)).size).toBe(PROMPTS.length);
  for (const p of PROMPTS) {
    expect(CATEGORIES).toContain(p.category);
    expect(DIFFICULTIES).toContain(p.difficulty);
  }
});

test("games of 5, 7 and 10 rounds get that many different prompts", () => {
  for (const rounds of [5, 7, 10]) {
    const picked = pickPrompts({ category: "Mix", difficulty: "Mix" }, rounds, seeded(rounds));
    expect(picked.length).toBe(rounds);
    expect(new Set(picked.map((p) => p.id)).size).toBe(rounds);
  }
});

test("a chosen category and difficulty are respected, and a long game tops up from the same category", () => {
  for (const category of CATEGORIES) {
    const all = pickPrompts({ category, difficulty: "Mix" }, 10, seeded(1));
    expect(all.every((p) => p.category === category)).toBe(true);
    const easy = pickPrompts({ category, difficulty: "Easy" }, 5, seeded(2));
    expect(easy.every((p) => p.category === category && p.difficulty === "Easy")).toBe(true);
    const long = pickPrompts({ category, difficulty: "Hard" }, 10, seeded(3));
    expect(long.every((p) => p.category === category)).toBe(true);
    expect(long.filter((p) => p.difficulty === "Hard").length).toBe(6);
  }
  const hard = pickPrompts({ category: "Mix", difficulty: "Hard" }, 10, seeded(4));
  expect(hard.every((p) => p.difficulty === "Hard")).toBe(true);
});

test("every prompt has a hint picture and a sample sketch", () => {
  const missing = PROMPTS.filter((p) => !existsSync(join(import.meta.dir, "../../assets/hints", `${p.id}.webp`)) || !(sketches as Record<string, number[][]>)[p.id]?.length);
  expect(missing.map((p) => p.id)).toEqual([]);
});
