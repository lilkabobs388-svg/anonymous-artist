import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

import { useGame } from "@/lib/game/store";
import { success, tick } from "@/lib/haptics";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { DrawingView } from "./Canvas";
import { useContentWidth } from "./layout";
import { Body, Caption, DISPLAY, Display, EntryTag, Icon, PlayHeader, PrimaryButton, RoleBadge, Screen, TextButton } from "./ui";

const SCORES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function JudgingPhase() {
  const { game, round, you, rate, finishRound, sendRatings } = useGame();
  const c = useThemeColors();
  const width = useContentWidth();
  const [open, setOpen] = useState<string | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!sent) return;
    // Simulated: the other judges finish a moment later.
    const t = setTimeout(finishRound, 2600);
    return () => clearTimeout(t);
  }, [sent, finishRound]);

  if (!game || !round || !you) return null;
  const header = <PlayHeader label={`Round ${round.number} of ${game.settings.rounds}`} />;
  // A judge never sees their own work here: judges do not draw in the round they judge.
  const entries = round.entries.filter((e) => e.artistId !== you.id);
  const mine = (label: string) => entries.find((e) => e.label === label)?.ratings[you.id];
  const ratedCount = entries.filter((e) => e.ratings[you.id] !== undefined).length;
  const others = game.players.filter((p) => round.judgeIds.includes(p.id) && !p.isYou).map((p) => p.name);

  if (sent) {
    return (
      <Screen>
        {header}
        <Display size={44}>Ratings sent</Display>
        <Body className="mt-stack text-muted-foreground">Your ratings are sealed. Nobody sees them until every judge is done.</Body>
        <View className="mt-group flex-row items-center gap-item">
          <ActivityIndicator color={c.primary} />
          <Body className="flex-1">{`Waiting for ${others.join(" and ")} to finish judging`}</Body>
        </View>
      </Screen>
    );
  }

  const current = entries.find((e) => e.label === open);
  if (current) {
    const confirm = () => {
      if (picked === null) return;
      tick();
      rate(current.label, picked);
      const next = entries.find((e) => e.label !== current.label && e.ratings[you.id] === undefined);
      setOpen(next ? next.label : null);
      setPicked(null);
    };
    return (
      <Screen footer={<PrimaryButton label={picked === null ? "Pick a rating" : `Confirm ${picked} out of 10`} disabled={picked === null} onPress={confirm} />}>
        {header}
        <View className="mb-item flex-row items-center justify-between">
          <EntryTag label={current.label} size={34} />
          <TextButton
            label="All entries"
            onPress={() => {
              setOpen(null);
              setPicked(null);
            }}
          />
        </View>
        <DrawingView strokes={current.strokes} size={width} radius={20} label={`Entry ${current.label}, artist hidden`} />
        <Caption className="mt-item">{`${round.prompt}. How well does it answer the prompt?`}</Caption>
        <View className="mt-item gap-stack" accessibilityRole="radiogroup" accessibilityLabel="Rating from 1 to 10">
          {[SCORES.slice(0, 5), SCORES.slice(5)].map((row) => (
            <View key={row[0]} className="flex-row gap-stack">
              {row.map((n) => {
                const selected = (picked ?? mine(current.label)) === n;
                return (
                  <Pressable
                    key={n}
                    accessibilityRole="radio"
                    accessibilityLabel={`${n} out of 10`}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      tick();
                      setPicked(n);
                    }}
                    className={cn("min-h-[52px] flex-1 items-center justify-center rounded-control active:opacity-70", selected ? "bg-primary" : "bg-secondary")}
                  >
                    <Text className={cn("text-[20px]", selected ? "text-primary-foreground" : "text-foreground")} style={{ fontFamily: DISPLAY }}>
                      {n}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </Screen>
    );
  }

  const tile = (width - 12) / 2;
  const allRated = ratedCount === entries.length;
  return (
    <Screen
      footer={
        <PrimaryButton
          label={allRated ? "Send my ratings" : `${ratedCount} of ${entries.length} rated`}
          disabled={!allRated}
          onPress={() => {
            success();
            sendRatings();
            setSent(true);
          }}
        />
      }
    >
      {header}
      <View className="gap-item">
        <RoleBadge role="judge" />
        <Display size={38}>{round.prompt}</Display>
        <View className="flex-row items-center gap-stack">
          <Icon name="eye.slash" size={18} color={c.mutedForeground} />
          <Caption className="flex-1">Artists stay hidden, and so do the other judges' ratings.</Caption>
        </View>
      </View>

      <View className="mt-group flex-row flex-wrap" style={{ gap: 12 }}>
        {entries.map((entry) => {
          const rating = entry.ratings[you.id];
          return (
            <Pressable
              key={entry.label}
              accessibilityRole="button"
              accessibilityLabel={`Entry ${entry.label}, ${rating === undefined ? "not rated yet" : `you rated it ${rating}`}`}
              onPress={() => {
                setPicked(null);
                setOpen(entry.label);
              }}
              className="gap-stack active:opacity-80"
              style={{ width: tile }}
            >
              <DrawingView strokes={entry.strokes} size={tile} label={`Entry ${entry.label}`} />
              <View className="min-h-[44px] flex-row items-center justify-between">
                <EntryTag label={entry.label} />
                {rating === undefined ? (
                  <Text className="text-[15px] text-muted-foreground">Rate</Text>
                ) : (
                  <Text className="text-[20px] text-primary" style={{ fontFamily: DISPLAY }}>
                    {rating}
                    <Text className="text-[13px] text-muted-foreground"> /10</Text>
                  </Text>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
