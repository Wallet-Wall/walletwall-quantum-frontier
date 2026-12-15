/**
 * Minimal keccak-256, RLP and secp256k1 public-key recovery, for public data.
 *
 * Provenance and attribution: written for the WalletWall website's Living Record homepage (WalletWall, private
 * repository, blob 3d611ac6) and published here with the owner's approval (LIVING-EXPOSURE-01, ruling D-7). Every
 * line below this comment is byte-identical to that blob; only this header was rewritten, to remove references to
 * private files. Licensed with this repository.
 *
 * Scope and limits (read before reusing):
 *  - PUBLIC DATA ONLY. Nothing here handles private keys, signs, or makes an authorization decision.
 *  - Not constant-time; never use it for secrets.
 *  - Recovery names the key that signed a given hash. It does NOT verify authorization (nonce, balance,
 *    protocol rules), which is the network's separate check when a block includes a transaction.
 *  - In this exhibit, test/crypto.test.mjs checks it against OpenSSL and published vectors.
 */

const HEX_RE = /^(0x)?([0-9a-fA-F]{2})*$/;

/** Hex string (with or without 0x, even length) to bytes. Throws on anything else. */
export function hexToBytes(hex) {
  if (typeof hex !== 'string' || !HEX_RE.test(hex)) throw new TypeError('hexToBytes: expected an even-length hex string');
  const h = hex.startsWith('0x') ? hex.slice(2) : hex;
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = Number.parseInt(h.slice(2 * i, 2 * i + 2), 16);
  return out;
}

/** Bytes to lower-case hex without a 0x prefix. */
export function bytesToHex(bytes) {
  return Array.from(bytes, (x) => x.toString(16).padStart(2, '0')).join('');
}

function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

// ---- keccak-256: the original Keccak padding (0x01), which Ethereum uses; not SHA3-256 (0x06) ----
const MASK = (1n << 64n) - 1n;
const RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
const ROT = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14];
const rotl = (v, n) => (n === 0 ? v : ((v << BigInt(n)) | (v >> BigInt(64 - n))) & MASK);

// The steps of one round, in place on the 25-lane state A (C and B are scratch arrays reused across rounds).
// theta: xor into every lane the parities of two neighbouring columns.
function theta(A, C) {
  for (let x = 0; x < 5; x += 1) C[x] = A[x] ^ A[x + 5] ^ A[x + 10] ^ A[x + 15] ^ A[x + 20];
  for (let x = 0; x < 5; x += 1) {
    const D = C[(x + 4) % 5] ^ rotl(C[(x + 1) % 5], 1);
    for (let y = 0; y < 25; y += 5) A[x + y] ^= D;
  }
}
// rho and pi: rotate every lane by its offset and move it to its new position, into B.
function rhoPi(A, B) {
  for (let x = 0; x < 5; x += 1) {
    for (let y = 0; y < 5; y += 1) B[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(A[x + 5 * y], ROT[x + 5 * y]);
  }
}
// chi: combine each lane with the next two lanes of its row, back into A.
function chi(A, B) {
  for (let y = 0; y < 25; y += 5) {
    for (let x = 0; x < 5; x += 1) A[x + y] = B[x + y] ^ ((~B[((x + 1) % 5) + y] & MASK) & B[((x + 2) % 5) + y]);
  }
}

function keccakF(A) {
  const C = new Array(5);
  const B = new Array(25);
  for (let round = 0; round < 24; round += 1) {
    theta(A, C);
    rhoPi(A, B);
    chi(A, B);
    A[0] ^= RC[round];
  }
}

/** keccak-256 of a byte array; returns 32 bytes. */
export function keccak256(bytes) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError('keccak256: expected a Uint8Array');
  const rate = 136;
  const padded = new Uint8Array(Math.ceil((bytes.length + 1) / rate) * rate);
  padded.set(bytes);
  padded[bytes.length] ^= 0x01;
  padded[padded.length - 1] ^= 0x80;
  const A = new Array(25).fill(0n);
  for (let off = 0; off < padded.length; off += rate) {
    for (let i = 0; i < rate / 8; i += 1) {
      let lane = 0n;
      for (let b = 7; b >= 0; b -= 1) lane = (lane << 8n) | BigInt(padded[off + 8 * i + b]);
      A[i] ^= lane;
    }
    keccakF(A);
  }
  const out = new Uint8Array(32);
  for (let i = 0; i < 4; i += 1) {
    let lane = A[i];
    for (let b = 0; b < 8; b += 1) { out[8 * i + b] = Number(lane & 0xffn); lane >>= 8n; }
  }
  return out;
}

// ---- RLP (encode, and the one-level list decode the homepage needs to label fields) ----
function intBytes(n) {
  if (n < 0n) throw new RangeError('rlp: negative integer');
  if (n === 0n) return new Uint8Array(0);
  let h = n.toString(16);
  if (h.length % 2) h = `0${h}`;
  return hexToBytes(h);
}
function lenPrefix(len, short, long) {
  if (len <= 55) return Uint8Array.of(short + len);
  const lb = intBytes(BigInt(len));
  return concat(Uint8Array.of(long + lb.length), lb);
}
/** RLP-encode a bigint, a byte array, or a (nested) array of them. */
export function rlpEncode(item) {
  if (Array.isArray(item)) {
    const payload = concat(...item.map(rlpEncode));
    return concat(lenPrefix(payload.length, 0xc0, 0xf7), payload);
  }
  const b = typeof item === 'bigint' ? intBytes(item) : item;
  if (!(b instanceof Uint8Array)) throw new TypeError('rlpEncode: expected bigint, Uint8Array or array');
  if (b.length === 1 && b[0] < 0x80) return b;
  return concat(lenPrefix(b.length, 0x80, 0xb7), b);
}

