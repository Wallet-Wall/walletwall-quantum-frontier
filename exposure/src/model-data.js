/**
 * The Living Exposure: the information-exposure state model, as data.
 *
 * Every item of cryptographic information a synthetic identity has, at every stage of a protocol's own lifecycle,
 * is given a state. A state says WHO can obtain the item (the stratum) and HOW (the form):
 *
 *   strata (widening audience):  held      only the key holder's device
 *                                disclosed off-chain: recipients, and whoever they pass it to
 *                                broadcast network peers, before confirmation (transient, but anyone may keep a copy)
 *                                recorded  the chain's public record (its finality is protocol-specific: FINALITY)
 *   forms:                       direct       the bytes themselves are present
 *                                recoverable  computable from present public bytes by a named public algorithm
 *                                committed    only a binding commitment (a hash, a tweak, a Merkle root) is present
 *
 * A state value is one of:
 *   'none'                not yet in existence at this stage
 *   'void'                cannot exist (a program-derived address has no private key) or none is known to anyone
 *   'held'                exists, held by the holder only
 *   'stratum.form' or [ 'stratum.form', ... ]   placements beyond the holder (the holder still has it)
 *
 * No state here is a score. Nothing here models compromise: a private key never leaves 'held' (a test enforces it).
 * Every stage cites the sources that establish its states (keys of CITES below, pinned in research/MANIFEST.json).
 * This file is research, not presentation: it carries no layout, colour or motion.
 */

export const STRATA = [
  { id: 'held', name: 'Held', who: 'Only the key holder' },
  { id: 'disclosed', name: 'Disclosed', who: 'Off-chain: recipients, and whoever they pass it to' },
  { id: 'broadcast', name: 'Broadcast', who: 'Network peers, before confirmation' },
  { id: 'recorded', name: 'Recorded', who: 'Anyone, from the chain\'s record' },
];
export const FORMS = {
  direct: 'the bytes themselves',
  recoverable: 'computable from public bytes',
  committed: 'only a commitment to it',
};
export const MILESTONES = [
  { id: 'created', name: 'Created' },
  { id: 'shared', name: 'Identifier in use' },
  { id: 'signed', name: 'Signed' },
  { id: 'disclosed', name: 'Shown off-chain' },
  { id: 'broadcast', name: 'Broadcast' },
  { id: 'recorded', name: 'Recorded' },
  { id: 'later', name: 'Afterwards' },
];

