// The Living Exposure: build the exhibit as one self-contained HTML page.
//   node tools/build.mjs           build dist/
//   node tools/build.mjs --check   rebuild in memory and fail unless dist/ is byte-identical
// Refuses to build when the model breaks a structural rule or a protocol expectation, when a fixture does not
// recompute, when an official vector is not reproduced, or when the output is not printable ASCII. Deterministic:
// no clock, no randomness, no network, and nothing outside exposure/.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { createHash, createPrivateKey, createPublicKey, sign as edSign } from 'node:crypto';
import { join } from 'node:path';
import * as MD from '../src/model-data.js';
import { FIELDS, LIVE } from '../src/fields-data.js';
import { checkModel, checkHorizon } from '../src/model.js';
import { protocolExpectations } from '../test/expectations.mjs';
import { buildFixtures } from './fixtures.mjs';
import { hexToBytes, bytesToHex } from '../src/record-crypto.js';
import { tapLeafHash, tapBranchHash, taprootOutput, segwitAddress, createProgramAddress, base58, base58Decode, utf8, ed25519IsOnCurve, schnorrVerify, sighashTaproot, parseTx } from '../src/exposure-crypto.js';
import { schnorrSign } from './sign.mjs';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const SRC = join(ROOT, 'src');
const DIST = join(ROOT, 'dist');
const FONTS = join(ROOT, 'fonts');   // the Living Exhibit's subsets (walletwall-quantum-lab explore/fonts at 765677ce), SIL OFL 1.1
const sha512 = (s) => createHash('sha512').update(s).digest('hex');
const fail = (msg) => { console.error(`BUILD REFUSED: ${msg}`); process.exit(2); };

