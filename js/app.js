// Meal Survivor: screens, input and animation. Rules live in game.js; this file only renders them.

import { ICONS, ICON_NAMES, RANDOM_GLYPH, LOCK_GLYPH } from './icons.js';
import { ITEM_NAMES, ALL_ART, itemSrc, lower } from './items.js';
import {
  ROUNDS, OUT, other, newMatch, picker, pick, knockOut, revealNext, recordRound, nextRound, lastRoundNumber, upgradeMatch,
} from './game.js';
import { celebrate, stopEffects } from './effects.js';
import { load, save } from './storage.js';

const app = document.getElementById('app');
const toastEl = document.getElementById('toast');
const newGameBtn = document.getElementById('new-game');

// ---------- State ----------
let setup = { players: [{ name: '', icon: 'cat' }, { name: '', icon: 'dog' }] };
let match = null;
let busy = false; // true while the countdown or the reveal plays; taps are ignored
let modalOpen = false;

const persist = () => save({ setup, match });

// ---------- Helpers ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const nameOf = (p) => match.players[p].name;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const speed = (ms) => (reducedMotion() ? Math.round(ms * 0.3) : ms);
/**
 * An animation's end, or a timer just after it, whichever comes first. A page in the background
 * (another app in front, a hidden preview pane) can pause animations, and the reveal mustn't stall.
 */
const ended = (anim, ms) => Promise.race([anim.finished.catch(() => {}), wait(ms + 150)]);

/** The round on the board: the one being played, or the one whose result is showing. */
const shownRound = () => (match.stage === 'rounds' ? match.round : match.last);

function tile(icon, extraClass = '') {
  return `<span class="tile ${extraClass}"><svg viewBox="0 0 256 256" aria-hidden="true">${ICONS[icon] ?? ''}</svg></span>`;
}

let toastTimer = null;
function toast(text, ms = 1900) {
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}

function setScreen(html) {
  closeModal();
  toastEl.classList.remove('show');
  app.innerHTML = html;
  app.scrollTop = 0;
  if (newGameBtn) newGameBtn.hidden = !match; // New game only shows once there's a game to leave
}

// ---------- Art preloading ----------
// Every picture is downloaded and decoded before the board shows, so nothing pops in late.
// The Image objects stay referenced, which keeps them in memory.
const artLoads = new Map(); // src → Promise<boolean>
let artReady = false;

function preloadArt() {
  const all = ALL_ART.map((src) => {
    if (!artLoads.has(src)) {
      const img = new Image();
      img.src = src;
      artLoads.set(src, img.decode().then(() => true, () => false).then((ok) => { img.dataset.ok = ok; return ok; }));
    }
    return artLoads.get(src);
  });
  return Promise.all(all).then(() => { artReady = true; });
}

/** Resolves when the art is ready, or after 10 s on a bad connection. */
const artOrTimeout = () => Promise.race([preloadArt(), wait(10_000)]);

// ---------- Setup ----------
function showSetup() {
  stopEffects();
  const panel = (p) => {
    const player = setup.players[p];
    const icons = ICON_NAMES.map((name) => `
      <button class="icon-choice" data-action="icon" data-player="${p}" data-icon="${name}"
        aria-pressed="${player.icon === name}" aria-label="${name.replace(/-/g, ' ')}">${tile(name)}</button>`).join('');
    const random = `
      <button class="icon-choice icon-random" data-action="icon-random" data-player="${p}" aria-label="Random icon">
        <span class="tile"><svg viewBox="0 0 256 256" aria-hidden="true">${RANDOM_GLYPH}</svg></span></button>`;
    return `
      <section class="player-panel p${p}">
        <h2>Player ${p + 1}</h2>
        <input class="name-input" data-player="${p}" type="text" maxlength="12" autocomplete="off"
          autocapitalize="words" spellcheck="false" placeholder="Player ${p + 1}'s name"
          aria-label="Player ${p + 1} name" value="${esc(player.name)}">
        <div class="icon-grid" role="group" aria-label="Player ${p + 1} icon">${random}${icons}</div>
      </section>`;
  };
  setScreen(`
    <div class="screen setup">
      <h1 class="title"><span class="t-gold">Meal</span> <span class="t-green">Survivor</span></h1>
      <p class="subtitle">Each of you picks one. Three get knocked out. Hope yours survives!</p>
      <div class="players">${panel(0)}${panel(1)}</div>
      <div class="setup-footer"><button class="btn btn-green" data-action="start">Start</button></div>
    </div>`);
  app.querySelectorAll('.icon-choice[aria-pressed="true"]').forEach((b) => b.scrollIntoView({ block: 'nearest', inline: 'center' }));
  app.querySelector('.screen').scrollTop = 0; // centring an icon can also scroll the page down a little; start at the top
}