// Sources: id = MANIFEST id; at = lines (or pages); says = what the source establishes, in this exhibit's words.
export const CITES = {
  'yp-addr': { id: 'ethereum/yellowpaper:Paper.tex', at: '2032', says: 'An account address is the rightmost 160 bits of the Keccak-256 hash of its public key.' },
  'yp-recover': { id: 'ethereum/yellowpaper:Paper.tex', at: '2002-2006', says: 'ECDSARECOVER returns the 64-byte public key from a hash, v, r and s.' },
  'yp-sender': { id: 'ethereum/yellowpaper:Paper.tex', at: '2069', says: 'A transaction\'s sender is defined as the address of the public key recovered from its signature.' },
  'es-recover': { id: 'ethereum/execution-specs:src/ethereum/forks/osaka/transactions.py', at: '650-711', says: 'The executable mainnet specification recovers the public key from the signature of every transaction type and returns keccak256(public_key)[12:32] as the sender.' },
  'eip1559': { id: 'ethereum/EIPs:EIPS/eip-1559.md', at: '17, 48', says: 'A type 2 transaction is 0x02 || rlp([...]) and its y_parity, r, s sign keccak256 of the payload without them.' },
  'eip2': { id: 'ethereum/EIPs:EIPS/eip-2.md', at: '28', says: 'Transaction signatures with s above secp256k1n/2 are invalid.' },
  'erc191': { id: 'ethereum/ERCs:ERCS/erc-191.md', at: '32, 55, 72', says: 'Signed data starts with 0x19 and a version byte; version 0x45, the "Ethereum Signed Message" prefix, is the one personal_sign uses.' },
  'erc191-rec': { id: 'ethereum/ERCs:ERCS/erc-191.md', at: '97-100', says: 'ERC-191\'s example validator (version 0x00) hashes the signed data and recovers the signer with ecrecover; the same recovery works on any 0x19 signed data.' },
  'eip7702-auth': { id: 'ethereum/EIPs:EIPS/eip-7702.md', at: '53, 68, 109-110', says: 'Each authorization tuple is signed; the protocol computes authority = ecrecover(keccak(0x05 || rlp([chain_id, address, nonce])), y_parity, r, s).' },
  'eip7702-keep': { id: 'ethereum/EIPs:EIPS/eip-7702.md', at: '109-121, 193-195', says: 'The account\'s key can sign a later authorization that replaces or clears the delegation, and a delegated account may still originate transactions.' },
  'eip1014': { id: 'ethereum/EIPs:EIPS/eip-1014.md', at: '13', says: 'CREATE2 places a contract at keccak256(0xff ++ address ++ salt ++ keccak256(init_code))[12:]: an address computed from code and its inputs, not from a key.' },
  'erc4337': { id: 'ethereum/ERCs:ERCS/erc-4337.md', at: '53, 115, 126', says: 'An account validates its own user operations in validateUserOp; a bundler submits them in its own handleOps transaction.' },
  'erc1271': { id: 'ethereum/ERCs:ERCS/erc-1271.md', at: '14', says: 'A contract decides for itself whether a signature on its behalf is valid (isValidSignature).' },
  'eip7951': { id: 'ethereum/EIPs:EIPS/eip-7951.md', at: '15, 23, 35', says: 'P256VERIFY verifies secp256r1 (P-256) ECDSA signatures, the curve FIDO2/WebAuthn authenticators use.' },
  'solver-p2pk': { id: 'bitcoin/bitcoin:src/script/solver.cpp', at: '36-43, 192', says: 'A pay-to-public-key script is the public key itself followed by OP_CHECKSIG.' },
  'solver-types': { id: 'bitcoin/bitcoin:src/script/solver.cpp', at: '147-170, 197', says: 'Bitcoin Core classifies outputs as P2PKH, P2SH, witness v0 key hash (20 bytes), witness v0 script hash (32 bytes) and witness v1 Taproot (32 bytes).' },
  'bip16': { id: 'bitcoin/bips:bip-0016.mediawiki', at: '25, 31, 38-39', says: 'A P2SH output holds HASH160 of a script; the spender supplies the serialized script, which is hashed and checked, then run.' },
  'bip141-wpkh': { id: 'bitcoin/bips:bip-0141.mediawiki', at: '166-168', says: 'A P2WPKH output is 0 [20-byte key hash]; its witness is [signature] [pubkey].' },
  'bip141-wsh': { id: 'bitcoin/bips:bip-0141.mediawiki', at: '102-104, 201-206', says: 'A P2WSH output is 0 [32-byte hash]; the spend reveals the witness script, whose SHA-256 must match.' },
  'bip141-comp': { id: 'bitcoin/bips:bip-0141.mediawiki', at: '154-156', says: 'As a relay and mining policy, not a consensus rule, only compressed public keys are accepted in P2WPKH and P2WSH.' },
  'bip143-unknown': { id: 'bitcoin/bips:bip-0143.mediawiki', at: '541', says: 'BIP-143\'s own examples use public keys produced by key recovery from fixed signatures, so their private keys are unknown: a valid public key does not show that anyone holds its private key.' },
  'bip341-q': { id: 'bitcoin/bips:bip-0341.mediawiki', at: '48', says: 'A Taproot output is the 32-byte key Q = P + hash(P||m)G; a key-path spend gives a signature for Q, a script-path spend reveals P, the script and a Merkle path.' },
  'bip341-hide': { id: 'bitcoin/bips:bip-0341.mediawiki', at: '40-41', says: 'A key-path spend does not reveal whether a script path existed; a script-path spend reveals only the executed leaf.' },
  'bip341-weak': { id: 'bitcoin/bips:bip-0341.mediawiki', at: '46', says: 'BIP-341 calls the protection of hashing public keys against ECDLP breaks or quantum computers very weak at best: keys are not protected while a spend is being confirmed.' },
  'bip341-nums': { id: 'bitcoin/bips:bip-0341.mediawiki', at: '157', says: 'An internal key built from the point H, whose discrete logarithm is unknown, plus rG makes the key path unspendable: no one knows its private key.' },
  'bip341-dl': { id: 'bitcoin/bips:bip-0341.mediawiki', at: '31', says: 'Unforgeability is proven in the random oracle model assuming the discrete logarithm problem is hard (ECDSA needs further assumptions).' },
  'bip340-norec': { id: 'bitcoin/bips:bip-0340.mediawiki', at: '66', says: 'BIP-340 signatures commit to the public key, which removes the ability to recover a public key from a signature.' },
  'bip360-exp': { id: 'bitcoin/bips:bip-0360.mediawiki', at: '8, 47-57', says: 'BIP-360 (status Draft) defines long-exposure attacks on keys in the public record and short-exposure attacks on keys seen only while a spend awaits confirmation.' },
  'bip360-types': { id: 'bitcoin/bips:bip-0360.mediawiki', at: '109-115', says: 'BIP-360 lists P2PK, reused outputs and Taproot as exposed to long-exposure attacks, and hash outputs as exposed once a spend reveals a key.' },
  'bip360-p2mr': { id: 'bitcoin/bips:bip-0360.mediawiki', at: '20-29, 121-127', says: 'BIP-360 (Draft) proposes P2MR, Taproot without the key path, against long exposure; it says protection against short exposure may require post-quantum signatures.' },
  'sol-addr': { id: 'solana-foundation/solana-com:apps/docs/content/docs/en/core/accounts/account-structure.mdx', at: '32-35, 47-49', says: 'A Solana address is either a 32-byte Ed25519 public key or a program-derived address with no private key.' },
  'sol-pda': { id: 'solana-foundation/solana-com:apps/docs/content/docs/en/core/pda/index.mdx', at: '4, 53', says: 'A program-derived address has no private key; it must be off the Ed25519 curve, and only its program can sign for it.' },
  'sol-derive': { id: 'anza-xyz/solana-sdk:address/src/derive.rs', at: '131-153, 175-179, 218-233', says: 'The address is SHA-256 of the seeds, the bump, the program id and the marker; the search tries bumps from 255 down to 1 and keeps the first result that is not on the curve.' },
  'sol-marker': { id: 'anza-xyz/solana-sdk:address/src/lib.rs', at: '67', says: 'The marker is the 21 bytes "ProgramDerivedAddress".' },
  'sol-sigs': { id: 'solana-foundation/solana-com:apps/docs/content/docs/en/core/transactions/transaction-structure.mdx', at: '82, 94, 121, 155', says: 'A transaction carries a signatures array, the first belonging to the fee payer, and lists its account keys, the signers first.' },
  'sol-prec': { id: 'solana-foundation/solana-com:apps/docs/content/docs/en/core/programs/precompiles.mdx', at: '5-6, 21', says: 'Solana\'s signature-verification precompiles are Ed25519, secp256k1 and secp256r1.' },
  'rfc8032-chal': { id: 'ietf/rfc8032', at: '735, 756', says: 'Ed25519 hashes R || A || M, so the public key A is an input to verification, not something a verifier recovers.' },
  'nist-vuln': { id: 'nist/ir8547', at: 'PDF p. 10 (printed 3), sec. 2.1.1', says: 'NIST IR 8547 (final, October 2026): ECDSA and EdDSA are vulnerable to Shor\'s algorithm on a cryptanalytically relevant quantum computer.' },
  'nist-pq': { id: 'nist/ir8547', at: 'PDF p. 10 (printed 3), sec. 2.1.1', says: 'FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA) specify quantum-resistant signatures; SP 800-208 specifies the stateful LMS and XMSS.' },
  'nist-sym': { id: 'nist/ir8547', at: 'PDF p. 12 (printed 5), sec. 2.1.3', says: 'Symmetric algorithms are less vulnerable to quantum computers; NIST does not expect to transition away from them.' },
  'nist-dual': { id: 'nist/ir8547', at: 'PDF pp. 18-19 (printed 11-12), sec. 3.2.2', says: 'A dual signature is valid only if every component verifies; the security properties of hybrid signatures are complex and need careful analysis.' },
  'nist-none': { id: 'nist/ir8547', at: 'PDF p. 8 (printed 1), sec. 1', says: 'NIST describes the transition as starting before a cryptanalytically relevant quantum computer has been built.' },
  'nist-unc': { id: 'nist/ir8547', at: 'PDF p. 21 (printed 14), sec. 4.1', says: 'NIST notes significant uncertainty in predicting the cost, speed and memory of future quantum computers.' },
  'ql04-grover': { id: 'walletwall-quantum-lab:research/SECURITY-MARGINS-01.md', at: '152-158', says: 'Quantum Lab QL-04: a Grover query count is far from a cost; a 256-bit preimage search needs about 2^127.65 sequential iterations.' },
  'ql04-floor': { id: 'walletwall-quantum-lab:research/SECURITY-MARGINS-01.md', at: '303-307', says: 'Quantum Lab QL-04: a verifier that also accepts a classical signature alone has category floor 0; the fallback decides.' },
  'ql04-hedge': { id: 'walletwall-quantum-lab:research/SECURITY-MARGINS-01.md', at: '357-359', says: 'Quantum Lab QL-04: a classical signature beside a post-quantum one is a hedge, not a floor.' },
  // Added by design review 1 (independent review, owner brief 2 item 5).
  'ql04-160': { id: 'walletwall-quantum-lab:research/SECURITY-MARGINS-01.md', at: '365', says: 'Quantum Lab QL-04: 160-bit addresses are weaker still than 256-bit identities.' },
  'bip341-hash': { id: 'bitcoin/bips:bip-0341.mediawiki', at: '46', says: 'BIP-341 weighs committing to a key by its hash: keeping 128-bit collision security would need a 256-bit hash, and the protection is weak while a spend confirms.' },
  'bip341-cb': { id: 'bitcoin/bips:bip-0341.mediawiki', at: '68, 80, 236-238', says: 'A script-path spend\'s control block holds a version and parity byte, the internal key, and the hashes along the path to the used leaf.' },
  'eip712': { id: 'ethereum/EIPs:EIPS/eip-712.md', at: '34', says: 'EIP-712 typed data is off-chain message signing for use on-chain.' },
  'es-txhash': { id: 'ethereum/execution-specs:src/ethereum/forks/osaka/transactions.py', at: '874-880', says: 'A transaction\'s hash is Keccak-256 of its encoded bytes.' },
  'rfc8032-dec': { id: 'ietf/rfc8032', at: '752-753', says: 'Ed25519 verification fails when the public key does not decode to a curve point.' },
  'rfc8032-keygen': { id: 'ietf/rfc8032', at: '681-697', says: 'An Ed25519 private key is 32 random octets; its SHA-512 hash, pruned, gives the secret scalar s, and the public key is the encoding of [s]B.' },
  'sol-oncurve': { id: 'anza-xyz/solana-sdk:address/src/syscalls.rs', at: '430-431', says: 'create_program_address refuses a result that lies on the curve.' },
  'sol-pda-acct': { id: 'solana-foundation/solana-com:apps/docs/content/docs/en/core/pda/pda-accounts.mdx', at: '58, 117', says: 'The runtime verifies a program\'s authority over its PDA from the seeds; the documented example also requires a user account to sign.' },
};

