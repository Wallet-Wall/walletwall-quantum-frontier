// The page: eight moments, one wall, and the evidence behind both. It reads the data bundle in this file and nothing else.
import { DAY, FIRST, ACTS, normalize, same, situationWords, callsAt, doorOf, doorsOf, widthOf, apply, setVerifier, elapse, follows, arrival, instant, stateAt, triedAt, nobodyFor, answerFor, movedTo } from './model.js';
import { compareDigests, VERDICT } from './integrity.js';
import { mountWall, grouped } from './wall.js';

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
const doorway = () => ['pick-h', 'pick-is', 'pick-why'].map((id) => $(id).textContent).join(' ');
const lower = (t) => t.charAt(0).toLowerCase() + t.slice(1);
// The holder's cancellations are counted, so for Cancel a moment includes how many are used.
const COUNT = ['no cancellation', 'one cancellation', 'both cancellations'], upper = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const countNow = (act) => (act === 'cancelRecovery' ? String(state.used) : '');
// One moment in words: the situation and, while a request is live, how long ago it was made. used: a count to name, or ''.
const words = (vault, key, since, used = '') => { const w = situationWords(key), n = used === '' && w.count !== 'left' ? data.vaults[vault].limit : used; return 'The verifier ' + (w.verifier === 'answers' ? 'answers' : 'is silent') + '. ' + (w.stage ? 'A request for a ' + w.request + ' is at ' + lower(instant(data.vaults[vault], Number(since))) + '. ' + { waiting: 'It is still waiting.', 'wait over': 'Its wait is over.', 'run out': 'It has run out.' }[w.stage] : 'There is no request.') + (n === '' ? '' : ' ' + upper(COUNT[n]) + (n === '2' ? ' are used.' : ' is used.')); };