function selectIcon(p, icon) {
  setup.players[p].icon = icon;
  const grid = app.querySelectorAll('.icon-grid')[p];
  grid.querySelectorAll('.icon-choice[data-icon]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.icon === icon)));
  readNames();
  persist();
  return grid.querySelector(`.icon-choice[data-icon="${icon}"]`);
}

/** Picks a random icon other than this player's current one and the other player's. */
function randomIcon(p, button) {
  const taken = [setup.players[p].icon, setup.players[1 - p].icon];
  const choices = ICON_NAMES.filter((n) => !taken.includes(n));
  const chosen = selectIcon(p, choices[Math.floor(Math.random() * choices.length)]);
  button.querySelector('.tile').animate(
    [{ transform: 'rotate(0) scale(1)' }, { transform: 'rotate(-20deg) scale(0.85)' }, { transform: 'rotate(360deg) scale(1)' }],
    { duration: 450, easing: 'ease-out' },
  );
  chosen.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  chosen.querySelector('.tile').animate(
    [{ transform: 'scale(0.6)' }, { transform: 'scale(1.15)', offset: 0.7 }, { transform: 'scale(1)' }],
    { duration: 380, delay: 200, easing: 'ease-out' },
  );
}

function readNames() {
  app.querySelectorAll('.name-input').forEach((input) => {
    setup.players[Number(input.dataset.player)].name = input.value.trim();
  });
}

function playersForMatch() {
  return setup.players.map((p, i) => ({ name: p.name || `Player ${i + 1}`, icon: p.icon }));
}

function startMatch() {
  stopEffects();
  match = newMatch(Math.random, playersForMatch());
  persist();
  preloadArt();
  showGame();
}

// ---------- Cover screen (welcome back) ----------
function showResumeCover() {
  const r = match.round;
  const p = picker(r);
  const rolled = r.out !== null;
  setScreen(`
    <div class="screen cover ${rolled ? 'neutral' : `p${p}`}">
      ${rolled ? '' : tile(match.players[p].icon)}
      <p class="kicker">Welcome back</p>
      <h1>${rolled ? 'The knockouts are in…' : `${esc(nameOf(p))}, pick one!`}</h1>
      <p>Round ${match.roundNumber} of ${ROUNDS}, right where you left off.${rolled ? ' Nothing has changed.' : ''}</p>
      <button class="btn" data-action="keep-playing">Keep playing</button>
    </div>`);
}

// ---------- Top bar ----------
function chip(p) {
  const active = match.stage === 'rounds' && picker(match.round) === p && match.round.out === null;
  return `
    <div class="chip p${p} ${active ? 'active' : ''}">
      ${tile(match.players[p].icon)}
      <span class="chip-text"><span class="chip-name">${esc(nameOf(p))}</span><span class="chip-score">${match.score[p]}</span></span>
    </div>`;
}

function bannerHtml() {
  if (match.stage === 'finished') return `<div class="banner p${match.winner}">${esc(nameOf(match.winner))} wins!</div>`;
  if (match.stage === 'result') {
    const next = match.round;
    const what = next.kind === 'bonus' ? `Bonus round for round ${match.roundNumber}` : `Round ${match.roundNumber}, ${esc(nameOf(next.first))} first`;
    return `<div class="banner neutral">Next: ${what}</div>`;
  }
  const p = picker(match.round);
  if (p === null) return '<div class="banner neutral">Here come the knockouts…</div>';
  return `<div class="banner p${p}">${esc(nameOf(p))}, pick one!</div>`;
}

/** Round dots (● ○ ○), filled in the winner's colour, as in the other games. */
function dotsHtml() {
  return `<span class="dots" aria-label="Round ${match.roundNumber} of ${ROUNDS}">${Array.from({ length: ROUNDS }, (_, k) => {
    const won = match.history[k];
    const cls = won === undefined ? (k === match.roundNumber - 1 && match.stage !== 'finished' ? 'now' : '') : `won${won}`;
    return `<span class="dot ${cls}"></span>`;
  }).join('')}</span>`;
}

function hudHtml() {
  return `${chip(0)}
    <div class="mid">${dotsHtml()}<button class="menu-btn" data-action="menu" aria-label="Menu">•••</button></div>
    ${chip(1)}
    ${bannerHtml()}`;
}

function updateHud() {
  const hud = app.querySelector('.hud');
  if (hud) hud.innerHTML = hudHtml();
}

// ---------- Green bar ----------
const roundLabel = (r) => (r.kind === 'bonus' ? 'Bonus round!' : `Round ${match.roundNumber} of ${ROUNDS}`);

function listOut(ids) {
  const names = ids.map(lower);
  return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
}

function greenText() {
  const r = shownRound();
  if (match.stage !== 'rounds') return `Out: ${listOut(r.out)}`;
  if (r.out !== null && r.shown > 0) return `${ITEM_NAMES[r.out[r.shown - 1]]}, you're out!`;
  return roundLabel(r);
}

function setGreen(text, { flash = false } = {}) {
  const bar = app.querySelector('.greenbar');
  if (!bar) return;
  bar.querySelector('span').textContent = text;
  if (flash) {
    bar.animate(
      [{ transform: 'scale(1)', filter: 'brightness(1)' }, { transform: 'scale(1.06)', filter: 'brightness(1.35)', offset: 0.35 }, { transform: 'scale(1)', filter: 'brightness(1)' }],
      { duration: speed(520), easing: 'ease-out' },
    );
  }
}

// ---------- The board ----------
const LOCK = `<span class="lock" aria-hidden="true"><svg viewBox="0 0 256 256">${LOCK_GLYPH}</svg></span>`;

function itemHtml(id) {
  const r = shownRound();
  const owner = r.picks.indexOf(id); // -1 if nobody picked it
  const gone = r.out !== null && r.out.slice(0, r.shown).includes(id);
  // The first pick is locked while the second player chooses.
  const locked = owner !== -1 && match.stage === 'rounds' && r.out === null && picker(r) === other(owner);
  const cls = ['item', owner !== -1 ? `picked p${owner}` : '', locked ? 'locked' : '', gone ? 'gone' : ''].join(' ');
  const label = `${ITEM_NAMES[id]}${owner !== -1 ? `, ${esc(nameOf(owner))}'s pick` : ''}${gone ? ', knocked out' : ''}`;
  return `
    <button class="${cls}" data-action="item" data-id="${id}" aria-label="${label}">
      <span class="item-body">
        <img src="${itemSrc(id)}" alt="" draggable="false">
        <span class="item-name">${ITEM_NAMES[id]}</span>
      </span>
      ${owner !== -1 ? `<span class="badge">${tile(match.players[owner].icon)}</span>` : ''}
      ${locked ? LOCK : ''}
    </button>`;
}

function bottomHtml() {
  if (match.stage === 'rounds') {
    const r = match.round;
    return `<p class="hint">${r.kind === 'bonus'
      ? `Bonus round: ${OUT.bonus} of these 5 get knocked out. Win it to win round ${match.roundNumber}!`
      : `${OUT.main} of the 10 get knocked out. Don't pick one of them!`}</p>`;
  }
  const r = match.last;
  const res = r.result;
  let line;
  let cls = 'neutral';
  if ('winner' in res) {
    const loser = other(res.winner);
    cls = `p${res.winner}`;
    line = `${ITEM_NAMES[r.picks[loser]]}, you're out!`;
  } else {
    line = res.tie === 'safe' ? 'Both safe!' : 'Both out!';
  }
  if (match.stage === 'finished') {
    return `
      <div class="result ${`p${match.winner}`}" role="status">
        <span class="result-line">${line}</span>
        <strong>${esc(nameOf(match.winner))} wins Meal Survivor, ${Math.max(...match.score)}–${Math.min(...match.score)}!</strong>
      </div>
      <div class="btn-row">
        <button class="btn btn-green" data-action="again">Play again</button>
        <button class="btn btn-ghost" data-action="to-setup">New players</button>
      </div>`;
  }
  const headline = 'winner' in res
    ? `${esc(nameOf(res.winner))} wins round ${lastRoundNumber(match)}!`
    : 'Bonus round!';
  return `
    <div class="result ${cls}" role="status">
      <span class="result-line">${line}</span>
      <strong>${headline}</strong>
    </div>
    <button class="btn btn-next" data-action="next-round">${match.round.kind === 'bonus' ? 'Start the bonus round' : 'Next round'}</button>`;
}

function showGame() {
  const r = shownRound();
  setScreen(`
    <div class="screen game">
      <header class="hud">${hudHtml()}</header>
      <div class="greenbar ${r.kind}" role="status"><span>${greenText()}</span></div>
      <div class="board-wrap">
        <div class="board ${r.kind} ${artReady ? '' : 'loading'}">${r.items.map(itemHtml).join('')}</div>
      </div>
      <footer class="bottom">${bottomHtml()}</footer>
    </div>`);
  if (!artReady) artOrTimeout().then(() => app.querySelector('.board')?.classList.remove('loading'));
}

/** Redraw the parts that change while picking, without rebuilding the screen. */
function refreshBoard() {
  updateHud();
  const r = shownRound();
  app.querySelector('.board').innerHTML = r.items.map(itemHtml).join('');
}

const itemEl = (id) => app.querySelector(`.item[data-id="${id}"]`);

function lock(locked) {
  busy = locked;
  app.querySelector('.board')?.classList.toggle('locked', locked);
}

// ---------- Picking ----------
function shake(el) {
  el.animate(
    [{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }],
    { duration: 320 },
  );
}

async function onItem(el) {
  if (busy || modalOpen || match?.stage !== 'rounds') return;
  const r = match.round;
  if (r.out !== null) return;
  const p = picker(r);
  const id = el.dataset.id;
  const res = pick(r, p, id);
  if (res.outcome === 'taken') {
    shake(el);
    toast(`${ITEM_NAMES[id]}'s taken. Pick another one.`);
    return;
  }
  if (res.outcome !== 'ok') return;
  // Once both picks are in, the knockouts are rolled straight away and saved with the second pick,
  // before the countdown, so a reload can't re-roll the round.
  const done = picker(res.round) === null;
  match = { ...match, round: done ? knockOut(Math.random, res.round) : res.round };
  persist();
  refreshBoard();
  // The player's icon lands on the tile.
  itemEl(id).querySelector('.badge')?.animate(
    [{ transform: 'scale(0.3) translateY(-40%)', opacity: 0 }, { transform: 'scale(1.2)', opacity: 1, offset: 0.65 }, { transform: 'scale(1)' }],
    { duration: speed(380), easing: 'ease-out' },
  );
  if (!done) return;
  lock(true);
  await wait(speed(700));
  await playReveal();
}

// ---------- Countdown and reveal ----------
const RING_R = 52;
const RING_C = 2 * Math.PI * RING_R;

/**
 * The screen goes black: "Here come the knockouts… Don't look!", with a glowing red-to-purple loading ring
 * and a red 1, 2, 3 in the middle, one second each. The knockouts were already picked, so this is
 * only suspense. Runs in real seconds even with reduced motion.
 */
async function countdown() {
  const wrap = app.querySelector('.screen');
  const el = document.createElement('div');
  el.className = 'countdown';
  el.setAttribute('role', 'timer');
  el.innerHTML = `
    <p class="countdown-title">Here come the knockouts…</p>
    <div class="ring">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <defs>
          <linearGradient id="ring-glow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#ff3b3b"/>
            <stop offset="0.55" stop-color="#ff2a55"/>
            <stop offset="1" stop-color="#b04cff"/>
          </linearGradient>
        </defs>
        <circle class="ring-track" cx="60" cy="60" r="${RING_R}"/>
        <circle class="ring-fill" cx="60" cy="60" r="${RING_R}" stroke-dasharray="${RING_C}" stroke-dashoffset="${RING_C}"/>
      </svg>
      <span class="ring-num"></span>
    </div>
    <p class="countdown-text">Don't look!</p>`;
  wrap.append(el);
  const num = el.querySelector('.ring-num');
  el.querySelector('.ring-fill').animate(
    [{ strokeDashoffset: RING_C }, { strokeDashoffset: 0 }],
    { duration: 3000, easing: 'linear', fill: 'forwards' },
  );
  for (let n = 1; n <= 3; n++) {
    num.textContent = n;
    num.animate([{ transform: 'scale(1.5)', opacity: 0.3 }, { transform: 'scale(1)', opacity: 1 }], { duration: 320, easing: 'ease-out' });
    await wait(1000);
  }
  await ended(el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: speed(250), fill: 'forwards' }), speed(250));
  el.remove();
}

