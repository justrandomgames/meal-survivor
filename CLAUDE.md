# Meal Survivor: repo guide for Claude

Arthur's game (designer and owner); Robert is product lead. Part of Just Random Games. Read `docs/PRD.md` first; the frame brief for every game is `~/Desktop/Code/snack-picker/docs/NEW-GAME-FRAME.md`, Snack Picker is the reference implementation, and this repo is scaffolded from Poison Drink (`~/Desktop/Code/poison-drink`).

## Rules of the road

- **Rules are pure functions** in `js/game.js`: no DOM, RNG injected, plain JSON state. Every rule and every way a round or match ends has a test.
- **Check every rule change for fairness before building it**, with rough numbers (the PRD's Fairness math has the table and how it was worked out), and log it in the PRD's decisions table with the date. The knockouts are picked without looking at the picks; keep it that way, or the first picker gets an edge.
- **Knockouts are rolled and saved with the second pick, before the countdown,** so a reload never re-rolls a round. `round.shown` counts the knockouts revealed so far, so a reload resumes mid-reveal (the countdown replays only if none had been shown).
- A match is three rounds, all played, 1 point each. A round is a main round plus any bonus rounds it takes to settle a tie; `roundNumber` doesn't move on during bonus rounds, and `history` holds each round's winner for the dots.
- Match stages: `rounds` (playing `round`) → `result` (showing `last`; the next play waits in `round`) → `rounds` …, until round 3 has a winner: `finished`.
- Tests: `npm test` (runs `node --test tests/*.test.js`; the glob matters).
- Dev server: `npm run serve` on port **8767**, or the `meal-survivor` entry in `.claude/launch.json`.
- Storage key `meal-survivor:v1`. When the saved shape changes, upgrade old saves in `upgradeMatch` instead of throwing them away.
- Service worker: code network-first with `no-cache`, art cache-first. When a picture changes, give it a new file name (phones can hold the old one in caches) and bump `VERSION` in `sw.js`. Not registered on localhost.
- No runtime dependencies, CDNs, analytics or third-party requests. No sound. Portrait only. No characters or mascots.
- **Art is unbranded** (no text, logos, brand looks), and the animals are friendly and never shown as food. Regenerate with `tools/art/generate.py` and review every image with `tools/art/sheet.py` at full and phone size. See `docs/ART-SPEC.md`.

## Testing in the preview pane

- Play at 375×812 and 375×548, cover every way a round ends (one out, both safe, both out, a bonus win, a 3–0 and a 2–1 match), and reload mid-pick, mid-countdown and mid-reveal to check resume.
- The hidden preview pane pauses animations: show the pane, or check state with JavaScript (`localStorage['meal-survivor:v1']`). The reveal has timer fallbacks so it can't stall, but it runs slowly when hidden.
- The page saves on `visibilitychange`, which overwrites a local-storage edit made just before a reload. Stub `Storage.prototype.setItem` first.

## Shipping

Commit and push only when Robert says. Commits end with the Claude co-author line. Deploy is a push to `main` (GitHub Pages, `CNAME` = `mealsurvivor.justrandomgames.com`).
