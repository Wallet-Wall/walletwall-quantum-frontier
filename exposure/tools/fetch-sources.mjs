// LIVING-EXPOSURE-01: fetch the primary sources at pinned commits and record their identities.
// Each GitHub file is read through `gh api` at an explicit commit, then checked against the git
// blob id the tree reports for that commit (sha1 of "blob <len>\0" + bytes). A file whose bytes do
// not hash to the tree's blob id is refused. RFC texts come from rfc-editor.org (immutable by number).
// Output: research/sources/<owner>__<repo>/<path> (not committed) and research/MANIFEST.json (committed).
// Usage: node tools/fetch-sources.mjs            (fetch missing files, verify all)
//        node tools/fetch-sources.mjs --verify   (no network: re-hash files against MANIFEST.json)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const OUT = join(ROOT, 'research', 'sources');
const MANIFEST = join(ROOT, 'research', 'MANIFEST.json');

export const PINS = {
  'bitcoin/bips': 'c1adae92e056679a24d0849d46a9909e5f3cbf93',
  'bitcoin/bitcoin': '25ef61648b24969f4f60720ff95ec24e2b7d2c5a',
  'ethereum/EIPs': '58c3b0f1afb53761ca4685f53217fa80a6b6745b',
  'ethereum/ERCs': '7708190e548ce6c3bf3bc47678e00c173b03b0d0',
  'ethereum/yellowpaper': 'efc5f9a1f356cba376c978eedb63cb0363c2aa85',
  'ethereum/execution-specs': '7b8124a77280edaaad877128937b71a1e3a7ebc5', // branch "mainnet"
  'anza-xyz/solana-sdk': '18548f346271905b5ddb7674099b29551d4d875a',
  'solana-foundation/solana-com': 'fbb93bd7b190206837ce4215ec78875dfec05d5e',
  'ethereum/consensus-specs': '6bff4db28e214ae7654943ea445ac1aeb5674e8c', // brief 2: confirmation and finality
};
// Licence of each source as read on 2026-12-15 (repository licence from GitHub; a BIP's own License header wins).
// It decides what may be redistributed: GPL and CC-BY-SA documents are referenced only, never copied or excerpted.
export const LICENSES = {
  'bitcoin/bips': 'per BIP header (PD, BSD-2-Clause or BSD-3-Clause; BIP-16 states none: reference only)',
  'bitcoin/bitcoin': 'MIT', 'ethereum/EIPs': 'CC0-1.0', 'ethereum/ERCs': 'CC0-1.0', 'ethereum/yellowpaper': 'CC-BY-SA-4.0 (reference only)',
  'ethereum/execution-specs': 'CC0-1.0', 'ethereum/consensus-specs': 'CC0-1.0', 'anza-xyz/solana-sdk': 'Apache-2.0',
  'solana-foundation/solana-com': 'GPL-3.0 (reference only)',
  'ietf/rfc8032': 'IETF Trust Legal Provisions (BCP 78/79); code components Revised BSD', 'ietf/rfc6979': 'IETF Trust Legal Provisions (BCP 78/79)',
  'nist/ir8547': 'US Government work (not subject to copyright in the US); reference only',
  'walletwall-quantum-lab': 'MIT (c) 2026 WalletWall',
};

