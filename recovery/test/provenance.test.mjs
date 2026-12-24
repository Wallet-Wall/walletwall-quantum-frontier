// Every claim the page makes, held against the pinned research bytes: the real registry passes, and each kind of false
// claim, altered byte or altered pin is refused for its own reason. In process and offline; the command-line refusals
// are in build.test.mjs. The research cache must be ready (tools/fetch-research.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import reg from '../claims/registry.mjs';
import { assemble, format, jcs, replay, sha512, typedNumerals } from '../tools/assemble.mjs';
import { ACTS, cellsOf, readVault } from '../tools/derive.mjs';
import { cacheDir, cacheProblem, commitPresent, readAt } from '../tools/research-cache.mjs';

const EX = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PINS = JSON.parse(readFileSync(path.join(EX, 'claims', 'pins.json'), 'utf8'));
const CACHE = cacheDir();
{ const problem = cacheProblem(CACHE); if (problem) throw new Error(`${problem}: run node recovery/tools/fetch-research.mjs`); }
const BYTES = readAt(CACHE, reg.meta.commit, Object.keys(PINS.files));

// Assemble the bundle with the registry, the bytes or the pins changed. Bytes: { path: Buffer | text | null }.
function run({ change = () => {}, bytes = {}, pins = PINS } = {}) {
  const r = structuredClone(reg);
  change(r);
  const read = (paths) => new Map(paths.map((p) => [p, p in bytes ? (bytes[p] === null ? null : Buffer.from(bytes[p])) : BYTES.get(p) ?? null]));
  return assemble({ reg: r, pins, read });
}
const real = run();
const S03 = 'evidence/gen2-stateful-conformance-03', V02 = 'evidence/gen2-verifier-conformance-02';
const beat = (r, id) => r.moments.flatMap((m) => m.beats).find((b) => b.id === id);
const by = (list, id) => list.find((x) => x.id === id);
const rule = (r, vault, act, phase) => r.rules.find((x) => x.vault === vault && x.act === act && x.when.phases.includes(phase));

test('precondition: the pinned research commit is in the research cache', () => {
  assert.match(reg.meta.commit, /^[0-9a-f]{40}$/);
  assert.ok(commitPresent(CACHE, reg.meta.commit), 'node recovery/tools/fetch-research.mjs');
});

test('the registry holds, claim by claim, against the pinned research', () => {
  assert.deepEqual(real.errors, []);
  assert.deepEqual(real.unavailable, []);
  assert.equal(real.bundle.moments.length, 8);
  assert.equal(real.bundle.moments.flatMap((m) => m.beats).length, 18);
});

test('the eight situations the exhibit was asked for are there, in order, and rest on the three merged studies', () => {
  assert.deepEqual(real.bundle.moments.map((m) => m.scenario), ['Normal operation', 'A lost credential', 'A verifier becoming unavailable', 'Guardians initiating recovery', 'A holder cancelling a request', 'A verifier becoming available again', 'Recovery reaching maturity', 'A recovery request expiring']);
  assert.deepEqual(real.bundle.studies.map((s) => s.pr), ['28', '29', '32']);
  for (const s of real.bundle.studies) for (const k of ['head', 'landed', 'vault']) assert.match(s[k], /^[0-9a-f]{40}$/, `${s.id} ${k}`);
  assert.equal(real.bundle.studies[2].landed, reg.meta.commit, 'the page is pinned to the merge of the documentation review');
});

