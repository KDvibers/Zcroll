import { Feed, LIVES, TICKS } from './feed.js';
import { CARDS } from './cards/index.js';
import { createStage } from './stage.js';
import { sound, toggle, unlock } from './sound.js';
import { look, memory, sealRun, claimPrize, startRun, untilEnd } from './daily.js';

const $ = id => document.getElementById(id);
const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const INTRO = 0.75, RESULT = 1.15, SCROLL = 0.32; // seconds
const TWIST_NAMES = { fast: 'Быстрее!', flip: 'Вверх ногами!', dark: 'Темно!' };
const canvas = $('game'), frame = $('frame'), ghost = $('ghost');

// http://localhost:3000/#card=freeze plays only this card, for developers.
const only = new URLSearchParams(location.hash.slice(1)).get('card'), cards = CARDS.filter(c => !only || c.id === only);
// http://localhost:3000/#vault=sealed shows that end screen with a score of 7, for developers and for filming.
const preview = new URLSearchParams(location.hash.slice(1)).get('vault');
const VAULT_TITLES = { wait: 'Запечатываем…', sealed: 'Запечатано', failed: 'Не запечатано', burned: 'Сгорело', rest: 'Пройдено игр' };

// phase: 'title' → 'intro' → 'play' → 'result' → (next card) … → 'end'
// daily: the run counts for the feed of the day. sealing: stop and seal after this card.
let daily = false, sealing = false, logs = [], today = null;
let stage, feed, round, view, phase = 'title', clock = 0, spare = 0, last = 0, queue = [];

