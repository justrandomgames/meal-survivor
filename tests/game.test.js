import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ITEMS, BONUS_SIZE, OUT, ROUNDS, other, shuffle, newRound, picker, pick, resultOf, knockOut,
  revealNext, revealDone, newMatch, recordRound, nextRound, lastRoundNumber, upgradeMatch,
} from '../js/game.js';

const players = [{ name: 'Arthur', icon: 'cat' }, { name: 'Robert', icon: 'dog' }];

/** A small seeded generator (mulberry32), so failures can be reproduced. */
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Both players pick (first picker first), then the knockouts are rolled. */
function play(round, picks, rng) {
  let r = round;
  for (const p of [r.first, other(r.first)]) {
    const res = pick(r, p, picks[p]);
    assert.equal(res.outcome, 'ok');
    r = res.round;
  }
  return knockOut(rng, r);
}

/** A round whose knockouts are exactly `out`, for scoring tests. */
function rolled(kind, first, picks, out) {
  const r = newRound(seeded(1), kind, first);
  const items = kind === 'main' ? r.items : [...new Set([...picks, ...out, ...ITEMS])].slice(0, BONUS_SIZE);
  return { ...r, items, picks, out, shown: out.length, result: resultOf(picks, out) };
}

// ---- Boards ----

test('a main round has all ten items in the usual order, every time', () => {
  const rng = seeded(2);
  for (let i = 0; i < 20; i++) assert.deepEqual(newRound(rng, 'main', i % 2).items, ITEMS);
});

test('a bonus board holds 5 different items from the 10, shuffled fresh each bonus round', () => {
  const rng = seeded(3);
  const boards = new Set();
  const seen = Object.fromEntries(ITEMS.map((id) => [id, 0]));
  const firstSlot = new Set();
  const N = 4000;
  for (let i = 0; i < N; i++) {
    const { items } = newRound(rng, 'bonus', 0);
    assert.equal(items.length, BONUS_SIZE);
    assert.equal(new Set(items).size, BONUS_SIZE);
    assert.ok(items.every((id) => ITEMS.includes(id)));
    boards.add(items.join());
    firstSlot.add(items[0]);
    items.forEach((id) => { seen[id] += 1; });
  }
  assert.ok(boards.size > N * 0.9, 'boards should almost never repeat');
  assert.equal(firstSlot.size, ITEMS.length, 'any item can land in any spot');
  for (const id of ITEMS) assert.ok(Math.abs(seen[id] / N - 0.5) < 0.04, `${id} shows up about half the time`);
});

// ---- Picking ----

test('the first picker picks, then the other player, then nobody', () => {
  let r = newRound(seeded(4), 'main', 1);
  assert.equal(picker(r), 1);
  assert.equal(pick(r, 0, 'taco').outcome, 'not-your-turn');
  r = pick(r, 1, 'taco').round;
  assert.equal(picker(r), 0);
  assert.equal(pick(r, 1, 'cat').outcome, 'not-your-turn', 'picks are final: no second pick, no undo');
  r = pick(r, 0, 'cat').round;
  assert.equal(picker(r), null);
  assert.deepEqual(r.picks, ['cat', 'taco']);
  assert.equal(pick(r, 0, 'goat').outcome, 'not-your-turn');
});

test("picking the other player's item returns taken and changes nothing", () => {
  const r = pick(newRound(seeded(5), 'main', 0), 0, 'pizza').round;
  const res = pick(r, 1, 'pizza');
  assert.equal(res.outcome, 'taken');
  assert.equal(res.round, r);
  assert.equal(picker(res.round), 1, 'the same player picks again');
});

test('picking something not on the board is a bug, not a move', () => {
  const r = newRound(seeded(6), 'bonus', 0);
  const missing = ITEMS.find((id) => !r.items.includes(id));
  assert.throws(() => pick(r, 0, missing));
});

// ---- Knockouts ----