// ---------------------------------------------------------------- false claims
const FALSE_CLAIMS = [
  ['a doorway said to be open that the lab saw refused', (r) => { beat(r, 'silent-2').doors.spend = 'open'; }, /beat silent-2: the copy relies on spend being open; the records show refused \(silent\.none\.left\)/],
  ['a doorway said to be refused that nobody tried', (r) => { beat(r, 'cancel-2').doors.spend = 'refused'; }, /beat cancel-2: the copy relies on spend being refused; the records show unmeasured/],
  ['a doorway said to be unmeasured that was tried', (r) => { beat(r, 'maturity-1').doors.executeRecovery = 'unmeasured'; }, /beat maturity-1: the copy relies on executeRecovery being unmeasured; the records show open/],
  ['a gate opened one second early', (r) => { beat(r, 'maturity-1').state.request.since = '604799'; }, /beat maturity-1: .*executeRecovery being open; the records show refused \(silent\.waiting\.replacing\.left, 604799 seconds after the request\)/],
  ['a gate said to be open one second after the second it was tried in', (r) => { beat(r, 'maturity-1').state.request.since = '604801'; }, /beat maturity-1: .*executeRecovery being open; the records show unmeasured \(silent\.open\.replacing\.left, 604801 seconds after the request\)/],
  ['a gate said to be open on a day nobody tried it', (r) => { beat(r, 'lost-3').state.request.since = '864000'; }, /beat lost-3: .*executeRecovery being open; the records show unmeasured \(answers\.open\.ordinary\.left, 864000 seconds after the request\)/],
  ['a request said to have run out a day after the second it was tried in', (r) => { beat(r, 'expiry-1').state.request.since = '1900800'; }, /beat expiry-1: .*executeRecovery being refused; the records show unmeasured \(silent\.expired\.replacing\.left, 1900800 seconds after the request\)/],
  ['a gate held open one second too long', (r) => { beat(r, 'expiry-1').state.request.since = '1814399'; }, /beat expiry-1: .*executeRecovery being refused; the records show open/],
  ['a second cancellation shown as accepted where the lab tried only a first', (r) => { beat(r, 'lost-2').state.used = '1'; }, /beat lost-2: .*cancelRecovery being open; the records show unmeasured \(answers\.waiting\.ordinary\.left, 0 seconds after the request, 1 cancellation used\)/],
  ['a gap at a moment the page cannot name', (r) => { r.gaps.find((g) => g.when.at).when.at = 'the day after'; }, /gap initiateVerifierRecovery: unknown moment the day after/],
  ['a doorway the first prototype does not have', (r) => { beat(r, 'ordinary-1').doors.initiateVerifierRecovery = 'open'; }, /beat ordinary-1: .*initiateVerifierRecovery being open; the records show absent/],
  ['a day moved by one', (r) => { by(r.figures, 'day-open').display = '8'; }, /figure day-open: days\(604800\) = 7, the page shows 8/],
  ['a balance changed by one unit', (r) => { by(r.figures, 'after-b-takeover').display = '999,999,001'; }, /figure after-b-takeover: int\(999999000\) = 999,999,000, the page shows 999,999,001/],
  ['a count of takeovers raised by one', (r) => { by(r.figures, 'takeovers').display = '19'; }, /figure takeovers: int\(18\) = 18, the page shows 19/],
  ['a figure of an unknown kind', (r) => { by(r.figures, 'mint').class = 'certain'; }, /figure mint: unknown class certain/],
  ['a value set before the run, passed off as a measurement', (r) => { by(r.figures, 'delay-w').class = 'measured'; }, /figure delay-w: registered as measured, and its source makes it setting/],
  ['a count passed off as a measurement', (r) => { by(r.figures, 'takeovers').class = 'measured'; }, /figure takeovers: registered as measured, and its source makes it derived/],
  ['a comparison of balances passed off as a measurement', (r) => { delete beat(r, 'lost-4').derived; }, /beat lost-4: speaks of the balance and is not marked derived/],
  ['a scene marked derived that compares nothing', (r) => { beat(r, 'silent-1').derived = true; }, /beat silent-1: is marked derived and compares nothing/],
  ['an act said to be accepted where nobody tried it', (r) => { by(r.acts, 'cancelRecovery').accepted.B.push('answers opening'); }, /act cancelRecovery: the copy has vault B accept it in answers first minutes, answers opening, silent first minutes; the records show answers first minutes, silent first minutes/],
  ['an acceptance the copy leaves out', (r) => { by(r.acts, 'initiateRecovery').accepted.A.pop(); }, /act initiateRecovery: the copy has vault A accept it in answers no request; the records show answers no request, answers run out/],
  ['a takeover said to be accepted during the wait', (r) => { const a = by(r.acts, 'executeRecovery'); a.when = 'in the first minutes of a wait, and ' + a.when; }, /act executeRecovery: its words speak of first minutes, opening, closing; the records show it accepted in opening, closing/],
  ['a withdrawal said to be accepted as the gate opened', (r) => { by(r.acts, 'cancelRecoveryByQuorum').when += ' And in the first second of day {{day-open}}.'; }, /act cancelRecoveryByQuorum: its words speak of first minutes, opening, closing; the records show it accepted in first minutes, closing/],
  ['a moment of acceptance that the words leave out', (r) => { const a = by(r.acts, 'spend'); a.when = a.when.replace('with no request, and ', ''); }, /act spend: its words speak of first minutes; the records show it accepted in no request, first minutes/],
  ['a moment of acceptance given to the other prototype', (r) => { const a = by(r.acts, 'initiateRecovery'); a.when = a.when.replace('In the first prototype', 'In the second prototype'); }, /act initiateRecovery: its words speak of no request; the records show it accepted in no request, run out \(vault A\)/],
  ['a rule that a sealed call contradicts', (r) => { rule(r, 'A', 'executeRecovery', 'waiting').says = 'allowed'; }, /rule A executeRecovery \(waiting, expired\): says allowed, and A:r1-one-second-early answered TooEarly/],
  ['a rule held open past the end of the window', (r) => { rule(r, 'B', 'executeRecovery', 'open').when.phases.push('expired'); }, /rule B executeRecovery \(open, expired\): says allowed, and B:b3-execution-at-expiry answered RecoveryExpired/],
  ['a rule with no sentence behind it', (r) => { rule(r, 'A', 'executeRecovery', 'open').quotes = []; }, /rule A executeRecovery \(open\): cites no sentence/],
  ['a rule taken from the other prototype\'s study', (r) => { rule(r, 'A', 'executeRecovery', 'open').quotes = ['shape']; }, /rule A executeRecovery \(open\): quote shape is from research\/GEN2-VERIFIER-CONFORMANCE-02\.md, which is not the study of vault A/],
  ['a rule resting on a sentence in the past tense', (r) => { r.rules.find((x) => x.vault === 'B' && x.act === 'cancelRecoveryByQuorum' && x.says === 'refused').quotes = ['withdrawal']; }, /rule B cancelRecoveryByQuorum \(waiting, open, expired\): quote withdrawal has none of the words is, are, can, cannot, blocks, answers/],
  ['a rule that says neither allowed nor refused', (r) => { rule(r, 'A', 'executeRecovery', 'open').says = 'accepted'; }, /rule A executeRecovery \(open\): says accepted, not allowed or refused/],
  ['two rules for one moment', (r) => { r.rules.push({ vault: 'A', act: 'executeRecovery', when: { phases: ['open'] }, says: 'refused', quotes: ['rules-a'] }); }, /rule A executeRecovery: 2 rules speak of answers\.open\.ordinary\.left/],
  ['a rule for a situation no request can be in', (r) => { rule(r, 'A', 'executeRecovery', 'open').when.phases = ['matured']; }, /rule A executeRecovery \(matured\): unknown stage matured/],
  ['a rule that lets an act through on a signature nobody checks', (r) => { r.rules.push({ vault: 'B', act: 'executeRecovery', when: { phases: ['open'], kind: 'ordinary' }, says: 'allowed', quotes: ['stands'] }); }, /rule B executeRecovery \(open\): says allowed in silent\.open\.ordinary\.left, where the silent verifier would have to check a signature/],
  ['one trial too many', (r) => { by(r.figures, 'trials').display = '80'; }, /figure trials: int\(79\) = 79, the page shows 80/],
  ['a doorway that quotes the other prototype\'s study', (r) => { by(r.acts, 'cancelRecovery').quotes.B.push('reset'); }, /act cancelRecovery: quote reset is from research\/GEN2-STATEFUL-CONFORMANCE-03\.md, which is not the study of vault B/],
  ['a scene that quotes the other prototype\'s study', (r) => { beat(r, 'ordinary-1').quotes.push('shape'); }, /beat ordinary-1: quote shape is from research\/GEN2-VERIFIER-CONFORMANCE-02\.md, which is not the study of vault A/],
  ['a limit that quotes the other study', (r) => { by(r.cases, 'named').quotes.push('not-shown-28'); }, /case named: quote not-shown-28 is from research\/GEN2-STATEFUL-CONFORMANCE-03\.md/],
  ['one word of a quotation changed', (r) => { const q = by(r.quotes, 'withdrawal'); q.quote = q.quote.replace('refused', 'accepted'); }, /quote withdrawal: not found word for word at research\/GEN2-VERIFIER-CONFORMANCE-02\.md:236/],
  ['a quotation cited one line away', (r) => { by(r.quotes, 'n-1').line = '294'; }, /quote n-1: not found word for word at research\/GEN2-DOCUMENTATION-REVIEW-01\.md:294/],
  ['a digit typed into copy', (r) => { beat(r, 'lost-2').say += ' It takes 7 days.'; }, /beat lost-2: numeral "7" typed into copy; make it a figure/],
  ['a figure that is not registered', (r) => { beat(r, 'lost-2').say += ' {{never-measured}}'; }, /beat lost-2: unknown figure never-measured/],
  ['a scene that does not follow from the one before it', (r) => { beat(r, 'silent-2').by = ['executeRecovery']; }, /beat silent-2: executeRecovery does not lead from the beat before it to this state/],
  ['a takeover that returns money', (r) => { beat(r, 'maturity-2').state.spent = []; }, /beat maturity-2: executeRecovery does not lead from the beat before it to this state/],
  ['a takeover that keeps the old key', (r) => { beat(r, 'maturity-2').state.holder = '1'; }, /beat maturity-2: executeRecovery does not lead/],
  ['a call that was never made', (r) => { beat(r, 'expiry-1').basis.push('B:b99'); }, /beat expiry-1: no sealed call B:b99/],
  ['an accepted call listed among the refusals', (r) => { by(r.acts, 'spend').tried.push('B:b1'); }, /act spend: B:b1 was accepted, and is listed as refused/],
  ['a limit whose recorded outcome was another', (r) => { by(r.cases, 'both').calls[0] = by(r.cases, 'both').calls[0].replace('IncomingPqRejected', 'ACCEPT'); }, /case both: rs:s3-execution-while-the-named-replacement-does-not-answer was IncomingPqRejected, the registry says ACCEPT/],
  ['a refusal left without plain words', (r) => { r.reasons = r.reasons.filter((x) => x.id !== 'TooEarly'); }, /no plain words for the sealed refusal TooEarly/],
  ['plain words for a refusal no doorway shows', (r) => { r.reasons.push({ id: 'BadNonce', short: 'Wrong number.', long: 'Wrong number.' }); }, /reason BadNonce explains a refusal no doorway shows/],
  ['an open decision that is not quoted from the review', (r) => { r.decisions.push('decided-by-us'); }, /decisions: unknown quote decided-by-us/],
  ['an act the wall does not have', (r) => { r.acts.pop(); }, /the registry's acts are .*; the wall's are /],
  ['a study named by a short commit', (r) => { r.studies[0].head = r.studies[0].head.slice(0, 8); }, /study S03: head is not a full commit/]
];
for (const [what, change, reason] of FALSE_CLAIMS) {
  test(`refused: ${what}`, () => {
    const { errors } = run({ change });
    assert.ok(errors.some((e) => reason.test(e)), `expected ${reason}, got:\n${errors.join('\n') || '(no error)'}`);
  });
}