const SOL_DOCS = 'apps/docs/content/docs/en/core/';
export const FILES = [
  ['bitcoin/bips', ['bip-0016.mediawiki', 'bip-0141.mediawiki', 'bip-0143.mediawiki', 'bip-0173.mediawiki',
    'bip-0340.mediawiki', 'bip-0340/test-vectors.csv', 'bip-0341.mediawiki', 'bip-0341/wallet-test-vectors.json',
    'bip-0342.mediawiki', 'bip-0350.mediawiki', 'bip-0360.mediawiki']],
  ['bitcoin/bitcoin', ['src/script/solver.cpp', 'src/script/solver.h', 'src/addresstype.cpp']],
  ['ethereum/EIPs', ['EIPS/eip-2.md', 'EIPS/eip-155.md', 'EIPS/eip-712.md', 'EIPS/eip-1014.md', 'EIPS/eip-1559.md',
    'EIPS/eip-2718.md', 'EIPS/eip-2930.md', 'EIPS/eip-7702.md', 'EIPS/eip-7951.md']],
  ['ethereum/ERCs', ['ERCS/erc-191.md', 'ERCS/erc-1271.md', 'ERCS/erc-4337.md', 'ERCS/erc-6492.md']],
  ['ethereum/yellowpaper', ['Paper.tex']],
  ['ethereum/execution-specs', ['src/ethereum/crypto/elliptic_curve.py', 'src/ethereum/forks/osaka/transactions.py',
    'src/ethereum/forks/osaka/utils/address.py', 'src/ethereum/forks/osaka/fork.py']],
  ['anza-xyz/solana-sdk', ['address/src/lib.rs', 'address/src/derive.rs', 'address/src/syscalls.rs',
    'message/src/legacy.rs', 'pubkey/src/lib.rs']],
  ['solana-foundation/solana-com', ['pda/index.mdx', 'pda/pda-derivation.mdx', 'pda/pda-accounts.mdx',
    'accounts/account-types.mdx', 'accounts/account-structure.mdx', 'transactions/transaction-structure.mdx',
    'transactions/index.mdx', 'wallets.mdx', 'programs/precompiles.mdx', 'transactions/confirmation.mdx'].map((p) => SOL_DOCS + p)],
  ['ethereum/consensus-specs', ['specs/phase0/beacon-chain.md', 'specs/phase0/fork-choice.md']],
  ['bitcoin/bitcoin', ['src/validation.cpp', 'src/script/interpreter.cpp']],
];
const RFC_NOTE = 'RFC text; an RFC is immutable once published under its number';
const AGENCY_NOTE = 'agency PDF; can be revised in place at the same URL, so the SHA-512 here pins the copy read on the retrieval date';
export const URLS = [
  ['ietf/rfc8032', 'https://www.rfc-editor.org/rfc/rfc8032.txt', 'rfc8032.txt', RFC_NOTE],
  ['ietf/rfc6979', 'https://www.rfc-editor.org/rfc/rfc6979.txt', 'rfc6979.txt', RFC_NOTE],
  ['nist/ir8547', 'https://nvlpubs.nist.gov/nistpubs/ir/2026/NIST.IR.8547.pdf', 'NIST.IR.8547.pdf', AGENCY_NOTE],
];
// WalletWall's public research, fetched from GitHub at a pinned commit like the others, under its established id.
// No private repository is read by this tool.
export const LOCAL_GIT = [];
export const WALLETWALL = [['walletwall-quantum-lab', 'Wallet-Wall/walletwall-quantum-lab', '765677ce65c6630adcfefecce19e1711f6766f6c', ['research/SECURITY-MARGINS-01.md']]];
// Recorded by identity only: media.defense.gov answered HTTP 403 to this automated client on 2026-12-14
// (bot protection). Not retried by other means. Not pinned; nothing in the exhibit may rest on its text.
export const UNPINNED = [
  { id: 'nsa/cnsa2', title: 'NSA Cybersecurity Advisory: Announcing the Commercial National Security Algorithm Suite 2.0',
    url: 'https://media.defense.gov/2025/May/30/2003728741/-1/-1/0/CSA_CNSA_2.0_ALGORITHMS.PDF',
    status: 'not retrieved (HTTP 403 to an automated client, 2026-12-14)' },
];

const sha = (alg, buf) => createHash(alg).update(buf).digest('hex');
/** A BIP's own "License:" header decides; files in a BIP's folder take that BIP's licence. */
function licenseOf(key, path) {
  if (key !== 'bitcoin/bips') return LICENSES[key] ?? 'unknown';
  const bip = `${path.split('/')[0].replace(/\.mediawiki$/, '')}.mediawiki`;
  const file = join(OUT, 'bitcoin__bips', bip);
  const m = existsSync(file) ? readFileSync(file, 'utf8').match(/^\s*License:\s*(\S+)/m) : null;
  return m ? m[1] : 'none stated (reference only)';
}
const gitBlobId = (buf) => sha('sha1', Buffer.concat([Buffer.from(`blob ${buf.length}\0`), buf]));
const local = (repo, path) => join(OUT, repo.replace('/', '__'), path);

