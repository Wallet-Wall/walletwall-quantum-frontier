// The page: eight moments, one wall, and the evidence behind both. It reads the data bundle in this file and nothing else.
import { FIRST, normalize, same, situationWords, callsAt, doorOf, doorsOf, widthOf, apply, setVerifier, elapse, follows, arrival, instant, secondOf, momentAt, wallAt, triedAt, countOf, nobodyFor, answerFor, allowanceOf, allowanceNote, movedTo, noneOf, blankOf, countAt, sinceThen, otherMoments, laterWords, sourceOf, grouped, upper, lower, COUNT } from './model.js';
import { compareDigests, VERDICT } from './integrity.js';
import { mountWall, settled } from './wall.js';

const $ = (id) => document.getElementById(id);
const canonical = $('recovery-data').textContent;
const data = JSON.parse(canonical);
const acts = Object.fromEntries(data.acts.map((a) => [a.id, a]));
const beats = data.moments.flatMap((m, i) => m.beats.map((b) => ({ ...b, state: normalize(b.state), moment: m, n: i + 1 })));

// at: the beat last arrived at. off: what the reader did since, in words; '' while the wall shows the beat itself.
let at = 0, state = beats[0].state, selected = beats[0].focus, off = '';

// ---------------------------------------------------------------- small tools
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (k === 'on') el.addEventListener('click', v); else if (v !== null) el.setAttribute(k, v); }
  el.append(...kids.flat().filter((k) => k !== null && k !== ''));
  return el;
}
// The research documents' own emphasis inside a quotation: **strong** and `code`.
const md = (s) => s.split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map((p) => (p.startsWith('**') ? h('strong', null, p.slice(2, -2)) : p.startsWith('`') ? h('code', null, p.slice(1, -1)) : p));
const blob = (file, line) => 'https://github.com/' + data.research.repository + '/blob/' + data.research.commit + '/' + file + (line ? '#L' + line.replace('-', '-L') : '');
const prOf = Object.fromEntries(data.studies.flatMap((s) => [s.record, s.results].filter(Boolean).map((f) => [f, s.pr])));
const cite = (q) => h('a', { class: 'cite', href: blob(q.file, q.line), title: q.file }, 'Lab #' + prOf[q.file] + (q.line.includes('-') ? ', lines ' : ', line ') + q.line);
const kind = (id) => h('span', { class: 'tag ' + id }, data.classes.find((c) => c.id === id).word);
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
let turn = 0;
function announce(text) { const t = ++turn; $('say').textContent = ''; setTimeout(() => { if (t === turn) $('say').textContent = text; }, 60); }
// The words of the chosen doorway, as that line tells them.
const doorway = () => ['pick-h', 'pick-is', 'pick-why', 'pick-left'].map((id) => $(id).textContent).filter(Boolean).join(' ');
// Show another state, and tell its answer. The allowance is told with it if it is not the one that was on show.
function tell(cause) {
  const was = $('left-n').textContent;
  render(cause);
  announce($('answer').textContent + ($('left-n').textContent === was ? '' : ' ' + $('left-n').textContent + '.'));
}
// The holder's cancellations are counted, so for Cancel a moment includes how many are used.
const countNow = (act) => (act === 'cancelRecovery' ? String(state.used) : '');
// One moment in words: the situation and, while a request is live, how long ago it was made. used: a count to name, 'left' to say
// that a cancellation is left, or ''.
const words = (vault, key, since, used = '') => { const w = situationWords(key), n = used === '' && w.count !== 'left' ? data.vaults[vault].limit : used; return 'The verifier ' + (w.verifier === 'answers' ? 'answers' : 'is silent') + '. ' + (w.stage ? 'A request for a ' + w.request + ' is at ' + lower(instant(data.vaults[vault], Number(since))) + '. ' + { waiting: 'It is still waiting.', 'wait over': 'Its wait is over.', 'run out': 'It has run out.' }[w.stage] : 'There is no request.') + (n === '' ? '' : n === 'left' ? ' A cancellation is left.' : ' ' + upper(COUNT[n]) + (n === '2' ? ' are used.' : ' is used.')); };

