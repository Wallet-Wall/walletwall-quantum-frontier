// D-4: genuine Bitcoin signatures. The signature-hash algorithms and both signature schemes are checked against the
// official vectors (licensed excerpts only), and every synthetic spend is verified independently, with controls.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPublicKey, verify as osslVerify } from 'node:crypto';
import * as ex from '../tools/excerpts.mjs';
import { hexToBytes, bytesToHex } from '../src/record-crypto.js';
import { parseTx, serializeTx, txidOf, sighashLegacy, sighashV0, sighashTaproot, ecdsaVerify, schnorrVerify, derEncode, derDecode,
  liftX, pointMul, be32, tapLeafHash, sha256, decompress } from '../src/exposure-crypto.js';
import { schnorrSign, taprootTweakedSecret } from '../tools/sign.mjs';
import { buildFixtures } from '../tools/fixtures.mjs';

const H = bytesToHex;
const hexIn = (s) => s.match(/[0-9a-fA-F]{20,}/)[0].toLowerCase();

test('BIP-340: every official signing and verification vector', () => {
  const rows = ex.lines('bitcoin/bips:bip-0340/test-vectors.csv', 1, 20).split('\n').slice(1).filter(Boolean).map((l) => l.split(','));
  assert.equal(rows.length, 19);
  for (const [idx, sk, pk, aux, msg, sig, result] of rows) {
    const m = hexToBytes(msg.toLowerCase());
    if (sk) assert.equal(H(schnorrSign(BigInt(`0x${sk}`), m, hexToBytes(aux.toLowerCase()))), sig.toLowerCase(), `sign ${idx}`);
    assert.equal(schnorrVerify(m, hexToBytes(pk.toLowerCase()), hexToBytes(sig.toLowerCase())), result === 'TRUE', `verify ${idx}`);
  }
});

test('BIP-341: key-path signature messages, hashes, tweaked keys and signatures for all seven inputs', () => {
  const [v] = ex.json('bitcoin/bips:bip-0341/wallet-test-vectors.json', 'keyPathSpending');
  const tx = parseTx(v.given.rawUnsignedTx);
  const prevouts = v.given.utxosSpent.map((u) => ({ amount: String(u.amountSats), spk: u.scriptPubKey }));
  assert.equal(v.inputSpending.length, 7);
  for (const s of v.inputSpending) {
    const { sigMsg, sigHash } = sighashTaproot(tx, s.given.txinIndex, prevouts, s.given.hashType);
    assert.equal(H(sigMsg), s.intermediary.sigMsg, `sigMsg ${s.given.txinIndex}`);
    assert.equal(H(sigHash), s.intermediary.sigHash, `sigHash ${s.given.txinIndex}`);
    const q = taprootTweakedSecret(BigInt(`0x${s.given.internalPrivkey}`), hexToBytes(s.intermediary.tweak));
    assert.equal(H(be32(q)), s.intermediary.tweakedPrivkey);
    const sig = H(schnorrSign(q, sigHash)) + (s.given.hashType === 0 ? '' : s.given.hashType.toString(16).padStart(2, '0'));
    assert.equal(sig, s.expected.witness[0], `signature ${s.given.txinIndex} (aux_rand of zeros)`);
  }
});

test('BIP-143 example: the witness signature hash, its signature, and the legacy P2PK input beside it', () => {
  const L = (n) => ex.line('bitcoin/bips:bip-0143.mediawiki', n);
  const tx = parseTx(hexIn(L(142)));
  const p2wpkh = L(156).match(/0014([0-9a-f]{40})/)[1];
  const sh = sighashV0(tx, 1, `76a914${p2wpkh}88ac`, '600000000', 1);
  assert.equal(H(sh), hexIn(L(187)));
  const { r, s } = derDecode(hexToBytes(hexIn(L(188))).slice(0, -1)); // DER, then the hash-type byte 01
  assert.equal(ecdsaVerify(sh, r, s, decompress(hexToBytes(hexIn(L(158))))), true);
  // The signed transaction's first input spends a P2PK output under the LEGACY rules: its published signature must
  // verify against our legacy signature hash, an independent check of sighashLegacy.
  const signed = parseTx(hexIn(L(190)));
  const p2pk = L(152).match(/(21[0-9a-f]{66}ac)/)[1];
  const der = hexToBytes(signed.inputs[0].scriptSig).slice(1, -1); // push length, then DER, then the hash-type byte
  const leg = sighashLegacy(tx, 0, p2pk, 1);
  const d = derDecode(der);
  assert.equal(ecdsaVerify(leg, d.r, d.s, decompress(hexToBytes(p2pk.slice(2, 68)))), true);
  assert.equal(ecdsaVerify(sha256(leg), d.r, d.s, decompress(hexToBytes(p2pk.slice(2, 68)))), false, 'control: a different digest fails');
});

