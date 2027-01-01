import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Pressable, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Countdown } from "@/components/native";
import { MARKERS, PAPER, type Stroke } from "@/lib/game/doodles";
import { formatPoints, HINT_COST } from "@/lib/game/rules";
import { useGame } from "@/lib/game/store";
import { success, tick } from "@/lib/haptics";
import { READABLE_WIDTH } from "@/lib/layout";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

import { DrawingView, Sketchpad } from "./Canvas";
import { useContentWidth } from "./layout";
import { Body, Caption, Display, Icon, InkText, Paper, PlayHeader, PrimaryButton, RoleBadge, Screen, TextButton } from "./ui";

const COLORS = Object.entries(MARKERS);
const BRUSHES = [
  { width: 8, dot: 6, name: "Fine" },
  { width: 16, dot: 11, name: "Medium" },
  { width: 30, dot: 17, name: "Thick" },
  { width: 54, dot: 25, name: "Extra thick" },
];

function Timer({ deadline, onEnd }: { deadline: number; onEnd?: () => void }) {
  const c = useThemeColors();
  const to = useMemo(() => new Date(deadline), [deadline]);
  return (
    <View accessibilityLabel="Time left" className="min-h-[40px] flex-row items-center gap-inline rounded-full bg-secondary px-3">
      <Icon name="timer" size={18} color={c.primary} />
      <Countdown to={to} onEnd={onEnd} size={17} weight="bold" color={c.foreground} />
    </View>
  );
}

function ToolButton({ label, onPress, disabled, selected, children }: { label: string; onPress: () => void; disabled?: boolean; selected?: boolean; children: React.ReactNode }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected: !!selected }}
      disabled={disabled}
      onPress={onPress}
      className={cn("min-h-[44px] min-w-[44px] items-center justify-center rounded-control active:opacity-60", selected && "bg-secondary", disabled && "opacity-30")}
    >
      {children}
    </Pressable>
  );
}

