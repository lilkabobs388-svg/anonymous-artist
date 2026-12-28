import { View } from "react-native";

import { JUDGE_CHOICES, ROUND_CHOICES, TIME_CHOICES, type Settings } from "@/lib/game/store";

import { Chips, secondsLabel } from "./ui";

/** The three things a host decides: rounds, judges per round and drawing time. */
export function SettingsForm({ value, onChange }: { value: Settings; onChange: (patch: Partial<Settings>) => void }) {
  return (
    <View className="gap-inset">
      <Chips label="Rounds" value={value.rounds} onChange={(rounds) => onChange({ rounds })} options={ROUND_CHOICES.map((n) => ({ value: n, label: String(n) }))} />
      <Chips label="Judges each round" value={value.judges} onChange={(judges) => onChange({ judges })} options={JUDGE_CHOICES.map((n) => ({ value: n, label: String(n) }))} />
      <Chips label="Time to draw" value={value.drawSeconds} onChange={(drawSeconds) => onChange({ drawSeconds })} options={TIME_CHOICES.map((n) => ({ value: n, label: secondsLabel(n) }))} />
    </View>
  );
}