// ---------------------------------------------------------------- altered bytes: four seals, one behind the other
const worldPath = `${V02}/records/world.json`;
const worldText = BYTES.get(worldPath).toString('utf8');
// The holder's spend with the verifier silent: refused in the lab's record, "accepted" in the altered one.
function alteredWorld() {
  const w = JSON.parse(worldText);
  const t = w.transitions.find((x) => x.closure === 'ra' && x.id === 'b2-spend');
  assert.equal(t.outcome, 'PqRejected', 'the call to alter is the refused spend');
  t.outcome = 'ACCEPT';
  return JSON.stringify(w);
}
// The second package rewritten around a changed record until its bytes, checksums, manifest, identity and pins all agree.
function resealed(change) {
  const w = JSON.parse(worldText);
  change((closure, id) => w.transitions.find((t) => t.closure === closure && t.id === id));
  const world = JSON.stringify(w), before = PINS.files[worldPath], after = sha512(Buffer.from(world));
  const swap = (p) => BYTES.get(p).toString('utf8').split(before).join(after), manifest = swap(`${V02}/MANIFEST.wwip.json`);
  const bytes = { [worldPath]: world, [`${V02}/SHA512SUMS`]: swap(`${V02}/SHA512SUMS`), [`${V02}/MANIFEST.wwip.json`]: manifest, [`${V02}/MANIFEST.wwip.identity.txt`]: `${sha512('walletwall.integrity/0.1/manifest\0' + jcs(JSON.parse(manifest)))}  MANIFEST.wwip.json\n` };
  return run({ bytes, pins: repin(bytes) }).errors;
}
const repin = (changed) => ({ ...PINS, files: { ...PINS.files, ...Object.fromEntries(Object.entries(changed).map(([p, b]) => [p, sha512(Buffer.from(b))])) } });

