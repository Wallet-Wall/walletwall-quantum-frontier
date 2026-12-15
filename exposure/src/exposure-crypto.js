/**
 * Public-data cryptography for The Living Exposure, beside the website's record-crypto.js (its code reused unchanged; only its header comment was rewritten).
 *
 * Scope and limits (the same rules as record-crypto.js):
 *  - PUBLIC DATA ONLY in the page. Nothing here signs. The page hashes, recovers and recomputes public values.
 *  - Not constant-time; never use it for secrets.
 *  - test/crypto.test.mjs checks every function against official vectors (BIP-173, BIP-341 wallet vectors, the
 *    Solana SDK's create_program_address tests, RFC 8032) and against Node's OpenSSL where Node has the primitive.
 */
import { hexToBytes, bytesToHex, SECP256K1_P, SECP256K1_N, onCurve } from './record-crypto.js';

export const utf8 = (s) => new TextEncoder().encode(s);
export function concatBytes(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
export const bytesEqual = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const big = (u8) => (u8.length ? BigInt(`0x${bytesToHex(u8)}`) : 0n);
export const be32 = (n) => hexToBytes(n.toString(16).padStart(64, '0'));

// ---- SHA-256 (FIPS 180-4). Constants are the first 32 bits of the fractional parts of the square and cube roots
// of the first primes, computed here rather than typed; the tests compare the result with OpenSSL. ----
const PRIMES = [];
for (let n = 2; PRIMES.length < 64; n += 1) if (PRIMES.every((p) => n % p)) PRIMES.push(n);
const frac32 = (x) => Math.floor((x - Math.floor(x)) * 4294967296) >>> 0;
const K256 = PRIMES.map((p) => frac32(Math.cbrt(p)));
const H256 = PRIMES.slice(0, 8).map((p) => frac32(Math.sqrt(p)));
const rotr = (x, n) => (x >>> n) | (x << (32 - n));

export function sha256(msg) {
  const len = msg.length;
  const padded = new Uint8Array(Math.ceil((len + 9) / 64) * 64);
  padded.set(msg);
  padded[len] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, Math.floor((len * 8) / 4294967296));
  dv.setUint32(padded.length - 4, (len * 8) >>> 0);
  const H = H256.slice();
  const W = new Uint32Array(64);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i += 1) W[i] = dv.getUint32(off + 4 * i);
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
      const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
      W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i += 1) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K256[i] + W[i]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  const out = new Uint8Array(32);
  const ov = new DataView(out.buffer);
  H.forEach((x, i) => ov.setUint32(4 * i, x));
  return out;
}

// ---- RIPEMD-160 (Dobbertin, Bosselaers, Preneel 1996), which Bitcoin's HASH160 applies after SHA-256 ----
const RL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 7, 4, 13, 1, 10, 6, 15, 3, 12, 0, 9, 5, 2, 14, 11, 8,
  3, 10, 14, 4, 9, 15, 8, 1, 2, 7, 0, 6, 13, 11, 5, 12, 1, 9, 11, 10, 0, 8, 12, 4, 13, 3, 7, 15, 14, 5, 6, 2,
  4, 0, 5, 9, 7, 12, 2, 10, 14, 1, 3, 8, 11, 6, 15, 13];
const RR = [5, 14, 7, 0, 9, 2, 11, 4, 13, 6, 15, 8, 1, 10, 3, 12, 6, 11, 3, 7, 0, 13, 5, 10, 14, 15, 8, 12, 4, 9, 1, 2,
  15, 5, 1, 3, 7, 14, 6, 9, 11, 8, 12, 2, 10, 0, 4, 13, 8, 6, 4, 1, 3, 11, 15, 0, 5, 12, 2, 13, 9, 7, 10, 14,
  12, 15, 10, 4, 1, 5, 8, 7, 6, 2, 13, 14, 0, 3, 9, 11];
