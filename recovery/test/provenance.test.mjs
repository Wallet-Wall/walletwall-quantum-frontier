// Every claim the page makes, held against the pinned research bytes: the real registry passes, and each kind of false
// claim, altered byte or altered pin is refused for its own reason. In process and offline; the command-line refusals
// are in build.test.mjs. The research cache must be ready (tools/fetch-research.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import reg from '../claims/registry.mjs';
import { assemble, committedAt, format, jcs, replay, sha512, typedNumerals } from '../tools/assemble.mjs';
import { ACTS, cellsOf, readVault } from '../tools/derive.mjs';
import { cacheDir, cacheProblem, commitAt, commitPresent, readAt } from '../tools/research-cache.mjs';

const EX = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PINS = JSON.parse(readFileSync(path.join(EX, 'claims', 'pins.json'), 'utf8'));
const CACHE = cacheDir();
{ const problem = cacheProblem(CACHE); if (problem) throw new Error(`${problem}: run node recovery/tools/fetch-research.mjs`); }
const BYTES = readAt(CACHE, reg.meta.commit, Object.keys(PINS.files)), COMMIT = commitAt(CACHE, reg.meta.commit);

// Assemble the bundle with the registry, the bytes or the pins changed. Bytes: { path: Buffer | text | null }.
function run({ change = () => {}, bytes = {}, pins = PINS, commit = COMMIT } = {}) {
  const r = structuredClone(reg);
  change(r);
  const read = (paths) => new Map(paths.map((p) => [p, p in bytes ? (bytes[p] === null ? null : Buffer.from(bytes[p])) : BYTES.get(p) ?? null]));
  return assemble({ reg: r, pins, read, commit });
}
const real = run();
const S03 = 'evidence/gen2-stateful-conformance-03', V02 = 'evidence/gen2-verifier-conformance-02', R04 = 'evidence/gen2-recovery-conformance-04';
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