/**
 * Decode one top-level RLP list of byte strings into item spans. For each item: ps (prefix start), pl (prefix
 * length), ds (data start), dl (data length), all byte offsets into `bytes`. Throws if the list is malformed.
 */
export function rlpListSpans(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length === 0 || bytes[0] < 0xc0) throw new TypeError('rlpListSpans: not an RLP list');
  let hdr;
  let len;
  if (bytes[0] >= 0xf8) {
    const ll = bytes[0] - 0xf7;
    len = Number.parseInt(bytesToHex(bytes.slice(1, 1 + ll)), 16);
    hdr = 1 + ll;
  } else {
    len = bytes[0] - 0xc0;
    hdr = 1;
  }
  if (hdr + len !== bytes.length) throw new RangeError('rlpListSpans: length mismatch');
  const items = [];
  let i = hdr;
  while (i < hdr + len) {
    const p = bytes[i];
    let it;
    if (p < 0x80) it = { ps: i, pl: 0, ds: i, dl: 1 };
    else if (p <= 0xb7) it = { ps: i, pl: 1, ds: i + 1, dl: p - 0x80 };
    else if (p < 0xc0) {
      const ll = p - 0xb7;
      it = { ps: i, pl: 1 + ll, ds: i + 1 + ll, dl: Number.parseInt(bytesToHex(bytes.slice(i + 1, i + 1 + ll)), 16) };
    } else throw new TypeError('rlpListSpans: nested lists are not supported');
    items.push(it);
    i = it.ds + it.dl;
  }
  if (i !== bytes.length) throw new RangeError('rlpListSpans: trailing bytes');
  return { headerLength: hdr, items };
}

// ---- secp256k1 ----
export const SECP256K1_P = 0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2fn;
export const SECP256K1_N = 0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141n;
const GX = 0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n;
const GY = 0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n;
const P = SECP256K1_P;
const N = SECP256K1_N;
const mod = (a, m) => { const r = a % m; return r >= 0n ? r : r + m; };
function inv(a, m) {
  let [r0, r1] = [mod(a, m), m];
  let [s0, s1] = [1n, 0n];
  while (r1 !== 0n) {
    const q = r0 / r1;
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - q * s1];
  }
  if (r0 !== 1n) throw new RangeError('secp256k1: value is not invertible');
  return mod(s0, m);
}
function powmod(b, e, m) {
  let r = 1n;
  let base = mod(b, m);
  let k = e;
  while (k > 0n) {
    if (k & 1n) r = (r * base) % m;
    base = (base * base) % m;
    k >>= 1n;
  }
  return r;
}
function add(p1, p2) {
  if (p1 === null) return p2;
  if (p2 === null) return p1;
  const [x1, y1] = p1;
  const [x2, y2] = p2;
  if (x1 === x2 && mod(y1 + y2, P) === 0n) return null;
  const l = x1 === x2 && y1 === y2
    ? mod(3n * x1 * x1 * inv(2n * y1, P), P)
    : mod((y2 - y1) * inv(x2 - x1, P), P);
  const x3 = mod(l * l - x1 - x2, P);
  return [x3, mod(l * (x1 - x3) - y1, P)];
}
function mul(k, pt) {
  let acc = null;
  let addend = pt;
  let n = k;
  while (n > 0n) {
    if (n & 1n) acc = add(acc, addend);
    addend = add(addend, addend);
    n >>= 1n;
  }
  return acc;
}
/** True when [x, y] satisfies y^2 = x^3 + 7 over the secp256k1 field. */
export const onCurve = ([x, y]) => mod(y * y - x * x * x - 7n, P) === 0n;

/**
 * Recover the public key that produced signature (r, s) with recovery id 0 or 1 over a 32-byte hash.
 * Returns { R, Q }: R is the one-time point the signature committed to, Q the signer's public key.
 */
export function recoverPublicKey(hashBytes, r, s, recId) {
  if (!(hashBytes instanceof Uint8Array) || hashBytes.length !== 32) throw new TypeError('recoverPublicKey: hash must be 32 bytes');
  if (typeof r !== 'bigint' || typeof s !== 'bigint' || r <= 0n || r >= N || s <= 0n || s >= N) throw new RangeError('recoverPublicKey: r or s out of range');
  if (recId !== 0 && recId !== 1) throw new RangeError('recoverPublicKey: recovery id must be 0 or 1');
  const alpha = mod(r * r * r + 7n, P);
  let y = powmod(alpha, (P + 1n) / 4n, P);
  if (mod(y * y, P) !== alpha) throw new RangeError('recoverPublicKey: r is not the x-coordinate of a curve point');
  if (Number(y & 1n) !== recId) y = P - y;
  const R = [r, y];
  const z = BigInt(`0x${bytesToHex(hashBytes)}`) % N;
  const rInv = inv(r, N);
  const Q = add(mul(mod(s * rInv, N), R), mul(mod(-z * rInv, N), [GX, GY]));
  if (Q === null || !onCurve(Q)) throw new RangeError('recoverPublicKey: recovered point is invalid');
  return { R, Q };
}

/** 64 hex digits for a 256-bit coordinate. */
export const pad32 = (n) => n.toString(16).padStart(64, '0');

/** Ethereum address (lower-case, 0x-prefixed) of an uncompressed public key [x, y]. */
export function addressOf([qx, qy]) {
  return `0x${bytesToHex(keccak256(hexToBytes(pad32(qx) + pad32(qy)))).slice(24)}`;
}
