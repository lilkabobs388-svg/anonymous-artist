import { memo, useRef, useState } from "react";
import { type GestureResponderEvent, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { PAPER, type Stroke } from "@/lib/game/doodles";

/** A stroke as an SVG path through its points, corners rounded the way a marker rounds them. */
export function strokePath(points: number[]): string {
  const n = points.length / 2;
  if (n < 1) return "";
  let d = `M${points[0]} ${points[1]}`;
  if (n === 1) return `${d}L${points[0] + 0.5} ${points[1] + 0.5}`;
  for (let i = 1; i < n - 1; i++) {
    const x = points[i * 2];
    const y = points[i * 2 + 1];
    d += `Q${x} ${y} ${(x + points[i * 2 + 2]) / 2} ${(y + points[i * 2 + 3]) / 2}`;
  }
  return `${d}L${points[n * 2 - 2]} ${points[n * 2 - 1]}`;
}

function Strokes({ strokes, size }: { strokes: Stroke[]; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1000 1000">
      {strokes.map((s, i) => (
        <Path key={i} d={strokePath(s.points)} stroke={s.color} strokeWidth={s.width} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
    </Svg>
  );
}

const SavedStrokes = memo(Strokes);

type DrawingProps = { strokes: Stroke[]; size: number; radius?: number; label?: string };

/** A finished drawing on its paper sheet. */
export function DrawingView({ strokes, size, radius = 16, label = "Drawing" }: DrawingProps) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{ width: size, height: size, borderRadius: radius, overflow: "hidden", backgroundColor: PAPER }}
    >
      <SavedStrokes strokes={strokes} size={size} />
    </View>
  );
}

type SketchpadProps = { size: number; strokes: Stroke[]; color: string; width: number; onStroke: (stroke: Stroke) => void };

/** The drawing surface: one finger or the mouse leaves a stroke in the picked colour and brush size. */
export function Sketchpad({ size, strokes, color, width, onStroke }: SketchpadProps) {
  const [live, setLive] = useState<Stroke | null>(null);
  const liveRef = useRef<Stroke | null>(null);

  const at = (e: GestureResponderEvent): [number, number] => {
    const clamp = (v: number) => Math.round(Math.min(1000, Math.max(0, (v / size) * 1000)));
    return [clamp(e.nativeEvent.locationX), clamp(e.nativeEvent.locationY)];
  };
  const finish = () => {
    const stroke = liveRef.current;
    liveRef.current = null;
    setLive(null);
    if (stroke) onStroke(stroke);
  };

  return (
    <View
      accessible
      accessibilityLabel="Drawing canvas"
      style={{ width: size, height: size, borderRadius: 18, overflow: "hidden", backgroundColor: PAPER }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        const [x, y] = at(e);
        liveRef.current = { color, width, points: [x, y] };
        setLive(liveRef.current);
      }}
      onResponderMove={(e) => {
        const stroke = liveRef.current;
        if (!stroke) return;
        const [x, y] = at(e);
        const p = stroke.points;
        if (Math.abs(x - p[p.length - 2]) + Math.abs(y - p[p.length - 1]) < 5) return;
        liveRef.current = { ...stroke, points: [...p, x, y] };
        setLive(liveRef.current);
      }}
      onResponderRelease={finish}
      onResponderTerminate={finish}
    >
      <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0 }}>
        <SavedStrokes strokes={strokes} size={size} />
      </View>
      {live ? (
        <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0 }}>
          <Strokes strokes={[live]} size={size} />
        </View>
      ) : null}
    </View>
  );
}
