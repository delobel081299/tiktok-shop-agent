---
name: app-screens
description: Rules for ShopAgent's working screens (dashboard, tables, pipeline, settings) so they read as a trustworthy tool, not a generated page. Use before building or changing any screen under src/app/(app), together with DESIGN.md, the impeccable skill (Operate mode) and make-interfaces-feel-better.
---

# App screens (ShopAgent)

Adapted from Hallmark's "App screens" rules (github.com/Nutlope/hallmark, MIT) and Impeccable's Operate mode,
for this project's stack (Next.js, Mantine 9, CSS Modules — no Tailwind, no shadcn).

## Read first

1. `DESIGN.md` at the repository root: tokens, type scale, signature, rules. It wins over anything here.
2. `.claude/skills/impeccable/reference/craft-floor.md` before any UI edit.
3. `src/theme.ts` is the only place colours, fonts, radii and shadows are defined.

## The bar

Someone fluent in affiliate tools should trust the screen at once; the tool disappears into the task.

- **Density is the design.** Controls 32–40px. Tables before cards. Numbers right-aligned, tabular.
- **Colour has jobs.** `sapin` = primary action, selection, pipeline progress. `ambre` = waiting on someone.
  `brique` = stopped, destructive, error. Everything else is the grey family. No gradients.
- **One container recipe.** `Paper withBorder` (radius lg, no shadow). Never a panel inside a panel:
  group inside a panel with dividers. Shadows only on floating layers.
- **The signature** is the stage track (`src/components/stage-track.tsx`). Use it wherever a
  collaboration's progress is shown; do not invent another progress visual.
- **Figures are the product's own.** A KPI is a label + figure + one factual line. No icon tiles,
  no trend arrows, no "Nouveau" badges, no invented metrics.
- **Four states for every data region:** loading (skeleton shaped like the content — see
  `src/app/(app)/loading.tsx`), empty (what goes here + the one action that fills it), error (what broke
  + retry — see `error.tsx`), full.
- **State lives in the URL** (filters, period, campaign). Destructive actions are confirmed.
- **Motion is state, never decoration.** 120–180ms ease-out on colour/opacity/transform. Press feedback
  comes from `theme.activeClassName` (`.sa-press`).

## Never

- Greeting headers ("Bonjour Camille") above stat cards; identical card grids; cards in cards.
- Tracked capitals or eyebrows above headings; middle-dot meta strings (`A · B · C`); arrows glued to
  link text; decorative status dots; emoji in UI copy; sparkle icons to mean "AI".
- Em dashes as empty values (use `–`) or as copy punctuation.
- Skipped heading levels: one `h1` per page (`PageHeader`), panels use `Title order={2} size="h3"`.

## Verify before handing back

1. Screenshot the changed screens at 1440px and 390px, light and dark.
2. Snapshot the rendered pages and run `.claude/skills/impeccable/scripts/impeccable detect <files.html>`
   (the plain `src/` scan cannot see rendered contrast or spacing). Fix every finding or justify it.