test('an altered record is refused at each seal in turn, however much of the package is rewritten to match', () => {
  const world = alteredWorld(), before = PINS.files[worldPath], after = sha512(Buffer.from(world));
  // 1. The bytes alone: they no longer equal their pin.
  let bytes = { [worldPath]: world };
  assert.ok(run({ bytes }).errors.some((e) => e.startsWith(`${worldPath}: the bytes at `) && e.endsWith('do not match their pin in pins.json')));
  // 2. The pin rewritten too: the sealed package's own checksums and manifest disagree.
  let r = run({ bytes, pins: repin(bytes) });
  assert.ok(r.errors.some((e) => e === `${worldPath}: SHA-512 differs from the sealed package's SHA512SUMS`), r.errors.join('\n'));
  assert.ok(r.errors.some((e) => e === `${worldPath}: SHA-512 differs from the sealed package's manifest`));
  // 3. Checksums and manifest rewritten too: the manifest no longer has the identity the lab recorded.
  const swap = (p) => BYTES.get(p).toString('utf8').split(before).join(after);
  bytes = { ...bytes, [`${V02}/SHA512SUMS`]: swap(`${V02}/SHA512SUMS`), [`${V02}/MANIFEST.wwip.json`]: swap(`${V02}/MANIFEST.wwip.json`) };
  r = run({ bytes, pins: repin(bytes) });
  assert.deepEqual(r.errors, [`${V02}: the manifest does not have its recorded identity`]);
  // 4. The identity rewritten as well: the record now contradicts the plan the lab wrote before it ran.
  const identity = sha512('walletwall.integrity/0.1/manifest\0' + jcs(JSON.parse(bytes[`${V02}/MANIFEST.wwip.json`])));
  bytes = { ...bytes, [`${V02}/MANIFEST.wwip.identity.txt`]: `${identity}  MANIFEST.wwip.json\n` };
  r = run({ bytes, pins: repin(bytes) });
  assert.ok(r.errors.some((e) => /vault B: ra b2-spend: recorded ACCEPT, planned PqRejected/.test(e)), r.errors.join('\n'));
});

