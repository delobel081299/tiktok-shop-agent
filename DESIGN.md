---
name: ShopAgent
mode: operate
colors:
  sapin-950: "#0b1d18"
  sapin-900: "#12302a"
  sapin-800: "#17413a"
  sapin-700: "#1d5a4e"
  sapin-600: "#237262"
  sapin-500: "#2e8a76"
  sapin-300: "#86c7b4"
  sapin-100: "#d9efe7"
  sapin-50: "#eef7f3"
  ink: "#161b1a"
  ink-muted: "#5d6866"
  line: "#dde3e1"
  ground: "#f2f5f4"
  surface: "#ffffff"
  ambre-600: "#b7700f"
  ambre-100: "#f8ead2"
  brique-600: "#b4442a"
  brique-100: "#f6ddd5"
typography:
  body:
    fontFamily: "Hanken Grotesk Variable"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Hanken Grotesk Variable"
    fontSize: 13px
    fontWeight: 500
  caption:
    fontFamily: "Hanken Grotesk Variable"
    fontSize: 11px
    fontWeight: 560
  title:
    fontFamily: "Hanken Grotesk Variable"
    fontSize: 17px
    fontWeight: 650
  heading:
    fontFamily: "Hanken Grotesk Variable"
    fontSize: 20px
    fontWeight: 650
  headline:
    fontFamily: "Hanken Grotesk Variable"
    fontSize: 24px
    fontWeight: 650
    letterSpacing: -0.015em
  figure:
    fontFamily: "Hanken Grotesk Variable"
    fontSize: 28px
    fontWeight: 600
    fontFeature: "tnum"
rounded:
  sm: 4px
  md: 6px
  lg: 10px
spacing:
  xs: 6px
  sm: 10px
  md: 16px
  lg: 24px
  xl: 40px
---

# Design System: ShopAgent

## Overview

**North star: « le registre de la maison »** — the working ledger of a French brand's creator
partnerships. ShopAgent is an Operate surface: a brand or agency manager spends the working day in it,
on a laptop, in an office. Scanability and density come first; the brand lives in the precise details.

Anti-references (rejected on purpose): warm cream grounds, purple→coral gradients, sparkle icons for AI,
greeting + four stat cards dashboards, identical rounded cards with soft shadows, tracked-capital
eyebrows, middle-dot meta strings, decorative status dots, arrows glued to links.

## Colors

### Primary
- **Vert sapin** (`sapin-*`): the shell and the signature. The navigation rail is `sapin-900`; the stage
  track and the primary action use `sapin-600` / `sapin-700`; selected rows and active nav use
  `sapin-50` / `sapin-100`. Commerce, durability, a French *maison* — not a tech-startup violet.

### Secondary (state only)
- **Ambre** (`ambre-600` / `ambre-100`): waiting on someone — follow-ups due, brand to-dos, medium scores.
- **Brique** (`brique-600` / `brique-100`): stopped, declined, destructive actions, errors.

### Neutral
- **Ink** `#161b1a` text, **ink-muted** `#5d6866` secondary text (≥4.5:1 on surface and ground),
  **line** `#dde3e1` structural borders, **ground** `#f2f5f4` page, **surface** `#ffffff` panels.
  One grey family, slightly green-tinted, never mixed with warm greys.

### Named rules
- Colour carries meaning: the accent marks the primary action, the current selection and pipeline
  progress, nothing else. No gradients anywhere.
- Dark mode is the same world: rail `sapin-950`, ground `#0d1311`, surface `#131b18`, accent `sapin-300`.

## Typography

One family, **Hanken Grotesk** (variable 100–900), self-hosted. Chosen over Schibsted Grotesk because its tabular figures keep normal-width punctuation (« 16 483,80 € » stays tight). Fixed role scale (ratio ≈ 1.15),
no fluid headings. All figures use tabular numerals.

### Hierarchy
- **Headline** (650, 24px, 1.2): page titles, one per screen.
- **Heading** (650, 20px, 1.25): the title of a standalone screen's single card (invitation, TikTok
  authorisation, brand creation, error page).
- **Title** (650, 17px, 1.3): panel titles.
- **Body** (400, 15px, 1.5): text, tables (14px in dense tables), max 72ch for prose.
- **Label** (500, 13px): field labels, table headers, captions. Sentence case, never tracked capitals.
- **Caption** (560, 11px): badges and keyboard hints only. The floor for functional text; nothing smaller.
- **Figure** (600, 28px, tnum): the KPI strip only.

## Elevation

Flat and tonal: structure comes from 1px `line` borders and the ground/surface contrast. Shadows only on
things that float (menus, popovers, modals, drawers, the selection bar): `0 8px 24px -8px rgb(0 0 0 / .18),
0 2px 6px rgb(0 0 0 / .06)`.

## Components

- **Buttons**: radius `md` (6px), 36px high, `sapin-700` filled for the one primary action per area,
  `default` (bordered) otherwise. Press feedback `scale(0.97)`.
- **Panels**: surface + 1px line + radius `lg` (10px). Never a panel inside a panel; inner groups are
  separated by dividers.
- **Tables** before cards. Headers in label style, numbers right-aligned and tabular.
- **Badges**: radius `sm`, sentence case, filled only for state (`ambre`, `brique`) or the score.
- **Signature — the stage track**: every collaboration's progress is drawn as five connected segments
  (Invité → Accepté → Échantillon → Vidéo → Ventes) filled in `sapin` up to its stage. It appears in
  tables, the pipeline, the dashboard funnel and the sign-in page. Stopped/declined tracks turn `brique`.

## Layout

- Shell: coloured rail on the left (≥ 62em), top bar with burger below. Page content max 1280px,
  24–32px gutters.
- One KPI strip per dashboard, divided by hairlines, not cards.
- Every data region has four states: loading (skeleton in the shape of the content), empty (what goes
  here + the one action that fills it), error (what broke + retry), full.

## Motion

State, never decoration: 120–180ms ease-out on colour, opacity and transform only. No entrance
animations, no bounce. Respect `prefers-reduced-motion`.
