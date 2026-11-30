# ShopAgent — instructions for coding agents

- Product, architecture and conventions: `PLAN.md`, `README.md`.
- Interface 100 % in French; code, identifiers and commits in English.
- No Tailwind, no shadcn/ui: Mantine 9 + CSS Modules, tokens in `src/theme.ts`.
- **Any UI change:** read `DESIGN.md`, then follow the `app-screens` skill, the `impeccable` skill
  (Operate mode, `reference/craft-floor.md`) and `make-interfaces-feel-better`. Verify with screenshots and
  `impeccable detect` on rendered pages before calling it done.
- Every query on a tenant table goes through `orgWhere()`; keep `tests/org-isolation.test.ts` green.
- All TikTok calls go through `TikTokShopClient`; never scrape or automate a browser against TikTok.
