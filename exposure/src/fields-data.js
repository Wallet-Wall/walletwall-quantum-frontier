/**
 * The Anatomy: each configuration's inspectable fields. A field belongs to one model item (its availability at a
 * stage is that item's state), takes its value from the fixtures (dotted path; several joined), and says what it
 * is, how it was produced, and which sources govern it. A null value is shown as not computed, with the reason.
 * Research content: it travels in the integrity-checked bundle with the model.
 */
const SYNTH = 'Made from a public label for this specimen, so anyone can recompute it. A real private key is drawn at random and never leaves its holder.';

const f = (id, item, name, value, what, how, cites = [], extra = {}) => ({ id, item, name, value, what, how, cites, ...extra });
// D-4: the spends are real. Every Bitcoin configuration shows its signature hash and its complete signed transaction.
const ECDSA_HOW = (alg) => `ECDSA with an RFC 6979 nonce and low s, over the ${alg} signature hash of the spending transaction.`;
const SIGHASH_WHAT = { legacy: 'What the signature signs: the spending transaction with this input\'s script replaced by the script being run, the hash type appended, double SHA-256.', bip143: 'What the signature signs (BIP-143): a double SHA-256 that commits to the amount being spent.', bip341: 'What the signature signs (BIP-341): a tagged hash that commits to every input\'s amount and script.', 'bip341-script': 'What the signature signs: the BIP-341 message extended with leaf A\'s hash (BIP-342).' };
const SIGHASH_CITE = { legacy: ['core-sighash'], bip143: ['bip143-sighash', 'core-sighash'], bip341: ['bip341-sighash', 'core-sighash'], 'bip341-script': ['bip342-sighash', 'bip341-sighash'] };
const SPEND = (item, alg) => [
  f('sighash', item, 'Signature hash', 'sighash', SIGHASH_WHAT[alg], 'Computed from the complete synthetic spend below.', SIGHASH_CITE[alg]),
  f('spend', item, 'Spending transaction', 'signedTx', 'The complete signed transaction: 100,000 synthetic sats in, 99,000 to a synthetic recipient. Its id is in the live check.', 'Serialized as Bitcoin Core serializes it; synthetic, never broadcast.', SIGHASH_CITE[alg]),
];
const ethCommon = (pkFrom) => [
  f('sk', 'sk', 'Private key', 'privateKey', 'The secret that signs for the account.', SYNTH),
  f('pk', 'pk', 'Public key', 'pk', 'The secp256k1 point, x then y, that verifies the account\'s signatures.', `The private key times the curve\'s generator. On chain it is ${pkFrom}.`, ['yp-recover']),
  f('addr', 'addr', 'Address', 'address', 'The account\'s identifier.', 'The last 20 bytes of Keccak-256 of the public key: a commitment to the key, not the key.', ['yp-addr']),
];
const sigField = (item, name, cites) => f('sig', item, name, ['recId', 'r', 's'], 'The parity bit, then r and s: enough for anyone to recover the signer\'s public key.', 'ECDSA with a deterministic nonce (RFC 6979) and s in the lower half of the range (EIP-2).', cites);

