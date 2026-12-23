# Third-party notices

This repository is MIT-licensed (see `LICENSE`). It also contains the following material under its own terms.

## Fonts (exposure/fonts, embedded in exposure/dist/living-exposure.html)

Sora, Manrope and IBM Plex Mono, Latin subsets as base64 text, taken from WalletWall's Quantum Lab exhibit
(walletwall-quantum-lab `explore/fonts` at `765677ce`). Each is licensed under the SIL Open Font License 1.1; the
licence texts are in `exposure/fonts/OFL-Sora.txt`, `OFL-Manrope.txt` and `OFL-IBM-Plex-Mono.txt`.

## Excerpts from primary sources (exposure/research/excerpts.json)

Only the spans the tests and the build read are excerpted; every other source is referenced by commit, git blob id
and SHA-512 in `exposure/research/MANIFEST.json`, never copied. Each excerpt records its source, commit and licence.

- **BIP-173 and BIP-350** (bech32 and bech32m example vectors) and **BIP-340** (test vectors): BSD-2-Clause.
  BIP-173 by Pieter Wuille and Greg Maxwell; BIP-350 by Pieter Wuille; BIP-340 by Pieter Wuille, Jonas Nick and Tim
  Ruffing. Redistributed under the BSD 2-Clause License (text below).
- **BIP-341** (wallet test vectors, and one line naming the point H): BSD-3-Clause. By Pieter Wuille, Jonas Nick and
  Anthony Towns. Redistributed under the BSD 3-Clause License (text below).
- **BIP-143** (a worked example): placed in the public domain by its authors, Johnson Lau and Pieter Wuille.
- **Solana SDK** `address/src/lib.rs` (six lines of create_program_address tests): Apache License 2.0. The licence
  text, as published with the SDK at the pinned commit, is `exposure/licenses/Apache-2.0-solana-sdk.txt`.
- **RFC 8032** section 7.1, test 1: Copyright (c) 2017 IETF Trust and the persons identified as the document authors.
  All rights reserved. Code Components are licensed under the Revised BSD License; the document is subject to BCP 78
  and the IETF Trust's Legal Provisions Relating to IETF Documents.

## Fonts (recovery/fonts, embedded in recovery/dist/living-recovery.html)

The same Latin subsets of Sora, Manrope and IBM Plex Mono as base64 text, copied from `quantum-lab/fonts` in this
repository. Each is licensed under the SIL Open Font License 1.1; the licence texts are in
`recovery/fonts/OFL-Sora.txt`, `OFL-Manrope.txt` and `OFL-IBM-Plex-Mono.txt`.

## WalletWall code reused in recovery/

From its sibling exhibits in this repository, under the same licence: `compareDigests` (`src/integrity.js`), `jcs()`
(`tools/assemble.mjs`), the research cache and fetch tools (`tools/research-cache.mjs`, `tools/fetch-research.mjs`), the
local preview (`tools/serve.mjs`), the closed-network preload (`test/no-network-preload.mjs`), the design tokens and
controls (`src/style.css`), and the six evidence kinds' meanings.

## WalletWall code reused from elsewhere

- `exposure/src/record-crypto.js`: WalletWall's own code, from the WalletWall website (published here with the
  owner's approval; only its header comment was rewritten). Licensed with this repository.
- From the Living Exhibit (walletwall-quantum-lab, MIT, (c) 2026 WalletWall): `compareDigests` (`src/integrity.js`),
  `comboReduce` and `comboType` (`src/combo.js`), `jcs()` (`tools/build.mjs`), the board and the ripple
  (`src/app.js`), the design tokens and controls (`src/style.css`), and the six evidence kinds' meanings.

## BSD 2-Clause License

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the
following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following
   disclaimer.
2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following
   disclaimer in the documentation and/or other materials provided with the distribution.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES,
INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY,
WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

## BSD 3-Clause License

Redistribution and use in source and binary forms, with or without modification, are permitted provided that the
following conditions are met:

1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following
   disclaimer.
2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following
   disclaimer in the documentation and/or other materials provided with the distribution.
3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote
   products derived from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES,
INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY,
WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
