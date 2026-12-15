// LIVING-EXPOSURE-01: build the synthetic fixtures. Deterministic: the same sources give the same bytes.
// Synthetic identities only, on test networks (Ethereum Sepolia chain id; Bitcoin "tb" and testnet version bytes;
// Solana values labelled synthetic). Each private key comes from a public label (sign.mjs), so the fixtures are
// demonstration material that anyone can reproduce, and must never hold value.
// Every fixture is checked here by the same functions the page runs (src/checks.js).
import { readFileSync } from 'node:fs';
import { createPrivateKey, createPublicKey, sign as edSign } from 'node:crypto';
import { keccak256, rlpEncode, recoverPublicKey, addressOf, hexToBytes, bytesToHex, pad32 } from '../src/record-crypto.js';
import { pointMul, compress, uncompressed64, hash160, sha256, segwitAddress, base58check, base58, base58Decode,
  tapLeafHash, tapBranchHash, taprootOutput, liftX, pointAdd, be32, utf8, concatBytes, findProgramAddress, ed25519IsOnCurve } from '../src/exposure-crypto.js';
import { syntheticScalar, syntheticSeed, ecdsaSign, schnorrSign, taprootTweakedSecret, LABEL_PREFIX } from './sign.mjs';
import { serializeTx, txidOf, wtxidOf, sighashLegacy, sighashV0, sighashTaproot, derEncode, push } from '../src/exposure-crypto.js';
import * as ex from './excerpts.mjs';
import { checkEthRecover, checkHash160, checkScriptHash, checkTaproot, checkPda } from '../src/checks.js';

const H = (u8) => bytesToHex(u8);
const bi = (n) => BigInt(n);
const SEPOLIA = 11155111n;

function ethKey(label) {
  const d = syntheticScalar(label);
  const Q = pointMul(d);
  return { label: LABEL_PREFIX + label, d, Q, pk: H(uncompressed64(Q)), address: addressOf(Q) };
}
const ethAddress = (label) => ethKey(label).address;
function sigOf(d, digest) { const { r, s, recId } = ecdsaSign(d, digest); return { r: pad32(r), s: pad32(s), recId: String(recId) }; }

