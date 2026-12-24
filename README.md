# Meal Survivor

> **Moved.** This game is now played at [www.justrandomgames.com/mealsurvivor](https://www.justrandomgames.com/mealsurvivor/), and its code is in [justrandomgames.github.io](https://github.com/justrandomgames/justrandomgames.github.io). The site here only redirects there. The original two-player version is in this repo's history.

A two-player, pass-and-play luck game for one phone. Ten things sit on a board: taco, cat, goat, cheese, pizza, burger, dog, cow, bacon and bread. Each player picks one, then the computer knocks out three at random. If exactly one pick is knocked out, the other player wins the round. A tie (both safe or both out) sends you to a bonus round, five of the ten with two knocked out, until someone wins the round. Three rounds make a match.

Designed by Arthur, part of [Just Random Games](https://www.justrandomgames.com). Requirements are in [docs/PRD.md](docs/PRD.md).

## Play

Open https://mealsurvivor.justrandomgames.com on a phone. To make it full screen on iPhone, tap Share → **Add to Home Screen**. After the first visit it works offline.

## Develop

Plain HTML, CSS and JavaScript modules. There's no build step and no dependencies.

```bash
npm run serve   # http://localhost:8767
npm test        # rules tests (Node 20+)
```

| Path | What it is |
|------|------------|
| `js/game.js` | Rules as pure functions: picking, knockouts, scoring, bonus rounds, saved-game checks |
| `js/app.js` | Screens, input, the countdown and the reveal |
| `js/items.js` | The ten items' names and the art file list |
| `js/icons.js` | Grey player icons and the lock, from Phosphor Icons |
| `js/effects.js` | Confetti and balloons |
| `art/items/` | Photos (AI-generated on-device); how to redo one is in [docs/ART-SPEC.md](docs/ART-SPEC.md) |
| `tools/art/` | Photo pipeline: prompts, local FLUX generation, Vision cutout, contact sheet, app icons |
| `sw.js` | Offline cache. When a picture changes, give it a new file name and bump `VERSION`, so phones re-download it. |

The service worker isn't registered on `localhost`, so caching doesn't get in the way during development.

## Privacy

No accounts, analytics, trackers or third-party requests. The game in progress is saved only in this browser's local storage so a reload doesn't lose it.

## Credits

- Player icons and the lock: [Phosphor Icons](https://phosphoricons.com) (MIT), see `vendor/phosphor-LICENSE`.
- Photos: generated on this Mac with [FLUX.1-schnell](https://huggingface.co/black-forest-labs/FLUX.1-schnell) (Apache-2.0).