const SL = [11, 14, 15, 12, 5, 8, 7, 9, 11, 13, 14, 15, 6, 7, 9, 8, 7, 6, 8, 13, 11, 9, 7, 15, 7, 12, 15, 9, 11, 7, 13, 12,
  11, 13, 6, 7, 14, 9, 13, 15, 14, 8, 13, 6, 5, 12, 7, 5, 11, 12, 14, 15, 14, 15, 9, 8, 9, 14, 5, 6, 8, 6, 5, 12,
  9, 15, 5, 11, 6, 8, 13, 12, 5, 12, 13, 14, 11, 8, 5, 6];
const SR = [8, 9, 9, 11, 13, 15, 15, 5, 7, 7, 8, 11, 14, 14, 12, 6, 9, 13, 15, 7, 12, 8, 9, 11, 7, 7, 12, 7, 6, 15, 13, 11,
  9, 7, 15, 11, 8, 6, 6, 14, 12, 13, 5, 14, 13, 13, 7, 5, 15, 5, 8, 11, 14, 14, 6, 14, 6, 9, 12, 9, 12, 5, 15, 8,
  8, 5, 12, 9, 12, 5, 14, 6, 8, 13, 6, 5, 15, 13, 11, 11];
const KL = [0x00000000, 0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xa953fd4e];
const KR = [0x50a28be6, 0x5c4dd124, 0x6d703ef3, 0x7a6d76e9, 0x00000000];
const rotl32 = (x, n) => (x << n) | (x >>> (32 - n));
function f160(j, x, y, z) {
  if (j < 16) return x ^ y ^ z;
  if (j < 32) return (x & y) | (~x & z);
  if (j < 48) return (x | ~y) ^ z;
  if (j < 64) return (x & z) | (y & ~z);
  return x ^ (y | ~z);
}
export function ripemd160(msg) {
  const len = msg.length;
  const padded = new Uint8Array(Math.ceil((len + 9) / 64) * 64);
  padded.set(msg);
  padded[len] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 8, (len * 8) >>> 0, true);
  dv.setUint32(padded.length - 4, Math.floor((len * 8) / 4294967296), true);
  let h = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
  const X = new Array(16);
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i += 1) X[i] = dv.getUint32(off + 4 * i, true);
    let [al, bl, cl, dl, el] = h;
    let [ar, br, cr, dr, er] = h;
    for (let j = 0; j < 80; j += 1) {
      let t = (rotl32((al + f160(j, bl, cl, dl) + X[RL[j]] + KL[j >> 4]) | 0, SL[j]) + el) | 0;
      al = el; el = dl; dl = rotl32(cl, 10); cl = bl; bl = t;
      t = (rotl32((ar + f160(79 - j, br, cr, dr) + X[RR[j]] + KR[j >> 4]) | 0, SR[j]) + er) | 0;
      ar = er; er = dr; dr = rotl32(cr, 10); cr = br; br = t;
    }
    const t = (h[1] + cl + dr) | 0;
    h = [t, (h[2] + dl + er) | 0, (h[3] + el + ar) | 0, (h[4] + al + br) | 0, (h[0] + bl + cr) | 0];
  }
  const out = new Uint8Array(20);
  const ov = new DataView(out.buffer);
  h.forEach((x, i) => ov.setUint32(4 * i, x >>> 0, true));
  return out;
}
/** Bitcoin's HASH160: RIPEMD-160 of SHA-256. */
export const hash160 = (b) => ripemd160(sha256(b));

// ---- secp256k1 points, for public keys and the Taproot tweak (record-crypto.js keeps its point arithmetic private) ----
const P = SECP256K1_P;
const N = SECP256K1_N;
export const G = [0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798n,
  0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8n];
