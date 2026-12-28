import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { Caption, Display, PrimaryButton, Screen } from "@/components/game/ui";
import { Input } from "@/components/ui/Input";
import { SAMPLE_ROOM, useGame } from "@/lib/game/store";
import { success } from "@/lib/haptics";

export default function JoinRoomScreen() {
  const { joinRoom } = useGame();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [missing, setMissing] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const clean = code.replace(/[^a-z]/gi, "").toUpperCase();
  const ready = clean.length === 4 && name.trim().length > 0 && !joining;

  const join = () => {
    setJoining(true);
    // Simulated lookup of the room.
    setTimeout(() => {
      if (joinRoom(clean, name.trim())) {
        success();
        router.replace("/lobby");
      } else {
        setMissing(clean);
        setJoining(false);
      }
    }, 700);
  };

  return (
    <Screen underHeader footer={<PrimaryButton label={joining ? "Finding the room…" : "Join the room"} disabled={!ready} onPress={join} />}>
      <Display size={38}>Join a game</Display>
      <Caption className="mt-inline">Ask the host for the four-letter room code.</Caption>

      <View className="mt-group gap-stack">
        <Caption className="font-semibold">Room code</Caption>
        <Input
          value={code}
          onChangeText={(text) => {
            setCode(text);
            setMissing(null);
          }}
          placeholder="ABCD"
          maxLength={6}
          autoCapitalize="characters"
          autoCorrect={false}
          className="min-h-[60px] text-[28px] font-bold tracking-[6px]"
        />
        {missing ? (
          <Text className="text-[15px] font-semibold text-destructive">{`There's no room with the code ${missing}. Check it with your host.`}</Text>
        ) : (
          <Caption>{`Example room for this prototype: ${SAMPLE_ROOM}`}</Caption>
        )}
      </View>

      <View className="mt-group gap-stack">
        <Caption className="font-semibold">Your name</Caption>
        <Input
          value={name}
          onChangeText={setName}
          placeholder="What friends call you"
          maxLength={16}
          autoCapitalize="words"
          autoCorrect={false}
          textContentType="givenName"
          returnKeyType="done"
          className="min-h-[52px] text-[17px]"
        />
      </View>
    </Screen>
  );
}
