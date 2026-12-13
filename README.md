# Called It

A fan-theory game for movie night: read the big theories, vote, pitch your own, and after the movie the host reveals who called it. iPhone (Expo) and web from one codebase, Supabase behind it. Not a betting or points game.

- App: Expo Router in `src/app/`, pure logic in `src/engine/`, data in `src/state/`, the theory pack in `src/content/theories.json`.
- Backend: Supabase project `called-it` (`vpdavvewzyyzrcpvfruq`). Schema, row level security and functions in `supabase/migrations/`.
- Web: https://ropeandruns-team-called-it.expo.app (deployed by `.github/workflows/deploy-web.yml` on every push to `main`).
- TestFlight: `docs/testflight.md`. App Store Connect text: `docs/app-store-connect.md`.

## Checks

```
npm install
npx tsc --noEmit
npm test            # tally, titles, lock, split, word filter, content pack
npm run test:db     # RLS tests on a throwaway local Postgres 16+
```

Two-user click-through on the real backend (needs Playwright with Chromium):

```
npx expo export -p web
node scripts/serve-dist.mjs dist 8081 &
node e2e/two-users.cjs
```

Fan-made. Not affiliated with Marvel or Disney.
