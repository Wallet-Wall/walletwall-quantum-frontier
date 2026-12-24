// The build at the command line: it reproduces itself anywhere, needs no network, refuses what it cannot verify, and
// never uses research newer than its pin. Each test works on its own copy of this folder in a temporary directory, with a
// throwaway research cache whose objects come from the real one (an alternates link, read-only). Nothing here writes to
// this folder.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile, execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import reg from '../claims/registry.mjs';
import { jcs, sha512 } from '../tools/assemble.mjs';
import { HEAD_REF, PIN_REF, cacheDir, cacheProblem, commitPresent, readAt } from '../tools/research-cache.mjs';

const EX = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = cacheDir(), COMMIT = reg.meta.commit;
{ const problem = cacheProblem(CACHE); if (problem) throw new Error(`${problem}: run node recovery/tools/fetch-research.mjs`); }
const ENV = { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' };
delete ENV.NODE_TEST_CONTEXT; // a child process is a build here, not a test
const OUTPUTS = ['dist/living-recovery.html', 'dist/recovery-data.json', 'dist/SHA512SUMS', 'PROVENANCE.md'];
const bare = (dir, format = 'sha1') => { execFileSync('git', ['init', '-q', '--bare', `--object-format=${format}`, dir], { env: ENV }); return dir; };
const link = (dir) => writeFileSync(path.join(dir, 'objects', 'info', 'alternates'), path.join(CACHE, 'objects') + '\n');

// A copy of the exhibit and a cache that holds the pinned commit.
function place() {
  const root = mkdtempSync(path.join(tmpdir(), 'living-recovery-')), ex = path.join(root, 'recovery'), cache = path.join(root, 'research.git');
  cpSync(EX, ex, { recursive: true, filter: (src) => !['.research', 'xcheck'].includes(path.relative(EX, src).split(path.sep)[0]) });
  link(bare(cache));
  execFileSync('git', ['--git-dir', cache, 'update-ref', PIN_REF, COMMIT], { env: ENV });
  const at = {
    root, ex, cache,
    run: (script, args = [], env = {}, node = []) => new Promise((done) => execFile(process.execPath, [...node, path.join(ex, 'tools', script), ...args], { cwd: root, env: { ...ENV, RECOVERY_RESEARCH_GIT_DIR: cache, ...env }, encoding: 'utf8', maxBuffer: 1 << 26 }, (e, out, err) => done({ code: e ? e.code : 0, out: out + err }))),
    edit(rel, change) { const p = path.join(ex, ...rel.split('/')), old = readFileSync(p, 'utf8'), now = change(old); assert.notEqual(now, old, `the control changes ${rel}`); writeFileSync(p, now); },
    tree() { const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [`${path.relative(ex, path.join(d, e.name))} ${sha512(readFileSync(path.join(d, e.name)))}`])); return walk(ex).sort(); }
  };
  return at;
}
const placed = (fn) => async () => { const at = place(); try { await fn(at); } finally { rmSync(at.root, { recursive: true, force: true, maxRetries: 3 }); } };
const is = (r, code, ...patterns) => { assert.equal(r.code, code, r.out); for (const p of patterns) assert.match(r.out, p); };

// Node's own clients ignore proxies, so a preload makes every Node route throw; git, a child process, is closed by name.
const OFFLINE = { GIT_ALLOW_PROTOCOL: 'none' };
const PRELOAD = ['--import', pathToFileURL(path.join(EX, 'test', 'no-network-preload.mjs')).href];