// ---------------------------------------------------------------- what stays in place, and what comes into sight
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches, topOf = (el) => el.getBoundingClientRect().top;
// The bar with the answer stays at the top, and what gets the focus or is brought into sight stops below it. How tall it is
// depends on the sentence, on the labels of its buttons and on the reader's own letters, so it is measured and not written down.
const bar = document.querySelector('.now');
function room() {
  const { style } = document.documentElement, tall = Math.ceil(bar.getBoundingClientRect().height) + 'px';
  if (style.getPropertyValue('--bar') !== tall) style.setProperty('--bar', tall);
}
new ResizeObserver(room).observe(bar);
// The page moves by itself only to bring what comes next into sight, and the reader comes first: whatever else moves the page
// ends the glide, and it does not go on after that. In every frame it asks anew how far it still is, so that it arrives though a
// phone is turned on the way. A reader who asked for no motion is there at once. One who has zoomed in with two fingers chooses
// what they see, and the page stays.
const GLIDE = 420, AGAIN = 700, REST = 280; // milliseconds
let frame = 0, stood = 0;
function halt() { cancelAnimationFrame(frame); frame = 0; }
function glide(way) {
  halt();
  if (Math.abs(way()) < 1 || (window.visualViewport && visualViewport.scale > 1.01)) return;
  if (still()) { scrollBy({ top: way(), behavior: 'instant' }); return; }
  let from = null, left = 1;
  const run = (t) => {
    from ??= t;
    // Not at the very start: WebKit can still be bringing the button into view that has just got the focus. No reader is that quick.
    if (t - from > 100 && Math.abs(scrollY - stood) > 1) return halt();
    const rest = Math.max(0, 1 - (t - from) / GLIDE) ** 3;
    scrollBy({ top: way() * (1 - rest / left), behavior: 'instant' });
    stood = scrollY; left = rest; frame = rest ? requestAnimationFrame(run) : 0;
  };
  frame = requestAnimationFrame(run);
}
// What the reader has under their hand stays where it is on the screen while the page changes, also when the words above it
// grow, shrink or move away.
function hold(el, change) {
  halt();
  const from = el && topOf(el);
  change();
  if (el) scrollBy({ top: topOf(el) - from, behavior: 'instant' });
}
// For a step of the story: once the bar is at the top of the window, the first doorway in sight under it, or the scene's words.
function inSight() {
  const { top, bottom } = bar.getBoundingClientRect();
  return top < 1 ? [...document.querySelectorAll('.door,.told')].find((el) => el.getBoundingClientRect().bottom > Math.max(0, bottom)) : null;
}
// How far the page has to move until everything from the top of one thing to the end of another is in sight, and no further. If the
// window is too low for both, the end of the second counts.
const kept = () => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop), endOf = (el) => el.getBoundingClientRect().bottom;
const away = (from, until) => Math.max(Math.min(topOf(from) - kept(), 0), endOf(until) + 12 - innerHeight);
// The words of the chosen doorway stand under the storey of that doorway: in the wall after the next bay with room for them
// (--words in the styles), or below it, beside or above the words of the scene. They are moved and not only painted there, so
// that a keyboard and a screen reader meet them in the order of the eye.
const bays = [...document.querySelectorAll('.bay')], told = document.querySelector('.told');
const rooms = () => bays.filter((b) => getComputedStyle(b).getPropertyValue('--words'));
function placeWords() {
  const pick = $('pick'), own = bays.indexOf($('d-' + selected).closest('.bay')), room = rooms().find((b) => bays.indexOf(b) >= own);
  const [by, side] = room ? [room, 'after'] : [told, getComputedStyle(told.parentElement).getPropertyValue('--words') ? 'before' : 'after'];
  if ((side === 'after' ? by.nextElementSibling : by.previousElementSibling) === pick) return;
  const held = pick.contains(document.activeElement) && document.activeElement;
  by[side](pick);
  if (held) held.focus({ preventScroll: true });
}
// After an act from the words of a doorway: el, or the doorway if there is nothing left to press, has the focus and is in sight.
// Where the words went along with the story to another storey, so are the doorway they belong to now and their first line.
function follow(el) {
  glide(() => {
    const door = $('d-' + selected), near = rooms().length > 0;
    return away(near || !el ? door : el, el === $('do') ? el : el || near ? $('pick-is') : door);
  });
}

