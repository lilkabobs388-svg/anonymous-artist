import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

import { doodle, hash, seeded, type Stroke } from "./doodles";
import { HINT_PICTURES } from "./hints.gen";
import { pickPrompts, type Category, type Difficulty, type Prompt } from "./prompts";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { supabase } from "@/lib/supabase";

import { useOnline } from "./online";
import { drawJudges, HINT_COST, hintBlocked, judgeOptionAllowed, scoreRound } from "./rules";

export type Player = { id: string; name: string; isHost: boolean; isYou: boolean; color: string };
export type Settings = { rounds: number; judges: number; names?: "own" | "random";
  drawSeconds: number; category: Category | "Mix"; difficulty: Difficulty | "Mix" };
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
export type Round = {
  number: number;
  promptId: string;
  prompt: string;
  category: Category;
  difficulty: Difficulty;
  judgeIds: string[];
  artistIds: string[];
  entries: Entry[];
  deadline: number;
  /** Players who bought the hint this round. */
  hints: string[];
};
export type Phase = "lobby" | "roles" | "draw" | "submitted" | "judging" | "results" | "leaderboard" | "final";
export type Game = {
  code: string;
  session: number;
  players: Player[];
  /** Simulated friends still on their way into the room. */
  bench: Player[];
  settings: Settings;
  phase: Phase;
  /** The judges for this whole game, drawn once when it starts. */
  judgeIds: string[];
  /** One prompt per round, picked when the game starts. */
  prompts: Prompt[];
  rounds: Round[];
  totals: Record<string, number>;
  /** Totals as the current round began, before its hints and points. */
  previousTotals: Record<string, number>;
  /** Set for a real room: the server runs the game, so nothing is simulated. */
  online?: { done: number };
};

export const DEFAULT_SETTINGS: Settings = { rounds: 5, judges: 2, drawSeconds: 90, category: "Mix", difficulty: "Mix" };
/** Prototype only: how many players a test room fills with, the host included. */
export const ROOM_SIZES = [4, 5, 6, 8, 10];
export const DEFAULT_ROOM_SIZE = 6;
export const SAMPLE_ROOM = "DRAW";
export const ROUND_CHOICES = [5, 7, 10];
export const JUDGE_CHOICES = [2, 3];
export const TIME_CHOICES = [30, 60, 90, 120];

// One hue family per seat at a shared lightness, so no colour outranks another.
export const SEAT_COLORS = ["#D4553F", "#2E9A6A", "#8A5FD0", "#C9781E", "#2A93A8", "#CF4F93", "#5E8F23", "#B5568C", "#3F7FD0", "#A8742A", "#4A9E8E", "#9A62B8"];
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
  const judgeIds = game.judgeIds;
  const prompt = game.prompts[index];
  const artistIds = seats.filter((id) => !judgeIds.includes(id));
  const rand = seeded(hash(`${game.code}-${game.session}-${index}`));
  const entries = shuffled(artistIds, rand).map((artistId, i): Entry => {
    const player = game.players.find((p) => p.id === artistId);
    return {
      artistId,
      label: String.fromCharCode(65 + i),
      strokes: player?.isYou ? [] : doodle(prompt.id, hash(`${game.code}-${game.session}-${index}-${artistId}`)),
      ratings: {},
      average: 0,
      place: 0,
      points: 0,
    };
  });
  return { number: index + 1, promptId: prompt.id, prompt: prompt.text, category: prompt.category, difficulty: prompt.difficulty, judgeIds, artistIds, entries, deadline: 0, hints: [] };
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
  return {
    ...game,
    phase: "results",
    rounds: [...game.rounds.slice(0, -1), { ...round, entries }],
    totals,
  };
}

type Store = {
  game: Game | null;
  you: Player | undefined;
  round: Round | undefined;
  /** The canvas in progress, kept while the artist steps away from the screen. */
  draft: { current: { key: string; strokes: Stroke[] } };
  createRoom: (name: string, settings: Settings, roomSize: number) => void;
  joinRoom: (code: string, name: string) => boolean;
  seatNext: () => void;
  updateSettings: (patch: Partial<Settings>) => void;
  startGame: () => void;
  beginDrawing: () => void;
  /** Spends the hint cost from your total and reveals this round's reference picture. */
  buyHint: () => void;
  submitDrawing: (strokes: Stroke[]) => void;
  artistsDone: () => void;
  rate: (label: string, value: number) => void;
  finishRound: () => void;
  showLeaderboard: () => void;
  nextRound: () => void;
  rematch: () => void;
  leave: () => void;
  /** Follow a real room on the server, or stop following it. */
  connect: (code: string, userId: string) => void;
  disconnect: () => void;
  saveDraft: (strokes: Stroke[]) => void;
  sendRatings: () => void;
};

