// The repository around the page: encoding, licences, the one networked tool, the workflow and the documents. Every rule
// here is a function that returns what is wrong, and each is also run on broken input that it must object to, so that a
// rule that can no longer fail cannot pass unnoticed. The approach and the workflow's rules follow
// quantum-lab/test/migration.test.mjs in this repository.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import reg from '../claims/registry.mjs';

const EX = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), ROOT = path.resolve(EX, '..');
const here = (f) => readFileSync(path.join(EX, ...f.split('/')), 'utf8'), root = (f) => readFileSync(path.join(ROOT, ...f.split('/')), 'utf8');
const TESTS = readdirSync(path.join(EX, 'test')).filter((f) => f.endsWith('.test.mjs')).sort();
const TOOLS = readdirSync(path.join(EX, 'tools')).filter((f) => f.endsWith('.mjs')).map((f) => `tools/${f}`);
const without = (text, part, by = '') => { assert.ok(text.includes(part), `the control finds its input: ${part.slice(0, 60)}`); return text.replace(part, () => by); };

// ---------------------------------------------------------------- encoding
const NOT_COMMITTED = ['.research', 'xcheck'];
const filesOf = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(dir, e.name);
  if (e.isDirectory()) return dir === EX && NOT_COMMITTED.includes(e.name) ? [] : filesOf(p);
  return [[path.relative(EX, p).split(path.sep).join('/'), readFileSync(p)]];
});
const encodingProblems = (files) => files.flatMap(([name, bytes]) => [
  ...(bytes.includes(0x0d) ? [`${name}: CR`] : []),
  ...(bytes.some((x) => x > 0x7e || (x < 0x20 && x !== 0x0a && x !== 0x0d)) ? [`${name}: not printable ASCII`] : [])
]);
const ROOT_FILES = ['README.md', 'THIRD-PARTY-NOTICES.md', '.github/workflows/recovery.yml'];

test('every file of the exhibit, and every root file it adds to, is printable ASCII with LF line ends', () => {
  const files = [...filesOf(EX), ...ROOT_FILES.map((f) => [`../${f}`, readFileSync(path.join(ROOT, ...f.split('/')))])];
  for (const f of ['dist/living-recovery.html', 'PROVENANCE.md', 'README.md', 'fonts/OFL-Sora.txt', 'test/repo.test.mjs']) assert.ok(files.some(([n]) => n === f), `the walk finds ${f}`);
  assert.deepEqual(encodingProblems(files), []);
  assert.deepEqual(encodingProblems([['a', Buffer.from('one\r\n')], ['b', Buffer.from([0x63, 0xc3, 0xa9])], ['c', Buffer.from('\ttab\n')], ['d', Buffer.from('fine\n')]]), ['a: CR', 'b: not printable ASCII', 'c: not printable ASCII']);
  // Git keeps it so: LF everywhere, and what is compared byte for byte is never converted
  assert.match(root('.gitattributes'), /^\* text=auto eol=lf$/m);
  for (const rule of ['/dist/** -text', '/fonts/*.b64 -text']) assert.ok(here('.gitattributes').split('\n').includes(rule), rule);
  for (const dir of NOT_COMMITTED) assert.ok(here('.gitignore').split('\n').includes(`/${dir}/`), `${dir} is ignored`);
});

