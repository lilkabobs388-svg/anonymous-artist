import { View } from "react-native";

import { Body, Caption, Display, Screen } from "@/components/game/ui";

const QUESTIONS = [
  ["An artist has no drawing when the timer ends", "The empty canvas is entered as it is and says so."],
  ["A judge disconnects or doesn't finish judging", "Not shown: simulated judges always finish."],
  ["The host leaves for good", "Not shown: the host stays for the whole game."],
  ["Whether an artist can buy more than one hint in a round", "One hint per round: once bought, the reference picture can be reopened for free."],
  ["Whether judges earn points", "Judges are fixed for the whole game, score nothing and are listed beside the leaderboard rather than ranked."],
  ["A game is longer than the prompts matching the host's category and difficulty", "Topped up from the same category, then the rest of the library; the setup screen says how many."],
  ["Whether spectators can join a game in progress", "Not shown: nobody joins after the game starts."],
  ["Only one eligible drawing is submitted", "Not shown: every game has at least 2 artists and simulated artists always submit."],
  ["A player leaves during a round", "Not shown: simulated players stay to the end."],
];

export default function QuestionsScreen() {
  return (
    <Screen underHeader>
      <Display size={38}>Open questions</Display>
      <Caption className="mt-inline">These rules are still undecided. Here is what this prototype does in the meantime; none of it is a decision.</Caption>
      <View className="mt-group">
        {QUESTIONS.map(([question, handling], i) => (
          <View key={question} className={`gap-inline border-border py-item ${i < QUESTIONS.length - 1 ? "border-b-hairline" : ""}`}>
            <Body className="font-semibold">{question}</Body>
            <Caption>{handling}</Caption>
          </View>
        ))}
      </View>
    </Screen>
  );
}
