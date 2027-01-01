import { Redirect } from "expo-router";

import { DrawPhase, SubmittedPhase } from "@/components/game/Draw";
import { JudgingPhase } from "@/components/game/Judging";
import { ResultsPhase } from "@/components/game/Results";
import { RolesPhase } from "@/components/game/Roles";
import { FinalPhase, LeaderboardPhase } from "@/components/game/Standings";
import { useGame } from "@/lib/game/store";

export default function PlayScreen() {
  const { game, round } = useGame();
  if (!game) return <Redirect href="/" />;
  if (game.phase === "lobby") return <Redirect href={game.online ? "/online" : "/online"} />;
  // Keyed by round so each round's screens start fresh.
  const key = `${game.session}-${round?.number}`;
  switch (game.phase) {
    case "roles":
      return <RolesPhase key={key} />;
    case "draw":
      return <DrawPhase key={key} />;
    case "submitted":
      return <SubmittedPhase key={key} />;
    case "judging":
      return <JudgingPhase key={key} />;
    case "results":
      return <ResultsPhase key={key} />;
    case "leaderboard":
      return <LeaderboardPhase key={key} />;
    default:
      return <FinalPhase />;
  }
}
