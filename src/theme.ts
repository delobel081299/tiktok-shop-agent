"use client";

import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Checkbox,
  createTheme,
  type CSSVariablesResolver,
  defaultVariantColorsResolver,
  Drawer,
  getAutoContrastValue,
  getContrastColor,
  type MantineColorsTuple,
  type MantineTheme,
  Menu,
  Modal,
  Paper,
  parseThemeColor,
  Popover,
  SegmentedControl,
  Select,
  Tabs,
  TextInput,
  Tooltip,
  type VariantColorsResolver,
} from "@mantine/core";

/**
 * ShopAgent design system — see DESIGN.md (source of truth).
 * Operate surface: vert sapin shell & signature, one green-tinted grey family, ambre/brique for state only.
 */

const sapin: MantineColorsTuple = ["#eef7f3", "#d9efe7", "#b3dfcf", "#86c7b4", "#57ad95", "#2e8a76", "#237262", "#1d5a4e", "#17413a", "#12302a"];
const ambre: MantineColorsTuple = ["#fdf6ea", "#f8ead2", "#f0d3a3", "#e7b96f", "#dba043", "#c9861f", "#b7700f", "#96590c", "#74440b", "#523009"];
const brique: MantineColorsTuple = ["#fcefeb", "#f6ddd5", "#ecb8a9", "#e0907b", "#d36e55", "#c4563b", "#b4442a", "#933622", "#712a1b", "#4f1d13"];
// One grey family, slightly green-tinted (never mixed with warm greys).
const gray: MantineColorsTuple = ["#f6f8f7", "#eef1f0", "#dde3e1", "#c5cecb", "#a7b2ae", "#87938f", "#5d6866", "#48524f", "#2f3634", "#161b1a"];
const dark: MantineColorsTuple = ["#dfe7e4", "#b9c5c1", "#9aa7a3", "#74827d", "#3a4642", "#2a3431", "#1d2623", "#131b18", "#0d1311", "#080c0b"];

/**
 * Mantine decides the text colour of a filled `color="x"` surface once, against the LIGHT primary shade,
 * and reuses it in dark mode, where the fill is the much lighter shade 3 (white on sapin-300 ≈ 1.9:1).
 * `cssVariablesResolver` publishes the right contrast colour per scheme as `--app-<color>-contrast`;
 * this returns that variable for a theme colour without an explicit shade (shaded colours are already
 * judged on the real shade), or undefined to keep Mantine's value.
 */
function schemeContrast(color: string | undefined, theme: MantineTheme, autoContrast?: boolean): string | undefined {
  if (!getAutoContrastValue(autoContrast, theme)) return undefined;
  const parsed = parseThemeColor({ color: color || theme.primaryColor, theme });
  return parsed.isThemeColor && parsed.shade === undefined ? `var(--app-${parsed.color}-contrast)` : undefined;
}

const variantColorResolver: VariantColorsResolver = (input) => {
  const resolved = defaultVariantColorsResolver(input);
  if (input.variant !== "filled") return resolved;
  const color = schemeContrast(input.color, input.theme, input.autoContrast);
  return color ? { ...resolved, color } : resolved;
};

const floating = "0 8px 24px -8px rgb(0 0 0 / 0.18), 0 2px 6px rgb(0 0 0 / 0.06)";

