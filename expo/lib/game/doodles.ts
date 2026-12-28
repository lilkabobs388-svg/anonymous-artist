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

export const PROMPTS = [
  "A cat in a party hat",
  "A rocket blasting off",
  "A haunted house",
  "A fish riding a bicycle",
  "The world's tallest sandwich",
] as const;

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

type P = [number, number];

class Pen {
  strokes: Stroke[] = [];
  constructor(
    private rand: () => number,
    private wobble: number,
    private scale: number,
    private dx: number,
    private dy: number,
    readonly w: number,
  ) {}

  add(color: string, width: number, pts: P[]) {
    const points: number[] = [];
    for (const [x, y] of pts) {
      const jx = (this.rand() - 0.5) * 2 * this.wobble;
      const jy = (this.rand() - 0.5) * 2 * this.wobble;
      points.push(
        Math.round(Math.min(985, Math.max(15, 500 + (x - 500) * this.scale + this.dx + jx))),
        Math.round(Math.min(985, Math.max(15, 500 + (y - 500) * this.scale + this.dy + jy))),
      );
    }
    this.strokes.push({ color, width: width * this.scale, points });
  }

  line(color: string, x1: number, y1: number, x2: number, y2: number, width = this.w) {
    const pts: P[] = [];
    for (let i = 0; i <= 5; i++) pts.push([x1 + ((x2 - x1) * i) / 5, y1 + ((y2 - y1) * i) / 5]);
    this.add(color, width, pts);
  }

  poly(color: string, corners: P[], closed = true, width = this.w) {
    const pts: P[] = [];
    const list = closed ? [...corners, corners[0]] : corners;
    for (let i = 0; i < list.length - 1; i++) {
      const [x1, y1] = list[i];
      const [x2, y2] = list[i + 1];
      for (let k = 0; k < 4; k++) pts.push([x1 + ((x2 - x1) * k) / 4, y1 + ((y2 - y1) * k) / 4]);
    }
    pts.push(list[list.length - 1]);
    this.add(color, width, pts);
  }

  ellipse(color: string, cx: number, cy: number, rx: number, ry = rx, from = 0, to = Math.PI * 2 + 0.25, width = this.w) {
    const pts: P[] = [];
    const n = Math.max(8, Math.round((Math.abs(to - from) / (Math.PI * 2)) * 30));
    for (let i = 0; i <= n; i++) {
      const a = from + ((to - from) * i) / n;
      pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
    }
    this.add(color, width, pts);
  }

  dot(color: string, x: number, y: number, width = this.w * 1.8) {
    this.add(color, width, [[x, y], [x + 1, y + 1]]);
  }

  /** A marker scribble filling the shape between `left(y)` and `right(y)`. */
  fill(color: string, top: number, bottom: number, left: (y: number) => number, right: (y: number) => number, width = this.w * 1.6) {
    const pts: P[] = [];
    const step = width * 0.75;
    let flip = false;
    for (let y = top; y <= bottom; y += step) {
      const l = left(y);
      const r = right(y);
      if (r - l < 4) continue;
      pts.push(flip ? [r, y] : [l, y], flip ? [l, y] : [r, y]);
      flip = !flip;
    }
    if (pts.length > 1) this.add(color, width, pts);
  }

  fillEllipse(color: string, cx: number, cy: number, rx: number, ry: number) {
    const half = (y: number) => rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2));
    this.fill(color, cy - ry * 0.85, cy + ry * 0.85, (y) => cx - half(y) * 0.85, (y) => cx + half(y) * 0.85);
  }

  fillRect(color: string, x: number, y: number, w: number, h: number) {
    const inset = this.w * 0.8;
    this.fill(color, y + inset, y + h - inset, () => x + inset, () => x + w - inset);
  }
}

const pick = <T,>(rand: () => number, items: readonly T[]): T => items[Math.floor(rand() * items.length)];
const M = MARKERS;