const mod = (a, m) => { const r = a % m; return r >= 0n ? r : r + m; };
function powmod(b, e, m) {
  let r = 1n; let x = mod(b, m); let k = e;
  while (k > 0n) { if (k & 1n) r = (r * x) % m; x = (x * x) % m; k >>= 1n; }
  return r;
}
const invP = (a) => powmod(a, P - 2n, P);
export function pointAdd(p1, p2) {
  if (p1 === null) return p2;
  if (p2 === null) return p1;
  const [x1, y1] = p1; const [x2, y2] = p2;
  if (x1 === x2 && mod(y1 + y2, P) === 0n) return null;
  const l = x1 === x2 && y1 === y2 ? mod(3n * x1 * x1 * invP(2n * y1), P) : mod((y2 - y1) * invP(x2 - x1), P);
  const x3 = mod(l * l - x1 - x2, P);
  return [x3, mod(l * (x1 - x3) - y1, P)];
}
export function pointMul(k, pt = G) {
  if (k <= 0n || k >= N) throw new RangeError('pointMul: scalar out of range');
  let acc = null; let add = pt; let n = k;
  while (n > 0n) { if (n & 1n) acc = pointAdd(acc, add); add = pointAdd(add, add); n >>= 1n; }
  return acc;
}
/** 33-byte compressed encoding (SEC 1): 02 or 03 by the parity of y, then x. */
export const compress = ([x, y]) => concatBytes(Uint8Array.of(y & 1n ? 3 : 2), be32(x));
/** 65-byte uncompressed encoding without the 04 prefix would be 64 bytes; Ethereum hashes x || y. */
export const uncompressed64 = ([x, y]) => concatBytes(be32(x), be32(y));
/** BIP-340 lift_x: the point with this x and an even y, or an error when x is not on the curve. */
export function liftX(xBytes) {
  const x = big(xBytes);
  if (x >= P) throw new RangeError('liftX: x not below p');
  const c = mod(x * x * x + 7n, P);
  const y = powmod(c, (P + 1n) / 4n, P);
  if (mod(y * y, P) !== c) throw new RangeError('liftX: not on the curve');
  const pt = [x, y & 1n ? P - y : y];
  if (!onCurve(pt)) throw new RangeError('liftX: not on the curve');
  return pt;
}

// ---- BIP-340 tagged hashes and the BIP-341 Taproot commitment ----
export const taggedHash = (tag, ...msgs) => { const t = sha256(utf8(tag)); return sha256(concatBytes(t, t, ...msgs)); };
const compactSize = (n) => (n < 0xfd ? Uint8Array.of(n) : Uint8Array.of(0xfd, n & 0xff, n >> 8));
/** BIP-341 leaf hash: tagged "TapLeaf" over the leaf version and the script with its length. */
export const tapLeafHash = (script, version = 0xc0) => taggedHash('TapLeaf', Uint8Array.of(version), compactSize(script.length), script);
/** BIP-341 branch hash: tagged "TapBranch" over the two children in lexicographic order. */
export function tapBranchHash(a, b) {
  const aFirst = bytesToHex(a) < bytesToHex(b);
  return taggedHash('TapBranch', aFirst ? a : b, aFirst ? b : a);
}
/**
 * BIP-341 output key: Q = lift_x(P) + int(hash_TapTweak(P || root)) G. Returns the tweak, Q, its x-only bytes and the
 * parity bit that a script-path control block carries.
 */
export function taprootOutput(internalX, merkleRoot = null) {
  const Pt = liftX(internalX);
  const tweak = taggedHash('TapTweak', internalX, ...(merkleRoot ? [merkleRoot] : []));
  const t = big(tweak);
  if (t >= N) throw new RangeError('taprootOutput: tweak out of range');
  const Q = pointAdd(Pt, pointMul(t));
  if (Q === null) throw new RangeError('taprootOutput: tweak gives the point at infinity');
  return { tweak, Q, outputX: be32(Q[0]), parity: Number(Q[1] & 1n) };
}