describe('the build', { concurrency: 4 }, () => {
  test('--check passes with every route to the network closed, and writes nothing', placed(async (at) => {
    const before = at.tree();
    is(await at.run('build.mjs', ['--check'], OFFLINE, PRELOAD), 0, new RegExp(`^CHECK PASS: .*every claim verified against research commit ${COMMIT}; recovery/dist and PROVENANCE\\.md match$`, 'm'));
    assert.deepEqual(at.tree(), before);
  }));

  test('the closed routes are closed (control for the test above)', async () => {
    const attempt = (code, node) => new Promise((done) => execFile(process.execPath, [...node, '-e', `try { ${code}; process.exit(0); } catch (e) { console.log(e.message); process.exit(3); }`], { env: ENV, encoding: 'utf8' }, (e, out) => done({ code: e ? e.code : 0, out })));
    for (const c of ["fetch('http://127.0.0.1:9')", "require('node:https').get('https://127.0.0.1:9')", "require('node:net').connect(9, '127.0.0.1')", "require('node:dns').lookup('example.invalid', () => {})"]) is(await attempt(c, PRELOAD), 3, /network use refused/);
    is(await attempt("fetch('http://127.0.0.1:9').catch(() => {})", []), 0);
    assert.throws(() => execFileSync('git', ['ls-remote', 'https://127.0.0.1:9/x.git'], { env: { ...ENV, ...OFFLINE }, stdio: 'pipe' }), /transport 'https' not allowed/);
  });

  test('a build in another place, time zone and language gives the committed bytes', placed(async (at) => {
    for (const f of OUTPUTS) rmSync(path.join(at.ex, f));
    is(await at.run('build.mjs', [], { TZ: 'Pacific/Auckland', LANG: 'tr_TR.UTF-8', LC_ALL: 'tr_TR.UTF-8', ...OFFLINE }), 0, /^BUILD PASS: /m);
    for (const f of OUTPUTS) assert.ok(readFileSync(path.join(at.ex, f)).equals(readFileSync(path.join(EX, f))), f);
  }));

  test('refused, exit 2: no cache, no repository, the wrong kind of repository, no pinned commit', placed(async (at) => {
    const plain = path.join(at.root, 'plain'); mkdirSync(plain);
    for (const [dir, reason] of [[path.join(at.root, 'absent.git'), /BUILD REFUSED: there is no research cache at /], [plain, /BUILD REFUSED: .* is not a Git repository/], [bare(path.join(at.root, 'other.git'), 'sha256'), /BUILD REFUSED: .* uses the sha256 object format/], [bare(path.join(at.root, 'empty.git')), new RegExp(`BUILD REFUSED: research commit ${COMMIT} is not in the research cache`)]]) {
      is(await at.run('build.mjs', ['--check'], { RECOVERY_RESEARCH_GIT_DIR: dir }), 2, reason, /node recovery\/tools\/fetch-research\.mjs/);
    }
    // the environment cannot lend the objects a cache lacks
    is(await at.run('build.mjs', ['--check'], { RECOVERY_RESEARCH_GIT_DIR: path.join(at.root, 'empty.git'), GIT_ALTERNATE_OBJECT_DIRECTORIES: path.join(CACHE, 'objects') }), 2);
  }));

  test('refused, exit 2: a cited file the pinned commit does not hold', placed(async (at) => {
    at.edit('claims/registry.mjs', (t) => t.replace(/file: '?[\w/.-]+'?, line/, "file: 'research/NOT-THERE.md', line"));
    is(await at.run('build.mjs', ['--check']), 2, /BUILD REFUSED: the pinned commit lacks 1 cited file\(s\): research\/NOT-THERE\.md/);
  }));

  test('failed, exit 1: a false claim, a false pin, and nothing is written', placed(async (at) => {
    at.edit('claims/registry.mjs', (t) => t.replace("display: '18'", "display: '19'"));
    const before = at.tree();
    is(await at.run('build.mjs'), 1, /figure takeovers: int\(18\) = 18, the page shows 19/);
    assert.deepEqual(at.tree(), before, 'a failed build leaves the old page alone');
    at.edit('claims/registry.mjs', (t) => t.replace("display: '19'", "display: '18'"));
    const [file, hash] = Object.entries(JSON.parse(readFileSync(path.join(at.ex, 'claims', 'pins.json'), 'utf8')).files)[0];
    at.edit('claims/pins.json', (t) => t.replace(hash, '0'.repeat(128)));
    is(await at.run('build.mjs', ['--check']), 1, new RegExp(`${file.replace(/[.]/g, '\\.')}: the bytes at ${COMMIT} do not match their pin`));
  }));

  // The refused spend of the silent verifier turned into an accepted one, everywhere it appears, with every digest redone.
  test('failed, exit 1: committed files altered so that they all agree with one another', placed(async (at) => {
    const p = (f) => path.join(at.ex, f), old = readFileSync(p('dist/recovery-data.json'), 'utf8'), data = JSON.parse(old);
    const cell = data.vaults.B.cells['silent.none.left'].spend;
    assert.equal(cell.outcome, 'PqRejected');
    cell.outcome = 'ACCEPT';
    const now = jcs(data), html = readFileSync(p('dist/living-recovery.html'), 'utf8').split(old).join(now).split(sha512(old)).join(sha512(now));
    writeFileSync(p('dist/recovery-data.json'), now);
    writeFileSync(p('dist/living-recovery.html'), html);
    writeFileSync(p('dist/SHA512SUMS'), `${sha512(html)}  living-recovery.html\n${sha512(now)}  recovery-data.json\n`);
    at.edit('PROVENANCE.md', (t) => t.split(sha512(old)).join(sha512(now)));
    assert.ok(html.includes(`id="recovery-data">${now}</script>`) && html.includes(`id="digest-rec">${sha512(now)}<`), 'positive control: the altered page passes its own check');
    is(await at.run('build.mjs', ['--check']), 1, /CHECK FAILED: the committed files differ .*: recovery\/dist\/living-recovery\.html, recovery\/dist\/recovery-data\.json, recovery\/dist\/SHA512SUMS, recovery\/PROVENANCE\.md/);
  }));

  test('later research is reported and never used', placed(async (at) => {
    is(await at.run('build.mjs', ['--check']), 0, /^The research cache holds no research head/m);
    const g = (args, input, env = {}) => String(execFileSync('git', ['--git-dir', at.cache, ...args], { input, env: { ...ENV, GIT_INDEX_FILE: path.join(at.root, 'index'), GIT_AUTHOR_NAME: 'later', GIT_AUTHOR_EMAIL: 'later@example.invalid', GIT_COMMITTER_NAME: 'later', GIT_COMMITTER_EMAIL: 'later@example.invalid', ...env } })).trim();
    g(['update-ref', HEAD_REF, COMMIT]);
    is(await at.run('build.mjs', ['--check']), 0, new RegExp(`^Research head ${COMMIT}: every cited file is unchanged since the pinned commit\\.$`, 'm'));
    // every cited file replaced or removed by later research: the page still stands on its pin
    const cited = Object.keys(JSON.parse(readFileSync(path.join(EX, 'claims', 'pins.json'), 'utf8')).files), blob = g(['hash-object', '-w', '--stdin'], 'replaced by later research\n');
    g(['read-tree', COMMIT]);
    cited.forEach((f, i) => g(i ? ['update-index', '--cacheinfo', `100644,${blob},${f}`] : ['rm', '--cached', '-q', '--', f], undefined, { GIT_WORK_TREE: at.root }));
    g(['update-ref', HEAD_REF, g(['commit-tree', g(['write-tree']), '-p', COMMIT, '-m', 'later research'])]);
    is(await at.run('build.mjs', ['--check']), 0, /^CHECK PASS: /m, new RegExp(`^Research head [0-9a-f]{40} differs in ${cited.length} cited file\\(s\\); the exhibit keeps presenting ${COMMIT}`, 'm'));
  }));

  test('--research-commit names the pin, and --pin writes back the pins that are committed', placed(async (at) => {
    is(await at.run('build.mjs', ['--research-commit']), 0, new RegExp(`^${COMMIT}\\s*$`));
    const before = at.tree();
    is(await at.run('build.mjs', ['--pin']), 0, new RegExp(`pinned \\d+ files at ${COMMIT}`));
    assert.deepEqual(at.tree(), before);
  }));
});