// ---- helpers that keep the tables below readable ----
const st = (id, milestone, name, line, states, cites, extra = {}) => ({ id, milestone, name, line, states, cites, ...extra });

// Items: kind is one of private-key, public-key, identifier, signature, message, conditions. A public key names its
// scheme. recoverFrom / committedIn name the item that a recoverable / committed state is computed from or hidden in.
const ECDSA = 'ecdsa-secp256k1';
const SCHNORR = 'schnorr-secp256k1';
const EDDSA = 'ed25519';

export const CONFIGS = [
  // ============================================================ Ethereum: accounts persist; a signature names its key
  {
    id: 'eth-eoa', protocol: 'ethereum', model: 'account',
    name: 'Account held by one key', short: 'One key (EOA)',
    summary: 'An externally owned account: one secp256k1 key, a 20-byte address, a type 2 transfer.',
    items: [
      { id: 'sk', kind: 'private-key', name: 'Private key' },
      { id: 'pk', kind: 'public-key', scheme: ECDSA, name: 'Public key', recoverFrom: 'sig', committedIn: 'addr', bits: '160' },
      { id: 'addr', kind: 'identifier', name: 'Address' },
      { id: 'body', kind: 'message', name: 'Transaction body' },
      { id: 'sig', kind: 'signature', name: 'Signature', signer: 'pk' },
    ],
    stages: [
      st('key', 'created', 'Key created', 'A private key is drawn on the holder\'s device; the public key and the address are computed from it there.',
        { sk: 'held', pk: 'held', addr: 'held', body: 'none', sig: 'none' }, ['yp-addr'], { controls: 'nothing yet' }),
      st('funded', 'shared', 'Address in use', 'The address is given out and receives funds. The record now holds the address: a hash of the public key, not the key.',
        { sk: 'held', pk: 'recorded.committed', addr: 'recorded.direct', body: 'none', sig: 'none' }, ['yp-addr'], { controls: 'the account\'s balance' }),
      st('signed', 'signed', 'Transfer signed', 'The holder signs a transfer. Body and signature exist only on the holder\'s device.',
        { sk: 'held', pk: 'recorded.committed', addr: 'recorded.direct', body: 'held', sig: 'held' }, ['eip1559'], { controls: 'the account\'s balance' }),
      st('broadcast', 'broadcast', 'Broadcast', 'The signed transaction goes to the network. It has no sender field: whoever receives it recovers the public key from the signature to learn who sent it.',
        { sk: 'held', pk: ['recorded.committed', 'broadcast.recoverable'], addr: 'recorded.direct', body: 'broadcast.direct', sig: 'broadcast.direct' }, ['es-recover', 'yp-sender', 'yp-recover'], { controls: 'the account\'s balance' }),
      st('included', 'recorded', 'Included in a block', 'The signature is now in the chain\'s record, and anyone can recover the public key from it, at any later time.',
        { sk: 'held', pk: 'recorded.recoverable', addr: 'recorded.direct', body: 'recorded.direct', sig: 'recorded.direct' }, ['es-recover', 'eip2'], { controls: 'the account\'s balance' }),
      st('after', 'later', 'Afterwards', 'The account keeps its address, its balance and its key. Nothing new is revealed, and the key on record still controls the account.',
        { sk: 'held', pk: 'recorded.recoverable', addr: 'recorded.direct', body: 'recorded.direct', sig: 'recorded.direct' }, ['yp-sender'], { controls: 'the account\'s balance' }),
    ],
  },
  {
    id: 'eth-message', protocol: 'ethereum', model: 'account',
    name: 'Account that has only signed a message', short: 'Signed message only',
    summary: 'The same kind of account, which never sends a transaction but signs a sign-in message for an application.',
    items: [
      { id: 'sk', kind: 'private-key', name: 'Private key' },
      { id: 'pk', kind: 'public-key', scheme: ECDSA, name: 'Public key', recoverFrom: 'sig', committedIn: 'addr', bits: '160' },
      { id: 'addr', kind: 'identifier', name: 'Address' },
      { id: 'msg', kind: 'message', name: 'Signed message' },
      { id: 'sig', kind: 'signature', name: 'Message signature', signer: 'pk' },
    ],
    stages: [
      st('key', 'created', 'Key created', 'A private key is drawn; the public key and the address are computed from it.',
        { sk: 'held', pk: 'held', addr: 'held', msg: 'none', sig: 'none' }, ['yp-addr'], { controls: 'nothing yet' }),
      st('funded', 'shared', 'Address in use', 'The address receives funds. The record holds the address only.',
        { sk: 'held', pk: 'recorded.committed', addr: 'recorded.direct', msg: 'none', sig: 'none' }, ['yp-addr'], { controls: 'the account\'s balance' }),
      st('msg-signed', 'signed', 'Message signed', 'The holder signs a sign-in message with the personal_sign prefix. Nothing goes to the chain.',
        { sk: 'held', pk: 'recorded.committed', addr: 'recorded.direct', msg: 'held', sig: 'held' }, ['erc191'], { controls: 'the account\'s balance' }),
      st('msg-sent', 'disclosed', 'Shown to an application', 'Message and signature go to the application. It, and anyone it passes them to, can recover the public key. The chain still holds only the address.',
        { sk: 'held', pk: ['recorded.committed', 'disclosed.recoverable'], addr: 'recorded.direct', msg: 'disclosed.direct', sig: 'disclosed.direct' }, ['erc191', 'erc191-rec', 'yp-recover'], { controls: 'the account\'s balance' }),
      st('after', 'later', 'Afterwards', 'The record of this account shows no signature. Its key is not concealed from everyone: it was disclosed off-chain, and a recipient can pass the message on. Had the account signed typed data meant for use on-chain (EIP-712), whoever held it could submit it to a contract, and the key would become recoverable from the record although this account never sent a transaction.',
        { sk: 'held', pk: ['recorded.committed', 'disclosed.recoverable'], addr: 'recorded.direct', msg: 'disclosed.direct', sig: 'disclosed.direct' }, ['erc191-rec', 'eip712'], { controls: 'the account\'s balance' }),
    ],
  },
  {
    id: 'eth-4337', protocol: 'ethereum', model: 'account',
    name: 'Smart account with one owner key', short: 'Smart account (ERC-4337)',
    summary: 'A contract account whose code accepts an ECDSA signature by one owner key; a bundler submits its operations.',
    conditional: 'Which key an operation exposes is decided by the account\'s code. This specimen\'s account checks one ECDSA owner signature by recovery; another could check a passkey (P-256), several owners, or a post-quantum signature.',
    items: [
      { id: 'osk', kind: 'private-key', name: 'Owner\'s private key' },
      { id: 'opk', kind: 'public-key', scheme: ECDSA, name: 'Owner\'s public key', recoverFrom: 'osig', committedIn: 'acct', bits: '160' },
      { id: 'acct', kind: 'identifier', name: 'Account address' },
      { id: 'ask', kind: 'private-key', name: 'Account\'s private key', voidReason: 'unknown-preimage' },
      { id: 'op', kind: 'message', name: 'User operation' },
      { id: 'osig', kind: 'signature', name: 'Owner\'s signature', signer: 'opk' },
      { id: 'bsig', kind: 'signature', name: 'Bundler\'s signature', other: true },
    ],
    stages: [
      st('keys', 'created', 'Keys and address', 'The owner draws a key. The account\'s address is computed from a factory, a salt and init code that ends with the owner\'s address. Anyone with those inputs can compute it, and no one knows a private key for it.',
        { osk: 'held', opk: 'held', acct: 'held', ask: 'void', op: 'none', osig: 'none', bsig: 'none' }, ['eip1014'], { controls: 'nothing yet' }),
      st('deployed', 'shared', 'Account in use', 'The account is deployed and funded. Its address commits, through its init code, to the owner\'s address, which is a hash of the owner\'s public key.',
        { osk: 'held', opk: 'recorded.committed', acct: 'recorded.direct', ask: 'void', op: 'none', osig: 'none', bsig: 'none' }, ['eip1014', 'yp-addr'], { controls: 'the account\'s balance, through its code' }),
      st('op-signed', 'signed', 'Operation signed', 'The owner signs a user operation for the account.',
        { osk: 'held', opk: 'recorded.committed', acct: 'recorded.direct', ask: 'void', op: 'held', osig: 'held', bsig: 'none' }, ['erc4337'], { controls: 'the account\'s balance, through its code' }),
      st('op-sent', 'broadcast', 'Sent to bundlers', 'The operation goes to bundlers. Anyone who sees it can recover the owner\'s public key from the owner\'s signature.',
        { osk: 'held', opk: ['recorded.committed', 'broadcast.recoverable'], acct: 'recorded.direct', ask: 'void', op: 'broadcast.direct', osig: 'broadcast.direct', bsig: 'none' }, ['erc4337', 'yp-recover'], { controls: 'the account\'s balance, through its code' }),
      st('bundled', 'recorded', 'Included by a bundler', 'A bundler includes the operation in its own transaction. The record names the bundler as sender; the owner\'s signature sits in the call data, and the owner\'s key is recoverable from it.',
        { osk: 'held', opk: 'recorded.recoverable', acct: 'recorded.direct', ask: 'void', op: 'recorded.direct', osig: 'recorded.direct', bsig: 'recorded.direct' }, ['erc4337', 'es-recover'], { controls: 'the account\'s balance, through its code' }),
    ],
  },
  {
    id: 'eth-7702', protocol: 'ethereum', model: 'account',
    name: 'Account delegating to code', short: 'Delegated (EIP-7702)',
    summary: 'An account held by one key that authorizes code to run for it, carried in a sponsor\'s set-code transaction.',
    items: [
      { id: 'sk', kind: 'private-key', name: 'Private key' },
      { id: 'pk', kind: 'public-key', scheme: ECDSA, name: 'Public key', recoverFrom: 'asig', committedIn: 'addr', bits: '160' },
      { id: 'addr', kind: 'identifier', name: 'Address' },
      { id: 'auth', kind: 'message', name: 'Authorization' },
      { id: 'asig', kind: 'signature', name: 'Authorization signature', signer: 'pk' },
      { id: 'tsig', kind: 'signature', name: 'Sponsor\'s signature', other: true },
    ],
    stages: [
      st('key', 'created', 'Key created', 'A private key is drawn; the public key and address are computed from it.',
        { sk: 'held', pk: 'held', addr: 'held', auth: 'none', asig: 'none', tsig: 'none' }, ['yp-addr'], { controls: 'nothing yet' }),
      st('funded', 'shared', 'Address in use', 'The address receives funds. The record holds the address only.',
        { sk: 'held', pk: 'recorded.committed', addr: 'recorded.direct', auth: 'none', asig: 'none', tsig: 'none' }, ['yp-addr'], { controls: 'the account\'s balance' }),
      st('auth-signed', 'signed', 'Authorization signed', 'The holder signs an authorization naming code to run for the account. Signing it sends nothing.',
        { sk: 'held', pk: 'recorded.committed', addr: 'recorded.direct', auth: 'held', asig: 'held', tsig: 'none' }, ['eip7702-auth'], { controls: 'the account\'s balance' }),
      st('auth-sent', 'broadcast', 'Broadcast by a sponsor', 'A sponsor carries the authorization in its own transaction. The protocol recovers the authority, this account\'s key, from the authorization\'s signature.',
        { sk: 'held', pk: ['recorded.committed', 'broadcast.recoverable'], addr: 'recorded.direct', auth: 'broadcast.direct', asig: 'broadcast.direct', tsig: 'broadcast.direct' }, ['eip7702-auth'], { controls: 'the account\'s balance' }),
      st('included', 'recorded', 'Included in a block', 'The authorization and its signature are recorded. The account\'s public key is recoverable from the record, although the account never sent a transaction of its own.',
        { sk: 'held', pk: 'recorded.recoverable', addr: 'recorded.direct', auth: 'recorded.direct', asig: 'recorded.direct', tsig: 'recorded.direct' }, ['eip7702-auth'], { controls: 'the account\'s balance' }),
      st('after', 'later', 'Afterwards', 'The account runs the delegated code, but its key keeps authority: it can sign an authorization that replaces or clears the delegation, and can still originate transactions.',
        { sk: 'held', pk: 'recorded.recoverable', addr: 'recorded.direct', auth: 'recorded.direct', asig: 'recorded.direct', tsig: 'recorded.direct' }, ['eip7702-keep'], { controls: 'the account\'s balance, and the delegation' }),
    ],
  },

  // ============================================================ Bitcoin: outputs are created, then spent; a spend reveals what its output committed to
  btcSingle('btc-p2pk', 'Pay to public key', 'P2PK', 'An output locked to a public key written into the output itself.', 'pk'),
  btcSingle('btc-p2pkh', 'Pay to public-key hash', 'P2PKH', 'An output locked to HASH160 of a public key; the spend supplies the key.', 'pkh'),
  btcSingle('btc-p2wpkh', 'Pay to witness public-key hash', 'P2WPKH', 'The segregated-witness form of a key-hash output; the key travels in the witness.', 'wpkh'),
  btcMulti('btc-p2sh', 'Pay to script hash, two of three keys', 'P2SH 2-of-3', 'An output locked to HASH160 of a script that needs two of three keys.', 'sh'),
  btcMulti('btc-p2wsh', 'Pay to witness script hash, two of three keys', 'P2WSH 2-of-3', 'The witness form: SHA-256 of the script, 32 bytes.', 'wsh'),
  {
    id: 'btc-p2tr-key', protocol: 'bitcoin', model: 'output',
    name: 'Taproot output, spent by its key', short: 'P2TR key path',
    summary: 'A Taproot output whose output key commits to an internal key and a script tree; it is spent with one signature for the output key.',
    items: [
      { id: 'sk', kind: 'private-key', name: 'Private key' },
      { id: 'ik', kind: 'public-key', scheme: SCHNORR, name: 'Internal key', committedIn: 'ok' },
      { id: 'ok', kind: 'public-key', also: 'identifier', scheme: SCHNORR, name: 'Output key' },
      { id: 'tree', kind: 'conditions', name: 'Script tree', committedIn: 'ok' },
      { id: 'body', kind: 'message', name: 'Spending transaction' },
      { id: 'sig', kind: 'signature', name: 'Signature', signer: 'ok' },
    ],
    stages: [
      st('key', 'created', 'Key created', 'A key and a script tree are chosen; the output key is computed from them.',
        { sk: 'held', ik: 'held', ok: 'held', tree: 'held', body: 'none', sig: 'none' }, ['bip341-q'], { controls: 'nothing yet' }),
      st('output', 'shared', 'Output created', 'A payment creates the output. Its 32-byte witness program is the output key itself: a public key in the record from the start. The internal key and the tree are only committed to.',
        { sk: 'held', ik: 'recorded.committed', ok: 'recorded.direct', tree: 'recorded.committed', body: 'none', sig: 'none' }, ['bip341-q', 'solver-types'], { controls: 'this output' }),
      st('signed', 'signed', 'Spend signed', 'The holder signs a spend with the key for the output key.',
        { sk: 'held', ik: 'recorded.committed', ok: 'recorded.direct', tree: 'recorded.committed', body: 'held', sig: 'held' }, ['bip341-q'], { controls: 'this output' }),
      st('broadcast', 'broadcast', 'Broadcast', 'The key-path spend carries one 64-byte signature. It does not reveal the internal key, the tree, or whether a tree exists.',
        { sk: 'held', ik: 'recorded.committed', ok: 'recorded.direct', tree: 'recorded.committed', body: 'broadcast.direct', sig: 'broadcast.direct' }, ['bip341-hide', 'bip340-norec'], { controls: 'this output, until confirmation' }),
      st('confirmed', 'recorded', 'Confirmed', 'The spend is recorded. The output is consumed; in this synthetic history the change went to a fresh key.',
        { sk: 'held', ik: 'recorded.committed', ok: 'recorded.direct', tree: 'recorded.committed', body: 'recorded.direct', sig: 'recorded.direct' }, ['bip341-hide'], { controls: 'nothing in this history, unless a reorganization undoes the spend' }),
      st('reuse', 'later', 'Paid again', 'A second payment is sent to the same address. It is locked to an output key that has been in the record since the first payment.',
        { sk: 'held', ik: 'recorded.committed', ok: 'recorded.direct', tree: 'recorded.committed', body: 'recorded.direct', sig: 'recorded.direct' }, ['bip360-types'], { controls: 'the second payment' }),
    ],
  },
  {
    id: 'btc-p2tr-script', protocol: 'bitcoin', model: 'output',
    name: 'Taproot output, spent by a script', short: 'P2TR script path',
    summary: 'A Taproot output with no usable key path (its internal key has no known private key) and two script leaves; leaf A is used.',
    items: [
      { id: 'isk', kind: 'private-key', name: 'Internal key\'s private key', voidReason: 'unknown-dlog', pub: 'ik' },
      { id: 'ik', kind: 'public-key', scheme: SCHNORR, name: 'Internal key', committedIn: 'ok' },
      { id: 'ok', kind: 'public-key', also: 'identifier', scheme: SCHNORR, name: 'Output key' },
      { id: 'skA', kind: 'private-key', name: 'Private key A' },
      { id: 'leafA', kind: 'conditions', also: 'public-key', scheme: SCHNORR, name: 'Leaf A with key A', committedIn: 'ok' },
      { id: 'leafB', kind: 'conditions', also: 'public-key', scheme: SCHNORR, name: 'Leaf B with key B', committedIn: 'ok' },
      { id: 'sig', kind: 'signature', name: 'Signature by key A', signer: 'leafA' },
    ],
    stages: [
      st('keys', 'created', 'Keys and tree', 'Two leaves are written, each requiring one key. The internal key is H + rG: H has no known discrete logarithm, so no one knows a key that signs for it.',
        { isk: 'void', ik: 'held', ok: 'held', skA: 'held', leafA: 'held', leafB: 'held', sig: 'none' }, ['bip341-nums'], { controls: 'nothing yet' }),
      st('output', 'shared', 'Output created', 'The output key enters the record. The internal key and both leaves are only committed to.',
        { isk: 'void', ik: 'recorded.committed', ok: 'recorded.direct', skA: 'held', leafA: 'recorded.committed', leafB: 'recorded.committed', sig: 'none' }, ['bip341-q'], { controls: 'this output' }),
      st('signed', 'signed', 'Spend signed', 'Holder A signs a spend through leaf A.',
        { isk: 'void', ik: 'recorded.committed', ok: 'recorded.direct', skA: 'held', leafA: 'recorded.committed', leafB: 'recorded.committed', sig: 'held' }, ['bip341-q'], { controls: 'this output' }),
      st('broadcast', 'broadcast', 'Broadcast', 'The spend reveals the internal key, leaf A with key A, and only the hash of leaf B. Leaf B and key B stay concealed.',
        { isk: 'void', ik: ['recorded.committed', 'broadcast.direct'], ok: 'recorded.direct', skA: 'held', leafA: ['recorded.committed', 'broadcast.direct'], leafB: 'recorded.committed', sig: 'broadcast.direct' }, ['bip341-q', 'bip341-hide'], { controls: 'this output, until confirmation' }),
      st('confirmed', 'recorded', 'Confirmed', 'The internal key and leaf A are recorded. Leaf B stays concealed unless it is ever used.',
        { isk: 'void', ik: 'recorded.direct', ok: 'recorded.direct', skA: 'held', leafA: 'recorded.direct', leafB: 'recorded.committed', sig: 'recorded.direct' }, ['bip341-hide'], { controls: 'nothing in this history, unless a reorganization undoes the spend' }),
    ],
  },

  // ============================================================ Solana: an address is either a public key or has no key at all
  {
    id: 'sol-wallet', protocol: 'solana', model: 'account',
    name: 'Wallet account held by one key', short: 'Wallet (keypair)',
    summary: 'An account whose address is its Ed25519 public key; it signs a transfer.',
    items: [
      { id: 'sk', kind: 'private-key', name: 'Private key' },
      { id: 'pk', kind: 'public-key', also: 'identifier', scheme: EDDSA, name: 'Public key = address' },
      { id: 'msg', kind: 'message', name: 'Transaction message' },
      { id: 'sig', kind: 'signature', name: 'Signature', signer: 'pk' },
    ],
    stages: [
      st('key', 'created', 'Key created', 'A keypair is drawn. Its 32-byte public key will be the address.',
        { sk: 'held', pk: 'held', msg: 'none', sig: 'none' }, ['sol-addr'], { controls: 'nothing yet' }),
      st('funded', 'shared', 'Address in use', 'The address is given out and receives funds. The address is the public key: there is no hash between them.',
        { sk: 'held', pk: 'recorded.direct', msg: 'none', sig: 'none' }, ['sol-addr'], { controls: 'the account\'s balance' }),
      st('signed', 'signed', 'Transfer signed', 'The holder signs a transfer message.',
        { sk: 'held', pk: 'recorded.direct', msg: 'held', sig: 'held' }, ['sol-sigs'], { controls: 'the account\'s balance' }),
      st('broadcast', 'broadcast', 'Broadcast', 'The transaction lists the signer\'s key among its account keys and carries its signature first, as the fee payer\'s. Nothing about the key is new: it was public already.',
        { sk: 'held', pk: 'recorded.direct', msg: 'broadcast.direct', sig: 'broadcast.direct' }, ['sol-sigs', 'rfc8032-chal'], { controls: 'the account\'s balance' }),
      st('recorded', 'recorded', 'Recorded', 'The transaction is recorded.',
        { sk: 'held', pk: 'recorded.direct', msg: 'recorded.direct', sig: 'recorded.direct' }, ['sol-sigs'], { controls: 'the account\'s balance' }),
    ],
  },
  {
    id: 'sol-pda', protocol: 'solana', model: 'account',
    name: 'Program-derived account', short: 'Program-derived (PDA)',
    summary: 'An account at an address derived from seeds and a program id, off the Ed25519 curve; only its program can act for it.',
    items: [
      { id: 'pda', kind: 'identifier', name: 'Program-derived address' },
      { id: 'psk', kind: 'private-key', name: 'Private key for the address', voidReason: 'no-key', account: 'pda' },
      { id: 'ppk', kind: 'public-key', scheme: EDDSA, name: 'Public key for the address', voidReason: 'no-key' },
      { id: 'prog', kind: 'identifier', name: 'Owning program' },
      { id: 'ix', kind: 'message', name: 'Program instruction' },
      { id: 'psig', kind: 'signature', name: 'Signature by the address', voidReason: 'no-key' },
    ],
    stages: [
      st('derived', 'created', 'Address derived', 'Seeds and a program id are hashed with the marker "ProgramDerivedAddress"; the first bump whose result is not a curve point is kept. Anyone who knows the seeds and the program id can compute the address. It is not a public key, and no private key exists for it.',
        { pda: 'held', psk: 'void', ppk: 'void', prog: 'recorded.direct', ix: 'none', psig: 'void' }, ['sol-derive', 'sol-marker', 'sol-pda'], { controls: 'nothing yet' }),
      st('created', 'shared', 'Account created', 'The program creates the account at that address. The record holds the address and the program that owns it.',
        { pda: 'recorded.direct', psk: 'void', ppk: 'void', prog: 'recorded.direct', ix: 'none', psig: 'void' }, ['sol-pda'], { controls: 'the account, through its program' }),
      st('acted', 'broadcast', 'Program acts', 'A transaction asks the program to move funds from the account. The program authorizes it for the address; no signature by the address exists or can exist.',
        { pda: 'recorded.direct', psk: 'void', ppk: 'void', prog: 'recorded.direct', ix: 'broadcast.direct', psig: 'void' }, ['sol-pda'], { controls: 'the account, through its program' }),
      st('recorded', 'recorded', 'Recorded', 'The instruction is recorded. Authority over the account is the program\'s code, and whoever may change that code.',
        { pda: 'recorded.direct', psk: 'void', ppk: 'void', prog: 'recorded.direct', ix: 'recorded.direct', psig: 'void' }, ['sol-pda'], { controls: 'the account, through its program' }),
    ],
  },
];