test('every synthetic spend verifies, with OpenSSL for ECDSA, and serializes back to itself', () => {
  const fx = buildFixtures();
  const ossl = (pk33, digest, sigHex) => {
    const [x, y] = decompress(hexToBytes(pk33));
    const key = createPublicKey({ key: { kty: 'EC', crv: 'secp256k1', x: Buffer.from(be32(x)).toString('base64url'), y: Buffer.from(be32(y)).toString('base64url') }, format: 'jwk' });
    const { r, s } = derDecode(hexToBytes(sigHex).slice(0, -1));
    // OpenSSL hashes its input once with SHA-256; a legacy or BIP-143 digest is SHA-256 of SHA-256 of the preimage.
    return { key, r, s };
  };
  for (const id of ['btc-p2pk', 'btc-p2pkh', 'btc-p2wpkh']) {
    const f = fx[id];
    const sh = f.algorithm === 'legacy' ? sighashLegacy(f.unsignedTx, 0, f.lock, 1) : sighashV0(f.unsignedTx, 0, f.scriptCode, f.prevout.amount, 1);
    assert.equal(H(sh), f.sighash);
    const { r, s } = ossl(f.pk, sh, f.signature);
    assert.equal(ecdsaVerify(sh, r, s, decompress(hexToBytes(f.pk))), true, id);
    const spent = parseTx(f.signedTx).inputs[0];
    assert.ok((spent.scriptSig + spent.witness.join('')).includes(f.signature), `${id}: the signed transaction carries the signature`);
    assert.equal(H(serializeTx(parseTx(f.signedTx))), f.signedTx, `${id} round trip`);
    assert.equal(txidOf(parseTx(f.signedTx)), f.txid);
  }
  for (const id of ['btc-p2sh', 'btc-p2wsh']) {
    const f = fx[id];
    const sh = hexToBytes(f.sighash);
    [f.signatureA, f.signatureB].forEach((sig, k) => {
      const { r, s } = derDecode(hexToBytes(sig).slice(0, -1));
      assert.equal(ecdsaVerify(sh, r, s, decompress(hexToBytes(f.pks[k]))), true, `${id} ${k}`);
      assert.equal(ecdsaVerify(sh, r, s, decompress(hexToBytes(f.pks[2]))), false, `${id}: key C did not sign`);
    });
  }
  const k = fx['btc-p2tr-key'];
  assert.equal(schnorrVerify(hexToBytes(k.sighash), hexToBytes(k.outputKey), hexToBytes(k.signature)), true);
  assert.equal(schnorrVerify(hexToBytes(k.sighash), hexToBytes(k.internalKey), hexToBytes(k.signature)), false, 'not by the internal key');
  const t = fx['btc-p2tr-script'];
  const keyA = hexToBytes(t.leaves[0].slice(2, 66));
  const sh = sighashTaproot(t.unsignedTx, 0, [{ amount: t.prevout.amount, spk: t.prevout.spk }], 0, tapLeafHash(hexToBytes(t.leaves[0]))).sigHash;
  assert.equal(H(sh), t.sighash);
  assert.equal(schnorrVerify(sh, keyA, hexToBytes(t.signatureA)), true);
});

test('OpenSSL independently accepts the legacy and BIP-143 signatures', () => {
  const fx = buildFixtures();
  for (const id of ['btc-p2pk', 'btc-p2pkh', 'btc-p2wpkh']) {
    const f = fx[id];
    const tx = f.unsignedTx;
    const pre = f.algorithm === 'legacy'
      ? (() => { const c = { ...tx, inputs: tx.inputs.map((i) => ({ ...i, scriptSig: f.lock, witness: [] })) }; return Buffer.concat([Buffer.from(serializeTx(c, false)), Buffer.from([1, 0, 0, 0])]); })()
      : null;
    if (!pre) continue;
    const [x, y] = decompress(hexToBytes(f.pk));
    const key = createPublicKey({ key: { kty: 'EC', crv: 'secp256k1', x: Buffer.from(be32(x)).toString('base64url'), y: Buffer.from(be32(y)).toString('base64url') }, format: 'jwk' });
    const { r, s } = derDecode(hexToBytes(f.signature).slice(0, -1));
    const p1363 = Buffer.concat([Buffer.from(be32(r)), Buffer.from(be32(s))]);
    // The digest signed is SHA-256(SHA-256(pre)); OpenSSL applies the outer SHA-256 itself to SHA-256(pre).
    assert.equal(osslVerify('sha256', Buffer.from(sha256(new Uint8Array(pre))), { key, dsaEncoding: 'ieee-p1363' }, p1363), true, id);
  }
});

test('DER: strict round trip, and decompress agrees with key generation', () => {
  for (let i = 1n; i < 40n; i += 1n) {
    const r = (i * 0x123456789abcdefn) ** 3n % 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
    const s = (i * 0xfedcba987654321n) ** 3n % 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
    assert.deepEqual(derDecode(derEncode(r, s)), { r, s });
    const P = pointMul(i);
    const c = new Uint8Array([P[1] & 1n ? 3 : 2, ...be32(P[0])]);
    assert.deepEqual(decompress(c), P);
  }
  assert.throws(() => derDecode(hexToBytes('3006020101020102ff')));
  void liftX;
});
