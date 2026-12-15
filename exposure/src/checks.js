/**
 * The page's live computations. Each takes a fixture (public values only), recomputes what the fixture claims, and
 * returns every step with its value, so the page shows a result only after it was actually computed here.
 * Pure and synchronous except checkEd25519, which needs WebCrypto and reports when the browser lacks it.
 */
import { hexToBytes, bytesToHex, keccak256, recoverPublicKey, addressOf, pad32 } from './record-crypto.js';
import { sha256, hash160, tapLeafHash, tapBranchHash, taprootOutput, ed25519IsOnCurve, findProgramAddress, base58, base58Decode, utf8, segwitAddress, base58check } from './exposure-crypto.js';

const H = (u8) => bytesToHex(u8);
const step = (label, value, note = '') => ({ label, value, note });

/** Ethereum: hash what was signed, recover the public key from r, s and the parity bit, derive the address. */
export function checkEthRecover(fx) {
  const digest = fx.digestFrom === 'preimage' ? keccak256(hexToBytes(fx.preimage)) : hexToBytes(fx.digest);
  const { Q } = recoverPublicKey(digest, BigInt(`0x${fx.r}`), BigInt(`0x${fx.s}`), Number(fx.recId));
  const pk = pad32(Q[0]) + pad32(Q[1]);
  const address = addressOf(Q);
  const steps = [
    step('Signing hash', H(digest), fx.digestFrom === 'preimage' ? 'Keccak-256 of the signed bytes.' : 'The signed 32-byte digest, as given.'),
    step('Recovered public key', pk, 'x then y, 64 bytes, recovered on secp256k1 from the hash, r, s and the parity bit.'),
    step('Address', address, 'The last 20 bytes of Keccak-256 of the recovered key.'),
  ];
  return { ok: pk === fx.pk && address === fx.address && (fx.digestFrom !== 'preimage' || H(digest) === fx.digest), steps };
}

/** Bitcoin key hash: HASH160 of the revealed compressed key against the 20-byte program in the output. */
export function checkHash160(fx) {
  const h = H(hash160(hexToBytes(fx.pk)));
  const addr = fx.kind === 'p2wpkh' ? segwitAddress(fx.hrp, 0, hexToBytes(h)) : base58check(Number(`0x${fx.version}`), hexToBytes(h));
  return { ok: h === fx.keyHash && addr === fx.address, steps: [
    step('HASH160 of the revealed key', h, 'RIPEMD-160 of SHA-256.'),
    step('Address it gives', addr, fx.kind === 'p2wpkh' ? 'bech32, witness version 0.' : 'Base58Check with the test-network version byte.'),
    step('Hash in the output', fx.keyHash, h === fx.keyHash ? 'Equal: the revealed key is the key the output committed to.' : 'Not equal.'),
  ] };
}

/** Bitcoin script hash: the revealed script against the output's hash (HASH160 for P2SH, SHA-256 for P2WSH). */
export function checkScriptHash(fx) {
  const script = hexToBytes(fx.script);
  const h = fx.kind === 'p2sh' ? H(hash160(script)) : H(sha256(script));
  const keys = [0, 1, 2].map((i) => fx.script.slice(4 + 68 * i, 4 + 68 * i + 66));
  return { ok: h === fx.scriptHash && keys.every((k, i) => k === fx.pks[i]), steps: [
    step(fx.kind === 'p2sh' ? 'HASH160 of the revealed script' : 'SHA-256 of the revealed script', h, ''),
    step('Hash in the output', fx.scriptHash, h === fx.scriptHash ? 'Equal: the revealed script is the one the output committed to.' : 'Not equal.'),
    step('Keys read from the script', keys.join(' '), 'Three compressed keys, in the script\'s order: all three are now public, whoever signed.'),
  ] };
}