// ---- bech32 and bech32m (BIP-173, BIP-350) ----
const B32 = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l';
function polymod(values) {
  const GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let chk = 1;
  for (const v of values) {
    const b = chk >>> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i += 1) if ((b >>> i) & 1) chk ^= GEN[i];
  }
  return chk >>> 0;
}
const hrpExpand = (hrp) => [...hrp].map((c) => c.charCodeAt(0) >> 5).concat([0], [...hrp].map((c) => c.charCodeAt(0) & 31));
function convertBits(data, from, to) {
  let acc = 0; let bits = 0; const out = []; const maxv = (1 << to) - 1;
  for (const v of data) { acc = (acc << from) | v; bits += from; while (bits >= to) { bits -= to; out.push((acc >> bits) & maxv); } }
  if (bits > 0) out.push((acc << (to - bits)) & maxv);
  return out;
}
/** Segregated-witness address: bech32 for version 0 (BIP-173), bech32m for version 1 and above (BIP-350). */
export function segwitAddress(hrp, version, program) {
  const data = [version, ...convertBits(program, 8, 5)];
  const constant = version === 0 ? 1 : 0x2bc830a3;
  const mod32 = polymod([...hrpExpand(hrp), ...data, 0, 0, 0, 0, 0, 0]) ^ constant;
  const checksum = [0, 1, 2, 3, 4, 5].map((i) => (mod32 >>> (5 * (5 - i))) & 31);
  return `${hrp}1${[...data, ...checksum].map((d) => B32[d]).join('')}`;
}

// ---- Base58 (Bitcoin's legacy addresses with a checksum; Solana's addresses without one) ----
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function base58(bytes) {
  let n = big(bytes); let s = '';
  while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; }
  for (const b of bytes) { if (b !== 0) break; s = `1${s}`; }
  return s;
}
export function base58Decode(str, size) {
  let n = 0n;
  for (const c of str) { const i = B58.indexOf(c); if (i < 0) throw new TypeError('base58: bad character'); n = n * 58n + BigInt(i); }
  const lead = str.match(/^1*/)[0].length;
  const body = n === 0n ? new Uint8Array(0) : hexToBytes(n.toString(16).padStart(Math.ceil(n.toString(16).length / 2) * 2, '0'));
  const out = concatBytes(new Uint8Array(lead), body);
  if (size !== undefined && out.length !== size) throw new RangeError(`base58: expected ${size} bytes, got ${out.length}`);
  return out;
}
/** Base58Check: version byte, payload, the first four bytes of double SHA-256. */
export function base58check(version, payload) {
  const body = concatBytes(Uint8Array.of(version), payload);
  return base58(concatBytes(body, sha256(sha256(body)).slice(0, 4)));
}

// ---- Ed25519 points (RFC 8032), for the off-curve test that defines a Solana program-derived address ----
const EP = (1n << 255n) - 19n;
const ED = mod(-121665n * powmod(121666n, EP - 2n, EP), EP);
/**
 * True when 32 bytes decompress to a point of edwards25519, as Solana's Address::is_on_curve decides it:
 * y is the low 255 bits read little-endian; the point exists when (y^2 - 1) / (d y^2 + 1) is a square modulo p.
 */
export function ed25519IsOnCurve(bytes32) {
  if (bytes32.length !== 32) throw new RangeError('ed25519IsOnCurve: expected 32 bytes');
  const le = Uint8Array.from(bytes32).reverse();
  le[0] &= 0x7f;
  const y = mod(big(le), EP);
  const y2 = (y * y) % EP;
  const u = mod(y2 - 1n, EP);
  const v = mod(ED * y2 + 1n, EP);
  if (v === 0n) return false;
  const w = (u * powmod(v, EP - 2n, EP)) % EP;
  return w === 0n || powmod(w, (EP - 1n) / 2n, EP) === 1n;
}

