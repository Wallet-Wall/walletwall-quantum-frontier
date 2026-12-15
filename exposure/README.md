# The Living Exposure

**WalletWall | Exposure** is an interactive research exhibit:

> Sign the transaction. Follow the key. Trace the exposure.

It follows a signing key on Ethereum, Bitcoin and Solana from the holder's device into the chain's public record. At each stage it shows what about the key can be observed and what stays private. It then asks what that would mean under three conditional threat models: classical attackers, a hypothetical quantum computer, and post-quantum or hybrid schemes.

The exhibit is one self-contained HTML page, `dist/living-exposure.html`. It loads nothing from the network, stores nothing and has no backend.

## Synthetic material only

- **Synthetic wallets, transactions and identities only.** Every key, address and transaction was made for this page from a public label, on test networks. The exhibit has:
  - no wallet-address lookup;
  - no targeting of real wallets;
  - no blockchain surveillance;
  - no recovery of private keys belonging to real identities;
  - no live attack simulation;
  - no collection of user secrets.
- **The demonstration keys are publicly known.** The page and `tools/sign.mjs` derive each one from a printed label, so anyone can recompute it. These keys and their addresses **must never hold funds**. Anything sent to them can be taken by anyone. In the page, the private keys are collapsed by default and marked as demonstration keys.
- Signing happens only at build time, in `tools/sign.mjs`. The page itself never signs: it hashes, recovers and verifies public data.

## The four instruments

| | Instrument | What it does |
|---|---|---|
| I | Lifecycle | A cross-section through the strata. A key or value can be:<br>• held by the holder;<br>• disclosed off-chain to recipients;<br>• broadcast to the network;<br>• recorded by the chain.<br><br>Each item is placed in one of five forms:<br>• **direct**: visible as is;<br>• **recoverable**: computable from public data, such as an ECDSA public key from a signature;<br>• **committed**: concealed behind a hash or tweak;<br>• **no known key**: a key may exist, but nobody is known to hold it;<br>• **no key exists**: for example, a Solana program-derived address, which is off the curve. |
| II | Anatomy | Inspectable fields, each with a live computation in the page:<br>• Ethereum: public-key recovery from the signature.<br>• Bitcoin: HASH160 and script hashes; sighash and signature verification for every output type.<br>• Taproot: tweak and verification.<br>• Solana: Ed25519 verification; PDA derivation. |
| III | Exposure | A matrix of evidence states across configurations and milestones. It is not a score. |
| IV | Horizon | Conditional threat models. They carry no dates, probabilities, thresholds or guarantees. NIST's transition guidance is cited as policy, without dates, never as a threat estimate. Each explanation declares what it asserts about each item, and the build refuses any that asserts visibility, recoverability, authority or exposure beyond the selected stage. |

Thirteen configurations: on Ethereum, the EOA transaction, signed message, ERC-4337 account and EIP-7702 authorization; on Bitcoin, P2PK, P2PKH, P2SH multisig, P2WPKH, P2WSH multisig, P2TR key path and P2TR script path; on Solana, the wallet signature and the program-derived address. Passkey accounts, Safe multi-owner accounts and hypothetical BIP-360 configurations are future expansion.

## Evidence and sources

- The ledger uses the six evidence kinds of WalletWall's Living Exhibit. Their meanings are quoted verbatim, and `test/integrity.test.mjs` pins them by hash. Each kind also has a line on what it means here.
- Every stage cites the sources that establish its states. `research/MANIFEST.json` pins 55 primary sources by commit, git blob id and SHA-512, with each source's licence and its standing:
  - protocol;
  - policy;
  - application standard;
  - implementation;
  - documentation;
  - guidance;
  - research;
  - proposal.

  The build refuses any citation that is not pinned.