/** The item fades and shrinks, leaving an empty spot. */
function knockTile(id) {
  const el = itemEl(id);
  const body = el.querySelector('.item-body');
  const anim = body.animate(
    [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.2 }, { transform: 'scale(0.2)', opacity: 0 }],
    { duration: speed(520), easing: 'ease-in', fill: 'forwards' },
  );
  return ended(anim, speed(520)).then(() => {
    el.classList.add('gone');
    el.querySelector('.lock')?.remove();
    el.setAttribute('aria-label', `${el.getAttribute('aria-label')}, knocked out`);
    body.getAnimations().forEach((a) => a.cancel());
  });
}

/** Countdown (if it hasn't run yet), then the knockouts one at a time, then the result. */
async function playReveal() {
  toastEl.classList.remove('show');
  lock(true);
  updateHud();
  let r = match.round;
  if (r.shown === 0) await countdown();
  while (r.shown < r.out.length) {
    const id = r.out[r.shown];
    setGreen(`${ITEM_NAMES[id]}, you're out!`, { flash: true });
    await wait(speed(250));
    await knockTile(id);
    r = revealNext(r);
    match = { ...match, round: r };
    persist();
    if (r.shown < r.out.length) await wait(speed(750));
  }
  await wait(speed(700));
  match = recordRound(match, Math.random);
  persist();
  lock(false);
  showResult(true);
}

