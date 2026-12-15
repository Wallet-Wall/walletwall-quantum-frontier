// BUILD-TIME ONLY. Makes the synthetic identities' signatures for the fixtures. Never shipped in the page: the page
// only hashes, recovers and recomputes public values.
//
// Every key here is SYNTHETIC: derived from a public label, so anyone can recompute it. That is the point: the
// fixtures are reproducible demonstration material, and no key here may ever hold anything of value.
import { createHmac, createHash } from 'node:crypto';
import { SECP256K1_N, bytesToHex, hexToBytes } from '../src/record-crypto.js';
import { pointMul, be32 } from '../src/exposure-crypto.js';

export const LABEL_PREFIX = 'WalletWall Living Exposure / synthetic demonstration key / never fund / ';
const N = SECP256K1_N;
const big = (u8) => BigInt(`0x${Buffer.from(u8).toString('hex')}`);

/** A secp256k1 private key from a public label: 1 + (SHA-256(prefix + label) mod (n - 1)). */
export function syntheticScalar(label) {
  const h = createHash('sha256').update(LABEL_PREFIX + label).digest();
  return 1n + (big(h) % (N - 1n));
}
/** A 32-byte Ed25519 seed from a public label. */
export const syntheticSeed = (label) => new Uint8Array(createHash('sha256').update(LABEL_PREFIX + label).digest());

/** RFC 6979 section 3.2 deterministic nonce with HMAC-SHA256, for secp256k1 and a 32-byte digest. */
function rfc6979k(d, digest) {
  const hmac = (k, ...parts) => new Uint8Array(createHmac('sha256', k).update(Buffer.concat(parts.map((p) => Buffer.from(p)))).digest());
  const x = be32(d);
  const h1 = be32(big(digest) % N);
  let V = new Uint8Array(32).fill(1);
  let K = new Uint8Array(32).fill(0);
  K = hmac(K, V, [0], x, h1); V = hmac(K, V);
  K = hmac(K, V, [1], x, h1); V = hmac(K, V);
  for (;;) {
    V = hmac(K, V);
    const k = big(V);
    if (k >= 1n && k < N) return k;
    K = hmac(K, V, [0]); V = hmac(K, V);
  }
}
const mod = (a, m) => { const r = a % m; return r >= 0n ? r : r + m; };
function invN(a) {
  let [r0, r1, s0, s1] = [mod(a, N), N, 1n, 0n];
  while (r1 !== 0n) { const q = r0 / r1; [r0, r1] = [r1, r0 - q * r1]; [s0, s1] = [s1, s0 - q * s1]; }
  return mod(s0, N);
}

/**
 * ECDSA over a 32-byte digest, low-s (EIP-2), with the recovery id (y parity of R, flipped when s is negated).
 * Returns { r, s, recId } as bigints and a number.
 */
export function ecdsaSign(d, digest) {
  const k = rfc6979k(d, digest);
  const R = pointMul(k);
  const r = mod(R[0], N);
  if (r === 0n || R[0] >= N) throw new Error('ecdsaSign: r overflow (not expected for these fixtures)');
  let s = mod(invN(k) * (big(digest) + r * d), N);
  let recId = Number(R[1] & 1n);
  if (s > N / 2n) { s = N - s; recId ^= 1; }
  return { r, s, recId };
}

export const hex = (u8) => bytesToHex(u8);
export { hexToBytes };

// ---- BIP-340 Schnorr signing (D-4), build-time only. Deterministic here: aux_rand is a stated 32-byte value. ----
import { taggedHash, concatBytes } from '../src/exposure-crypto.js';
const xbytes = (pt) => be32(pt[0]);
/** BIP-340 Sign(sk, m, a): returns the 64-byte signature. */
export function schnorrSign(d0, msg, aux = new Uint8Array(32)) {
  if (d0 <= 0n || d0 >= N) throw new Error('schnorrSign: secret out of range');
  const P = pointMul(d0);
  const d = P[1] & 1n ? N - d0 : d0;
  const t = be32(d).map((b, i) => b ^ taggedHash('BIP0340/aux', aux)[i]);
  const k0 = big(taggedHash('BIP0340/nonce', t, xbytes(P), msg)) % N;
  if (k0 === 0n) throw new Error('schnorrSign: zero nonce');
  const R = pointMul(k0);
  const k = R[1] & 1n ? N - k0 : k0;
  const e = big(taggedHash('BIP0340/challenge', xbytes(R), xbytes(P), msg)) % N;
  return concatBytes(xbytes(R), be32(mod(k + e * d, N)));
}
/** The secret key for a Taproot output key: the internal secret with even-y normalisation, plus the tweak (BIP-341). */
export function taprootTweakedSecret(d0, tweakBytes) {
  const P = pointMul(d0);
  const d = P[1] & 1n ? N - d0 : d0;
  return mod(d + big(tweakBytes), N);
}