function ethereum() {
  // A type 2 (EIP-1559) transfer: 0x02 || rlp([chain_id, nonce, max_priority_fee, max_fee, gas, to, value, data, access_list]).
  const k1 = ethKey('ethereum/eoa');
  const to = ethAddress('ethereum/recipient');
  const fields = [SEPOLIA, 0n, 1000000000n, 30000000000n, 21000n, hexToBytes(to.slice(2)), 10000000000000000n, new Uint8Array(0), []];
  const preimage = new Uint8Array([2, ...rlpEncode(fields)]);
  const digest = keccak256(preimage);
  const s1 = sigOf(k1.d, digest);
  const raw = new Uint8Array([2, ...rlpEncode([...fields, bi(s1.recId), bi(`0x${s1.r}`), bi(`0x${s1.s}`)])]);
  const eoa = { synthetic: k1.label, network: 'Sepolia test network (chain id 11155111)', pk: k1.pk, address: k1.address, privateKey: pad32(k1.d),
    to, valueWei: '10000000000000000', gas: '21000', nonce: '0', preimage: H(preimage), digest: H(digest), digestFrom: 'preimage', ...s1,
    raw: H(raw), txHash: H(keccak256(raw)) };

  // A personal_sign message (ERC-191 version 0x45).
  const k2 = ethKey('ethereum/message');
  const text = 'Sign in to the WalletWall Living Exposure specimen. This is a synthetic message; it requests nothing.';
  const prefixed = concatBytes(utf8(`\x19Ethereum Signed Message:\n${utf8(text).length}`), utf8(text));
  const d2 = keccak256(prefixed);
  const s2 = sigOf(k2.d, d2);
  const message = { synthetic: k2.label, pk: k2.pk, address: k2.address, privateKey: pad32(k2.d), text, preimage: H(prefixed), digest: H(d2), digestFrom: 'preimage', ...s2, v: String(27 + Number(s2.recId)) };

  // ERC-4337 owner and a CREATE2 account address (EIP-1014) over stated synthetic inputs.
  const k3 = ethKey('ethereum/4337-owner');
  const factory = ethAddress('ethereum/4337-factory');
  const salt = keccak256(utf8(`${LABEL_PREFIX}ethereum/4337-salt`));
  // The init code ends with the owner's address, so the account address commits to the owner (design review 1, finding 8).
  const initCode = concatBytes(utf8('synthetic init code: these bytes are a label, not a deployable contract; owner: '), hexToBytes(k3.address.slice(2)));
  const account = `0x${H(keccak256(concatBytes(Uint8Array.of(0xff), hexToBytes(factory.slice(2)), salt, keccak256(initCode)))).slice(24)}`;
  const standIn = keccak256(utf8('stand-in digest for a user operation; not computed from a real UserOperation'));
  const s3 = sigOf(k3.d, standIn);
  const aa = { synthetic: k3.label, owner: { pk: k3.pk, address: k3.address, privateKey: pad32(k3.d) }, pk: k3.pk, address: k3.address,
    factory, salt: H(salt), initCode: H(initCode), account, digest: H(standIn), digestFrom: 'given', standIn: 'yes', ...s3 };

  // EIP-7702 authorization: keccak(0x05 || rlp([chain_id, address, nonce])).
  const k4 = ethKey('ethereum/7702');
  const delegate = ethAddress('ethereum/7702-delegate');
  const authPre = new Uint8Array([5, ...rlpEncode([SEPOLIA, hexToBytes(delegate.slice(2)), 0n])]);
  const d4 = keccak256(authPre);
  const s4 = sigOf(k4.d, d4);
  const d7702 = { synthetic: k4.label, pk: k4.pk, address: k4.address, privateKey: pad32(k4.d), delegate, nonce: '0', preimage: H(authPre), digest: H(d4), digestFrom: 'preimage', ...s4 };
  return { 'eth-eoa': eoa, 'eth-message': message, 'eth-4337': aa, 'eth-7702': d7702 };
}