function ArtistCanvas() {
  const { game, round, submitDrawing, saveDraft, draft } = useGame();
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height } = useWindowDimensions();
  const key = `${game?.code}-${game?.session}-${round?.number}`;
  const [strokes, setStrokes] = useState<Stroke[]>(() => (draft.current.key === key ? draft.current.strokes : []));
  const [past, setPast] = useState<Stroke[][]>([]);
  const [future, setFuture] = useState<Stroke[][]>([]);
  const [color, setColor] = useState<string>(MARKERS.ink);
  const [erasing, setErasing] = useState(false);
  const [brush, setBrush] = useState(BRUSHES[1].width);

  if (!game || !round) return null;
  const hinted = round.hints.includes("you");
  const points = game.totals.you ?? 0;

  const size = Math.max(220, Math.min(Math.min(windowWidth, READABLE_WIDTH) - 32, height - insets.top - insets.bottom - 348));
  const show = (next: Stroke[]) => {
    setStrokes(next);
    draft.current = { key, strokes: next };
    saveDraft(next);
  };
  const commit = (next: Stroke[]) => {
    setPast((p) => [...p, strokes]);
    setFuture([]);
    show(next);
  };
  const undo = () => {
    const previous = past[past.length - 1];
    if (!previous) return;
    setPast(past.slice(0, -1));
    setFuture((f) => [...f, strokes]);
    show(previous);
  };
  const redo = () => {
    const next = future[future.length - 1];
    if (!next) return;
    setFuture(future.slice(0, -1));
    setPast((p) => [...p, strokes]);
    show(next);
  };
  const [asking, setAsking] = useState(false);
  const submit = () => {
    success();
    draft.current = { key: "", strokes: [] };
    submitDrawing(strokes);
  };

  return (
    <Screen scroll={false} footer={asking ? (
      <>
        <Body className="text-center">Are you sure you want to give in to the judges?</Body>
        <PrimaryButton label="Yes, submit it" onPress={submit} />
        <TextButton label="Keep drawing" onPress={() => setAsking(false)} />
      </>
    ) : <PrimaryButton label="Submit drawing" onPress={() => setAsking(true)} />}>
      <PlayHeader
        label={`Round ${round.number} of ${game.settings.rounds} · ${formatPoints(points)} pts`}
        action={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hinted ? "See your hint again" : `Hint, costs ${HINT_COST} points`}
            onPress={() => {
              tick();
              router.push("/hint");
            }}
            className="min-h-[44px] flex-row items-center gap-inline rounded-full bg-secondary px-4 active:opacity-70"
          >
            <Icon name={hinted ? "photo" : "lightbulb.fill"} android={hinted ? "image" : "lightbulb"} size={17} color={c.primary} />
            <Text className="text-[15px] font-bold text-foreground">{hinted ? "See hint" : `Hint · ${HINT_COST} pts`}</Text>
          </Pressable>
        }
      />
      <View className="mb-item min-h-[58px] flex-row items-center gap-item px-inline">
        <View className="flex-1">
          <Display size={24} numberOfLines={2}>
            {round.prompt}
          </Display>
        </View>
        <Timer deadline={round.deadline} onEnd={submit} />
      </View>

      <View className="items-center">
        <Sketchpad size={size} strokes={strokes} color={erasing ? PAPER : color} width={erasing ? Math.max(brush, 30) : brush} onStroke={(s) => commit([...strokes, s])} />
      </View>

      <View className="mt-item flex-row justify-between" accessibilityRole="radiogroup" accessibilityLabel="Colour">
        {COLORS.map(([name, value]) => {
          const selected = !erasing && color === value;
          return (
            <Pressable
              key={name}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityState={{ selected }}
              onPress={() => {
                tick();
                setErasing(false);
                setColor(value);
              }}
              className="min-h-[44px] min-w-[40px] items-center justify-center active:opacity-70"
            >
              <View
                style={{
                  width: selected ? 38 : 30,
                  height: selected ? 38 : 30,
                  borderRadius: 19,
                  backgroundColor: value,
                  borderWidth: selected ? 4 : 2,
                  borderColor: PAPER,
                }}
              />
            </Pressable>
          );
        })}
        <ToolButton
          label="Eraser"
          selected={erasing}
          onPress={() => {
            tick();
            setErasing(true);
          }}
        >
          <Icon name="eraser.fill" android="ink_eraser" size={24} color={erasing ? c.primary : c.foreground} />
        </ToolButton>
      </View>

      <View className="mt-inline flex-row items-center justify-between">
        <View className="flex-row" accessibilityRole="radiogroup" accessibilityLabel="Brush size">
          {BRUSHES.map((b) => (
            <ToolButton
              key={b.width}
              label={`${b.name} brush`}
              selected={brush === b.width}
              onPress={() => {
                tick();
                setBrush(b.width);
              }}
            >
              <View style={{ width: b.dot, height: b.dot, borderRadius: b.dot / 2, backgroundColor: brush === b.width ? c.primary : c.foreground }} />
            </ToolButton>
          ))}
        </View>
        <View className="flex-row">
          <ToolButton label="Undo" disabled={past.length === 0} onPress={undo}>
            <Icon name="arrow.uturn.backward" size={22} color={c.foreground} />
          </ToolButton>
          <ToolButton label="Redo" disabled={future.length === 0} onPress={redo}>
            <Icon name="arrow.uturn.forward" android="redo" size={22} color={c.foreground} />
          </ToolButton>
          <ToolButton label="Clear the canvas" disabled={strokes.length === 0} onPress={() => commit([])}>
            <Icon name="trash" size={22} color={c.foreground} />
          </ToolButton>
        </View>
      </View>
    </Screen>
  );
}

