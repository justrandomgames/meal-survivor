// Meal Survivor rules. Pure functions over plain objects: no DOM, no timers, no storage.
// Every function returns a new object rather than mutating, so state can be saved and tested easily.
// The random-number generator is passed in, so tests can control it.

/** The ten things on the board, in the main board's order (it never changes, so favourites are easy to find). */
export const ITEMS = ['taco', 'cat', 'goat', 'cheese', 'pizza', 'burger', 'dog', 'cow', 'bacon', 'bread'];
export const BONUS_SIZE = 5; // a bonus board: five of the ten, shuffled fresh each time
export const OUT = { main: 3, bonus: 2 }; // how many get knocked out
export const ROUNDS = 3; // a match is three rounds, all played, 1 point each, like the other games

export const other = (player) => 1 - player;

/** A shuffled copy (Fisher–Yates). */
export function shuffle(items, rng) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * A new round. A main round has all ten items in the usual order; a bonus round has five of the
 * ten, shuffled. `first` picks first.
 */
export function newRound(rng, kind, first) {
  if (!(kind in OUT)) throw new Error(`Unknown round kind: ${kind}`);
  return {
    kind,
    items: kind === 'main' ? [...ITEMS] : shuffle(ITEMS, rng).slice(0, BONUS_SIZE),
    first,
    picks: [null, null], // item id per player
    out: null, // knocked-out ids in reveal order; set (and saved) before the countdown
    shown: 0, // how many knockouts have been revealed so far, so a reload resumes mid-reveal
    result: null, // { winner } or { tie: 'safe' | 'out' }
  };
}

/** Whose pick it is, or null once both picks are in. */
export function picker(round) {
  if (round.picks[round.first] === null) return round.first;
  if (round.picks[other(round.first)] === null) return other(round.first);
  return null;
}

/**
 * `player` picks `itemId`. Outcomes: 'ok'; 'taken' (the other player already picked it: nothing
 * changes, same player picks again); 'not-your-turn' (nothing changes). Picks are final.
 */
export function pick(round, player, itemId) {
  if (!round.items.includes(itemId)) throw new Error(`${itemId} isn't on the board`);
  if (round.out !== null || picker(round) !== player) return { round, outcome: 'not-your-turn' };
  if (round.picks[other(player)] === itemId) return { round, outcome: 'taken' };
  const picks = round.picks.map((p, i) => (i === player ? itemId : p));
  return { round: { ...round, picks }, outcome: 'ok' };
}

/** Who won, from the two picks and the knocked-out items. */
export function resultOf(picks, out) {
  const gone = picks.map((p) => out.includes(p));
  if (gone[0] !== gone[1]) return { winner: gone[0] ? 1 : 0 };
  return { tie: gone[0] ? 'out' : 'safe' };
}

/**
 * The computer knocks out 3 (main) or 2 (bonus) different items at random, without looking at the
 * picks, and the result is settled now. The app saves this before the countdown, so a reload can't
 * re-roll the round. Calling it again on a rolled round changes nothing.
 */
export function knockOut(rng, round) {
  if (picker(round) !== null) throw new Error('Both players pick before the knockouts');
  if (round.out !== null) return round;
  const out = shuffle(round.items, rng).slice(0, OUT[round.kind]); // shuffled, so this is the reveal order too
  return { ...round, out, result: resultOf(round.picks, out) };
}

/** One more knockout has been shown. */
export function revealNext(round) {
  if (round.out === null) throw new Error('Nothing knocked out yet');
  return { ...round, shown: Math.min(round.shown + 1, round.out.length) };
}

export const revealDone = (round) => round.out !== null && round.shown === round.out.length;

// ---- Match: three rounds, all played ----
// A round is a main round plus however many bonus rounds it takes to settle a tie, so every round
// has a winner, and three rounds can't end level. Whoever wins a round gets 1 point, main or bonus.

/**
 * stage: 'rounds' (playing `round`) → 'result' (showing how `last` ended; the next play is ready in
 * `round`) → back to 'rounds', until round 3 has a winner: 'finished'.
 */
export function newMatch(rng, players) {
  return {
    players, // [{ name, icon }, { name, icon }]
    score: [0, 0],
    history: [], // the winner of each finished round, for the round dots
    roundNumber: 1, // which of the three rounds `round` belongs to (bonus rounds don't move it on)
    round: newRound(rng, 'main', rng() < 0.5 ? 0 : 1), // random first picker in round 1
    last: null, // the round that just finished, while its result shows
    stage: 'rounds',
    winner: null,
  };
}