// ---------------------------------------------------------------- a step of the story, by the main button or Back
// How much of something is in sight under the bar, from 0 to 1.
const seen = (el) => { const { top, bottom, height } = el.getBoundingClientRect(); return Math.max(0, Math.min(bottom, innerHeight) - Math.max(top, endOf(bar), 0)) / height; };
// How far it is to the doorway where the story is now, with the whole explanation if the window has room for it, or else with the
// first line of its words. The bar comes to the top of the window with it. In a window so low that the bar does not stay there, the
// page does not move.
function toDoorway() {
  if (getComputedStyle(bar).position !== 'sticky') return 0;
  const door = $('d-' + selected), why = $('pick-why'), by = away(door, endOf(why) - topOf(door) <= innerHeight - 12 - kept() ? why : $('pick-is'));
  return topOf(bar) > 0 ? Math.max(by, topOf(bar)) : by;
}
// The first doorway in sight keeps its place. If less than half of the opening where the story goes on is in sight then, the page
// goes there, except for a reader who is at the scene's words.
function step(e, change) {
  const first = inSight(), reads = !frame && first === told && seen(told) >= 0.5;
  hold(first, change);
  if (!reads && seen($('d-' + selected).querySelector('.way')) < 0.5) glide(toDoorway);
  standFor(e);
}
// A button can move away from under the finger as the story goes on: to the top of the window, because its label gets shorter, or
// with the words it stands in. For a moment a press at that spot, no wider than a fingertip, still means the same button, so that
// the second press of a quick pair hits nothing else. A press anywhere else, a key or the wheel ends that at once. The button of an
// act (act: what it said) is meant only while it offers the same act. Another act that has come there cannot be used at that spot
// before the page has been at rest for a moment, whatever brought it to rest: nobody has read it yet. Everything else goes on
// meanwhile. There is nothing here for a keyboard or a screen reader.
const standIn = h('i', { class: 'stand-in', 'aria-hidden': 'true' });
let meant = null, until = 0, watch = 0; // meant: the button a press there still means, if any; until: for how long
function keep(ms) { until = ms && performance.now() + ms; }
function standFor({ currentTarget: button, clientX: x, clientY: y, detail }, act = '') {
  const { left, right, top, bottom } = button.getBoundingClientRect(), goes = frame && (act || topOf(bar) > 0);
  const same = () => !act || (!button.hidden && button.textContent === act), rests = act ? settled(REST) : () => true;
  if (!detail || (!goes && same() && x >= left && x <= right && y >= top && y <= bottom)) return;
  meant = () => same() && button; standIn.style.left = x + 'px'; standIn.style.top = y + 'px';
  document.body.append(standIn); keep(AGAIN); cancelAnimationFrame(watch);
  const look = () => {
    const now = performance.now(), rest = rests(now, [scrollX, scrollY, innerWidth, innerHeight].join());
    if (rest && !(now < until && meant())) standIn.remove(); else watch = requestAnimationFrame(look);
  };
  watch = requestAnimationFrame(look);
}
standIn.addEventListener('mousedown', (e) => e.preventDefault()); // the focus stays where it is
standIn.addEventListener('click', () => { const button = meant(); if (button) { button.click(); keep(AGAIN); } });
// Whatever the reader does ends the glide, but for a press on the two buttons themselves: that is the next step, with its own.
// The stand-in goes right after the event and not during it, or Firefox drops the turn of the wheel that came to it.
for (const type of ['pointerdown', 'pointercancel', 'wheel', 'keydown']) addEventListener(type, (e) => {
  const spot = e.target === standIn, press = type === 'pointerdown' || e.key === 'Enter' || e.key === ' ';
  if (!spot || !press) keep(0); else if (meant()) keep(AGAIN);
  if (!press || !(spot || e.target.closest('#back,#next'))) halt();
}, { capture: true, passive: true });

// ---------------------------------------------------------------- the wall
const wall = mountWall({
  root: $('wall'), data,
  on: {
    // The first press on a doorway chooses it; a press on the chosen one goes through, if it is open.
    door(act) { hold($('d-' + act), () => { if (act === selected && canDo(act)) go(act); else { selected = act; render(''); announce(doorway()); } }); },
    verifier(v) {
      const n = v === state.verifier ? null : setVerifier(data, state, v);
      if (n) hold($('ver-t'), () => move(n, '', v === 'silent' ? 'Verifier ' + state.verifierNo + ' stopped answering.' : 'Verifier ' + state.verifierNo + ' answers again.'));
    },
    time(since, dragging) {
      const n = elapse(state, since), before = [$('answer').textContent, doorway()];
      if (!n) return;
      state = n;
      if (arrive(movedTo(data, state, dragging))) selected = beats[at].focus;
      hold($('rail'), () => render('', dragging));
      // The hidden line holds one of the two. Whichever is new is told, so nothing stays there that was true of another second.
      const news = [$('answer').textContent, doorway()].find((t, i) => t !== before[i]);
      if (news) announce(news);
    }
  }
});
const now = () => (state.request ? state.request.since : '');
const measured = () => doorsOf(data, state).some((d) => d.calls.length);
const canDo = (act) => doorOf(data, state, act).status === 'open' && !(state.lost && acts[act].party === 'holder');

