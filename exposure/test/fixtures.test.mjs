// The fixtures: deterministic, recomputed by the page's own checks, and the build-only signer validated by OpenSSL.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPublicKey, verify as osslVerify, createHash, webcrypto } from 'node:crypto';
import { buildFixtures } from '../tools/fixtures.mjs';
import { syntheticScalar, ecdsaSign } from '../tools/sign.mjs';
import { pointMul, be32 } from '../src/exposure-crypto.js';
import { checkEthRecover, checkHash160, checkScriptHash, checkTaproot, checkPda, checkEd25519 } from '../src/checks.js';

test('fixtures are deterministic', () => {
  assert.equal(JSON.stringify(buildFixtures()), JSON.stringify(buildFixtures()));
});

test('the build-only ECDSA signer produces signatures OpenSSL accepts (low-s)', () => {
  for (let i = 0; i < 8; i += 1) {
    const d = syntheticScalar(`test/${i}`);
    const [x, y] = pointMul(d);
    const msg = Buffer.from(`message ${i}`);
    const digest = new Uint8Array(createHash('sha256').update(msg).digest());
    const { r, s } = ecdsaSign(d, digest);
    assert.ok(s <= 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n / 2n);
    const key = createPublicKey({ key: { kty: 'EC', crv: 'secp256k1', x: Buffer.from(be32(x)).toString('base64url'), y: Buffer.from(be32(y)).toString('base64url') }, format: 'jwk' });
    const sig = Buffer.concat([Buffer.from(be32(r)), Buffer.from(be32(s))]);
    assert.equal(osslVerify('sha256', msg, { key, dsaEncoding: 'ieee-p1363' }, sig), true);
  }
});

test('every fixture recomputes with the page\'s checks', async () => {
  const fx = buildFixtures();
  for (const id of ['eth-eoa', 'eth-message', 'eth-4337', 'eth-7702']) assert.equal(checkEthRecover(fx[id]).ok, true, id);
  for (const id of ['btc-p2pkh', 'btc-p2wpkh']) assert.equal(checkHash160(fx[id]).ok, true, id);
  for (const id of ['btc-p2sh', 'btc-p2wsh']) assert.equal(checkScriptHash(fx[id]).ok, true, id);
  for (const id of ['btc-p2tr-key', 'btc-p2tr-script']) assert.equal(checkTaproot(fx[id]).ok, true, id);
  assert.equal(checkPda(fx['sol-pda']).ok, true);
  const ed = await checkEd25519(fx['sol-wallet'], webcrypto.subtle);
  assert.equal(ed.ok, true, 'WebCrypto Ed25519 verifies the Solana signature');
});

test('controls: a check fails when its fixture is altered', async () => {
  const fx = buildFixtures();
  const flip = (h) => (h[0] === '0' ? '1' : '0') + h.slice(1);
  assert.equal(checkEthRecover({ ...fx['eth-eoa'], preimage: flip(fx['eth-eoa'].preimage) }).ok, false, 'a changed body names another key');
  assert.equal(checkHash160({ ...fx['btc-p2pkh'], pk: `03${fx['btc-p2pkh'].pk.slice(2)}` === fx['btc-p2pkh'].pk ? `02${fx['btc-p2pkh'].pk.slice(2)}` : `03${fx['btc-p2pkh'].pk.slice(2)}` }).ok, false);
  assert.equal(checkScriptHash({ ...fx['btc-p2sh'], script: fx['btc-p2sh'].script.replace(/^52/, '51') }).ok, false);
  assert.equal(checkTaproot({ ...fx['btc-p2tr-script'], leaves: [fx['btc-p2tr-script'].leaves[0]] }).ok, false, 'a missing leaf changes the output key');
  assert.equal(checkPda({ ...fx['sol-pda'], seeds: [{ utf8: 'vaulT' }, fx['sol-pda'].seeds[1]] }).ok, false);
  const ed = await checkEd25519({ ...fx['sol-wallet'], message: flip(fx['sol-wallet'].message) }, webcrypto.subtle);
  assert.equal(ed.ok, false);
  assert.equal((await checkEd25519(fx['sol-wallet'], undefined)).ok, null, 'no WebCrypto: nothing claimed');
});

test('fixtures name test networks and carry the synthetic label', () => {
  const fx = buildFixtures();
  assert.match(fx['eth-eoa'].network, /Sepolia/);
  for (const id of ['btc-p2wpkh', 'btc-p2wsh', 'btc-p2tr-key', 'btc-p2tr-script']) assert.match(fx[id].address, /^tb1/);
  assert.match(fx['btc-p2pkh'].address, /^[mn]/);
  assert.match(fx['btc-p2sh'].address, /^2/);
  for (const [k, v] of Object.entries(fx)) if (v && typeof v === 'object') assert.match(v.synthetic ?? '', /never fund/, `${k} labelled synthetic`);
});

// D-4: the page's own Bitcoin check (commitment, signature hash, every signature, txid) for all seven configurations.
import { checkBitcoinConfig } from '../src/checks.js';
test('every Bitcoin configuration passes the page\'s live spend check, and an altered signature fails it', () => {
  const fx = buildFixtures();
  const ids = ['btc-p2pk', 'btc-p2pkh', 'btc-p2wpkh', 'btc-p2sh', 'btc-p2wsh', 'btc-p2tr-key', 'btc-p2tr-script'];
  for (const id of ids) assert.equal(checkBitcoinConfig(id, fx[id]).ok, true, id);
  const bad = JSON.parse(JSON.stringify(fx['btc-p2pkh']));
  bad.signature = bad.signature.replace(/..(..)$/, (m, t) => `${(parseInt(m.slice(0, 2), 16) ^ 1).toString(16).padStart(2, '0')}${t}`);
  assert.equal(checkBitcoinConfig('btc-p2pkh', bad).ok, false, 'control: one flipped byte of r or s fails');
  const t = JSON.parse(JSON.stringify(fx['btc-p2tr-key']));
  t.unsignedTx.outputs[0].value = '98999';
  assert.equal(checkBitcoinConfig('btc-p2tr-key', t).ok, false, 'control: a changed output changes the signature hash');
});