// ---- Solana program-derived addresses ----
export const PDA_MARKER = utf8('ProgramDerivedAddress');
/** SHA-256 of the seeds, the program id and the marker; refused when the result lies on the curve. */
export function createProgramAddress(seeds, programId) {
  if (seeds.length > 16 || seeds.some((s) => s.length > 32)) throw new RangeError('createProgramAddress: seed limits');
  const addr = sha256(concatBytes(...seeds, programId, PDA_MARKER));
  if (ed25519IsOnCurve(addr)) return { ok: false, address: addr };
  return { ok: true, address: addr };
}
/** The first bump from 255 down to 1 whose address falls off the curve, as find_program_address searches (derive.rs 175-179). */
export function findProgramAddress(seeds, programId) {
  const tried = [];
  for (let bump = 255; bump >= 1; bump -= 1) {
    const r = createProgramAddress([...seeds, Uint8Array.of(bump)], programId);
    tried.push({ bump, onCurve: !r.ok });
    if (r.ok) return { address: r.address, bump, tried };
  }
  throw new RangeError('findProgramAddress: no off-curve address');
}

// ---- Bitcoin transactions (D-4): serialization, the three signature-hash algorithms, and verification ----
// A transaction is plain data with decimal strings for numbers and hex for scripts, so it can travel in the bundle:
//   { version, locktime, inputs: [{ txid, vout, sequence, scriptSig, witness: [hex] }], outputs: [{ value, spk }] }
// txid is in display order (as explorers show it); outpoints serialize it reversed.
export const dsha256 = (b) => sha256(sha256(b));
const u32le = (n) => { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, Number(n) >>> 0, true); return b; };
const u64le = (n) => { const b = new Uint8Array(8); new DataView(b.buffer).setBigUint64(0, BigInt(n), true); return b; };
export function varint(n) {
  if (n < 0xfd) return Uint8Array.of(n);
  if (n <= 0xffff) return Uint8Array.of(0xfd, n & 0xff, n >> 8);
  const b = new Uint8Array(5); b[0] = 0xfe; new DataView(b.buffer).setUint32(1, n, true); return b;
}
const withLen = (b) => concatBytes(varint(b.length), b);
const outpoint = (inp) => concatBytes(hexToBytes(inp.txid).reverse(), u32le(inp.vout));
const serOutput = (o) => concatBytes(u64le(o.value), withLen(hexToBytes(o.spk)));
/** Push data onto a script: a length byte up to 75 bytes, OP_PUSHDATA1 up to 255. */
export function push(data) {
  if (data.length === 0) return Uint8Array.of(0);
  if (data.length <= 75) return concatBytes(Uint8Array.of(data.length), data);
  if (data.length <= 255) return concatBytes(Uint8Array.of(0x4c, data.length), data);
  throw new RangeError('push: data over 255 bytes');
}
export function serializeTx(tx, withWitness = true) {
  const segwit = withWitness && tx.inputs.some((i) => i.witness && i.witness.length);
  const parts = [u32le(tx.version)];
  if (segwit) parts.push(Uint8Array.of(0, 1));
  parts.push(varint(tx.inputs.length));
  for (const i of tx.inputs) parts.push(outpoint(i), withLen(hexToBytes(i.scriptSig || '')), u32le(i.sequence));
  parts.push(varint(tx.outputs.length), ...tx.outputs.map(serOutput));
  if (segwit) for (const i of tx.inputs) parts.push(varint((i.witness || []).length), ...(i.witness || []).map((w) => withLen(hexToBytes(w))));
  parts.push(u32le(tx.locktime));
  return concatBytes(...parts);
}
export const txidOf = (tx) => bytesToHex(dsha256(serializeTx(tx, false)).reverse());
export const wtxidOf = (tx) => bytesToHex(dsha256(serializeTx(tx, true)).reverse());

/**
 * Legacy signature hash for SIGHASH_ALL (any type whose low five bits are not NONE or SINGLE, without ANYONECANPAY),
 * for a scriptCode with no OP_CODESEPARATOR: every scriptSig emptied except this input's, which holds the scriptCode;
 * the full 32-bit hash type appended; double SHA-256.
 */