test('a record that contradicts itself is refused even inside a package that is sealed again', () => {
  assert.deepEqual(resealed(() => {}), [], 'positive control: sealing again changes nothing by itself');
  assert.deepEqual(resealed((t) => { t('ra', 'b2-spend').storageUnchanged = false; }), ['ra b2-spend: refused, and the storage changed']);
  // a takeover that brings back what an earlier spend sent out
  assert.deepEqual(resealed((t) => { t('ra', 'b4-execution-with-the-verifier-answering').afterTrial.assetBalance = '1000000000'; }), ['balances: ra b4-execution-with-the-verifier-answering: executeRecovery changed the balance by 1000']);
  // a wait one second short: once where a call sits on that very second, once where only the state machine can notice
  const sooner = (r) => { r.executableAt = String(Number(r.executableAt) - 1); };
  assert.match(resealed((t) => sooner(t('ra', 'b3').after.request)).join('\n'), /^vault B: two outcomes for executeRecovery in silent\.open\.replacing\.left: /);
  assert.deepEqual(resealed((t) => sooner(t('ra', 'b1-ordinary-initiation').afterTrial.request)), ['state machine, B:b1-ordinary-initiation: the recorded wait is not the delay', 'state machine, B:b1-ordinary-initiation: the recorded window is not the window']);
});

test('a call made at a moment the page has no words for is refused', () => {
  // a request of the second study recorded as if it had been made 2,000 seconds earlier: calls of its first minutes are then
  // neither in the first minutes nor at an edge
  const errors = resealed((t) => { const r = t('ra', 'b3').after.request; r.initiatedAt = String(Number(r.initiatedAt) - 2000); });
  assert.ok(errors.some((e) => /^vault B: b3-[a-z-]+ was made 20\d\d seconds after the request, a moment the page has no words for$/.test(e)), errors.join('\n'));
});

test('pins must be for this commit, cover every cited file, and name no other', () => {
  const rel = `${S03}/records/world.json`;
  assert.ok(run({ pins: { ...PINS, commit: 'e'.repeat(40) } }).errors.some((e) => /^pins\.json was written for research commit e{40}/.test(e)));
  const { [rel]: gone, ...rest } = PINS.files;
  assert.ok(gone && run({ pins: { ...PINS, files: rest } }).errors.includes(`${rel}: cited but not pinned (run --pin after reviewing it)`));
  assert.ok(run({ pins: { ...PINS, files: { ...PINS.files, 'docs/OTHER.md': gone } } }).errors.includes('docs/OTHER.md: pinned but no longer cited'));
});

