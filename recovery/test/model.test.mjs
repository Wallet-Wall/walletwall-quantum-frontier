// The wall's state machine (src/model.js), explored exhaustively over the page's own data: whatever a reader presses, drags
// or switches, each doorway shows what the lab recorded in that situation at that very second, or says it was not measured.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import * as M from '../src/model.js';

const EX = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(path.join(EX, 'dist', 'recovery-data.json'), 'utf8'));
const beats = data.moments.flatMap((m) => m.beats);
const { A, B } = data.vaults;
const OPENS = Number(B.delay), CLOSES = OPENS + Number(B.window);
const FIRST_MINUTES = 1000; // the last second the rail's first stop stands for, written here by hand
const INSTANTS = [0, 1, 10, FIRST_MINUTES + 1, M.DAY, OPENS - 2, OPENS - 1, OPENS, OPENS + 1, OPENS + 5, 10 * M.DAY, CLOSES - 2, CLOSES - 1, CLOSES, CLOSES + 1, M.LAST_DAY * M.DAY];

const freeze = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); } return x; };
const start = (vault, more = {}) => M.normalize({ vault, verifier: 'answers', request: null, used: 0, holder: 1, verifierNo: 1, spent: [], lost: false, ended: '', ...more });
const status = (s, act) => M.doorOf(data, s, act).status;
const open = (s) => M.doorsOf(data, s).filter((d) => d.status === 'open').map((d) => d.act);
const says = (s, act) => (M.ruleOf(data, s, act) || { says: '' }).says;
// Whether the verifier in place would have to check a signature of this act, worked out here from the registry's own words:
// every one marked "in place", and the new key's at a takeover that does not bring a verifier of its own.
const needsVerifier = (s, act) => data.acts.find((a) => a.id === act).signs.some((x) => x.checks === 'in place' || (x.checks === 'incoming' && act === 'executeRecovery' && s.request && s.request.kind === 'ordinary'));

// The calls that may decide one doorway, worked out from the sealed calls alone, so that a mistake in model.js cannot hide
// itself: properly made, in this situation, at this very second. The first stop of the rail stands for the first minutes.
function onRecord(s, act) {
  const phase = !s.request ? 'none' : s.request.since < OPENS ? 'waiting' : s.request.since < CLOSES ? 'open' : 'expired';
  const key = [s.verifier, phase, ...(s.request ? [s.request.kind] : []), s.used >= 2 ? 'spent' : 'left'].join('.');
  const then = (c) => !s.request || (s.request.since === 0 ? Number(c.since) <= FIRST_MINUTES : Number(c.since) === s.request.since);
  // The holder's cancellations are counted, so one of them speaks only for the number that had been used by then.
  const asMany = (c) => act !== 'cancelRecovery' || c.used === String(s.used);
  return Object.entries(data.vaults[s.vault].calls).filter(([, c]) => c.act === act && c.proper && c.key === key && then(c) && asMany(c)).map(([id]) => id);
}
// The same for the calls a later study made to other vaults, which decide no doorway. The review counts "after the credential's
// cancellation" as a situation of its own, so there only a call made after a cancellation speaks.
function elsewhere(s, act) {
  const phase = !s.request ? 'none' : s.request.since < OPENS ? 'waiting' : s.request.since < CLOSES ? 'open' : 'expired';
  const key = [s.verifier, phase, ...(s.request ? [s.request.kind] : []), s.used >= 2 ? 'spent' : 'left'].join('.');
  const then = (c) => !s.request || (s.request.since === 0 ? Number(c.since) <= FIRST_MINUTES : Number(c.since) === s.request.since);
  const apart = s.vault === 'B' && act === 'initiateVerifierRecovery' && s.verifier === 'answers' && !s.request && s.ended === 'cancelled';
  return Object.entries(data.later.calls).filter(([, c]) => c.of === s.vault && c.act === act && c.key === key && then(c) && (act !== 'cancelRecovery' || c.used === String(s.used)) && (!apart || c.ended === 'cancelled')).map(([ref]) => ref);
}
// Every call of one act at this very moment, whatever number of cancellations had been used by then. The wall shows one number, and
// a call that met another is not behind its doorway. Then the words may not say that there is none at this moment: they have to
// name what separates the two. For Cancel that is the number, and for every other act whether a cancellation is left.
const USED = ['no cancellation', 'one cancellation', 'both cancellations'], spentBy = (c) => c.used === '2';
const own = (s) => Object.values(data.vaults[s.vault].calls).filter((c) => c.proper), others = (s) => Object.values(data.later.calls).filter((c) => c.of === s.vault);
const atThatMoment = (s, act, calls) => calls.filter((c) => { const p = c.key.split('.'); return c.act === act && p[0] === s.verifier && (s.request ? p[2] === s.request.kind && (s.request.since === 0 ? Number(c.since) <= FIRST_MINUTES : Number(c.since) === s.request.since) : p[1] === 'none'); });
function counted(s, act) {
  if (act === 'cancelRecovery') return `with ${USED[s.used]} used`;
  return atThatMoment(s, act, [...own(s), ...others(s)]).some((c) => spentBy(c) !== (s.used === 2)) ? (s.used === 2 ? 'with both cancellations used' : 'with a cancellation left') : '';
}
// The wall at the moment of a later call: at its own second, or on the first stop when it was made in the first minutes.
const momentOf = (c) => M.stateAt(data, c.of, c.key, c.since === '' ? '' : Number(c.since) <= FIRST_MINUTES ? 0 : Number(c.since), c.used, c.ended);
// Every properly made call to one of the six acts while a request was on record, with the state it was made in.
const timed = Object.entries(data.vaults).flatMap(([vault, v]) => Object.entries(v.calls)
  .filter(([, c]) => c.proper && c.since !== '' && M.ACTS.includes(c.act))
  .map(([id, c]) => { const [verifier, , kind, count] = c.key.split('.'); return { vault, id, c, at: (since) => start(vault, { verifier, used: c.act === 'cancelRecovery' ? Number(c.used) : count === 'spent' ? 2 : 0, request: { kind, since } }) }; }));

// Every state a reader can reach: from every scene, by every act, by the switch, and by dragging to the instants that
// matter. Key and verifier numbers only grow, and spends only pile up, so those are folded to keep the walk finite.
function explore() {
  const seen = new Map(), queue = [];
  const id = (s) => [s.vault, s.verifier, s.request ? `${s.request.kind}@${s.request.since}` : '-', s.used, s.verifierNo === 1, s.lost, s.ended].join('|');
  const add = (s, how) => { if (s && !seen.has(id(s))) { seen.set(id(s), { s: freeze(s), how }); queue.push(s); } };
  for (const b of beats) add(M.normalize(b.state), b.id);
  while (queue.length) {
    const s = queue.pop();
    for (const act of M.ACTS) add(M.apply(data, s, act), act);
    for (const v of ['answers', 'silent']) add(M.setVerifier(data, s, v), v);
    for (const t of INSTANTS) add(M.elapse(s, t), `t${t}`);
  }
  return [...seen.values()].map((x) => x.s);
}
const states = explore();
// The same, and every moment at which any vault was called, with none, with one and with both cancellations used.
const everywhere = [...states, ...[...timed.map(({ c, at }) => at(Number(c.since) <= FIRST_MINUTES ? 0 : Number(c.since))), ...Object.values(data.later.calls).map(momentOf)].flatMap((s) => [0, 1, 2].map((used) => ({ ...s, used })))];

test('positive control: the walk reaches both vaults, every phase, both kinds of request and a spent count', () => {
  assert.ok(states.length > 150, `${states.length} states`);
  const keys = new Set(states.map((s) => `${s.vault}:${M.keyOf(M.situationOf(data.vaults[s.vault], s))}`));
  for (const k of ['A:answers.none.left', 'A:answers.expired.ordinary.left', 'B:silent.none.left', 'B:answers.none.left', 'B:silent.waiting.replacing.spent', 'B:silent.open.replacing.left', 'B:answers.waiting.ordinary.left']) assert.ok(keys.has(k), k);
});

test('in every reachable state a doorway shows what the lab recorded at that second, or that it was not measured, and nothing else', () => {
  const met = { open: 0, refused: 0, unmeasured: 0 };
  for (const s of states) for (const act of M.ACTS) {
    const d = M.doorOf(data, s, act), where = `${act} in ${JSON.stringify(s)}`;
    if (act === 'initiateVerifierRecovery' && s.vault === 'A') { assert.equal(d.status, 'absent'); continue; }
    const calls = d.gap ? [] : onRecord(s, act), outcomes = [...new Set(calls.map((id) => data.vaults[s.vault].calls[id].outcome))];
    assert.ok(outcomes.length < 2, `${where}: the records disagree`);
    assert.deepEqual([...d.calls].sort(), calls.sort(), where);
    assert.deepEqual([d.status, d.outcome], calls.length ? [outcomes[0] === 'ACCEPT' ? 'open' : 'refused', outcomes[0]] : ['unmeasured', ''], where);
    met[d.status]++;
  }
  for (const [status, n] of Object.entries(met)) assert.ok(n > 50, `positive control: ${status} was met ${n} times`);
});

