# Fridger

Shared shopping list → pantry → LLM meal suggestions, for one household (2 users), installable as a PWA on Android.

Full rationale lives in `fridge-app-plan.md` and the plan at
`C:\Users\Home\.claude\plans\i-want-to-bulid-bright-parasol.md`. This file is
just the rules to enforce day to day.

## Stack

React + Vite + TypeScript + Tailwind v4. TanStack Query for server state
(polling via `refetchInterval`, not Supabase Realtime), persisted to
localStorage via `@tanstack/react-query-persist-client` so the last-fetched
data renders offline/on cold start — reads only; writes still need a live
connection. Supabase for Postgres + Auth + RLS. Three Supabase Edge Functions
are the only server-side code in this project: `supabase/functions/suggest-meals`
(holds the Gemini key, does the meal-suggestion LLM call),
`supabase/functions/parse-recipe` (holds the Gemini key, turns pasted text/a
picture/a website link into a structured recipe for the Recipes tab, or into
just a list of items for the Shopping tab), and
`supabase/functions/mcp` (MCP protocol server exposing shopping list/pantry
tools to connected LLM apps like Claude, plus household MCP-token issuance).
No FastAPI, no separate backend framework, no fourth function without
updating this file.

## The two boundaries that matter

1. **`src/domain/` imports nothing from React, Supabase, or any framework.**
   Plain TypeScript, pure functions, unit-tested with Vitest. This is where
   `normalizeName`, `purchaseItem`, `pantryHash`, etc. live.
2. **Every LLM prompt string lives in its function's `prompt.ts`**
   (`suggest-meals/prompt.ts`, `parse-recipe/prompt.ts`). Nowhere else. The
   Gemini adapter is swappable — don't hardcode a provider assumption
   outside these functions.

If you only enforce two things in review, enforce these.

## Commands

- `npm run dev` — dev server. Develop in Chrome (device emulation); only
  touch a real phone at slice boundaries.
- `npm run build` — typecheck (`tsc -b`) + bundle. Must pass before a slice
  is done.
- `npx vitest run` — domain unit tests.
- `npx supabase ...` — CLI for migrations/functions (once linked).
- `npm run build && netlify deploy --prod --dir=dist` — deploy to production
  (https://fridger-app.netlify.app). Frontend only; the Edge Functions
  deploy separately via `npx supabase functions deploy suggest-meals`,
  `npx supabase functions deploy parse-recipe`, and `npx supabase functions
  deploy mcp`, and migrations via `npx supabase db push`.
- `python3 scripts/sync-icon-color.py '#rrggbb'` — after changing
  `--color-primary` in `src/index.css`, run this with the same hex to
  recolor `favicon.svg`, the three PWA icon PNGs, `index.html`'s
  `theme-color` meta tag, and `vite.config.ts`'s PWA manifest `theme_color`
  to match. These can't reference the CSS variable directly (favicon/PNGs
  load outside the page's DOM; theme-color is a plain meta attribute; the
  manifest is generated at build time — and for an *installed* PWA it's the
  manifest's `theme_color`, not the HTML meta tag, that Android actually
  uses for the status bar), so this script is what keeps them in sync
  instead of hand-editing six files.

## Size limits

Files ≤150 lines. Functions ≤40 lines (not 20 — that drives artificial
splitting). One concern per file under `features/*`.

## Hard rules

- Never put the Gemini key, or any secret, under `src/`. It belongs in
  Supabase Function secrets only. The anon key in `.env.local` is public by
  design and is fine in `src/shared/supabase.ts`.
- Never bypass RLS from the client. The Edge Function is the only place that
  may run with elevated privilege, and it must check household membership
  itself before touching anything.
- `quantity` + `unit` live on shopping/pantry items (quantity: positive
  numeric, default 1; unit: `src/domain/units.ts`'s fixed `UNITS` —
  `'count' | 'g' | 'kg' | 'ml' | 'l'`, default `'count'`). Merging (a
  duplicate add to the pending list, or a purchase merging into an existing
  pantry row) converts within a unit group (`g`↔`kg`, `ml`↔`l`, via
  `domain/units.ts`'s `convertQuantity`) and adds; across incompatible
  groups (e.g. `kg` vs `ml`) it does **not** merge — a second row is added
  instead, never a guessed conversion. `UNITS` is a small fixed set, not a
  general unit-conversion table users can extend or a picker for arbitrary
  strings — don't add new units without updating `convertQuantity`'s
  groups. `details` stays a single free-text field, nullable, for anything
  quantity+unit don't capture ("organic", "the red one", "a bag") — still
  no ingredient taxonomy.
- Name normalization is `lowercase + trim + collapse whitespace`, nothing
  more. Do not add English singularization/stemming — it corrupts Hebrew
  input, and this app takes mixed Hebrew/English entry.
- No new dependencies without asking first.
- No reformatting or restructuring files outside the current slice's scope.
- Don't build a real rule-based recipe engine as the LLM fallback. The
  fallback is a fixed list of ~3 staples, or an honest "try again" — see the
  plan, §5.
- Language is per-household (`households.language`, 'en'|'he'), not per-user
  or browser-detected. UI copy lives in `src/shared/i18n/` — one file per
  language (`en.ts`, `he.ts`), combined by `index.ts`, which is also where
  `t()`/`TKey`/`Language` are exported from; everything outside this folder
  still imports from `@/shared/i18n` as one module, not the per-language
  files directly. `he.ts` is typed against `en.ts`'s keys (not its own
  `as const`), so a key added to one side and forgotten on the other is a
  type error, not a silent runtime fallback. Read it with `useLanguage()`
  from the household feature, not a new i18n library. Auth/household-setup
  screens run before a household exists and stay English-only by design. In
  the LLM prompt, each `uses` entry's `name` must stay the pantry's exact
  string regardless of language — translating it would break
  `matchUsedIngredients()`'s exact-match "cooked this" deduction; its
  `quantity`/`unit` are how much of that pantry entry the recipe uses (the
  model picks whichever of `UNITS` fits), converted into the pantry row's
  own unit and subtracted (or fully consuming, at zero) when "cooked this"
  fires — see `domain/matchIngredients.ts`. Displaying a unit (e.g. `kg` →
  "ק"ג") is a UI concern, not a domain one: `domain/units.ts`'s
  `formatQuantity` takes an already-translated `unitLabel` string rather
  than importing `t()` itself, same as `formatMealShareText`'s `labels` —
  call sites (`QuantityEditor`, `SuggestionCard`, `shareMeal.ts`) do the
  `t(\`unit_${unit}\`)` lookup and pass the result in, keeping `domain/`
  framework- and i18n-free per the boundary above.

## Build order

Vertical slices (see the plan for detail): 0 skeleton → 1 shared list → 2
purchase→pantry → 3 consume → 4 LLM suggestions → 5 preferences/expiry → 6
polish. All done. One slice per session, commit at the end of each, `/clear`
between.

dont add co-author to commits