test('a cited file that the pinned commit lacks makes the claims unavailable, not wrong', () => {
  const r = run({ bytes: { [reg.quotes[0].file]: null } });
  assert.deepEqual(r.unavailable, [reg.quotes[0].file]);
  assert.equal(r.bundle, null);
});

// ---------------------------------------------------------------- the sorting of calls into situations
const loaded = Object.fromEntries(reg.vaults.map((v) => {
  const dir = reg.studies.find((s) => s.id === v.study).dir, json = (p) => JSON.parse(BYTES.get(`${dir}/${p}`).toString('utf8'));
  return [v.id, { plan: json('inputs/plan.json'), world: json('records/world.json'), closure: v.closure }];
}));
const at = (doc, pointer) => pointer.split('/').slice(1).reduce((x, k) => x[k], doc);

test('every call the page carries points at the lab\'s own plan and record of that call, and says if it was tried on a copy', () => {
  let n = 0;
  for (const [id, v] of Object.entries(real.bundle.vaults)) for (const [call, c] of Object.entries(v.calls)) {
    const plan = at(loaded[id].plan, c.plan), world = at(loaded[id].world, c.world);
    assert.deepEqual([plan.id, world.id, world.closure, world.outcome, plan.what], [call, call, v.closure, c.outcome, c.what], `${id}:${call}`);
    // the plan calls it a trial, and the record holds the state the lab put back
    assert.deepEqual([Boolean(plan.trial), Boolean(world.restored)], [c.trial, c.trial], `${id}:${call}`);
    n++;
  }
  assert.equal(String(n), real.bundle.figures.calls.raw);
});

test('a cancellation carries how many had been used before it, as the lab recorded that', () => {
  const used = {};
  for (const [id, v] of Object.entries(real.bundle.vaults)) for (const [call, c] of Object.entries(v.calls)) {
    if (c.act !== 'cancelRecovery') { assert.equal(c.used, '', `${id}:${call} is not counted`); continue; }
    // a trial's record holds the count the lab put back; a call on the vault itself was accepted, and raised the count by one
    const { restored, after } = at(loaded[id].world, c.world);
    assert.equal(c.used, restored ? restored.challengesUsed : String(Number((after.closureReports || after).challengesUsed) - 1), `${id}:${call}`);
    if (c.proper) (used[`${c.used} ${c.outcome === 'ACCEPT' ? 'accepted' : c.outcome}`] ??= []).push(`${id}:${call}`);
  }
  assert.deepEqual(used['1 accepted'], ['A:r9', 'B:b10'], 'by hand: the two second cancellations');
  assert.equal(used['2 accepted'], undefined, 'and there was never a third');
  assert.ok(used['0 accepted'].length > 8 && used['2 ChallengeExhausted'].length > 3, 'positive control');
});

test('the notes beside the counts hold: what was not a trial moved the vault on, and one seat named twice was refused', () => {
  assert.equal(by(reg.figures, 'trials').caveat, 'The other calls moved the vault itself on.');
  assert.equal(by(reg.figures, 'quorum-w').caveat, 'One seat named twice was refused.');
  for (const [id, v] of Object.entries(real.bundle.vaults)) {
    const kept = Object.values(v.calls).filter((c) => c.proper && ACTS.includes(c.act) && !c.trial);
    assert.ok(kept.length > 10 && kept.every((c) => c.outcome === 'ACCEPT'), `vault ${id}: a call on the vault itself was refused`);
    const { plan, world } = loaded[id], outcome = new Map(world.transitions.filter((t) => t.closure === v.closure).map((t) => [t.id, t.outcome]));
    const twice = plan.closures.find((k) => k.id === v.closure).script.filter((s) => s.seats && new Set(s.seats.map((x) => String(x[0]))).size < s.seats.length);
    assert.ok(twice.length && twice.every((s) => outcome.get(s.id) !== 'ACCEPT'), `vault ${id}: one seat named twice`);
  }
});

