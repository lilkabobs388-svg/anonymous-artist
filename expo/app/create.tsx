import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { SettingsForm } from "@/components/game/SettingsForm";
import { Caption, Display, PrimaryButton, Screen } from "@/components/game/ui";
import { Input } from "@/components/ui/Input";
import { Chips } from "@/components/game/ui";
import { judgeOptionAllowed } from "@/lib/game/rules";
import { DEFAULT_ROOM_SIZE, DEFAULT_SETTINGS, ROOM_SIZES, useGame, type Settings } from "@/lib/game/store";
import { success } from "@/lib/haptics";

export default function CreateRoomScreen() {
  const { createRoom } = useGame();
  const [name, setName] = useState("");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [roomSize, setRoomSize] = useState(DEFAULT_ROOM_SIZE);
  const ready = name.trim().length > 0;

  return (
    <Screen
      underHeader
      footer={
        <PrimaryButton
          label="Create the room"
          disabled={!ready}
          onPress={() => {
            success();
            createRoom(name.trim(), settings, roomSize);
            router.replace("/lobby");
          }}
        />
      }
    >
      <Display size={38}>Host a game</Display>
      <Caption className="mt-inline">You'll get a room code to share. You can change these settings in the lobby.</Caption>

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

      <View className="mt-group">
        <Chips
          label="Players in this test room"
          value={roomSize}
          onChange={(size) => {
            setRoomSize(size);
            if (!judgeOptionAllowed(size, settings.judges)) setSettings((s) => ({ ...s, judges: 2 }));
          }}
          options={ROOM_SIZES.map((n) => ({ value: n, label: String(n) }))}
          note="Prototype only: you plus simulated friends. A real room fills as 4 to 10 friends join."
        />
      </View>

      <View className="mt-group">
        <SettingsForm players={roomSize} value={settings} onChange={(patch) => setSettings((s) => ({ ...s, ...patch }))} />
      </View>
    </Screen>
  );
}
