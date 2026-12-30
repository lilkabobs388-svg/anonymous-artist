import { Image } from "expo-image";
import { router } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { Body, Caption, Display, Icon, PrimaryButton, QuietButton, Screen, TextButton, Tile } from "@/components/game/ui";
import { useGame } from "@/lib/game/store";
import { useThemeColors } from "@/lib/theme";

const STEPS = [
  "Everyone gets the same prompt and draws on their own phone.",
  "Judges rate each drawing from 1 to 10 without knowing who made it.",
  "The artists are revealed, points add up, and the top three win.",
];

export default function HomeScreen() {
  const { game } = useGame();
  const c = useThemeColors();

  return (
    <Screen
      footer={
        <>
          <PrimaryButton label="Create a room" onPress={() => router.push("/create")} />
          <QuietButton label="Join with a code" onPress={() => router.push("/join")} />
          <TextButton label="Play online (beta)" onPress={() => router.push("/online")} />
        </>
      }
    >
      <View className="items-center">
        <Image source={require("../assets/home-art.png")} style={{ width: 232, height: 232 }} contentFit="contain" accessibilityLabel="A blank canvas on an easel wearing a disguise" />
      </View>
      <Display size={52}>{"Anonymous\nArtist"}</Display>
      <Body className="mt-stack text-muted-foreground">A private drawing contest for 4 to 10 friends. Draw in secret, get judged blind.</Body>

      {game ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(game.phase === "lobby" ? "/lobby" : "/play")}
          className="mt-group min-h-[60px] flex-row items-center gap-item rounded-card bg-secondary px-inset active:opacity-70"
        >
          <View className="flex-1">
            <Text className="text-[17px] font-semibold text-foreground">{`Back to room ${game.code}`}</Text>
            <Caption>{game.phase === "lobby" ? "Your friends are in the lobby" : "Your game is still going"}</Caption>
          </View>
          <Icon name="chevron.right" size={18} color={c.primary} />
        </Pressable>
      ) : null}

      <View className="mt-group gap-inset">
        {STEPS.map((step, i) => (
          <View key={step} className="flex-row items-center gap-item">
            <Tile char={String(i + 1)} size={34} tilt={i % 2 ? 3 : -3} />
            <Body className="flex-1">{step}</Body>
          </View>
        ))}
      </View>

      <View className="mt-inset items-start">
        <TextButton label="Rules still being decided" onPress={() => router.push("/questions")} />
      </View>
    </Screen>
  );
}