function bitcoin() {
  const key = (label) => { const d = syntheticScalar(label); const Q = pointMul(d); return { label: LABEL_PREFIX + label, d, Q, pk: H(compress(Q)) }; };
  const out = {};
  const p2pk = key('bitcoin/p2pk');
  out['btc-p2pk'] = { synthetic: p2pk.label, kind: 'p2pk', pk: p2pk.pk, privateKey: pad32(p2pk.d), lock: `21${p2pk.pk}ac` };
  for (const [id, kind] of [['btc-p2pkh', 'p2pkh'], ['btc-p2wpkh', 'p2wpkh']]) {
    const k = key(`bitcoin/${kind}`);
    const h = H(hash160(hexToBytes(k.pk)));
    out[id] = { synthetic: k.label, kind, pk: k.pk, privateKey: pad32(k.d), keyHash: h, hrp: 'tb', version: '6f',
      lock: kind === 'p2pkh' ? `76a914${h}88ac` : `0014${h}`,
      address: kind === 'p2pkh' ? base58check(0x6f, hexToBytes(h)) : segwitAddress('tb', 0, hexToBytes(h)) };
  }
  for (const [id, kind] of [['btc-p2sh', 'p2sh'], ['btc-p2wsh', 'p2wsh']]) {
    const ks = ['A', 'B', 'C'].map((n) => key(`bitcoin/${kind}/${n}`));
    const script = `52${ks.map((k) => `21${k.pk}`).join('')}53ae`;
    const h = kind === 'p2sh' ? H(hash160(hexToBytes(script))) : H(sha256(hexToBytes(script)));
    out[id] = { synthetic: ks.map((k) => k.label).join(' | '), kind, pks: ks.map((k) => k.pk), privateKeys: ks.map((k) => pad32(k.d)), script, scriptHash: h,
      lock: kind === 'p2sh' ? `a914${h}87` : `0020${h}`,
      address: kind === 'p2sh' ? base58check(0xc4, hexToBytes(h)) : segwitAddress('tb', 0, hexToBytes(h)) };
  }
  // Taproot, key path: the internal key commits to one backup leaf.
  const tk = key('bitcoin/p2tr-key');
  const backup = key('bitcoin/p2tr-key/backup');
  const ikX = be32(tk.Q[0]);
  const leaf = `20${H(be32(backup.Q[0]))}ac`;
  const o1 = taprootOutput(ikX, tapLeafHash(hexToBytes(leaf)));
  out['btc-p2tr-key'] = { synthetic: `${tk.label} | ${backup.label}`, internalKey: H(ikX), privateKey: pad32(tk.d), leaves: [leaf], tweak: H(o1.tweak),
    outputKey: H(o1.outputX), parity: String(o1.parity), lock: `5120${H(o1.outputX)}`, hrp: 'tb', address: segwitAddress('tb', 1, o1.outputX) };
  // Taproot, script path, with the BIP-341 unspendable internal key H + rG (H read from the pinned BIP-341, line 157).
  const bip341 = ex.line('bitcoin/bips:bip-0341.mediawiki', 157);
  const hx = bip341.match(/lift_x\(0x([0-9a-f]{64})\)/)[1];
  const r = syntheticScalar('bitcoin/p2tr-script/r');
  const ik = pointAdd(liftX(hexToBytes(hx)), pointMul(r));
  const A = key('bitcoin/p2tr-script/A'); const B = key('bitcoin/p2tr-script/B');
  const leafA = `20${H(be32(A.Q[0]))}ac`; const leafB = `20${H(be32(B.Q[0]))}ac`;
  const hA = tapLeafHash(hexToBytes(leafA)); const hB = tapLeafHash(hexToBytes(leafB));
  const o2 = taprootOutput(be32(ik[0]), tapBranchHash(hA, hB));
  out['btc-p2tr-script'] = { synthetic: `${A.label} | ${B.label} | r: ${LABEL_PREFIX}bitcoin/p2tr-script/r`, nums: hx, r: pad32(r), internalKey: H(be32(ik[0])),
    privateKeyA: pad32(A.d), leaves: [leafA, leafB], leafHashes: [H(hA), H(hB)], outputKey: H(o2.outputX), parity: String(o2.parity),
    controlBlockA: `${(0xc0 | o2.parity).toString(16)}${H(be32(ik[0]))}${H(hB)}`, lock: `5120${H(o2.outputX)}`, hrp: 'tb', address: segwitAddress('tb', 1, o2.outputX) };
  return out;
}

function edKey(label) {
  const seed = syntheticSeed(label);
  const sk = createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(seed)]), format: 'der', type: 'pkcs8' });
  const pk = new Uint8Array(Buffer.from(createPublicKey(sk).export({ format: 'jwk' }).x, 'base64url'));
  return { label: LABEL_PREFIX + label, seed, sk, pk };
}
function solana() {
  const payer = edKey('solana/wallet');
  const to = edKey('solana/recipient');
  const system = new Uint8Array(32);
  const blockhash = sha256(utf8(`${LABEL_PREFIX}solana/recent-blockhash`));
  const lamports = 1000000n;
  const data = new Uint8Array(12);
  new DataView(data.buffer).setUint32(0, 2, true);
  new DataView(data.buffer).setBigUint64(4, lamports, true);
  // Legacy message: header, account keys (signer first), recent blockhash, one System transfer instruction.
  const msg = concatBytes(Uint8Array.of(1, 0, 1), Uint8Array.of(3), payer.pk, to.pk, system, blockhash,
    Uint8Array.of(1), Uint8Array.of(2, 2, 0, 1, data.length), data);
  const signature = new Uint8Array(edSign(null, Buffer.from(msg), payer.sk));
  const wallet = { synthetic: payer.label, network: 'synthetic values; no cluster was contacted', pk: H(payer.pk), address: base58(payer.pk),
    privateSeed: H(payer.seed), recipient: base58(to.pk), lamports: '1000000', blockhash: base58(blockhash), message: H(msg), signature: H(signature),
    transaction: H(concatBytes(Uint8Array.of(1), signature, msg)) };
  const program = edKey('solana/program');
  const seeds = [{ utf8: 'vault' }, { base58: base58(payer.pk) }];
  const r = findProgramAddress([utf8('vault'), payer.pk], program.pk);
  const pda = { synthetic: program.label, program: base58(program.pk), seeds, bump: String(r.bump), address: base58(r.address),
    triedOnCurve: r.tried.filter((t) => t.onCurve).map((t) => String(t.bump)), contrast: base58(payer.pk) };
  return { 'sol-wallet': wallet, 'sol-pda': pda };
}