function cat(p: Pen, r: () => number) {
  const fur = pick(r, [M.orange, M.ink, M.purple, M.ink]);
  const hat = pick(r, [M.red, M.green, M.blue, M.yellow]);
  if (r() > 0.45) {
    p.ellipse(fur, 500, 860, 170, 130, Math.PI, Math.PI * 2);
    p.ellipse(fur, 700, 800, 90, 110, -1.2, 1.4);
  }
  p.ellipse(fur, 500, 580, 215, 185);
  p.poly(fur, [[330, 470], [345, 320], [450, 410]], false);
  p.poly(fur, [[670, 470], [655, 320], [550, 410]], false);
  p.fill(hat, 170, 400, (y) => 500 - ((y - 150) / 250) * 105, (y) => 500 + ((y - 150) / 250) * 105);
  p.poly(M.ink, [[500, 150], [395, 400], [605, 400]]);
  p.dot(pick(r, [M.yellow, M.red, M.purple]), 500, 140, p.w * 3);
  p.dot(M.ink, 425, 555);
  p.dot(M.ink, 575, 555);
  p.dot(M.red, 500, 615, p.w * 1.5);
  p.ellipse(M.ink, 470, 640, 30, 26, 0, Math.PI);
  p.ellipse(M.ink, 530, 640, 30, 26, 0, Math.PI);
  for (const s of [-1, 1]) {
    p.line(M.ink, 500 + s * 95, 620, 500 + s * 260, 585, p.w * 0.6);
    p.line(M.ink, 500 + s * 95, 640, 500 + s * 260, 660, p.w * 0.6);
  }
}

function rocket(p: Pen, r: () => number) {
  const body = pick(r, [M.ink, M.blue, M.purple, M.red]);
  const fin = pick(r, [M.red, M.orange, M.green]);
  const stars = 3 + Math.floor(r() * 5);
  for (let i = 0; i < stars; i++) {
    const x = r() > 0.5 ? 90 + r() * 200 : 710 + r() * 200;
    const y = 90 + r() * 560;
    p.line(M.yellow, x - 22, y, x + 22, y, p.w * 0.7);
    p.line(M.yellow, x, y - 22, x, y + 22, p.w * 0.7);
  }
  p.fill(M.orange, 670, 900, (y) => 425 + ((y - 660) / 240) * 75, (y) => 575 - ((y - 660) / 240) * 75);
  p.fill(M.yellow, 670, 800, (y) => 465 + ((y - 660) / 140) * 35, (y) => 535 - ((y - 660) / 140) * 35, p.w);
  for (const s of [-1, 1]) {
    p.fill(fin, 520, 690, (y) => (s < 0 ? 400 - ((y - 520) / 170) * 95 : 600), (y) => (s < 0 ? 400 : 600 + ((y - 520) / 170) * 95));
    p.poly(body, [[500 + s * 100, 500], [500 + s * 205, 700], [500 + s * 100, 650]], false);
  }
  p.poly(body, [[500, 110], [600, 300], [600, 650], [400, 650], [400, 300]]);
  p.fillEllipse(pick(r, [M.blue, M.yellow, M.green]), 500, 390, 55, 55);
  p.ellipse(body, 500, 390, 62, 62);
  if (r() > 0.5) p.line(body, 400, 300, 600, 300);
  if (r() > 0.5) p.ellipse(body, 500, 540, 30, 30);
}

function house(p: Pen, r: () => number) {
  const wall = pick(r, [M.ink, M.purple, M.ink, M.blue]);
  if (r() > 0.3) {
    p.fillEllipse(M.yellow, 790, 190, 75, 75);
    p.ellipse(M.orange, 790, 190, 80, 80, 0, Math.PI * 2 + 0.2, p.w * 0.7);
  }
  p.line(pick(r, [M.green, M.ink]), 60, 830, 940, 830);
  p.poly(wall, [[300, 450], [700, 450], [700, 830], [300, 830]]);
  p.poly(wall, [[255, 455], [500, 225], [745, 455]], false);
  p.fillRect(M.yellow, 345, 520, 90, 90);
  p.fillRect(M.yellow, 565, 520, 90, 90);
  for (const x of [345, 565]) {
    p.poly(wall, [[x, 520], [x + 90, 520], [x + 90, 610], [x, 610]], true, p.w * 0.7);
    p.line(wall, x + 45, 520, x + 45, 610, p.w * 0.6);
  }
  p.poly(pick(r, [M.red, M.orange, wall]), [[455, 830], [455, 670], [545, 670], [545, 830]], false);
  p.dot(M.ink, 528, 755, p.w);
  if (r() > 0.35) {
    const gx = r() > 0.5 ? 165 : 845;
    p.ellipse(M.blue, gx, 620, 70, 85, Math.PI, Math.PI * 2);
    p.poly(M.blue, [[gx + 70, 620], [gx + 70, 730], [gx + 35, 700], [gx, 735], [gx - 35, 700], [gx - 70, 730], [gx - 70, 620]], false);
    p.dot(M.ink, gx - 25, 610, p.w * 1.3);
    p.dot(M.ink, gx + 25, 610, p.w * 1.3);
  }
  const bats = Math.floor(r() * 4);
  for (let i = 0; i < bats; i++) {
    const x = 120 + r() * 480;
    const y = 110 + r() * 150;
    p.poly(M.ink, [[x - 40, y - 18], [x - 18, y + 8], [x, y - 10], [x + 18, y + 8], [x + 40, y - 18]], false, p.w * 0.7);
  }
}