function openCard() {
  round = feed.next();
  const { card } = round;
  view = card.view(stage.begin(), round.game);
  queue = [];
  spare = 0;
  phase = 'intro';
  clock = 0;
  $('command').textContent = card.command;
  $('hint').textContent = [card.hint].flat()[round.level - 1] ?? '';
  $('twist').textContent = TWIST_NAMES[round.twist] ?? '';
  frame.dataset.twist = round.twist ?? '';
  frame.dataset.phase = 'intro';
  moveLight(0.5, 0.5);
  renderScore();
}
/** The finished card slides up like a post in a feed, the next one comes from below. */
function scrollNext() {
  stage.render(0);
  ghost.width = canvas.width;
  ghost.height = canvas.height;
  ghost.getContext('2d').drawImage(canvas, 0, 0);
  ghost.dataset.twist = round.twist ?? '';
  openCard();
  for (const [el, from, to] of [[ghost, '0', '-100%'], [canvas, '100%', '0']]) {
    const turn = el === canvas ? round.twist === 'flip' : ghost.dataset.twist === 'flip';
    const at = y => ({ transform: `translateY(${y})${turn ? ' rotate(180deg)' : ''}` });
    el.animate([at(from), at(to)], { duration: SCROLL * 1000, easing: 'cubic-bezier(.3,.9,.3,1)' });
  }
  ghost.hidden = false;
  setTimeout(() => { ghost.hidden = true; }, SCROLL * 1000 - 20);
  sound('turn');
}
function nextCard() {
  if (feed.over) end();
  else if (sealing) seal();
  else scrollNext();
}
function finishCard() {
  feed.finish(round);
  logs.push(round.log);
  phase = 'result';
  clock = 0;
  const won = round.result === 'win';
  frame.dataset.phase = round.result;
  $('verdict').textContent = won ? 'Есть!' : 'Мимо';
  $('fact').textContent = round.card.zcash;
  sound(won ? 'win' : 'lose');
  renderScore();
}
function renderScore() {
  $('score').textContent = feed.score;
  $('lives').textContent = '◆'.repeat(feed.lives) + '◇'.repeat(LIVES - feed.lives);
  $('lives').setAttribute('aria-label', `Жизней: ${feed.lives}`);
  $('seal').hidden = !daily || !feed.score || feed.over;
  $('seal').setAttribute('aria-pressed', sealing);
  $('seal').textContent = sealing ? (phase === 'result' ? 'Запечатываем' : 'Последняя игра') : `Запечатать ${feed.score}`;
}
function show(id) {
  for (const screen of ['title', 'hud', 'end', 'opened']) $(screen).hidden = screen !== id;
}
function begin(seed, list) {
  feed = new Feed(seed, list);
  sealing = false;
  logs = [];
  show('hud');
  openCard();
}
function train() {
  unlock();
  daily = false;
  begin(newSeed(), cards);
}
async function playDaily() {
  unlock();
  const name = $('name').value.trim();
  if (!name) { $('name').focus(); $('note').textContent = 'Сначала напиши имя'; return; }
  memory.set('name', name);
  $('daily').disabled = true;
  try {
    const { seed } = await startRun(name);
    daily = true;
    begin(seed, CARDS);
  } catch (error) {
    $('note').textContent = error.message;
    $('daily').disabled = false;
  }
}
/** The end screens show the score as a gold block over a stone vault (stage.vault). */
function vault(state, score) {
  view = null;
  frame.dataset.vault = state;
  stage.vault(state, score);
}
/** The server replays the run. Its answer is the only score that counts. */
async function seal() {
  phase = 'end';
  frame.dataset.phase = 'end';
  vault('wait', feed.score);
  finish('Запечатываем…', feed.score, '', 'Подожди');
  $('next').disabled = true;
  try {
    const { score } = await sealRun(logs);
    vault('sealed', score);
    sound('seal');
    finish('Запечатано', score, 'Другие игроки увидят твой счёт, только когда лента закончится.', 'На главную', home);
  } catch (error) {
    vault('failed', feed.score);
    finish('Не запечатано', feed.score, error.message, 'Ещё раз', seal);
  }
}
function finish(title, score, text, button, action) {
  $('endTitle').textContent = title;
  $('endScore').textContent = score;
  $('endText').textContent = text;
  $('next').textContent = button;
  $('next').onclick = action;
  $('next').disabled = false;
  $('leave').hidden = action === home;
  show('end');
}
function end() {
  phase = 'end';
  frame.dataset.phase = 'end';
  if (daily) {
    vault('burned', feed.score);
    sound('burn');
    return finish('Сгорело', feed.score, 'Три ошибки, а счёт не запечатан. Новая попытка будет в следующей ленте.', 'На главную', home);
  }
  vault('rest', feed.score);
  const best = Number(memory.get('best')) || 0, record = feed.score > best;
  if (record) memory.set('best', feed.score);
  finish('Пройдено игр', feed.score, record ? 'Новый рекорд' : `Твой рекорд: ${best}`, 'Ещё раз', train);
}
async function home() {
  stage.home();
  phase = 'title';
  show('title');
  frame.dataset.phase = 'title';
  frame.dataset.twist = '';
  try {
    today = await look();
  } catch (error) {
    $('daily').disabled = true;
    $('counts').hidden = true;
    $('ends').textContent = '';
    $('note').textContent = error.message;
    return;
  }
  const { state, score, playing, sealed, left, prize, txid } = today;
  $('daily').disabled = state !== 'new';
  $('name').hidden = state !== 'new';
  $('daily').textContent = { new: 'Играть', started: 'Попытка сгорела', sealed: `Запечатано: ${score}` }[state];
  $('counts').hidden = false;
  $('playing').textContent = `Играют: ${playing}`;
  $('sealedCount').textContent = `Запечатали: ${sealed}`;
  $('note').textContent = prize === 'free' ? 'Ты первый! Приз в «Лидерах»' : txid ? 'Твой счёт уже в Zcash' : '';
  ends = Date.now() + left;
  showEnds();
}
/** The ticket on the main screen counts down to the end of the feed, every second. */
let ends = 0, refreshed = 0;
function showEnds() {
  if (!today?.state) return;
  const left = Math.max(0, ends - Date.now()), s = Math.ceil(left / 1000);
  const time = s >= 3600 ? untilEnd(left) : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  $('ends').textContent = `${today.state === 'new' ? 'закроется' : 'итоги'} через ${time}`;
  if (!left && refreshed !== ends) { refreshed = ends; home(); } // the feed has closed: ask for the next one
}
setInterval(() => { if (phase === 'title') showEnds(); }, 1000);
/** The table of the last feed, or the best scores of all feeds. The winner of the last one can ask for the prize. */
function showOpened(all = false) {
  const runs = (all ? today?.leaders : today?.opened) ?? [];
  $('tabLast').setAttribute('aria-pressed', !all);
  $('tabAll').setAttribute('aria-pressed', all);
  $('list').replaceChildren(...runs.map(run => {
    const row = document.createElement('li');
    row.classList.toggle('me', run.me);
    row.classList.toggle('first', run.place === 1);
    for (const text of [run.place, run.name, run.score]) row.append(Object.assign(document.createElement('span'), { textContent: text }));
    return row;
  }));
  $('empty').hidden = runs.length > 0;
  $('proof').hidden = all || !today?.proof;
  $('prize').hidden = all || !today?.prize;
  showPrize();
  show('opened');
}
function showPrize() {
  $('address').hidden = $('claim').hidden = today?.prize !== 'free';
  $('prizeNote').textContent = {
    free: 'Приз: 0,01 тестового ZEC скрытым переводом. Денег он не стоит.',
    waiting: 'Приз отправляется. Обычно это занимает пару минут.',
    sent: 'Приз отправлен. В записке к переводу твой счёт.',
  }[today?.prize] ?? '';
}
async function claim() {
  $('claim').disabled = true;
  try {
    await claimPrize($('address').value);
    today.prize = 'waiting';
    showPrize();
  } catch (error) {
    $('prizeNote').textContent = error.message;
  }
  $('claim').disabled = false;
}