- Protocol facts and proposed changes are kept apart. **BIP-360 is the only proposal cited, and it is a Draft.** Every cited EIP and ERC is Final, and every other cited BIP is deployed.
- Full source texts are **not** committed: several are GPL-3.0 or CC-BY-SA-4.0 licensed. To fetch and verify them, run `node tools/fetch-sources.mjs`; it needs the `gh` CLI. Use `--verify` to re-hash copies you already have.
- The tests and the build read only `research/excerpts.json`, which holds short excerpts under each source's own licence (see `THIRD-PARTY-NOTICES.md`). Each excerpt is regenerated from the pinned files by `node tools/make-excerpts.mjs --verify`.
- The official vectors are reproduced at build time, and the build fails if any one is not:
  - BIP-340: 19/19 vectors;
  - BIP-341: 7/7 tweaks and 7/7 key-path signatures;
  - RFC 8032: test 1;
  - Solana PDA vectors: 4/4.

  The tests also check the BIP-143 worked example, and they verify every synthetic spend's signature against its sighash.
- The page's integrity check compares the SHA-512 of its embedded research bundle with the digest the page records. Agreement shows only that the bundle matches that recorded digest. It is not a signature and proves nothing about who wrote the bundle.

## Limits the page states

The page's ledger lists its limits. Among them:

- **Broadcast is route-specific.** Who sees a transaction before confirmation depends on its route:
  - an Ethereum transaction can go privately to a block builder;
  - an ERC-4337 operation can go to one bundler or to a shared pool.

  Relay policy and waiting time are not modelled.
- **One EVM chain is modelled.** The same Ethereum key and address are valid on every EVM chain, so a signature on any of them makes the key recoverable.
- **Confirmation is not universal finality.** Finality is shown per protocol:
  - Bitcoin blocks can be reorganized;
  - Ethereum finalizes by checkpoint;
  - Solana distinguishes processed from finalized commitment.

  The model's rule that disclosure only grows is about information, not about the ledger: a transaction that is reorganized away may already have been seen.
- **The Bitcoin spends are partial.** They are complete synthetic transactions with genuine signatures, but their funding transactions are not modelled, and none was broadcast.
- **Several setups are not modelled:** keys reused across protocols, extended public keys, payment channels and privacy protocols.
- **The cryptography is for public data and teaching only.** It is not constant-time and must never be used for secrets.
- **Untested environments:** no screen reader, Safari or signed-in artifact runtime has checked the page. WebKit was checked through Playwright, which is not Safari.

## Build and verify

The build and tests need Node.js 24 (CI pins 24.16.0) and no dependencies.

```sh
cd exposure
node tools/build.mjs --check                              # rebuild in memory; fail unless dist/ is byte-identical
TZ=UTC node --test --test-reporter=tap "test/*.test.mjs"  # vectors, model rules, protocol expectations, controls
node tools/build.mjs                                      # write dist/ (deterministic: no clock, randomness or network)
node tools/serve.mjs                                      # view on http://127.0.0.1:5393/ (loopback, for WebCrypto)
```

CI (`.github/workflows/exposure.yml`) runs the first two commands on every change under `exposure/`.

`tools/xcheck.mjs` is the cross-browser check. It runs Chromium, Firefox and WebKit at phone to desktop widths, with and without reduced motion. It is not part of CI because it needs installed browsers. To run it locally:

```sh
PLAYWRIGHT_CORE=<path to playwright-core> node tools/xcheck.mjs
```

## Layout

```
src/        the page: HTML, CSS, research data (model-data, fields-data), model, checks, view, app
            record-crypto.js   WalletWall website module (Keccak, RLP, secp256k1 recovery), code unchanged
            exposure-crypto.js SHA-256, RIPEMD-160, secp256k1 points, Taproot, bech32/m, base58, Ed25519, PDA, Bitcoin sighash
test/       node:test suites (TAP)
tools/      build, fixtures, build-time signer, excerpts, source fetcher, loopback server, cross-browser check
research/   MANIFEST.json (pinned sources), excerpts.json (licensed excerpts)
fonts/      Sora, Manrope and IBM Plex Mono subsets (SIL OFL 1.1), from the Living Exhibit
licenses/   licence texts for excerpted sources
dist/       the built page, its research bundle, SHA512SUMS
```