// ---- Bitcoin families share their lifecycle; only the output construction differs ----
function btcSingle(id, name, short, summary, form) {
  const committed = form !== 'pk';
  const lockCite = form === 'pk' ? 'solver-p2pk' : form === 'pkh' ? 'solver-types' : 'bip141-wpkh';
  const reveal = form === 'pk'
    ? 'The spend carries a signature only: the key has been in the record since the output was created.'
    : `To spend, the ${form === 'pkh' ? 'unlocking script' : 'witness'} supplies the signature and the public key itself. From this moment the key is observable to anyone watching the network, before the spend is confirmed.`;
  const pkAt = (s) => {
    if (!committed) return s === 'key' ? 'held' : 'recorded.direct';
    if (s === 'key') return 'held';
    if (s === 'output' || s === 'signed') return 'recorded.committed';
    if (s === 'broadcast') return ['recorded.committed', 'broadcast.direct'];
    return 'recorded.direct';
  };
  const S = (s, body, sig) => ({ sk: 'held', pk: pkAt(s), lock: s === 'key' ? 'held' : 'recorded.direct', body, sig });
  return {
    id, protocol: 'bitcoin', model: 'output', name, short, summary,
    items: [
      { id: 'sk', kind: 'private-key', name: 'Private key' },
      { id: 'pk', kind: 'public-key', scheme: ECDSA, name: form === 'pk' ? 'Public key' : 'Public key (compressed)', ...(committed ? { committedIn: 'lock', bits: '160' } : {}) },
      { id: 'lock', kind: 'conditions', also: 'identifier', name: form === 'pk' ? 'Locking script with the key' : 'Locking script with the key hash' },
      { id: 'body', kind: 'message', name: 'Spending transaction' },
      { id: 'sig', kind: 'signature', name: 'Signature', signer: 'pk' },
    ],
    stages: [
      st('key', 'created', 'Key created', 'A private key is drawn and its public key computed.', S('key', 'none', 'none'), [lockCite], { controls: 'nothing yet' }),
      st('output', 'shared', 'Output created', form === 'pk'
        ? 'A payment creates an output whose locking script is the public key followed by OP_CHECKSIG: the key enters the record with the output.'
        : `A payment creates an output whose locking script holds a ${form === 'pkh' ? 'HASH160' : '20-byte HASH160'} of the public key, not the key.`,
      S('output', 'none', 'none'), form === 'wpkh' ? ['bip141-wpkh', 'bip141-comp'] : [lockCite], { controls: 'this output' }),
      st('signed', 'signed', 'Spend signed', 'The holder signs a transaction spending the output.', S('signed', 'held', 'held'), [lockCite], { controls: 'this output' }),
      st('broadcast', 'broadcast', 'Broadcast', reveal, S('broadcast', 'broadcast.direct', 'broadcast.direct'),
        committed ? [form === 'pkh' ? 'solver-types' : 'bip141-wpkh', 'bip341-weak', 'bip360-exp'] : ['solver-p2pk'], { controls: 'this output, until confirmation' }),
      st('confirmed', 'recorded', 'Confirmed', committed ? 'The spend is recorded with its signature and the public key. The output is consumed; in this synthetic history the change went to a fresh key.' : 'The spend is recorded with its signature; the key was in the record already. The output is consumed; in this synthetic history the change went to a fresh key.',
        S('confirmed', 'recorded.direct', 'recorded.direct'), committed ? ['bip360-exp'] : ['solver-p2pk'], { controls: 'nothing in this history, unless a reorganization undoes the spend' }),
      st('reuse', 'later', 'Paid again', committed
        ? 'A second payment is sent to the same address. It is locked to a key that is already in the record: reuse gives up the concealment the hash provided.'
        : 'A second payment is sent to the same key. It is locked to a key that has been in the record since the first output.',
      S('reuse', 'recorded.direct', 'recorded.direct'), ['bip360-types'], { controls: 'the second payment' }),
    ],
  };
}