export const theme = createTheme({
  primaryColor: "sapin",
  primaryShade: { light: 7, dark: 3 },
  colors: { sapin, ambre, brique, gray, dark },
  black: "#161b1a",
  white: "#ffffff",
  fontFamily: "'Hanken Grotesk Variable', ui-sans-serif, system-ui, sans-serif",
  fontFamilyMonospace: "ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSizes: { xs: "0.75rem", sm: "0.8125rem", md: "0.9375rem", lg: "1.0625rem", xl: "1.25rem" },
  lineHeights: { xs: "1.4", sm: "1.45", md: "1.5", lg: "1.5", xl: "1.4" },
  headings: {
    fontFamily: "'Hanken Grotesk Variable', ui-sans-serif, system-ui, sans-serif",
    fontWeight: "650",
    sizes: {
      h1: { fontSize: "1.5rem", lineHeight: "1.2" },
      h2: { fontSize: "1.25rem", lineHeight: "1.25" },
      h3: { fontSize: "1.0625rem", lineHeight: "1.3" },
      h4: { fontSize: "0.9375rem", lineHeight: "1.35" },
    },
  },
  defaultRadius: "md",
  radius: { xs: "3px", sm: "4px", md: "6px", lg: "10px", xl: "14px" },
  spacing: { xs: "6px", sm: "10px", md: "16px", lg: "24px", xl: "40px" },
  shadows: { xs: "none", sm: "none", md: floating, lg: floating, xl: floating },
  cursorType: "pointer",
  focusRing: "auto",
  activeClassName: "sa-press",
  autoContrast: true,
  variantColorResolver,
  components: {
    Button: Button.extend({ defaultProps: { radius: "md", fw: 560 } }),
    ActionIcon: ActionIcon.extend({ defaultProps: { variant: "subtle", color: "gray", radius: "md" } }),
    Badge: Badge.extend({ defaultProps: { variant: "light", radius: "sm", fw: 560, size: "md" }, styles: { root: { textTransform: "none", letterSpacing: 0, height: "auto", lineHeight: 1.25, paddingBlock: 3, minWidth: "max-content" } } }),
    Checkbox: Checkbox.extend({
      vars: (theme, props) => {
        if (props.iconColor || (props.variant && props.variant !== "filled")) return { root: {} };
        return { root: { "--checkbox-icon-color": schemeContrast(props.color, theme, props.autoContrast) } };
      },
    }),
    Card: Card.extend({ defaultProps: { withBorder: true, radius: "lg", padding: "lg", shadow: "none" } }),
    Paper: Paper.extend({ defaultProps: { radius: "lg" } }),
    Modal: Modal.extend({ defaultProps: { radius: "lg", centered: true, shadow: "md", overlayProps: { backgroundOpacity: 0.35 } } }),
    Drawer: Drawer.extend({ defaultProps: { overlayProps: { backgroundOpacity: 0.25 } } }),
    Menu: Menu.extend({ defaultProps: { shadow: "md", radius: "md" } }),
    Popover: Popover.extend({ defaultProps: { shadow: "md", radius: "md" } }),
    TextInput: TextInput.extend({ defaultProps: { radius: "md" } }),
    Select: Select.extend({ defaultProps: { radius: "md", allowDeselect: false } }),
    SegmentedControl: SegmentedControl.extend({ defaultProps: { radius: "md" } }),
    Tabs: Tabs.extend({ defaultProps: { radius: "md" } }),
    Tooltip: Tooltip.extend({ defaultProps: { withArrow: true, openDelay: 250, multiline: true, maw: 320 } }),
  },
  other: { appName: "ShopAgent" },
});

/** `--app-<color>-contrast`: text colour on that colour's filled shade in this scheme (see schemeContrast). */
function contrastVariables(theme: MantineTheme, colorScheme: "light" | "dark"): Record<string, string> {
  return Object.fromEntries(
    Object.keys(theme.colors).map((name) => [`--app-${name}-contrast`, getContrastColor({ color: name, theme, colorScheme, autoContrast: true })]),
  );
}

/** Surface tokens, light & dark. Used in CSS Modules as var(--app-*). */
export const cssVariablesResolver: CSSVariablesResolver = (theme) => ({
  variables: {},
  light: {
    ...contrastVariables(theme, "light"),
    "--mantine-color-body": "#ffffff",
    "--mantine-color-text": "#161b1a",
    "--mantine-color-dimmed": "#5d6866",
    "--mantine-color-placeholder": "#6b7673",
    "--mantine-color-default-border": "#dde3e1",
    "--app-canvas": "#f2f5f4",
    "--app-surface": "#ffffff",
    "--app-surface-muted": "#f6f8f7",
    "--app-border": "#dde3e1",
    "--app-text-muted": "#5d6866",
    "--app-rail": "#12302a",
    "--app-rail-text": "#d3e4de",
    "--app-rail-muted": "#8fb0a6",
    "--app-rail-active": "#1d4a40",
    "--app-rail-border": "#1f4239",
    "--app-select": "#eef7f3",
    "--app-track-empty": "#dde3e1",
    "--app-track-fill": "#237262",
  },
  dark: {
    ...contrastVariables(theme, "dark"),
    "--mantine-color-body": "#131b18",
    "--mantine-color-text": "#e3ebe8",
    "--mantine-color-dimmed": "#9aa7a3",
    "--mantine-color-placeholder": "#8b9894",
    "--mantine-color-default-border": "#2a3431",
    "--app-canvas": "#0d1311",
    "--app-surface": "#131b18",
    "--app-surface-muted": "#18221f",
    "--app-border": "#2a3431",
    "--app-text-muted": "#9aa7a3",
    "--app-rail": "#0b1d18",
    "--app-rail-text": "#cfe0da",
    "--app-rail-muted": "#7f9b92",
    "--app-rail-active": "#17413a",
    "--app-rail-border": "#163029",
    "--app-select": "#16302a",
    "--app-track-empty": "#2a3431",
    "--app-track-fill": "#86c7b4",
  },
});
