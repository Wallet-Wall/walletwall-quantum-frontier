# WALLETWALL-RATTLE-01 · public disclosure

**RESEARCH ONLY.** Keep the finite JavaScript regression checks. Revisit
Rattle if an independent native verdict becomes useful to a real consumer.
The AnTT experiment establishes a reusable lifecycle result. Neither a
Rattle build nor a browser proof was achieved.

[Audit and ranking](AUDIT.md) · [Behavioral spec](SPEC.md) ·
[Trust assessment](QUALIFICATION.md) · [Reproduction](TOOLCHAIN.md) ·
[Measured transcript](run.txt)

## What changed in assurance

For each public audience, availability is the strongest placement at that
audience or wider. **Retaining every previous audience's access is
equivalent to preserving each original placement at its own audience.**
The new placement may have moved. For instance, a disclosed direct item
can move entirely to the public record without reducing access. Checking
raw ranks for decreases would flag a false regression.

* **Machine checked in AnTT.** [Order proofs](Theorems.antt) show the
  [specification](specs/Lib.antt) is an upper bound and the least such
  bound. Setting the bound to 3 gives range preservation for valid ranks.
  They establish audience order, growth and both directions of the retention
  equivalence for arbitrary natural ranks. [Algorithm](Algorithm.antt)
  proves a left-to-right selection agrees with the right-associated spec.
  No theorem assumes the reported JS outputs. The 192 closed equalities
  check those outputs separately. No added axioms or holes.
* **Differentially tested.** [Node](compare.mjs) independently counts
  attained thresholds on raw placements and compares the actual Exposure
  module. All 512 subsets of nine possible placements, 511 reordered
  duplicate cases and 403 shipped item-stage entries matched. All 64
  normalized triples were tested for all three audiences. Of 4,096 ordered
  pairs, 2,100 had a public loss. Every affected audience matched the
  R7 diagnostic. Synthetic pairs isolate that diagnostic, ignoring unrelated
  rules. This covers representatives, not every string or permutation.
* **Empirical.** [Rust replay](replay.py) of the contract-stripped candidate
  body passed 192 assertions. Both the minimum and omitted-recorded variants
  failed assertions. The analogous AnTT mutations each failed specifically
  at correspondence with a counterexample under the unchanged spec.
* **Open.** [Rattle source](src/main.rt), [tactic](proofs/Lib.antt) and
  Bazel target are uncompiled candidates. Staging generated 192 calls.
  Parsing, contracts over MIR, totality, tactic success, negative verdicts,
  executable behavior and backend correspondence are all unconfirmed.
  The normalized inputs, grammar, masking, rank meanings, JS linkage,
  diagnostic parsing and presentation remain trusted or tested. This makes
  no cryptographic or quantum-readiness claim.

## Measurements

One x86-64 Linux Cloud run, two CPU quota, 8 GiB memory limit, 6.5 GiB
free after source extraction. Python 3.12.14, Node 24.22.3, Rust
1.99.0-nightly d453bdd8f. Linux peak RSS is per process or largest child,
not aggregate memory. Wall times include process startup.

| Step | Seconds | Peak KiB | Output |
|---|---:|---:|---|
| Offline Cargo build, including initial cache lock wait | 1129.53 | 5310824 | antt 104617240 bytes, antt-core 10954008 bytes |
| Node comparison and generation | 0.370 | 49868 | 192 queries |
| Fresh AnTT project | 2.050 | 103240 | 203 declarations, 0 holes, cache 2320461 bytes including dependencies |
| Slow kernel replay | 0.238 | 21724 | 1905 items in 11 modules |
| Minimum / missing recorded proof failures | 2.103 / 2.110 | 100284 / 98804 | exit 1 each |
| Rust baseline and two controls including generation | 0.886 | 101608 | baseline executable 4552032 bytes |

The checker uses “admitted” for successfully checked declarations. The count
includes four definitions, seven general theorems and 192 concrete checks.
The transcript normalizes temporary paths. Compare source hashes and outcomes
across runs, not timings, cache bytes or compiler binary sizes. An earlier
fresh baseline passed in 2.202 s with 0.259 s for the slow kernel.
The first assembly attempt failed on misplaced imports, fixed by placing
imports before declarations. No proposition was relaxed.

Both existing offline rebuild checks passed. Exposure passed 93 tests and
Living Exhibit passed 72. The latter checked 106 figures, 33 quotes, 17
datasets and 34 pinned files at Lab revision
`0ddd37e30bbe609eda1f59e5ac3a36816166e247`. All four dist checksums
passed. No browser or Claude session was exercised. No exhibit, workflow,
research pin or distributed byte changed. Added runtime bytes and required
subscription charges are zero. Compute and reviewer time still cost resources.

## Decision and next steps

The documented Rattle bootstrap calls for 32 GiB and about 10 GB disk.
Even normal use calls for 16 GiB. No full build was attempted under these
limits. Rattle time, RSS and artifact size are unknown. The measured
standalone build used reduced optimization and retained overflow checks.

The investment here is about 250 lines of model, proof, adapters and tests
for a small rule. No human-hour estimate was measured. Most maintenance is
in keeping the JS input grammar, extracted diagnostics and generated cases
aligned. The order proof adds a general argument that tests lack. On today's
finite domain the Node checks catch the same two classes of wrong answers
via the oracle, with far less tooling. No incorrect current disclosure result
was found. The audit's parser and stale-path findings came from inspection.

1. Address the parser and Ledger guidance separately. Keep the cheap finite
   suite available locally. Keep this directory outside CI and distribution.
2. If funding a native trial, reproduce on an isolated larger host using
   the pinned procedure. Require both negative verdicts, executable replay
   and independent review of elaborated statements before reconsidering.
3. Measure maintenance on a real policy change against plain Node and a
   maintained prover. Stop if reproducing the toolchain needs an internal
   fork or the proof cannot expose errors beyond simpler checks. Only then
   consider a second pilot on evidence transitions. Never run upstream
   proof tools on untrusted PRs.
