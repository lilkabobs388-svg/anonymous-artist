import { useWindowDimensions } from "react-native";

import { READABLE_WIDTH } from "@/lib/layout";

/** Width of the readable column inside its side margins. */
export function useContentWidth(margin = 20): number {
  const { width } = useWindowDimensions();
  return Math.min(width, READABLE_WIDTH) - margin * 2;
}