// ---------------------------------------------------------------- JCS-WW (RFC 8785, no numbers): the Living Exhibit's
// function, copied verbatim from explore/tools/build.mjs lines 46-53 at lab main 765677ce.
function jcs(v, at = '') {
  if (v === null || typeof v === 'boolean') return JSON.stringify(v);
  if (typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number') throw new Error(`JSON number at ${at || '/'} (the lab's contract refuses numbers)`);
  if (Array.isArray(v)) return '[' + v.map((x, i) => jcs(x, `${at}/${i}`)).join(',') + ']';
  const keys = Object.keys(v).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + jcs(v[k], `${at}/${k}`)).join(',') + '}';
}

// ---------------------------------------------------------------- 1. the model must be admissible
const model = { STRATA: MD.STRATA, FORMS: MD.FORMS, MILESTONES: MD.MILESTONES, CITES: MD.CITES, CONFIGS: MD.CONFIGS, THREATS: MD.THREATS, PQ_PATHS: MD.PQ_PATHS, FINALITY: MD.FINALITY };
const structural = checkModel(model);
if (structural.length) fail(`model breaks structural rules:\n  ${structural.join('\n  ')}`);
const truth = protocolExpectations(model);
if (truth.length) fail(`model contradicts protocol expectations:\n  ${truth.join('\n  ')}`);
const overreach = checkHorizon(model);
if (overreach.length) fail(`Horizon asserts more than its stage establishes:\n  ${overreach.join('\n  ')}`);

// ---------------------------------------------------------------- 2. sources: every citation must name a pinned source
const manifest = JSON.parse(readFileSync(join(ROOT, 'research', 'MANIFEST.json'), 'utf8'));
const pinned = new Map(manifest.sources.map((s) => [s.id, s]));
for (const [k, c] of Object.entries(MD.CITES)) if (!pinned.has(c.id)) fail(`citation ${k} names ${c.id}, which is not pinned`);
const sources = manifest.sources.map((s) => ({ id: s.id, repo: s.repo, commit: s.commit, path: s.path, git_blob: s.git_blob, bytes: String(s.bytes),
  sha512: s.sha512, url: s.url, retrieved: s.retrieved ?? null, visibility: s.visibility ?? (s.repo && s.url ? 'public' : null) }));

// ---------------------------------------------------------------- 3. fixtures (self-checked inside buildFixtures)
const fixtures = buildFixtures();

// ---------------------------------------------------------------- 4. official vectors, reproduced now (measured)
import * as ex from './excerpts.mjs';   // source text: licensed excerpts only (brief 2 item 3)
const vectors = [];
{
  const v = ex.json('bitcoin/bips:bip-0341/wallet-test-vectors.json', 'scriptPubKey');
  const walk = (t) => (t === null ? null : Array.isArray(t) ? tapBranchHash(walk(t[0]), walk(t[1])) : tapLeafHash(hexToBytes(t.script), t.leafVersion));
  const ok = v.filter((x) => { const o = taprootOutput(hexToBytes(x.given.internalPubkey), walk(x.given.scriptTree)); return segwitAddress('bc', 1, o.outputX) === x.expected.bip350Address; }).length;
  if (ok !== v.length) fail('BIP-341 wallet vectors not reproduced');
  vectors.push({ text: `BIP-341 wallet test vectors: ${ok} of ${v.length} output keys and addresses reproduced by this page's Taproot code.` });
}
{
  const lib = { at: (n) => ex.line('anza-xyz/solana-sdk:address/src/lib.rs', n) };
  const program = base58Decode('BPFLoaderUpgradeab1e11111111111111111111111', 32);
  const cases = [[[utf8(''), Uint8Array.of(1)], 697], [[utf8('\u2609'), Uint8Array.of(0)], 703], [[utf8('Talking'), utf8('Squirrels')], 709],
    [[base58Decode('SeedPubey1111111111111111111111111111111111', 32), Uint8Array.of(1)], 715]];
  const ok = cases.filter(([seeds, ln]) => { const r = createProgramAddress(seeds, program); return r.ok && base58(r.address) === lib.at(ln).match(/"([1-9A-HJ-NP-Za-km-z]{32,44})"/)[1]; }).length;
  if (ok !== 4) fail('Solana PDA vectors not reproduced');
  vectors.push({ text: `Solana SDK create_program_address tests (address/src/lib.rs lines 695-718): ${ok} of 4 addresses reproduced, each off the curve.` });
}
{
  const t = ex.lines('ietf/rfc8032', 1301, 1320);
  const grab = (label) => t.split(label)[1].split(/\n\s*\n/)[0].replace(/\s+/g, '');
  const key = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(grab('SECRET KEY:'), 'hex')]), format: 'der', type: 'pkcs8' });
  const pk = Buffer.from(createPublicKey(key).export({ format: 'jwk' }).x, 'base64url').toString('hex');
  const sig = edSign(null, Buffer.alloc(0), key).toString('hex');
  const ok = pk === grab('PUBLIC KEY:') && sig === t.split('SIGNATURE:')[1].replace(/\s+/g, '').slice(0, 128) && ed25519IsOnCurve(hexToBytes(pk));
  if (!ok) fail('RFC 8032 test 1 not reproduced');
  vectors.push({ text: 'RFC 8032 test 1: key and signature reproduced at build, and the key is on the curve by this page\'s test.' });
}
{
  const csv = ex.lines('bitcoin/bips:bip-0340/test-vectors.csv', 1, 20).split('\n').slice(1).filter(Boolean).map((l) => l.split(','));
  const ok = csv.filter(([, sk, pk, aux, msg, sig, res]) => (!sk || bytesToHex(schnorrSign(BigInt(`0x${sk}`), hexToBytes(msg.toLowerCase()), hexToBytes(aux.toLowerCase()))) === sig.toLowerCase())
    && schnorrVerify(hexToBytes(msg.toLowerCase()), hexToBytes(pk.toLowerCase()), hexToBytes(sig.toLowerCase())) === (res === 'TRUE')).length;
  if (ok !== csv.length) fail('BIP-340 vectors not reproduced');
  vectors.push({ text: `BIP-340 test vectors: ${ok} of ${csv.length} signing and verification results reproduced.` });
  const [k] = ex.json('bitcoin/bips:bip-0341/wallet-test-vectors.json', 'keyPathSpending');
  const tx = parseTx(k.given.rawUnsignedTx);
  const prev = k.given.utxosSpent.map((u) => ({ amount: String(u.amountSats), spk: u.scriptPubKey }));
  const n = k.inputSpending.filter((s) => bytesToHex(sighashTaproot(tx, s.given.txinIndex, prev, s.given.hashType).sigHash) === s.intermediary.sigHash).length;
  if (n !== k.inputSpending.length) fail('BIP-341 key-path vectors not reproduced');
  vectors.push({ text: `BIP-341 key-path spending vectors: ${n} of ${k.inputSpending.length} signature hashes reproduced, across every hash type.` });
}
vectors.push({ text: 'Fixtures: every live computation recomputes every synthetic value at build, with the same code this page runs on request, and every Bitcoin signature verifies.' });