// ---------------------------------------------------------------- what a later study adds
test('a later study changes no doorway: its calls are named beside dashed ones only, and open, shut or undo nothing', () => {
  const alone = { ...data, later: { ...data.later, calls: {} } };
  let named = 0;
  for (const s of [...states, ...Object.values(data.later.calls).map(momentOf)]) for (const act of M.ACTS) {
    const d = M.doorOf(data, s, act), where = `${act} in ${JSON.stringify(s)}`;
    assert.deepEqual({ ...d, later: [] }, M.doorOf(alone, s, act), `${where}: the same doorway without the later study`);
    assert.deepEqual(M.apply(data, s, act), M.apply(alone, s, act), where);
    assert.deepEqual([...d.later].sort(), d.status === 'unmeasured' ? elsewhere(s, act).sort() : [], where);
    if (d.later.length) { named++; assert.equal(M.apply(data, s, act), null, `${where}: nothing there can be used`); }
  }
  assert.ok(named > 60, `positive control: ${named} doorways name a later call`);
});

test('a later call in words: the act, its own second, and the situation as far as the wall tells it apart', () => {
  const said = (ref) => Object.values(M.laterWords(data, ref)).join(' | ');
  assert.equal(said('vc:p2-spend-in-the-second-of-its-deadline'), 'Spend | 1,010 seconds after the request | The verifier answers. A request for a new key and verifier.');
  assert.equal(said('dc:k4'), 'Cancel | One second after the request | The verifier answers. A request for a new key. One cancellation used.');
  assert.equal(said('vc:p2-cancellation-at-the-expiry'), 'Cancel | The first second of day 21 | The verifier answers. A request for a new key and verifier. No cancellation used.');
  assert.equal(said('ve:e11-ordinary-initiation'), 'Name a new key | No request | The verifier answers. The holder had cancelled the last request. Both cancellations used.');
  assert.equal(said('ve:e17'), 'Name a new key | Day 21, 200 seconds in | The verifier answers. A request for a new key and verifier. Both cancellations used.');
  assert.equal(said('ve:e16-the-same-ordinary-initiation-sent-again'), 'Name a new key | Day 21, 103 seconds in | The verifier answers. A request for a new key and verifier. Both cancellations used.');
});

test('each call of the later study stands beside one doorway, at its own second, and never at a second beside it', () => {
  const calls = Object.entries(data.later.calls);
  assert.deepEqual([calls.filter(([, c]) => !c.again).length, calls.filter(([, c]) => c.again).length], [43, 7], 'properly made ones, and earlier ones sent again');
  let edges = 0;
  for (const [ref, c] of calls) {
    const s = momentOf(c), d = M.doorOf(data, s, c.act);
    assert.deepEqual([d.status, d.calls, d.later], ['unmeasured', [], [ref]], ref);
    if (c.since === '') continue;
    for (const near of [s.request.since - 1, s.request.since + 1]) { if (near < 0 || near === Number(c.since)) continue; edges++; assert.ok(!M.doorOf(data, M.elapse(s, near), c.act).later.includes(ref), `${ref}, at ${near} s`); }
  }
  assert.ok(edges > 60, `positive control: ${edges} seconds beside them`);
});

test('the browser check measures the bar at the top with the longest sentence that can stand there', () => {
  const [, longest] = /^const LONGEST = '([^'\n]+)';$/m.exec(readFileSync(path.join(EX, 'tools', 'xcheck.mjs'), 'utf8')), all = new Set([...beats.map((b) => b.answer), ...everywhere.map((s) => M.answerFor(data, s))]);
  assert.ok(all.has(longest) && all.size > 40, `${all.size} sentences`);
  assert.deepEqual([...all].filter((t) => t.length > longest.length), []);
});