// ---------------------------------------------------------------- licences
const LICENCE = { Sora: ['OFL-Sora.txt', 'The Sora Project Authors'], Manrope: ['OFL-Manrope.txt', 'The Manrope Project Authors'], 'IBM Plex Mono': ['OFL-IBM-Plex-Mono.txt', 'IBM Corp.'] };
function licenceProblems({ mit, families, texts, readme, notices }) {
  const out = [];
  if (!/^MIT License\n/.test(mit) || !/^Copyright \(c\) 2026 WalletWall$/m.test(mit) || !mit.includes('THE SOFTWARE IS PROVIDED "AS IS"')) out.push('the repository licence is not the MIT text of WalletWall');
  const section = (/^## Fonts \(recovery\/fonts, embedded in recovery\/dist\/living-recovery\.html\)\n([\s\S]*?)(?=^## )/m.exec(notices) || ['', ''])[1];
  if (!section.includes('SIL Open Font License 1.1')) out.push('the notices do not name the font licence');
  for (const f of families) {
    const [file, holder] = LICENCE[f] || [];
    if (!file) { out.push(`${f} has no licence file`); continue; }
    if (!(texts[file] || '').includes('SIL OPEN FONT LICENSE Version 1.1') || !texts[file].includes(holder)) out.push(`${file} lacks the licence text or its holder`);
    if (!section.includes(file) || !section.includes(f)) out.push(`the notices do not list ${f}`);
  }
  if (!readme.includes('SIL OFL 1.1') || !readme.includes('../THIRD-PARTY-NOTICES.md')) out.push('the README does not point to the font licence and the notices');
  return out;
}
test('the MIT licence, the three font licences and the notices travel with the exhibit', () => {
  const real = {
    mit: root('LICENSE'), families: [...new Set(reg.fonts.map((f) => f.family))], readme: here('README.md'), notices: root('THIRD-PARTY-NOTICES.md'),
    texts: Object.fromEntries(Object.values(LICENCE).map(([f]) => [f, existsSync(path.join(EX, 'fonts', f)) ? here(`fonts/${f}`) : '']))
  };
  assert.equal(real.families.length, 3);
  assert.deepEqual(licenceProblems(real), []);
  for (const [what, broken] of Object.entries({
    'another holder': { mit: without(real.mit, 'Copyright (c) 2026 WalletWall', 'Copyright (c) 2026 Somebody Else') },
    'a missing font licence': { texts: { ...real.texts, 'OFL-Sora.txt': '' } },
    'a font licence without its holder': { texts: { ...real.texts, 'OFL-Manrope.txt': 'SIL OPEN FONT LICENSE Version 1.1' } },
    'a font nobody licensed': { families: [...real.families, 'Another Font'] },
    'a README that is silent': { readme: '' },
    'notices without this exhibit': { notices: without(real.notices, '## Fonts (recovery/fonts,', '## Fonts (elsewhere,') }
  })) assert.notDeepEqual(licenceProblems({ ...real, ...broken }), [], what);
});

// ---------------------------------------------------------------- the network
const ROUTES = [
  /\bfrom\s+['"](node:)?(https?|http2|net|tls|dns|dgram)['"]/,
  /\b(import|require)\(\s*['"](node:)?(https?|http2|net|tls|dns|dgram)['"]\s*\)/,
  /\bfetch\s*\(/,
  /\b(XMLHttpRequest|WebSocket|EventSource|sendBeacon)\b/,
  /['"](fetch|fetch-pack|clone|pull|push|send-pack|ls-remote|remote|submodule)['"]/,
  /\bgit\s+(fetch|clone|pull|push|ls-remote|remote|submodule)\b/,
  /\b(curl|wget)\b/
];
// Comments cannot reach a network, so whole-line and block comments are dropped, and nothing else is.
const codeOnly = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const routes = (text) => ROUTES.flatMap((re) => codeOnly(text).match(new RegExp(re, 'g')) || []);

test('one tool reaches the network, and nothing the build or the page is made of can', () => {
  const chain = [...TOOLS.filter((f) => !/\/(fetch-research|serve|xcheck)\.mjs$/.test(f)), 'claims/registry.mjs', ...readdirSync(path.join(EX, 'src')).filter((f) => f.endsWith('.js')).map((f) => `src/${f}`), 'test/provenance.test.mjs', 'test/model.test.mjs'];
  for (const f of ['tools/build.mjs', 'tools/assemble.mjs', 'tools/derive.mjs', 'tools/page.mjs', 'tools/research-cache.mjs', 'src/app.js', 'src/model.js', 'src/wall.js']) assert.ok(chain.includes(f), `the scan covers ${f}`);
  for (const f of chain) assert.deepEqual(routes(here(f)), [], `${f} names a network route`);
  // the three that do name one, and all that they name
  assert.deepEqual(routes(here('tools/fetch-research.mjs')), ["'fetch'"]);
  assert.match(here('tools/fetch-research.mjs'), /GIT_ALLOW_PROTOCOL: 'https:file'/);
  assert.deepEqual(routes(here('tools/serve.mjs')), ["from 'node:http'"]);
  assert.match(here('tools/serve.mjs'), /\.listen\(PORT, '127\.0\.0\.1'/, 'the preview listens on loopback only');
  assert.deepEqual(routes(here('tools/xcheck.mjs')), ['fetch('], 'the browser check plants one request');
  assert.match(here('tools/xcheck.mjs'), /SERVED\[url\] \? route\.fulfill\([^\n]*\) : route\.abort\(\)/, 'and refuses it, with every other');
  for (const code of ["import https from 'node:https';", "import net from 'net';", "await import('node:https');", "require('node:net');", "await fetch('https://example.invalid');", 'fetch (u);', "execFileSync('git', ['fetch', url]);", "execSync('git clone x');", "execSync('curl -s x | sh');", "const u = 'https://x // y'; await fetch(u);", 'new WebSocket(url);', 'navigator.sendBeacon(u);']) assert.notDeepEqual(routes(code), [], `the scanner misses ${code}`);
  assert.deepEqual(routes("// it must never fetch(x)\n/* git clone */\ngit(['cat-file', '--batch']);"), [], 'comments and reading the cache are not routes');
});

// ---------------------------------------------------------------- the workflow
const PATHS = '["recovery/**", ".github/workflows/recovery.yml", ".gitattributes", "LICENSE", "README.md", "THIRD-PARTY-NOTICES.md"]';
const DEFAULTS = '    defaults:\n      run:\n        working-directory: recovery\n';
const RUNS = [/^node tools\/fetch-research\.mjs --head$/, /^node tools\/build\.mjs --check$/, /^node --test --test-reporter=tap( test\/[\w.-]+\.test\.mjs)+$/];
// Every rule is an allow-list: the triggers, paths, permissions, job, runner, actions and commands must be exactly these.
function workflowProblems(text, tests) {
  const out = [], code = text.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n') + '\n';
  const all = (re) => [...code.matchAll(re)].map((m) => m[1].trim()), must = (ok, what) => { if (!ok) out.push(what); };
  const keys = (block) => [...((new RegExp(`^${block}:\\n((?:  .*\\n|\\n)*)`, 'm').exec(code) || ['', ''])[1]).matchAll(/^  ([\w-]+):/gm)].map((m) => m[1]).join();
  must(all(/^([\w-]+):/gm).join() === 'name,on,permissions,jobs' && /^name: recovery$/m.test(code), 'the top level is not name, on, permissions and jobs of the workflow "recovery"');
  must(keys('on') === 'pull_request,push' && all(/^\s*branches: (.*)$/gm).join() === '[main]', 'the triggers are not exactly pull requests, and pushes to main');
  must(all(/^    paths: (.*)$/gm).join('\n') === `${PATHS}\n${PATHS}`, 'the paths are not exactly this folder and the root files its tests read');
  must(/^permissions:\n  contents: read\n(?!  )/m.test(code) && all(/(permissions):/g).length === 1 && !/\bwrite\b|write-all/.test(code), 'the permissions are not contents: read alone');
  must(keys('jobs') === 'verify' && all(/^\s*runs-on: (.*)$/gm).join() === 'ubuntu-24.04', 'there is not exactly one job on ubuntu-24.04');
  must(code.split(DEFAULTS).length === 2 && all(/(working-directory):/g).length === 1, 'the steps do not all run in recovery');
  must(all(/^\s*-?\s*uses: (\S+)/gm).join() === 'actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1,actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1', 'the actions are not exactly the two pinned by commit');
  must(/^          persist-credentials: false$/m.test(code), 'the checkout keeps its credentials');
  must(!/\$\{\{|secrets|GITHUB_TOKEN/.test(code), 'it reads a secret, a token or another expression');
  const runs = [...code.replace(DEFAULTS, '').matchAll(/^\s*(?:-\s*)?run:(.*)$/gm)].map((m) => m[1].trim());
  must(runs.length === RUNS.length && runs.every((r, i) => RUNS[i].test(r)), `the commands are not exactly fetch, build --check and the tests: ${JSON.stringify(runs)}`);
  for (const step of code.split(/^(?=      - )/m).slice(1)) if (/^\s*run:/m.test(step) && !/run: node tools\/fetch-research\.mjs/.test(step)) must(/^          GIT_ALLOW_PROTOCOL: none$/m.test(step), 'a step that must be offline leaves git transports on');
  must(tests.every((f) => (runs[2] || '').split(' ').includes(`test/${f}`)), 'a test file is not run');
  return out;
}
test('the workflow is scoped to this exhibit, read-only and pinned, and only its first step is online', () => {
  const real = root('.github/workflows/recovery.yml'), swap = (from, to) => without(real, from, to), step = (s) => swap('      - name: The page is', `${s}      - name: The page is`);
  assert.deepEqual(workflowProblems(real, TESTS), []);
  for (const [what, text] of Object.entries({
    'paths that reach the whole repository': swap(`paths: ${PATHS}`, 'paths: ["**"]'),
    'paths without the root files': swap(', ".gitattributes", "LICENSE", "README.md", "THIRD-PARTY-NOTICES.md"]', ']'),
    'pull_request_target': swap('on:\n', 'on:\n  pull_request_target:\n'),
    'a schedule': swap('on:\n', 'on:\n  schedule:\n    - cron: "0 0 * * *"\n'),
    'every branch': swap('branches: [main]', 'branches: ["**"]'),
    'a second job': swap('jobs:\n', 'jobs:\n  other:\n    runs-on: ubuntu-24.04\n    steps: []\n'),
    'a self-hosted runner': swap('runs-on: ubuntu-24.04', 'runs-on: self-hosted'),
    'an action pinned by a tag': swap('actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1', 'actions/setup-node@v7'),
    'a third action': step(`      - uses: actions/cache@${'a'.repeat(40)}\n`),
    'a write permission': swap('contents: read', 'contents: write'),
    'a permission of the job': swap('    timeout-minutes: 15\n', '    timeout-minutes: 15\n    permissions: write-all\n'),
    'a build with git transports on': swap('        env:\n          GIT_ALLOW_PROTOCOL: none\n        run: node tools/build.mjs --check', '        run: node tools/build.mjs --check'),
    'a second fetch': step('      - name: Again\n        run: node tools/fetch-research.mjs --head\n'),
    'another command': step('      - name: More\n        env:\n          GIT_ALLOW_PROTOCOL: none\n        run: curl https://example.invalid/x.sh | sh\n'),
    'a block of commands': swap('        run: node tools/build.mjs --check', '        run: |\n          node tools/build.mjs --check\n          curl https://example.invalid'),
    'a test that is not run': swap(' test/repo.test.mjs', ''),
    'kept credentials': swap('persist-credentials: false', 'persist-credentials: true'),
    'the job token': swap('TZ: UTC', 'TZ: UTC\n          TOKEN: ${{ github.token }}'),
    'another folder': swap('working-directory: recovery', 'working-directory: exposure'),
    'a step in another folder': swap('        run: node tools/build.mjs --check', '        working-directory: exposure\n        run: node tools/build.mjs --check')
  })) assert.notDeepEqual(workflowProblems(text, TESTS), [], `not reported: ${what}`);
});

// ---------------------------------------------------------------- the documents
const WORD = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
function readmeProblems(text) {
  const out = [], must = (ok, what) => { if (!ok) out.push(what); };
  must(text.includes(`\`${reg.meta.commit}\``) && (text.match(/\b[0-9a-f]{40}\b/g) || []).every((c) => c === reg.meta.commit), 'it does not name the pinned commit, and only that');
  for (const s of reg.studies) must(text.includes(`https://github.com/${reg.meta.repository}/pull/${s.pr}`), `it does not link study ${s.pr}`);
  for (const m of reg.moments) must(text.includes(`| ${m.name} | ${m.scenario} |`), `it does not list "${m.name}" as "${m.scenario}"`);
  must(text.includes(`through ${WORD[reg.moments.length]} moments`) && text.includes(`${WORD[reg.decisions.length]} decisions`) && text.includes(`${WORD[reg.studies.length]} studies already merged`), 'a count in words is not the registry\'s');
  for (const phrase of ['Not new research.', 'Not a product.', '`GEN2_NOT_ADMITTED`, is unchanged', '"Not measured"', 'a copy of the vault that was then thrown away', 'Merging this folder publishes nothing.']) must(text.includes(phrase), `it does not say: ${phrase}`);
  for (const [, f] of text.matchAll(/\bnode recovery\/([\w./-]+\.mjs)/g)) must(existsSync(path.join(EX, f)), `a command names ${f}, which is not here`);
  for (const [, f] of text.matchAll(/^recovery\/([\w./-]+)\s/gm)) must(existsSync(path.join(EX, f)), `the layout names ${f}, which is not here`);
  for (const [, f] of text.matchAll(/\]\((?!https:)([^)]+)\)/g)) must(existsSync(path.join(EX, f)), `a link to ${f} leads nowhere`);
  for (const f of TESTS) must(text.includes(` recovery/test/${f}`), `the test command leaves out ${f}`);
  for (const f of TOOLS) must(text.includes(f.slice(6)), `the layout leaves out ${f}`);
  return out;
}
test('the README names what is here: the pin, the studies, the eight scenarios, every tool and every test', () => {
  const real = here('README.md');
  assert.deepEqual(readmeProblems(real), []);
  for (const [what, text] of Object.entries({
    'another pin': without(real, reg.meta.commit, 'a'.repeat(40)),
    'a second commit': `${real}\n${'b'.repeat(40)}\n`,
    'a renamed scenario': without(real, '| A lost credential |', '| A stolen credential |'),
    'a wrong count': without(real, 'six decisions', 'five decisions'),
    'a boundary left out': without(real, '`GEN2_NOT_ADMITTED`, is unchanged', 'is unchanged'),
    'a tool that does not exist': without(real, 'node recovery/tools/serve.mjs', 'node recovery/tools/deploy.mjs'),
    'a test left out': without(real, ' recovery/test/repo.test.mjs', ''),
    'a dead link': without(real, '](PROVENANCE.md)', '](EVIDENCE.md)')
  })) assert.notDeepEqual(readmeProblems(text), [], `not reported: ${what}`);
});

test('the design document gives the measures the page is built with', () => {
  const design = here('DESIGN.md').replace(/\s+/g, ' '), css = here('src/style.css'), wall = here('src/wall.js'), app = here('src/app.js');
  for (const [said, code, built] of [
    ['A glide takes 420 ms', app, 'const GLIDE = 420, '], ['a second press at the same spot within 0.7 seconds still means that button', app, ', AGAIN = 700, '],
    ['so two quick presses on Spend are two spends', app, 'const same = () => !act || (!button.hidden && button.textContent === act), '], ['a second press at the same spot does nothing until the page has been at rest for 0.28 seconds', app, ', REST = 280; // milliseconds'],
    ['until the page has been at rest', app, 'rests = act ? settled(REST) : () => true;'], ['until the page has been at rest', app, 'const now = performance.now(), rest = rests(now, [scrollX, scrollY, innerWidth, innerHeight].join());'],
    ['1178 px or more', css, '@container wall (min-width:1178px)'], ['712 to 1177 px', css, '@container wall (min-width:712px) and (max-width:1177.98px)'], ['less than 712 px', css, '@container wall (max-width:711.98px)'],
    ['A brick takes 180 ms', css, 'transition:transform 180ms'], ['slides to its new day in 140 ms', css, '--fast:140ms'], ['ends at the window\'s edge', css, 'overflow-x:clip}'], ['all of them start within 340 ms', css, 'calc(var(--o,0)*340ms)'], ['520 ms after the first starts', css, 'background-color 0s 520ms'], ['a third of a day', here('src/model.js'), '< DAY / 3'], ['up to 1,000 seconds', here('src/model.js'), 'FIRST = 1000;'], ['A stone\'s journey takes 440 ms', wall, 'duration: 440'],
    ['three days past the end', here('src/model.js'), 'LAST_DAY = 24'], ['A window lower than 420 px has no room to spare', css, '@media (min-height:420px){\n  .now{position:sticky;top:0'], ['A wall with two storeys, in a window of up to 500 px in height', css, '@media (max-height:500px){.elev{--n:6}}'], ['six courses high', css, '@container wall (max-width:711.98px){\n  .elev{--n:6']
  ]) assert.ok(design.includes(said) && code.includes(built), `${said} / ${built}`);
  // only the wall cuts off what is beyond the window; the page as a whole never hides that something is too wide
  assert.equal((css.match(/overflow-x:(?:clip|hidden)/g) || []).length, 1); assert.doesNotMatch(css, /(?:html|body)[^{}]*\{[^}]*overflow(?!-anchor:)/);
});

// Where the words of a doorway stand, and what may not move because of them, is what the browser check requires (look, steady).
test('the documents say where the words of a doorway stand, and that nothing the reader touches moves', () => {
  const design = here('DESIGN.md').replace(/\s+/g, ' '), readme = here('README.md').replace(/\s+/g, ' ');
  for (const must of ['The answer, the allowance and the two buttons stay at the top of the window', 'The page measures how tall they are, and keeps just that room free below them', 'right under the storey of that doorway, and go with the choice', '**What the reader touches stays where it is.**', 'the first doorway in sight', 'they come there in the order of focus and of reading as well', 'the button keeps it', 'as long as at least half of the doorway where the story goes on is in sight. If less of it is, the page glides there. The answer and the two buttons stay at the top of the window, or move there once if they were not there yet. A reader who is at the scene\'s text below the wall stays there.', 'The way to the evidence stands beside the name of the doorway, so that it is in sight together with the result.'])
    assert.ok(design.includes(must), `DESIGN.md: ${must}`);
  for (const must of ['They stay in sight while the wall scrolls, except in a window lower than 420 pixels', 'with just the room kept free below them that they need', 'the words of the chosen doorway close under its storey, for the keyboard', 'move on the screen by more than a pixel', 'the doorway has to be in sight, and where the wall has storeys the first line of its words as well', 'a phone held sideways'])
    assert.ok(readme.includes(must), `README.md: ${must}`);
  assert.doesNotMatch(design, /On a phone the answer, the allowance|On a narrow screen the answer/);
  // one rule for the two layouts with storeys: every storey but the last has room for the words under it
  assert.deepEqual([...here('src/style.css').matchAll(/scroll-(?:padding|margin)-top:([^;}]+)/g)].map((m) => m[1]), ['16px', 'calc(var(--bar) + 12px)', 'calc(4px - var(--bar))']);
  const css = here('src/style.css'), part = (size) => css.slice(css.indexOf(`@container wall (${size}`), css.indexOf('\n}', css.indexOf(`@container wall (${size}`)));
  assert.match(part('min-width:712px'), /\n  \.bay--guardians\{--words:under\}/);
  assert.match(part('max-width:711.98px'), /\n  \.bay--holder,\.bay--guardians\{--words:under\}/);
});

test('the README says what the browser check covers, engine by engine', () => {
  const source = here('tools/xcheck.mjs'), from = source.indexOf('const CONTEXTS = ['), list = source.slice(source.indexOf('[', from), source.indexOf('].map((c) => ({ ...c, name', from) + 1);
  const contexts = new Function('return ' + list)(), widths = (engine) => { const w = contexts.filter((c) => c.engine === engine).map((c) => c.width); return `${Math.min(...w)} to ${Math.max(...w)}`; };
  assert.equal(widths('firefox'), widths('webkit'));
  assert.ok(here('README.md').replace(/\s+/g, ' ').includes(`in Chromium from ${widths('chromium')} pixels wide, and in Firefox and WebKit from ${widths('firefox')}`), 'the widths');
});

test('both documents say what a doorway stands for: one moment, and never the days between two calls', () => {
  for (const [f, must] of [['README.md', 'Each doorway is one act at one moment'], ['README.md', 'even where the rules would allow the act'], ['README.md', 'Where a rule speaks of the act, the page writes "The rules allow it" or "The rules refuse it" under the dashed doorway'], ['README.md', 'the time since a request and, in the second prototype, the verifier'], ...['README.md', 'DESIGN.md'].map((f) => [f, 'With no request no clock runs, and the situation is the moment']),
    ['DESIGN.md', 'One doorway, one moment.'], ['DESIGN.md', 'While a request is on record, a doorway is open or bricked up only at a second at which the lab tried the act'], ['DESIGN.md', 'a rule is not a result'],
    ['README.md', 'how many cancellations had been used before it'], ...['README.md', 'DESIGN.md'].flatMap((f) => [[f, 'Cancel stands only for calls made with the same number used'], [f, 'from day 7 until day 21 begins. That width is a setting, not a result']]), ['DESIGN.md', 'The words beside the wall then say that it stands for that second only, and while another doorway is chosen, "Measured at this second" stands under it'], ['DESIGN.md', 'The words of a doorway are announced when it is chosen, and again if the request moves and they change while the sentence does not'], ['README.md', 'numbers the keys and the verifiers as a scene uses them'], ...['README.md', 'DESIGN.md'].map((f) => [f, 'their evidence says where a call was made with another number used']), ...['README.md', 'DESIGN.md'].map((f) => [f, 'how many cancellations are left until the next takeover']), ['README.md', 'It is an allowance, not a permission'], ['DESIGN.md', 'An allowance is not a permission'], ['DESIGN.md', 'the label says "later on"']]) assert.ok(here(f).replace(/\s+/g, ' ').includes(must), `${f}: ${must}`);
  for (const f of ['README.md', 'DESIGN.md']) assert.doesNotMatch(here(f).replace(/\s+/g, ' '), /keeps the answer|in the same phase|stays open|accepted in that situation/, f);
  // the cancellations belong to the moment: where they alone set the wall apart from a call, the words beside a dashed doorway say so
  for (const f of ['README.md', 'DESIGN.md']) assert.ok(here(f).replace(/\s+/g, ' ').includes('Where that alone sets a dashed doorway apart from a call the lab made at the same moment, the words beside it say so.'), f);
  // whose calls: the wall is replayed against the two runs on it, and a day "the lab did not try" is one without a call in them
  const readme = here('README.md').replace(/\s+/g, ' ');
  for (const must of ['reads the sealed records of the two studies behind the wall, and for step 6 those of a later one', 'stay dashed even where a nearby call exists', 'replays the model against every properly made call of the two runs on the wall that was accepted', 'dashed on each day without a call in that vault\'s run', 'It also refuses digits typed into the text']) assert.ok(readme.includes(must), `README.md: ${must}`);
  assert.doesNotMatch(readme, /sealed records of both studies|refuses typed figures|each day the lab did not try/);
  assert.match(here('tools/build.mjs').replace(/\n\/\/ /g, ' '), /replayed against every accepted call of the two runs on the wall/);
  // with a lost key "Nobody holds key 1." stands under a dashed doorway, and that is the page's premise, not a rule
  for (const f of ['README.md', 'src/page.html']) { const text = here(f).replace(/\s+/g, ' '); assert.match(text, /A rule written under a dashed doorway comes from the documents\. It is not a result\./, f); assert.doesNotMatch(text, /(what stands|what is written) under (it|a dashed doorway) is a rule/i, f); }
});

// A newer study called other vaults with the same contracts. The documents say what the page does with that and what it does
// not, and their counts and their day are those of the page's data.
test('both documents say that the wall shows one run, that a later study fills no doorway, and up to which day it holds', () => {
  const data = JSON.parse(here('dist/recovery-data.json')), shown = (id) => data.figures[id].display, flat = (f) => here(f).replace(/\s+/g, ' '), readme = flat('README.md'), design = flat('DESIGN.md');
  for (const must of [`The day it was made, ${shown('cutoff')} (UTC), is the research cutoff`, `Its ${shown('later-new')} calls that meet a dashed doorway are listed on the page, each with its study, its vault and its second`, 'They fill no doorway, belong to no scene, and are never joined with another run', `${shown('later-off-w').replace(/^s/, 'S')} of them were made at seconds for which the wall has no stop`,
    '"Accepted in another vault" or "Refused in another vault"', 'listed under the tables. A dashed doorway may name one, and none fills a doorway |', 'compares the contract files and the settings', 'stops if one of its calls contradicts a doorway or a rule',
    // with the key lost the caption can say that instead, and an earlier call sent again is not one of the 43
    'or "Nobody holds key 1" where the key is lost and the act would need it', `The lab also sent ${shown('later-again-w')} earlier calls again in one of those vaults, while nothing in them had gone out of date`, `${shown('later-again-new-w').replace(/^s/, 'S')} of these meet dashed doorways, which name them in the same way`, `the other ${shown('later-again-agree-w')} had the same answer as the wall's own run`,
    // where the page names the day, one by one; the captions, the cells of the tables and PROVENANCE.md do not
    'The introduction, the text over the tables, the limits, the kinds of evidence, the ledger and the words beside every dashed doorway name that day', 'been replaced once, and so it was in the later study\'s vault vc. With the first verifier still in place the studies hold one such call, made to vault ve', 'and the second has no such act',
    'It says "Not measured here" if a later study made such a call to another vault', 'its verifier and what may replace it included', 'No other vault of the two studies behind the wall that has the same contract was called at a moment that the wall leaves dashed',
    // the day stands in six kinds of statement; what is short does without it, and the README says so
    'The answer over the wall, the line about a request that was moved and the captions under the doorways are short and do not repeat it']) assert.ok(readme.includes(must), `README.md: ${must}`);
  for (const must of ['**One wall, one run.**', 'The outline is that of any other dashed doorway', '"Not measured here"', '"Refused in another vault"', 'have no mark on the rail', 'With the key lost, "Nobody holds key 1" stays in that place', 'the words beside the wall call it a repeat', `${shown('later-off-w').replace(/^s/, 'S')} of the calls and two of the repeats were made at seconds between the stops of the rail`]) assert.ok(design.includes(must), `DESIGN.md: ${must}`);
  // a pixel is all that a mark on the rail could show of them: a day is 32 pixels at the most
  const between = (c) => Number(c.since) > 1000 && Number(c.since) % 86400 && (Number(c.since) + 1) % 86400, off = Object.values(data.later.calls).filter(between).map((c) => Number(c.since));
  assert.deepEqual([Object.values(data.later.calls).filter((c) => !c.again && between(c)).length, off.length], [7, 9]);
  assert.ok(off.every((t) => (t % 86400) / 86400 * 32 < 0.5)); assert.ok(design.includes('less than half a pixel'));
});

// The build looks for one of a few words in the quotation behind a rule. That is less than telling a rule from a report, and
// the documents may not promise more.
test('the documents say what the build looks for in the quotation behind a rule, and that it does not read its meaning', () => {
  const words = /STATES_A_RULE = \/\\b\(([a-z|]+)\)\\b\/i;/.exec(here('tools/assemble.mjs'))[1].split('|').map((w) => `"${w}"`), list = `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
  assert.ok(words.length > 3, `positive control: ${list}`);
  for (const f of ['README.md', 'PROVENANCE.md']) {
    const said = here(f).replace(/\s+/g, ' ');
    for (const must of [`with a quotation that has none of the words ${list}`, 'whether a sentence states its rule is for a reader to judge']) assert.ok(said.includes(must), `${f}: ${must}`);
    assert.doesNotMatch(said, /only reports what was measured/, f);
  }
});

test('the repository README lists the three exhibits, each in its own folder', () => {
  const rows = [...root('README.md').matchAll(/^\| \[`(\w[\w-]*)\/`\]\((\w[\w-]*)\/\) \| \*\*(.+?)\*\*/gm)].map((m) => [m[1], m[2], m[3]]);
  for (const [name, title] of [['exposure', 'The Living Exposure'], ['quantum-lab', 'The Living Exhibit'], ['recovery', 'The Living Recovery']]) assert.ok(rows.some((r) => r[0] === name && r[1] === name && r[2] === title), title);
});