export const FIELDS = {
  'eth-eoa': [
    ...ethCommon('never written out; it is recovered from a signature'),
    f('payload', 'body', 'Signed payload', 'preimage', '0x02, then the RLP list of chain id, nonce, fees, gas, recipient, value, data and access list.', 'Assembled from the synthetic transfer (0.01 test ether on Sepolia).', ['eip1559']),
    f('digest', 'body', 'Signing hash', 'digest', 'What the signature signs.', 'Keccak-256 of the signed payload.', ['eip1559']),
    sigField('sig', 'Signature', ['eip2', 'yp-recover']),
    f('raw', 'body', 'Raw transaction', 'raw', 'The bytes that are broadcast and recorded. There is no sender field among them.', 'The payload with the parity bit, r and s appended.', ['eip1559', 'yp-sender']),
    f('txhash', 'body', 'Transaction hash', 'txHash', 'The transaction\'s name in the record.', 'Keccak-256 of the raw transaction.', ['es-txhash']),
  ],
  'eth-message': [
    ...ethCommon('recoverable by whoever holds its signed message: the recipient, and whoever it passes the message to'),
    f('text', 'msg', 'Message', 'text', 'A sign-in message for an application.', 'Synthetic text; it asks for nothing.', ['erc191']),
    f('prefixed', 'msg', 'Signed bytes', 'preimage', '0x19, "Ethereum Signed Message:", a newline, the length, then the message.', 'The personal_sign prefix of ERC-191, version 0x45.', ['erc191']),
    f('digest', 'msg', 'Signing hash', 'digest', 'What the signature signs.', 'Keccak-256 of the signed bytes.', ['erc191']),
    sigField('sig', 'Message signature', ['erc191-rec', 'yp-recover']),
  ],
  'eth-4337': [
    f('osk', 'osk', 'Owner\'s private key', 'owner.privateKey', 'The secret that signs the account\'s operations.', SYNTH),
    f('opk', 'opk', 'Owner\'s public key', 'pk', 'The owner key the account\'s code checks.', 'The owner\'s private key times the generator. Recoverable from any operation the owner signs.', ['yp-recover']),
    f('oaddr', 'opk', 'Owner\'s address', 'address', 'In this specimen, what the account stores to recognise its owner.', 'The last 20 bytes of Keccak-256 of the owner\'s key.', ['yp-addr'], { conditional: true }),
    f('acct', 'acct', 'Account address', 'account', 'The account\'s identifier.', 'CREATE2: Keccak-256 of 0xff, the factory, a salt and the hash of the init code, last 20 bytes. The synthetic init code ends with the owner\'s address, so the account address commits to the owner.', ['eip1014']),
    f('ask', 'ask', 'Account\'s private key', null, 'None is known. The address is the last 160 bits of a hash of code and inputs, not derived from a key.', 'Keys whose address would match exist, but finding one means searching for a key whose address matches.', ['eip1014', 'yp-addr'], { none: 'None known.' }),
    f('op', 'op', 'Operation digest (stand-in)', 'digest', 'A 32-byte stand-in for the hash of a user operation.', 'Keccak-256 of a label. It is not computed from a real UserOperation, and is shown only so the signature below is real.', ['erc4337']),
    sigField('osig', 'Owner\'s signature', ['erc4337', 'yp-recover']),
    f('bsig', 'bsig', 'Bundler\'s signature', null, 'The bundler signs its own transaction with its own key.', 'Another party\'s key; not part of this identity.', ['erc4337'], { none: 'Another party\'s; not modelled.' }),
  ],
  'eth-7702': [
    ...ethCommon('recoverable from the authorization it signs'),
    f('auth', 'auth', 'Authorization', ['delegate', 'nonce'], 'The code to run for the account, and the account nonce, on the Sepolia chain id.', 'A synthetic delegate address.', ['eip7702-auth']),
    f('preimage', 'auth', 'Signed bytes', 'preimage', '0x05 followed by the RLP list of chain id, delegate and nonce.', 'As EIP-7702 specifies.', ['eip7702-auth']),
    f('digest', 'auth', 'Signing hash', 'digest', 'What the authorization signature signs.', 'Keccak-256 of the signed bytes.', ['eip7702-auth']),
    sigField('asig', 'Authorization signature', ['eip7702-auth']),
    f('tsig', 'tsig', 'Sponsor\'s signature', null, 'The sponsor signs its own set-code transaction.', 'Another party\'s key; not part of this identity.', ['eip7702-auth'], { none: 'Another party\'s; not modelled.' }),
  ],
  'btc-p2pk': [
    f('sk', 'sk', 'Private key', 'privateKey', 'The secret that signs for the output.', SYNTH),
    f('pk', 'pk', 'Public key (compressed)', 'pk', '02 or 03 for the parity of y, then x: 33 bytes.', 'The private key times the generator.', ['solver-p2pk']),
    f('lock', 'lock', 'Locking script', 'lock', 'Push of the 33-byte key, then OP_CHECKSIG (0xac).', 'Written into the output when it is paid.', ['solver-p2pk']),
    f('sig', 'sig', 'Signature', 'signature', 'The whole unlocking script: a DER-encoded ECDSA signature, then the hash-type byte 01 (SIGHASH_ALL).', ECDSA_HOW('legacy'), ['core-sighash', 'solver-p2pk']),
    ...SPEND('body', 'legacy'),
  ],
  'btc-p2pkh': [
    f('sk', 'sk', 'Private key', 'privateKey', 'The secret that signs for the output.', SYNTH),
    f('pk', 'pk', 'Public key (compressed)', 'pk', '33 bytes; supplied by the spend, beside the signature.', 'The private key times the generator.', ['solver-types']),
    f('hash', 'lock', 'Key hash', 'keyHash', 'HASH160 of the public key: 20 bytes.', 'RIPEMD-160 of SHA-256 of the compressed key.', ['solver-types']),
    f('lock', 'lock', 'Locking script', 'lock', 'OP_DUP OP_HASH160 [key hash] OP_EQUALVERIFY OP_CHECKSIG.', 'Written into the output when it is paid.', ['solver-types']),
    f('address', 'lock', 'Address (test network)', 'address', 'The key hash in Base58Check, version 0x6f.', 'A test-network address: it begins m or n.', ['solver-types']),
    f('sig', 'sig', 'Signature', 'signature', 'The unlocking script is [signature] [public key]: the DER signature with hash type 01, then the 33-byte key.', ECDSA_HOW('legacy'), ['core-sighash', 'solver-types']),
    ...SPEND('body', 'legacy'),
  ],
  'btc-p2wpkh': [
    f('sk', 'sk', 'Private key', 'privateKey', 'The secret that signs for the output.', SYNTH),
    f('pk', 'pk', 'Public key (compressed)', 'pk', '33 bytes; relay policy (not consensus) accepts only compressed keys here.', 'The private key times the generator.', ['bip141-comp']),
    f('hash', 'lock', 'Key hash', 'keyHash', 'HASH160 of the public key: the 20-byte witness program.', 'RIPEMD-160 of SHA-256 of the compressed key.', ['bip141-wpkh']),
    f('lock', 'lock', 'Locking script', 'lock', '0 [20-byte key hash].', 'Witness version 0 with a 20-byte program.', ['bip141-wpkh']),
    f('address', 'lock', 'Address (test network)', 'address', 'bech32 with the test-network prefix tb.', 'BIP-173 encoding of version 0 and the program.', ['bip141-wpkh']),
    f('sig', 'sig', 'Signature', 'signature', 'The witness is [signature] [public key]: the DER signature with hash type 01, then the 33-byte key.', ECDSA_HOW('BIP-143'), ['bip143-sighash', 'bip141-wpkh']),
    ...SPEND('body', 'bip143'),
  ],
  'btc-p2sh': [
    f('sks', 'sks', 'Private keys A, B, C', 'privateKeys', 'Three secrets, one per holder.', SYNTH),
    f('pks', 'pks', 'Public keys A, B, C', 'pks', 'Three compressed keys.', 'Each private key times the generator.', ['bip16']),
    f('script', 'script', 'Redeem script', 'script', 'OP_2, the three keys, OP_3, OP_CHECKMULTISIG: any two of three.', 'Written by the holders; revealed only by a spend.', ['bip16']),
    f('hash', 'lock', 'Script hash', 'scriptHash', 'HASH160 of the redeem script.', 'RIPEMD-160 of SHA-256 of the script.', ['bip16']),
    f('lock', 'lock', 'Locking script', 'lock', 'OP_HASH160 [script hash] OP_EQUAL.', 'Written into the output when it is paid.', ['bip16']),
    f('address', 'lock', 'Address (test network)', 'address', 'The script hash in Base58Check, version 0xc4; it begins 2.', 'A test-network address.', ['bip16']),
    f('sigs', 'sigs', 'Signatures by A and B', null, 'In the unlocking script: an empty item that OP_CHECKMULTISIG consumes, the two signatures, then the script.', ECDSA_HOW('legacy'), ['core-sighash', 'bip16'], { value: ['signatureA', 'signatureB'] }),
    ...SPEND('body', 'legacy'),
  ],
  'btc-p2wsh': [
    f('sks', 'sks', 'Private keys A, B, C', 'privateKeys', 'Three secrets, one per holder.', SYNTH),
    f('pks', 'pks', 'Public keys A, B, C', 'pks', 'Three compressed keys.', 'Each private key times the generator.', ['bip141-comp']),
    f('script', 'script', 'Witness script', 'script', 'OP_2, the three keys, OP_3, OP_CHECKMULTISIG.', 'Revealed only by a spend, as the last witness item.', ['bip141-wsh']),
    f('hash', 'lock', 'Script hash', 'scriptHash', 'SHA-256 of the witness script: the 32-byte program.', 'One SHA-256, not HASH160.', ['bip141-wsh']),
    f('lock', 'lock', 'Locking script', 'lock', '0 [32-byte script hash].', 'Witness version 0 with a 32-byte program.', ['bip141-wsh']),
    f('address', 'lock', 'Address (test network)', 'address', 'bech32 with the test-network prefix tb.', 'BIP-173 encoding.', ['bip141-wsh']),
    f('sigs', 'sigs', 'Signatures by A and B', null, 'In the witness: an empty item that OP_CHECKMULTISIG consumes, the two signatures, then the script.', ECDSA_HOW('BIP-143'), ['bip143-sighash', 'bip141-wsh'], { value: ['signatureA', 'signatureB'] }),
    ...SPEND('body', 'bip143'),
  ],
  'btc-p2tr-key': [
    f('sk', 'sk', 'Private key', 'privateKey', 'The secret behind the internal key.', SYNTH),
    f('ik', 'ik', 'Internal key', 'internalKey', 'An x-only key, 32 bytes.', 'x of the private key times the generator.', ['bip341-q']),
    f('leaf', 'tree', 'Script tree (one backup leaf)', 'leaves', 'A backup key and OP_CHECKSIG.', 'Committed to through the tweak; never revealed by a key-path spend.', ['bip341-hide']),
    f('tweak', 'ok', 'Tweak', 'tweak', 'The tagged hash "TapTweak" of the internal key and the tree\'s root.', 'BIP-341.', ['bip341-q']),
    f('ok', 'ok', 'Output key', 'outputKey', 'Internal key plus tweak times G: a public key, 32 bytes, written in the output.', 'The spend signs for this key with the tweaked private key.', ['bip341-q']),
    f('address', 'ok', 'Address (test network)', 'address', 'bech32m, version 1, prefix tb.', 'BIP-350 encoding of the output key.', ['bip341-q']),
    f('sig', 'sig', 'Signature', 'signature', 'One 64-byte BIP-340 signature for the output key; hash type 00 (DEFAULT) adds no type byte.', 'Signed with the tweaked key (the internal secret plus the tweak) over the BIP-341 signature hash, with aux_rand of 32 zero bytes, stated so it can be reproduced.', ['bip341-sighash', 'bip340-sign', 'bip340-norec']),
    ...SPEND('body', 'bip341'),
  ],
  'btc-p2tr-script': [
    f('nums', 'ik', 'The point H', 'nums', 'The x coordinate of a point whose discrete logarithm no one knows.', 'Read from BIP-341 itself (line 157): the hash of the generator\'s standard uncompressed encoding, taken as x.', ['bip341-nums']),
    f('r', 'ik', 'Blinding scalar r', 'r', 'A scalar added as rG so the internal key does not reveal that it is H.', 'Made from a public label. Revealing r lets anyone check that the internal key is H + rG.', ['bip341-nums']),
    f('ik', 'ik', 'Internal key', 'internalKey', 'H + rG, x only. A public key with no known private key.', 'Point addition on secp256k1.', ['bip341-nums']),
    f('skA', 'skA', 'Private key A', 'privateKeyA', 'The secret for leaf A.', SYNTH),
    f('leafA', 'leafA', 'Leaf A', ['leaves.0'], 'Key A, x only, then OP_CHECKSIG.', 'Revealed by the spend through it.', ['bip341-q']),
    f('leafB', 'leafB', 'Leaf B', ['leaves.1'], 'Key B, x only, then OP_CHECKSIG.', 'Committed to; never revealed by a spend through leaf A.', ['bip341-hide']),
    f('hashes', 'leafB', 'Leaf hashes', 'leafHashes', 'Tagged hashes "TapLeaf" of each leaf. Leaf B\'s hash is what a spend through A reveals of B.', 'BIP-341.', ['bip341-q']),
    f('ok', 'ok', 'Output key', 'outputKey', 'Internal key plus tweak times G, written in the output.', 'The tweak commits to the root of the two leaves.', ['bip341-q']),
    f('cb', 'ik', 'Control block for leaf A', 'controlBlockA', 'Version and parity byte, the internal key, then leaf B\'s hash.', 'What a spend through leaf A reveals, beside the leaf.', ['bip341-cb']),
    f('address', 'ok', 'Address (test network)', 'address', 'bech32m, version 1, prefix tb.', 'BIP-350.', ['bip341-q']),
    f('sig', 'sig', 'Signature by key A', 'signatureA', 'One 64-byte BIP-340 signature by key A; hash type 00 (DEFAULT).', 'Over the BIP-341 signature hash extended with leaf A (BIP-342), with aux_rand of 32 zero bytes.', ['bip342-sighash', 'bip340-sign']),
    ...SPEND('sig', 'bip341-script'),
  ],
  'sol-wallet': [
    f('seed', 'sk', 'Private key (seed)', 'privateSeed', 'The 32-byte Ed25519 seed.', SYNTH),
    f('pk', 'pk', 'Public key', 'pk', 'The 32-byte Ed25519 public key.', 'Derived from the seed (RFC 8032).', ['sol-addr']),
    f('address', 'pk', 'Address', 'address', 'The same 32 bytes in Base58. There is no hash between key and address. Being a valid curve point makes it usable as a public key; it does not by itself show who, if anyone, holds the private key.', 'Base58 of the public key.', ['sol-addr', 'bip143-unknown']),
    f('message', 'msg', 'Message', 'message', 'Header, account keys (the signer first), a synthetic recent blockhash, one System transfer.', 'Assembled as the legacy message format; no cluster was contacted.', ['sol-sigs']),
    f('sig', 'sig', 'Signature', 'signature', 'Ed25519, 64 bytes: R then S.', 'Signed over the message bytes.', ['rfc8032-chal']),
    f('tx', 'msg', 'Transaction', 'transaction', 'The signature count, the signature, then the message.', 'The bytes that are broadcast and recorded.', ['sol-sigs']),
  ],
  'sol-pda': [
    f('prog', 'prog', 'Program id', 'program', 'The program that owns the account.', 'A synthetic program key.', ['sol-pda']),
    f('seeds', 'pda', 'Seeds', ['seeds.0.utf8', 'seeds.1.base58'], 'The text "vault" and a wallet\'s address.', 'Chosen by the program\'s design.', ['sol-derive']),
    f('bump', 'pda', 'Bump', 'bump', 'The byte appended to the seeds.', 'The first value from 255 downward that gives an off-curve address.', ['sol-derive']),
    f('tried', 'pda', 'Bumps refused', 'triedOnCurve', 'Earlier bumps whose result was a curve point, if any.', 'Each was refused because it would be a public key.', ['sol-derive']),
    f('pda', 'pda', 'Program-derived address', 'address', 'The account\'s identifier: 32 bytes that are not a curve point.', 'SHA-256 of the seeds, the bump, the program id and "ProgramDerivedAddress".', ['sol-derive', 'sol-marker']),
    f('psk', 'psk', 'Private key for the address', null, 'None exists.', 'Nothing corresponds to an off-curve address.', ['sol-pda'], { none: 'Does not exist.' }),
  ],
};

export const LIVE = {
  'eth-eoa': 'recover', 'eth-message': 'recover', 'eth-4337': 'recover', 'eth-7702': 'recover',
  'btc-p2pk': 'bitcoin', 'btc-p2pkh': 'bitcoin', 'btc-p2wpkh': 'bitcoin', 'btc-p2sh': 'bitcoin', 'btc-p2wsh': 'bitcoin',
  'btc-p2tr-key': 'bitcoin', 'btc-p2tr-script': 'bitcoin', 'sol-wallet': 'ed25519', 'sol-pda': 'pda',
};

// Brief 2, item 4: every field that shows an address is marked so the page can warn beside it. A key-controlled
// address has a publicly known key; the others belong to synthetic inputs no network runs.
const ADDRESS_FIELDS = new Set(['addr', 'address', 'acct', 'oaddr', 'pda']);
for (const [cfgId, list] of Object.entries(FIELDS)) {
  for (const fd of list) {
    if (ADDRESS_FIELDS.has(fd.id) || (cfgId === 'btc-p2pk' && fd.id === 'lock') || (cfgId === 'sol-wallet' && fd.id === 'pk')) {
      fd.address = ['acct', 'pda'].includes(fd.id) ? 'synthetic' : 'known-key';
    }
  }
}
