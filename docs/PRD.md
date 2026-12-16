# Meal Survivor: PRD

**Game designer and owner:** Arthur · **Product lead:** Robert · **Status:** v1 in development · **Last updated:** 2026-12-15

## For Claude Code: how to start

Read this PRD alongside the "Just Random Games: frame for a new game" brief (`~/Desktop/Code/snack-picker/docs/NEW-GAME-FRAME.md`), which covers ownership, the stack, hosting, testing and the hand-off. This PRD covers only what is specific to Meal Survivor.

1. Read the frame brief. Then read Poison Drink (`~/Desktop/Code/poison-drink`) and Snack Picker (`~/Desktop/Code/snack-picker`), especially `docs/PRD.md`, `js/game.js`, `js/app.js`, `sw.js`, `index.html`, `tools/art/` and `docs/ART-SPEC.md`.
2. Create `~/Desktop/Code/meal-survivor`. Export this doc as Markdown to `docs/PRD.md`, and scaffold the project from Poison Drink's patterns (see Technical approach).
3. Reuse Poison Drink's red 1-2-3 countdown instead of building a new one. If Poison Drink's code has no such countdown, build it to the spec in Screens and messages and tell Robert.
4. Write `js/game.js` and its tests first, then the screens, then the art.
5. Build the bonus rounds in v1. Unlike Poison Drink's, their rules are settled.
6. Where the shared patterns in the Poison Drink or Snack Picker code disagree with this PRD, follow the code and list the differences for Robert.
7. Play a whole match in the preview pane at 375×812 and 375×548, and test resuming after a reload. Commit and push only when Robert says.

## 1. Overview

Meal Survivor is the third Just Random Games game, after Snack Picker and Poison Drink. Ten things sit on a board: taco, cat, goat, cheese, pizza, burger, dog, cow, bacon and bread. Each player picks one, then the computer knocks out three at random. If exactly one player's pick is knocked out, the other player wins the round.

Any tie, whether both picks survive or both are knocked out, sends the game to a bonus round. A bonus round uses five of the ten, shuffled, and knocks out fewer, and it keeps going until someone wins. A match is three rounds, like Snack Picker and Poison Drink, and whoever wins more of them wins the match.

As in Poison Drink, every round is pure luck and neither player has an edge. **(default)** marks a choice nobody made explicitly; change it if playtesting says so.

## 2. Goals and non-goals

**Goals**

- A quick, funny pass-and-play game for two people on one phone.
- Suspense every round: a countdown, then knockouts revealed one at a time.
- Fair: no first-pick advantage and no strategy that beats luck.
- Feels like the other Just Random Games: the same player setup, colours, icons, celebrations and stack.

**Non-goals (v1)**

- Online play, accounts, leaderboards or match history.
- More than two players.
- Sound, as in Snack Picker and Poison Drink.
- Landscape layout.
- Characters or mascots. Nothing eats the items: the green bar announces each knockout and the item disappears.
- The shelved Taco Cat Goat Cheese Pizza slap game. Only its five item names carry over.

## 3. Players and setup

Player setup matches Snack Picker and Poison Drink:

- Two players on one phone. Each has a typed name, a colour (Player 1 pink, Player 2 blue) and a grey Phosphor icon, plus a random-icon button. No Apple products or logos.
- Messages use the player's name. Banners use the player's colour.
- The turn banner shows the active player in their colour ("Arthur, pick one!").
- Picks are public, so there is no look-away or pass-the-phone screen, as in Poison Drink.
- **(default)** The first picker is random in round 1, then players take turns going first every round, bonus rounds included. This doesn't change the odds (see Fairness math), but it feels fair.
- A green **Play Again** button keeps the same players. **New players** goes back to setup.

## 4. The board

The board always holds the same ten items: taco, cat, goat, cheese, pizza, burger, dog, cow, bacon and bread. The animals stay on purpose, which is why the game is called Meal Survivor rather than Last Bite Standing.

- Every main round starts with all ten back on the board.
- A bonus round shows five of the ten, freshly shuffled each time.
- **(default)** The main board is 2 tiles across and 5 down, so the tiles are big enough for small fingers. The bonus board is 5 tiles in a 2-2-1 layout, centred. The main board uses the same order every round, so players can find their favourites.

| Tile state | What it looks like |
|------------|--------------------|
| Open | The item's picture. It can be tapped. |
| Picked | The player's grey icon sits on the tile, ringed in the player's colour. |
| Locked | A grey lock icon, on the first player's pick, while the second player chooses. Tapping it shows a "taken" message. |
| Knocked out | The item disappears and the spot stays empty for the rest of the round. |

