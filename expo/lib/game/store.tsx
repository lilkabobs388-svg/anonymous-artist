import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

import { doodle, hash, PROMPTS, seeded, type Stroke } from "./doodles";
import { pickJudges, scoreRound } from "./rules";

export type Player = { id: string; name: string; isHost: boolean; isYou: boolean; color: string };
export type Settings = { rounds: number; judges: number; drawSeconds: number };
export type Entry = {
  artistId: string;
  /** Neutral tag shown while judging; shuffled, so it says nothing about who drew it or when. */
  label: string;
  strokes: Stroke[];
  ratings: Record<string, number>;
  average: number;
  place: number;
  points: number;
};
export type Round = { number: number; promptIndex: number; prompt: string; judgeIds: string[]; artistIds: string[]; entries: Entry[]; deadline: number };
export type Phase = "lobby" | "roles" | "draw" | "submitted" | "judging" | "results" | "leaderboard" | "final";
export type Game = {
  code: string;
  session: number;
  players: Player[];
  /** Simulated friends still on their way into the room. */
  bench: Player[];
  settings: Settings;
  phase: Phase;
  rounds: Round[];
  totals: Record<string, number>;
  previousTotals: Record<string, number>;
  judgeCounts: Record<string, number>;
};

export const DEFAULT_SETTINGS: Settings = { rounds: 5, judges: 2, drawSeconds: 90 };
export const SAMPLE_ROOM = "DRAW";
export const ROUND_CHOICES = [3, 4, 5];
export const JUDGE_CHOICES = [2, 3];
export const TIME_CHOICES = [30, 60, 90, 120];

// One hue family per seat at a shared lightness, so no colour outranks another.
const SEAT_COLORS = ["#D4553F", "#2E9A6A", "#8A5FD0", "#C9781E", "#2A93A8", "#CF4F93", "#5E8F23", "#B5568C", "#3F7FD0", "#A8742A", "#4A9E8E", "#9A62B8"];
const FRIENDS = ["Maya", "Theo", "Priya", "Jonah", "Ines", "Kofi", "Lena", "Mateo", "Suki", "Arlo", "Nadia"];

function roomCode(): string {
  const letters = "BCDFGHJKLMNPQRSTVWXZ";
  let code = "";
  for (let i = 0; i < 4; i++) code += letters[Math.floor(Math.random() * letters.length)];
  return code === SAMPLE_ROOM ? "KFTP" : code;
}

function friend(index: number, seat: number, isHost = false): Player {
  return { id: `friend-${index}`, name: FRIENDS[index], isHost, isYou: false, color: SEAT_COLORS[seat % SEAT_COLORS.length] };
}

