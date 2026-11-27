"use client";

import {
  ActionIcon,
  Badge,
  Button,
  Card,
  createTheme,
  type CSSVariablesResolver,
  type MantineColorsTuple,
  Modal,
  Paper,
  SegmentedControl,
  Select,
  TextInput,
  Tooltip,
} from "@mantine/core";

/**
 * ShopAgent design system — defined once here. Sober, premium: warm paper neutrals,
 * deep ink primary, coral accent used sparingly for highlights.
 */

// Deep ink-violet, primary actions & navigation
const ink: MantineColorsTuple = ["#f1f0fa", "#dfdcf0", "#bcb6e2", "#968dd3", "#776cc6", "#6357bf", "#584bbc", "#493ca6", "#403595", "#2f2770"];
// Coral accent (TikTok-adjacent warmth without copying its branding)
const coral: MantineColorsTuple = ["#fff0ef", "#ffdedb", "#fbbbb5", "#f6958c", "#f2756a", "#f06155", "#ef5649", "#d5463b", "#be3d33", "#a6312a"];
// Warm neutral grey
const sand: MantineColorsTuple = ["#f8f7f4", "#efede8", "#e2dfd7", "#cfcbc0", "#b3ae9f", "#8f8a7b", "#6f6a5e", "#535046", "#38362f", "#1f1e1a"];
// Ink-tinted dark palette (dark[7] = body/surfaces, dark[6] = inputs/cards, dark[4] = borders)
const dark: MantineColorsTuple = ["#d4d2de", "#b0adbf", "#8e8aa0", "#6e6a82", "#3d3a4b", "#2c2a37", "#211f2a", "#17161e", "#121118", "#0c0b10"];
const mint: MantineColorsTuple = ["#e9fbf3", "#d6f3e6", "#aee6cb", "#82d8ae", "#5ecc96", "#47c586", "#39c17d", "#2aaa6a", "#1f975d", "#0a834e"];

export const theme = createTheme({
  primaryColor: "ink",
  primaryShade: { light: 7, dark: 4 },
  colors: { ink, coral, sand, mint, dark },
  black: "#16151d",
  white: "#ffffff",
  fontFamily: "var(--font-geist-sans), Inter, system-ui, -apple-system, sans-serif",
  fontFamilyMonospace: "var(--font-geist-mono), ui-monospace, monospace",
  headings: {
    fontFamily: "var(--font-geist-sans), Inter, system-ui, sans-serif",
    fontWeight: "640",
    sizes: {
      h1: { fontSize: "1.75rem", lineHeight: "1.2" },
      h2: { fontSize: "1.375rem", lineHeight: "1.25" },
      h3: { fontSize: "1.125rem", lineHeight: "1.3" },
      h4: { fontSize: "1rem", lineHeight: "1.35" },
    },
  },
  defaultRadius: "md",
  radius: { xs: "4px", sm: "6px", md: "10px", lg: "14px", xl: "20px" },
  spacing: { xs: "8px", sm: "12px", md: "16px", lg: "24px", xl: "32px" },
  shadows: {
    xs: "0 1px 2px rgba(22, 21, 29, 0.05)",
    sm: "0 1px 3px rgba(22, 21, 29, 0.06), 0 1px 2px rgba(22, 21, 29, 0.04)",
    md: "0 6px 16px -6px rgba(22, 21, 29, 0.12), 0 2px 4px rgba(22, 21, 29, 0.04)",
    lg: "0 16px 40px -12px rgba(22, 21, 29, 0.18)",
    xl: "0 24px 60px -16px rgba(22, 21, 29, 0.25)",
  },
  cursorType: "pointer",
  focusRing: "auto",
  defaultGradient: { from: "ink.7", to: "coral.5", deg: 125 },
  components: {
    Button: Button.extend({ defaultProps: { radius: "md", fw: 560 } }),
    ActionIcon: ActionIcon.extend({ defaultProps: { variant: "subtle", color: "gray", radius: "md" } }),
    Badge: Badge.extend({ defaultProps: { variant: "light", radius: "sm", fw: 560 }, styles: { root: { textTransform: "none", letterSpacing: 0 } } }),
    Card: Card.extend({ defaultProps: { withBorder: true, radius: "lg", padding: "lg", shadow: "xs" } }),
    Paper: Paper.extend({ defaultProps: { radius: "lg" } }),
    Modal: Modal.extend({ defaultProps: { radius: "lg", centered: true, overlayProps: { backgroundOpacity: 0.4, blur: 3 } } }),
    TextInput: TextInput.extend({ defaultProps: { radius: "md" } }),
    Select: Select.extend({ defaultProps: { radius: "md", allowDeselect: false } }),
    SegmentedControl: SegmentedControl.extend({ defaultProps: { radius: "md" } }),
    Tooltip: Tooltip.extend({ defaultProps: { withArrow: true, openDelay: 200, multiline: true, maw: 320 } }),
  },
  other: { appName: "ShopAgent" },
});

/** App-level surface tokens, light & dark. Used in CSS Modules as var(--app-*). */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {
    "--app-navbar-width": "248px",
  },
  light: {
    "--mantine-color-body": "#ffffff",
    "--app-canvas": "#f7f6f3",
    "--app-surface": "#ffffff",
    "--app-surface-muted": "#f2f0eb",
    "--app-border": "#e6e3dc",
    "--app-text-muted": "#6f6a5e",
    "--app-nav-active": "#ebe9f7",
    "--app-highlight": "#ef5649",
  },
  dark: {
    "--mantine-color-body": "#17161e",
    "--app-canvas": "#0f0e14",
    "--app-surface": "#17161e",
    "--app-surface-muted": "#1d1c25",
    "--app-border": "#2a2833",
    "--app-text-muted": "#9a96a8",
    "--app-nav-active": "#252242",
    "--app-highlight": "#f2756a",
  },
});