## 5. How a round works

Every round, main or bonus, runs the same steps. Only the board size and the number knocked out change.

1. The turn banner asks the first picker to choose ("Arthur, pick one!").
2. The first picker taps an item. Their icon lands on it and the tile gets a grey lock.
3. The second picker taps a different item. Tapping the locked one shows "Pizza's taken. Pick another one." **(default wording)**
4. **(default)** Once both picks are in, they're final. There is no undo.
5. The computer picks the knockouts at random and saves them before the countdown starts, so reloading the page can't re-roll a round.
6. Countdown: the screen goes black and says "Here come the knockouts… Don't look!", with a glowing loading ring that runs from red to purple and a glowing red 1, 2, 3 in the middle, lasting 3 seconds.
7. The knockouts are revealed one at a time. For each one, the green bar at the top says "Taco, you're out!" and the taco disappears, leaving an empty spot. **(default)** There's about a 1-second pause between knockouts.
8. A result banner shows the outcome (see Screens and messages), and scoring follows Ties and bonus rounds.

| Round | Items on the board | Knocked out |
|-------|--------------------|-------------|
| Main | 10 | 3 |
| Bonus | 5, shuffled from the 10 | 2 **(default)** |

## 6. Ties and bonus rounds

A tie happens when both picks survive or both are knocked out. A tie scores nothing and sends the game to a bonus round, which settles the same round: bonus rounds belong to the round that tied, and don't count as rounds of their own.

```
Round N: main round (10 items, 3 out)
  ├─ exactly one pick out → the other player wins round N (1 point) → next: round N+1, main round
  └─ tie (both safe, or both out) → no points → bonus round for round N
Bonus round for round N (5 of 10, shuffled, 2 out)
  ├─ exactly one pick out → the other player wins round N (1 point) → next: round N+1, main round
  └─ tie → no points → another bonus round for round N (fresh shuffle)
After round 3 has a winner, the match is over.
```

A bonus round can repeat any number of times, with a fresh shuffle of five each time. Once one is won, play goes on to the next round's main round with all ten items.

- A bonus round puts five of the ten items out, shuffled. Players pick different items, and the same countdown and reveal follow.
- **(default)** Two of the five are knocked out (see Fairness math for 2 versus 3).
- **(default)** A "Bonus round!" banner shows in the green bar before picking starts.
- A bonus win is worth the same as a main win: it wins the round (see Rounds and winning).

## 7. Rounds and winning

A match is **three rounds, all played**, with a running score, the same as Snack Picker and Poison Drink.

- Whoever wins a round gets 1 point, whether they won it in the main round or in a bonus round. Ties score nothing; the bonus round that follows settles the same round.
- Every round ends with a winner, so three rounds can't end level. Whoever wins more rounds wins the match (3–0 or 2–1). A 2–0 lead still plays round 3.
- Round dots (● ○ ○) in the top bar fill in the winner's colour, as in Poison Drink, and the player chips show the score the whole time.
- A match win gets confetti and balloons, the same as Snack Picker, then Play Again and New players.

## 8. Fairness math

The game is fair: each pick has the same chance of being knocked out, whoever picks first. More than half of main rounds end in a tie, so bonus rounds are a regular part of play, not a rare treat.

| Round | Exactly one out (someone scores) | Both safe | Both out |
|-------|------|------|------|
| Main: 3 of 10 out | 46.7% | 46.7% | 6.7% |
| Bonus: 2 of 5 out **(default)** | 60% | 30% | 10% |
| Bonus: 3 of 5 out (alternative) | 60% | 10% | 30% |

- **Pick order doesn't matter.** The computer chooses without looking at the picks, so each pick has a 3-in-10 chance of going in a main round and a 2-in-5 chance in a bonus round.
- **Picks must differ.** If both players could choose the same item, every round they did would end in a tie, and the game might never end.
- **2 or 3 knocked out in a bonus round:** both settle the round 60% of the time. The only difference is the kind of tie, mostly "both safe" with 2 and mostly "both out" with 3.
- **Match length:** a round takes 1 + (8/15) × (1/0.6) ≈ **1.9 plays** on average (a main round, plus bonus rounds after a tie), so a three-round match is about **5.7 plays**. The first-to-5 version (2026-12-14) took about 9.2.
- **Each round is a coin flip**, whoever picks first, so a 3–0 sweep for either player happens in 2 × (1/2)³ = **25%** of matches, the same as Poison Drink.
- **Rejected: keep 1 point for a main win and 2 for a bonus win over three rounds.** Totals can come out level (2 against 1 + 1), about 9% of matches, which would need a tiebreak.