// If the reader's own steps lead to a state the story knows, the page picks the story up there. Dragging a request to the
// end of its wait arrives at "The wait is over".
function arrive(text, act = '') {
  const i = arrival(beats, at, state, act);
  if (i >= 0) { at = i; off = ''; } else off = text;
  return i >= 0;
}
function move(n, cause, text) {
  state = n;
  if (arrive(text, cause)) selected = beats[at].focus;
  tell(cause);
}
function go(act) {
  const n = apply(data, state, act);
  if (!n) return;
  const k = 'key ' + state.holder, next = state.holder + 1, limit = Number(data.vaults[state.vault].limit);
  move(n, act, {
    spend: 'Key ' + state.holder + ' spent ' + data.figures.unit.display + ' units.',
    cancelRecovery: 'The holder cancelled the request with ' + k + '. ' + (n.used >= limit ? 'That was the last cancellation until the next takeover.' : 'Cancellations are counted, and one is left until the next takeover.'),
    cancelRecoveryByQuorum: 'Two guardians withdrew the request. That does not use up one of the holder\'s cancellations.',
    initiateRecovery: 'Two guardians named key ' + next + '. The wait begins, and ' + k + ' still holds the vault.',
    initiateVerifierRecovery: 'Two guardians named key ' + next + ' and verifier ' + (state.verifierNo + 1) + '. The wait begins, and nothing is replaced yet.',
    executeRecovery: 'Key ' + next + ' took over, and holds the vault now.'
  }[act]);
}
function to(i, cause = '') {
  at = (i + beats.length) % beats.length;
  state = beats[at].state; selected = beats[at].focus; off = '';
  tell(cause);
}

