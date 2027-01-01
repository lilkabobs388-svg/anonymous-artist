import { useState } from "react";
import { useGame } from "@/lib/game/store";
import { router } from "expo-router";
import { type AndroidSymbol, type SFSymbol, SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { type ColorValue, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text as RNText, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { INK, PAPER } from "@/lib/game/doodles";
import type { Player } from "@/lib/game/store";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

export const DISPLAY = "BricolageGrotesque_800ExtraBold";

export function Icon({ name, android, size = 20, color }: { name: SFSymbol; android?: AndroidSymbol; size?: number; color: ColorValue }) {
  return <SymbolView {...symbolProps(name, { android })} size={size} tintColor={color} />;
}

type DisplayProps = { children: ReactNode; size?: number; className?: string; numberOfLines?: number; color?: ColorValue };

/** The app's lettering: Bricolage Grotesque at its heaviest. */
export function Display({ children, size = 34, className, numberOfLines, color }: DisplayProps) {
  return (
    <RNText
      numberOfLines={numberOfLines}
      className={cn("text-foreground", className)}
      style={[
        { fontFamily: DISPLAY, fontSize: size, lineHeight: Math.round(size * 1.18), letterSpacing: size >= 28 ? -0.6 : -0.2 },
        color ? { color } : null,
      ]}
    >
      {children}
    </RNText>
  );
}

export function Body({ children, className }: { children: ReactNode; className?: string }) {
  return <RNText className={cn("text-[17px] leading-[23px] text-foreground", className)}>{children}</RNText>;
}

export function Caption({ children, className }: { children: ReactNode; className?: string }) {
  return <RNText className={cn("text-[15px] leading-[20px] text-muted-foreground", className)}>{children}</RNText>;
}

type ButtonProps = { label: string; onPress: () => void; disabled?: boolean };

/** The screen's one main action: cadmium yellow with a stamped lower edge. */
export function PrimaryButton({ label, onPress, disabled }: ButtonProps) {
  const c = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn("min-h-[56px] items-center justify-center rounded-full bg-primary px-6 active:opacity-80", disabled && "opacity-40")}
      style={{ borderBottomWidth: 4, borderBottomColor: c.primaryEdge }}
    >
      <RNText className="text-center text-[18px] text-primary-foreground" style={{ fontFamily: DISPLAY }}>
        {label}
      </RNText>
    </Pressable>
  );
}

export function QuietButton({ label, onPress, disabled }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      className={cn("min-h-[52px] items-center justify-center rounded-full bg-secondary px-6 active:opacity-70", disabled && "opacity-40")}
    >
      <RNText className="text-center text-[17px] font-semibold text-foreground">{label}</RNText>
    </Pressable>
  );
}

export function TextButton({ label, onPress }: ButtonProps) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} className="min-h-[44px] items-center justify-center px-4 active:opacity-60">
      <RNText className="text-[15px] font-semibold text-muted-foreground">{label}</RNText>
    </Pressable>
  );
}

type ScreenProps = { children: ReactNode; footer?: ReactNode; underHeader?: boolean; scroll?: boolean };

/** A screen on the ultramarine ground: one readable column, its main action resting above the home indicator. */
export function Screen({ children, footer, underHeader = false, scroll = true }: ScreenProps) {
  const insets = useSafeAreaInsets();
  const top = underHeader ? 8 : insets.top + 12;
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <View className="flex-1 bg-background">
        {scroll ? (
          <ScrollView
            className="flex-1"
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[readable, { paddingTop: top, paddingHorizontal: 20, paddingBottom: footer ? 20 : insets.bottom + 32 }]}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[readable, { flex: 1, paddingTop: top, paddingHorizontal: 16 }]}>{children}</View>
        )}
        {footer ? (
          <View className="gap-stack" style={[readable, { paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 12 }]}>
            {footer}
          </View>
        ) : null}
      </View>
    </KeyboardAvoidingView>
  );
}

/** The top line of every game screen: where the game stands, and the way out to the home screen. */
function LeaveX() {
  const { leave } = useGame();
  const [asking, setAsking] = useState(false);
  return asking ? (
    <View className="flex-row gap-item">
      <TextButton label="Leave game" onPress={() => { leave(); router.replace("/"); }} />
      <TextButton label="Stay" onPress={() => setAsking(false)} />
    </View>
  ) : (
    <TextButton label="✕" onPress={() => setAsking(true)} />
  );
}

export function PlayHeader({ label, action }: { label: string; action?: ReactNode }) {
  const c = useThemeColors();
  return (
    <View className="mb-stack flex-row items-center justify-between">
      <RNText className="flex-1 text-[15px] font-semibold text-muted-foreground">{label}</RNText>
      {action}
      <LeaveX />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Step out to the home screen"
        onPress={() => router.replace("/")}
        className="min-h-[44px] min-w-[44px] items-end justify-center active:opacity-60"
      >
        <Icon name="xmark" size={20} color={c.mutedForeground} />
      </Pressable>
    </View>
  );
}

