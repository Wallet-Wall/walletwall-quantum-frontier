#!/usr/bin/env node
// Build The Living Recovery: one self-contained, ASCII-only HTML page.
//
//   node recovery/tools/build.mjs                    verify every claim, then write recovery/dist/ and recovery/PROVENANCE.md
//   node recovery/tools/build.mjs --check            verify every claim and compare with the committed files (no writes);
//                                                    --ci is the same check
//   node recovery/tools/build.mjs --pin              record the SHA-512 of every cited file at the pinned research commit
//   node recovery/tools/build.mjs --research-commit  print the pinned research commit (for CI) and exit
//
// The exhibit presents one commit of the Quantum Lab repository, named in claims/registry.mjs. What each doorway shows
// is sorted from the sealed records of two studies at that commit, and the calls of a later one are set beside them. Every
// figure, quotation and scene is checked against the same bytes, and the page's state machine is replayed against every
// accepted call of the two runs on the wall (tools/assemble.mjs). The bytes are read from the Git objects of the research
// cache, offline, and must equal their pins in claims/pins.json.
//
// Exit 2: refused, because the cache, the commit or a cited file is not here (tools/fetch-research.mjs prepares it).
// Exit 1: a claim, a pin or a committed file does not hold. No dependencies beyond Node.js 24 and git.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { cacheDir, cacheProblem, commitAt, commitPresent, headRevision, readAt, EX } from './research-cache.mjs';
import { assemble, sha512 } from './assemble.mjs';
import { renderPage, provenanceMd } from './page.mjs';
import reg from '../claims/registry.mjs';

const args = new Set(process.argv.slice(2));
const CHECK = args.has('--check') || args.has('--ci');
const PIN = args.has('--pin');
const COMMIT = reg.meta.commit;
if (args.has('--research-commit')) { console.log(COMMIT); process.exit(0); }

const CACHE = cacheDir();
function refuse(message) {
  console.error(`BUILD REFUSED: ${message}`);
  console.error(`The exhibit is verified only against its pinned research commit ${COMMIT} of ${reg.meta.repository}. Prepare the research cache (the one step that uses the network) and run again:`);
  console.error('  node recovery/tools/fetch-research.mjs');
  process.exit(2);
}
function failed(errors) {
  console.error(`BUILD FAILED: ${errors.length} problem(s)`);
  for (const e of errors) console.error(' - ' + e);
  process.exit(1);
}
if (!/^[0-9a-f]{40}$/.test(COMMIT)) refuse('registry.mjs names no full 40-hex research commit');
{ const problem = cacheProblem(CACHE); if (problem) refuse(problem); }
if (!commitPresent(CACHE, COMMIT)) refuse(`research commit ${COMMIT} is not in the research cache at ${CACHE}`);

const pinsPath = path.join(EX, 'claims', 'pins.json');
const pins = existsSync(pinsPath) ? JSON.parse(readFileSync(pinsPath, 'utf8')) : { commit: '', files: {} };
const made = assemble({ reg, pins, pinning: PIN, commit: commitAt(CACHE, COMMIT), read: (paths) => readAt(CACHE, COMMIT, paths) });
if (made.unavailable.length) refuse(`the pinned commit lacks ${made.unavailable.length} cited file(s): ${made.unavailable.join(', ')}`);
if (made.errors.length) failed(made.errors);
if (PIN) {
  writeFileSync(pinsPath, JSON.stringify({ note: `SHA-512 of every research file the exhibit cites, read at research commit ${COMMIT}. Written by build.mjs --pin.`, commit: COMMIT, files: made.files }, null, 2) + '\n');
  console.log(`pinned ${Object.keys(made.files).length} files at ${COMMIT}`);
  process.exit(0);
}

const src = (f) => readFileSync(path.join(EX, 'src', f), 'utf8');
const { html, errors } = renderPage({
  bundle: made.bundle, canonical: made.canonical, digest: made.digest, used: made.used,
  fonts: reg.fonts.map((f) => ({ ...f, bytes: Buffer.from(readFileSync(path.join(EX, 'fonts', f.file), 'ascii').trim(), 'base64') })),
  template: src('page.html'), style: src('style.css'), app: src('app.js'),
  modules: ['model', 'integrity', 'wall'].map((m) => [m, src(`${m}.js`)])
});
if (errors.length) failed(errors);

const sums = `${sha512(Buffer.from(html, 'utf8'))}  living-recovery.html\n${sha512(Buffer.from(made.canonical, 'utf8'))}  recovery-data.json\n`;
const outputs = [['dist/living-recovery.html', html], ['dist/recovery-data.json', made.canonical], ['dist/SHA512SUMS', sums], ['PROVENANCE.md', provenanceMd(made)]];
const b = made.bundle;
const counts = `${b.moments.length} moments, ${b.moments.reduce((n, m) => n + m.beats.length, 0)} beats, ${Object.values(b.vaults).reduce((n, v) => n + Object.keys(v.calls).length, 0)} sealed calls, ${Object.keys(b.figures).length} figures, ${Object.keys(b.quotes).length} quotes, ${Object.keys(b.files).length} pinned files`;
if (CHECK) {
  const stale = outputs.filter(([f, c]) => { const p = path.join(EX, f); return !existsSync(p) || readFileSync(p, 'utf8') !== c; }).map(([f]) => `recovery/${f}`);
  if (stale.length) { console.error(`CHECK FAILED: the committed files differ from what the research at ${COMMIT} produces: ${stale.join(', ')}`); process.exit(1); }
  console.log(`CHECK PASS: ${counts}; every claim verified against research commit ${COMMIT}; recovery/dist and PROVENANCE.md match`);
} else {
  mkdirSync(path.join(EX, 'dist'), { recursive: true });
  for (const [f, c] of outputs) writeFileSync(path.join(EX, f), c);
  console.log(`BUILD PASS: ${counts}; every claim verified against research commit ${COMMIT}`);
  console.log(`page ${Buffer.byteLength(html)} bytes; data bundle ${made.canonical.length} bytes, SHA-512 ${made.digest}`);
}

// Research that changed after the pinned commit is reported when the cache also holds the Lab's main; never used.
const HEAD = headRevision(CACHE);
if (!HEAD) console.log('The research cache holds no research head, so later research changes are not reported (fetch-research.mjs --head adds it).');
else {
  const pinned = readAt(CACHE, COMMIT, Object.keys(b.files)), later = readAt(CACHE, HEAD, Object.keys(b.files));
  const moved = Object.keys(b.files).filter((f) => !later.get(f) || !later.get(f).equals(pinned.get(f)));
  console.log(moved.length ? `Research head ${HEAD} differs in ${moved.length} cited file(s); the exhibit keeps presenting ${COMMIT}: ${moved.join(', ')}` : `Research head ${HEAD}: every cited file is unchanged since the pinned commit.`);
}