/**
 * Call once a play's knockouts are in. A tie sets up a bonus round for the same round number. A win
 * scores 1 and moves on to the next round's main round, or finishes the match after round 3.
 * The other player picks first in every new play, bonus rounds included.
 */
export function recordRound(match, rng) {
  const r = match.round;
  if (match.stage !== 'rounds' || !r?.result) throw new Error('Round not over');
  const next = (kind) => newRound(rng, kind, other(r.first));
  if ('tie' in r.result) {
    return { ...match, last: r, round: next('bonus'), stage: 'result' };
  }
  const w = r.result.winner;
  const score = match.score.map((s, i) => (i === w ? s + 1 : s));
  const history = [...match.history, w];
  if (match.roundNumber >= ROUNDS) {
    return { ...match, score, history, last: r, round: null, stage: 'finished', winner: score[0] > score[1] ? 0 : 1 };
  }
  return { ...match, score, history, last: r, roundNumber: match.roundNumber + 1, round: next('main'), stage: 'result' };
}

/** Which round (1–3) a finished play belonged to, while its result shows. */
export const lastRoundNumber = (match) => (match.last && 'winner' in match.last.result ? match.history.length : match.roundNumber);

/** The players have seen the result: on to the next round. */
export function nextRound(match) {
  if (match.stage !== 'result') return match;
  return { ...match, stage: 'rounds' };
}

// ---- Saved games ----

const isPlayer = (p) => p === 0 || p === 1;

function roundOk(r) {
  if (!r || !(r.kind in OUT) || !isPlayer(r.first)) return false;
  const { items, picks, out } = r;
  const size = r.kind === 'main' ? ITEMS.length : BONUS_SIZE;
  if (!Array.isArray(items) || items.length !== size || new Set(items).size !== size) return false;
  if (!items.every((id) => ITEMS.includes(id))) return false;
  if (r.kind === 'main' && items.some((id, i) => id !== ITEMS[i])) return false;
  if (!Array.isArray(picks) || picks.length !== 2) return false;
  if (!picks.every((p) => p === null || items.includes(p))) return false;
  if (picks[0] !== null && picks[0] === picks[1]) return false;
  if (picks[r.first] === null && picks[other(r.first)] !== null) return false;
  if (out === null) return r.result === null && r.shown === 0;
  return picks.every((p) => p !== null)
    && Array.isArray(out) && out.length === OUT[r.kind] && new Set(out).size === out.length
    && out.every((id) => items.includes(id))
    && JSON.stringify(r.result) === JSON.stringify(resultOf(picks, out))
    && Number.isInteger(r.shown) && r.shown >= 0 && r.shown <= out.length;
}

/**
 * Checks a saved match before resuming it (and is where older saved shapes would be upgraded, as in
 * Poison Drink's upgradeMatch). Throws if it can't be resumed, so the app can start fresh and keep
 * the players. A rolled round keeps its knockouts: they're never re-rolled.
 * (Saves from the first-to-5 version, 2026-12-14, never left the dev browser, so they aren't upgraded.)
 */
export function upgradeMatch(match) {
  const h = match?.history;
  const ok = match
    && Array.isArray(match.players) && match.players.length === 2
    && Array.isArray(h) && h.every(isPlayer) && h.length <= ROUNDS
    && Array.isArray(match.score) && match.score.length === 2
    && match.score[0] === h.filter((w) => w === 0).length && match.score[1] === h.filter((w) => w === 1).length
    && Number.isInteger(match.roundNumber) && match.roundNumber >= 1 && match.roundNumber <= ROUNDS
    && (match.stage === 'rounds' ? roundOk(match.round) && h.length === match.roundNumber - 1 : true)
    && (match.stage === 'result' ? roundOk(match.last) && match.last.result !== null && roundOk(match.round) && match.round.out === null && h.length === match.roundNumber - 1 : true)
    && (match.stage === 'finished' ? roundOk(match.last) && match.last.result !== null && h.length === ROUNDS && match.winner === (match.score[0] > match.score[1] ? 0 : 1) : true)
    && ['rounds', 'result', 'finished'].includes(match.stage);
  if (!ok) throw new Error('Saved match has an unknown shape');
  return match;
}