function shuffled<T>(items: T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function newRound(game: Game, index: number): Round {
  const seats = game.players.map((p) => p.id);
  const judgeIds = pickJudges(seats, game.judgeCounts, game.settings.judges);
  const artistIds = seats.filter((id) => !judgeIds.includes(id));
  const rand = seeded(hash(`${game.code}-${game.session}-${index}`));
  const entries = shuffled(artistIds, rand).map((artistId, i): Entry => {
    const player = game.players.find((p) => p.id === artistId);
    return {
      artistId,
      label: String.fromCharCode(65 + i),
      strokes: player?.isYou ? [] : doodle(index, hash(`${game.code}-${game.session}-${index}-${artistId}`)),
      ratings: {},
      average: 0,
      place: 0,
      points: 0,
    };
  });
  return { number: index + 1, promptIndex: index, prompt: PROMPTS[index % PROMPTS.length], judgeIds, artistIds, entries, deadline: 0 };
}

function closeRound(game: Game): Game {
  const round = game.rounds[game.rounds.length - 1];
  const you = game.players.find((p) => p.isYou);
  const rand = seeded(hash(`${game.code}-${game.session}-${round.number}-ratings`));
  const rated = round.entries.map((entry) => {
    // Simulated judges: a hidden quality per drawing, nudged a little by each judge's taste.
    const quality = entry.strokes.length === 0 ? 1.5 : 5 + rand() * 4.6;
    const ratings: Record<string, number> = {};
    for (const judgeId of round.judgeIds) {
      const own = judgeId === you?.id ? entry.ratings[judgeId] : undefined;
      ratings[judgeId] = own ?? Math.min(10, Math.max(1, Math.round(quality + (rand() - 0.5) * 2.4)));
    }
    const values = Object.values(ratings);
    return { ...entry, ratings, average: values.reduce((a, b) => a + b, 0) / values.length };
  });
  const scored = scoreRound(rated.map((e) => ({ id: e.artistId, average: e.average })));
  const entries = scored.map((s) => {
    const entry = rated.find((e) => e.artistId === s.id) as Entry;
    return { ...entry, place: s.place, points: s.points };
  });
  const totals = { ...game.totals };
  for (const e of entries) totals[e.artistId] = (totals[e.artistId] ?? 0) + e.points;
  const judgeCounts = { ...game.judgeCounts };
  for (const id of round.judgeIds) judgeCounts[id] = (judgeCounts[id] ?? 0) + 1;
  return {
    ...game,
    phase: "results",
    rounds: [...game.rounds.slice(0, -1), { ...round, entries }],
    previousTotals: game.totals,
    totals,
    judgeCounts,
  };
}

type Store = {
  game: Game | null;
  you: Player | undefined;
  round: Round | undefined;
  /** The canvas in progress, kept while the artist steps away from the screen. */
  draft: { current: { key: string; strokes: Stroke[] } };
  createRoom: (name: string, settings: Settings) => void;
  joinRoom: (code: string, name: string) => boolean;
  seatNext: () => void;
  updateSettings: (patch: Partial<Settings>) => void;
  startGame: () => void;
  beginDrawing: () => void;
  submitDrawing: (strokes: Stroke[]) => void;
  artistsDone: () => void;
  rate: (label: string, value: number) => void;
  finishRound: () => void;
  showLeaderboard: () => void;
  nextRound: () => void;
  rematch: () => void;
  leave: () => void;
};

const GameContext = createContext<Store | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [game, setGame] = useState<Game | null>(null);
  const draft = useRef({ key: "", strokes: [] as Stroke[] });
  const update = useCallback((fn: (g: Game) => Game) => setGame((g) => (g ? fn(g) : g)), []);

  const store = useMemo<Store>(() => {
    const you = game?.players.find((p) => p.isYou);
    const round = game?.rounds[game.rounds.length - 1];
    return {
      game,
      you,
      round,
      draft,
      createRoom: (name, settings) =>
        setGame({
          code: roomCode(),
          session: 1,
          players: [{ id: "you", name, isHost: true, isYou: true, color: SEAT_COLORS[0] }],
          bench: [0, 1, 2, 3, 4].map((i) => friend(i, i + 1)),
          settings,
          phase: "lobby",
          rounds: [],
          totals: {},
          previousTotals: {},
          judgeCounts: {},
        }),
      joinRoom: (code, name) => {
        if (code.trim().toUpperCase() !== SAMPLE_ROOM) return false;
        setGame({
          code: SAMPLE_ROOM,
          session: 1,
          players: [
            friend(0, 0, true),
            { id: "you", name, isHost: false, isYou: true, color: SEAT_COLORS[1] },
            friend(1, 2),
            friend(2, 3),
            friend(3, 4),
          ],
          bench: [friend(4, 5)],
          settings: DEFAULT_SETTINGS,
          phase: "lobby",
          rounds: [],
          totals: {},
          previousTotals: {},
          judgeCounts: {},
        });
        return true;
      },
      seatNext: () => update((g) => (g.bench.length ? { ...g, players: [...g.players, g.bench[0]], bench: g.bench.slice(1) } : g)),
      updateSettings: (patch) => update((g) => ({ ...g, settings: { ...g.settings, ...patch } })),
      startGame: () => update((g) => ({ ...g, bench: [], phase: "roles", rounds: [newRound(g, 0)] })),
      beginDrawing: () =>
        update((g) => {
          const current = g.rounds[g.rounds.length - 1];
          const deadline = Date.now() + g.settings.drawSeconds * 1000;
          return { ...g, phase: "draw", rounds: [...g.rounds.slice(0, -1), { ...current, deadline }] };
        }),
      submitDrawing: (strokes) =>
        update((g) => {
          const current = g.rounds[g.rounds.length - 1];
          const entries = current.entries.map((e) => (e.artistId === "you" ? { ...e, strokes } : e));
          return { ...g, phase: "submitted", rounds: [...g.rounds.slice(0, -1), { ...current, entries }] };
        }),
      artistsDone: () => update((g) => (g.phase === "draw" ? { ...g, phase: "judging" } : g)),
      rate: (label, value) =>
        update((g) => {
          const current = g.rounds[g.rounds.length - 1];
          // A judge never rates their own work: judges do not draw in the round they judge.
          if (!current.judgeIds.includes("you")) return g;
          const entries = current.entries.map((e) => (e.label === label && e.artistId !== "you" ? { ...e, ratings: { ...e.ratings, you: value } } : e));
          return { ...g, rounds: [...g.rounds.slice(0, -1), { ...current, entries }] };
        }),
      finishRound: () => update((g) => (g.phase === "submitted" || g.phase === "judging" ? closeRound(g) : g)),
      showLeaderboard: () => update((g) => ({ ...g, phase: "leaderboard" })),
      nextRound: () =>
        update((g) => (g.rounds.length >= g.settings.rounds ? { ...g, phase: "final" } : { ...g, phase: "roles", rounds: [...g.rounds, newRound(g, g.rounds.length)] })),
      rematch: () =>
        update((g) => ({ ...g, session: g.session + 1, phase: "lobby", rounds: [], totals: {}, previousTotals: {}, judgeCounts: {} })),
      leave: () => setGame(null),
    };
  }, [game, update]);

  return <GameContext.Provider value={store}>{children}</GameContext.Provider>;
}

export function useGame(): Store {
  const store = useContext(GameContext);
  if (!store) throw new Error("useGame needs GameProvider");
  return store;
}
