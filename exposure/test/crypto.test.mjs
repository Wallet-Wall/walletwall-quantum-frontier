// Every primitive the page uses, checked against official vectors read from the pinned sources (never typed from
// memory where a source holds them) and against Node's OpenSSL where Node has the primitive.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes, generateKeyPairSync, createPrivateKey, createPublicKey, sign as osslSign, verify as osslVerify } from 'node:crypto';
import { hexToBytes, bytesToHex, recoverPublicKey, addressOf, keccak256 } from '../src/record-crypto.js';
import {
  sha256, ripemd160, hash160, pointMul, G, compress, liftX, taprootOutput, tapLeafHash, tapBranchHash,
  segwitAddress, base58, base58Decode, base58check, ed25519IsOnCurve, createProgramAddress, findProgramAddress, utf8,
} from '../src/exposure-crypto.js';

// Source text comes ONLY from research/excerpts.json (licensed excerpts; brief 2 item 3), never from full copies.
import * as ex from '../tools/excerpts.mjs';
const ID = (p) => (p.startsWith('ietf__') ? 'ietf/rfc8032' : p.replace(/^([^_]+)__([^/]+)\//, '$1/$2:'));
const line = (p, n) => ex.line(ID(p), n);
const node = (alg, b) => new Uint8Array(createHash(alg).update(b).digest());

test('SHA-256 equals OpenSSL on 300 lengths', () => {
  for (let n = 0; n < 300; n += 1) {
    const b = new Uint8Array(randomBytes(n));
    assert.equal(bytesToHex(sha256(b)), bytesToHex(node('sha256', b)), `length ${n}`);
  }
});

test('RIPEMD-160 equals OpenSSL on 300 lengths', () => {
  for (let n = 0; n < 300; n += 1) {
    const b = new Uint8Array(randomBytes(n));
    assert.equal(bytesToHex(ripemd160(b)), bytesToHex(node('ripemd160', b)), `length ${n}`);
  }
});

test('bech32 and bech32m reproduce the BIP-173 and BIP-350 vectors', () => {
  const v0 = line('bitcoin__bips/bip-0173.mediawiki', 306); // BC1QW508... : 0014751e...
  const [addr0, spk0] = [...v0.matchAll(/<tt>([^<]+)<\/tt>/g)].map((m) => m[1]);
  assert.equal(segwitAddress('bc', 0, hexToBytes(spk0.slice(4))), addr0.toLowerCase());
  const v1 = line('bitcoin__bips/bip-0350.mediawiki', 188); // bc1pw508... : 5128...
  const [addr1, spk1] = [...v1.matchAll(/<tt>([^<]+)<\/tt>/g)].map((m) => m[1]);
  assert.equal(segwitAddress('bc', 1, hexToBytes(spk1.slice(4))), addr1);
});

test('HASH160 of the compressed generator is the BIP-173 example program', () => {
  // The BIP-173 example program is widely documented as HASH160 of the generator's compressed key (private key 1).
  const spk = [...line('bitcoin__bips/bip-0173.mediawiki', 306).matchAll(/<tt>([^<]+)<\/tt>/g)][1][1];
  assert.equal(bytesToHex(hash160(compress(pointMul(1n)))), spk.slice(4));
});

test('secp256k1 public keys equal OpenSSL key generation', () => {
  for (let i = 0; i < 12; i += 1) {
    const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'secp256k1' });
    const jwk = privateKey.export({ format: 'jwk' });
    const d = BigInt(`0x${Buffer.from(jwk.d, 'base64url').toString('hex')}`);
    const [x, y] = pointMul(d);
    assert.equal(x.toString(16).padStart(64, '0'), Buffer.from(jwk.x, 'base64url').toString('hex'));
    assert.equal(y.toString(16).padStart(64, '0'), Buffer.from(jwk.y, 'base64url').toString('hex'));
  }
  assert.deepEqual(pointMul(1n), G);
});

test('an OpenSSL signature is recovered to its signer by the reused record-crypto recovery', () => {
  for (let i = 0; i < 6; i += 1) {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'secp256k1' });
    const jwk = publicKey.export({ format: 'jwk' });
    const msg = randomBytes(40);
    // ieee-p1363 gives r || s. The digest is SHA-256 here; recovery only needs the 32 bytes that were signed.
    const sig = osslSign('sha256', msg, { key: privateKey, dsaEncoding: 'ieee-p1363' });
    const r = BigInt(`0x${sig.subarray(0, 32).toString('hex')}`);
    const s = BigInt(`0x${sig.subarray(32).toString('hex')}`);
    const digest = node('sha256', msg);
    const want = `${Buffer.from(jwk.x, 'base64url').toString('hex')}${Buffer.from(jwk.y, 'base64url').toString('hex')}`;
    const found = [0, 1].map((id) => { try { const { Q } = recoverPublicKey(digest, r, s, id); return Q[0].toString(16).padStart(64, '0') + Q[1].toString(16).padStart(64, '0'); } catch { return null; } });
    assert.ok(found.includes(want), 'one of the two recovery ids names the OpenSSL signer');
  }
});

