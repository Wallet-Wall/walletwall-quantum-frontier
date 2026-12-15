# The Living Exhibit (quantum-lab/)

An interactive exhibit of Quantum Lab's merged, public research, built as one self-contained HTML page for Claude
Artifacts (and, if approved later, other surfaces). It presents existing results; it is not new research. Every figure
it shows is taken from a sealed evidence artifact or a research document of the Quantum Lab repository and is checked
against that source every time the page is built. Nothing here is a production-security claim, and nothing in it
concerns any real wallet, key or person.

> **Home.** This exhibit moved here from the `explore/` directory of
> [walletwall-quantum-lab](https://github.com/Wallet-Wall/walletwall-quantum-lab) (source revision
> `765677ce65c6630adcfefecce19e1711f6766f6c`, which includes every correction through Quantum Lab pull request 21). The
> research it presents stays in Quantum Lab, pinned to commit `0ddd37e30bbe609eda1f59e5ac3a36816166e247`. The page
> itself is unchanged by the move, byte for byte. [`MIGRATION.md`](MIGRATION.md) records what moved, what changed and
> how parity was proved.

## Three rooms and a ledger

| Room | Experience | Sources |
| --- | --- | --- |
| The bench | Grover's search on 2 to 4 qubits, computed exactly in the browser as signed amplitudes and as one arrow turning between "others" and "marked", beside the lab's sealed QL-01 runs with and without synthetic noise; the CHSH control with its measurement directions; the QL-02 surface-code model as a conditional "what would the computation need" instrument | `evidence/ql-foundation-01`, `evidence/ql-foundation-01-r1`, `research/interpretations/` |
| The margin | The eight authorization profiles of QL-04 as an elevation: one course per part, one brick for every 32 classical bits, the binding course in brick red and the floor as a dimensioned datum; NIST's depth-limited reference figures; the model's open questions | `evidence/security-margins-01`, `research/SECURITY-MARGINS-01.md` |
| The verifier | The proposed 371-byte authorization message byte by byte; measured ML-DSA verification gas laid as one course up to the EIP-7825 cap, the verification that did not fit drawn across it; what independent verifiers agree on, and the limits of that agreement | `evidence/verifier-economics-01`, `research/AUTHORIZATION-MESSAGE-1.md`, `research/evm-mldsa-conformance-01-results.md`, `research/crypto-resilience-01-results.md` |
| The ledger | Every figure with its kind and source; the sealed packages' manifest identities; queued research; an in-browser SHA-512 comparison, byte by byte, of the data the page carries with the digest embedded in it, and a separate demonstration of what one changed byte does | all of the above |

(The paths in the Sources column are paths in the Quantum Lab repository, at the pinned commit.)

Every figure carries one of six kinds: measured, simulated, published, derived, conditional, open (an unresolved
question), each with its own brick mark beside its word (`DESIGN.md` lists them). Every figure is a button that opens its source: file and line, or sealed artifact and JSON pointer, the raw
value and the evidence package's manifest identity. Method notes, caveats and large tables are folded behind
summaries, so each room opens on its instrument.

## Build and verify

Node.js 24 and git, no other dependencies, from the repository root. There are two stages, and only the first uses the
network:

```text
node quantum-lab/tools/fetch-research.mjs                      prepare the research cache (the one step that uses the network)
node quantum-lab/tools/fetch-research.mjs --head               the same, and also fetch Quantum Lab's main, only to report later research

node quantum-lab/tools/build.mjs                               verify every claim, then write quantum-lab/dist/ and quantum-lab/PROVENANCE.md
node quantum-lab/tools/build.mjs --check                       verify every claim and compare with the committed files (no writes)
node quantum-lab/tools/build.mjs --research-commit             print the pinned research commit
node --test --test-reporter=tap quantum-lab/test/qsim.test.mjs quantum-lab/test/page.test.mjs quantum-lab/test/ci-mode.test.mjs quantum-lab/test/migration.test.mjs
```

`page.test.mjs` imports `ui.test.mjs`, the tests of the page's interactions, so the command above runs them too.
`migration.test.mjs` also reads the repository's `LICENSE`, `README.md` and workflow file; the other test files need only
this folder and the research cache.