test('a main round knocks out 3 distinct items from its board, and a bonus round knocks out 2', () => {
  const rng = seeded(7);
  for (let i = 0; i < 500; i++) {
    for (const kind of ['main', 'bonus']) {
      const r0 = newRound(rng, kind, i % 2);
      const r = play(r0, [r0.items[0], r0.items[1]], rng);
      assert.equal(r.out.length, OUT[kind]);
      assert.equal(new Set(r.out).size, OUT[kind]);
      assert.ok(r.out.every((id) => r.items.includes(id)));
      assert.deepEqual(r.result, resultOf(r.picks, r.out));
    }
  }
  assert.equal(OUT.main, 3);
  assert.equal(OUT.bonus, 2);
});

test('knockouts wait for both picks, and are never re-rolled', () => {
  const rng = seeded(8);
  const r0 = newRound(rng, 'main', 0);
  assert.throws(() => knockOut(rng, r0));
  assert.throws(() => knockOut(rng, pick(r0, 0, 'cow').round));
  const r = play(r0, ['cow', 'dog'], rng);
  assert.equal(knockOut(rng, r), r);
  assert.equal(pick(r, 0, 'cat').outcome, 'not-your-turn');
});

test('results: exactly one pick out, both safe, both out', () => {
  assert.deepEqual(resultOf(['taco', 'cat'], ['taco', 'goat', 'cow']), { winner: 1 });
  assert.deepEqual(resultOf(['taco', 'cat'], ['cat', 'goat', 'cow']), { winner: 0 });
  assert.deepEqual(resultOf(['taco', 'cat'], ['bread', 'goat', 'cow']), { tie: 'safe' });
  assert.deepEqual(resultOf(['taco', 'cat'], ['cat', 'taco', 'cow']), { tie: 'out' });
});

test('the reveal goes one knockout at a time', () => {
  const rng = seeded(9);
  let r = play(newRound(rng, 'main', 0), ['bacon', 'bread'], rng);
  assert.equal(r.shown, 0);
  assert.throws(() => revealNext(newRound(rng, 'main', 0)));
  for (let k = 1; k <= 3; k++) {
    assert.equal(revealDone(r), false);
    r = revealNext(r);
    assert.equal(r.shown, k);
  }
  assert.equal(revealDone(r), true);
  assert.equal(revealNext(r).shown, 3);
});

// ---- Scoring: three rounds, 1 point each ----

/** Record `round` (a rolled play) on the match and move past its result. */
const record = (m, round, seed = 11) => recordRound({ ...m, round }, seeded(seed));

test('a main round won outright: 1 point, and round 2 is a main round with the other player first', () => {
  const m0 = newMatch(seeded(10), players);
  const first = m0.round.first;
  const m = record(m0, rolled('main', first, ['taco', 'cat'], ['taco', 'goat', 'cow']));
  assert.deepEqual(m.score, [0, 1]);
  assert.deepEqual(m.history, [1]);
  assert.equal(m.stage, 'result');
  assert.equal(m.last.result.winner, 1);
  assert.equal(lastRoundNumber(m), 1, 'the result shown is round 1');
  assert.equal(m.roundNumber, 2);
  assert.equal(m.round.kind, 'main');
  assert.deepEqual(m.round.items, ITEMS);
  assert.equal(m.round.first, other(first), 'players take turns going first');
  assert.equal(nextRound(m).stage, 'rounds');
});

test('a tie of either kind scores nothing and sends the same round to a bonus round, again and again', () => {
  const rng = seeded(14);
  let m = newMatch(rng, players);
  const ties = [
    rolled('main', m.round.first, ['taco', 'cat'], ['bread', 'goat', 'cow']), // both safe
    rolled('bonus', other(m.round.first), ['taco', 'cat'], ['taco', 'cat']), // both out
    rolled('bonus', m.round.first, ['taco', 'cat'], ['goat', 'cow']), // both safe again
  ];
  for (const t of ties) {
    m = recordRound({ ...m, round: t }, rng);
    assert.equal(lastRoundNumber(m), 1);
    m = nextRound(m);
    assert.deepEqual(m.score, [0, 0]);
    assert.deepEqual(m.history, []);
    assert.equal(m.roundNumber, 1, 'bonus rounds belong to the same round');
    assert.equal(m.round.kind, 'bonus');
    assert.equal(m.round.first, other(t.first), 'the other player picks first, bonus rounds included');
    assert.equal(m.stage, 'rounds');
  }
});

