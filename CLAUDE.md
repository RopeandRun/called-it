# Called It: notes for Claude

Owner: DJ Bassett. Small fan-theory app for a movie night with about 8 friends (Friday Dec 19, 2026; votes lock 2026-12-20T00:00:00Z). DJ is new to app development: explain steps plainly.

## Rules

- Not a betting or points game. No wagers, points or money. The only tally is "theories called".
- Ship `src/content/theories.json` exactly as given. Don't rewrite theory text.
- No Marvel or Disney logos, artwork, stills or screenshots. No "Avengers" or "Marvel" in the app name, subtitle or icon. Keep "Fan-made. Not affiliated with Marvel or Disney." on Welcome and in Settings.
- Dark mode only. Colors and fonts in `src/theme.ts` (Oswald headings, Inter body). Taps at least 44 points.
- Copy: plain, short, no em dashes.
- Security lives in the database (`supabase/migrations`), not just the UI: others' votes hidden until lock, writes refused after lock, only the host writes results, lock mode and hidden. Add a test to `supabase/tests/rls.test.sql` for any new rule.
- The word list is in two places (`src/content/blocked-words.json` and `has_blocked_words` in the first migration). `npm test` checks they match.
- New migrations: add a file in `supabase/migrations/` and apply it to the project too.

## Before calling work done

`npx tsc --noEmit && npm test && npm run test:db`

In Claude's cloud sandbox, prefix `npx expo install` and `npx expo export` with `EXPO_OFFLINE=1`.