**The exhibit presents one research commit, and is verified against exactly that commit.** The commit is named in
`claims/registry.mjs`. The build reads every cited research file at that commit from the research cache's git objects
(`git cat-file`, offline), requires the bytes to equal their SHA-512 pins in `claims/pins.json` (which record the same
commit), re-verifies every figure, quote and table row against them, and requires the committed `quantum-lab/dist/`
and `PROVENANCE.md` to be exactly what those bytes produce. A committed bundle is never trusted on its own: a changed
figure with regenerated checksums and page is refused. The build also refuses typed numerals, non-ASCII bytes and any
external load.

**The research is in another repository, so it is fetched into a research cache.** This repository's Git objects use
the SHA-256 format and Quantum Lab's use SHA-1, so the pinned commit cannot be stored here. `tools/fetch-research.mjs`
fetches it, by its exact id and at depth one, from `Wallet-Wall/walletwall-quantum-lab` into a separate bare SHA-1
repository (`quantum-lab/.research/`, never committed; `QL_RESEARCH_GIT_DIR` names another location). The build, the
simulator tests and the provenance controls read that cache with read-only git plumbing (`git cat-file`, `git rev-parse`)
and nothing else. The fetch tool
refuses any registry that presents research of another repository. If the cache, the pinned commit or one of its files
is missing, the build refuses with exit code 2 and names the fetch command; the build itself never uses the network, and
CI runs it with git transports disabled.

**Research changes stay independent of exhibit changes.** Later changes to research files in Quantum Lab never enter the
check; when the cache also holds Quantum Lab's main (`fetch-research.mjs --head`), the build reports them. Presenting newer research is a deliberate exhibit change: name the new
commit in `claims/registry.mjs`, run `--pin`, rebuild and review.

## Layout

```text
quantum-lab/src/          page template, rooms, styles, the exact simulator (qsim.js) and the page script (app.js), whose
                          first section, LXUI, is the pure logic of the interactions and is loaded by the tests
quantum-lab/claims/       registry.mjs: every figure, quote, dataset and table with its source; pins.json
quantum-lab/tools/        build.mjs: verification against the pinned research commit and the single-file build;
                          research-cache.mjs: where the research lives and how it is read; fetch-research.mjs: the one
                          step that uses the network
quantum-lab/test/         the simulator against the sealed QL-01 artifact; page and bundle invariants; the interactions
                          (ui.test.mjs); provenance controls (ci-mode.test.mjs); controls for the exhibit's home
                          (migration.test.mjs)
quantum-lab/fonts/        Sora, Manrope and IBM Plex Mono (Latin subsets) as base64 text, with their SIL OFL 1.1 licences
quantum-lab/dist/         the built page, its data bundle and SHA512SUMS (committed, so the page never depends on Claude)
quantum-lab/PROVENANCE.md generated provenance matrix
quantum-lab/DESIGN.md     visual and interaction direction (as it was at the move)
quantum-lab/READINESS.md  publication-readiness checklist (as it was at the move)
quantum-lab/MIGRATION.md  what moved from Quantum Lab, what changed, and the parity record
```

## The data bundle

`dist/exhibit-data.json` is the page's data: JCS-WW canonical text (RFC 8785 with JSON numbers refused, as in the
lab's artifact contract), written without a final LF so that its SHA-512 equals the digest the page recomputes in the
browser. It is a presentation bundle of this exhibit, not a lab research artifact: it defines no commitment tag and
is not a WWIP manifest. The digest the page compares against travels inside the page, so agreement shows only that the
data and the digest it carries correspond; `dist/SHA512SUMS` in a trusted copy of the repository is the independent check.

The built page still names the Quantum Lab repository's `explore/` directory as its source and as the home of
`dist/SHA512SUMS`. Its wording is deliberately unchanged by the move, so that the page stays byte-identical to the one
already reviewed; it is correct for as long as `explore/` remains in Quantum Lab. Correcting it is a content change that
belongs with the decision to retire `explore/` and republish (see `MIGRATION.md`).

## Publishing (owner decisions)

The page is published as a Claude artifact from `dist/quantum-lab-exhibit.html`. Sharing it, listing it, deploying it to
the WalletWall website or packaging it for other assistants are separate decisions for the owner; see `READINESS.md`.
Moving the source to this repository publishes nothing and changes no artifact.

## Licence

MIT, as the rest of this repository (`../LICENSE`, "Copyright (c) 2026 WalletWall", the same licence and holder as in
Quantum Lab). The three typefaces are used under the SIL Open Font License 1.1; each licence text, with its copyright
holder, is in `fonts/OFL-*.txt` and travels with the font data.