export function buildFixtures() {
  const fx = { note: 'Publicly known demonstration keys. Every private key below was derived from the public label shown, so anyone can recompute it and this page prints it. These keys and their addresses must never hold funds: anything sent to them could be taken by anyone.',
    labelPrefix: LABEL_PREFIX, ...ethereum(), ...spends(bitcoin()), ...solana() };
  // Self-check with the page's own functions; a fixture that does not recompute is never shipped.
  const results = {
    'eth-eoa': checkEthRecover(fx['eth-eoa']), 'eth-message': checkEthRecover(fx['eth-message']),
    'eth-4337': checkEthRecover(fx['eth-4337']), 'eth-7702': checkEthRecover(fx['eth-7702']),
    'btc-p2pkh': checkHash160(fx['btc-p2pkh']), 'btc-p2wpkh': checkHash160(fx['btc-p2wpkh']),
    'btc-p2sh': checkScriptHash(fx['btc-p2sh']), 'btc-p2wsh': checkScriptHash(fx['btc-p2wsh']),
    'btc-p2tr-key': checkTaproot(fx['btc-p2tr-key']),
    'btc-p2tr-script': checkTaproot({ ...fx['btc-p2tr-script'], leaves: fx['btc-p2tr-script'].leaves }),
    'sol-pda': checkPda(fx['sol-pda']),
  };
  const failed = Object.entries(results).filter(([, r]) => r.ok !== true).map(([k]) => k);
  if (failed.length) throw new Error(`fixtures do not recompute: ${failed.join(', ')}`);
  if (ed25519IsOnCurve(base58Decode(fx['sol-pda'].address, 32))) throw new Error('PDA on curve');
  // Every Ethereum signature also recovers with the reused record-crypto, independently of checks.js.
  for (const id of ['eth-eoa', 'eth-message', 'eth-4337', 'eth-7702']) {
    const f = fx[id];
    const { Q } = recoverPublicKey(hexToBytes(f.digest), BigInt(`0x${f.r}`), BigInt(`0x${f.s}`), Number(f.recId));
    if (addressOf(Q) !== f.address) throw new Error(`${id}: recovery mismatch`);
  }
  return fx;
}