function btcMulti(id, name, short, summary, form) {
  const cite = form === 'sh' ? 'bip16' : 'bip141-wsh';
  const S = (s, body, sigs) => {
    const hidden = s === 'output' || s === 'signed';
    const at = s === 'key' ? 'held' : hidden ? 'recorded.committed' : s === 'broadcast' ? ['recorded.committed', 'broadcast.direct'] : 'recorded.direct';
    return { sks: 'held', pks: at, script: at, lock: s === 'key' ? 'held' : 'recorded.direct', body, sigs };
  };
  return {
    id, protocol: 'bitcoin', model: 'output', name, short, summary,
    items: [
      { id: 'sks', kind: 'private-key', name: 'Private keys A, B, C' },
      { id: 'pks', kind: 'public-key', scheme: ECDSA, name: 'Public keys A, B, C', committedIn: 'lock', bits: form === 'sh' ? '160' : '256', count: '3' },
      { id: 'script', kind: 'conditions', name: form === 'sh' ? 'Redeem script' : 'Witness script', committedIn: 'lock' },
      { id: 'lock', kind: 'conditions', also: 'identifier', name: 'Locking script with the script hash' },
      { id: 'body', kind: 'message', name: 'Spending transaction' },
      { id: 'sigs', kind: 'signature', name: 'Signatures by A and B', signer: 'pks' },
    ],
    stages: [
      st('keys', 'created', 'Keys and script', 'Three holders draw keys; the script requiring any two of them is written.', S('key', 'none', 'none'), [cite], { controls: 'nothing yet' }),
      st('output', 'shared', 'Output created', `A payment creates an output holding ${form === 'sh' ? 'HASH160' : 'SHA-256'} of the script. The script, and the three keys in it, are only committed to.`,
        S('output', 'none', 'none'), [cite, 'solver-types'], { controls: 'this output' }),
      st('signed', 'signed', 'Spend signed', 'Holders A and B sign.', S('signed', 'held', 'held'), [cite], { controls: 'this output' }),
      st('broadcast', 'broadcast', 'Broadcast', 'The spend reveals the script and with it all three public keys, including C\'s, which never signed; then the two signatures.',
        S('broadcast', 'broadcast.direct', 'broadcast.direct'), [cite, 'bip360-exp'], { controls: 'this output, until confirmation' }),
      st('confirmed', 'recorded', 'Confirmed', 'The script and all three keys are recorded. The output is consumed; the change went to a fresh script.',
        S('confirmed', 'recorded.direct', 'recorded.direct'), [cite], { controls: 'nothing in this history, unless a reorganization undoes the spend' }),
      st('reuse', 'later', 'Paid again', 'A second payment to the same address is locked to three keys already in the record.',
        S('reuse', 'recorded.direct', 'recorded.direct'), ['bip360-types'], { controls: 'the second payment' }),
    ],
  };
}