test('a doorway is decided by properly made calls only, and by every one of them', () => {
  for (const [id, v] of Object.entries(real.bundle.vaults)) {
    const filed = Object.entries(v.cells).flatMap(([key, row]) => Object.entries(row).flatMap(([act, cell]) => cell.calls.map((c) => [c, key, act, cell.outcome])));
    for (const [c, key, act, outcome] of filed) assert.deepEqual([v.calls[c].proper, v.calls[c].faults, v.calls[c].key, v.calls[c].act, v.calls[c].outcome], [true, [], key, act, outcome], `${id}:${c}`);
    const proper = Object.entries(v.calls).filter(([c, x]) => x.proper && ACTS.includes(x.act) && !/^replay/.test(loaded[id].plan.closures.find((k) => k.id === v.closure).script.find((s) => s.id === c).act)).map(([c]) => c);
    assert.deepEqual(filed.map(([c]) => c).sort(), proper.sort(), `vault ${id}: each properly made call is in exactly one cell`);
    assert.ok(Object.values(v.calls).some((x) => x.faults.length), 'positive control: the vault also met badly made calls');
  }
});

test('two outcomes for one act in one situation stop the derivation', () => {
  const call = (id, outcome, more = {}) => ({ id, act: 'spend', key: 'answers.none.left', outcome, proper: true, ...more });
  assert.deepEqual(cellsOf([call('a', 'ACCEPT'), call('b', 'ACCEPT')]), { 'answers.none.left': { spend: { outcome: 'ACCEPT', calls: ['a', 'b'] } } });
  assert.throws(() => cellsOf([call('a', 'ACCEPT'), call('b', 'PqRejected')]), /two outcomes for spend in answers\.none\.left: ACCEPT \(a\) and PqRejected \(b\)/);
  assert.deepEqual(cellsOf([call('a', 'ACCEPT'), call('b', 'PqRejected', { proper: false })]), { 'answers.none.left': { spend: { outcome: 'ACCEPT', calls: ['a'] } } }, 'a badly made call decides nothing');
});

test('the waiting periods come from the records: tried on both sides of both edges', () => {
  const opens = 604800, closes = 1814400;
  for (const id of ['A', 'B']) {
    const calls = readVault(loaded[id]).calls.filter((c) => c.proper && c.act === 'executeRecovery' && c.since !== null);
    const outcome = (since) => [...new Set(calls.filter((c) => c.since === since).map((c) => c.outcome))];
    assert.deepEqual([opens - 1, opens, closes - 1, closes].map(outcome), [['TooEarly'], ['ACCEPT'], ['ACCEPT'], ['RecoveryExpired']], `vault ${id}`);
  }
});

test('a rule is somebody\'s sentence, and the page can tell it from a measurement', () => {
  const { rules, quotes, vaults, studies } = real.bundle;
  assert.ok(rules.length > 15, `positive control: ${rules.length} rules`);
  const record = (vault) => studies.find((s) => s.id === vaults[vault].study);
  for (const r of rules) for (const q of r.quotes) {
    const own = [record(r.vault).record, record(r.vault).results, 'research/GEN2-DOCUMENTATION-REVIEW-01.md'];
    assert.ok(own.includes(quotes[q].file), `${r.vault} ${r.act}: ${quotes[q].file}`);
    // The studies state a rule in the present tense and report a measurement in the past.
    assert.match(quotes[q].quote, /\b(is|are|can|cannot|blocks|answers)\b/i, `${r.vault} ${r.act}: ${q}`);
  }
  assert.deepEqual(rules.filter((r) => r.act === 'spend').map((r) => [r.vault, r.when.verifier, r.says]), [['B', 'answers', 'allowed']], 'that a silent verifier stops a spend is on record as measured, not as a rule');
  // The clock both studies state, word for word, is what the takeover rests on between the seconds it was tried in.
  assert.match(quotes['rules-a'].quote, /^a request is executable from the second it becomes executable and no longer in the second it expires/);
  assert.match(quotes.stands.quote, /can be executed after its delay .* and expires if nobody executes it/);
  assert.match(quotes['expired-b'].quote, /deadlines are inclusive and expiries exclusive/);
  assert.deepEqual(rules.filter((r) => r.vault === 'B' && r.act === 'executeRecovery' && r.when.kind === 'replacing' && r.says === 'refused').map((r) => r.quotes), [['stands', 'expired-b']], 'one gives the wait and the end, the other the very second');
  // Of a request for a new key alone the documents of the second study only say that there is a delay and a window. That
  // defines the prototype and says nothing about when such a request can be carried out, so it is nobody's rule.
  assert.deepEqual(rules.filter((r) => r.vault === 'B' && r.act === 'executeRecovery').map((r) => r.when.kind), ['replacing', 'replacing', 'replacing']);
  assert.ok(quotes.shape && !rules.some((r) => r.quotes.includes('shape')), 'a definition is not a rule');
  // The holder's cancellation in the second prototype was tried in the first minutes only. For later days a sentence has to
  // say that nothing but the count ends it.
  assert.ok(rules.find((r) => r.vault === 'B' && r.act === 'cancelRecovery' && r.says === 'allowed').quotes.some((q) => /still works, while its count for the epoch is not spent$/.test(quotes[q].quote)), 'the count alone ends it');
  // So were the guardians' withdrawal and the spend once its verifier answers again. That both work again is not enough: the
  // sentence has to speak of the whole time the request is pending.
  for (const act of ['cancelRecoveryByQuorum', 'spend']) assert.ok(rules.find((r) => r.vault === 'B' && r.act === act && r.says === 'allowed').quotes.some((q) => /The verifier answers again while a replacing request is pending/.test(quotes[q].quote)), `${act}: for as long as the request is pending`);
  for (const v of ['A', 'B']) assert.deepEqual([...new Set(rules.filter((r) => r.vault === v && r.act === 'executeRecovery').map((r) => `${r.when.phases.join(' ')}: ${r.says}`))].sort(), ['open: allowed', 'waiting expired: refused'], v);
});