function treeIndex(repo, commit) {
  const out = execFileSync('gh', ['api', `repos/${repo}/git/trees/${commit}?recursive=1`], { maxBuffer: 1 << 28 });
  const json = JSON.parse(out.toString('utf8'));
  if (json.truncated) throw new Error(`tree truncated for ${repo}`);
  return new Map(json.tree.filter((e) => e.type === 'blob').map((e) => [e.path, e.sha]));
}

function verifyOnly() {
  const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  let bad = 0;
  for (const e of manifest.sources) {
    const buf = readFileSync(join(OUT, e.local));
    const ok = sha('sha512', buf) === e.sha512 && buf.length === e.bytes;
    if (!ok) { bad++; console.log(`MISMATCH ${e.local}`); }
  }
  console.log(`${manifest.sources.length - bad}/${manifest.sources.length} sources match MANIFEST.json`);
  process.exit(bad ? 1 : 0);
}

async function main() {
  if (process.argv.includes('--verify')) return verifyOnly();
  const sources = [];
  for (const [repo, paths] of FILES) {
    const commit = PINS[repo];
    const tree = treeIndex(repo, commit);
    for (const path of paths) {
      const expect = tree.get(path);
      if (!expect) throw new Error(`${repo}@${commit}: ${path} not in tree`);
      const file = local(repo, path);
      let buf = existsSync(file) ? readFileSync(file) : null;
      if (!buf || gitBlobId(buf) !== expect) {
        buf = execFileSync('gh', ['api', '-H', 'Accept: application/vnd.github.raw',
          `repos/${repo}/contents/${path}?ref=${commit}`], { maxBuffer: 1 << 28 });
        if (gitBlobId(buf) !== expect) throw new Error(`blob id mismatch for ${repo}/${path}`);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, buf);
      }
      sources.push({ id: `${repo}:${path}`, repo, commit, path, git_blob: expect, bytes: buf.length,
        sha512: sha('sha512', buf), local: `${repo.replace('/', '__')}/${path}`,
        url: `https://github.com/${repo}/blob/${commit}/${path}`, license: licenseOf(repo, path) });
    }
  }
  const previous = existsSync(MANIFEST)
    ? new Map(JSON.parse(readFileSync(MANIFEST, 'utf8')).sources.map((e) => [e.id, e])) : new Map();
  for (const [id, url, name, note] of URLS) {
    const file = join(OUT, id.replace('/', '__'), name);
    let buf = existsSync(file) ? readFileSync(file) : null;
    // Retrieval time in UTC: from the earlier manifest, else from the file's modification time.
    let retrieved = previous.get(id)?.retrieved ?? (buf ? statSync(file).mtime.toISOString() : null);
    if (!buf) {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      buf = Buffer.from(await res.arrayBuffer());
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, buf);
      retrieved = new Date().toISOString();
    }
    sources.push({ id, repo: null, commit: null, path: name, git_blob: null, bytes: buf.length,
      sha512: sha('sha512', buf), local: `${id.replace('/', '__')}/${name}`, url, retrieved, note, license: licenseOf(id) });
  }
  for (const [name, repo, commit, paths] of WALLETWALL) {
    const tree = treeIndex(repo, commit);
    for (const path of paths) {
      const expect = tree.get(path);
      const file = join(OUT, name, path);
      let buf = existsSync(file) ? readFileSync(file) : null;
      if (!buf || gitBlobId(buf) !== expect) {
        buf = execFileSync('gh', ['api', '-H', 'Accept: application/vnd.github.raw', `repos/${repo}/contents/${path}?ref=${commit}`], { maxBuffer: 1 << 28 });
        if (gitBlobId(buf) !== expect) throw new Error(`blob id mismatch for ${repo}/${path}`);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, buf);
      }
      sources.push({ id: `${name}:${path}`, repo, commit, path, git_blob: expect, bytes: buf.length, sha512: sha('sha512', buf),
        local: `${name}/${path}`, url: `https://github.com/${repo}/blob/${commit}/${path}`, visibility: 'public', license: licenseOf(name) });
    }
  }
  const manifest = { lane: 'LIVING-EXPOSURE-01', pins: PINS, count: sources.length, sources, unpinned: UNPINNED };
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`fetched and verified ${sources.length} sources`);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
