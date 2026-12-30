import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";

import { Body, Caption, Display, PrimaryButton, QuietButton, Screen, TileWord } from "@/components/game/ui";
import { Input } from "@/components/ui/Input";
import { signIn, supabase } from "@/lib/supabase";

const SAVED = "online-room";
type Seat = { user_id: string; name: string };

function explain(message: string): string {
  if (message.includes("NO_ROOM")) return "There's no room with that code. Check it with your host.";
  if (message.includes("ROOM_FULL")) return "That room already has 10 players.";
  return "Couldn't reach the game. Check your connection and try again.";
}

export default function OnlineScreen() {
  const [me, setMe] = useState("");
  const [room, setRoom] = useState<string | null>(null);
  const [seats, setSeats] = useState<Seat[]>([]);
  const [host, setHost] = useState("");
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
        supabase.from("rooms").select("host_id").eq("code", current).maybeSingle(),
        supabase.from("players").select("user_id, name").eq("room_code", current).order("joined_at"),
      ]);
      if (r.error || p.error) return setError(explain(""));
      if (!r.data) return forget();
      setError("");
      setHost(r.data.host_id);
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

  const problem = error ? <Text className="mt-stack text-[15px] font-semibold text-destructive">{error}</Text> : null;

  if (room) {
    return (
      <Screen underHeader footer={<QuietButton label="Leave the room" onPress={leave} />}>
        <Caption>Room code</Caption>
        <TileWord word={room} label={`Room code ${room}`} />
        <Display size={28}>{`${seats.length} of 10 players`}</Display>
        {seats.map((s) => (
          <Body key={s.user_id} className="mt-stack">
            {`${s.name}${s.user_id === me ? " (you)" : ""}${s.user_id === host ? " · host" : ""}`}
          </Body>
        ))}
        <Caption className="mt-group">Online rounds are the next step. This tests joining and the live lobby.</Caption>
        {problem}
      </Screen>
    );
  }

  const named = name.trim().length > 0 && !busy;
  return (
    <Screen
      underHeader
      footer={
        <>
          <PrimaryButton label="Create a room" disabled={!named} onPress={() => enter("create_room")} />
          <QuietButton label="Join with this code" disabled={!named || code.length !== 4} onPress={() => enter("join_room")} />
        </>
      }
    >
      <Display size={38}>Play online</Display>
      <View className="mt-group gap-stack">
        <Caption className="font-semibold">Your name</Caption>
        <Input value={name} onChangeText={setName} maxLength={16} autoCorrect={false} placeholder="What friends call you" className="min-h-[52px] text-[17px]" />
        <Caption className="font-semibold">Room code (to join)</Caption>
        <Input
          value={code}
          onChangeText={(t) => setCode(t.replace(/[^a-z]/gi, "").toUpperCase())}
          maxLength={4}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder="ABCD"
          className="min-h-[60px] text-[28px] font-bold tracking-[6px]"
        />
      </View>
      {problem}
    </Screen>
  );
}