test('a bonus round won outright: 1 point, the same as a main round, and the next round is a main round', () => {
  const m0 = { ...newMatch(seeded(12), players), score: [1, 0], history: [0], roundNumber: 2 };
  const m = record(m0, rolled('bonus', 0, ['pizza', 'dog'], ['dog', 'cow']));
  assert.deepEqual(m.score, [2, 0]);
  assert.deepEqual(m.history, [0, 0]);
  assert.equal(lastRoundNumber(m), 2);
  assert.equal(m.roundNumber, 3);
  assert.equal(m.round.kind, 'main');
});

test('the match is three rounds, all played, and the winner has more round wins', () => {
  let m = newMatch(seeded(15), players);
  const won = (winner, first) => rolled('main', first, ['taco', 'cat'], winner === 0 ? ['cat', 'goat', 'cow'] : ['taco', 'goat', 'cow']);
  m = nextRound(record(m, won(0, m.round.first)));
  m = nextRound(record(m, won(0, m.round.first)));
  assert.equal(m.stage, 'rounds', 'a 2–0 lead still plays round 3');
  assert.equal(m.roundNumber, 3);
  m = record(m, won(1, m.round.first));
  assert.equal(m.stage, 'finished');
  assert.deepEqual(m.score, [2, 1]);
  assert.deepEqual(m.history, [0, 0, 1]);
  assert.equal(m.winner, 0);
  assert.equal(m.round, null);
  assert.equal(ROUNDS, 3);
  assert.throws(() => recordRound(m, seeded(19)), 'a finished match records nothing');
  assert.throws(() => recordRound(newMatch(seeded(20), players), seeded(21)), 'a play with no knockouts yet');
});

test('round 3 can be settled by a bonus round', () => {
  const m0 = { ...newMatch(seeded(16), players), score: [1, 1], history: [0, 1], roundNumber: 3 };
  let m = nextRound(record(m0, rolled('main', 0, ['taco', 'cat'], ['taco', 'cat', 'cow'])));
  assert.equal(m.stage, 'rounds');
  assert.equal(m.round.kind, 'bonus');
  m = record(m, rolled('bonus', 1, ['bacon', 'bread'], ['bread', 'goat']));
  assert.equal(m.stage, 'finished');
  assert.equal(m.winner, 0);
  assert.deepEqual(m.score, [2, 1]);
});

test('round 1 starts with a random first picker', () => {
  const firsts = new Set();
  for (let s = 0; s < 40; s++) firsts.add(newMatch(seeded(100 + s), players).round.first);
  assert.deepEqual([...firsts].sort(), [0, 1]);
});

// ---- Fairness ----

function rates(kind, N, seed) {
  const rng = seeded(seed);
  const n = { won: 0, safe: 0, out: 0, firstLoses: 0 };
  for (let i = 0; i < N; i++) {
    const r0 = newRound(rng, kind, i % 2);
    // Random play: each player picks any free item.
    const a = r0.items[Math.floor(rng() * r0.items.length)];
    const rest = r0.items.filter((id) => id !== a);
    const b = rest[Math.floor(rng() * rest.length)];
    const picks = r0.first === 0 ? [a, b] : [b, a];
    const { result } = play(r0, picks, rng);
    if ('winner' in result) {
      n.won += 1;
      if (result.winner !== r0.first) n.firstLoses += 1;
    } else n[result.tie] += 1;
  }
  return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v / N]));
}

test('with a seeded RNG over 10,000 rounds, about 46.7% of main rounds are won outright', () => {
  const r = rates('main', 10_000, 22);
  assert.ok(Math.abs(r.won - 7 / 15) < 0.015, `won ${r.won}`);
  assert.ok(Math.abs(r.safe - 7 / 15) < 0.015, `both safe ${r.safe}`);
  assert.ok(Math.abs(r.out - 1 / 15) < 0.01, `both out ${r.out}`);
  assert.ok(Math.abs(r.firstLoses - r.won / 2) < 0.015, 'picking first is no edge');
});