// ---- The Horizon: three threat models, defined before anything is said under them ----
export const THREATS = [
  { id: 'classical', name: 'Classical assumptions', short: 'Classical',
    defines: 'Today\'s working assumption: computing a private key from an elliptic-curve public key (the discrete logarithm problem) is infeasible, and so is finding an input for a given output of the hashes used here (SHA-256, Keccak-256, RIPEMD-160), including where an address keeps only 160 bits.',
    cites: ['bip341-dl', 'bip341-hash'] },
  { id: 'crqc', name: 'A hypothetical cryptographically relevant quantum computer', short: 'Hypothetical CRQC',
    defines: 'A machine able to run Shor\'s algorithm against 256-bit elliptic-curve keys. This is a hypothesis, not a forecast: nothing here says when, whether or at what cost one could exist, and nothing here is compromised.',
    cites: ['nist-vuln', 'nist-none', 'nist-unc'] },
  { id: 'pq', name: 'Post-quantum or hybrid authorization', short: 'Post-quantum paths',
    defines: 'Authorization by a signature whose security does not rest on elliptic-curve discrete logarithms (for example ML-DSA, FIPS 204), alone or beside a classical one. Shown as the paths each protocol offers or proposes, not as a configuration in use.',
    cites: ['nist-pq', 'nist-dual'] },
];

