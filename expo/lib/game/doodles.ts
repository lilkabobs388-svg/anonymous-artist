import sketches from "./sketches.gen.json";

// Simulated players' drawings: strokes in the same 0–1000 square the real canvas records, so every drawing
// in the game is drawn by one renderer.

export type Stroke = { color: string; width: number; points: number[] };

export const INK = "#14163A";
export const MARKERS = {
  ink: INK,
  red: "#E5484D",
  orange: "#F2812A",
  yellow: "#F5C400",
  green: "#2FA36B",
  blue: "#2B6FE0",
  purple: "#8B5CF6",
} as const;
export const PAPER = "#FFFFFF";

export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const COLORS = Object.values(MARKERS);
const SKETCHES = sketches as Record<string, number[][]>;

/**
 * A simulated player's drawing for a prompt; the same seed always draws the same picture.
 * Each library prompt has one traced sample sketch (longest lines first). Every simulated artist redraws it
 * their own way: size, place, shaky hand, pens, and how much detail they got round to.
 */
export function doodle(promptId: string, seed: number): Stroke[] {
  const source = SKETCHES[promptId] ?? [];
  const rand = seeded(seed);
  const scale = 0.66 + rand() * 0.3;
  const dx = (rand() - 0.5) * 90;
  const dy = (rand() - 0.5) * 70;
  const mirror = rand() < 0.4 ? -1 : 1;
  const wobble = 2 + rand() * 9;
  const bend = rand() * 26;
  const phase = rand() * 6.28;
  const width = 9 + rand() * 11;
  const kept = Math.max(3, Math.round(source.length * (0.45 + rand() * 0.55)));
  const outline = [MARKERS.ink, MARKERS.ink, MARKERS.ink, MARKERS.blue, MARKERS.purple][Math.floor(rand() * 5)];
  const onePen = rand() < 0.3;
  const shift = Math.floor(rand() * 6);
  const clamp = (v: number) => Math.round(Math.min(985, Math.max(15, v)));
  return source.slice(0, kept).map(([pen, ...flat]) => {
    const points: number[] = [];
    for (let i = 0; i < flat.length; i += 2) {
      const x = 500 + (flat[i] - 500) * scale * mirror + Math.sin(flat[i + 1] / 140 + phase) * bend;
      const y = 500 + (flat[i + 1] - 500) * scale + Math.cos(flat[i] / 160 + phase) * bend * 0.7;
      points.push(clamp(x + dx + (rand() - 0.5) * 2 * wobble), clamp(y + dy + (rand() - 0.5) * 2 * wobble));
    }
    return { color: pen === 0 || onePen ? outline : COLORS[1 + ((pen - 1 + shift) % 6)], width, points };
  });
}
