import { Image } from "expo-image";
import { Redirect, router } from "expo-router";
import { useEffect } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useContentWidth } from "@/components/game/layout";
import { Body, Caption, Display, DISPLAY, PrimaryButton, QuietButton } from "@/components/game/ui";
import { PAPER } from "@/lib/game/doodles";
import { formatPoints, HINT_COST, hintBlocked } from "@/lib/game/rules";
import { hintPicture, useGame } from "@/lib/game/store";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";

/** The hint sheet over the artist's canvas: the price first, then the library's reference picture. */
export default function HintScreen() {
  const { game, round, you, buyHint } = useGame();
  const insets = useSafeAreaInsets();
  const width = useContentWidth();
  const drawing = game?.phase === "draw";

  useEffect(() => {
    // Time ran out with the sheet open: the drawing went in, so the sheet closes.
    if (game && !drawing && router.canGoBack()) router.back();
  }, [game, drawing]);

  if (!game || !round || !you) return <Redirect href="/" />;
  if (!drawing) return null;

  const total = game.totals[you.id] ?? 0;
  const bought = round.hints.includes(you.id);
  const blocked = hintBlocked({ isJudge: round.judgeIds.includes(you.id), total, boughtThisRound: bought });
  const size = Math.min(width, 360);
  const close = () => router.back();

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[readable, { paddingHorizontal: 20, paddingTop: 16, paddingBottom: insets.bottom + 20 }]}
    >
      {bought ? (
        <View className="gap-item">
          <Display size={28}>{round.prompt}</Display>
          <View className="items-center">
            <Image
              source={hintPicture(round.promptId)}
              style={{ width: size, height: size, borderRadius: 18, backgroundColor: PAPER }}
              contentFit="contain"
              transition={150}
              accessibilityLabel={`Reference picture for ${round.prompt}`}
            />
          </View>
          <Caption>{`A reference picture from the game's library, never another player's drawing. ${HINT_COST} points spent; you now have ${formatPoints(total)}.`}</Caption>
          <PrimaryButton label="Back to my drawing" onPress={close} />
        </View>
      ) : !hintPicture(round.promptId) ? (
        <View className="gap-item">
          <Display size={28}>No hint for this one</Display>
          <Body className="text-muted-foreground">There is no reference picture for this prompt. No points were spent.</Body>
          <PrimaryButton label="Back to my drawing" onPress={close} />
        </View>
      ) : blocked === "judge" ? (
        <View className="gap-item">
          <Display size={28}>Hints are for artists</Display>
          <Body className="text-muted-foreground">Judges can't buy hints.</Body>
          <PrimaryButton label="Close" onPress={close} />
        </View>
      ) : blocked === "points" ? (
        <View className="gap-item">
          <Display size={28}>Not enough points yet</Display>
          <Body className="text-muted-foreground">{`A hint costs ${HINT_COST} points and you have ${formatPoints(total)}. You earn points from your place in each round.`}</Body>
          <PrimaryButton label="Back to my drawing" onPress={close} />
        </View>
      ) : (
        <View className="gap-item">
          <Display size={28}>See a reference picture?</Display>
          <Body className="text-muted-foreground">{`A picture of “${round.prompt}” to draw from. The timer keeps running.`}</Body>
          <View className="flex-row items-center rounded-card bg-secondary p-inset">
            <View className="flex-1">
              <Text className="text-[15px] text-muted-foreground">Cost</Text>
              <Text className="text-foreground" style={{ fontFamily: DISPLAY, fontSize: 26, lineHeight: 32 }}>{`${HINT_COST} points`}</Text>
            </View>
            <View className="items-end">
              <Text className="text-[15px] text-muted-foreground">Your total</Text>
              <Text className="text-[17px] font-semibold text-foreground">{`${formatPoints(total)} → ${formatPoints(total - HINT_COST)}`}</Text>
            </View>
          </View>
          <Caption>The points come off your total right away and can't be refunded. One hint per round in this prototype; whether you can buy more is still undecided.</Caption>
          <PrimaryButton
            label={`Spend ${HINT_COST} points`}
            onPress={() => {
              success();
              buyHint();
            }}
          />
          <QuietButton label="Not now" onPress={close} />
        </View>
      )}
    </ScrollView>
  );
}