export const PQ_PATHS = {
  ethereum: { kind: 'conditional', cites: ['erc4337', 'erc1271', 'ql04-floor', 'ql04-hedge', 'eip7702-keep'],
    text: 'A contract account\'s own code decides which signatures it accepts, so it can check a post-quantum signature. That protects the account only if every path it accepts is post-quantum: a path that still accepts an ECDSA signature alone sets the floor. An account held by one key, delegated or not, keeps an ECDSA key with authority.' },
  bitcoin: { kind: 'open', cites: ['bip360-p2mr', 'bip360-exp'],
    text: 'No post-quantum signature is part of Bitcoin\'s rules in the pinned sources. BIP-360, a Draft, proposes P2MR (Taproot without the key path) against long-exposure attacks, and says protection against short exposure may require post-quantum signatures.' },
  solana: { kind: 'open', cites: ['sol-prec', 'sol-addr'],
    text: 'The pinned Solana sources describe Ed25519 accounts and verification programs for Ed25519, secp256k1 and secp256r1, none post-quantum. A program can implement other checks in its code; the pinned sources describe no post-quantum scheme.' },
};

// ---- Design review 1 (owner brief 2, item 6): "recorded" is not "irreversible". Confirmation and finality are
// protocol-specific; disclosure, once it has happened, is not withdrawn by any of them. ----
Object.assign(CITES, {
  'btc-reorg': { id: 'bitcoin/bitcoin:src/validation.cpp', at: '296-333, 3018, 3063, 3286-3293', says: 'Bitcoin Core follows the chain with the most work: it disconnects blocks that are no longer in that chain and passes their transactions back toward the mempool.' },
  'eth-final': { id: 'ethereum/consensus-specs:specs/phase0/beacon-chain.md', at: '1963-2002', says: 'The beacon chain justifies a checkpoint when its attestations carry at least two thirds of the total active balance (1978-1987), and finalizes an earlier justified checkpoint when the checkpoints after it are justified as its rules require (1989-2002).' },
  'eth-fc': { id: 'ethereum/consensus-specs:specs/phase0/fork-choice.md', at: '176-177', says: 'Fork choice only considers blocks that do not conflict with the highest known finalized checkpoint.' },
  'sol-commit': { id: 'solana-foundation/solana-com:apps/docs/content/docs/en/core/transactions/confirmation.mdx', at: '33-42', says: 'Solana\'s documentation: a processed block can still be skipped; a finalized block, certified by validators holding at least 80% of stake in one round or 60% in two, cannot be reversed; confirmed now means the same as finalized.' },
});

