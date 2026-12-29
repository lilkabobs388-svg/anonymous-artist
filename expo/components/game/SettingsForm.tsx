import { View } from "react-native";

import { CATEGORIES, DIFFICULTIES, matchingPrompts } from "@/lib/game/prompts";
import { judgeOptionAllowed } from "@/lib/game/rules";
import { JUDGE_CHOICES, ROUND_CHOICES, TIME_CHOICES, type Settings } from "@/lib/game/store";

import { Chips, secondsLabel } from "./ui";

type Props = { value: Settings; onChange: (patch: Partial<Settings>) => void; /** Players the game will start with. */ players: number };

/** What a host decides: rounds, judges, drawing time and which prompts come up. */
export function SettingsForm({ value, onChange, players }: Props) {
  const blocked = JUDGE_CHOICES.filter((n) => !judgeOptionAllowed(players, n));
  const matching = matchingPrompts(value);
  const from = value.category === "Mix" ? "the rest of the library" : `other ${value.category.toLowerCase()} prompts`;
  return (
    <View className="gap-inset">
      <Chips label="Rounds" value={value.rounds} onChange={(rounds) => onChange({ rounds })} options={ROUND_CHOICES.map((n) => ({ value: n, label: String(n) }))} />
      <Chips
        label="Judges for the whole game"
        value={value.judges}
        onChange={(judges) => onChange({ judges })}
        options={JUDGE_CHOICES.map((n) => ({ value: n, label: String(n), disabled: !judgeOptionAllowed(players, n) }))}
        note={blocked.length ? `Not enough players for ${blocked.join(" or ")} judges. A game needs at least 2 artists.` : undefined}
      />
      <Chips label="Time to draw" value={value.drawSeconds} onChange={(drawSeconds) => onChange({ drawSeconds })} options={TIME_CHOICES.map((n) => ({ value: n, label: secondsLabel(n) }))} />
      <Chips
        wrap
        label="Prompt category"
        value={value.category}
        onChange={(category) => onChange({ category })}
        options={(["Mix", ...CATEGORIES] as const).map((c) => ({ value: c, label: c }))}
      />
      <Chips
        label="Prompt difficulty"
        value={value.difficulty}
        onChange={(difficulty) => onChange({ difficulty })}
        options={(["Mix", ...DIFFICULTIES] as const).map((d) => ({ value: d, label: d }))}
        note={matching < value.rounds ? `Only ${matching} prompts match, so ${value.rounds - matching} will come from ${from}.` : `${matching} prompts to draw from.`}
      />
    </View>
  );
}