export function sighashLegacy(tx, index, scriptCode, hashType = 1) {
  if ([2, 3].includes(hashType & 0x1f) || hashType & 0x80) throw new RangeError('sighashLegacy: only SIGHASH_ALL is implemented');
  const copy = { ...tx, inputs: tx.inputs.map((inp, j) => ({ ...inp, scriptSig: j === index ? scriptCode : '', witness: [] })) };
  return dsha256(concatBytes(serializeTx(copy, false), u32le(hashType)));
}
/** BIP-143 signature hash (witness version 0), SIGHASH_ALL. scriptCode is the bare script; its length is prefixed here. */
export function sighashV0(tx, index, scriptCode, amount, hashType = 1) {
  if (hashType !== 1) throw new RangeError('sighashV0: only SIGHASH_ALL is implemented');
  const inp = tx.inputs[index];
  return dsha256(concatBytes(
    u32le(tx.version),
    dsha256(concatBytes(...tx.inputs.map(outpoint))),
    dsha256(concatBytes(...tx.inputs.map((i) => u32le(i.sequence)))),
    outpoint(inp), withLen(hexToBytes(scriptCode)), u64le(amount), u32le(inp.sequence),
    dsha256(concatBytes(...tx.outputs.map(serOutput))),
    u32le(tx.locktime), u32le(hashType)));
}
/**
 * BIP-341 signature message and hash, every hash type, no annex. prevouts: [{ amount, spk }] for every input.
 * leafHash (32 bytes) makes it a script-path message (ext_flag 1, key_version 0, no OP_CODESEPARATOR executed).
 * Returns { sigMsg, sigHash }.
 */
export function sighashTaproot(tx, index, prevouts, hashType = 0, leafHash = null) {
  const outType = hashType === 0 ? 1 : hashType & 3;
  const acp = (hashType & 0x80) !== 0;
  const parts = [Uint8Array.of(0, hashType), u32le(tx.version), u32le(tx.locktime)];
  if (!acp) {
    parts.push(sha256(concatBytes(...tx.inputs.map(outpoint))), sha256(concatBytes(...prevouts.map((p) => u64le(p.amount)))),
      sha256(concatBytes(...prevouts.map((p) => withLen(hexToBytes(p.spk))))), sha256(concatBytes(...tx.inputs.map((i) => u32le(i.sequence)))));
  }
  if (outType !== 2 && outType !== 3) parts.push(sha256(concatBytes(...tx.outputs.map(serOutput))));
  parts.push(Uint8Array.of(leafHash ? 2 : 0));
  if (acp) parts.push(outpoint(tx.inputs[index]), u64le(prevouts[index].amount), withLen(hexToBytes(prevouts[index].spk)), u32le(tx.inputs[index].sequence));
  else parts.push(u32le(index));
  if (outType === 3) {
    if (index >= tx.outputs.length) throw new RangeError('sighashTaproot: SIGHASH_SINGLE without a matching output');
    parts.push(sha256(serOutput(tx.outputs[index])));
  }
  if (leafHash) parts.push(leafHash, Uint8Array.of(0), u32le(0xffffffff));
  const sigMsg = concatBytes(...parts);
  return { sigMsg, sigHash: taggedHash('TapSighash', sigMsg) };
}