function showResult(party) {
  showGame();
  const winner = match.last.result.winner;
  if (party && winner !== undefined) {
    app.querySelector(`.chip.p${winner} .chip-score`)?.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.7)', offset: 0.4 }, { transform: 'scale(1)' }],
      { duration: 600, easing: 'ease-out' },
    );
  }
  if (party && match.stage === 'finished') celebrate();
}

function onNextRound() {
  if (match.stage !== 'result') return;
  match = nextRound(match);
  persist();
  showGame();
  if (match.round.kind === 'bonus') setGreen('Bonus round!', { flash: true });
}

// ---------- Menu & modal ----------
function openModal(html) {
  closeModal();
  const wrap = document.createElement('div');
  wrap.className = 'modal-backdrop';
  wrap.innerHTML = html;
  wrap.addEventListener('click', onClick);
  document.body.append(wrap);
  modalOpen = true;
  wrap.querySelector('button')?.focus({ preventScroll: true });
}

function closeModal() {
  document.querySelectorAll('.modal-backdrop').forEach((m) => m.remove());
  modalOpen = false;
}

function showMenu() {
  if (busy) return;
  openModal(`
    <div class="modal">
      <h2>Paused</h2>
      <p>Round ${match.roundNumber} of ${ROUNDS}</p>
      <button class="btn btn-primary" data-action="menu-close">Keep playing</button>
      <button class="btn btn-plain" data-action="menu-restart">Restart match</button>
      <button class="btn btn-plain" data-action="to-setup">New players</button>
    </div>`);
}