// ---------------------------------------------------------------- the words around the wall
const DO = {
  spend: () => 'Spend ' + data.figures.unit.display + ' units', cancelRecovery: () => 'Cancel the request', cancelRecoveryByQuorum: () => 'Withdraw the request',
  initiateRecovery: () => 'Name key ' + (state.holder + 1), initiateVerifierRecovery: () => 'Name key ' + (state.holder + 1) + ' and verifier ' + (state.verifierNo + 1), executeRecovery: () => 'Take over with key ' + (state.holder + 1)
};
const IS = { open: 'Open.', refused: 'Shut.', unmeasured: 'Not measured.' };
// When the calls behind a doorway were made, to end "The lab saw this accepted".
const withCount = (act) => (act === 'cancelRecovery' ? ', with ' + COUNT[state.used] + ' used.' : '.');
function seenAt(d) {
  if (!state.request) return ' in this situation' + withCount(d.act);
  if (now() > 0) return ' at this very second' + withCount(d.act);
  const at = [...new Set(d.calls.map((id) => Number(data.vaults[state.vault].calls[id].since)))].sort((a, b) => a - b).map(grouped), last = at.pop();
  return ' ' + (at.length ? at.join(', ') + ' and ' : '') + last + (last === '1' ? ' second' : ' seconds') + ' after the request' + withCount(d.act);
}
// What the documents say of a dashed doorway. Where a later study called another vault, the rule stands beside what it saw.
function ruleSaid(d) {
  const says = d.rule && (d.rule.says === 'allowed' ? 'allow' : 'refuse');
  if (d.later.length) return says ? ' By the documents, the vault\'s rules ' + says + ' it too.' : '';
  return says ? ' The vault\'s rules ' + says + ' it. That is what the documents say, not something the lab saw.' : ' This page does not guess.';
}
function render(cause, dragging = false) {
  const b = beats[at], d = doorOf(data, state, selected).status === 'absent' ? doorOf(data, state, (selected = 'initiateRecovery')) : doorOf(data, state, selected), a = acts[selected];
  placeWords();
  put($('answer'), off ? answerFor(data, state) : b.answer);
  put($('left-n'), allowanceOf(data, state));
  put($('told'), off || b.say);
  $('told-k').replaceChildren(...[measured() ? kind('measured') : '', state.lost ? kind('conditional') : '', !off && b.derived ? kind('derived') : ''].filter(Boolean));
  put($('back'), off ? 'Put it back' : 'Back');
  $('back').setAttribute('aria-disabled', String(!off && at === 0)); // it rests at the first scene, and the focus stays on it
  // The main button names an act, and pressing it shows what that act left behind. It rests where the wall does not allow it.
  put($('next'), beats[(at + 1) % beats.length].cta);
  $('next').disabled = !follows(data, state, beats[(at + 1) % beats.length]);
  for (const s of document.querySelectorAll('[data-moment]')) { if (s.dataset.moment === b.moment.id) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current'); }
  put($('moment-n'), b.moment.name);
  placeMarker();

  put($('pick-h'), a.name);
  put($('pick-is'), d.later.length ? 'Not measured here.' : IS[d.status]);
  const nobody = (what) => (nobodyFor(data, state, d) ? ' Here nobody holds key ' + state.holder + ', so nobody can ' + what + '.' : '');
  put($('pick-why'), d.status === 'open' ? 'The lab saw this accepted' + seenAt(d) + widthOf(data.vaults[state.vault], d) + nobody('use the doorway')
    : d.status === 'refused' ? data.reasons[d.outcome].long + ' The lab saw this refused' + seenAt(d)
    : blankOf(data, state, d) + ruleSaid(d) + nobody('make the call'));
  put($('pick-left'), allowanceNote(data, state, selected));
  $('pick-left').hidden = !$('pick-left').textContent;
  put($('pick-needs'), 'It needs: ' + a.needs.charAt(0).toLowerCase() + a.needs.slice(1) + ' ' + a.checks);
  $('do').hidden = !canDo(selected);
  put($('do'), DO[selected]());
  room();
  // The wall comes last. Where it has storeys the words stand in it, and what travels there starts from where things are now.
  wall.show(state, { selected, cause, dragging });
}

// One brick marks the moment; it rides along the rules to the next. It belongs to the row of its moment, so at rest the layout
// alone says where it stands. Kept in place by numbers from another width, it once made the page too wide for a phone that was
// turned, and the phone zoomed out.
const marker = h('span', { class: 'track-b', 'aria-hidden': 'true' });
function placeMarker() {
  const li = document.querySelector('[data-moment][aria-current]').parentElement;
  if (marker.parentElement === li) return;
  const from = marker.getBoundingClientRect(), box = li.getBoundingClientRect();
  if (marker.parentElement) marker.style.transform = 'translate(' + (from.left - box.left) + 'px,' + (from.top - box.top - marker.offsetTop) + 'px)';
  li.append(marker);
  marker.getBoundingClientRect(); // laid out in its new row, still at the old place: from there it rides home
  marker.style.transform = '';
}

$('next').addEventListener('click', (e) => { const by = beats[(at + 1) % beats.length].by; step(e, () => to(at + 1, off || by.length > 1 ? '' : by[0])); });
$('back').addEventListener('click', (e) => { if (off || at) step(e, () => to(off ? at : at - 1)); });
$('do').addEventListener('click', (e) => { const act = $('do').textContent; hold($('d-' + selected), () => go(selected)); if ($('do').hidden) wall.focus(selected); follow($('do').hidden ? null : $('do')); standFor(e, act); });
for (const s of document.querySelectorAll('[data-moment]')) s.addEventListener('click', () => hold(inSight(), () => to(beats.findIndex((b) => b.moment.id === s.dataset.moment))));
addEventListener('resize', () => { keep(0); placeWords(); wall.resize(); stood = scrollY; });

// ---------------------------------------------------------------- the evidence
const dialog = $('ev');
function open(title, lead, body) {
  $('ev-h').textContent = title;
  $('ev-b').replaceChildren(...(lead ? [h('p', { class: 'ev-lead' }, lead)] : []), ...body.filter(Boolean));
  dialog.showModal();
  dialog.scrollTop = 0;
  $('ev-h').focus();
}
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
const verdict = (outcome) => (outcome === 'ACCEPT' ? [h('span', { class: 'ev-r' }, 'Accepted')] : [h('span', { class: 'ev-r' }, 'Refused'), ' as ', h('code', null, outcome)]);
const when = (vault, since) => { const t = secondOf(vault, since); return since === '' ? '' : ' Made ' + (t.startsWith('Day') ? 'on ' : t.startsWith('The') ? 'in ' : '') + lower(t) + '.'; };
const before = (used) => (used === '' ? '' : ' ' + upper(COUNT[used]) + ' had been used by then.');
const copy = (trial) => (trial ? ' Tried on a copy of the vault that was then thrown away.' : '');
const repeated = (id) => (id ? [' It is call ', h('code', null, id), ', sent again unchanged.'] : ['']);
const named = (file) => ' in ' + file.slice(file.lastIndexOf('/') + 1) + '.';
const pointers = (plan, world) => h('p', { class: 'ev-m' }, 'Script: ', h('a', { class: 'cite', href: blob(plan.file) }, plan.at), named(plan.file) + ' Record: ', h('a', { class: 'cite', href: blob(world.file) }, world.at), named(world.file));
// One call: the lab's words for it, what came of it, in which vault and at which second it was made, and where that is written.
// clock: the vault whose wait and window give the second its words. files: the study's script and record. shown: the number
// of cancellations used that stands on the wall, for a call behind a doorway or a scene there.
const item = (id, c, where, clock, files, shown, extra = null) => h('li', null, h('p', { class: 'ev-w' }, h('q', null, c.what)),
  h('p', { class: 'ev-m' }, verdict(c.outcome), '. Call ', h('code', null, id), ', ' + where + '.', repeated(c.again), when(clock, c.since) + before(countOf(c, shown)) + copy(c.trial)),
  pointers({ file: files.plan, at: c.plan }, { file: files.world, at: c.world }), extra);
function callItem(vault, id, shown, extra) { const v = data.vaults[vault], c = v.calls[id]; return item(id, c, v.order.toLowerCase(), v, v, shown, extra ? extra(c) : null); }
// The same for a call that a later study made to a vault of its own.
function laterItem(ref, shown) { const c = data.later.calls[ref]; return item(ref.slice(ref.indexOf(':') + 1), c, sourceOf(data, ref), data.vaults[c.of], data.later.vaults[c.vault], shown); }
const laterList = (refs) => list(refs.map((r) => laterItem(r, state.used)));
const list = (items) => h('ul', { class: 'ev-l' }, items);
const quoteList = (ids) => (ids.length ? h('div', { class: 'ev-q' }, ids.map((id) => h('p', null, h('q', null, md(data.quotes[id].quote)), ' ', cite(data.quotes[id])))) : null);
const vaultAndCall = (ref) => [ref.slice(0, ref.indexOf(':')), ref.slice(ref.indexOf(':') + 1)];
const PLAIN = 'The words in quotation marks are the lab\'s own. ';

// A moment the lab tried, on the wall. While the reader's own request stands in that situation, only the request is moved,
// and everything else stays as the reader left it; otherwise the wall is set to that moment.
const stop = (since) => (since === '' ? '' : Number(since) <= FIRST ? 0 : Number(since));
const reach = (key, used) => Boolean(state.request) && key === doorOf(data, state, selected).key && (used === '' || Number(used) === state.used);
function goTo(vault, key, since, act, used) {
  const here = vault === state.vault && reach(key, used);
  dialog.close();
  if (!here) return fromMoment(vault, key, stop(since), act, used);
  const n = elapse(state, stop(since));
  move(n, '', movedTo(data, n));
  follow($('pick-ev'));
}
// The calls behind one doorway at one moment. live: asked for from the wall, where the other calls of the same stage are
// listed too. A cell of the tables holds every call of its moment, and the wall also tells cancellations apart by count.
function doorEvidence(vault, key, since, act, live) {
  const v = data.vaults[vault], a = acts[act], { outcome, calls: stage } = v.cells[key][act], here = callsAt(v, key, since, act);
  const calls = live ? doorOf(data, state, act).calls : here, others = live ? stage.filter((id) => !calls.includes(id)) : [], counts = [...new Set(calls.map((id) => countOf(v.calls[id])))].sort();
  const shown = live ? state.used : undefined, where = [others.some((id) => !here.includes(id)) && 'at other moments of this stage', others.some((id) => countOf(v.calls[id]) !== counts[0]) && 'with another number of cancellations used'].filter(Boolean);
  const again = live ? null : h('p', { class: 'ev-go' }, h('button', { type: 'button', class: 'btn', on: () => { dialog.close(); fromMoment(vault, key, since, act, counts[0]); } }, 'Show this moment on the wall'));
  open(a.name + (outcome === 'ACCEPT' ? ': accepted' : ': refused'), v.order + '. ' + words(vault, key, since, counts.length === 1 ? counts[0] : ''),
    [h('p', { class: 'ev-lead note' }, PLAIN + (since === '' ? 'Every properly made call of this act in this situation had the same outcome.' : 'The doorway stands for these calls, and for no other moment.') + (counts.length > 1 ? ' The wall also tells them apart by how many cancellations were used.' : '')), again, list(calls.map((id) => callItem(vault, id, shown))),
      others.length ? h('p', { class: 'ev-lead' }, upper(where.join(', or ')) + (where.length > 1 ? ',' : '') + ' the lab tried the same act, with the same outcome:') : null,
      others.length ? list(others.map((id) => callItem(vault, id, shown, (c) => h('p', null, h('button', { type: 'button', class: 'lk', on: () => goTo(vault, key, c.since, act, countOf(c)) }, reach(key, countOf(c)) ? 'Move the request there' : 'Show this moment on the wall'))))) : null, quoteList(a.quotes[vault])]);
}
// A doorway with no properly made call on record: say so, give the documents' rule as a rule, then list the moments at
// which the same act was tried in this vault. One gap is finer than the situations listed, because it depends on how the
// last request ended, so that is said too. If a later study made the call to another vault, that comes first, with its vault. If
// it tried a gap that the review names at other moments only, those calls come first. Where the words of the doorway say whether a
// cancellation is left, so does each moment.
function blankEvidence(act) {
  const v = data.vaults[state.vault], a = acts[act], d = doorOf(data, state, act), since = sinceThen(data, state, d), told = act !== 'cancelRecovery' && countAt(data, state, act);
  const rows = triedAt(v, act).map((m) => h('li', null, h('p', null, words(state.vault, m.key, m.since, m.used || (told && m.key.endsWith('.left') ? 'left' : '')) + ' ', verdict(m.outcome), '.'),
    h('p', null, h('button', { type: 'button', class: 'lk', on: () => goTo(state.vault, m.key, m.since, act, m.used) }, 'Show this moment on the wall'))));
  open(a.name + ': not measured' + (d.later.length ? ' here' : ''), words(state.vault, d.key, now(), countNow(act)) + (d.gap && state.ended === 'cancelled' ? ' The holder cancelled the last request.' : '') + ' ' + blankOf(data, state, d),
    [h('p', { class: 'ev-lead' }, kind('unresolved'), d.later.length ? ' question in this vault. No result is claimed for this doorway.' : ' question. No result is claimed for it.'),
      d.later.length ? h('p', { class: 'ev-lead' }, kind('measured'), ' in another vault, in a run of its own. It does not fill this doorway:') : null, d.later.length ? laterList(d.later) : null,
      since.length ? h('p', { class: 'ev-lead' }, kind('measured'), ' in other vaults, ' + otherMoments(data, state, act) + '. These calls do not fill this doorway:') : null, since.length ? laterList(since) : null, d.gap ? quoteList([d.gap]) : null,
      d.rule ? h('p', { class: 'ev-lead' }, 'The documents say that a properly made call is ' + d.rule.says + ' here. That is a rule, not a result:') : null, d.rule ? quoteList(d.rule.quotes) : null,
      h('p', { class: 'ev-lead' }, 'In this vault the lab tried it at these moments:'), list(rows)]);
}
function toldEvidence() {
  const b = beats[at], own = !off, doors = doorsOf(data, state), later = own ? [] : doors.flatMap((d) => d.later);
  const calls = own ? b.basis.map(vaultAndCall) : doors.flatMap((d) => d.calls.map((id) => [state.vault, id]));
  const rules = own ? [] : [...new Set(doors.flatMap((d) => (d.status === 'unmeasured' && d.rule ? d.rule.quotes : [])))];
  open('What this rests on', calls.length ? PLAIN + (own ? 'These are the calls behind this scene.' : 'These calls decide the doorways now on the wall.') : noneOf(data, state),
    [state.lost ? h('p', { class: 'ev-lead' }, kind('conditional'), ' That key ' + state.holder + ' is lost is this page\'s premise. The studies script who signs, not why.') : null,
      own && b.derived ? h('p', { class: 'ev-lead' }, kind('derived'), ' The lab recorded the balances. Comparing them is this page\'s arithmetic.') : null,
      calls.length ? list(calls.map(([v, id]) => callItem(v, id, state.used))) : null,
      later.length ? h('p', { class: 'ev-lead' }, kind('measured'), ' in other vaults, by a later study. These calls fill no doorway here:') : null, later.length ? laterList(later) : null,
      rules.length ? h('p', { class: 'ev-lead' }, 'The rules for the dashed doorways are these sentences:') : null, quoteList(own ? b.quotes : rules)]);
}
// One call of the later study, from its list. It has no doorway of its own to show, so the panel says so before it leads to
// the wall, where the doorway of that moment is dashed.
function laterEvidence(ref) {
  const c = data.later.calls[ref], { name, at: second, situation } = laterWords(data, ref);
  open(name + (c.outcome === 'ACCEPT' ? ': accepted' : ': refused') + ' in another vault', sourceOf(data, ref) + '. ' + situation + ' ' + (c.since === '' ? 'There is no request.' : second + '.'),
    [h('p', { class: 'ev-lead note' }, PLAIN + 'This vault has the contract and the settings of the ' + lower(data.vaults[c.of].order) + '\'s. It is a run of its own, so the call fills no doorway and belongs to no scene of this page.'),
      h('p', { class: 'ev-go' }, h('button', { type: 'button', class: 'btn', on: () => { dialog.close(); toWall(wallAt(data, c.of, c), c.act, 'the list of a later study\'s calls', countOf(c)); } }, 'Show this moment on the wall')), list([laterItem(ref)])]);
}
const fromMoment = (vault, key, since, act, used = '') => toWall(momentAt(data, vault, key, since, act, used), act, 'the tables', used);
// The wall at a moment that no scene led to. from: the part of the page that named it. used: a count to name, or ''.
function toWall(s, act, from, used) {
  state = s; selected = act;
  const scene = beats.findIndex((b) => same(b.state, state));
  at = scene < 0 ? beats.findIndex((b) => b.state.vault === s.vault) : scene;
  off = scene < 0 ? 'This moment comes from ' + from + ' further down. ' + words(s.vault, doorOf(data, s, act).key, now(), used) : '';
  tell('');
  // At once, not in a glide: the reader comes from the tables, far below.
  // Where the wall has storeys the window starts at the doorway, with its words under it; else it shows all it can of the wall.
  const door = $('d-' + selected);
  if (rooms().length) door.scrollIntoView({ block: 'start', behavior: 'instant' });
  else { $('wall').scrollIntoView({ block: 'center', behavior: 'instant' }); scrollBy({ top: away(door, door), behavior: 'instant' }); }
  wall.focus(selected);
}
$('told-ev').addEventListener('click', toldEvidence);
$('pick-ev').addEventListener('click', () => { const d = doorOf(data, state, selected); if (d.status === 'unmeasured') blankEvidence(selected); else doorEvidence(state.vault, d.key, now(), selected, true); });
for (const b of document.querySelectorAll('.g-b')) b.addEventListener('click', () => doorEvidence(b.dataset.vault, b.dataset.key, b.dataset.since, b.dataset.act, false));
for (const b of document.querySelectorAll('[data-later]')) b.addEventListener('click', () => laterEvidence(b.dataset.later));
for (const b of document.querySelectorAll('[data-tried]')) b.addEventListener('click', () => {
  const a = acts[b.dataset.tried];
  open(a.name + ': what was refused', PLAIN + 'In each of these calls one thing the act needs was missing or wrong.', [list(a.tried.map(vaultAndCall).map(([v, id]) => callItem(v, id))), quoteList([...new Set(a.tried.map((ref) => vaultAndCall(ref)[0]))].flatMap((v) => a.quotes[v]))]);
});
for (const b of document.querySelectorAll('[data-case]')) b.addEventListener('click', () => {
  const c = data.cases.find((x) => x.id === b.dataset.case), at2 = (s) => ({ file: s.split(' ')[0], at: s.split(' ')[1] });
  open(c.title, PLAIN + 'These calls were made to other vaults of the second study, not to the two on the wall.',
    [list(c.calls.map((k) => h('li', null, h('p', { class: 'ev-w' }, h('q', null, k.what)), h('p', { class: 'ev-m' }, verdict(k.outcome), '. Call ', h('code', null, k.id), ', vault ', h('code', null, k.vault), '.' + copy(k.trial)), pointers(at2(k.plan), at2(k.world))))), quoteList(c.quotes)]);
});

// ---------------------------------------------------------------- the page's data against its embedded digest
$('hash').addEventListener('click', async () => {
  const record = $('digest-rec').textContent.trim();
  try {
    const got = [...new Uint8Array(await crypto.subtle.digest('SHA-512', new TextEncoder().encode(canonical)))].map((x) => x.toString(16).padStart(2, '0')).join('');
    const r = compareDigests(record, got);
    $('digest-now').replaceChildren(...r.bytes.map((x) => (x.equal ? x.computed : h('span', { class: 'no' }, x.computed))));
    $('verdict').textContent = r.agree ? VERDICT.agree : VERDICT.differ(r.equal);
  } catch (e) { $('digest-now').textContent = ''; $('verdict').textContent = VERDICT.unavailable; }
});

render('');
requestAnimationFrame(() => requestAnimationFrame(() => { $('wall').classList.remove('still'); $('moments').classList.remove('still'); }));
if (document.fonts) document.fonts.ready.then(() => wall.resize());
