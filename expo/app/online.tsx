import AsyncStorage from "@react-native-async-storage/async-storage";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";

import { SettingsForm } from "@/components/game/SettingsForm";
import { Body, Caption, Chips, Display, PlayerRow, PrimaryButton, QuietButton, Screen, secondsLabel, TextButton, TileWord } from "@/components/game/ui";
import { Input } from "@/components/ui/Input";
import { judgeOptionAllowed, MAX_PLAYERS, MIN_PLAYERS } from "@/lib/game/rules";
import { DEFAULT_SETTINGS, SEAT_COLORS, useGame, type Settings } from "@/lib/game/store";
import { signIn, supabase } from "@/lib/supabase";

const SAVED = "online-room";
type Seat = { user_id: string; name: string };

function explain(message: string): string {
  if (message.includes("NO_ROOM")) return "There's no room with that code. Check it with your host.";
  if (message.includes("IN_GAME")) return "That game has already started.";
  if (message.includes("ROOM_FULL")) return "That room already has 10 players.";
  return "Couldn't reach the game. Check your connection and try again.";
}

export default function OnlineScreen() {
  const { game, connect, disconnect } = useGame();
  const joining = useLocalSearchParams<{ mode?: string }>().mode === "join";
  const [phase, setPhase] = useState("lobby");
  const [me, setMe] = useState("");
  const [room, setRoom] = useState<string | null>(null);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [host, setHost] = useState("");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  const forget = useCallback(() => {
    setRoom(null);
    setSeats([]);
    AsyncStorage.removeItem(SAVED).catch(() => {});
  }, []);

  // Sign in, then return to the room this device was in.
  useEffect(() => {
    (async () => {
      try {
        setMe(await signIn());
        setRoom(await AsyncStorage.getItem(SAVED));
      } catch {
        setError(explain(""));
      }
      setBusy(false);
    })();
  }, []);

  const load = useCallback(
    async (current: string) => {
      const [r, p] = await Promise.all([
        supabase.from("rooms").select("host_id, settings, phase").eq("code", current).maybeSingle(),
        supabase.from("players").select("user_id, name").eq("room_code", current).order("joined_at"),
      ]);
      if (r.error || p.error) return setError(explain(""));
      if (!r.data) return forget();
      setError("");
      setHost(r.data.host_id);
      setSettings(r.data.settings);
      setPhase(r.data.phase);
      setSeats(p.data);
    },
    [forget],
  );

  useEffect(() => {
    if (!room) return;
    const channel = supabase
      .channel(`room-${room}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: `code=eq.${room}` }, () => load(room))
      // Also runs after a dropped connection comes back.
      .subscribe((status) => {
        if (status === "SUBSCRIBED") load(room);
      });
    load(room);
    return () => {
      supabase.removeChannel(channel);
    };
  }, [room, load]);

  // A removed player gets no live update, so the lobby also checks every few seconds.
  useEffect(() => {
    if (!room || phase !== "lobby") return;
    const timer = setInterval(() => load(room), 3000);
    return () => clearInterval(timer);
  }, [room, phase, load]);

  const kick = async (id: string) => {
    const { error: failed } = await supabase.rpc("kick", { p_code: room, p_user: id });
    if (failed) return setError(explain(""));
    if (room) load(room);
  };

  // The store follows the room from the lobby on, and the play screen opens once the game starts.
  useEffect(() => {
    if (!room || !me) return;
    if (phase === "lobby") disconnect();
    else {
      connect(room, me);
    }
  }, [phase, room, me, connect, disconnect]);

  // Wait for the first copy of the game before opening the play screen.
  const ready = !!game?.online && game.phase !== "lobby";
  useEffect(() => {
    if (ready && phase !== "lobby") router.replace("/play");
  }, [ready, phase]);

  const start = async () => {
    const { error: failed } = await supabase.rpc("act", { p_code: room, p_action: "start", p_data: {} });
    if (failed) setError(explain(""));
  };

  const enter = async (fn: "create_room" | "join_room") => {
    setBusy(true);
    setError("");
    try {
      setMe(await signIn());
      const args = fn === "create_room" ? { p_name: name.trim() } : { p_code: code, p_name: name.trim() };
      const { data, error: failed } = await supabase.rpc(fn, args);
      if (failed) throw failed;
      await AsyncStorage.setItem(SAVED, data);
      setRoom(data);
    } catch (e) {
      setError(explain((e as { message?: string }).message ?? ""));
    }
    setBusy(false);
  };

  const leave = async () => {
    const { error: failed } = await supabase.rpc("leave_room", { p_code: room });
    if (failed) return setError(explain(""));
    forget();
  };

  const change = async (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    const { error: failed } = await supabase.rpc("update_settings", { p_code: room, p_settings: next });
    if (failed && room) {
      await load(room);
      setError(explain(""));
    }
  };

  const problem = error ? <Text className="mt-stack text-[15px] font-semibold text-destructive">{error}</Text> : null;

  if (room) {
    const count = seats.length;
    const isHost = me === host;
    const hostName = seats.find((p) => p.user_id === host)?.name ?? "The host";
    const blocked =
      count < MIN_PLAYERS
        ? `The game needs at least ${MIN_PLAYERS} players.`
        : !judgeOptionAllowed(count, settings.judges)
          ? `Not enough players for ${settings.judges} judges. Pick 2 judges so at least 2 artists draw.`
          : null;
    const prompts = [settings.category === "Mix" ? "All categories" : settings.category, settings.difficulty === "Mix" ? "every difficulty" : settings.difficulty.toLowerCase()].join(", ");
    return (
      <Screen
        underHeader
        footer={
          isHost ? (
            <>
              {blocked ? <Caption className="text-center">{blocked}</Caption> : null}
              <PrimaryButton label="Start the game" disabled={!!blocked} onPress={start} />
            </>
          ) : (
            <Caption className="text-center">{`Waiting for ${hostName} to start.`}</Caption>
          )
        }
      >
        <Caption className="font-semibold">Room code</Caption>
        <View className="mt-item flex-row">
          <TileWord word={room} size={60} label={`Room code ${room.split("").join(" ")}`} />
        </View>
        <Body className="mt-inset text-muted-foreground">Friends join on their own phones with this code and a name.</Body>

        <View className="mt-group flex-row items-baseline justify-between">
          <Display size={28}>Players</Display>
          <Caption>{`${count} of ${MAX_PLAYERS}`}</Caption>
        </View>
        <View className="mt-stack">
          {seats.map((p, i) => (
            <PlayerRow
              key={p.user_id}
              player={{ id: p.user_id, name: p.name, isHost: p.user_id === host, isYou: p.user_id === me, color: SEAT_COLORS[i % SEAT_COLORS.length] }}
              last={i === count - 1}
              trailing={p.user_id === host ? <Text className="text-[15px] font-bold text-primary">Host</Text> : isHost ? <TextButton label="Remove" onPress={() => kick(p.user_id)} /> : undefined}
            />
          ))}
        </View>

        <View className="mt-group gap-item">
          <Display size={28}>This game</Display>
          {isHost ? (
            <>
            <Chips label="Player names" options={[{ value: "own", label: "Their own" }, { value: "random", label: "Random" }]} value={settings.names ?? "own"} onChange={(names) => change({ names })} />
            <SettingsForm players={count} value={settings} onChange={change} />
            </>
          ) : (
            <View className="gap-inline">
              <Body>{`${settings.rounds} rounds`}</Body>
              <Body>{`${settings.judges} judges for the whole game, drawn at random`}</Body>
              <Body>{`${secondsLabel(settings.drawSeconds)} to draw`}</Body>
              <Body>{`Prompts: ${prompts}`}</Body>
              <Caption className="mt-inline">{`${hostName} set this up as the host.`}</Caption>
            </View>
          )}
        </View>
        {problem}
        <View className="mt-group items-center">
          <TextButton label="Leave the room" onPress={leave} />
        </View>
      </Screen>
    );
  }

  const named = name.trim().length > 0 && !busy;
  return (
    <Screen
      underHeader
      footer={
        <>
          {joining ? (
            <PrimaryButton label="Join the room" disabled={!named || code.length !== 4} onPress={() => enter("join_room")} />
          ) : (
            <PrimaryButton label="Create a room" disabled={!named} onPress={() => enter("create_room")} />
          )}
        </>
      }
    >
      <Display size={38}>{joining ? "Join a room" : "Create a room"}</Display>
      <View className="mt-group gap-stack">
        <Caption className="font-semibold">Your name</Caption>
        <Input value={name} onChangeText={setName} maxLength={16} autoCorrect={false} placeholder="What friends call you" className="min-h-[52px] text-[17px]" />
        {joining ? (
          <>
        <Caption className="font-semibold">Room code</Caption>
        <Input
          value={code}
          onChangeText={(t) => setCode(t.replace(/[^a-z]/gi, "").toUpperCase())}
          maxLength={4}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="ABCD"
          className="min-h-[60px] text-[28px] font-bold tracking-[6px]"
        />
          </>
        ) : null}
      </View>
      {problem}
    </Screen>
  );
}