// ---------------------------------------------------------------- 5. the bundle
const KINDS = [
  { id: 'measured', meaning: 'Measured by the lab: on a local simulated EVM, on one host, or by running test batteries. It describes that setup, not a deployed system.', here: 'Here: the official test vectors this build reproduced.' },
  { id: 'simulated', meaning: 'A classical computer simulating small quantum circuits: the lab\'s sealed Qiskit Aer runs, or exact arithmetic in your browser. Not quantum hardware.', here: 'Not used on this page: nothing here simulates a quantum computer.' },
  { id: 'published', meaning: 'Taken as published from a standard, a draft standard or a paper: normative tables, published estimates, algorithmic upper bounds.', here: 'Here: protocol rules and standards, each with its pinned source and lines.' },
  { id: 'derived', meaning: 'Arithmetic by the lab on published or measured figures. It is as good as its inputs.', here: 'Here: every synthetic value, computed from a public label by the published algorithms, at build and again in your browser on request.' },
  { id: 'conditional', meaning: 'Holds only under stated assumptions: a resource model\'s output, a depth limit, or a rule change that is proposed or scheduled but not in force.', here: 'Here: what the Horizon says under the hypothetical quantum computer, and what depends on a smart account\'s own code.' },
  { id: 'open', meaning: 'An unresolved research question. No figure is claimed.', here: 'Here: questions the pinned sources do not settle; no answer is claimed.' },
];
const LIVE_TEXT = {
  recover: 'Recompute the signing hash from the signed bytes, recover the public key from r, s and the parity bit, and derive the address. Nothing is fetched: the bytes ship with this page.',
  hash160: 'Hash the public key the spend reveals, and compare it with the hash the output has held since it was created.',
  script: 'Hash the script the spend reveals, compare it with the output\'s hash, and read the three keys out of it.',
  taproot: 'From the internal key and the leaves, recompute the output key the record has held since the output was created.',
  bitcoin: 'Recompute what the output committed to, the signature hash of the spend and its transaction id, then verify every signature with the key the spend reveals. Nothing is fetched: the synthetic transaction ships with this page.',
  pda: 'Derive the address from its seeds and program id, and test whether it lies on the Ed25519 curve.',
  ed25519: 'Verify the transaction\'s Ed25519 signature with the key listed in the message, using this browser\'s own Ed25519 if it offers one.',
};
const LIMITATIONS = [
  'The Bitcoin spends are complete synthetic transactions with genuine signatures, but their funding transactions are not modelled (each spends a synthetic outpoint) and none was broadcast.',
  'The ERC-4337 operation digest is a stand-in, not the hash of a real UserOperation; the owner\'s signature over it is real.',
  'The Solana message follows the documented legacy format; no Solana node or cluster checked it.',
  `${MD.CONFIGS.length === 13 ? 'Thirteen' : MD.CONFIGS.length} configurations are modelled. Keys reused across protocols, extended public keys, payment channels and privacy protocols are not.`,
  'Broadcast means propagation in general. Who sees a transaction before confirmation depends on its route: an Ethereum transaction can go privately to a block builder, and an ERC-4337 operation to one bundler or to a shared pool. Relay policy and waiting time are not modelled.',
  'The same Ethereum key and address are valid on every EVM chain, so a signature on any of them makes the key recoverable. One chain is modelled.',
  'The cryptography here is written for public data and teaching: not constant-time, never for secrets.',
  'Sources are pinned by commit and SHA-512. A source can change after its pin; this page would not know.',
  'NSA\'s CNSA 2.0 advisory refused automated retrieval (HTTP 403) when the sources were pinned, so nothing here rests on its text.',
  'No screen reader, Safari or signed-in artifact runtime has checked this page.',
];
const OPEN = [
  'How often real keys move from committed to recorded, through spends and address reuse, is a measurement this exhibit deliberately does not make: it looks up no wallet.',
  'Whether Bitcoin adopts post-quantum signatures: BIP-360 is a Draft, and it leaves short-exposure protection to later work.',
  'Whether Solana will offer a post-quantum signature path: none appears in the pinned sources.',
  'Whether every path a smart account accepts is post-quantum is a property of its code, to be read account by account.',
  'How this exhibit\'s six kinds map to the website\'s four evidence marks, which include an interpretation mark the exhibit does not have.',
];
const VERDICT = {
  agree: 'The two agree: 64 of 64 bytes. The data this page carries hashes to the digest embedded in this page. Both travel in the same page, so this is agreement with that embedded commitment and nothing more: it does not show who built the page, that nothing was changed after it was built, that this is the latest version, or that the research is correct. For an independent check, compare the digest with exposure-data.json in the lane\'s SHA512SUMS from a copy you trust.',
  differ: 'The two differ: %d of the 64 bytes. The data this page carries does not hash to the digest embedded in this page; do not rely on its figures.',
  unavailable: 'Your browser did not compute the digest here (%s), so nothing was compared. The embedded digest can be checked with sha512sum on exposure-data.json.',
};
const bundle = { format: 'living-exposure-bundle/1', lane: 'LIVING-EXPOSURE-01', model, fields: FIELDS, live: LIVE, liveText: LIVE_TEXT, fixtures,
  kinds: KINDS, vectors, limitations: LIMITATIONS, open: OPEN, verdict: VERDICT, sources, unpinned: manifest.unpinned ?? [] };