/** Top bar's New game: back to the players screen. A match still being played asks first. */
function onNewGame() {
  if (busy || modalOpen || !match) return;
  if (match.stage === 'finished') return newGame();
  openModal(`
    <div class="modal">
      <h2>Start a new game?</h2>
      <p>This game will end.</p>
      <button class="btn btn-primary" data-action="menu-close">Keep playing</button>
      <button class="btn btn-plain" data-action="new-game">New game</button>
    </div>`);
}

function newGame() {
  stopEffects();
  match = null;
  persist();
  showSetup();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && match) persist();
});

// ---------- Events ----------
function onClick(e) {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  switch (btn.dataset.action) {
    case 'icon': selectIcon(Number(btn.dataset.player), btn.dataset.icon); break;
    case 'icon-random': randomIcon(Number(btn.dataset.player), btn); break;
    case 'start': readNames(); startMatch(); break;
    case 'to-setup': stopEffects(); match = null; persist(); showSetup(); break;
    case 'keep-playing': showGame(); if (match.round.out !== null) playReveal(); break;
    case 'item': onItem(btn); break;
    case 'next-round': onNextRound(); break;
    case 'again': startMatch(); break;
    case 'menu': showMenu(); break;
    case 'menu-close': closeModal(); break;
    case 'new-game': newGame(); break;
    case 'menu-restart': startMatch(); break;
    default: break;
  }
}