test('the state machine is held against what each accepted call left behind', () => {
  const data = { vaults: real.bundle.vaults, acts: real.bundle.acts, gaps: real.bundle.gaps, rules: real.bundle.rules };
  for (const id of ['A', 'B']) {
    const calls = readVault(loaded[id]).calls;
    assert.deepEqual(replay(data, id, calls, '1000'), []);
    const accepted = (act) => calls.findIndex((c) => c.proper && c.outcome === 'ACCEPT' && c.act === act);
    const altered = (i, change) => calls.map((c, k) => (k === i ? { ...c, after: change(structuredClone(c.after)) } : c));
    const lies = [
      ['cancelRecovery', (a) => ({ ...a, challengesUsed: '7' }), /cancellations, the lab recorded 7/],
      ['cancelRecoveryByQuorum', (a) => ({ ...a, request: { initiatedAt: '0', executableAt: '604800', expiresAt: '1814400' } }), /request none, the lab recorded live/],
      ['initiateRecovery', (a) => ({ ...a, request: { ...a.request, executableAt: String(Number(a.request.executableAt) + 1) } }), /the recorded wait is not the delay/],
      ['executeRecovery', (a) => ({ ...a, assetBalance: String(Number(a.assetBalance) + 1000) }), /what was spent differs from the record/],
      ['spend', (a) => ({ ...a, assetBalance: String(Number(a.assetBalance) + 1000) }), /what was spent differs from the record/]
    ];
    for (const [act, change, reason] of lies) assert.ok(replay(data, id, altered(accepted(act), change), '1000').some((p) => reason.test(p)), `vault ${id}, ${act}: ${reason}`);
  }
  assert.deepEqual(replay(data, 'A', [], '1000'), ['state machine, A: no accepted call was replayed'], 'an empty replay is not a pass');
});

// ---------------------------------------------------------------- the small parts
test('a sealed value is displayed only in a form it fits', () => {
  assert.deepEqual(['1000000000', '1000', '0'].map((x) => format(x, 'int')), ['1,000,000,000', '1,000', '0']);
  assert.deepEqual([format('604800', 'days'), format('604800', 'dayword'), format('1209600', 'dayword'), format('2', 'word')], ['7', 'seven', 'fourteen', 'two']);
  assert.deepEqual([format('604799', 'days'), format('604799', 'dayword'), format('-1', 'int'), format('1.5', 'int'), format('99', 'word'), format('7', 'percent'), format(undefined, 'int')], [null, null, null, null, null, null, null]);
});

test('digits in copy are allowed as names and nowhere else', () => {
  assert.deepEqual(typedNumerals('Key 1 and key 2, verifier 2, day 0, ML-DSA-65, {{day-open}}.'), []);
  assert.deepEqual(typedNumerals('After 7 days, on day 21, 1,000 units and key 12.'), ['7', '21,', '1,000', '12.']);
});

test('the data bundle is canonical text without JSON numbers', () => {
  assert.equal(jcs({ b: ['x', null, true], a: '1' }), '{"a":"1","b":["x",null,true]}');
  assert.throws(() => jcs({ a: { b: 1 } }), /JSON number at \/a\/b/);
  assert.equal(jcs(real.bundle), real.canonical);
  assert.equal(sha512(real.canonical), real.digest);
});