const text = jcs(bundle);
if (!/^[\x20-\x7e]*$/.test(text)) fail(`bundle is not printable ASCII at ${text.search(/[^\x20-\x7e]/)}`);
if (text.includes('<')) fail('bundle contains "<", which could close its script element');
const digest = sha512(text);

// ---------------------------------------------------------------- 6. fonts and scripts
const fonts = [['Sora', 'sora-latin-wght', '100 800'], ['Manrope', 'manrope-latin-wght', '200 800'], ['IBM Plex Mono', 'ibm-plex-mono-latin-400', '400'], ['IBM Plex Mono', 'ibm-plex-mono-latin-500', '500']]
  .map(([family, file, weight]) => {
    const b64 = readFileSync(join(FONTS, `${file}.woff2.b64`), 'ascii').replace(/\s+/g, '');
    return `@font-face{font-family:"${family}";src:url(data:font/woff2;base64,${b64}) format("woff2");font-weight:${weight};font-style:normal;font-display:swap}`;
  }).join('\n');
function wrap(name, source) {
  const exported = [];
  let body = source.replace(/^import\s*\{([^}]*)\}\s*from\s*'\.\/([\w-]+)\.js';[ \t]*$/gm, (m, names, mod) => `const {${names}} = NS_${mod.replace(/-/g, '_')};`);
  body = body.replace(/^export\s+(async\s+function|function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm, (m, kw, n) => { exported.push(n); return `${kw} ${n}`; });
  if (/^\s*(import|export)\b/m.test(body)) fail(`${name}: an import or export the build does not handle`);
  return `const NS_${name.replace(/-/g, '_')} = (() => {\n'use strict';\n${body}\nreturn { ${exported.join(', ')} };\n})();\n`;
}
const modules = ['record-crypto', 'exposure-crypto', 'model', 'checks', 'view', 'integrity', 'combo']
  .map((m) => wrap(m, readFileSync(join(SRC, `${m}.js`), 'utf8'))).join('\n');
const script = `${modules}\n${readFileSync(join(SRC, 'app.js'), 'utf8')}`;
if (/<\/script/i.test(script)) fail('a script contains "</script"');

// ---------------------------------------------------------------- 7. the page
const fill = (tpl, map) => tpl.replace(/%%([A-Z]+)%%/g, (m, k) => { if (!(k in map)) fail(`unknown placeholder ${k}`); return map[k]; });
const html = fill(readFileSync(join(SRC, 'page.html'), 'utf8'), { FONTS: fonts, STYLE: readFileSync(join(SRC, 'style.css'), 'utf8'), BUNDLE: text, DIGEST: digest, SCRIPT: script })
  .replace(/\r\n/g, '\n');
const bad = html.search(/[^\x09\x0a\x20-\x7e]/);
if (bad >= 0) fail(`page is not printable ASCII at ${bad}: ${JSON.stringify(html.slice(Math.max(0, bad - 30), bad + 10))}`);
const out = { 'exposure-data.json': text, 'living-exposure.html': html };
const sums = Object.entries(out).map(([f, s]) => `${sha512(s)}  ${f}`).join('\n') + '\n';
out.SHA512SUMS = sums;

if (process.argv.includes('--check')) {
  const diff = Object.keys(out).filter((f) => !existsSync(join(DIST, f)) || readFileSync(join(DIST, f), 'utf8') !== out[f]);
  if (diff.length) fail(`dist differs from a rebuild: ${diff.join(', ')}`);
  console.log(`CHECK PASS: dist equals a rebuild; bundle sha512 ${digest.slice(0, 16)}...`);
} else {
  mkdirSync(DIST, { recursive: true });
  for (const [f, s] of Object.entries(out)) writeFileSync(join(DIST, f), s);
  console.log(`BUILD PASS: ${MD.CONFIGS.length} configurations, ${MD.CONFIGS.reduce((n, c) => n + c.stages.length, 0)} stages, ${Object.keys(MD.CITES).length} citations, ${sources.length} pinned sources, ${vectors.length} vector records`);
  console.log(`bundle ${text.length} bytes, sha512 ${digest.slice(0, 16)}...; page ${html.length} bytes`);
}
