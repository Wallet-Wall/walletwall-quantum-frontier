// Where the exhibit's pinned research lives, and how to read it. Shared by build.mjs, fetch-research.mjs and the tests,
// so that all of them agree on one location and one way of reading. Adapted from quantum-lab/tools/research-cache.mjs in
// this repository: only the environment variable and this comment differ, so that each exhibit stays self-contained.
//
// The exhibit presents ONE commit of the Quantum Lab repository (Wallet-Wall/walletwall-quantum-lab), the authoritative
// home of the research. This repository's Git objects are SHA-256 and the Lab's are SHA-1, so that commit cannot live
// here: it lives in a separate bare SHA-1 repository, the "research cache", which tools/fetch-research.mjs prepares (the
// one step that uses the network). Everything else reads the cache with plumbing commands that never reach the network.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const AUTHORITATIVE_REPOSITORY = 'Wallet-Wall/walletwall-quantum-lab';
export const EX = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_CACHE = path.join(EX, '.research', 'walletwall-quantum-lab.git');
export const PIN_REF = 'refs/research/pin'; // keeps the pinned commit's objects reachable
export const HEAD_REF = 'refs/research/head'; // optional: the Lab's main, only to report research that moved on
export const cacheDir = (env = process.env) => path.resolve(env.RECOVERY_RESEARCH_GIT_DIR || DEFAULT_CACHE);

// Git is asked for objects already present; it must never fetch (a partial clone could otherwise fetch lazily), and
// nothing in the environment may redirect it to other repositories or objects.
export const gitEnv = (extra = {}) => {
  const env = { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0', ...extra };
  for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY', 'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_NAMESPACE', 'GIT_CEILING_DIRECTORIES']) {
    if (!(k in extra)) delete env[k];
  }
  return env;
};
export const git = (dir, args, opts = {}) =>
  execFileSync('git', ['--git-dir', dir, ...args], { env: gitEnv(), maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'], ...opts });

// null when the directory is a bare SHA-1 repository that can hold the pinned commit, else why not.
export function cacheProblem(dir) {
  if (!existsSync(dir)) return `there is no research cache at ${dir}`;
  let format;
  try { format = String(git(dir, ['rev-parse', '--show-object-format'])).trim(); } catch { return `${dir} is not a Git repository`; }
  if (format !== 'sha1') return `the research cache at ${dir} uses the ${format} object format, and the pinned research commit is a SHA-1 object`;
  return null;
}
export function commitPresent(dir, commit) {
  try { git(dir, ['cat-file', '-e', `${commit}^{commit}`]); return true; } catch { return false; }
}
// The bytes of one commit object. Its name is the SHA-1 of "commit <length>\0" and these bytes, so what they say (when it
// was made) can be proved from the pin alone.
export const commitAt = (dir, commit) => git(dir, ['cat-file', 'commit', commit]);
// The commit named by the cache's head ref, or null when the cache has none.
export function headRevision(dir) {
  try { return String(git(dir, ['rev-parse', '--verify', '--quiet', `${HEAD_REF}^{commit}`])).trim() || null; } catch { return null; }
}
// Read many blobs of one commit with one git process: git cat-file --batch answers each "REV:path" line with
// "<oid> <type> <size>", the bytes and a newline, or with "<spec> missing". Map: path -> Buffer, or null.
export function readAt(dir, rev, paths) {
  const out = new Map();
  if (!paths.length) return out;
  const raw = execFileSync('git', ['--git-dir', dir, 'cat-file', '--batch'], { input: paths.map((p) => `${rev}:${p}`).join('\n') + '\n', env: gitEnv(), maxBuffer: 1 << 28 });
  let at = 0;
  for (const p of paths) {
    const nl = raw.indexOf(0x0a, at);
    const head = raw.subarray(at, nl).toString('utf8').split(' ');
    at = nl + 1;
    if (head[head.length - 1] === 'missing' || head[1] !== 'blob') { out.set(p, null); continue; }
    const size = Number(head[2]);
    out.set(p, raw.subarray(at, at + size));
    at += size + 1;
  }
  return out;
}