test('one rule says which second lies between the stops, and the page and its counts share it', () => {
  assert.deepEqual([0, 1, 13, 1000, 1001, 1010, 86400, OPENS - 1, OPENS, OPENS + 1, CLOSES - 1, CLOSES, CLOSES + 100].filter((t) => M.offStops(B, String(t))), [1001, 1010, OPENS + 1, CLOSES + 100]);
  assert.equal(M.offStops(B, ''), false, 'with no request no clock runs');
  for (const f of ['page', 'assemble']) assert.match(readFileSync(new URL(`../tools/${f}.mjs`, import.meta.url), 'utf8'), /\boffStops\(vaults\[/, f);
});

test('the first stop of the rail ends at 1,000 seconds: what was tried at 1,010 is not folded into it, nor into any other stop', () => {
  // by hand: the seven later calls at seconds for which the wall has no stop, two earlier ones that were sent again at others, and
  // how the rail names each second
  const nine = { 've:e16-the-same-initiation-sent-again': [1814502, 'Day 21, 102 seconds in'], 've:e16-the-same-ordinary-initiation-sent-again': [1814503, 'Day 21, 103 seconds in'], 'vc:p2-spend-in-the-second-of-its-deadline': [1010, 'Day 0, 1,010 seconds in'], 'vc:p2-cancellation-in-the-second-of-its-deadline': [1050, 'Day 0, 1,050 seconds in'], 'vc:p2-withdrawal-in-the-second-of-its-deadline': [1060, 'Day 0, 1,060 seconds in'], 'vc:p2-second-replacing-initiation': [1070, 'Day 0, 1,070 seconds in'], 'vc:p2-second-ordinary-initiation': [1072, 'Day 0, 1,072 seconds in'], 've:e16-spend': [1814501, 'Day 21, 101 seconds in'], 've:e17': [1814600, 'Day 21, 200 seconds in'] };
  for (const [ref, [since, words]] of Object.entries(nine)) {
    const c = data.later.calls[ref], s = momentOf(c);
    assert.deepEqual([s.request.since, M.instant(B, since)], [since, words], ref);
    assert.ok(!M.stopsOf(B).includes(since), `${ref}: no stop`);
    for (const stop of M.stopsOf(B)) assert.ok(!M.doorOf(data, M.elapse(s, stop), c.act).later.includes(ref), `${ref} at the stop ${stop}`);
    const at = M.doorsOf(data, s);
    assert.deepEqual([at.filter((d) => d.status !== 'unmeasured').length, at.filter((d) => d.later.length).map((d) => d.act)], [0, [c.act]], `${ref}: the wall is dashed at that second, and one doorway names the call`);
  }
});

test('a dashed doorway says when a later study tried the act in another vault, and with what result', () => {
  const live = (kind, since, more = {}) => start('B', { request: { kind, since }, ...more });
  const N = 'Not measured here', YES = 'Accepted in another vault.', NO = 'Refused in another vault.';
  const table = [ // by hand, from the record of the later study
    [live('replacing', OPENS), 'spend', [N, YES]], [live('replacing', OPENS), 'cancelRecovery', [N, YES]], [live('replacing', OPENS), 'cancelRecoveryByQuorum', ['Not measured', 'The rules allow it.']],
    [live('replacing', OPENS - 1), 'executeRecovery', [N, NO]], [live('ordinary', CLOSES - 1), 'executeRecovery', [N, YES]], [live('replacing', 1010), 'spend', [N, YES]], [live('replacing', 1010), 'cancelRecovery', ['Not measured', 'The rules allow it.']],
    [live('replacing', 0), 'initiateRecovery', [N, NO]], [start('B', { verifier: 'silent' }), 'cancelRecovery', [N, NO]], [start('B', { verifier: 'silent', used: 1, ended: 'cancelled' }), 'cancelRecovery', ['Not measured', '']],
    [start('B', { used: 2, ended: 'cancelled' }), 'initiateVerifierRecovery', [N, NO]], [live('replacing', CLOSES, { used: 2 }), 'initiateRecovery', [N, YES]], [live('replacing', CLOSES, { used: 2, verifier: 'silent' }), 'initiateVerifierRecovery', [N, YES]], // earlier calls sent again
    [start('B', { used: 1, ended: 'cancelled' }), 'initiateVerifierRecovery', [N, NO]], [start('A', { used: 1, request: { kind: 'ordinary', since: 0 } }), 'cancelRecovery', [N, YES]],
    [start('A', { lost: true, request: { kind: 'ordinary', since: OPENS - 1 } }), 'cancelRecovery', [N, 'Nobody holds key 1.']], [start('A', { request: { kind: 'ordinary', since: OPENS - 1 } }), 'cancelRecovery', [N, YES]]
  ];
  for (const [s, act, want] of table) for (const chosen of [false, true]) assert.deepEqual(M.underOf(data, s, M.doorOf(data, s, act), chosen), want, `${act} in ${JSON.stringify(s)}`);
});

test('beside such a doorway the page names the study and the vault, and says that the wall shows one run', () => {
  const live = (since, more = {}) => start('B', { request: { kind: 'replacing', since }, ...more }), says = (s, act) => M.blankOf(data, s, M.doorOf(data, s, act));
  const STUDIES = 'The studies cited here (research cutoff: December 23, 2026)', TO = 'to another vault with the same contract and settings: Lab #34, vault', HERE = `${STUDIES} have one, made in a later study ${TO}`, ONE = 'This wall shows one run, so the doorway stays dashed.';
  const REVIEW = 'When the lab\'s own review was written, this situation was not on record.', AGAIN = 'An earlier call to that vault was sent again, unchanged.';
  assert.equal(says(live(OPENS), 'spend'), `The run on this wall has no properly made call of this act at this moment. ${HERE} vc. It was accepted there. ${ONE}`);
  assert.equal(says(live(OPENS), 'cancelRecovery'), `The run on this wall has no properly made call of this act at this moment, with no cancellation used. ${HERE} vc. It was accepted there. ${ONE}`);
  assert.equal(says(live(OPENS - 1), 'executeRecovery'), `The run on this wall has no properly made call of this act at this moment. ${HERE} vc. It was refused there: too early. ${ONE}`);
  // the first stop stands for minutes, so there the call's own second is named
  assert.equal(says(start('A', { used: 1, request: { kind: 'ordinary', since: 0 } }), 'cancelRecovery'), `The run on this wall has no properly made call of this act at this moment, with one cancellation used. ${HERE} dc. It was accepted there, one second after the request. ${ONE}`);
  // at a gap that the review names, the review's words come first, and stand for what the page says of the wall's own run
  assert.equal(says(live(0), 'initiateRecovery'), `${REVIEW} ${STUDIES} now have a properly made call of this act, ${TO} ve. It was refused there, 13 seconds after the request: a request is already live. ${ONE}`);
  // an earlier call that was sent again is a repeat, and nowhere is it called properly made
  // here the later study has a properly made call too, but with a cancellation left: so the words say what these two were made with
  assert.equal(says(live(CLOSES, { used: 2 }), 'initiateRecovery'), `The run on this wall has no properly made call of this act at this moment, with both cancellations used. ${STUDIES} have a repeat, made in a later study ${TO} ve. ${AGAIN} It was accepted there. ${ONE}`);
  assert.equal(says(live(CLOSES, { used: 2 }), 'initiateVerifierRecovery'), `${REVIEW} ${STUDIES} now have a repeat with both cancellations used, made ${TO} ve. ${AGAIN} It was refused there: the verifier answers. ${ONE}`);
  assert.equal(says(live(CLOSES), 'initiateVerifierRecovery'), `${REVIEW} ${STUDIES} now have a properly made call of this act with a cancellation left, ${TO} vc. It was refused there: the verifier answers. ${ONE}`);
  assert.equal(says(start('B', { verifier: 'silent' }), 'cancelRecovery'), `The run on this wall has no properly made call of this act in this situation, with no cancellation used. ${HERE} vc. It was refused there: no live request. ${ONE}`);
  for (const [ref, c] of Object.entries(data.later.calls)) { const text = says(momentOf(c), c.act); assert.ok(text.includes(`: Lab #34, vault ${ref.slice(0, 2)}. ${c.again ? AGAIN + ' ' : ''}It was ${c.outcome === 'ACCEPT' ? 'accepted' : 'refused'} there`) && text.endsWith(ONE) && / have a repeat(?: with [a-z ]+)?, /.test(text) === (c.again !== ''), `${ref}: ${text}`); }
});

test('an answer holds for the second it was recorded in, and not for the second before it or after it', () => {
  let edges = 0;
  for (const { vault, id, c, at } of timed) {
    const t = Number(c.since);
    assert.ok(M.doorOf(data, at(t), c.act).calls.includes(id), `${vault}:${id} at its own second`);
    for (const near of [t - 1, t + 1]) {
      if (near === 0 || onRecord(at(near), c.act).length) continue; // the first stop, or a second with a call of its own
      const d = M.doorOf(data, at(near), c.act);
      assert.deepEqual([d.status, d.outcome, d.calls], ['unmeasured', '', []], `${vault}:${id}, ${near - t} s`);
      assert.equal(M.apply(data, at(near), c.act), null, `${vault}:${id}, ${near - t} s: nothing there can be used`);
      edges++;
    }
  }
  assert.ok(timed.length > 60 && edges > 100, `positive control: ${timed.length} calls, ${edges} seconds beside them`);
});

test('between the days the lab tried, every doorway is dashed, nothing can be used, and no sentence says that anyone can act', () => {
  const tried = [0, 7, 21]; // the days whose first second, or first minutes, the lab tried
  let days = 0;
  for (const from of states.filter((s) => s.request)) for (let day = 0; day <= M.LAST_DAY; day++) {
    if (tried.includes(day)) continue;
    const s = M.elapse(from, day * M.DAY), where = `day ${day} of ${JSON.stringify(s)}`;
    for (const d of M.doorsOf(data, s).filter((x) => x.status !== 'absent')) {
      assert.deepEqual([d.status, d.outcome, d.calls], ['unmeasured', '', []], `${d.act}, ${where}`);
      assert.equal(M.underOf(data, s, d, true)[0], 'Not measured', where);
      assert.equal(M.apply(data, s, d.act), null, where);
    }
    const alone = s.vault === 'B' && s.request.kind === 'ordinary', stuck = s.verifier === 'silent' && s.request.since >= OPENS && s.request.since < CLOSES;
    assert.match(M.answerFor(data, s), !alone ? /^Not measured\. By the rules, / : stuck ? /^Not measured\. The wait is over, but the verifier is silent\.$/ : /^No doorway here was measured\.$/, where);
    assert.doesNotMatch(M.answerFor(data, s), /\bcan\b|accepted|\bsaw\b/, where);
    days++;
  }
  assert.ok(days > 1000, `positive control: ${days} days`);
  for (const day of tried) assert.ok(open(start('A', { request: { kind: 'ordinary', since: day * M.DAY } })).length, `positive control: something was accepted on day ${day}`);
});

test('only an open doorway can be used, and using one never changes the state it was used in', () => {
  for (const s of states) for (const act of M.ACTS) {
    const before = JSON.stringify(s), n = M.apply(data, s, act); // s is frozen: a write would throw
    assert.equal(n !== null, status(s, act) === 'open', `${act} in ${before}`);
    assert.equal(JSON.stringify(s), before);
    if (n) assert.deepEqual(M.apply(data, s, act), n, 'the same press gives the same result');
  }
});

test('control and money are separate: only a spend moves money, and no act brings it back', () => {
  let takeovers = 0;
  for (const s of states) for (const act of M.ACTS) {
    const n = M.apply(data, s, act);
    if (!n) continue;
    assert.deepEqual(n.spent, act === 'spend' ? [...s.spent, s.holder] : s.spent, act);
    assert.equal(n.holder, s.holder + (act === 'executeRecovery' ? 1 : 0), `${act}: who holds the vault`);
    if (act === 'executeRecovery') { takeovers++; assert.deepEqual([n.request, n.used, n.lost], [null, 0, false]); }
  }
  assert.ok(takeovers > 5);
});

test('the gate, second by second: what the lab saw there, and apart from it what the rules say', () => {
  const X = 'refused', O = 'open', N = 'unmeasured';
  const table = [ // seconds since the request; the first prototype; the second, its verifier silent; the documented rule
    [0, N, X, 'refused'], // only the second study tried a takeover in the first minutes
    [M.DAY, N, N, 'refused'], [OPENS - 2, N, N, 'refused'], [OPENS - 1, X, X, 'refused'],
    [OPENS, O, O, 'allowed'], [OPENS + 1, N, N, 'allowed'], [OPENS + 5, O, N, 'allowed'], [8 * M.DAY, N, N, 'allowed'], [10 * M.DAY, N, N, 'allowed'],
    [20 * M.DAY, N, N, 'allowed'], [CLOSES - 2, N, N, 'allowed'], [CLOSES - 1, O, O, 'allowed'],
    [CLOSES, X, X, 'refused'], [CLOSES + 1, N, N, 'refused'], [22 * M.DAY, N, N, 'refused'], [M.LAST_DAY * M.DAY, N, N, 'refused']
  ];
  for (const [since, first, second, rule] of table) {
    const a = start('A', { request: { kind: 'ordinary', since } }), b = start('B', { verifier: 'silent', request: { kind: 'replacing', since } });
    assert.deepEqual([status(a, 'executeRecovery'), status(b, 'executeRecovery')], [first, second], `${since} s`);
    assert.deepEqual([says(a, 'executeRecovery'), says(b, 'executeRecovery')], [rule, rule], `the rule at ${since} s`);
  }
  // Who the lab saw act in the first prototype, at each of the moments it tried.
  const on = (since) => open(start('A', { request: { kind: 'ordinary', since } }));
  assert.deepEqual(on(0), ['spend', 'cancelRecovery', 'cancelRecoveryByQuorum']);
  assert.deepEqual(on(OPENS - 1), []);
  assert.deepEqual(on(OPENS), ['cancelRecovery', 'executeRecovery']);
  assert.deepEqual(on(OPENS + 5), ['executeRecovery']);
  assert.deepEqual(on(CLOSES - 1), ['cancelRecovery', 'cancelRecoveryByQuorum', 'executeRecovery']);
  assert.deepEqual(on(CLOSES), ['initiateRecovery']);
});

test('what the documents say is told apart from what was seen: it never opens a doorway, and no call contradicts it', () => {
  // By hand, on days nobody tried: '' where no sentence on record states a rule, and the page then only says "Not measured".
  const OK = 'allowed', NO = 'refused';
  const table = [
    ['A', 'answers', 'ordinary', 3, ['', OK, OK, NO, null, NO]], ['A', 'answers', 'ordinary', 10, ['', OK, OK, NO, null, OK]], ['A', 'answers', 'ordinary', 22, ['', NO, NO, OK, null, NO]],
    ['B', 'silent', 'replacing', 3, ['', OK, NO, NO, NO, NO]], ['B', 'silent', 'replacing', 10, ['', OK, NO, NO, NO, OK]], ['B', 'silent', 'replacing', 22, ['', '', NO, '', OK, NO]],
    ['B', 'silent', 'ordinary', 3, ['', OK, NO, NO, NO, '']], ['B', 'silent', 'ordinary', 10, ['', OK, NO, NO, NO, '']], ['B', 'silent', 'ordinary', 22, ['', '', NO, '', OK, '']],
    ['B', 'answers', 'replacing', 3, [OK, OK, OK, NO, NO, NO]], ['B', 'answers', 'replacing', 10, [OK, OK, OK, NO, NO, OK]], ['B', 'answers', 'replacing', 22, ['', '', '', OK, NO, NO]],
    ['B', 'answers', 'ordinary', 3, ['', OK, '', NO, NO, '']], ['B', 'answers', 'ordinary', 10, ['', OK, '', NO, NO, '']], ['B', 'answers', 'ordinary', 22, ['', '', '', OK, NO, '']]
  ];
  for (const [vault, verifier, kind, day, want] of table) {
    const s = start(vault, { verifier, request: { kind, since: day * M.DAY } });
    M.ACTS.forEach((act, i) => {
      if (want[i] === null) return assert.equal(status(s, act), 'absent');
      assert.equal(says(s, act), want[i], `${vault} ${verifier} ${kind}, day ${day}: ${act}`);
      assert.deepEqual(M.underOf(data, s, M.doorOf(data, s, act), true), ['Not measured', { allowed: 'The rules allow it.', refused: 'The rules refuse it.', '': '' }[want[i]]]);
    });
  }
  const used = start('A', { used: 2, request: { kind: 'ordinary', since: 3 * M.DAY } });
  assert.equal(says(used, 'cancelRecovery'), 'refused', 'the count is spent');
  for (const act of ['spend', 'initiateRecovery']) assert.equal(says(start('B', { verifier: 'silent', used: 2, ended: 'cancelled' }), act), '', `${act}: that a silent verifier stops it was measured, and no sentence states it as a rule`);
  // Of a takeover that replaces the verifier the review speaks twice: of a verifier that is dead, and of one that answers again.
  const source = (verifier) => M.ruleOf(data, start('B', { verifier, request: { kind: 'replacing', since: 10 * M.DAY } }), 'executeRecovery').quotes.map((q) => data.quotes[q].quote).join(' ');
  assert.match(source('silent'), /can be executed after its delay .* and expires if nobody executes it/);
  assert.match(source('answers'), /replaces a verifier that is answering/);
  let spoken = 0;
  for (const { vault, id, c, at } of timed) {
    const rule = says(at(Number(c.since)), c.act);
    if (rule) { spoken++; assert.equal(rule === 'allowed', c.outcome === 'ACCEPT', `${vault}:${id} is ${c.outcome}, and the rule says ${rule}`); }
  }
  assert.ok(spoken > 50, `positive control: a rule speaks of ${spoken} of ${timed.length} calls`);
  for (const r of data.rules) assert.ok(['allowed', 'refused'].includes(r.says) && r.quotes.length && r.quotes.every((q) => data.quotes[q]), 'every rule is somebody\'s sentence');
});

test('no dashed doorway denies a call of its very moment: where only the cancellations tell the two apart, its words name them', () => {
  const met = { none: 0, 'with a cancellation left': 0, 'with both cancellations used': 0 };
  for (const s of everywhere) for (const d of M.doorsOf(data, s).filter((x) => x.status === 'unmeasured')) {
    const n = counted(s, d.act), then = s.request ? 'at this moment' : 'in this situation', said = M.blankOf(data, s, d), again = d.later.length && data.later.calls[d.later[0]].again;
    const must = !d.later.length ? ` is on record ${then}${n && `, ${n},`} for a vault with this contract and these settings in the studies `
      : d.gap ? ` now have ${again ? 'a repeat' : 'a properly made call of this act'}${n && ` ${n}`}, ${again ? 'made ' : ''}to another vault `
      : ` has no properly made call of this act ${then}${n && `, ${n}`}. The studies `;
    assert.ok(said.includes(must), `${d.act} in ${JSON.stringify(s)}: "${said}" does not say "${must}"`);
    if (d.act !== 'cancelRecovery') met[n || 'none']++;
  }
  assert.ok(Object.values(met).every((n) => n > 20), `positive control: ${JSON.stringify(met)}`);
  // by hand, in the scenes: the lab called these acts at these moments, and then a cancellation was left, or for the last one none was
  const story = beats.flatMap((b) => { const s = M.normalize(b.state); return M.doorsOf(data, s).filter((d) => d.status === 'unmeasured' && d.act !== 'cancelRecovery' && /, with (a cancellation left|both cancellations used)[.,]/.test(M.blankOf(data, s, d))).map((d) => `${b.id} ${d.act}`); });
  assert.deepEqual(story, ['cancel-2 spend', 'cancel-2 cancelRecoveryByQuorum', 'cancel-2 initiateRecovery', 'cancel-2 executeRecovery', 'cancel-3 spend', 'cancel-3 cancelRecoveryByQuorum', 'cancel-3 initiateVerifierRecovery', 'cancel-3 executeRecovery', 'expiry-1 spend']);
  // the scene that speaks of its whole wall names it too
  assert.ok(beats.find((b) => b.id === 'cancel-2').say.endsWith(' The rest of the wall was not measured at this moment, with both cancellations used.'));
});

// The review names a situation that the later study has tried since, but only at some seconds. At any other the doorway names no
// call, and the words would leave the reader with the review's old finding. So they say what the later study saw, and the evidence
// lists those calls. Here by hand: four, in two vaults, each refused because a request was live.
test('at a gap of the review the page says that a later study tried it at other moments, and names just those calls', () => {
  const FOUR = ['vc:p2-second-ordinary-initiation', 'vc:p2-second-ordinary-initiation-in-the-last-live-second', 've:e14-ordinary-initiation-in-the-last-live-second', 've:e2-ordinary-initiation'];
  assert.deepEqual(FOUR.map((ref) => [data.later.calls[ref].act, data.later.calls[ref].outcome].join(' ')), Array(4).fill('initiateRecovery RecoveryLive'));
  assert.deepEqual([...new Set(FOUR.map((ref) => data.later.calls[ref].vault))], ['vc', 've'], 'other vaults, and not one');
  let met = 0, near = 0;
  for (const s of everywhere) for (const d of M.doorsOf(data, s)) {
    const want = d.gap && !d.later.length ? FOUR : [], where = `${d.act} in ${JSON.stringify(s)}`;
    assert.deepEqual([...M.sinceThen(data, s, d)].sort(), want, where); if (!want.length) continue;
    // "at other moments" is not true of a call made at this one that met another count
    const here = atThatMoment(s, d.act, FOUR.map((ref) => data.later.calls[ref])), at = `at other moments${here.length ? ' or with a cancellation left' : ''}`; met++; if (here.length) near++;
    assert.ok(here.every((c) => !spentBy(c)) && (!here.length || s.used === 2), where);
    assert.equal(M.otherMoments(data, s, d.act), at, where);
    assert.ok(M.blankOf(data, s, d).includes(` in other vaults, ${at}, and it was refused each time. `), where);
  }
  assert.ok(met > 20 && near > 0, `positive control: ${met}, ${near}`);
  // were one of them accepted, the page would not sum them up
  const s = start('B', { request: { kind: 'replacing', since: 3 * M.DAY } }), odd = { ...data, later: { ...data.later, calls: { ...data.later.calls, [FOUR[0]]: { ...data.later.calls[FOUR[0]], outcome: 'ACCEPT' } } } };
  const said = (d) => M.blankOf(d, s, M.doorOf(d, s, 'initiateRecovery'));
  assert.ok(said(data).includes(' at other moments, and it was refused each time. ')); assert.ok(said(odd).includes(' at other moments. No properly made call '), said(odd));
});

// Nothing is "not measured" for good: it is so in the studies cited, for a vault with this contract and these settings, up to a day.
test('beside every dashed doorway the page says of which studies, which settings and which day that is true', () => {
  const CUTOFF = 'December 23, 2026', met = { plain: 0, counted: 0, gap: 0 };
  for (const s of states) for (const d of M.doorsOf(data, s)) {
    if (d.status !== 'unmeasured' || elsewhere(s, d.act).length) continue; // a later study's call has a test of its own
    const then = s.request ? 'at this moment' : 'in this situation', n = counted(s, d.act), here = atThatMoment(s, d.act, others(s)).length;
    const want = `No properly made call of this act is on record ${then}${n && `, ${n},`} for a vault with this contract and these settings in the studies cited here (research cutoff: ${CUTOFF}).`;
    assert.equal(M.blankOf(data, s, d), (d.gap ? `When the lab's own review was written, this situation was not on record. A later study has since tried it in other vaults, at other moments${here ? ' or with a cancellation left' : ''}, and it was refused each time. ` : '') + want, `${d.act} in ${JSON.stringify(s)}`);
    met[d.gap ? 'gap' : n ? 'counted' : 'plain']++;
  }
  for (const [k, n] of Object.entries(met)) assert.ok(n > 20, `positive control: ${k} was met ${n} times`);
});

// A call can contradict a rule only where one was made. So this holds everywhere, on every day of every state.
test('no rule and no doorway lets an act through whose signature the silent verifier would have to check', () => {
  let held = 0, stuck = 0;
  for (const from of states.filter((s) => s.verifier === 'silent')) for (const since of from.request ? [...INSTANTS, ...Array.from({ length: M.LAST_DAY + 1 }, (_, d) => d * M.DAY)] : [null]) {
    const s = since === null ? from : M.elapse(from, since);
    for (const act of M.ACTS.filter((a) => needsVerifier(s, a))) {
      assert.notEqual(says(s, act), 'allowed', `${act} in ${JSON.stringify(s)}`);
      assert.notEqual(status(s, act), 'open', `${act} in ${JSON.stringify(s)}`);
      held++; if (act === 'executeRecovery') stuck++;
    }
  }
  assert.ok(held > 1000 && stuck > 50, `positive control: ${held} acts, ${stuck} takeovers`);
});

test('with the key lost, no caption lets the holder act: not on the days the lab tried, and not on the days between', () => {
  const lets = ['Press to use it.', 'The rules allow it.'], told = { open: 0, unmeasured: 0 };
  for (let day = 0; day <= M.LAST_DAY; day++) for (const used of [0, 2]) for (const act of M.ACTS) {
    const here = { used, request: { kind: 'ordinary', since: day * M.DAY } }, lost = start('A', { ...here, lost: true });
    const d = M.doorOf(data, lost, act), was = M.underOf(data, start('A', here), d, true), gone = data.acts.find((a) => a.id === act).party === 'holder' && lets.includes(was[1]);
    assert.deepEqual(M.underOf(data, lost, d, true), gone ? [was[0], 'Nobody holds key 1.'] : was, `day ${day}, ${used} cancellations used: ${act}`);
    if (gone) told[d.status]++;
  }
  assert.deepEqual(told, { open: 3, unmeasured: 19 }, 'positive control: spending and cancelling in the first minutes, cancelling on day 7, and cancelling on the nineteen days between');
});

test('the first stop of the rail stands for the first minutes, and names the second of every call in them', () => {
  const early = timed.filter(({ c }) => Number(c.since) <= FIRST_MINUTES);
  assert.ok(early.length > 30, `positive control: ${early.length} calls`);
  assert.equal(M.FIRST, FIRST_MINUTES);
  assert.equal(M.instant(B, 0), 'Day 0, the first minutes');
  for (const { vault, id, c, at } of early) {
    assert.ok(Number(c.since) > 0, `${vault}:${id}: a call in the very second of the request would need a stop of its own`);
    assert.ok(M.doorOf(data, at(0), c.act).calls.includes(id), `${vault}:${id}`);
  }
  assert.deepEqual(timed.filter(({ c }) => Number(c.since) > FIRST_MINUTES && Number(c.since) < OPENS - 1), [], 'nothing was tried between the first minutes and the last second of the wait');
});

test('a silent verifier stops every act that needs it, and leaves the one way out', () => {
  const silent = start('B', { verifier: 'silent' });
  assert.deepEqual(open(start('B')), ['spend', 'initiateRecovery']);
  assert.deepEqual(open(silent), ['initiateVerifierRecovery']);
  assert.deepEqual(open(M.apply(data, silent, 'initiateVerifierRecovery')), ['cancelRecovery'], 'during the wait only the holder can act');
  const taken = M.apply(data, start('B', { verifier: 'silent', request: { kind: 'replacing', since: OPENS } }), 'executeRecovery');
  assert.deepEqual([taken.holder, taken.verifierNo, taken.verifier], [2, 2, 'answers']);
});

test('the holder\'s cancellations are counted, and a takeover sets the count back', () => {
  let s = start('B', { verifier: 'silent' });
  for (let i = 0; i < Number(B.limit); i++) { s = M.apply(data, s, 'initiateVerifierRecovery'); s = M.apply(data, s, 'cancelRecovery'); assert.equal(s.used, i + 1); }
  s = M.apply(data, s, 'initiateVerifierRecovery');
  assert.deepEqual([status(s, 'cancelRecovery'), M.doorOf(data, s, 'cancelRecovery').outcome], ['refused', 'ChallengeExhausted']);
  assert.equal(M.apply(data, s, 'cancelRecovery'), null);
  assert.equal(M.apply(data, M.elapse(s, OPENS), 'executeRecovery').used, 0, 'the lab tried this second with the count spent too');
  const w = M.apply(data, start('A', { request: { kind: 'ordinary', since: 0 } }), 'cancelRecoveryByQuorum');
  assert.deepEqual([w.used, w.ended], [0, 'withdrawn'], 'the guardians\' withdrawal is not counted');
});

test('Cancel is counted: its doorway stands only for calls made with as many cancellations used', () => {
  const O = 'open', X = 'refused', N = 'unmeasured';
  const table = [ // by hand: a request, a second, and what the lab saw with none, with one and with both cancellations used
    ['A', 'answers', 'ordinary', 0, [O, N, X]], ['A', 'answers', 'ordinary', OPENS, [O, N, N]], ['A', 'answers', 'ordinary', CLOSES - 1, [O, O, N]], ['A', 'answers', 'ordinary', CLOSES, [X, N, N]],
    ['B', 'answers', 'ordinary', 0, [O, N, N]], ['B', 'answers', 'replacing', 0, [O, N, X]], ['B', 'silent', 'replacing', 0, [O, O, X]], ['B', 'silent', 'replacing', CLOSES, [X, N, N]]
  ];
  for (const [vault, verifier, kind, since, want] of table) for (const used of [0, 1, 2]) {
    const s = start(vault, { verifier, used, request: { kind, since } }), where = `${vault} ${verifier} ${kind}, ${since} s, ${used} used`;
    assert.equal(status(s, 'cancelRecovery'), want[used], where);
    assert.equal(M.apply(data, s, 'cancelRecovery') !== null, want[used] === O, where);
    const elsewhere = where === 'A answers ordinary, 0 s, 1 used'; // the later study's vault dc, one second after its request
    if (want[used] === N && since < CLOSES) assert.equal(M.underOf(data, s, M.doorOf(data, s, 'cancelRecovery'), true)[1], elsewhere ? 'Accepted in another vault.' : used < 2 ? 'The rules allow it.' : 'The rules refuse it.', where);
  }
  assert.deepEqual([0, 1, 2].map((used) => status(start('A', { used }), 'cancelRecovery')), [X, X, X], 'with no request the first study tried it with none, with one and with both used');
  // every other act is told apart only by whether a cancellation is left, as the page says
  for (const s of states) for (const act of M.ACTS.filter((a) => a !== 'cancelRecovery')) assert.equal(status({ ...s, used: 0 }, act), status({ ...s, used: 1 }, act), act);
});

test('the evidence lists every moment at which an act was tried, a counted cancellation with its count, and the wall shows it so', () => {
  const tried = (vault) => M.triedAt(vault, 'cancelRecovery').map((m) => `${m.key} ${m.since} ${m.used} ${m.outcome}`);
  assert.deepEqual(tried(A), [
    'answers.none.left  0 NoRecovery', 'answers.none.left  1 NoRecovery', 'answers.none.spent  2 NoRecovery',
    'answers.waiting.ordinary.left 0 0 ACCEPT', 'answers.waiting.ordinary.spent 0 2 ChallengeExhausted', 'answers.open.ordinary.left 604800 0 ACCEPT',
    'answers.open.ordinary.left 1814399 0 ACCEPT', 'answers.open.ordinary.left 1814399 1 ACCEPT', 'answers.expired.ordinary.left 1814400 0 NoRecovery'
  ]);
  assert.deepEqual(tried(B), [
    'answers.waiting.ordinary.left 0 0 ACCEPT', 'answers.waiting.replacing.left 0 0 ACCEPT', 'answers.waiting.replacing.spent 0 2 ChallengeExhausted',
    'silent.waiting.replacing.left 0 0 ACCEPT', 'silent.waiting.replacing.left 0 1 ACCEPT', 'silent.waiting.replacing.spent 0 2 ChallengeExhausted', 'silent.expired.replacing.left 1814400 0 NoRecovery'
  ]);
  for (const [id, v] of Object.entries(data.vaults)) for (const act of M.ACTS) {
    const shown = M.triedAt(v, act).flatMap((m) => {
      const d = M.doorOf(data, M.stateAt(data, id, m.key, m.since, m.used), act), where = `${id} ${m.key} ${m.since} ${m.used} ${act}`;
      assert.equal(d.outcome, m.outcome, where);
      assert.ok(d.calls.length && d.calls.every((c) => M.callsAt(v, m.key, m.since, act).includes(c) && (act === 'cancelRecovery' ? v.calls[c].used === m.used : m.used === '')), where);
      return d.calls;
    });
    assert.deepEqual(shown.sort(), Object.keys(v.calls).filter((c) => v.calls[c].proper && v.calls[c].act === act).sort(), `${id} ${act}: each call at one moment`);
  }
});

// The count stands beside the answer all the time, so it is also there when nothing can be cancelled. It is an allowance: the
// vault's setting less what was used since the last takeover. Whether a cancellation is accepted is the doorway's to say.
test('the allowance is what is left of the two cancellations, in every state a reader can reach, and it is not a permission', () => {
  const left = (n) => `Cancellation allowance: ${n} of 2 left`; // two: the setting of both vaults, by hand
  for (const vault of ['A', 'B']) assert.deepEqual([0, 1, 2].map((used) => M.allowanceOf(data, start(vault, { used }))), [left(2), left(1), left(0)]);
  for (const s of states) assert.equal(M.allowanceOf(data, s), left(2 - s.used));
  // the two are told apart: an allowance where nothing can be cancelled, and a doorway that is open only where one is left
  const refusedWith = new Set(), openWith = new Set();
  for (const s of states) { const d = status(s, 'cancelRecovery'); (d === 'refused' ? refusedWith : d === 'open' ? openWith : new Set()).add(2 - s.used); }
  assert.deepEqual([[...refusedWith].sort(), [...openWith].sort()], [[0, 1, 2], [1, 2]]);
  const run = start('A', { used: 0, request: { kind: 'ordinary', since: CLOSES } });
  assert.deepEqual([M.allowanceOf(data, run), status(run, 'cancelRecovery')], [left(2), 'refused'], 'run out, with both left');
  // beside the doorway the page says so, for Cancel alone
  assert.equal(M.allowanceNote(data, start('B', { used: 1 }), 'cancelRecovery'), `${left(1)} until the next takeover. An allowance is not a permission: only this doorway shows whether the lab saw a cancellation accepted at this moment.`);
  for (const act of M.ACTS.filter((a) => a !== 'cancelRecovery')) assert.equal(M.allowanceNote(data, start('B'), act), '', act);
});

// The count decides which calls stand behind Cancel, and nothing about the other acts. But it is on show beside all of them, so
// a call that was made with another count has to say so.
test('a call names the cancellations used before it if it is a cancellation, or if it had another number than the one on show', () => {
  const { calls } = data.vaults.B, told = (id, ...shown) => M.countOf(calls[id], ...shown);
  // by hand: b9 named a new key and verifier after one cancellation, b2-spend was tried before any
  assert.deepEqual([told('b9', 0), told('b9', 1), told('b2-spend', 1), told('b2-spend', 0)], ['1', '', '0', '']);
  assert.deepEqual([told('b9'), told('b2-spend')], ['', ''], 'with no count on show nothing is said');
  assert.deepEqual([told('b10'), told('b10', 1), told('b10', 0)], ['1', '1', '1'], 'the second cancellation says it always');
  // this does happen in the story: three doorways rest only on calls made with another count than their scene shows
  const other = data.moments.flatMap((m) => m.beats).flatMap((b) => { const s = M.normalize(b.state); return M.doorsOf(data, s).filter((d) => d.calls.length && d.calls.every((c) => M.countOf(data.vaults[s.vault].calls[c], s.used) !== '' && d.act !== 'cancelRecovery')).map((d) => `${b.id} ${d.act}`); });
  assert.deepEqual(other, ['silent-2 executeRecovery', 'cancel-1 spend', 'cancel-1 initiateRecovery']);
});

test('its count follows the acts: a cancellation takes one, a withdrawal and a request none, and a takeover gives both back', () => {
  const counts = []; let s = start('B', { verifier: 'silent' });
  for (const act of ['initiateVerifierRecovery', 'cancelRecovery', 'initiateVerifierRecovery', 'cancelRecovery', 'initiateVerifierRecovery', OPENS, 'executeRecovery']) { s = typeof act === 'number' ? M.elapse(s, act) : M.apply(data, s, act); counts.push(M.allowanceOf(data, s)[24]); }
  assert.deepEqual(counts, ['2', '1', '1', '0', '0', '0', '2']);
  const w = M.apply(data, start('A', { request: { kind: 'ordinary', since: 0 } }), 'cancelRecoveryByQuorum');
  assert.equal(M.allowanceOf(data, w)[24], '2');
});

// A cell of the tables can stand for calls made with none and with one cancellation used. The wall it leads to shows a count
// all the time, so the count has to be that of a call the cell stands for.
test('a moment from the tables is shown with as many cancellations used as at a call it stands for', () => {
  let shown = 0;
  for (const [id, v] of Object.entries(data.vaults)) for (const { key, since } of M.momentsOf(v)) for (const act of M.ACTS) {
    const calls = M.callsAt(v, key, since, act); if (!calls.length) continue;
    const s = M.momentAt(data, id, key, since, act); shown++;
    assert.ok(calls.some((c) => v.calls[c].used === String(s.used)), `${id} ${key} ${since} ${act}: ${s.used} used`);
    assert.deepEqual({ ...s, used: 0 }, { ...M.stateAt(data, id, key, since), used: 0 }, 'and nothing else about it differs');
    assert.notEqual(status(s, act), 'unmeasured');
  }
  assert.ok(shown > 50);
  // by hand: with the verifier silent and no request, the takeover was tried after one cancellation, the spend before any
  assert.deepEqual(['executeRecovery', 'spend'].map((act) => M.momentAt(data, 'B', 'silent.none.left', '', act).used), [1, 0]);
  // a count that is asked for is kept: one second before day 21 the first study cancelled with none used, and with one
  assert.deepEqual(['', '0', '1'].map((n) => M.momentAt(data, 'A', 'answers.open.ordinary.left', CLOSES - 1, 'cancelRecovery', n).used), [0, 0, 1]);
});

test('what the documentation review lists as not on record stays not measured, even where a nearby cell is filled', () => {
  const act = 'initiateVerifierRecovery';
  assert.equal(status(start('B'), act), 'refused', 'with no request, nothing cancelled before: tried and refused');
  for (const s of [start('B', { ended: 'cancelled', used: 1 }), start('B', { request: { kind: 'replacing', since: CLOSES } })]) {
    const d = M.doorOf(data, s, act);
    assert.deepEqual([d.status, d.gap], ['unmeasured', 'n-2']);
    assert.equal(M.apply(data, s, act), null);
    assert.equal(says(s, act), 'refused', 'the documents state it; the lab has not seen it');
  }
  // the review names the second of the expiry; of a later second it says nothing
  for (const since of [CLOSES + 1, 22 * M.DAY, M.LAST_DAY * M.DAY]) {
    const s = start('B', { request: { kind: 'replacing', since } }), d = M.doorOf(data, s, act);
    assert.deepEqual([d.status, d.gap, says(s, act)], ['unmeasured', '', 'refused'], `${since} seconds after the request`);
  }
  const n1 = start('B', { request: { kind: 'replacing', since: 0 } });
  assert.deepEqual([M.doorOf(data, n1, 'initiateRecovery').gap, status(n1, 'initiateRecovery'), says(n1, 'initiateRecovery')], ['n-1', 'unmeasured', 'refused']);
  assert.deepEqual(['n-1', 'n-2'].map((q) => data.quotes[q].file), Array(2).fill('research/GEN2-DOCUMENTATION-REVIEW-01.md'));
});

test('only the verifier the lab silenced can be silenced', () => {
  assert.equal(M.setVerifier(data, start('A'), 'silent'), null, 'the first study never varied its verifier');
  assert.equal(M.setVerifier(data, start('B', { verifierNo: 2, holder: 2 }), 'silent'), null, 'nor did the second silence the one that was installed');
  assert.equal(M.setVerifier(data, start('B'), 'silent').verifier, 'silent');
});

test('each scene follows from the one before it, and scenes that do not are marked as cuts', () => {
  let previous = null, cuts = 0;
  for (const b of beats) {
    const s = M.normalize(b.state);
    if (b.by[0] === 'cut') cuts++;
    else {
      const t = b.by.reduce((x, step) => (step === 'lose' ? M.lose(x) : step === 'silence' ? M.setVerifier(data, x, 'silent') : step === 'wait' ? M.elapse(x, s.request.since) : M.apply(data, x, step)), previous);
      assert.ok(M.same(t, s), b.id);
    }
    for (const act of M.ACTS) assert.equal(status(s, act), b.doors[act] || 'absent', `${b.id} ${act}`);
    previous = s;
  }
  assert.equal(cuts, 5);
});

test('the sentence for an unscripted state names an act only when its doorway is open', () => {
  const verb = Object.fromEntries(data.acts.map((a) => [a.id, a.verb])), met = { rest: 0, 'rest there': 0, nothing: 0, 'nothing there': 0, none: 0, 'none there': 0 };
  for (const s of everywhere) {
    const text = M.answerFor(data, s), can = new Set(open(s));
    const [holder, guardians] = [/The holder can ([^.]*)\./, /Two guardians can ([^.]*)\./].map((r) => (r.exec(text) || [, ''])[1]);
    const names = (part, act) => part.split(/, | or /).includes(verb[act]);
    for (const act of ['spend', 'cancelRecovery']) assert.equal(names(holder, act), can.has(act) && !s.lost, `${act}: ${text}`);
    for (const act of ['cancelRecoveryByQuorum', 'initiateRecovery', 'initiateVerifierRecovery']) assert.equal(names(guardians, act), can.has(act), `${act}: ${text}`);
    assert.equal(/can take over/.test(text), can.has('executeRecovery'), text);
    const shown = M.doorsOf(data, s).filter((d) => d.status !== 'absent'), blank = shown.filter((d) => d.status === 'unmeasured');
    assert.equal(/^(No doorway here was measured( in this vault)?|Not measured( here)?)\./.test(text), blank.length === shown.length, text);
    if (/^Not measured/.test(text)) assert.equal(/^Not measured here\./.test(text), shown.some((d) => elsewhere(s, d.act).length > 0), `${text} ${JSON.stringify(s)}`);
    // a caption on the same wall may say "Accepted in another vault": then the sentence says that it speaks of this one
    const there = blank.some((d) => elsewhere(s, d.act).length > 0);
    if (blank.length && can.size) { assert.ok(text.endsWith(there ? ' In this vault the rest was refused or not measured.' : ' The rest was refused or not measured.'), text); met[there ? 'rest there' : 'rest']++; }
    else if (blank.length < shown.length && !can.size) { assert.equal(text, there ? 'In this vault, nothing the lab tried here was accepted.' : 'Nothing the lab tried here was accepted.'); met[there ? 'nothing there' : 'nothing']++; }
    else if (/^No doorway/.test(text)) { assert.equal(text, there ? 'No doorway here was measured in this vault.' : 'No doorway here was measured.'); met[there ? 'none there' : 'none']++; }
  }
  assert.ok(Object.values(met).every((n) => n > 0), `positive control: ${JSON.stringify(met)}`);
});

// The main button names the next step of the story. Pressed where the lab never saw that step accepted, it would show the
// result of a call nobody made, so it works only where the step can be carried out on what the wall shows.
// The gate stands between the marks of day 7 and day 21 and is as wide as the days between them. That is the wait and the
// window the vault was set up with; the lab tried a few seconds. So an open gate says beside the wall, when it is chosen,
// that it stands for one second, and under itself, when another doorway is, that it was measured at this one. "For this
// second only" stood there before, and could be read as if a takeover were possible in no other.
test('Take over is as wide as the days the vault sets for it, so an open one always says that it was measured at this second', () => {
  const note = ' The doorway is as wide as the days the vault sets for a takeover, from day 7 until day 21 begins, but it stands for this second only.', here = 'Measured at this second.'; let opened = 0, ruled = 0;
  for (const s of states) for (const d of M.doorsOf(data, s)) {
    const wide = d.act === 'executeRecovery' && d.status === 'open';
    assert.equal(M.widthOf(data.vaults[s.vault], d), wide ? note : '', `${JSON.stringify(s)} ${d.act}`);
    const under = [true, false].map((chosen) => M.underOf(data, s, d, chosen)[1]);
    if (wide) assert.deepEqual(under, ['Press to use it.', here], JSON.stringify(s)); else assert.ok(!under.includes(here), `${JSON.stringify(s)} ${d.act}`);
    if (!wide) continue;
    const v = data.vaults[s.vault]; opened++;
    assert.ok(d.calls.length && d.calls.every((id) => Number(v.calls[id].since) === s.request.since && v.calls[id].outcome === 'ACCEPT'), `${JSON.stringify(s)}: measured at this very second`);
    assert.deepEqual([Number(v.delay), Number(v.delay) + Number(v.window)], [7 * M.DAY, 21 * M.DAY], 'the days are the vault\'s settings');
    for (const [t, rule] of [[7 * M.DAY - 1, 'refused'], ...Array.from({ length: 14 }, (_, i) => [(7 + i) * M.DAY, 'allowed']), [21 * M.DAY - 1, 'allowed'], [21 * M.DAY, 'refused']]) {
      const said = says(M.elapse(s, t), 'executeRecovery'), alone = s.vault === 'B' && s.request.kind === 'ordinary';
      assert.equal(said, alone ? '' : rule, `${JSON.stringify(s)} at ${t}`); if (said) ruled++;
    }
  }
  assert.ok(opened > 10 && ruled > 100, `positive control: ${opened} states with an open gate, ${ruled} moments with a rule`);
});

// Beside the wall the page says where a moved request is, and whether anything was measured there. After a jump from an
// evidence panel it once spoke of the second the reader had just left.
test('the words for a moved request name the second it is at, and say truly whether anything was measured then', () => {
  const small = (t) => t[0].toLowerCase() + t.slice(1), count = { seen: 0, blank: 0, named: 0, unnamed: 0, both: 0, one: 0 };
  for (const s of everywhere.filter((x) => x.request)) {
    const near = M.ACTS.flatMap((a) => atThatMoment(s, a, own(s))), same = near.some((c) => spentBy(c) === (s.used === 2)); // where nothing was seen, only a cancellation can be of the same kind and have met another number
    const n = !near.length ? '' : s.used === 2 ? ' with both cancellations used' : same ? ` with ${USED[s.used]} used` : ' with a cancellation left';
    const seen = M.ACTS.some((a) => onRecord(s, a).length), there = M.doorsOf(data, s).filter((d) => d.later.length), named = there.some((d) => /in another vault/.test(M.underOf(data, s, d, false)[1])); // with the key lost, a caption can say that instead
    const tail = named ? ' A caption that names another vault comes from a later study.' : '';
    const then = seen ? 'The doorways show what the lab recorded at this moment.' + tail
      : `No doorway was measured ${there.length ? 'in this vault ' : ''}at this moment${n}, so each is a dashed outline.${tail} A rule under a doorway comes from the documents. It is not a result.`;
    // the same finding, where the page says what those words rest on
    if (!seen) { assert.equal(M.noneOf(data, s), `No properly made call of any act is on record at this moment${n && `,${n},`} in this vault's run (research cutoff: December 23, 2026).`, JSON.stringify(s)); if (n) count[s.used === 2 ? 'both' : 'one']++; }
    for (const hand of [false, true]) assert.equal(M.movedTo(data, s, hand), `The request is at ${small(M.instant(data.vaults[s.vault], s.request.since, hand))}. ${then}`, JSON.stringify(s));
    count[seen ? 'seen' : 'blank']++; if (named) count.named++; else if (there.length) count.unnamed++;
  }
  assert.ok(count.seen > 40 && count.blank > 40 && count.named > 30 && count.unnamed > 0 && count.both > 5 && count.one > 0, `positive control: ${JSON.stringify(count)}`);
  // by hand: 100 seconds into day 21 the first study named a new key with both used, and nobody did with one left; at the end of the wait it is the other way about
  assert.ok(M.movedTo(data, start('A', { request: { kind: 'ordinary', since: CLOSES + 100 } })).includes(' No doorway was measured at this moment with a cancellation left, so '));
  assert.ok(M.movedTo(data, start('A', { used: 2, request: { kind: 'ordinary', since: OPENS - 1 } })).includes(' No doorway was measured at this moment with both cancellations used, so '));
  assert.equal(M.noneOf(data, start('B', { used: 2, ended: 'cancelled' })), 'No properly made call of any act is on record in this situation, with both cancellations used, in this vault\'s run (research cutoff: December 23, 2026).');
  assert.equal(M.movedTo(data, start('A', { request: { kind: 'ordinary', since: OPENS + 5 } })), 'The request is at day 7, 5 seconds in. The doorways show what the lab recorded at this moment.');
});

test('the main button goes on only from a second at which the lab saw its act accepted, and only to what that act leaves', () => {
  const next = (b) => beats[(beats.indexOf(b) + 1) % beats.length], scene = (id) => beats.find((b) => b.id === id), after = (id, act) => M.apply(data, M.normalize(scene(id).state), act);
  for (const b of beats) assert.equal(M.follows(data, M.normalize(b.state), next(b)), true, `${b.id}: the story itself goes on`);
  const live = beats.filter((b) => b.state.request), byAct = live.filter((b) => M.ACTS.includes(next(b).by[0])), byWait = live.filter((b) => next(b).by[0] === 'wait'), count = { on: 0, off: 0 };
  assert.deepEqual(byAct.map((b) => b.id), ['lost-3', 'guardians-1', 'maturity-1', 'expiry-1'], 'positive control');
  for (const b of byAct) for (const since of INSTANTS) {
    const s = M.elapse(b.state, since), act = next(b).by[0], seen = onRecord(s, act).some((id) => data.vaults[s.vault].calls[id].outcome === 'ACCEPT');
    assert.equal(M.follows(data, s, next(b)), seen, `${b.id}, ${act} at second ${since}`);
    count[seen ? 'on' : 'off']++;
  }
  assert.ok(count.on >= 7 && count.off >= 40, `positive control: ${JSON.stringify(count)}`);
  assert.deepEqual(byWait.map((b) => b.id), ['lost-2', 'returns-1'], 'positive control');
  for (const b of byWait) for (const since of INSTANTS) assert.equal(M.follows(data, M.elapse(b.state, since), next(b)), since < OPENS, `${b.id}: the end of the wait is still ahead at second ${since}`);
  assert.equal(M.follows(data, after('lost-2', 'cancelRecoveryByQuorum'), scene('lost-3')), false, 'a request that was withdrawn has no wait to end');
  assert.equal(M.follows(data, after('ordinary-1', 'initiateRecovery'), scene('ordinary-2')), false, 'a live request does not vanish because the holder spends');
});

// Moving the request back to its first minutes leads to the same state as naming a new one. Only one of them is a new one.
test('a scene of the story is picked up only where its words are true: a request moved back in time is not a new one', () => {
  const at = (id) => beats.findIndex((b) => b.id === id), named = (b) => /^initiate/.test(b.by[b.by.length - 1]);
  const found = (from, how) => { const s = M.normalize(beats[at(from)].state), act = typeof how === 'string' ? how : '', i = M.arrival(beats, at(from), act ? M.apply(data, s, act) : M.elapse(s, how), act); return i < 0 ? '' : beats[i].id; };
  assert.deepEqual(['expiry-1', 'maturity-1', 'lost-3', 'returns-2'].map((from) => found(from, 0)), ['guardians-1', 'guardians-1', 'lost-2', 'returns-1'], 'back to the first minutes');
  assert.deepEqual([found('expiry-1', 'initiateVerifierRecovery'), found('silent-2', 'initiateVerifierRecovery'), found('lost-1', 'initiateRecovery')], ['expiry-2', 'guardians-1', 'lost-2'], 'a new request');
  assert.deepEqual([found('expiry-2', 0), found('guardians-1', OPENS), found('guardians-1', CLOSES), found('lost-2', OPENS)], ['expiry-2', 'maturity-1', 'expiry-1', 'lost-3'], 'and forward');
  assert.equal(found('guardians-1', 3 * M.DAY), '', 'no scene stands on day 3');
  // A reader can also bring about a second request that stands where a scene stands, so no scene says which request it shows.
  const second = M.setVerifier(data, M.apply(data, M.normalize(beats[at('expiry-1')].state), 'initiateVerifierRecovery'), 'answers');
  assert.equal(beats[M.arrival(beats, at('expiry-2'), second, '')].id, 'returns-1', 'positive control: after one that ran out');
  for (const b of beats.filter((x) => x.state.request)) assert.doesNotMatch(`${b.answer} ${b.say}`, /\b(first|second|third|last) request\b/, b.id);
  let back = 0;
  beats.forEach((b, i) => { if (b.state.request) for (const since of INSTANTS) { const to = M.arrival(beats, i, M.elapse(b.state, since), ''); if (to < 0) continue; assert.ok(to <= i || !named(beats[to]), `${b.id}, second ${since}: ${beats[to].id}`); if (to < i) back++; } });
  assert.ok(back >= 4, `positive control: ${back} ways back`);
});

// A reader can let the verifier answer, wait, and silence it only then. That leads to the same scenes.
test('no scene says that the verifier is still silent, because a reader can reach it by silencing one that answered', () => {
  const reached = [];
  beats.forEach((b, i) => {
    if (b.state.verifier !== 'silent') return;
    const s = M.setVerifier(data, M.setVerifier(data, M.normalize(b.state), 'answers'), 'silent'), to = beats[M.arrival(beats, i, s, '')];
    reached.push(to.id);
    assert.doesNotMatch(`${to.answer} ${to.say}`, /\b(still|stays|remains|remained|stayed) silent\b/, to.id);
  });
  assert.ok(reached.includes('maturity-1') && reached.length > 5, `positive control: ${reached}`);
});

test('where nothing was tried, the sentence gives the rule on the takeover, and calls it a rule', () => {
  const at = (since, more = {}) => M.answerFor(data, start('A', { request: { kind: 'ordinary', since }, ...more }));
  assert.equal(at(3 * M.DAY), 'Not measured. By the rules, key 2 still has to wait.');
  assert.equal(at(OPENS + 1), 'Not measured. By the rules, key 2 may take over.');
  assert.equal(at(10 * M.DAY, { holder: 2, lost: true }), 'Not measured. By the rules, key 3 may take over.');
  assert.equal(at(22 * M.DAY), 'Not measured. By the rules, the request has run out.');
  // In the second prototype no sentence on record says when a request for a new key alone can be carried out, so none is given.
  assert.equal(M.answerFor(data, start('B', { request: { kind: 'replacing', since: 1010 } })), 'Not measured here. By the rules, key 2 still has to wait.', 'at that second a later study tried a spend in another vault');
  const alone = (verifier) => (since) => M.answerFor(data, start('B', { verifier, request: { kind: 'ordinary', since } })), none = 'No doorway here was measured.', stuck = 'Not measured. The wait is over, but the verifier is silent.';
  assert.deepEqual([3 * M.DAY, OPENS, 10 * M.DAY, CLOSES].map(alone('silent')), [none, stuck, stuck, none]);
  // on day 21 a later study tried two acts in another vault, and their captions say so
  assert.deepEqual([3 * M.DAY, OPENS + 1, 10 * M.DAY, CLOSES].map(alone('answers')), [none, none, none, 'No doorway here was measured in this vault.']);
});

test('the days: a keyboard meets both sides of both edges, and every instant has plain words', () => {
  const up = [0]; while (up[up.length - 1] < M.LAST_DAY * M.DAY) up.push(M.nextStop(B, up[up.length - 1], 1));
  assert.deepEqual(up, M.stopsOf(B));
  for (const t of [OPENS - 1, OPENS, CLOSES - 1, CLOSES]) assert.ok(up.includes(t), String(t));
  const down = [M.LAST_DAY * M.DAY]; while (down[down.length - 1] > 0) down.push(M.nextStop(B, down[down.length - 1], -1));
  assert.deepEqual(down.reverse(), up);
  assert.equal(M.nextStop(B, M.LAST_DAY * M.DAY, 1), M.LAST_DAY * M.DAY);
  assert.deepEqual([0, 1, 40, OPENS - 1, OPENS, OPENS + 1, CLOSES - 1, CLOSES].map((t) => M.instant(B, t)), ['Day 0, the first minutes', 'One second in', '40 seconds in', 'One second before day 7', 'Day 7', 'Day 7, 1 second in', 'One second before day 21', 'Day 21']);
  assert.equal(M.elapse(start('B'), 5), null, 'no request, no clock');
  assert.deepEqual([-5, 1e9].map((t) => M.elapse(start('B', { request: { kind: 'ordinary', since: 0 } }), t).request.since), [0, M.LAST_DAY * M.DAY]);
});

test('while a hand drags the request only the day is read, and a day the lab tried says when its tried second is past', () => {
  const hand = (t) => M.instant(A, t, true);
  assert.deepEqual([5 * 3600 + M.DAY, OPENS - 1, 10.5 * M.DAY].map(hand), ['Day 1', 'Day 6', 'Day 10']);
  assert.deepEqual([0, OPENS, CLOSES].map(hand), ['Day 0, the first minutes', 'Day 7', 'Day 21']);
  assert.deepEqual([9 * 3600, OPENS + 5, OPENS + 9 * 3600, CLOSES + 9 * 3600].map(hand), ['Day 0, later on', 'Day 7, later on', 'Day 7, later on', 'Day 21, later on']);
  // so no two of a hand's positions carry one label where the wall draws them differently
  for (const [vault, kind] of [['A', 'ordinary'], ['B', 'replacing']]) {
    const seen = new Map();
    for (let t = 0; t <= M.LAST_DAY * M.DAY; t += 3600) {
      const since = M.caught(data.vaults[vault], t), s = start(vault, { request: { kind, since } }), label = M.instant(data.vaults[vault], since, true), drawn = M.doorsOf(data, s).map((d) => d.status).join();
      if (!seen.has(label)) seen.set(label, drawn);
      assert.equal(drawn, seen.get(label), `${vault}: ${label}`);
    }
    assert.ok(seen.size > 25 && new Set(seen.values()).size > 2, `positive control: ${seen.size} labels, ${new Set(seen.values()).size} drawings`);
  }
});

test('the moments the lab tried, written out by hand, in the order of the clock', () => {
  const live = (vault) => M.momentsOf(vault).filter((m) => m.since !== '').map((m) => `${m.key} ${m.since}`);
  assert.deepEqual(live(A), [
    'answers.waiting.ordinary.left 0', 'answers.waiting.ordinary.spent 0', 'answers.waiting.ordinary.left 604799',
    'answers.open.ordinary.left 604800', 'answers.open.ordinary.spent 604800', 'answers.open.ordinary.left 604805', 'answers.open.ordinary.left 1814399',
    'answers.expired.ordinary.left 1814400', 'answers.expired.ordinary.spent 1814500'
  ]);
  assert.deepEqual(live(B), [
    'answers.waiting.ordinary.left 0', 'answers.waiting.replacing.left 0', 'answers.waiting.replacing.spent 0',
    'answers.open.ordinary.left 604800', 'answers.open.replacing.left 604800', 'answers.open.replacing.spent 604800',
    'silent.waiting.replacing.left 0', 'silent.waiting.replacing.spent 0', 'silent.waiting.replacing.left 604799',
    'silent.open.replacing.left 604800', 'silent.open.replacing.spent 604800', 'silent.open.replacing.left 1814399',
    'silent.expired.replacing.left 1814400'
  ]);
  for (const [id, v] of Object.entries(data.vaults)) for (const { key, since } of M.momentsOf(v)) {
    const s = M.stateAt(data, id, key, since);
    assert.equal(M.keyOf(M.situationOf(v, s)), key);
    assert.equal(s.request ? s.request.since : '', since);
    assert.ok(M.doorsOf(data, s).some((d) => d.calls.length), `${id} ${key} ${since}: something was tried here`);
  }
});

test('a dragged request catches on the days the lab tried, and nowhere else', () => {
  const near = Math.floor(M.DAY / 3) - 1;
  for (const v of [A, B]) for (let day = 0; day <= M.LAST_DAY; day++) for (const off of [-near, -1, 0, 1, near]) {
    const t = day * M.DAY + off;
    if (t < 0 || t > M.LAST_DAY * M.DAY) continue;
    assert.equal(M.caught(v, t), [0, 7, 21].includes(day) ? day * M.DAY : t, `day ${day}, ${off} s`);
  }
  for (const day of [7, 21]) for (const off of [-near - 2, near + 2]) assert.equal(M.caught(B, day * M.DAY + off), day * M.DAY + off, 'and it comes loose again');
});

test('both vaults run on one clock, and the machine has none of its own', () => {
  assert.deepEqual([A.delay, A.window, A.limit], [B.delay, B.window, B.limit]);
  // v.window is the lab's window parameter; the browser's own window would be used as `window.` or `window[`.
  const own = /\b(Date|performance|setTimeout|setInterval|requestAnimationFrame|random|crypto|document|globalThis|fetch)\b|(?<![.\w])window\b/;
  const source = readFileSync(path.join(EX, 'src', 'model.js'), 'utf8').replace(/\/\/.*$/gm, '');
  assert.doesNotMatch(source, own);
  for (const bad of ['const t = Date.now()', 'window.setInterval(f, 1)', 'if (window) f()']) assert.match(bad, own, 'positive control');
});