test('keccak-256 empty-input vector, and the address of private key 1', () => {
  assert.equal(bytesToHex(keccak256(new Uint8Array(0))), 'c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  // Widely published: the Ethereum address of private key 1.
  assert.equal(addressOf(pointMul(1n)), '0x7e5f4552091a69125d5dfcb7b8c2659029395bdf');
});

test('Taproot: all seven BIP-341 wallet scriptPubKey vectors', () => {
  const vectors = ex.json('bitcoin/bips:bip-0341/wallet-test-vectors.json', 'scriptPubKey');
  const leaves = [];
  const walk = (t) => {
    if (t === null) return null;
    if (!Array.isArray(t)) { const h = tapLeafHash(hexToBytes(t.script), t.leafVersion); leaves[t.id] = bytesToHex(h); return h; }
    return tapBranchHash(walk(t[0]), walk(t[1]));
  };
  assert.equal(vectors.length, 7);
  for (const v of vectors) {
    leaves.length = 0;
    const root = walk(v.given.scriptTree);
    if (v.intermediary.leafHashes) assert.deepEqual(leaves, v.intermediary.leafHashes);
    assert.equal(root ? bytesToHex(root) : null, v.intermediary.merkleRoot);
    const out = taprootOutput(hexToBytes(v.given.internalPubkey), root);
    assert.equal(bytesToHex(out.tweak), v.intermediary.tweak);
    assert.equal(bytesToHex(out.outputX), v.intermediary.tweakedPubkey);
    assert.equal(`5120${bytesToHex(out.outputX)}`, v.expected.scriptPubKey);
    assert.equal(segwitAddress('bc', 1, out.outputX), v.expected.bip350Address);
    for (const cb of v.expected.scriptPathControlBlocks ?? []) {
      assert.equal(parseInt(cb.slice(0, 2), 16) & 1, out.parity, 'control block parity bit equals y(Q) parity');
      assert.equal(cb.slice(2, 66), v.given.internalPubkey, 'a control block reveals the internal key');
    }
  }
});

test('liftX refuses an x that is not on secp256k1', () => {
  let x = 5n; // find a non-residue quickly
  for (; ; x += 1n) { try { liftX(hexToBytes(x.toString(16).padStart(64, '0'))); } catch { break; } }
  assert.throws(() => liftX(hexToBytes(x.toString(16).padStart(64, '0'))));
});

test('Solana: the four create_program_address vectors in the pinned SDK tests', () => {
  const lib = 'anza-xyz__solana-sdk/address/src/lib.rs';
  const program = base58Decode('BPFLoaderUpgradeab1e11111111111111111111111', 32);
  assert.ok(line(lib, 678).includes('BPFLoaderUpgradeab1e11111111111111111111111'));
  const seedKey = base58Decode('SeedPubey1111111111111111111111111111111111', 32);
  const cases = [
    [[utf8(''), Uint8Array.of(1)], 697],
    [[utf8('☉'), Uint8Array.of(0)], 703],
    [[utf8('Talking'), utf8('Squirrels')], 709],
    [[seedKey, Uint8Array.of(1)], 715],
  ];
  for (const [seeds, ln] of cases) {
    const want = line(lib, ln).match(/"([1-9A-HJ-NP-Za-km-z]{32,44})"/)[1];
    const r = createProgramAddress(seeds, program);
    assert.equal(r.ok, true, 'a valid PDA is off the curve');
    assert.equal(base58(r.address), want, `lib.rs:${ln}`);
  }
});

test('Ed25519: the RFC 8032 test 1 key is on the curve, and OpenSSL reproduces its signature', () => {
  const t = ex.lines('ietf/rfc8032', 1301, 1320);
  const grab = (label) => t.split(label)[1].split(/\n\s*\n/)[0].replace(/\s+/g, '');
  const sk = grab('SECRET KEY:'); const pk = grab('PUBLIC KEY:');
  const sig = t.split('SIGNATURE:')[1].replace(/\s+/g, '').slice(0, 128);
  assert.equal(ed25519IsOnCurve(hexToBytes(pk)), true);
  const key = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(sk, 'hex')]), format: 'der', type: 'pkcs8' });
  assert.equal(Buffer.from(createPublicKey(key).export({ format: 'jwk' }).x, 'base64url').toString('hex'), pk);
  assert.equal(osslSign(null, Buffer.alloc(0), key).toString('hex'), sig);
  for (let i = 0; i < 40; i += 1) {
    const raw = Buffer.from(generateKeyPairSync('ed25519').publicKey.export({ format: 'jwk' }).x, 'base64url');
    assert.equal(ed25519IsOnCurve(new Uint8Array(raw)), true, 'every OpenSSL Ed25519 public key is on the curve');
  }
});

test('findProgramAddress skips on-curve bumps and returns an off-curve address', () => {
  const program = base58Decode('BPFLoaderUpgradeab1e11111111111111111111111', 32);
  for (let i = 0; i < 20; i += 1) {
    const r = findProgramAddress([utf8(`seed ${i}`)], program);
    assert.equal(ed25519IsOnCurve(r.address), false);
    assert.equal(r.tried.at(-1).bump, r.bump);
    assert.ok(r.tried.slice(0, -1).every((x) => x.onCurve));
  }
});

test('base58 round trip and Base58Check of private key 1 (compressed, mainnet P2PKH)', () => {
  for (let i = 0; i < 50; i += 1) {
    const b = new Uint8Array(randomBytes(1 + (i % 40)));
    if (i % 7 === 0) b[0] = 0;
    assert.equal(bytesToHex(base58Decode(base58(b))), bytesToHex(b));
  }
  // Widely published: the compressed P2PKH address of private key 1.
  assert.equal(base58check(0x00, hash160(compress(pointMul(1n)))), '1BgGZ9tcN4rm9KBzDn7KprQz87SZ26SAMH');
});