// ---- D-4: every Bitcoin configuration spends its output in a complete synthetic transaction, really signed. ----
// One synthetic funding outpoint per configuration (its txid is a label hash: that funding transaction is not modelled),
// 100,000 sats in, 99,000 sats to a synthetic P2WPKH recipient, version 2, sequence 0xfffffffd, lock time 0.
// Legacy and BIP-143 signatures are ECDSA with an RFC 6979 nonce and low s, DER-encoded with hash type 01 (ALL);
// Taproot signatures are BIP-340 with aux_rand of 32 zero bytes (stated, so reproducible) and hash type 00 (DEFAULT).
function spends(out) {
  const rd = syntheticScalar('bitcoin/recipient');
  const recipient = `0014${H(hash160(compress(pointMul(rd))))}`;
  const prevOf = (label, spk) => ({ txid: H(sha256(utf8(`${LABEL_PREFIX}${label}/funding`))), vout: '0', amount: '100000', spk });
  const unsigned = (prev) => ({ version: '2', locktime: '0', outputs: [{ value: '99000', spk: recipient }],
    inputs: [{ txid: prev.txid, vout: prev.vout, sequence: '4294967293', scriptSig: '', witness: [] }] });
  const scalar = (hex) => BigInt(`0x${hex}`);
  const ecdsa = (dHex, digest) => { const { r, s } = ecdsaSign(scalar(dHex), digest); return H(concatBytes(derEncode(r, s), Uint8Array.of(1))); };
  const finish = (f, prev, tx, signed, extra) => Object.assign(f, { prevout: prev, unsignedTx: tx, signedTx: H(serializeTx(signed)),
    txid: txidOf(signed), wtxid: wtxidOf(signed), recipient, ...extra });
  const clone = (tx) => JSON.parse(JSON.stringify(tx));

  for (const id of ['btc-p2pk', 'btc-p2pkh']) {
    const f = out[id]; const prev = prevOf(id, f.lock); const tx = unsigned(prev);
    const sh = sighashLegacy(tx, 0, f.lock, 1); const sig = ecdsa(f.privateKey, sh);
    const signed = clone(tx);
    signed.inputs[0].scriptSig = H(id === 'btc-p2pk' ? push(hexToBytes(sig)) : concatBytes(push(hexToBytes(sig)), push(hexToBytes(f.pk))));
    finish(f, prev, tx, signed, { sighash: H(sh), signature: sig, algorithm: 'legacy' });
  }
  {
    const f = out['btc-p2wpkh']; const prev = prevOf('btc-p2wpkh', f.lock); const tx = unsigned(prev);
    const code = `76a914${f.keyHash}88ac`; const sh = sighashV0(tx, 0, code, prev.amount, 1); const sig = ecdsa(f.privateKey, sh);
    const signed = clone(tx); signed.inputs[0].witness = [sig, f.pk];
    finish(f, prev, tx, signed, { scriptCode: code, sighash: H(sh), signature: sig, algorithm: 'bip143' });
  }
  for (const id of ['btc-p2sh', 'btc-p2wsh']) {
    const f = out[id]; const prev = prevOf(id, f.lock); const tx = unsigned(prev);
    const sh = id === 'btc-p2sh' ? sighashLegacy(tx, 0, f.script, 1) : sighashV0(tx, 0, f.script, prev.amount, 1);
    const [sigA, sigB] = [0, 1].map((k) => ecdsa(f.privateKeys[k], sh));
    const signed = clone(tx);
    if (id === 'btc-p2sh') signed.inputs[0].scriptSig = H(concatBytes(Uint8Array.of(0), push(hexToBytes(sigA)), push(hexToBytes(sigB)), push(hexToBytes(f.script))));
    else signed.inputs[0].witness = ['', sigA, sigB, f.script];
    finish(f, prev, tx, signed, { sighash: H(sh), signatureA: sigA, signatureB: sigB, algorithm: id === 'btc-p2sh' ? 'legacy' : 'bip143' });
  }
  {
    const f = out['btc-p2tr-key']; const prev = prevOf('btc-p2tr-key', f.lock); const tx = unsigned(prev);
    const { sigHash } = sighashTaproot(tx, 0, [{ amount: prev.amount, spk: prev.spk }], 0);
    const sig = H(schnorrSign(taprootTweakedSecret(scalar(f.privateKey), hexToBytes(f.tweak)), sigHash));
    const signed = clone(tx); signed.inputs[0].witness = [sig];
    finish(f, prev, tx, signed, { sighash: H(sigHash), signature: sig, algorithm: 'bip341' });
  }
  {
    const f = out['btc-p2tr-script']; const prev = prevOf('btc-p2tr-script', f.lock); const tx = unsigned(prev);
    const leaf = tapLeafHash(hexToBytes(f.leaves[0]));
    const { sigHash } = sighashTaproot(tx, 0, [{ amount: prev.amount, spk: prev.spk }], 0, leaf);
    const sig = H(schnorrSign(scalar(f.privateKeyA), sigHash));
    const signed = clone(tx); signed.inputs[0].witness = [sig, f.leaves[0], f.controlBlockA];
    finish(f, prev, tx, signed, { sighash: H(sigHash), signatureA: sig, algorithm: 'bip341-script' });
  }
  return out;
}