function tick(now) {
  requestAnimationFrame(tick);
  if (now - last < 10) return; // a 240 Hz screen does not need 240 pictures a second
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  if (phase === 'intro' && clock >= INTRO) {
    phase = 'play';
    frame.dataset.phase = 'play';
    if (holding && controls() === 'hold') queue.push('press'); // the finger was already down
  }
  if (phase === 'play') {
    for (spare += dt * TICKS * round.pace; spare >= 1 && !round.result; spare--) round.step(queue.shift());
    $('time').value = round.timeLeft;
    if (round.result) { spare = 0; finishCard(); }
  }
  if (phase === 'result' && clock >= RESULT) nextCard();
  view?.draw(phase === 'play' ? spare / TICKS : 0, dt);
  stage.render(phase === 'play' ? dt * round.pace : dt);
}

// ---- Controls: a card asks for 'tap', 'swipe', 'hold' or 'pick'

const KEYS = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };
const live = () => phase === 'play' || (phase === 'intro' && clock > INTRO / 2);
const send = action => { if (live() && queue.length < 4) queue.push(action); };
const controls = () => round?.card.controls;
/** On an upside-down card a swipe follows the picture. */
const swipe = way => send(round.twist === 'flip' ? OPPOSITE[way] : way);
let touch = null, holding = false;

function hold(down) {
  if (holding === down) return;
  holding = down;
  if (phase === 'play' && controls() === 'hold') queue.push(down ? 'press' : 'release');
}
function moveLight(x, y) {
  frame.style.setProperty('--x', `${x * 100}%`);
  frame.style.setProperty('--y', `${y * 100}%`);
}
function point(e) {
  const box = frame.getBoundingClientRect();
  return { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height };
}
$('touch').addEventListener('pointerdown', e => {
  if (phase === 'result' && clock > 0.35) { nextCard(); return; }
  if (controls() === 'hold') { hold(true); return; }
  if (!live()) return;
  const at = point(e), flip = round.twist === 'flip';
  moveLight(at.x, at.y);
  if (controls() === 'tap') send('tap');
  else if (controls() === 'pick') {
    const id = view.pick(flip ? 1 - at.x : at.x, flip ? 1 - at.y : at.y);
    if (id !== null && id !== undefined) send(`pick:${id}`);
  } else touch = { x: e.clientX, y: e.clientY };
});
addEventListener('pointermove', e => {
  if (round?.twist === 'dark' && round.card.controls === 'pick') { const at = point(e); moveLight(at.x, at.y); }
  if (!touch) return;
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
  touch = null; // one swipe is one move
  swipe(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down');
});
for (const name of ['pointerup', 'pointercancel', 'blur']) addEventListener(name, () => {
  if (touch && name === 'pointerup') send('tap');
  touch = null;
  hold(false);
});
addEventListener('keydown', e => {
  if (e.repeat || !['intro', 'play'].includes(phase)) return;
  if (e.code === 'Space') { e.preventDefault(); controls() === 'hold' ? hold(true) : send('tap'); }
  else if (KEYS[e.code]) { e.preventDefault(); if (controls() === 'swipe') swipe(KEYS[e.code]); else if (controls() === 'tap') send('tap'); else hold(true); }
});
addEventListener('keyup', e => { if (e.code === 'Space' || KEYS[e.code]) hold(false); });
$('train').onclick = train;
$('daily').onclick = playDaily;
$('showOpened').onclick = $('tabLast').onclick = () => showOpened();
$('tabAll').onclick = () => showOpened(true);
$('claim').onclick = claim;
$('copyKey').onclick = async () => {
  await navigator.clipboard.writeText(`${today.proof.key} ${today.proof.height}`);
  $('copyKey').textContent = 'Скопировано';
};
$('closeOpened').onclick = $('leave').onclick = home;
$('seal').onclick = () => { sealing = !sealing; renderScore(); $('seal').blur(); };
$('sound').onclick = () => { $('sound').setAttribute('aria-pressed', !toggle()); $('sound').blur(); };

$('name').value = memory.get('name') ?? '';
try {
  stage = await createStage(canvas);
  $('train').disabled = false;
  $('train').textContent = 'Тренировка';
  await home();
  if (VAULT_TITLES[preview]) {
    phase = frame.dataset.phase = 'end';
    vault(preview, 7);
    finish(VAULT_TITLES[preview], 7, '', 'На главную', home);
  }
  requestAnimationFrame(now => { last = now; tick(now); });
} catch (error) {
  console.error(error);
  $('train').textContent = 'Ошибка';
  $('note').textContent = 'Не получилось загрузить 3D. Обнови страницу или открой её в другом браузере.';
}