const GameContext = createContext<Store | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [game, setGame] = useState<Game | null>(null);
  const draft = useRef({ key: "", strokes: [] as Stroke[] });
  const update = useCallback((fn: (g: Game) => Game) => setGame((g) => (g ? fn(g) : g)), []);

  const net = useOnline(SEAT_COLORS, draft);

  const local = useMemo<Store>(() => {
    const you = game?.players.find((p) => p.isYou);
    const round = game?.rounds[game.rounds.length - 1];
    return {
      game,
      you,
      round,
      draft,
      createRoom: (name, settings, roomSize) =>
        setGame({
          code: roomCode(),
          session: 1,
          players: [{ id: "you", name, isHost: true, isYou: true, color: SEAT_COLORS[0] }],
          bench: Array.from({ length: roomSize - 1 }, (_, i) => friend(i, i + 1)),
          settings,
          phase: "lobby",
          judgeIds: [],
          prompts: [],
          rounds: [],
          totals: {},
          previousTotals: {},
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
          judgeIds: [],
          prompts: [],
          rounds: [],
          totals: {},
          previousTotals: {},
        });
        return true;
      },
      seatNext: () => update((g) => (g.bench.length ? { ...g, players: [...g.players, g.bench[0]], bench: g.bench.slice(1) } : g)),
      updateSettings: (patch) => update((g) => ({ ...g, settings: { ...g.settings, ...patch } })),
      startGame: () =>
        update((g) => {
          if (g.phase !== "lobby") return g;
          const seats = g.players.map((p) => p.id);
          const judges = judgeOptionAllowed(seats.length, g.settings.judges) ? g.settings.judges : 2;
          // Judges are drawn once here and stay for every round of this game.
          const started = { ...g, bench: [], judgeIds: drawJudges(seats, judges, Math.random), prompts: pickPrompts(g.settings, g.settings.rounds, Math.random) };
          return { ...started, phase: "roles", rounds: [newRound(started, 0)] };
        }),
      buyHint: () =>
        update((g) => {
          const current = g.rounds[g.rounds.length - 1];
          if (g.phase !== "draw" || !current) return g;
          const total = g.totals.you ?? 0;
          // Never charge for a hint that has no picture to show.
          if (!hintPicture(current.promptId)) return g;
          if (hintBlocked({ isJudge: current.judgeIds.includes("you"), total, boughtThisRound: current.hints.includes("you") })) return g;
          return {
            ...g,
            totals: { ...g.totals, you: total - HINT_COST },
            rounds: [...g.rounds.slice(0, -1), { ...current, hints: [...current.hints, "you"] }],
          };
        }),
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
        update((g) => {
          if (g.rounds.length >= g.settings.rounds) return { ...g, phase: "final" };
          // Roles don't change after round one, so later rounds go straight to the prompt.
          const next = { ...newRound(g, g.rounds.length), deadline: Date.now() + g.settings.drawSeconds * 1000 };
          return { ...g, phase: "draw", previousTotals: g.totals, rounds: [...g.rounds, next] };
        }),
      rematch: () =>
        update((g) => ({ ...g, session: g.session + 1, phase: "lobby", judgeIds: [], prompts: [], rounds: [], totals: {}, previousTotals: {} })),
      leave: () => setGame(null),
      connect: net.connect,
      disconnect: net.disconnect,
      saveDraft: () => {},
      sendRatings: () => {},
    };
  }, [game, update, net.connect, net.disconnect]);

  const online = net.game;
  const store: Store = !online
    ? local
    : {
        ...local,
        game: online,
        you: online.players.find((p) => p.isYou),
        round: online.rounds[0],
        startGame: () => net.act("start"),
        beginDrawing: () => net.act("begin"),
        buyHint: () => {
          if (hintPicture(online.rounds[0]?.promptId ?? "")) net.act("hint");
        },
        saveDraft: (strokes) => net.act("draft", strokes),
        submitDrawing: (strokes) => net.act("submit", strokes),
        artistsDone: () => {},
        finishRound: () => {},
        rate: net.rate,
        sendRatings: net.sendRatings,
        showLeaderboard: net.openBoard,
        nextRound: () => net.act("next"),
        rematch: () => net.act("rematch"),
        leave: () => {
          supabase.rpc("leave_room", { p_code: online.code }).then(() => {});
          AsyncStorage.removeItem("online-room").catch(() => {});
          net.disconnect();
        },
      };

  return <GameContext.Provider value={store}>{children}</GameContext.Provider>;
}

export function useGame(): Store {
  const store = useContext(GameContext);
  if (!store) throw new Error("useGame needs GameProvider");
  return store;
}

/** The library's reference picture for a prompt. Never a player's drawing. */
export function hintPicture(promptId: string): number | undefined {
  return HINT_PICTURES[promptId];
}
