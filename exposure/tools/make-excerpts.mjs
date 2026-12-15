// LIVING-EXPOSURE-01, brief 2 item 3: the only text taken from the pinned sources into what may become a public
// repository. Every other source is referenced by commit, git blob id and SHA-512 (research/MANIFEST.json)
// and fetched on demand by fetch-sources.mjs; it is never copied into the repository.
//   node tools/make-excerpts.mjs            extract from the local pinned copies into research/excerpts.json
//   node tools/make-excerpts.mjs --verify   re-extract and fail unless research/excerpts.json is identical
// Each excerpt is the smallest span a test or the build reads, with its source's licence (GPL and CC-BY-SA sources
// are refused here) and the SHA-512 of the full pinned file it came from.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const SOURCES = join(ROOT, 'research', 'sources');
const OUT = join(ROOT, 'research', 'excerpts.json');
const sha512 = (s) => createHash('sha512').update(s).digest('hex');
const REFUSED = /GPL|CC-BY-SA|PRIVATE|reference only|none stated/i;

export const WANTED = [
  { id: 'bitcoin/bips:bip-0173.mediawiki', lines: [306], why: 'BIP-173 example: a version 0 program and its bech32 address' },
  { id: 'bitcoin/bips:bip-0350.mediawiki', lines: [188], why: 'BIP-350 example: a version 1 program and its bech32m address' },
  { id: 'bitcoin/bips:bip-0341.mediawiki', lines: [157], why: 'BIP-341: the x coordinate of the point H used for an unspendable internal key' },
  { id: 'bitcoin/bips:bip-0341/wallet-test-vectors.json', pointer: 'scriptPubKey', why: 'BIP-341 wallet test vectors: the seven output constructions' },
  { id: 'anza-xyz/solana-sdk:address/src/lib.rs', lines: [678, 679, 697, 703, 709, 715], why: 'Solana SDK create_program_address tests: the program id, a seed key and the four expected addresses' },
  { id: 'ietf/rfc8032', lines: Array.from({ length: 20 }, (_, i) => 1301 + i), why: 'RFC 8032 section 7.1, test 1: secret key, public key, empty message, signature' },
  // D-4: vectors for genuine Bitcoin signatures.
  { id: 'bitcoin/bips:bip-0340/test-vectors.csv', lines: Array.from({ length: 20 }, (_, i) => 1 + i), why: 'BIP-340 test vectors: signing and verification' },
  { id: 'bitcoin/bips:bip-0341/wallet-test-vectors.json', pointer: 'keyPathSpending', why: 'BIP-341 wallet test vectors: key-path signature messages, hashes and signatures for every hash type' },
  { id: 'bitcoin/bips:bip-0143.mediawiki', lines: [142, 152, 156, 158, 187, 188, 190], why: 'BIP-143 native P2WPKH example: unsigned and signed transaction, the P2PK and P2WPKH inputs, the signature hash and signature' },
];

export function extract() {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'research', 'MANIFEST.json'), 'utf8'));
  const byId = new Map(manifest.sources.map((s) => [s.id, s]));
  return WANTED.map((w) => {
    const s = byId.get(w.id);
    if (!s) throw new Error(`${w.id} is not pinned`);
    if (REFUSED.test(s.license)) throw new Error(`${w.id}: licence "${s.license}" does not allow an excerpt here`);
    const text = readFileSync(join(SOURCES, s.local), 'utf8');
    if (sha512(text) !== s.sha512) throw new Error(`${w.id}: local copy does not match its pin`);
    const body = w.pointer
      ? { json: JSON.parse(text)[w.pointer] }
      : { lines: Object.fromEntries(w.lines.map((n) => [String(n), text.split('\n')[n - 1].replace(/\r$/, '')])) };
    return { key: w.pointer ? `${w.id}#${w.pointer}` : w.id, id: w.id, repo: s.repo, commit: s.commit, path: s.path, url: s.url, license: s.license, source_sha512: s.sha512, why: w.why, ...body };
  });
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}` || process.argv[1].endsWith('make-excerpts.mjs')) {
  const doc = JSON.stringify({ note: 'Excerpts from pinned sources, under each source\'s own licence. Everything else is referenced, not copied: see MANIFEST.json.', excerpts: extract() }, null, 1) + '\n';
  if (process.argv.includes('--verify')) {
    const same = readFileSync(OUT, 'utf8') === doc;
    console.log(same ? 'EXCERPTS VERIFIED: identical to a fresh extraction from the pinned sources' : 'EXCERPTS DIFFER');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(OUT, doc);
  console.log(`wrote ${WANTED.length} excerpts, ${doc.length} bytes`);
}
