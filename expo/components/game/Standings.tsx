import { router } from "expo-router";
import { Text, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { formatPoints, HINT_COST, rankPlayers } from "@/lib/game/rules";
import { useGame, type Player } from "@/lib/game/store";
import { impact } from "@/lib/haptics";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { Avatar, Caption, DISPLAY, Display, Icon, PlayHeader, PrimaryButton, QuietButton, Screen } from "./ui";

export function LeaderboardPhase() {
  const { game, round, you, nextRound } = useGame();
  const c = useThemeColors();
  if (!game || !round || !you) return null;
  // Only artists are ranked: judges are fixed for the game and score nothing in this prototype.
  const seats = game.players.map((p) => p.id).filter((id) => !game.judgeIds.includes(id));
  const judges = game.players.filter((p) => game.judgeIds.includes(p.id));
  const standings = rankPlayers(seats, game.totals);
  const before = rankPlayers(seats, game.previousTotals);
  const last = round.number >= game.settings.rounds;
  const host = game.players.find((p) => p.isHost);

  return (
    <Screen
      footer={
        <>
          <PrimaryButton
            disabled={!!game.online && !you.isHost}
            label={last ? "See the winners" : `Start round ${round.number + 1}`}
            onPress={() => {
              impact();
              nextRound();
            }}
          />
          {!you.isHost && host && !last ? <Caption className="text-center">{`${host.name} starts the next round.`}</Caption> : null}
        </>
      }
    >
      <PlayHeader label={`After round ${round.number} of ${game.settings.rounds}`} />
      <Display size={44}>Leaderboard</Display>

      <View className="mt-group">
        {standings.map((row, i) => {
          const player = game.players.find((p) => p.id === row.id) as Player;
          const earned = round.entries.find((e) => e.artistId === row.id)?.points ?? 0;
          const hint = round.hints.includes(row.id);
          const moved = round.number > 1 ? (before.find((b) => b.id === row.id)?.rank ?? row.rank) - row.rank : 0;
          return (
            <View
              key={row.id}
              accessible
              accessibilityLabel={`${row.rank}. ${player.name}, ${formatPoints(row.total)} points, ${formatPoints(earned)} this round${hint ? `, ${HINT_COST} spent on a hint` : ""}`}
              className={cn("min-h-[64px] flex-row items-center gap-item border-border py-stack", i < standings.length - 1 && "border-b-hairline")}
            >
              <View className="w-[30px]">
                <Display size={22} color={row.rank === 1 ? c.primary : undefined}>
                  {row.rank}
                </Display>
              </View>
              <Avatar player={player} />
              <View className="flex-1">
                <Text className="text-[17px] font-semibold text-foreground" numberOfLines={1}>
                  {player.isYou ? `${player.name} (you)` : player.name}
                </Text>
                <Text className="text-[15px] font-semibold text-primary">
                  {`+${formatPoints(earned)} this round`}
                  {hint ? <Text className="font-normal text-muted-foreground">{`  −${HINT_COST} hint`}</Text> : null}
                </Text>
              </View>
              {moved !== 0 ? (
                <View className="flex-row items-center gap-inline">
                  <Icon name={moved > 0 ? "arrow.up" : "arrow.down"} size={14} color={moved > 0 ? c.primary : c.mutedForeground} />
                  <Text className={cn("text-[15px] font-semibold", moved > 0 ? "text-primary" : "text-muted-foreground")}>{Math.abs(moved)}</Text>
                </View>
              ) : null}
              <Text className="min-w-[52px] text-right text-foreground" style={{ fontFamily: DISPLAY, fontSize: 24, lineHeight: 30, fontVariant: ["tabular-nums"] }}>
                {formatPoints(row.total)}
              </Text>
            </View>
          );
        })}
      </View>

      <JudgeList judges={judges} />
    </Screen>
  );
}

function JudgeList({ judges }: { judges: Player[] }) {
  return (
    <View className="mt-group gap-stack">
      <Caption className="font-semibold">Judges this game</Caption>
      <View className="flex-row flex-wrap gap-item">
        {judges.map((p) => (
          <View key={p.id} className="flex-row items-center gap-stack">
            <Avatar player={p} size={32} />
            <Text className="text-[17px] text-foreground">{p.isYou ? `${p.name} (you)` : p.name}</Text>
          </View>
        ))}
      </View>
      <Caption>Whether judges earn points is still undecided, so they aren't ranked here.</Caption>
    </View>
  );
}

const PODIUM = [
  { index: 1, height: 96, avatar: 56 },
  { index: 0, height: 148, avatar: 72 },
  { index: 2, height: 64, avatar: 56 },
];

export function FinalPhase() {
  const { game, you, rematch, leave } = useGame();
  const c = useThemeColors();
  if (!game || !you) return null;
  const standings = rankPlayers(game.players.map((p) => p.id).filter((id) => !game.judgeIds.includes(id)), game.totals);
  const judges = game.players.filter((p) => game.judgeIds.includes(p.id));
  const player = (id: string) => game.players.find((p) => p.id === id) as Player;
  const host = game.players.find((p) => p.isHost);

  return (
    <Screen
      footer={
        <>
          <PrimaryButton
            disabled={!!game.online && !you.isHost}
            label="Rematch with everyone"
            onPress={() => {
              impact();
              rematch();
              router.replace("/lobby");
            }}
          />
          <QuietButton
            label="Leave the room"
            onPress={() => {
              router.replace("/");
              leave();
            }}
          />
        </>
      }
    >
      <View className="items-center pt-item">
        <Text className="text-[15px] text-primary" style={{ fontFamily: DISPLAY }}>
          Anonymous Artist
        </Text>
        <Display size={48}>The winners</Display>
        <Caption>{`${game.settings.rounds} rounds, ${game.players.length} players, room ${game.code}`}</Caption>
      </View>

      <View className="mt-group flex-row items-end gap-stack">
        {PODIUM.map((spot, order) => {
          const row = standings[spot.index];
          if (!row) return <View key={spot.index} className="flex-1" />;
          const p = player(row.id);
          const first = spot.index === 0;
          return (
            <Animated.View key={row.id} entering={FadeInDown.delay(first ? 700 : order === 0 ? 350 : 0).duration(380)} style={{ flex: 1, alignItems: "center" }}>
              {first ? <Icon name="trophy.fill" size={30} color={c.primary} /> : null}
              <View className="mt-stack">
                <Avatar player={p} size={spot.avatar} />
              </View>
              <Text className="mt-stack text-center text-[17px] font-bold text-foreground" numberOfLines={1}>
                {p.isYou ? `${p.name} (you)` : p.name}
              </Text>
              <Text className="text-[15px] text-muted-foreground">{`${formatPoints(row.total)} points`}</Text>
              <View className={cn("mt-stack w-full items-center justify-start rounded-t-[18px] pt-stack", first ? "bg-primary" : "bg-secondary")} style={{ height: spot.height }}>
                <Text className={first ? "text-primary-foreground" : "text-foreground"} style={{ fontFamily: DISPLAY, fontSize: first ? 56 : 36, lineHeight: first ? 66 : 44 }}>
                  {row.rank}
                </Text>
              </View>
            </Animated.View>
          );
        })}
      </View>

      <View className="mt-group">
        {standings.slice(3).map((row, i, list) => {
          const p = player(row.id);
          return (
            <View key={row.id} className={cn("min-h-[60px] flex-row items-center gap-item border-border py-stack", i < list.length - 1 && "border-b-hairline")}>
              <View className="w-[30px]">
                <Display size={22}>{row.rank}</Display>
              </View>
              <Avatar player={p} />
              <Text className="flex-1 text-[17px] font-semibold text-foreground" numberOfLines={1}>
                {p.isYou ? `${p.name} (you)` : p.name}
              </Text>
              <Text className="text-foreground" style={{ fontFamily: DISPLAY, fontSize: 22, lineHeight: 28 }}>
                {formatPoints(row.total)}
              </Text>
            </View>
          );
        })}
      </View>
      <JudgeList judges={judges} />
      {!you.isHost && host ? <Caption className="mt-item text-center">{`A rematch keeps everyone in the room, resets the scores and draws new judges. ${host.name} sets it up.`}</Caption> : null}
    </Screen>
  );
}