/** A paper letter tile: the room code and the neutral tag on every anonymous entry. */
export function Tile({ char, size = 56, tilt = 0 }: { char: string; size?: number; tilt?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size * 1.14,
        borderRadius: Math.max(6, size * 0.18),
        backgroundColor: PAPER,
        alignItems: "center",
        justifyContent: "center",
        transform: [{ rotate: `${tilt}deg` }],
        borderBottomWidth: Math.max(2, size * 0.07),
        borderBottomColor: "#C9CCE8",
      }}
    >
      <RNText style={{ fontFamily: DISPLAY, fontSize: size * 0.62, lineHeight: size * 0.8, color: INK }}>{char}</RNText>
    </View>
  );
}

const TILTS = [-3, 2, -1.5, 3];

export function TileWord({ word, size = 56, label }: { word: string; size?: number; label?: string }) {
  return (
    <View accessible accessibilityLabel={label ?? word.split("").join(" ")} className="flex-row" style={{ gap: size * 0.14 }}>
      {word.split("").map((char, i) => (
        <Tile key={`${char}${i}`} char={char} size={size} tilt={TILTS[i % TILTS.length]} />
      ))}
    </View>
  );
}

/** The neutral tag of an anonymous entry. */
export function EntryTag({ label, size = 28 }: { label: string; size?: number }) {
  return (
    <View accessible accessibilityLabel={`Entry ${label}`} className="flex-row items-center gap-stack">
      <RNText className="text-[15px] font-semibold text-foreground">Entry</RNText>
      <Tile char={label} size={size} tilt={-3} />
    </View>
  );
}

export function Avatar({ player, size = 40 }: { player: Player; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: player.color, alignItems: "center", justifyContent: "center" }}>
      <RNText style={{ fontFamily: DISPLAY, fontSize: size * 0.42, lineHeight: size * 0.56, color: PAPER }}>{player.name.slice(0, 1).toUpperCase()}</RNText>
    </View>
  );
}

export function RoleBadge({ role }: { role: "judge" | "artist" }) {
  const judge = role === "judge";
  return (
    <View
      className={cn("flex-row items-center gap-inline self-start rounded-full px-3 py-1.5", judge && "bg-primary")}
      style={judge ? undefined : { backgroundColor: PAPER }}
    >
      <Icon name={judge ? "eye.fill" : "paintbrush.fill"} size={16} color={INK} />
      <RNText style={{ fontFamily: DISPLAY, fontSize: 15, lineHeight: 20, color: INK }}>{judge ? "Judge" : "Artist"}</RNText>
    </View>
  );
}

type ChipsProps<T> = {
  label: string;
  options: { value: T; label: string; disabled?: boolean }[];
  value: T;
  onChange: (value: T) => void;
  /** Shown under the choices, for example why one of them is switched off. */
  note?: string;
  /** Lets many or long choices run onto more lines. */
  wrap?: boolean;
};

/** A handful of choices, the picked one in yellow. */
export function Chips<T extends string | number>({ label, options, value, onChange, note, wrap }: ChipsProps<T>) {
  return (
    <View className="gap-stack">
      <RNText className="text-[15px] font-semibold text-muted-foreground">{label}</RNText>
      <View accessibilityRole="radiogroup" accessibilityLabel={label} className={cn("flex-row gap-stack", wrap && "flex-wrap")}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={String(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={option.disabled && note ? `${option.label}, ${note}` : option.label}
              accessibilityState={{ selected, disabled: !!option.disabled }}
              disabled={option.disabled}
              onPress={() => {
                if (!selected) tick();
                onChange(option.value);
              }}
              className={cn(
                "min-h-[48px] items-center justify-center rounded-control active:opacity-70",
                wrap ? "min-w-[64px] px-4" : "flex-1",
                selected ? "bg-primary" : "bg-secondary",
                option.disabled && "opacity-40",
              )}
            >
              <RNText
                className={cn("text-[17px]", selected ? "text-primary-foreground" : "text-foreground")}
                style={{ fontFamily: DISPLAY }}
              >
                {option.label}
              </RNText>
            </Pressable>
          );
        })}
      </View>
      {note ? <RNText className="text-[15px] text-muted-foreground">{note}</RNText> : null}
    </View>
  );
}

export function PlayerRow({ player, trailing, last }: { player: Player; trailing?: ReactNode; last?: boolean }) {
  return (
    <View className={cn("min-h-[60px] flex-row items-center gap-item border-border py-stack", !last && "border-b-hairline")}>
      <Avatar player={player} />
      <RNText className="flex-1 text-[17px] font-semibold text-foreground" numberOfLines={1}>
        {player.name}
        {player.isYou ? <RNText className="font-normal text-muted-foreground"> (you)</RNText> : null}
      </RNText>
      {trailing}
    </View>
  );
}

export function secondsLabel(seconds: number): string {
  return seconds < 120 ? `${seconds} sec` : `${seconds / 60} min`;
}

/** A sheet of paper on the ground; what sits on it is set in ink. */
export function Paper({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <View className={cn("rounded-card p-inset", className)} style={{ backgroundColor: PAPER }}>
      {children}
    </View>
  );
}

export function InkText({ children, size = 17, display = false, dim = false }: { children: ReactNode; size?: number; display?: boolean; dim?: boolean }) {
  return (
    <RNText
      style={{
        fontFamily: display ? DISPLAY : undefined,
        fontSize: size,
        lineHeight: Math.round(size * (display ? 1.18 : 1.35)),
        color: INK,
        opacity: dim ? 0.68 : 1,
        fontWeight: display ? undefined : dim ? "400" : "600",
      }}
    >
      {children}
    </RNText>
  );
}