/** Taproot: from the revealed internal key and leaves, recompute the output key the record has held all along. */
export function checkTaproot(fx) {
  const leaves = fx.leaves.map((l) => tapLeafHash(hexToBytes(l)));
  const root = leaves.length === 0 ? null : leaves.length === 1 ? leaves[0] : tapBranchHash(leaves[0], leaves[1]);
  const out = taprootOutput(hexToBytes(fx.internalKey), root);
  const steps = [
    ...leaves.map((h, i) => step(`Leaf ${String.fromCharCode(65 + i)} hash`, H(h), 'Tagged hash "TapLeaf" of version 0xc0 and the script.')),
    ...(root && leaves.length > 1 ? [step('Merkle root', H(root), 'Tagged hash "TapBranch" of the two leaf hashes in byte order.')] : []),
    step('Tweak', H(out.tweak), 'Tagged hash "TapTweak" of the internal key and the root.'),
    step('Output key', H(out.outputX), 'x of the internal key plus tweak times G.'),
    step('Address', segwitAddress(fx.hrp, 1, out.outputX), 'bech32m, witness version 1.'),
  ];
  return { ok: H(out.outputX) === fx.outputKey && out.parity === Number(fx.parity), steps };
}

/** Solana: derive the program-derived address and test the curve, beside a wallet key that is on it. */
export function checkPda(fx) {
  const program = base58Decode(fx.program, 32);
  const seeds = fx.seeds.map((s) => (s.utf8 !== undefined ? utf8(s.utf8) : base58Decode(s.base58, 32)));
  const r = findProgramAddress(seeds, program);
  const wallet = base58Decode(fx.contrast, 32);
  return { ok: base58(r.address) === fx.address && String(r.bump) === fx.bump && ed25519IsOnCurve(wallet), steps: [
    step('Bumps tried', r.tried.map((t) => `${t.bump}${t.onCurve ? ' on curve' : ' off curve'}`).join(', '), 'From 255 downward; an address on the curve is refused.'),
    step('Program-derived address', base58(r.address), `SHA-256 of the seeds, bump ${r.bump}, the program id and "ProgramDerivedAddress".`),
    step('On the Ed25519 curve?', 'no', 'Not a point, so not a public key: no private key can correspond to it.'),
    step('A wallet address, for contrast', ed25519IsOnCurve(wallet) ? 'on the curve' : 'off the curve', 'A keypair\'s address is a curve point, so it can serve as a public key; being on the curve does not show who holds the private key.'),
  ] };
}

/** Solana: verify the transaction's Ed25519 signature with the key listed in it, if this browser offers Ed25519. */
export async function checkEd25519(fx, subtle) {
  if (!subtle) return { ok: null, unavailable: 'no WebCrypto here', steps: [] };
  let key;
  try { key = await subtle.importKey('raw', hexToBytes(fx.pk), { name: 'Ed25519' }, false, ['verify']); } catch (e) { return { ok: null, unavailable: e && e.name ? e.name : 'Ed25519 not offered', steps: [] }; }
  const ok = await subtle.verify({ name: 'Ed25519' }, key, hexToBytes(fx.signature), hexToBytes(fx.message));
  return { ok, steps: [
    step('Public key (first account key)', fx.pk, 'Read from the message itself: Ed25519 verification takes the key as an input.'),
    step('Signature', fx.signature, '64 bytes, R then S.'),
    step('Verified over the message bytes', ok ? 'valid' : 'invalid', 'Ed25519 cannot recover a key from a signature; the key had to be listed.'),
  ] };
}