test('the eight situations the exhibit was asked for are there, in order, and the page names the four merged studies', () => {
  assert.deepEqual(real.bundle.moments.map((m) => m.scenario), ['Normal operation', 'A lost credential', 'A verifier becoming unavailable', 'Guardians initiating recovery', 'A holder cancelling a request', 'A verifier becoming available again', 'Recovery reaching maturity', 'A recovery request expiring']);
  assert.deepEqual(real.bundle.studies.map((s) => s.pr), ['28', '29', '32', '34']);
  for (const s of real.bundle.studies) for (const k of ['head', 'landed', 'vault']) assert.match(s[k], /^[0-9a-f]{40}$/, `${s.id} ${k}`);
  assert.equal(real.bundle.studies[3].landed, reg.meta.commit, 'the page is pinned to the merge of the newest of them');
  // the scenes are the two first runs' alone
  for (const b of real.bundle.moments.flatMap((m) => m.beats)) for (const ref of b.basis) assert.match(ref, /^[AB]:/, `${b.id}: ${ref}`);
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
  ['a research cutoff moved by a day', (r) => { by(r.figures, 'cutoff').display = 'December 22, 2026'; }, /figure cutoff: date\(1798061125\) = December 23, 2026, the page shows December 22, 2026/],
  ['a research cutoff passed off as a measurement', (r) => { by(r.figures, 'cutoff').class = 'measured'; }, /figure cutoff: registered as measured, and its source makes it derived/],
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

// ---------------------------------------------------------------- the research cutoff
test('the research cutoff is the day of the pinned commit, read from bytes that hash to its name', () => {
  // by hand, from `git cat-file commit`: the committer line of the pinned commit ends "1798061125 -0700", and that second
  // is 2026-12-23 21:25:25 UTC
  const { raw, display, form } = real.bundle.figures.cutoff;
  assert.deepEqual([raw, display, form], ['1798061125', 'December 23, 2026', 'date']);
  // the same commit with its time moved on by a day: another commit, whatever the page says
  const altered = Buffer.from(COMMIT.toString('latin1').replace(/^(committer .*> )\d+/m, (all, who) => who + (Number(raw) + 86400)), 'latin1');
  assert.ok(!altered.equals(COMMIT), 'the control changes the commit');
  for (const commit of [altered, Buffer.alloc(0)]) {
    const r = run({ commit, change: (x) => { by(x.figures, 'cutoff').display = 'December 24, 2026'; } });
    assert.deepEqual([r.errors, r.bundle], [[`the bytes given for research commit ${reg.meta.commit} do not hash to it`], null]);
  }
});

test('the time of a commit comes from its header, never from its message, and nobody\'s address travels with it', () => {
  const commit = (header, message) => Buffer.from(`tree ${'a'.repeat(40)}\nauthor A <a@example.invalid> 1 +0000\n${header}\n${message}\n`);
  assert.equal(committedAt(commit('committer B <b@example.invalid> 86400 -0700\n', 'committer C <c@example.invalid> 172800 +0000')), '86400');
  assert.equal(committedAt(commit('gpgsig x\n', 'committer C <c@example.invalid> 172800 +0000')), '', 'a header without a committer names no time');
  const people = COMMIT.toString('utf8').match(/[^\s<]+@[^\s>]+/g);
  assert.ok(people.length, 'positive control: the commit itself names addresses');
  for (const who of people) assert.ok(!real.canonical.includes(who), 'an address from the commit is in the bundle');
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

test('every call carries how many cancellations had been used before it, as the lab recorded that', () => {
  const used = {};
  for (const [id, v] of Object.entries(real.bundle.vaults)) {
    // the vault's own run, in order: a trial's record holds the count the lab put back, and any other call leaves the next one its count
    const before = {}; let n = '0';
    for (const t of loaded[id].world.transitions.filter((x) => x.closure === v.closure)) {
      before[t.id] = t.restored ? t.restored.challengesUsed : n;
      const after = !t.restored && t.after && (t.after.closureReports || t.after).challengesUsed; if (after) n = after;
    }
    for (const [call, c] of Object.entries(v.calls)) assert.equal(c.used, before[call], `${id}:${call}`);
  }
  for (const [id, v] of Object.entries(real.bundle.vaults)) for (const [call, c] of Object.entries(v.calls)) {
    if (c.act === 'cancelRecovery' && c.proper) (used[`${c.used} ${c.outcome === 'ACCEPT' ? 'accepted' : c.outcome}`] ??= []).push(`${id}:${call}`);
  }
  assert.deepEqual(used['1 accepted'], ['A:r9', 'B:b10'], 'by hand: the two second cancellations');
  assert.equal(used['2 accepted'], undefined, 'and there was never a third');
  assert.ok(used['0 accepted'].length > 8 && used['2 ChallengeExhausted'].length > 3, 'positive control');
});

test('the notes beside the counts hold: what was not a trial moved the vault on, and one seat named twice was refused', () => {
  for (const id of ['trials', 'later-trials']) assert.deepEqual([/^Of the \{\{[a-z-]+\}\} properly made calls /.test(by(reg.figures, id).meaning), by(reg.figures, id).caveat], [true, 'The others moved the vault itself on.'], id);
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

// ---------------------------------------------------------------- what a later study adds
// By hand, from the plans and records of Gen-2 recovery conformance 04: every properly made call of the six acts that meets
// a doorway the wall leaves dashed. vault:call, seconds since the request (- with none), act, cancellations used by then,
// outcome, how the last request ended (- while one is on record, or before the first), and whether it was tried on a copy.
const LATER = `
dc:a1-cancellation-one-second-before-maturity 604799 cancelRecovery 0 ACCEPT - copy
dc:k4 1 cancelRecovery 1 ACCEPT - line
vc:p0-cancellation-with-nothing-recorded - cancelRecovery 0 NoRecovery - copy
vc:p0-withdrawal-with-nothing-recorded - cancelRecoveryByQuorum 0 NoRecovery - copy
vc:p1-cancellation-with-the-verifier-dead-in-the-last-live-second 1814399 cancelRecovery 0 ACCEPT - copy
vc:p1-withdrawal-with-the-verifier-dead-in-the-last-live-second 1814399 cancelRecoveryByQuorum 0 GuardianPqRejected(0) - copy
vc:p2-spend-in-the-second-of-its-deadline 1010 spend 0 ACCEPT - copy
vc:p2-cancellation-in-the-second-of-its-deadline 1050 cancelRecovery 0 ACCEPT - copy
vc:p2-cancellation-one-second-before-maturity 604799 cancelRecovery 0 ACCEPT - copy
vc:p2-cancellation-at-maturity 604800 cancelRecovery 0 ACCEPT - copy
vc:p2-cancellation-in-the-last-live-second 1814399 cancelRecovery 0 ACCEPT - copy
vc:p2-cancellation-at-the-expiry 1814400 cancelRecovery 0 NoRecovery - copy
vc:p2-withdrawal-in-the-second-of-its-deadline 1060 cancelRecoveryByQuorum 0 ACCEPT - copy
vc:p2-withdrawal-in-the-last-live-second 1814399 cancelRecoveryByQuorum 0 ACCEPT - copy
vc:p2-withdrawal-at-the-expiry 1814400 cancelRecoveryByQuorum 0 NoRecovery - copy
vc:p2-second-replacing-initiation 1070 initiateVerifierRecovery 0 RecoveryLive - copy
vc:p2-second-replacing-initiation-in-the-last-live-second 1814399 initiateVerifierRecovery 0 RecoveryLive - copy
vc:p2-second-replacing-initiation-at-the-expiry 1814400 initiateVerifierRecovery 0 VerifierAvailable - copy
vc:p2-second-ordinary-initiation 1072 initiateRecovery 0 RecoveryLive - copy
vc:p2-second-ordinary-initiation-in-the-last-live-second 1814399 initiateRecovery 0 RecoveryLive - copy
vc:p2-second-ordinary-initiation-at-the-expiry 1814400 initiateRecovery 0 ACCEPT - copy
vc:p2-execution-one-second-before-maturity 604799 executeRecovery 0 TooEarly - copy
vc:p2-execution-in-the-last-live-second 1814399 executeRecovery 0 ACCEPT - copy
vc:p2-execution-at-the-expiry 1814400 executeRecovery 0 RecoveryExpired - copy
vc:p2-spend-at-maturity 604800 spend 0 ACCEPT - copy
vc:p3-cancellation-after-the-execution - cancelRecovery 0 NoRecovery taken copy
vc:p4-cancellation-in-the-last-live-second 1814399 cancelRecovery 0 ACCEPT - copy
vc:p4-cancellation-at-the-expiry 1814400 cancelRecovery 0 NoRecovery - copy
vc:p4-execution-one-second-before-maturity 604799 executeRecovery 0 TooEarly - copy
vc:p4-execution-at-the-expiry 1814400 executeRecovery 0 RecoveryExpired - copy
vc:p5 1814399 executeRecovery 0 ACCEPT - line
ve:e2-ordinary-initiation 13 initiateRecovery 0 RecoveryLive - copy
ve:e7-replacing-initiation - initiateVerifierRecovery 1 VerifierAvailable cancelled copy
ve:e11-spend - spend 2 ACCEPT cancelled copy
ve:e11-ordinary-initiation - initiateRecovery 2 ACCEPT cancelled copy
ve:e14-replacing-initiation-in-the-last-live-second 1814399 initiateVerifierRecovery 2 RecoveryLive - copy
ve:e14-ordinary-initiation-in-the-last-live-second 1814399 initiateRecovery 2 RecoveryLive - copy
ve:e14-spend-at-the-expiry 1814400 spend 2 ACCEPT - copy
ve:e14-execution-at-the-expiry 1814400 executeRecovery 2 RecoveryExpired - copy
ve:e15-spend-at-the-expiry 1814400 spend 2 PqRejected - copy
ve:e16-spend 1814501 spend 2 ACCEPT - copy
ve:e17 1814600 initiateRecovery 2 ACCEPT - line
ve:e17-replacing-initiation 1 initiateVerifierRecovery 2 RecoveryLive - copy
`.trim().split('\n').map((l) => l.split(' '));
const OFF_THE_STOPS = ['vc:p2-spend-in-the-second-of-its-deadline 1010', 'vc:p2-cancellation-in-the-second-of-its-deadline 1050', 'vc:p2-withdrawal-in-the-second-of-its-deadline 1060', 'vc:p2-second-replacing-initiation 1070', 'vc:p2-second-ordinary-initiation 1072', 've:e16-spend 1814501', 've:e17 1814600'];
// By hand, from the same plans and records: the earlier calls that the lab kept and sent again in the vaults the page shows, with
// nothing in them out of date. The same columns, and last the call that was kept. Two more meet doorways that the wall's own
// runs had filled.
const AGAIN = `
ve:e11-the-same-initiation-sent-again - initiateVerifierRecovery 2 VerifierAvailable cancelled copy e10-replacing-initiation
ve:e14-the-same-initiation-at-the-expiry 1814400 initiateVerifierRecovery 2 VerifierAvailable - copy e14-replacing-initiation-in-the-last-live-second
ve:e14-the-same-ordinary-initiation-at-the-expiry 1814400 initiateRecovery 2 ACCEPT - copy e14-ordinary-initiation-in-the-last-live-second
ve:e15-the-same-initiation-in-the-last-live-second 1814399 initiateVerifierRecovery 2 RecoveryLive - copy e14-replacing-initiation-in-the-last-live-second
ve:e15-the-same-initiation-at-the-expiry 1814400 initiateVerifierRecovery 2 ACCEPT - copy e14-replacing-initiation-in-the-last-live-second
ve:e16-the-same-initiation-sent-again 1814502 initiateVerifierRecovery 2 VerifierAvailable - copy e14-replacing-initiation-in-the-last-live-second
ve:e16-the-same-ordinary-initiation-sent-again 1814503 initiateRecovery 2 ACCEPT - copy e14-ordinary-initiation-in-the-last-live-second
`.trim().split('\n').map((l) => l.split(' '));
const AGAIN_AGREE = ['ve:e4-the-same-initiation-sent-again', 've:e8-the-same-initiation-sent-again'];
const doc = (p) => JSON.parse(BYTES.get(`${R04}/${p}`).toString('utf8'));
const FILES = { dc: ['inputs/plan-delayed-counted.json', 'records/delayed-counted/world.json'], dz: ['inputs/plan-delayed-zero.json', 'records/delayed-zero/world.json'], vc: ['inputs/plan-verifier.json', 'records/verifier/world.json'], ve: ['inputs/plan-verifier.json', 'records/verifier/world.json'], vz: ['inputs/plan-verifier.json', 'records/verifier/world.json'] };

const asRow = ([ref, c]) => [ref, c.since || '-', c.act, c.used, c.outcome, c.ended || '-', c.trial ? 'copy' : 'line', ...(c.again ? [c.again] : [])].join(' ');
test('the forty-three observations of the later study are there, each with its vault, its second and its outcome', () => {
  const calls = Object.entries(real.bundle.later.calls), made = calls.filter(([, c]) => c.again === '');
  assert.equal(LATER.length, 43);
  assert.deepEqual(made.map(asRow).sort(), LATER.map((r) => r.join(' ')).sort());
  for (const [ref, c] of calls) assert.equal(`${c.vault}:`, ref.slice(0, 3), ref);
  const off = made.filter(([, c]) => c.since !== '' && Number(c.since) > 1000 && !['604799', '604800', '1814399', '1814400'].includes(c.since));
  assert.deepEqual(off.map(([ref, c]) => `${ref} ${c.since}`).sort(), [...OFF_THE_STOPS].sort(), 'the seven at seconds the wall has no stop for keep their own second');
});

test('an earlier call that the lab sent again is told apart from the forty-three: seven meet dashed doorways, each named with the call it repeats', () => {
  const again = Object.entries(real.bundle.later.calls).filter(([, c]) => c.again !== '');
  assert.equal(AGAIN.length, 7);
  assert.deepEqual(again.map(asRow).sort(), AGAIN.map((r) => r.join(' ')).sort());
  assert.deepEqual([...real.agreeAgain].sort(), AGAIN_AGREE);
  for (const ref of AGAIN_AGREE) assert.ok(!(ref in real.bundle.later.calls) && !real.agree.includes(ref), ref);
});

// By hand, from the plans and the records: every earlier call that the lab sent again in the vaults of this page, and whether
// nothing in it was out of date: the key and the verifier that its signatures name, the seats, the nonce, the deadline and, for an
// act on a request, that very request. The lab refused every one that was.
const SENT_AGAIN = {
  A: { 'r3-executed-again': false, 'r8-cancellation-of-the-earlier-request-replayed': false, 'r8-possession-made-for-the-earlier-request': false, 'r11-quorum-cancel-replayed': false, 'r12-initiation-replayed': false, 'r14c-cancellation-signed-for-the-withdrawn-request': false, 'r20-execution-replayed': false },
  B: { 'b1-earlier-spend-sent-again': true, 'b5-first-initiation-sent-again': false, 'b7-earlier-cancellation-sent-again': false, 'b9-earlier-proof-sent-again': false, 'b12-earlier-spend-sent-again': false, 'b12-earlier-approvals-sent-again': false, 'b12-execution-sent-again': false },
  ve: Object.fromEntries([...AGAIN.map((r) => r[0]), ...AGAIN_AGREE].map((ref) => [ref.slice(3), true])),
  vc: {}, dc: {}, dz: {}, vz: {}
};
test('an earlier call sent again is never counted as properly made, and it speaks for a moment only if nothing in it was out of date', () => {
  let good = 0;
  for (const [id, want] of Object.entries(SENT_AGAIN)) {
    const again = readVault(loaded[id] || { plan: doc(FILES[id][0]), world: doc(FILES[id][1]), closure: id }).calls.filter((c) => c.again);
    assert.deepEqual(Object.fromEntries(again.map((c) => [c.id, c.again.good])), want, id);
    for (const c of again) { assert.equal(c.proper, false, `${id}:${c.id}`); if (c.again.good) good++; else assert.notEqual(c.outcome, 'ACCEPT', `${id}:${c.id}`); }
  }
  assert.equal(good, 10);
  // the approvals kept at b11 name the key and the verifier of that time by their number, and nothing else in them had changed: either number is enough
  const held = (...names) => {
    const world = structuredClone(loaded.B.world);
    for (const t of world.transitions.filter((x) => x.closure === 'ra')) for (const k of ['after', 'afterTrial', 'afterRefusal', 'restored']) for (const n of names) if (t[k] && n in t[k]) t[k][n] = '0';
    return readVault({ ...loaded.B, world }).calls.find((c) => c.id === 'b12-earlier-approvals-sent-again').again.good;
  };
  assert.deepEqual([held('credentialGeneration'), held('verifierGeneration'), held('credentialGeneration', 'verifierGeneration')], [false, false, true]);
});

test('while a request for a new key alone was on record, the studies hold one call made with the first verifier still in place', () => {
  // over every vault of the second prototype's contract in both studies, whoever made the call and however
  const first = [], since = [];
  for (const { plan, world } of [loaded.B, { plan: doc(FILES.ve[0]), world: doc(FILES.ve[1]) }]) for (const c of plan.closures.filter((k) => k.kind === 'verifierRecovery')) {
    for (const k of readVault({ plan, world, closure: c.id }).calls) if (k.situation.kind === 'ordinary' && ACTS.includes(k.again ? k.again.act : k.act)) (k.before.verifierGeneration === '0' ? first : since).push(`${c.id}:${k.id}`);
  }
  assert.deepEqual(first, ['ve:e17-replacing-initiation']);
  assert.deepEqual([...new Set(since.map((x) => x.split(':')[0]))], ['ra', 'vz', 'vc'], 'the vaults where all of it came after a replacement: on the wall, left out, and the one the page names');
  assert.ok(since.length > 20, `positive control: ${since.length} calls after a replacement`);
});

test('a later observation names its study and its vault, and none of it is among the calls of the wall\'s own runs', () => {
  const { later, vaults, studies } = real.bundle;
  assert.equal(studies.find((s) => s.id === later.study).pr, '34');
  assert.deepEqual(Object.entries(later.vaults).map(([id, v]) => [id, v.of, v.closure, v.plan, v.world]), [
    ['dc', 'A', 'dc', `${R04}/${FILES.dc[0]}`, `${R04}/${FILES.dc[1]}`], ['vc', 'B', 'vc', `${R04}/${FILES.vc[0]}`, `${R04}/${FILES.vc[1]}`], ['ve', 'B', 've', `${R04}/${FILES.ve[0]}`, `${R04}/${FILES.ve[1]}`]
  ]);
  assert.deepEqual(Object.keys(vaults), ['A', 'B'], 'no later vault is one of the wall\'s');
  assert.deepEqual(Object.values(vaults).map((v) => v.study), ['S03', 'V02']);
  for (const [ref, c] of Object.entries(later.calls)) {
    assert.equal(c.of, later.vaults[c.vault].of, ref);
    for (const v of Object.values(vaults)) assert.ok(!(ref.slice(3) in v.calls), `${ref} is not a call of ${v.closure}`);
  }
});

test('every later observation points at the lab\'s own plan and record of it, and its second and count are the record\'s', () => {
  const trials = { made: 0, again: 0 };
  for (const [ref, c] of Object.entries(real.bundle.later.calls)) {
    const [plan, world] = FILES[c.vault].map(doc), step = at(plan, c.plan), t = at(world, c.world);
    assert.deepEqual([step.id, t.id, t.closure, t.outcome, step.what, Boolean(step.trial)], [ref.slice(3), ref.slice(3), c.vault, c.outcome, c.what, c.trial], ref);
    // the plan calls it a replay of the call it names, and it is the act of that one
    const kept = plan.closures.find((k) => k.id === c.vault).script.find((x) => x.id === step.of);
    assert.deepEqual([c.again, c.act], step.act === 'replay' ? [kept.id, kept.act] : ['', step.act], ref);
    // what the call met: the state the lab put back for a trial, or what the last call on the vault itself had left
    const earlier = world.transitions.slice(0, world.transitions.indexOf(t)).filter((x) => x.closure === c.vault && !x.trial && x.after).pop();
    const left = earlier && (earlier.after.closureReports ? { ...earlier.after.closureReports, ...earlier.after.model } : earlier.after);
    const count = t.restored ? t.restored.challengesUsed : left.challengesUsed, request = left ? left.request : null;
    assert.deepEqual([c.used, c.since], [count, request ? String(Number(t.minedAt) - Number(request.initiatedAt)) : ''], ref);
    if (c.trial) trials[c.again ? 'again' : 'made']++;
  }
  assert.deepEqual(trials, { made: 40, again: 7 });
});

test('what is said of the later study is counted: calls made, agreeing, new, at a stop of the wall, between stops, and left out', () => {
  // by hand, from the study's plans: 53, 50 and 32 properly made calls of the six acts in dc, vc and ve; 39 and 50 in dz and vz
  const raw = (id) => real.bundle.figures[id].raw, shown = (id) => real.bundle.figures[id].display;
  assert.deepEqual(['later-vaults-w', 'later-made', 'later-agree', 'later-new', 'later-at', 'later-off-w', 'later-out'].map(raw), ['3', String(53 + 50 + 32), '92', '43', '36', '7', String(39 + 50)]);
  // of the 43, by hand: 40 were tried on a copy, and two (dc:k4, ve:e7-replacing-initiation) meet a filled cell of the tables, which tell
  // neither how many cancellations were used nor how the last request ended
  assert.deepEqual([raw('later-trials'), raw('later-finer-w')], [String(LATER.filter((r) => r[6] === 'copy').length), '2']);
  // calls sent again with nothing in them out of date: nine, of which two agree with the wall and seven meet dashed doorways
  assert.deepEqual(['later-again-w', 'later-again-agree-w', 'later-again-new-w'].map(raw), ['9', '2', '7']);
  assert.deepEqual(['later-vaults-w', 'later-off-w', 'later-finer-w', 'later-again-w', 'later-again-agree-w', 'later-again-new-w'].map(shown), ['three', 'seven', 'two', 'nine', 'two', 'seven']);
  assert.equal(real.agree.length, 92);
  for (const ref of real.agree) assert.ok(!(ref in real.bundle.later.calls), ref);
});

const later = (r, id) => by(r.later.vaults, id);
const FALSE_LATER = [
  ['a count of the newer observations raised by one', (r) => { by(r.figures, 'later-new').display = '44'; }, /figure later-new: int\(43\) = 43, the page shows 44/],
  ['the calls sent again counted among the newer observations', (r) => { by(r.figures, 'later-new').display = '50'; }, /figure later-new: int\(43\) = 43, the page shows 50/],
  ['a call sent again too few', (r) => { by(r.figures, 'later-again-w').display = 'eight'; }, /figure later-again-w: word\(9\) = nine, the page shows eight/],
  ['the seven between the stops counted as six', (r) => { by(r.figures, 'later-off-w').display = 'six'; }, /figure later-off-w: word\(7\) = seven, the page shows six/],
  ['a count of the later study passed off as a measurement', (r) => { by(r.figures, 'later-new').class = 'measured'; }, /figure later-new: registered as measured, and its source makes it derived/],
  ['a vault without cancellations set beside one that has two', (r) => { later(r, 'dz').shown = true; }, /later vault dz: its challengeLimit is 0, and vault A has 2/],
  ['a vault with the wall\'s settings left out in silence', (r) => { later(r, 've').shown = false; }, /later vault ve: left out for allowing no cancellation, and it allows 2/],
  ['a vault of the later study that the page does not mention', (r) => { r.later.vaults.pop(); }, /study R04 has a vault vz that the page neither shows nor leaves out/],
  ['a plan of the later study that the page does not read', (r) => { r.later.vaults = r.later.vaults.filter((v) => v.id !== 'dz'); }, /study R04 has a plan inputs\/plan-delayed-zero\.json that the page does not read/],
  ['a vault of the later study that does not exist', (r) => { later(r, 'dc').id = 'dx'; }, /later vault dx: .*has no closure dx/],
  ['a vault set beside the other prototype', (r) => { later(r, 'dc').of = 'B'; }, /later vault dc: its contract is VaultPqDelayedRecoveryClosurePrototype, and vault B has VaultPqVerifierRecoveryClosurePrototype/],
  ['a later study that is not among the studies', (r) => { r.later.study = 'R05'; }, /the later study R05 is not registered/]
];
for (const [what, change, reason] of FALSE_LATER) {
  test(`refused: ${what}`, () => {
    const { errors } = run({ change });
    assert.ok(errors.some((e) => reason.test(e)), `expected ${reason}, got:\n${errors.join('\n') || '(no error)'}`);
  });
}

// A study's package rewritten around changed files until its bytes, checksums, manifest, identity and pins all agree.
function resealedIn(dir, changes) {
  let sums = BYTES.get(`${dir}/SHA512SUMS`).toString('utf8'), manifest = BYTES.get(`${dir}/MANIFEST.wwip.json`).toString('utf8');
  const bytes = {};
  for (const [inner, change] of Object.entries(changes)) {
    const x = JSON.parse(BYTES.get(`${dir}/${inner}`).toString('utf8')); change(x);
    const now = JSON.stringify(x), h = sha512(Buffer.from(now)), was = PINS.files[`${dir}/${inner}`];
    assert.ok(sums.includes(was) && manifest.includes(was), `positive control: ${inner} is sealed in the package`);
    bytes[`${dir}/${inner}`] = now; sums = sums.split(was).join(h); manifest = manifest.split(was).join(h);
  }
  Object.assign(bytes, { [`${dir}/SHA512SUMS`]: sums, [`${dir}/MANIFEST.wwip.json`]: manifest, [`${dir}/MANIFEST.wwip.identity.txt`]: `${sha512('walletwall.integrity/0.1/manifest\0' + jcs(JSON.parse(manifest)))}  MANIFEST.wwip.json\n` });
  return run({ bytes, pins: repin(bytes) }).errors;
}
const resealedLater = (changes) => resealedIn(R04, changes);
const transition = (w, closure, id) => w.transitions.find((t) => t.closure === closure && t.id === id);
const scripted = (p, closure, id) => p.closures.find((c) => c.id === closure).script.find((s) => s.id === id);
// one call answered otherwise, in the record and in the plan that expected it
const answered = (closure, id, outcome) => ({ [FILES[closure][0]]: (p) => { scripted(p, closure, id).expect = outcome; }, [FILES[closure][1]]: (w) => { Object.assign(transition(w, closure, id), { outcome, expect: outcome, storageUnchanged: outcome !== 'ACCEPT' }); } });

test('a later run that contradicts the wall, a rule or itself is refused, even inside a package that is sealed again', () => {
  assert.deepEqual(resealedLater({ [FILES.dc[1]]: () => {}, [FILES.vc[1]]: () => {} }), [], 'positive control: sealing again changes nothing by itself');
  const refused = (changes, reason) => { const errors = resealedLater(changes); assert.ok(errors.some((e) => reason.test(e)), `expected ${reason}, got:\n${errors.join('\n') || '(no error)'}`); };
  // where the wall's own run saw the act accepted
  refused(answered('dc', 'a1-spend-while-pending', 'PqRejected'), /^dc:a1-spend-while-pending answered PqRejected, and vault A's own run answered ACCEPT at the same moment$/);
  // where only a document speaks: a cancellation at maturity, with none used, that the rules allow
  refused(answered('vc', 'p2-cancellation-at-maturity', 'NoRecovery'), /^vc:p2-cancellation-at-maturity answered NoRecovery, and a rule the page prints says allowed$/);
  refused({ [FILES.vc[1]]: (w) => { transition(w, 'vc', 'p2-execution-one-second-before-maturity').storageUnchanged = false; } }, /^vc p2-execution-one-second-before-maturity: refused, and the storage changed$/);
  // a takeover that brings money back, in a vault the page shows and in one it leaves out
  for (const [id, call] of [['vc', 'p4-execution-at-maturity'], ['dz', 'a1-execution-at-maturity']]) refused({ [FILES[id][1]]: (w) => { const t = transition(w, id, call), a = t.afterTrial.closureReports || t.afterTrial; a.assetBalance = String(Number(a.assetBalance) + 1000); } }, new RegExp(`^later vault ${id}: ${id} ${call}: executeRecovery changed the balance by 1000$`));
  // two later calls at one doorway: the words beside it speak of one
  refused({ [FILES.vc[1]]: (w) => { transition(w, 'vc', 'p2-cancellation-one-second-before-maturity').minedAt = transition(w, 'vc', 'p2-cancellation-in-the-second-of-its-deadline').minedAt; } }, /^vc:p2-cancellation-one-second-before-maturity: a second later call at the doorway of vc:p2-cancellation-in-the-second-of-its-deadline$/);
});

test('a call sent again is refused if something in it was out of date, or if it answered otherwise than the wall\'s own run', () => {
  const refused = (errors, reason) => assert.ok(errors.some((e) => reason.test(e)), `expected ${reason}, got:\n${errors.join('\n') || '(no error)'}`);
  const repeats = (id, of) => resealedLater({ [FILES.ve[0]]: (p) => { scripted(p, 've', id).of = of; } });
  refused(resealedLater(answered('ve', 'e4-the-same-initiation-sent-again', 'VerifierAvailable')), /^ve:e4-the-same-initiation-sent-again answered VerifierAvailable, and vault B's own run answered ACCEPT at the same moment$/);
  // approvals for a nonce that was spent since: the page says that nothing in these calls was out of date
  refused(repeats('e16-the-same-initiation-sent-again', 'e7-replacing-initiation'), /^ve:e16-the-same-initiation-sent-again: sent again with something in it out of date, and the page says that of none$/);
  refused(repeats('e16-the-same-ordinary-initiation-sent-again', 'e2-ordinary-initiation'), /^later vault ve: ve e16-the-same-ordinary-initiation-sent-again: accepted when it was sent again, though something in it was out of date$/);
  refused(repeats('e16-the-same-initiation-sent-again', 'nobody'), /^later vault ve: ve e16-the-same-initiation-sent-again: sent again, and the script has no call nobody before it$/);
  // the one such call of the wall's own runs meets a doorway that a properly made call had filled
  const own = (id, outcome) => resealedIn(V02, { 'inputs/plan.json': (p) => { scripted(p, 'ra', id).expect = outcome; }, 'records/world.json': (w) => { Object.assign(transition(w, 'ra', id), { outcome, expect: outcome, storageUnchanged: true }); } });
  refused(own('b1-earlier-spend-sent-again', 'PqRejected'), /^B:b1-earlier-spend-sent-again: sent again with nothing in it out of date, it answered PqRejected, and its doorway shows ACCEPT$/);
});

test('a later vault stands beside one of the wall\'s only with the same code and the same settings', () => {
  const refused = (changes, reason) => { const errors = resealedLater(changes); assert.ok(errors.some((e) => reason.test(e)), `expected ${reason}, got:\n${errors.join('\n') || '(no error)'}`); };
  const lock = 'inputs/g2r04-verifier-vault.lock.json';
  refused({ [lock]: (l) => { const k = Object.keys(l.files).find((x) => x.endsWith('/VaultPqVerifierRecoveryClosurePrototype.sol')); l.files[k] = 'a'.repeat(128); } }, /^later vault vc: contracts\/VaultPqVerifierRecoveryClosurePrototype\.sol is not the file that vault B was built from$/);
  const closure = (p, id) => p.closures.find((c) => c.id === id);
  refused({ [FILES.vc[0]]: (p) => { closure(p, 'vc').parameters.recoveryDelay.value = '604801'; } }, /^later vault vc: its recoveryDelay is 604801, and vault B has 604800$/);
  refused({ [FILES.vc[0]]: (p) => { closure(p, 'vc').parameters.probeGas.value = '100000'; } }, /^later vault vc: its probeGas is 100000, and vault B has 3000000$/);
  refused({ [FILES.dz[0]]: (p) => { closure(p, 'dz').parameters.recoveryExpiry.value = '86400'; } }, /^later vault dz: its recoveryExpiry is 86400, and vault A has 1209600$/);
  // what a vault was born with is a setting too: the build of its verifier, the verifier itself, what may replace it, and the known answer it is tested with
  const verifier = (p, id) => by(p.verifiers, id), B40 = 'b'.repeat(40), REAL = '4c370bb5ff90d98e1ce8fb96f867126f0fbb9046';
  refused({ [FILES.dc[0]]: (p) => { p.verifier.commit = B40; } }, new RegExp(`^later vault dc: its build is ${B40}, and vault A has ${REAL}$`));
  refused({ [FILES.vc[0]]: (p) => { p.verifier.commit = B40; } }, new RegExp(`^later vault vc: its build is ${B40}, and vault B has ${REAL}$`));
  refused({ [FILES.vc[0]]: (p) => { verifier(p, 'sc').initially = 'on'; } }, /^later vault vc: its verifier is \{.*"initially":"on".*\}, and vault B has \{.*"initially":"off".*\}$/);
  refused({ [FILES.vc[0]]: (p) => { verifier(p, 'v2').helper = 'another'; } }, /^later vault vc: its verifier is \{.*another.*\}, and vault B has \{.*primary.*\}$/);
  refused({ [FILES.vc[0]]: (p) => { closure(p, 'vc').eligible.pop(); } }, /^later vault vc: its eligible is \[.*\], and vault B has \[.*\]$/);
  refused({ [FILES.vc[0]]: (p) => { closure(p, 'vc').knownAnswer = 'none'; } }, /^later vault vc: its knownAnswer is \["none",.*\], and vault B has \["committed",.*\]$/);
  refused({ [FILES.vc[0]]: (p) => { p.knownAnswer.message += '/another'; } }, /^later vault vc: its knownAnswer is \[.*known-answer\/message\/another.*\], and vault B has /);
  // every Solidity file that both studies lock is the same file, by hand from the locks
  const files = (p) => Object.fromEntries(Object.entries(JSON.parse(BYTES.get(p).toString('utf8')).files).filter(([k]) => k.endsWith('.sol')).map(([k, h]) => [k.slice(41), h]));
  const [a, b, c, d] = [`${S03}/inputs/g2s03-vault.lock.json`, `${R04}/inputs/g2r04-delayed-vault.lock.json`, `${V02}/inputs/g2v02-vault.lock.json`, `${R04}/${lock}`].map(files);
  for (const [first, second] of [[a, b], [c, d]]) { const both = Object.keys(first).filter((k) => k in second); assert.ok(both.length > 3, `positive control: ${both.length} files in both locks`); for (const k of both) assert.equal(first[k], second[k], k); }
});

// The words beside a dashed doorway say that the studies cited hold no such call in a vault with this contract and these settings.
// The second study has twelve more vaults on the wall's contract, each born with something else. None was called at a moment that
// the wall leaves dashed, so nobody has to weigh whether "these settings" leaves the right ones out.
test('no other vault with the contract of one on the wall was called at a moment that the wall leaves dashed, in the wall\'s own studies either', () => {
  let met = 0, vaults = 0;
  const minutes = (since) => (since === null || since === '' ? '' : Number(since) <= 1000 ? 0 : Number(since));
  for (const [id, v] of Object.entries(real.bundle.vaults)) {
    const { plan, world } = loaded[id], mine = plan.closures.find((c) => c.id === v.closure).contract, calls = Object.values(v.calls).filter((c) => c.proper);
    for (const c of plan.closures.filter((k) => k.contract === mine && k.id !== v.closure)) {
      vaults++;
      for (const k of readVault({ plan, world, closure: c.id }).calls) {
        const act = k.again ? k.again.act : k.act;
        if (!ACTS.includes(act) || !(k.proper || (k.again && k.again.good))) continue;
        met++; assert.ok(calls.some((w) => w.act === act && w.key === k.key && minutes(w.since) === minutes(k.since) && (act !== 'cancelRecovery' || w.used === k.before.challengesUsed)), `${c.id}:${k.id}`);
      }
    }
  }
  assert.deepEqual([vaults, met], [12, 20]);
  // moved to day 8, one of them meets a dashed doorway, and the build stops
  const errors = resealedIn(V02, { 'records/world.json': (w) => { const t = transition(w, 'rs', 's3-execution-while-the-named-replacement-does-not-answer'); t.minedAt = String(Number(t.minedAt) + 86400); } });
  assert.ok(errors.some((e) => /^rs:s3-execution-while-the-named-replacement-does-not-answer was properly made at a moment that vault B leaves dashed, and the words beside that doorway know of no such call$/.test(e)), errors.join('\n') || '(no error)');
});

// ---------------------------------------------------------------- the small parts
test('a sealed value is displayed only in a form it fits', () => {
  assert.deepEqual(['1000000000', '1000', '0'].map((x) => format(x, 'int')), ['1,000,000,000', '1,000', '0']);
  assert.deepEqual([format('604800', 'days'), format('604800', 'dayword'), format('1209600', 'dayword'), format('2', 'word')], ['7', 'seven', 'fourteen', 'two']);
  // midnight UTC, by hand: 1797984000 is 2026-12-23 00:00:00, whatever the time zone of the machine
  assert.deepEqual([format('0', 'date'), format('1797983999', 'date'), format('1797984000', 'date')], ['January 1, 1970', 'December 22, 2026', 'December 23, 2026']);
  assert.deepEqual([format('-1', 'date'), format('', 'date'), format('99999999999999999', 'date')], [null, null, null]);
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
