// Provenance controls for the exhibit build. Each test runs the build in a temporary directory with its own throwaway
// research cache: a bare SHA-1 repository whose git objects come from the real research cache (an alternates link,
// read-only) and whose refs say what the research looks like. refs/research/pin is the pinned research commit;
// refs/research/head stands for the Lab's main, and is either the pinned commit itself (nothing changed) or a later
// commit built here from the pinned one. Nothing here reads a current checkout's research files, so the controls mean
// the same before and after later research changes are merged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { HEAD_REF, PIN_REF, cacheDir, cacheProblem, commitPresent, readAt } from '../tools/research-cache.mjs';

const EX = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENV = { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' };
const COMMIT = String(execFileSync(process.execPath, [path.join(EX, 'tools', 'build.mjs'), '--research-commit'])).trim();
const PINS = JSON.parse(readFileSync(path.join(EX, 'claims', 'pins.json'), 'utf8')).files;
const REAL_CACHE = cacheDir();
const sha512 = (s) => createHash('sha512').update(typeof s === 'string' ? Buffer.from(s, 'utf8') : s).digest('hex');
// Every pinned file's bytes at the pinned commit, read once with one git process.
const PINNED = (() => {
  const problem = cacheProblem(REAL_CACHE);
  if (problem) throw new Error(`${problem}: run node quantum-lab/tools/fetch-research.mjs`);
  const got = readAt(REAL_CACHE, COMMIT, Object.keys(PINS));
  return Object.keys(PINS).map((rel) => {
    assert.ok(got.get(rel), `${rel} at ${COMMIT}`);
    return [rel, got.get(rel)];
  });
})();
const pinnedText = (rel) => PINNED.find(([r]) => r === rel)[1].toString('utf8');

test('precondition: the pinned research commit is in the research cache (tools/fetch-research.mjs prepares it)', () => {
  assert.match(COMMIT, /^[0-9a-f]{40}$/);
  assert.equal(cacheProblem(REAL_CACHE), null, 'node quantum-lab/tools/fetch-research.mjs');
  assert.ok(commitPresent(REAL_CACHE, COMMIT), `node quantum-lab/tools/fetch-research.mjs (commit ${COMMIT})`);
});

// A throwaway research cache whose head is the pinned commit with `changes` applied: { path: text } writes a file,
// { path: null } removes it. No changes means the head IS the pinned commit.
function laterResearch(cache, changes, root) {
  const git = (env, args, input) => String(execFileSync('git', ['--git-dir', cache, ...args], { env, input, maxBuffer: 1 << 28, stdio: ['pipe', 'pipe', 'pipe'] })).trim();
  if (!Object.keys(changes).length) { git(ENV, ['update-ref', HEAD_REF, COMMIT]); return; }
  const env = { ...ENV, GIT_INDEX_FILE: path.join(cache, 'later-index'), GIT_WORK_TREE: root, GIT_AUTHOR_NAME: 'later', GIT_AUTHOR_EMAIL: 'later@example.invalid', GIT_COMMITTER_NAME: 'later', GIT_COMMITTER_EMAIL: 'later@example.invalid' };
  git(env, ['read-tree', COMMIT]);
  for (const [rel, text] of Object.entries(changes)) {
    if (text === null) git(env, ['update-index', '--force-remove', '--', rel]);
    else git(env, ['update-index', '--add', '--cacheinfo', `100644,${git(env, ['hash-object', '-w', '--stdin'], text)},${rel}`]);
  }
  git(env, ['update-ref', HEAD_REF, git(env, ['commit-tree', git(env, ['write-tree']), '-p', COMMIT, '-m', 'later research'])]);
}
function fixture(changes = {}) {
  const root = mkdtempSync(path.join(tmpdir(), 'quantum-lab-pinned-'));
  const cache = path.join(root, 'research.git');
  execFileSync('git', ['init', '-q', '--bare', '--object-format=sha1', cache], { env: ENV });
  writeFileSync(path.join(cache, 'objects', 'info', 'alternates'), path.join(REAL_CACHE, 'objects') + '\n');
  execFileSync('git', ['--git-dir', cache, 'update-ref', PIN_REF, COMMIT], { env: ENV });
  laterResearch(cache, changes, root);
  cpSync(EX, path.join(root, 'quantum-lab'), { recursive: true, filter: (src) => path.relative(EX, src).split(path.sep)[0] !== '.research' });
  return { root, cache };
}
function run(fx) {
  const env = { ...ENV, QL_RESEARCH_GIT_DIR: fx.cache };
  try { return { code: 0, out: execFileSync(process.execPath, [path.join(fx.root, 'quantum-lab', 'tools', 'build.mjs'), '--check'], { encoding: 'utf8', stdio: 'pipe', env }) }; }
  catch (e) { return { code: e.status, out: String(e.stdout) + String(e.stderr) }; }
}
function withFixture(fn, changes) {
  const fx = fixture(changes);
  try { fn(fx); } finally { rmSync(fx.root, { recursive: true, force: true }); }
}
const edit = (fx, rel, f) => { const p = path.join(fx.root, ...rel.split('/')); writeFileSync(p, f(readFileSync(p, 'utf8'))); };

test('unchanged research: every claim verified against the pinned commit, nothing reported as changed', () => withFixture((fx) => {
  const r = run(fx);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, new RegExp(`^CHECK PASS: .*every claim verified against research commit ${COMMIT}`, 'm'));
  assert.doesNotMatch(r.out, /Research changed after/);
  assert.doesNotMatch(r.out, /holds no research head/);
}));