// ---- D-4: Bitcoin spends. Recompute the signature hash from the transaction and verify every signature with the key
// the spend reveals; then the commitment check above. A signature by a key that did not sign is shown failing. ----
import { sighashLegacy, sighashV0, sighashTaproot, ecdsaVerify, schnorrVerify, derDecode, decompress, parseTx, txidOf } from './exposure-crypto.js';
const ecdsaOk = (digest, sigHex, pkHex) => { const { r, s } = derDecode(hexToBytes(sigHex).slice(0, -1)); return ecdsaVerify(digest, r, s, decompress(hexToBytes(pkHex))); };
const ALG = { legacy: 'Legacy algorithm (SIGHASH_ALL)', bip143: 'BIP-143 algorithm (SIGHASH_ALL)', bip341: 'BIP-341 key path (SIGHASH_DEFAULT)', 'bip341-script': 'BIP-341 script path, leaf A (SIGHASH_DEFAULT)' };
export function checkSpend(fx) {
  const tx = fx.unsignedTx; const amount = fx.prevout.amount; const steps = []; let ok = true;
  let digest;
  if (fx.algorithm === 'legacy') digest = sighashLegacy(tx, 0, fx.script || fx.lock, 1);
  else if (fx.algorithm === 'bip143') digest = sighashV0(tx, 0, fx.script || fx.scriptCode, amount, 1);
  else digest = sighashTaproot(tx, 0, [{ amount, spk: fx.prevout.spk }], 0, fx.algorithm === 'bip341-script' ? tapLeafHash(hexToBytes(fx.leaves[0])) : null).sigHash;
  ok = ok && H(digest) === fx.sighash;
  steps.push(step('Signature hash, recomputed', H(digest), ALG[fx.algorithm]));
  const yes = (v) => (v ? 'verifies' : 'does not verify');
  if (fx.pks) {
    const a = ecdsaOk(digest, fx.signatureA, fx.pks[0]); const b = ecdsaOk(digest, fx.signatureB, fx.pks[1]); const c = ecdsaOk(digest, fx.signatureB, fx.pks[2]);
    ok = ok && a && b && !c;
    steps.push(step('Signature A with key A', yes(a), ''), step('Signature B with key B', yes(b), ''),
      step('Key C, revealed by the spend', c ? 'signed' : 'did not sign', 'The script makes key C public although C signed nothing.'));
  } else if (fx.algorithm === 'bip341') {
    const v = schnorrVerify(digest, hexToBytes(fx.outputKey), hexToBytes(fx.signature)); ok = ok && v;
    steps.push(step('Signature with the output key', yes(v), 'BIP-340 cannot recover a key from a signature; the output key is the input.'));
  } else if (fx.algorithm === 'bip341-script') {
    const v = schnorrVerify(digest, hexToBytes(fx.leaves[0].slice(2, 66)), hexToBytes(fx.signatureA)); ok = ok && v;
    steps.push(step('Signature with key A, read from leaf A', yes(v), ''));
  } else {
    const v = ecdsaOk(digest, fx.signature, fx.pk); ok = ok && v;
    steps.push(step('Signature with the revealed key', yes(v), 'ECDSA; the key is written in the spend.'));
  }
  const id = txidOf(parseTx(fx.signedTx)); ok = ok && id === fx.txid;
  steps.push(step('Transaction id', id, 'Double SHA-256 of the transaction without witness data, shown byte-reversed.'));
  return { ok, steps };
}
/** P2PK has no hash to compare: the key is in the output. Only the spend is checked. */
export const checkP2pk = (fx) => checkSpend(fx);
/** Every Bitcoin configuration: its commitment check (if it has one), then its spend. */
export function checkBitcoin(fx, commitment) {
  const a = commitment ? commitment(fx) : { ok: true, steps: [] };
  const b = checkSpend(fx);
  return { ok: a.ok && b.ok, steps: [...a.steps, ...b.steps] };
}
const COMMIT = { 'btc-p2pkh': checkHash160, 'btc-p2wpkh': checkHash160, 'btc-p2sh': checkScriptHash, 'btc-p2wsh': checkScriptHash, 'btc-p2tr-key': checkTaproot, 'btc-p2tr-script': checkTaproot };
export const checkBitcoinConfig = (id, fx) => checkBitcoin(fx, COMMIT[id] || null);
