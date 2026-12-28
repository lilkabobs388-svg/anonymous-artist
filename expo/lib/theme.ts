import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Anonymous Artist: a juried show's entry tags in poster paint. Ultramarine ground, paper sheets, cadmium yellow, stamped motion.
// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#2b35c9",
    foreground: "#ffffff",
    card: "#ffffff",
    cardForeground: "#14163a",
    primary: "#ffcc1a",
    primaryForeground: "#14163a",
    secondary: "#3e49d4",
    secondaryForeground: "#ffffff",
    muted: "#3e49d4",
    mutedForeground: "#d2d6fa",
    destructive: "#ff968c",
    destructiveForeground: "#14163a",
    border: "#545fe0",
    input: "#1f28a8",
    primaryEdge: "#c99a00",
  },
  dark: {
    background: "#10133f",
    foreground: "#ffffff",
    card: "#1d2166",
    cardForeground: "#ffffff",
    primary: "#ffd23f",
    primaryForeground: "#14163a",
    secondary: "#252a78",
    secondaryForeground: "#ffffff",
    muted: "#252a78",
    mutedForeground: "#b2b8f0",
    destructive: "#ff968c",
    destructiveForeground: "#14163a",
    border: "#343a92",
    input: "#090b2c",
    primaryEdge: "#c99a00",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