// ---------------------------------------------------------------- the wall
const wall = mountWall({
  root: $('wall'), data,
  on: {
    // The first press on a doorway chooses it; a press on the chosen one goes through, if it is open.
    door(act) { if (act === selected && canDo(act)) go(act); else { selected = act; render(''); announce(doorway()); } },
    verifier(v) {
      const n = v === state.verifier ? null : setVerifier(data, state, v);
      if (n) move(n, '', v === 'silent' ? 'Verifier ' + state.verifierNo + ' stopped answering.' : 'Verifier ' + state.verifierNo + ' answers again.');
    },
    time(since, dragging) {
      const n = elapse(state, since), before = [$('answer').textContent, doorway()];
      if (!n) return;
      state = n;
      if (arrive(movedTo(data, state, dragging))) selected = beats[at].focus;
      render('', dragging);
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
  render(cause);
  announce($('answer').textContent);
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
  render(cause);
  announce($('answer').textContent);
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
function render(cause, dragging = false) {
  const b = beats[at], d = doorOf(data, state, selected).status === 'absent' ? doorOf(data, state, (selected = 'initiateRecovery')) : doorOf(data, state, selected), a = acts[selected];
  wall.show(state, { selected, cause, dragging });
  put($('answer'), off ? answerFor(data, state) : b.answer);
  put($('told'), off || b.say);
  $('told-k').replaceChildren(...[measured() ? kind('measured') : '', state.lost ? kind('conditional') : '', !off && b.derived ? kind('derived') : ''].filter(Boolean));
  put($('back'), off ? 'Put it back' : 'Back');
  $('back').disabled = !off && at === 0;
  // The main button names an act, and pressing it shows what that act left behind. It rests where the wall does not allow it.
  put($('next'), beats[(at + 1) % beats.length].cta);
  $('next').disabled = !follows(data, state, beats[(at + 1) % beats.length]);
  for (const s of document.querySelectorAll('[data-moment]')) { if (s.dataset.moment === b.moment.id) s.setAttribute('aria-current', 'step'); else s.removeAttribute('aria-current'); }
  put($('moment-n'), b.moment.name);
  placeMarker();

  put($('pick-h'), a.name);
  put($('pick-is'), IS[d.status]);
  const nobody = (what) => (nobodyFor(data, state, d) ? ' Here nobody holds key ' + state.holder + ', so nobody can ' + what + '.' : '');
  put($('pick-why'), d.status === 'open' ? 'The lab saw this accepted' + seenAt(d) + widthOf(data.vaults[state.vault], d) + nobody('use the doorway')
    : d.status === 'refused' ? data.reasons[d.outcome].long + ' The lab saw this refused' + seenAt(d)
    : (d.gap ? 'The lab\'s own review lists this situation as not on record.' : 'No properly made call of this act is on record ' + (state.request ? 'at this moment' : 'in this situation') + withCount(selected))
      + (d.rule ? ' The vault\'s rules ' + (d.rule.says === 'allowed' ? 'allow' : 'refuse') + ' it. That is what the documents say, not something the lab saw.' + nobody('make the call') : ' This page does not guess.'));
  put($('pick-needs'), 'It needs: ' + a.needs.charAt(0).toLowerCase() + a.needs.slice(1) + ' ' + a.checks);
  $('do').hidden = !canDo(selected);
  put($('do'), DO[selected]());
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

$('next').addEventListener('click', () => { const by = beats[(at + 1) % beats.length].by; to(at + 1, off || by.length > 1 ? '' : by[0]); });
$('back').addEventListener('click', () => to(off ? at : at - 1));
$('do').addEventListener('click', () => { go(selected); if ($('do').hidden) wall.focus(selected); });
for (const s of document.querySelectorAll('[data-moment]')) s.addEventListener('click', () => to(beats.findIndex((b) => b.moment.id === s.dataset.moment)));
addEventListener('resize', () => wall.resize());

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
const when = (vault, since) => {
  const n = Number(since), t = instant(data.vaults[vault], n);
  if (since === '') return '';
  if (n < DAY) return ' Made ' + (n === 1 ? 'one second' : grouped(n) + ' seconds') + ' after the request.';
  return ' Made ' + (t.startsWith('Day') ? 'on ' : '') + lower(t) + '.';
};
const before = (used) => (used === '' ? '' : ' ' + upper(COUNT[used]) + ' had been used by then.');
const copy = (trial) => (trial ? ' Tried on a copy of the vault that was then thrown away.' : '');
const pointers = (plan, world) => h('p', { class: 'ev-m' }, 'Script: ', h('a', { class: 'cite', href: blob(plan.file) }, plan.at), ' in plan.json. Record: ', h('a', { class: 'cite', href: blob(world.file) }, world.at), ' in world.json.');
function callItem(vault, id, extra) {
  const v = data.vaults[vault], c = v.calls[id];
  return h('li', null, h('p', { class: 'ev-w' }, h('q', null, c.what)),
    h('p', { class: 'ev-m' }, verdict(c.outcome), '. Call ', h('code', null, id), ', ' + v.order.toLowerCase() + '.' + when(vault, c.since) + before(c.used) + copy(c.trial)),
    pointers({ file: v.plan, at: c.plan }, { file: v.world, at: c.world }), extra ? extra(c) : null);
}
const list = (items) => h('ul', { class: 'ev-l' }, items);
const quoteList = (ids) => (ids.length ? h('div', { class: 'ev-q' }, ids.map((id) => h('p', null, h('q', null, md(data.quotes[id].quote)), ' ', cite(data.quotes[id])))) : null);
const ref = (r) => [r.slice(0, r.indexOf(':')), r.slice(r.indexOf(':') + 1)];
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
}
// The calls behind one doorway at one moment. live: asked for from the wall, where the other calls of the same stage are
// listed too. A cell of the tables holds every call of its moment, and the wall also tells cancellations apart by count.
function doorEvidence(vault, key, since, act, live) {
  const v = data.vaults[vault], a = acts[act], { outcome, calls: stage } = v.cells[key][act], here = callsAt(v, key, since, act);
  const calls = live ? doorOf(data, state, act).calls : here, others = live ? stage.filter((id) => !calls.includes(id)) : [], counts = [...new Set(calls.map((id) => v.calls[id].used))].sort();
  const where = [others.some((id) => !here.includes(id)) && 'at other moments of this stage', others.some((id) => v.calls[id].used !== counts[0]) && 'with another number of cancellations used'].filter(Boolean);
  const again = live ? null : h('p', { class: 'ev-go' }, h('button', { type: 'button', class: 'btn', on: () => { dialog.close(); fromMoment(vault, key, since, act, counts[0]); } }, 'Show this moment on the wall'));
  open(a.name + (outcome === 'ACCEPT' ? ': accepted' : ': refused'), v.order + '. ' + words(vault, key, since, counts.length === 1 ? counts[0] : ''),
    [h('p', { class: 'ev-lead note' }, PLAIN + (since === '' ? 'Every properly made call of this act in this situation had the same outcome.' : 'The doorway stands for these calls, and for no other moment.') + (counts.length > 1 ? ' The wall also tells them apart by how many cancellations were used.' : '')), again, list(calls.map((id) => callItem(vault, id))),
      others.length ? h('p', { class: 'ev-lead' }, upper(where.join(', or ')) + (where.length > 1 ? ',' : '') + ' the lab tried the same act, with the same outcome:') : null,
      others.length ? list(others.map((id) => callItem(vault, id, (c) => h('p', null, h('button', { type: 'button', class: 'lk', on: () => goTo(vault, key, c.since, act, c.used) }, reach(key, c.used) ? 'Move the request there' : 'Show this moment on the wall'))))) : null, quoteList(a.quotes[vault])]);
}
// A doorway with no properly made call on record: say so, give the documents' rule as a rule, then list the moments at
// which the same act was tried in this vault. One gap is finer than the situations listed, because it depends on how the
// last request ended, so that is said too.
function blankEvidence(act) {
  const v = data.vaults[state.vault], a = acts[act], d = doorOf(data, state, act);
  const rows = triedAt(v, act).map((m) => h('li', null, h('p', null, words(state.vault, m.key, m.since, m.used) + ' ', verdict(m.outcome), '.'),
    h('p', null, h('button', { type: 'button', class: 'lk', on: () => goTo(state.vault, m.key, m.since, act, m.used) }, 'Show this moment on the wall'))));
  open(a.name + ': not measured', words(state.vault, d.key, now(), countNow(act)) + (d.gap && state.ended === 'cancelled' ? ' The holder cancelled the last request.' : '') + ' No properly made call of this act is on record ' + (state.request ? 'at this moment.' : 'here.'),
    [h('p', { class: 'ev-lead' }, kind('unresolved'), ' question. No result is claimed for it.'), d.gap ? quoteList([d.gap]) : null,
      d.rule ? h('p', { class: 'ev-lead' }, 'The documents say that a properly made call is ' + d.rule.says + ' here. That is a rule, not a result:') : null, d.rule ? quoteList(d.rule.quotes) : null,
      h('p', { class: 'ev-lead' }, 'In this vault the lab tried it at these moments:'), list(rows)]);
}
function toldEvidence() {
  const b = beats[at], own = !off, doors = doorsOf(data, state);
  const calls = own ? b.basis.map(ref) : doors.flatMap((d) => d.calls.map((id) => [state.vault, id]));
  const rules = own ? [] : [...new Set(doors.flatMap((d) => (d.status === 'unmeasured' && d.rule ? d.rule.quotes : [])))];
  open('What this rests on', calls.length ? PLAIN + (own ? 'These are the calls behind this scene.' : 'These calls decide the doorways now on the wall.') : 'No properly made call of any act is on record at this moment.',
    [state.lost ? h('p', { class: 'ev-lead' }, kind('conditional'), ' That key ' + state.holder + ' is lost is this page\'s premise. The studies script who signs, not why.') : null,
      own && b.derived ? h('p', { class: 'ev-lead' }, kind('derived'), ' The lab recorded the balances. Comparing them is this page\'s arithmetic.') : null,
      calls.length ? list(calls.map(([v, id]) => callItem(v, id))) : null,
      rules.length ? h('p', { class: 'ev-lead' }, 'The rules for the dashed doorways are these sentences:') : null, quoteList(own ? b.quotes : rules)]);
}
function fromMoment(vault, key, since, act, used = '') {
  state = stateAt(data, vault, key, since, used); selected = act;
  const scene = beats.findIndex((b) => same(b.state, state));
  at = scene < 0 ? beats.findIndex((b) => b.state.vault === vault) : scene;
  off = scene < 0 ? 'This moment comes from the tables further down. ' + words(vault, key, since, used) : '';
  render('');
  announce($('answer').textContent);
  $('wall').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  wall.focus(selected);
}
$('told-ev').addEventListener('click', toldEvidence);
$('pick-ev').addEventListener('click', () => { const d = doorOf(data, state, selected); if (d.status === 'unmeasured') blankEvidence(selected); else doorEvidence(state.vault, d.key, now(), selected, true); });
for (const b of document.querySelectorAll('.g-b')) b.addEventListener('click', () => doorEvidence(b.dataset.vault, b.dataset.key, b.dataset.since, b.dataset.act, false));
for (const b of document.querySelectorAll('[data-tried]')) b.addEventListener('click', () => {
  const a = acts[b.dataset.tried];
  open(a.name + ': what was refused', PLAIN + 'In each of these calls one thing the act needs was missing or wrong.', [list(a.tried.map(ref).map(([v, id]) => callItem(v, id))), quoteList([...new Set(a.tried.map((r) => ref(r)[0]))].flatMap((v) => a.quotes[v]))]);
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