app.addEventListener('click', onClick);
newGameBtn?.addEventListener('click', onNewGame); // missing only if an old index.html is cached
document.addEventListener('touchstart', () => {}, { passive: true }); // lets :active press styles work on iOS
app.addEventListener('input', (e) => {
  if (e.target.matches('.name-input')) setup.players[Number(e.target.dataset.player)].name = e.target.value.trim();
});
app.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.matches('.name-input')) e.target.blur();
});

// ---------- Start ----------
function resume() {
  // A result or the end of the match shows as it was, without the party.
  if (match.stage !== 'rounds') return showResult(false);
  if (picker(match.round) === null && match.round.out === null) {
    match = { ...match, round: knockOut(Math.random, match.round) }; // both picked, not yet rolled
    persist();
  }
  // Mid-round, mid-countdown or mid-reveal: the picks and knockouts are saved, so carry on from the
  // same step behind "Keep playing". The countdown replays only if no knockout had been shown yet.
  return showResumeCover();
}

function start() {
  const saved = load();
  if (saved?.setup?.players?.length === 2) setup = saved.setup;
  try {
    if (saved?.match) {
      match = upgradeMatch(saved.match);
      preloadArt();
      resume();
    } else {
      showSetup();
    }
  } catch (err) {
    // A saved game we can't resume (for example from an older version): start fresh, keep the players.
    console.error('Could not resume saved game', err);
    match = null;
    persist();
    if (saved?.setup?.players?.length === 2) startMatch();
    else showSetup();
  }
  document.documentElement.dataset.ready = '1';
}

start();

if ('serviceWorker' in navigator && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) {
  const precache = (worker) => worker?.postMessage({ type: 'precache', urls: ALL_ART });
  navigator.serviceWorker.register('sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then((reg) => precache(reg.active))
    .catch(() => {});
  // After an update the new worker takes over (and deletes the old cache), so ask it to cache the art too.
  navigator.serviceWorker.addEventListener('controllerchange', () => precache(navigator.serviceWorker.controller));
}