test('legitimate research changes do not break the exhibit check, and are reported', () => withFixture((fx) => {
  const r = run(fx);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, new RegExp(`^CHECK PASS: .*every claim verified against research commit ${COMMIT}`, 'm'));
  assert.match(r.out, /^Research changed after [0-9a-f]{40} in 3 cited file\(s\)/m);
  assert.match(r.out, /^  docs\/ROADMAP\.md$/m);
  assert.match(r.out, /^  docs\/EVIDENCE\.md \(not at the research head\)$/m);
  assert.match(r.out, /^Compared with research head [0-9a-f]{40} in the research cache\.$/m);
}, {
  'docs/ROADMAP.md': pinnedText('docs/ROADMAP.md').replace('| R-31 |', '| R-31 (in progress) |') + '\n| R-32 | a later roadmap item | | |\n',
  'research/evm-mldsa-conformance-01-results.md': pinnedText('research/evm-mldsa-conformance-01-results.md') + '\nA later addendum.\n',
  'docs/EVIDENCE.md': null,
  'research/A-LATER-STUDY.md': '# A later study\n'
}));

test('any later state of every cited file still checks against the pinned commit', () => withFixture((fx) => {
  const r = run(fx);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, new RegExp(`in ${Object.keys(PINS).length} cited file\\(s\\)`));
}, Object.fromEntries(Object.keys(PINS).map((rel) => [rel, 'replaced by later research\n']))));

// A tamper that keeps the committed outputs self-consistent: the bundle, the page that embeds it and shows the
// figure, the recorded digest, SHA512SUMS and the provenance matrix all agree with one another.
function tamperConsistently(fx) {
  const dist = path.join(fx.root, 'quantum-lab', 'dist');
  const jp = path.join(dist, 'exhibit-data.json');
  const hp = path.join(dist, 'quantum-lab-exhibit.html');
  const pp = path.join(fx.root, 'quantum-lab', 'PROVENANCE.md');
  const oldData = readFileSync(jp, 'utf8');
  const data = oldData.replace('"display":"0.4607"', '"display":"0.4608"');
  assert.notEqual(data, oldData, 'the tamper changes the figure');
  let html = readFileSync(hp, 'utf8').split(oldData).join(data).split('>0.4607<').join('>0.4608<');
  html = html.split(sha512(oldData)).join(sha512(data));
  writeFileSync(jp, data);
  writeFileSync(hp, html);
  writeFileSync(path.join(dist, 'SHA512SUMS'), `${sha512(html)}  quantum-lab-exhibit.html\n${sha512(data)}  exhibit-data.json\n`);
  writeFileSync(pp, readFileSync(pp, 'utf8').split(sha512(oldData)).join(sha512(data)).split('| 0.4607 |').join('| 0.4608 |'));
  // positive control: the tampered outputs pass every self-consistency test a bundle-trusting check would apply
  const sums = readFileSync(path.join(dist, 'SHA512SUMS'), 'ascii');
  assert.ok(sums.includes(`${sha512(data)}  exhibit-data.json`) && sums.includes(`${sha512(html)}  quantum-lab-exhibit.html`));
  assert.ok(html.includes(`<script type="application/json" id="exhibit-data">${data}</script>`));
  assert.ok(html.includes(`id="l-built">${sha512(data)}<`));
}

test('a modified figure with regenerated checksums, page and matrix is rejected', () => withFixture((fx) => {
  tamperConsistently(fx);
  const r = run(fx);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /CHECK FAILED: the committed files differ from what the research at [0-9a-f]{40} produces: .*quantum-lab\/dist\/exhibit-data\.json/);
}));

test('the same tamper is rejected while research has also moved on', () => withFixture((fx) => {
  tamperConsistently(fx);
  const r = run(fx);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /CHECK FAILED/);
}, { 'docs/ROADMAP.md': pinnedText('docs/ROADMAP.md') + '\n| R-32 | a later roadmap item | | |\n' }));

test('a figure changed in the registry itself is refused against the pinned source', () => withFixture((fx) => {
  edit(fx, 'quantum-lab/claims/registry.mjs', (t) => t.replace("noisy: '0.4607'", "noisy: '0.4608'"));
  const r = run(fx);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /figure ql01-g4-noisy: fixed:4\(0\.460693359375\) = 0\.4607, page shows 0\.4608/);
}));

test('a pinned research commit that is not available is refused', () => withFixture((fx) => {
  edit(fx, 'quantum-lab/claims/registry.mjs', (t) => t.replace(COMMIT, 'f'.repeat(40)));
  const r = run(fx);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /BUILD REFUSED: research commit f{40} is not in the research cache at /);
}));

test('a cited file missing from the pinned commit is refused', () => withFixture((fx) => {
  edit(fx, 'quantum-lab/claims/registry.mjs', (t) => t.replace("{ id: 'ev-trusted', file: EV,", "{ id: 'ev-trusted', file: 'docs/NOT-AT-THIS-COMMIT.md',"));
  const r = run(fx);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /BUILD REFUSED: the pinned commit lacks 1 cited file\(s\): docs\/NOT-AT-THIS-COMMIT\.md/);
}));

test('an incorrect pin is refused', () => withFixture((fx) => {
  edit(fx, 'quantum-lab/claims/pins.json', (t) => t.replace(PINS['docs/ROADMAP.md'], '0'.repeat(128)));
  const r = run(fx);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /docs\/ROADMAP\.md: the bytes at [0-9a-f]{40} do not match their pin in pins\.json/);
}));

test('pins written for another research commit are refused', () => withFixture((fx) => {
  edit(fx, 'quantum-lab/claims/pins.json', (t) => t.replace(`"commit": "${COMMIT}"`, `"commit": "${'e'.repeat(40)}"`));
  const r = run(fx);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /pins\.json was written for research commit e{40}/);
}));