function fishBike(p: Pen, r: () => number) {
  const fish = pick(r, [M.orange, M.blue, M.green, M.purple, M.red]);
  const frame = pick(r, [M.ink, M.red, M.ink]);
  p.ellipse(M.ink, 290, 730, 135);
  p.ellipse(M.ink, 710, 730, 135);
  if (r() > 0.5) for (const cx of [290, 710]) for (let a = 0; a < 4; a++) p.line(M.ink, cx - Math.cos(a * 0.785) * 125, 730 - Math.sin(a * 0.785) * 125, cx + Math.cos(a * 0.785) * 125, 730 + Math.sin(a * 0.785) * 125, p.w * 0.4);
  p.poly(frame, [[290, 730], [440, 530], [650, 530], [510, 730]]);
  p.line(frame, 440, 530, 510, 730);
  p.line(frame, 650, 530, 710, 730);
  p.poly(frame, [[650, 530], [675, 450], [740, 445]], false);
  p.line(frame, 440, 530, 425, 480);
  p.fillEllipse(fish, 470, 380, 150, 85);
  p.ellipse(M.ink, 470, 380, 158, 92);
  p.poly(M.ink, [[318, 380], [225, 300], [245, 380], [225, 460]]);
  p.dot(M.ink, 560, 355, p.w * 1.5);
  p.ellipse(M.ink, 575, 400, 34, 22, 0.2, 2.4, p.w * 0.7);
  p.poly(M.ink, [[450, 300], [480, 240], [530, 300]], false, p.w * 0.7);
  const bubbles = 2 + Math.floor(r() * 3);
  for (let i = 0; i < bubbles; i++) p.ellipse(M.blue, 690 + r() * 190, 130 + r() * 230, 16 + r() * 22, undefined, 0, Math.PI * 2 + 0.2, p.w * 0.6);
  p.line(pick(r, [M.green, M.ink]), 60, 868, 940, 868);
}

function sandwich(p: Pen, r: () => number) {
  const layers = 5 + Math.floor(r() * 5);
  const h = Math.min(62, 560 / layers);
  const left = 290;
  const width = 420;
  let y = 860;
  p.fillRect(M.orange, left, y - 60, width, 60);
  p.poly(M.ink, [[left, y - 60], [left + width, y - 60], [left + width, y], [left, y]], true, p.w * 0.7);
  y -= 60;
  for (let i = 0; i < layers; i++) {
    const kind = pick(r, ["lettuce", "tomato", "cheese", "meat"] as const);
    const lean = (r() - 0.5) * 50;
    if (kind === "lettuce") {
      const pts: P[] = [];
      for (let k = 0; k <= 12; k++) pts.push([left - 25 + lean + ((width + 50) * k) / 12, y - h / 2 + (k % 2 ? -h / 3 : h / 3)]);
      p.add(M.green, p.w * 1.4, pts);
    } else {
      p.fillRect(kind === "tomato" ? M.red : kind === "cheese" ? M.yellow : M.purple, left + lean - (kind === "cheese" ? 20 : 0), y - h, width + (kind === "cheese" ? 40 : 0), h);
    }
    y -= h;
  }
  p.fill(M.orange, y - 95, y - 8, (yy) => 500 - 210 * Math.sqrt(Math.max(0, 1 - ((y - yy) / 100) ** 2)), (yy) => 500 + 210 * Math.sqrt(Math.max(0, 1 - ((y - yy) / 100) ** 2)));
  p.ellipse(M.ink, 500, y, 215, 100, Math.PI, Math.PI * 2, p.w * 0.7);
  p.line(M.ink, 285, y, 715, y, p.w * 0.7);
  p.line(M.ink, 500, y - 95, 500, y - 185, p.w * 0.6);
  if (r() > 0.5) p.poly(M.red, [[500, y - 185], [575, y - 160], [500, y - 135]], false);
  else p.dot(M.green, 500, y - 190, p.w * 3);
}

const painters = [cat, rocket, house, fishBike, sandwich];

/** A simulated player's drawing for a prompt; the same seed always draws the same picture. */
export function doodle(promptIndex: number, seed: number): Stroke[] {
  const rand = seeded(seed);
  const pen = new Pen(rand, 2 + rand() * 11, 0.78 + rand() * 0.2, (rand() - 0.5) * 70, (rand() - 0.5) * 50, 9 + rand() * 9);
  painters[promptIndex % painters.length](pen, rand);
  return pen.strokes;
}
