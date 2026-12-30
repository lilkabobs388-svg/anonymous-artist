import { View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { useGame, type Player } from "@/lib/game/store";
import { impact } from "@/lib/haptics";

import { Avatar, Body, Display, InkText, Paper, PlayHeader, PrimaryButton, RoleBadge, Screen } from "./ui";

function Group({ title, players }: { title: string; players: Player[] }) {
  return (
    <View className="gap-item">
      <InkText size={22} display>
        {title}
      </InkText>
      <View className="flex-row flex-wrap gap-item">
        {players.map((p) => (
          <View key={p.id} className="flex-row items-center gap-stack">
            <Avatar player={p} size={36} />
            <InkText>{p.isYou ? `${p.name} (you)` : p.name}</InkText>
          </View>
        ))}
      </View>
    </View>
  );
}

export function RolesPhase() {
  const { game, round, you, beginDrawing } = useGame();
  if (!game || !round || !you) return null;
  const judging = round.judgeIds.includes(you.id);
  const byId = (ids: string[]) => game.players.filter((p) => ids.includes(p.id));

  return (
    <Screen
      footer={
        <PrimaryButton
          disabled={!!game.online && !you.isHost}
          label="See the prompt"
          onPress={() => {
            impact();
            beginDrawing();
          }}
        />
      }
    >
      <PlayHeader label={`Round ${round.number} of ${game.settings.rounds}`} />
      <Animated.View entering={FadeInDown.duration(320)}>
        <View className="gap-item">
        <RoleBadge role={judging ? "judge" : "artist"} />
        <Display size={44}>{judging ? "You're a judge" : "You're an artist"}</Display>
        <Body className="text-muted-foreground">
          {judging
            ? "Judges were drawn at random and stay the same for every round. You'll rate each drawing from 1 to 10 without knowing who made it."
            : "Judges were drawn at random and stay the same for every round. You draw every round, and they won't know which drawing is yours."}
        </Body>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(140).duration(320)}>
        <View className="mt-group gap-item">
        <View className="rounded-card bg-primary p-inset">
          <Group title={`${round.judgeIds.length} judges`} players={byId(round.judgeIds)} />
        </View>
        <Paper>
          <Group title={`${round.artistIds.length} artists`} players={byId(round.artistIds)} />
        </Paper>
        </View>
      </Animated.View>
    </Screen>
  );
}