## 9. Screens and messages

The game is portrait only, with one screen laid out top to bottom:

| Zone | Contents |
|------|----------|
| Nav bar | Floats over every screen, same as Snack Picker: "‹ All games" (top left, back to www.justrandomgames.com, same tab; the game is saved) and "New game" (top right, once a match exists; asks "Start a new game?" mid-match, not once it's finished). Hidden during the countdown so the "Don't look!" screen stays all black. |
| Top bar | Two player chips (icon, name, score), round dots (● ○ ○), and the turn banner in the active player's colour |
| Green bar | Announces each knockout ("Taco, you're out!"). **(default)** Between knockouts it shows "Round 2 of 3" or "Bonus round!" |
| Board | 10 tiles, or 5 in a bonus round |
| Bottom | The result banner, then Play Again and New players at the end of the match |

**Countdown:** the whole screen goes black. "Here come the knockouts…" sits above a glowing loading ring, red shading to purple, with a glowing red number in the middle counting 1, 2, 3, one second each, and "Don't look!" sits below it in red. When it ends, the board comes back and the knockouts are revealed. No characters or mascots appear. (Poison Drink turned out to have no 1-2-3 ring, only a 1-to-5 count on a dark "close your eyes" screen, so this one is new.)

**Knockout:** the green bar text changes, then **(default)** the tile fades and shrinks to an empty spot. Nothing eats it.

| Moment | Message |
|--------|---------|
| Picking | "Arthur, pick one!" **(default)** |
| Tapping the locked item | "Pizza's taken. Pick another one." **(default)** |
| Each knockout | "Taco, you're out!" |
| One pick out | "Taco, you're out! Arthur wins the round." |
| Both safe | "Both safe! Bonus round!" **(default)** |
| Both out | "Both out! Bonus round!" **(default)** |
| Round won | "Arthur wins round 2!" **(default)** |
| Match won | "Arthur wins Meal Survivor, 2–1!" with confetti and balloons **(default wording)** |

Reloading mid-round resumes at the same step with the same picks and knockouts, as in Poison Drink.

## 10. Art

**(default)** Make the ten tiles with the same image pipeline and spec as the other two games (`tools/art/`, `docs/ART-SPEC.md`), so the three games look like a set.

- Use one camera angle, lighting setup and background for all ten tiles, so they read as one board.
- Food is realistic but unbranded, the Snack Picker rule: a burger, not a particular chain's burger.
- Animals look friendly. They are knocked out, not eaten, so nothing on screen should hint at them being food.
- The lock is a grey Phosphor icon, the same icon set as the player icons.
- Check every tile at full size and at phone size for halos, lettering and anything that looks like a real brand. Regenerate any that fail.

## 11. Technical approach

The stack is the same as Snack Picker and Poison Drink: static HTML, CSS and JS modules on GitHub Pages, with no build step, no framework and no runtime dependencies. It's designed for iPhone first (Arthur's iPhone 16e), in portrait, with Add to Home Screen support.

| Item | Value |
|------|-------|
| Repo | `justrandomgames/meal-survivor` (public) |
| Local folder | `~/Desktop/Code/meal-survivor` |
| Subdomain / `CNAME` | `mealsurvivor.justrandomgames.com` |
| Dev port | **8767** (Snack Picker uses 8765, Poison Drink 8766), in `package.json` and `.claude/launch.json` |
| Storage key | `meal-survivor:v1` |
| Service worker | Poison Drink's pattern with new cache names. Code is network-first with `no-cache`; art is cache-first. Not registered on localhost. |

### 11.1 Rules as pure functions (`js/game.js`)

The rules have no DOM code. The random-number generator is passed in so tests can control it, and state is plain JSON so it can be saved as is. Each function returns `{ round, outcome }`, as in the other two games.

```js
// Shapes (illustrative)
round = {
  kind: 'main',              // 'main' | 'bonus'
  items: ['taco', 'cat', 'goat', 'cheese', 'pizza',
          'burger', 'dog', 'cow', 'bacon', 'bread'], // 5 shuffled ids in a bonus round
  first: 0,                  // player index who picks first
  picks: [null, null],       // item id per player
  out: null,                 // knocked-out ids in reveal order; set before the countdown
  result: null               // { winner } or { tie: 'safe' | 'out' }
};

newRound(rng, kind, first) -> round
pick(round, player, itemId) -> { round, outcome: 'ok' | 'taken' | 'not-your-turn' }
knockOut(rng, round) -> round      // picks `out` (3 main, 2 bonus) and sets `result`; app.js saves before the countdown
recordRound(match, rng) -> match   // a tie sets up a bonus round for the same round; a win scores 1, moves on to the next round, or finishes the match after round 3
```