test('with a seeded RNG over 10,000 rounds, about 60% of bonus rounds are won outright', () => {
  const r = rates('bonus', 10_000, 23);
  assert.ok(Math.abs(r.won - 0.6) < 0.015, `won ${r.won}`);
  assert.ok(Math.abs(r.safe - 0.3) < 0.015, `both safe ${r.safe}`);
  assert.ok(Math.abs(r.out - 0.1) < 0.01, `both out ${r.out}`);
  assert.ok(Math.abs(r.firstLoses - r.won / 2) < 0.015, 'picking first is no edge');
});

test('whole matches: about 5.7 plays, a 3–0 sweep 25% of the time, and the first picker of round 1 wins half', () => {
  const rng = seeded(24);
  const N = 20_000;
  let plays = 0;
  let firstWins = 0;
  let sweeps = 0;
  for (let i = 0; i < N; i++) {
    let m = newMatch(rng, players);
    const opener = m.round.first;
    let n = 0;
    while (m.stage !== 'finished') {
      const r = m.round;
      const a = r.items[Math.floor(rng() * r.items.length)];
      const rest = r.items.filter((id) => id !== a);
      const b = rest[Math.floor(rng() * rest.length)];
      m = nextRound(recordRound({ ...m, round: play(r, r.first === 0 ? [a, b] : [b, a], rng) }, rng));
      n += 1;
      assert.ok(n < 200, 'matches end');
    }
    plays += n;
    assert.equal(m.history.length, 3);
    if (m.winner === opener) firstWins += 1;
    if (m.score.includes(3)) sweeps += 1;
  }
  assert.ok(Math.abs(plays / N - 17 / 3) < 0.1, `average ${plays / N} plays`);
  assert.ok(Math.abs(sweeps / N - 0.25) < 0.015, `3–0 in ${sweeps / N}`);
  assert.ok(Math.abs(firstWins / N - 0.5) < 0.015, `round-1 first picker wins ${firstWins / N}`);
});

// ---- Saving and resuming ----

test('a reload after knockOut resumes with the same out', () => {
  const rng = seeded(25);
  const m0 = newMatch(rng, players);
  let r = play(m0.round, ['goat', 'cheese'], rng);
  r = revealNext(r); // reloaded mid-reveal
  const saved = JSON.parse(JSON.stringify({ ...m0, round: r }));
  const resumed = upgradeMatch(saved);
  assert.deepEqual(resumed.round.out, r.out);
  assert.deepEqual(resumed.round.result, r.result);
  assert.equal(resumed.round.shown, 1);
  assert.equal(knockOut(seeded(999), resumed.round).out, resumed.round.out, 'resuming never re-rolls');
});

test('every stage of a match survives a save and reload', () => {
  const rng = seeded(26);
  let m = newMatch(rng, players);
  const check = () => assert.deepEqual(upgradeMatch(JSON.parse(JSON.stringify(m))), m);
  check();
  while (m.stage !== 'finished') {
    const r = m.round;
    m = { ...m, round: pick(r, r.first, r.items[0]).round };
    check();
    m = { ...m, round: play(r, r.first === 0 ? [r.items[0], r.items[1]] : [r.items[1], r.items[0]], rng) };
    check();
    m = recordRound(m, rng);
    check();
    m = nextRound(m);
    check();
  }
});

test('a saved match it cannot make sense of is refused', () => {
  const m = newMatch(seeded(27), players);
  const bad = [
    null,
    { ...m, players: [players[0]] },
    { ...m, score: [1, 0] }, // a score with no round won
    { ...m, roundNumber: 4 },
    { ...m, stage: 'bonus-game' },
    { ...m, round: { ...m.round, items: shuffle(ITEMS, seeded(1)) } }, // a main board out of order
    { ...m, round: { ...m.round, picks: ['taco', 'taco'] } },
    { ...m, round: { ...m.round, picks: ['taco', 'lasagna'] } },
    { ...m, round: { ...m.round, picks: ['taco', 'cat'], out: ['taco', 'goat'], result: { winner: 1 } } }, // 2 out in a main round
    { ...m, round: { ...m.round, picks: ['taco', 'cat'], out: ['taco', 'goat', 'cow'], result: { winner: 0 } } }, // wrong winner
  ];
  for (const b of bad) assert.throws(() => upgradeMatch(b));
});