function JudgeWaiting() {
  const { game, round, artistsDone } = useGame();
  const total = round?.artistIds.length ?? 0;
  const [done, setDone] = useState(0);

  useEffect(() => {
    if (game?.online) return;
    // Simulated artists lock in one after another.
    const t = done >= total ? setTimeout(artistsDone, 1300) : setTimeout(() => setDone((d) => d + 1), 1500 + done * 450);
    return () => clearTimeout(t);
  }, [done, total, artistsDone, game?.online]);

  if (!game || !round) return null;
  const lockedIn = game.online?.done ?? done;
  return (
    <Screen>
      <PlayHeader label={`Round ${round.number} of ${game.settings.rounds}`} />
      <View className="gap-item">
        <RoleBadge role="judge" />
        <Display size={38}>The artists are drawing</Display>
        <Body className="text-muted-foreground">You're a judge for this whole game, so you don't draw. Judging opens once every drawing is locked in.</Body>
      </View>

      <Paper className="mt-group gap-inline">
        <InkText size={15} dim>
          Everyone is drawing
        </InkText>
        <InkText size={28} display>
          {round.prompt}
        </InkText>
      </Paper>

      <View className="mt-group flex-row items-end justify-between">
        <View className="flex-row items-baseline gap-stack">
          <Display size={34}>{`${lockedIn} of ${total}`}</Display>
          <Caption>locked in</Caption>
        </View>
        <Timer deadline={round.deadline} onEnd={artistsDone} />
      </View>
      <View accessibilityRole="progressbar" className="mt-item h-[10px] overflow-hidden rounded-full bg-secondary">
        <View className="h-[10px] rounded-full bg-primary" style={{ width: `${total ? (lockedIn / total) * 100 : 0}%` }} />
      </View>
    </Screen>
  );
}

export function DrawPhase() {
  const { round, you } = useGame();
  if (!round || !you) return null;
  return round.judgeIds.includes(you.id) ? <JudgeWaiting /> : <ArtistCanvas />;
}

export function SubmittedPhase() {
  const { game, round, you, finishRound } = useGame();
  const c = useThemeColors();
  const width = useContentWidth();
  const total = round?.artistIds.length ?? 0;
  const [done, setDone] = useState(Math.min(total, 2));

  useEffect(() => {
    if (game?.online) return;
    // Simulated: the other artists finish, then the judges rate in secret.
    const t = done >= total ? setTimeout(finishRound, 3600) : setTimeout(() => setDone((d) => d + 1), 1300);
    return () => clearTimeout(t);
  }, [done, total, finishRound, game?.online]);

  if (!game || !round || !you) return null;
  const mine = round.entries.find((e) => e.artistId === you.id);
  const size = Math.min(width, 320);
  const lockedIn = game.online?.done ?? done;
  const allIn = lockedIn >= total || game.phase === "judging";

  return (
    <Screen>
      <PlayHeader label={`Round ${round.number} of ${game.settings.rounds}`} />
      <Display size={44}>Locked in</Display>
      <Body className="mt-stack text-muted-foreground">Your drawing is submitted and can't be changed.</Body>

      <View className="mt-group items-center">
        <View>
          <DrawingView strokes={mine?.strokes ?? []} size={size} label="Your submitted drawing" />
          <View className="absolute bottom-3 right-3 flex-row items-center gap-inline rounded-full bg-primary px-3 py-1.5">
            <Icon name="lock.fill" size={14} color={c.primaryForeground} />
            <Text className="text-[13px] font-bold text-primary-foreground">Locked</Text>
          </View>
        </View>
      </View>
      {mine && mine.strokes.length === 0 ? (
        <Caption className="mt-item">Your canvas was empty when it went in. What should happen then is still an open question for the game.</Caption>
      ) : null}

      <View className="mt-group gap-item">
        <View className="flex-row items-center gap-item">
          <View className="w-[24px] items-center">{allIn ? <Icon name="checkmark" size={20} color={c.primary} /> : <ActivityIndicator color={c.primary} />}</View>
          <Body className="flex-1">{allIn ? `All ${total} drawings are in` : `${lockedIn} of ${total} drawings are in`}</Body>
        </View>
        <View className={cn("flex-row items-center gap-item", !allIn && "opacity-40")}>
          <View className="w-[24px] items-center">{allIn ? <ActivityIndicator color={c.primary} /> : <Icon name="eye.slash" size={20} color={c.foreground} />}</View>
          <Body className="flex-1">The judges are rating without seeing names</Body>
        </View>
      </View>
    </Screen>
  );
}