### 11.2 Tests (`tests/*.test.js`, run with `node --test tests/*.test.js`)

- Picking the other player's item returns `taken` and changes nothing.
- A main round knocks out 3 distinct items from its board, and a bonus round knocks out 2.
- A bonus board holds 5 distinct items from the 10, shuffled fresh each bonus round.
- Exactly one pick out, in a main or a bonus round: the winner gets 1 point, and the next round is a main round.
- A tie of either kind scores nothing, and a bonus round settles the same round.
- The match is three rounds, all played (a 2–0 lead still plays round 3), and round 3 can be settled by a bonus round.
- Whole matches: about 5.7 plays, a 3–0 sweep in 25%, and the round-1 first picker wins half.
- With a seeded RNG over 10,000 rounds, about 46.7% of main rounds and 60% of bonus rounds are won outright.
- A reload after `knockOut` resumes with the same `out`.

## 12. Decisions log

Arthur and Robert made these decisions on 14 December 2026. Meal Survivor replaces the shelved Taco Cat Goat Cheese Pizza game as the third Just Random Games game.

| Date | Area | Decision |
|------|------|----------|
| 2026-12-14 | Name | Meal Survivor. The animals stay, so the name isn't "Last Bite Standing". |
| 2026-12-14 | Items | Taco, cat, goat, cheese, pizza, burger, dog, cow, bacon, bread |
| 2026-12-14 | Players | Two players on one device |
| 2026-12-14 | Picks | Players must pick different items. The first pick shows a grey lock icon. |
| 2026-12-14 | Main round | The computer knocks out 3 of the 10 at random, and the full board comes back every main round. |
| 2026-12-14 | Reveal | Knockouts come one at a time. The green bar at the top says "Taco, you're out!" and the item disappears, leaving an empty spot. |
| 2026-12-14 | Countdown | ~~3 seconds: a glowing red loading ring with a red 1, 2, 3 in the middle, as in Poison Drink~~ (on a black screen since 2026-12-15) |
| 2026-12-14 | Characters | None. The green monster idea was dropped. |
| 2026-12-14 | Ties | Both safe or both knocked out is a tie. A tie scores no points and starts a bonus round. |
| 2026-12-14 | Bonus round | Five of the ten, shuffled. Another tie means another bonus round. |
| 2026-12-15 | Countdown | The ring and number go on a black screen that says "Here come the knockouts… Don't look!", instead of over the board. Robert's call. The odds don't change: the knockouts are picked, without looking at the picks, and saved before the screen goes black. |
| 2026-12-15 | Result message | When one pick is out, the result banner says "Taco, you're out!" (the knocked-out pick) above "Arthur wins the round!", instead of "Robert's taco is out!". Robert's call. It echoes the knockout line, and the pick's ring colour and the winner's name already show whose it was. |
| 2026-12-15 | Rounds | A match is three rounds, all played, like the other games, replacing first to 5 points. A round is a main round plus any bonus rounds it takes to settle a tie, and its winner gets 1 point, main or bonus. Robert's call. Each round stays a coin flip, so it's fair; a match is about 5.7 plays instead of 9.2. Keeping 2 points for a bonus win was rejected: 9% of matches would end level and need a tiebreak. |
| 2026-12-15 | Nav bar | "All games" and "New game" pills at the top, copied from Snack Picker (commit c646819) so the games match. Robert's call. |
| 2026-12-16 | Countdown colours | The ring shades from red to purple, with a purple haze around the glow and the red number. A red moon behind the number was tried and dropped. Robert's call. Looks only; the odds don't change. |
| 2026-12-16 | Taco and pizza art | The taco is a thin, crunchy hard shell, seen from the side, with lettuce, tomatoes and white mozzarella and no beef. The pizza is a triangular pepperoni slice with a thick stuffed crust brushed with garlic butter, in the style Robert asked for (Papa John's), kept unbranded: no box, logo or sauce cup. New file names (`taco-crunchy`, `pizza-stuffed-crust`) and cache v2, so phones drop the old pictures. Robert's call. |

## 13. Open questions for Arthur

The defaults above stand until these are answered.

- [ ] Should a bonus round knock out 2 of the 5 (the default) or 3?
- [ ] Does the 2-across, 5-down board feel right on the iPhone 16e?
- [ ] Should the art be photo-realistic like the other two games, or more cartoony?
- [ ] Wording of the messages. Only "Taco, you're out!" has been chosen.