export const FINALITY = {
  bitcoin: { kind: 'published', cites: ['btc-reorg'],
    text: 'Recorded means included in a block of the chain with the most work. Bitcoin Core has no finalizing step: a node that sees a chain with more work disconnects the blocks that leave it and passes their transactions back toward the mempool. Each block built on top makes such a replacement need more work; no rule makes it impossible.' },
  ethereum: { kind: 'published', cites: ['eth-final', 'eth-fc'],
    text: 'Recorded means included in a block. The beacon chain first justifies checkpoints, when attestations carry at least two thirds of the active balance, and then finalizes earlier justified checkpoints once later ones are justified; fork choice never leaves a finalized checkpoint. A block not yet behind a finalized checkpoint can still be replaced by another fork.' },
  solana: { kind: 'published', cites: ['sol-commit'],
    text: 'Recorded means included in a block. Solana\'s documentation, as pinned, calls a processed block one that can still be skipped, and a finalized block, certified by validators holding at least 80% of stake in one round or 60% in two, one that cannot be reversed.' },
  disclosure: { kind: 'derived', cites: ['btc-reorg'],
    text: 'Finality concerns the ledger\'s state, not what has been seen. A transaction whose block is replaced has still been broadcast and written into a block once: anyone may have kept a copy, and Bitcoin Core passes it back toward the mempool. So in this model disclosure is never withdrawn, whatever later happens to the block.' },
};

// ---- D-4 (owner brief 3): genuine Bitcoin signatures over complete synthetic transactions. ----
Object.assign(CITES, {
  'core-sighash': { id: 'bitcoin/bitcoin:src/script/interpreter.cpp', at: '1260-1350, 1489-1576, 1610-1687', says: 'Bitcoin Core computes the legacy and witness version 0 signature hashes in SignatureHash (the legacy one through its signature serializer) and the Taproot one in SignatureHashSchnorr.' },
  'bip143-sighash': { id: 'bitcoin/bips:bip-0143.mediawiki', at: '28-38, 139-190', says: 'BIP-143 signs a double SHA-256 over the version, hashes of all outpoints, sequences and outputs, this outpoint, the script code, the amount spent, the sequence, the lock time and the hash type, with a worked P2WPKH example.' },
  'bip341-sighash': { id: 'bitcoin/bips:bip-0341.mediawiki', at: '89, 142-143', says: 'BIP-341 signs hash_TapSighash(0x00 || SigMsg): a message that commits to every input\'s amount and script, so a Taproot signature covers what is being spent.' },
  'bip342-sighash': { id: 'bitcoin/bips:bip-0342.mediawiki', at: '116-117', says: 'A script-path signature extends the message with the leaf hash, the key version and the code-separator position.' },
  'bip340-sign': { id: 'bitcoin/bips:bip-0340.mediawiki', at: '138', says: 'BIP-340 default signing: a nonce derived from the secret key, auxiliary randomness and the message; a 64-byte signature.' },
});

// ---- Owner brief 3: protocol facts are kept apart from proposed changes. Every citation carries the standing of its
// source, read from the source's own status header where it has one (all cited EIPs and ERCs: Final; all cited BIPs:
// Deployed, except BIP-360: Draft). The page labels a proposal wherever it is cited. ----
const STANDING = [
  [(c) => c.id.startsWith('bitcoin/bips:bip-0360'), { standing: 'proposal', status: 'Draft', label: 'Draft proposal, not in force' }],
  [(c, k) => k === 'bip141-comp', { standing: 'policy', status: 'Deployed', label: 'Relay and mining policy, not consensus' }],
  [(c) => c.id.startsWith('bitcoin/bips:'), { standing: 'protocol', status: 'Deployed', label: 'Deployed Bitcoin rule' }],
  [(c) => c.id.startsWith('ethereum/ERCs:') || c.id === 'ethereum/EIPs:EIPS/eip-712.md', { standing: 'application', status: 'Final', label: 'Final application standard, not a consensus rule' }],
  [(c) => c.id.startsWith('ethereum/EIPs:'), { standing: 'protocol', status: 'Final', label: 'Final Ethereum protocol change' }],
  [(c) => /^ethereum\/(execution-specs|consensus-specs|yellowpaper):/.test(c.id), { standing: 'protocol', status: 'specification', label: 'Ethereum protocol specification' }],
  [(c) => /^(bitcoin\/bitcoin|anza-xyz\/solana-sdk):/.test(c.id), { standing: 'implementation', status: 'reference implementation', label: 'Reference implementation' }],
  [(c) => c.id.startsWith('solana-foundation/solana-com:'), { standing: 'documentation', status: 'current documentation', label: 'Solana documentation, as pinned' }],
  [(c) => c.id.startsWith('ietf/'), { standing: 'standard', status: 'RFC', label: 'IETF RFC' }],
  [(c) => c.id.startsWith('nist/'), { standing: 'guidance', status: 'final', label: 'NIST guidance' }],
  [(c) => c.id.startsWith('walletwall-quantum-lab:'), { standing: 'research', status: 'merged research', label: 'WalletWall Quantum Lab research' }],
];
for (const [k, c] of Object.entries(CITES)) {
  const hit = STANDING.find(([test]) => test(c, k));
  if (!hit) throw new Error(`no standing for citation ${k}`);
  Object.assign(c, hit[1]);
}