describe('the fetch tool, the one step that uses the network', { concurrency: 4 }, () => {
  test('a dry run names the Lab and the pin, and creates nothing', placed(async (at) => {
    const env = { RECOVERY_RESEARCH_GIT_DIR: path.join(at.root, 'new.git') };
    is(await at.run('fetch-research.mjs', ['--dry-run', '--head'], env), 0, /source\s+: https:\/\/github\.com\/Wallet-Wall\/walletwall-quantum-lab\.git\n/, new RegExp(`pinned commit\\s+: ${COMMIT}`), /nothing was fetched/);
    is(await at.run('fetch-research.mjs', ['--frobnicate'], env), 2, /FETCH REFUSED: unknown argument --frobnicate/);
    is(await at.run('fetch-research.mjs', ['--source', '--upload-pack=true'], env), 2, /FETCH REFUSED: --source must be a url or a path, not an option/);
    assert.equal(existsSync(env.RECOVERY_RESEARCH_GIT_DIR), false);
    at.edit('claims/registry.mjs', (t) => t.replace("repository: 'Wallet-Wall/walletwall-quantum-lab'", "repository: 'Someone-Else/research'"));
    is(await at.run('fetch-research.mjs', ['--dry-run'], env), 2, /FETCH REFUSED: .*Someone-Else\/research.*only from Wallet-Wall\/walletwall-quantum-lab/);
  }));

  test('it fills a cache the build accepts, and refuses a source without the pinned commit', placed(async (at) => {
    // a local stand-in for the Lab: its objects come from the real cache, and its main is the pinned commit
    const lab = bare(path.join(at.root, 'lab.git')); link(lab);
    if (existsSync(path.join(CACHE, 'shallow'))) copyFileSync(path.join(CACHE, 'shallow'), path.join(lab, 'shallow'));
    for (const args of [['update-ref', 'refs/heads/main', COMMIT], ['config', 'uploadpack.allowAnySHA1InWant', 'true']]) execFileSync('git', ['--git-dir', lab, ...args], { env: ENV });
    const env = { RECOVERY_RESEARCH_GIT_DIR: path.join(at.root, 'fresh.git') };
    is(await at.run('fetch-research.mjs', ['--head', '--source', lab], env), 0, /is in the research cache/);
    assert.ok(commitPresent(env.RECOVERY_RESEARCH_GIT_DIR, COMMIT));
    is(await at.run('build.mjs', ['--check'], { ...env, ...OFFLINE }), 0, /^CHECK PASS: /m, /every cited file is unchanged/);
    is(await at.run('fetch-research.mjs', ['--source', path.join(at.root, 'nowhere.git')], env), 0, /already in the cache/);
    const unfilled = { RECOVERY_RESEARCH_GIT_DIR: path.join(at.root, 'unfilled.git') };
    is(await at.run('fetch-research.mjs', ['--source', bare(path.join(at.root, 'other.git'))], unfilled), 2, /FETCH REFUSED: git could not fetch /);
    is(await at.run('build.mjs', ['--check'], unfilled), 2, /BUILD REFUSED: research commit /);
  }));

  test('only https and local sources are allowed', placed(async (at) => {
    const { GIT_ALLOW_PROTOCOL, ...open } = ENV; void GIT_ALLOW_PROTOCOL; // the tool's own allow-list decides
    for (const [source, transport] of [['ext::echo nothing', 'ext'], ['ssh://127.0.0.1/x.git', 'ssh'], ['git://127.0.0.1/x.git', 'git'], ['http://127.0.0.1/x.git', 'http']]) {
      is(await at.run('fetch-research.mjs', ['--source', source], { ...open, RECOVERY_RESEARCH_GIT_DIR: path.join(at.root, `${transport}.git`) }), 2, new RegExp(`transport '${transport}' not allowed`));
    }
  }));
});

test('precondition of the controls: the cited files are the pinned bytes', () => {
  const pins = JSON.parse(readFileSync(path.join(EX, 'claims', 'pins.json'), 'utf8')).files, bytes = readAt(CACHE, COMMIT, Object.keys(pins));
  for (const [f, h] of Object.entries(pins)) assert.equal(sha512(bytes.get(f)), h, f);
});