/** ECDSA verification over a 32-byte digest with a public point. */
export function ecdsaVerify(digest, r, s, Q) {
  if (r <= 0n || r >= N || s <= 0n || s >= N) return false;
  const z = big(digest) % N;
  const w = powmod(s, N - 2n, N);
  const u1 = (z * w) % N; const u2 = (r * w) % N;
  const X = pointAdd(u1 === 0n ? null : pointMul(u1), u2 === 0n ? null : pointMul(u2, Q));
  return X !== null && X[0] % N === r;
}
/** DER (strict, as BIP-66 requires): minimal positive integers r and s. */
export function derEncode(r, s) {
  const int = (n) => { let b = be32(n); while (b.length > 1 && b[0] === 0 && b[1] < 0x80) b = b.slice(1); if (b[0] >= 0x80) b = concatBytes(Uint8Array.of(0), b); return concatBytes(Uint8Array.of(2, b.length), b); };
  const body = concatBytes(int(r), int(s));
  return concatBytes(Uint8Array.of(0x30, body.length), body);
}
export function derDecode(der) {
  if (der[0] !== 0x30 || der[1] !== der.length - 2 || der[2] !== 2) throw new RangeError('derDecode: not a DER signature');
  const rl = der[3]; const r = big(der.slice(4, 4 + rl));
  if (der[4 + rl] !== 2) throw new RangeError('derDecode: no s');
  const sl = der[5 + rl]; const s = big(der.slice(6 + rl, 6 + rl + sl));
  if (6 + rl + sl !== der.length) throw new RangeError('derDecode: trailing bytes');
  return { r, s };
}
/** BIP-340 verification: 32-byte message, 32-byte x-only key, 64-byte signature. */
export function schnorrVerify(msg, pubX, sig) {
  let P;
  try { P = liftX(pubX); } catch { return false; }
  const r = big(sig.slice(0, 32)); const s = big(sig.slice(32, 64));
  if (r >= P_FIELD || s >= N) return false;
  const e = big(taggedHash('BIP0340/challenge', sig.slice(0, 32), pubX, msg)) % N;
  const sG = s === 0n ? null : pointMul(s);
  const eP = e === 0n ? null : pointMul(e, P);
  const R = pointAdd(sG, eP === null ? null : [eP[0], mod(-eP[1], P_FIELD)]);
  return R !== null && (R[1] & 1n) === 0n && R[0] === r;
}
const P_FIELD = SECP256K1_P;
/** Parse a serialized transaction (legacy or segwit) back into the plain-data form above. */
export function parseTx(hex) {
  const b = hexToBytes(hex); let o = 0;
  const take = (n) => { const x = b.slice(o, o + n); o += n; return x; };
  const u32 = () => { const v = new DataView(b.buffer, b.byteOffset + o, 4).getUint32(0, true); o += 4; return v; };
  const vi = () => { const f = b[o++]; if (f < 0xfd) return f; if (f === 0xfd) { const v = b[o] | (b[o + 1] << 8); o += 2; return v; } return u32(); };
  const tx = { version: String(u32()), inputs: [], outputs: [] };
  const segwit = b[o] === 0 && b[o + 1] === 1; if (segwit) o += 2;
  const nIn = vi();
  for (let k = 0; k < nIn; k += 1) tx.inputs.push({ txid: bytesToHex(take(32).reverse()), vout: String(u32()), scriptSig: bytesToHex(take(vi())), sequence: String(u32()), witness: [] });
  const nOut = vi();
  for (let k = 0; k < nOut; k += 1) { const v = new DataView(b.buffer, b.byteOffset + o, 8).getBigUint64(0, true); o += 8; tx.outputs.push({ value: String(v), spk: bytesToHex(take(vi())) }); }
  if (segwit) for (const inp of tx.inputs) { const n = vi(); for (let k = 0; k < n; k += 1) inp.witness.push(bytesToHex(take(vi()))); }
  tx.locktime = String(u32());
  if (o !== b.length) throw new RangeError('parseTx: trailing bytes');
  return tx;
}
/** A SEC 1 public key (33-byte compressed or 65-byte uncompressed) as a point. */
export function decompress(b) {
  if (b.length === 65 && b[0] === 4) return [big(b.slice(1, 33)), big(b.slice(33))];
  if (b.length !== 33 || (b[0] !== 2 && b[0] !== 3)) throw new RangeError('decompress: not a SEC 1 key');
  const pt = liftX(b.slice(1));
  return (b[0] === 3) === Boolean(pt[1] & 1n) ? pt : [pt[0], P - pt[1]];
}
