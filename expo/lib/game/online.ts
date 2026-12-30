// Turns the server's view of a room into the same Game shape the screens already use. You are always "you".
import { useCallback, useEffect, useRef, useState } from "react";

import { supabase } from "@/lib/supabase";

import type { Stroke } from "./doodles";
import { promptById } from "./prompts";
import type { Game, Phase } from "./store";

export function useOnline(colors: string[], draft: { current: { key: string; strokes: Stroke[] } }) {
  const [code, setCode] = useState<string | null>(null);
  const [me, setMe] = useState("");
  const [state, setState] = useState<any>(null);
  const [board, setBoard] = useState(""); // round whose leaderboard is open
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const clock = useRef({ key: "", deadline: 0 });

  const refresh = useCallback(async () => {
    if (!code) return;
    const { data } = await supabase.rpc("get_state", { p_code: code });
    if (!data) return;
    const key = `${data.game_no}-${data.round}-${data.phase}`;
    if (clock.current.key !== key) {
      clock.current = { key, deadline: Date.now() + data.ms_left };
      if (data.phase !== "judging") setRatings({});
    }
    setState(data);
  }, [code]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 2000);
    return () => clearInterval(timer);
  }, [refresh]);

  const act = useCallback(
    async (action: string, payload: unknown = {}) => {
      await supabase.rpc("act", { p_code: code, p_action: action, p_data: payload });
      await refresh();
    },
    [code, refresh],
  );

  let game: Game | null = null;
  if (code && state) {
    const you = (id: string) => (id === me ? "you" : id);
    const keys = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [you(k), v]));
    const prompt = promptById(state.prompt_id);
    const judgeIds: string[] = state.judges.map(you);
    const roundKey = `${state.game_no}-${state.round}`;
    const entries = state.entries.map((e: any) => ({ ...e, artistId: you(e.artist), ratings: { ...keys(e.ratings), ...(ratings[e.label] ? { you: ratings[e.label] } : {}) } }));
    const mine = entries.find((e: any) => e.artistId === "you");
    // After a refresh, the canvas picks up the last saved strokes.
    const canvas = `${code}-${state.game_no}-${state.round}`;
    if (mine && draft.current.key !== canvas) draft.current = { key: canvas, strokes: mine.strokes };

    let phase: Phase = state.phase;
    if (phase === "draw" && mine?.submitted) phase = "submitted";
    if (phase === "judging" && !judgeIds.includes("you")) phase = "submitted";
    if (phase === "results" && board === roundKey) phase = "leaderboard";

    game = {
      code,
      session: state.game_no,
      players: state.roster.map((p: any, i: number) => ({ id: you(p.id), name: p.name, isHost: p.id === state.host_id, isYou: p.id === me, color: colors[i % colors.length] })),
      bench: [],
      settings: state.settings,
      phase,
      judgeIds,
      prompts: [],
      rounds: prompt
        ? [{ number: state.round, promptId: prompt.id, prompt: prompt.text, category: prompt.category, difficulty: prompt.difficulty, judgeIds, artistIds: state.roster.map((p: any) => you(p.id)).filter((id: string) => !judgeIds.includes(id)), entries, deadline: clock.current.deadline, hints: state.hints.map(you) }]
        : [],
      totals: keys<number>(state.totals),
      previousTotals: keys<number>(state.prev_totals),
      online: { done: state.done },
    };
  }

  return {
    game,
    act,
    connect: useCallback((room: string, user: string) => {
      setMe(user);
      setCode(room);
    }, []),
    disconnect: useCallback(() => {
      setCode(null);
      setState(null);
    }, []),
    openBoard: () => setBoard(`${state.game_no}-${state.round}`),
    rate: (label: string, value: number) => setRatings((r) => ({ ...r, [label]: value })),
    sendRatings: () => act("rate", ratings),
  };
}
