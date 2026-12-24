#!/usr/bin/env node
// Prepare the research cache: the ONE step of this exhibit that uses the network. Adapted from
// quantum-lab/tools/fetch-research.mjs in this repository (folder and variable names only).
//
//   node recovery/tools/fetch-research.mjs                  fetch the pinned research commit
//   node recovery/tools/fetch-research.mjs --head           also fetch the Lab's main (only to report later research)
//   node recovery/tools/fetch-research.mjs --dry-run        print what would be fetched, from where, and stop
//   node recovery/tools/fetch-research.mjs --source <url-or-path>   fetch from a mirror or a local repository
//
// The exhibit presents one commit of the Quantum Lab repository, named in claims/registry.mjs. That commit is a SHA-1
// Git object and this repository's objects are SHA-256, so it cannot live here: it is fetched, by its exact id and at
// depth one, into a separate bare SHA-1 repository (the research cache: recovery/.research/ unless RECOVERY_RESEARCH_GIT_DIR
// names another). build.mjs and the tests then read it offline. Fetching verifies nothing about the research itself:
// that is the build's job, which checks every cited file against its SHA-512 pin in claims/pins.json.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { AUTHORITATIVE_REPOSITORY, EX, HEAD_REF, PIN_REF, cacheDir, cacheProblem, commitPresent, git, gitEnv } from './research-cache.mjs';

const argv = process.argv.slice(2);
const die = (m) => { console.error(`FETCH REFUSED: ${m}`); process.exit(2); };
const known = new Set(['--head', '--dry-run', '--source']);
const sourceAt = argv.indexOf('--source');
const unknown = argv.filter((a, i) => !known.has(a) && !(sourceAt >= 0 && i === sourceAt + 1));
if (unknown.length) die(`unknown argument ${unknown[0]} (usage: fetch-research.mjs [--head] [--dry-run] [--source <url-or-path>])`);
if (sourceAt >= 0 && !argv[sourceAt + 1]) die('--source needs a url or a path');
if (sourceAt >= 0 && argv[sourceAt + 1].startsWith('-')) die('--source must be a url or a path, not an option');

const reg = (await import(pathToFileURL(path.join(EX, 'claims', 'registry.mjs')).href)).default;
const COMMIT = reg.meta.commit;
if (reg.meta.repository !== AUTHORITATIVE_REPOSITORY) die(`claims/registry.mjs presents research of ${reg.meta.repository}; this tool fetches research only from ${AUTHORITATIVE_REPOSITORY}`);
if (!/^[0-9a-f]{40}$/.test(COMMIT)) die('claims/registry.mjs names no full 40-hex research commit');
const SOURCE = sourceAt >= 0 ? argv[sourceAt + 1] : `https://github.com/${AUTHORITATIVE_REPOSITORY}.git`;
const CACHE = cacheDir();
const WANT_HEAD = argv.includes('--head');

console.log(`research repository : ${AUTHORITATIVE_REPOSITORY}`);
console.log(`pinned commit       : ${COMMIT}`);
console.log(`source              : ${SOURCE}`);
console.log(`research cache      : ${CACHE}`);
if (argv.includes('--dry-run')) {
  console.log(`would fetch         : the pinned commit${WANT_HEAD ? ' and the research head (main)' : ''}; nothing was fetched`);
  process.exit(0);
}

// Only https and local repositories; never ext:: or other helpers.
const fetchEnv = gitEnv({ GIT_ALLOW_PROTOCOL: 'https:file' });
// Returns whether git fetched it. A failure refuses unless the caller says it may be survived.
const fetchInto = (refspecOrSha, { fatal = true } = {}) => {
  try {
    execFileSync('git', ['--git-dir', CACHE, 'fetch', '--no-tags', '--depth=1', '--', SOURCE, refspecOrSha], { env: fetchEnv, maxBuffer: 1 << 26, stdio: ['ignore', 'inherit', 'inherit'] });
    return true;
  } catch {
    if (fatal) die(`git could not fetch ${refspecOrSha} from ${SOURCE}`);
    return false;
  }
};

const problem = cacheProblem(CACHE);
if (problem && !/^there is no research cache/.test(problem)) die(problem);
if (problem) {
  mkdirSync(path.dirname(CACHE), { recursive: true });
  execFileSync('git', ['init', '--bare', '--quiet', '--object-format=sha1', CACHE], { env: gitEnv() });
}

if (commitPresent(CACHE, COMMIT)) console.log('pinned commit       : already in the cache');
else fetchInto(COMMIT);
if (!commitPresent(CACHE, COMMIT)) die(`${SOURCE} did not provide the pinned research commit ${COMMIT}`);
git(CACHE, ['update-ref', PIN_REF, COMMIT]);
console.log(`pinned commit       : ${COMMIT} is in the research cache (${PIN_REF})`);

// The research head only lets the build REPORT later research; nothing is verified against it. So failing to fetch it is a
// warning, not a refusal: the pinned commit above is what the exhibit depends on.
if (WANT_HEAD) {
  if (fetchInto(`+refs/heads/main:${HEAD_REF}`, { fatal: false })) {
    console.log(`research head       : ${String(git(CACHE, ['rev-parse', `${HEAD_REF}^{commit}`])).trim()} (${HEAD_REF}; reported only, never used to verify)`);
  } else {
    console.log(`research head       : NOT fetched (WARNING: ${SOURCE} gave no main); later research changes will not be reported, the pinned commit is unaffected`);
  }
}
