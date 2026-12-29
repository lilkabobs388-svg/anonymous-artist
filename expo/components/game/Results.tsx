import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";

import { formatPoints, ordinal } from "@/lib/game/rules";
import { useGame, type Entry, type Player } from "@/lib/game/store";
import { impact, success } from "@/lib/haptics";

import { DrawingView } from "./Canvas";
import { useContentWidth } from "./layout";
import { Avatar, Caption, DISPLAY, Display, EntryTag, PlayHeader, PrimaryButton, Screen } from "./ui";

function Who({ entry, artist, shown }: { entry: Entry; artist?: Player; shown: boolean }) {
  if (!shown || !artist) {
    return (
      <View className="min-h-[40px] justify-center">
        <EntryTag label={entry.label} />
      </View>
    );
  }
  return (
    <Animated.View entering={ZoomIn.duration(280)}>
      <View className="min-h-[40px] flex-row items-center gap-stack">
        <Avatar player={artist} size={32} />
        <Text className="flex-1 text-[17px] font-bold text-foreground" numberOfLines={1}>
          {artist.isYou ? `${artist.name} (you)` : artist.name}
        </Text>
      </View>
    </Animated.View>
  );
}

function Score({ entry }: { entry: Entry }) {
  const ratings = Object.values(entry.ratings);
  return (
    <Caption>{`${entry.average.toFixed(1)} average from ratings of ${ratings.slice(0, -1).join(", ")} and ${ratings[ratings.length - 1]}`}</Caption>
  );
}

function Points({ entry, size = 28 }: { entry: Entry; size?: number }) {
  return (
    <Text className="text-primary" style={{ fontFamily: DISPLAY, fontSize: size, lineHeight: size * 1.2 }}>
      {`+${formatPoints(entry.points)}`}
    </Text>
  );
}

export function ResultsPhase() {
  const { game, round, showLeaderboard } = useGame();
  const width = useContentWidth();
  const [started, setStarted] = useState(false);
  const [revealed, setRevealed] = useState(0);
  const count = round?.entries.length ?? 0;

  useEffect(() => {
    if (!started || revealed >= count) return;
    // Names are stamped on from last place up, the winner last.
    const t = setTimeout(() => {
      if (revealed + 1 >= count) success();
      else impact();
      setRevealed((n) => n + 1);
    }, 850);
    return () => clearTimeout(t);
  }, [started, revealed, count]);

  if (!game || !round) return null;
  const artist = (id: string) => game.players.find((p) => p.id === id);
  const shown = (index: number) => index >= count - revealed;
  const done = revealed >= count;
  const [winner, ...rest] = round.entries;
  const judges = game.players.filter((p) => round.judgeIds.includes(p.id)).map((p) => p.name);

  return (
    <Screen
      footer={
        done ? (
          <PrimaryButton label="See the leaderboard" onPress={showLeaderboard} />
        ) : (
          <PrimaryButton
            label={started ? "Revealing…" : "Reveal the artists"}
            disabled={started}
            onPress={() => {
              impact();
              setStarted(true);
            }}
          />
        )
      }
    >
      <PlayHeader label={`Round ${round.number} of ${game.settings.rounds}`} />
      <Display size={38}>{done ? "The artists, revealed" : "Judging is done"}</Display>
      <Caption className="mt-inline">{round.prompt}</Caption>

      {winner ? (
        <View className="mt-group gap-item">
          <DrawingView strokes={winner.strokes} size={width} radius={22} label={`${ordinal(winner.place)} place drawing`} />
          <View className="flex-row items-center gap-item">
            <Display size={34}>{ordinal(winner.place)}</Display>
            <View className="flex-1">
              <Who entry={winner} artist={artist(winner.artistId)} shown={shown(0)} />
            </View>
            <Points entry={winner} size={34} />
          </View>
          <Score entry={winner} />
        </View>
      ) : null}

      <View className="mt-group">
        {rest.map((entry, i) => (
          <View key={entry.label} className={`flex-row items-center gap-item border-border py-item ${i < rest.length - 1 ? "border-b-hairline" : ""}`}>
            <DrawingView strokes={entry.strokes} size={92} radius={12} label={`${ordinal(entry.place)} place drawing`} />
            <View className="flex-1 gap-inline">
              <View className="flex-row items-center gap-stack">
                <Display size={22}>{ordinal(entry.place)}</Display>
                <View className="flex-1">
                  <Who entry={entry} artist={artist(entry.artistId)} shown={shown(i + 1)} />
                </View>
                <Points entry={entry} size={22} />
              </View>
              <Score entry={entry} />
            </View>
          </View>
        ))}
      </View>

      <Caption className="mt-item">{`${judges.join(", ")} judge every round of this game. Whether judges earn points is still undecided, so they score nothing here.`}</Caption>
    </Screen>
  );
}
