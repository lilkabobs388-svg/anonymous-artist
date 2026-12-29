import { Redirect, router } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, Text, View } from "react-native";

import { SettingsForm } from "@/components/game/SettingsForm";
import { Body, Caption, Display, PlayerRow, PrimaryButton, Screen, secondsLabel, TextButton, TileWord } from "@/components/game/ui";
import { judgeOptionAllowed, MAX_PLAYERS, MIN_PLAYERS } from "@/lib/game/rules";
import { useGame } from "@/lib/game/store";
import { success } from "@/lib/haptics";
import { useThemeColors } from "@/lib/theme";

export default function LobbyScreen() {
  const { game, you, seatNext, updateSettings, startGame, leave } = useGame();
  const c = useThemeColors();
  const waiting = game?.bench.length ?? 0;
  const inLobby = game?.phase === "lobby";
  const guest = !!you && !you.isHost;

  useEffect(() => {
    if (!inLobby || waiting === 0) return;
    // Simulated friends arrive one by one.
    const t = setTimeout(seatNext, 1100);
    return () => clearTimeout(t);
  }, [inLobby, waiting, seatNext]);

  useEffect(() => {
    if (!inLobby || !guest || waiting > 0) return;
    // Simulated host: starts once everyone is in.
    const t = setTimeout(startGame, 5000);
    return () => clearTimeout(t);
  }, [inLobby, guest, waiting, startGame]);

  if (!game || !you) return <Redirect href="/" />;
  if (!inLobby) return <Redirect href="/play" />;

  const host = game.players.find((p) => p.isHost);
  const count = game.players.length;
  const blocked =
    waiting > 0
      ? "Waiting for everyone to arrive."
      : count < MIN_PLAYERS
        ? `The game needs at least ${MIN_PLAYERS} players.`
        : !judgeOptionAllowed(count, game.settings.judges)
          ? `Not enough players for ${game.settings.judges} judges. Pick 2 judges so at least 2 artists draw.`
          : null;
  const prompts = [game.settings.category === "Mix" ? "All categories" : game.settings.category, game.settings.difficulty === "Mix" ? "every difficulty" : game.settings.difficulty.toLowerCase()].join(", ");

  return (
    <Screen
      footer={
        you.isHost ? (
          <>
            {blocked ? <Caption className="text-center">{blocked}</Caption> : null}
            <PrimaryButton
              label={game.session > 1 ? "Start the rematch" : "Start the game"}
              disabled={!!blocked}
              onPress={() => {
                success();
                startGame();
              }}
            />
          </>
        ) : (
          <View className="min-h-[56px] flex-row items-center justify-center gap-item rounded-full bg-secondary px-6">
            <ActivityIndicator color={c.primary} />
            <Text className="text-[17px] font-semibold text-foreground">
              {waiting > 0 ? "Waiting for everyone to arrive" : `${host?.name} is about to start`}
            </Text>
          </View>
        )
      }
    >
      <Caption className="font-semibold">{game.session > 1 ? "Rematch in room" : "Room code"}</Caption>
      <View className="mt-item flex-row items-center justify-between">
        <TileWord word={game.code} size={60} label={`Room code ${game.code.split("").join(" ")}`} />
      </View>
      <Body className="mt-inset text-muted-foreground">
        {game.session > 1 ? "Same players, scores back to zero." : "Friends join on their own phones with this code and a name."}
      </Body>

      <View className="mt-group flex-row items-baseline justify-between">
        <Display size={28}>Players</Display>
        <Caption>{`${count} of ${MAX_PLAYERS}`}</Caption>
      </View>
      <View className="mt-stack">
        {game.players.map((p, i) => (
          <PlayerRow
            key={p.id}
            player={p}
            last={i === count - 1 && waiting === 0}
            trailing={p.isHost ? <Text className="text-[15px] font-bold text-primary">Host</Text> : undefined}
          />
        ))}
        {waiting > 0 ? (
          <View className="min-h-[60px] flex-row items-center gap-item">
            <View className="h-[40px] w-[40px] items-center justify-center rounded-full bg-secondary">
              <ActivityIndicator color={c.mutedForeground} />
            </View>
            <Caption className="flex-1">More friends are joining</Caption>
          </View>
        ) : null}
      </View>

      <View className="mt-group gap-item">
        <Display size={28}>This game</Display>
        {you.isHost ? (
          <SettingsForm players={count + waiting} value={game.settings} onChange={updateSettings} />
        ) : (
          <View className="gap-inline">
            <Body>{`${game.settings.rounds} rounds`}</Body>
            <Body>{`${game.settings.judges} judges for the whole game, drawn at random`}</Body>
            <Body>{`${secondsLabel(game.settings.drawSeconds)} to draw`}</Body>
            <Body>{`Prompts: ${prompts}`}</Body>
            <Caption className="mt-inline">{`${host?.name} set this up as the host.`}</Caption>
          </View>
        )}
      </View>

      <View className="mt-group items-center">
        <TextButton
          label="Leave the room"
          onPress={() => {
            router.replace("/");
            leave();
          }}
        />
      </View>
    </Screen>
  );
}
