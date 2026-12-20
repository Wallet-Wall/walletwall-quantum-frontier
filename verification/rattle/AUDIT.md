# WALLETWALL-RATTLE-01 · opportunity audit

Baseline `a0156a4f25168e81fa03796b91d4073ff06a87b54aa9be3b48e3bd8f9efbc1b4`.
The inventory covers all 87 tracked files. Generated bundles and font payloads
are build inputs or outputs, with byte checks on distribution, not a font
audit. This is a review of exhibit semantics, not a revalidation of research,
third-party sources or cryptographic implementations.

## Decision matrix

Scores are judgments from 1 to 5, higher is better. I = correctness impact,
G = gain over existing checks, U = reuse, R = independent reproducibility,
F = feasible in a bounded model, M = ease of maintenance, E = educational
value. Rank by 2I + 2G + U + R + F + M + E. Feasibility assumes access to
a suitable host. Ties favor lower maintenance.

| Opportunity | I | G | U | R | F | M | E | Score |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Public audience closure and R7 |5|4|4|5|5|4|5|41|
| Claim promotion across evidence transformations |5|4|5|4|3|2|4|36|
| Authorization layout coverage |4|2|4|5|5|4|4|34|
| Horizon assertion permissions |5|3|3|4|3|2|5|33|
| Ledger byte comparison |3|1|4|5|5|5|3|30|
| Batch capacity and gas drawing |3|2|3|5|4|3|4|29|
| Simulator and graphics |3|2|2|3|2|1|5|23|

### Living Exposure

* `exposure/tools/build.mjs` checks deterministic fixtures, vectors, model and
  protocol expectations, then assembles data, scripts, styles and inline
  fonts. The manifest and excerpts record primary sources. Fetch, excerpt,
  fixture, signing, cross-check and serving tools are separate from the
  runtime. Existing Bitcoin, crypto, fixture and integrity tests protect
  byte-level conventions with stronger integration coverage than a detached
  arithmetic proof could provide. Keep those tests.
* `model-data.js` supplies lifecycle facts. `model.js` projects availability,
  checks R1–R7, and builds and checks Horizon explanations. Existing controls
  include withdrawal of a recorded key. A universal characterization of
  retention gives a second way to decide which stage changes are valid.
  Example with one direct placement moved from disclosed to recorded:
  raw rank falls at disclosed while every audience retains access. Requiring
  pointwise growth of raw placements would reject it incorrectly.
* The readings of “visible”, “recoverable” and “committed” must remain distinct.
  The strongest-form answer alone cannot replace `widest` or `concepts`.
  Horizon permissions are a separate candidate beyond the shortlist. A
  typed claim-to-state relation could constrain generation, but would leave
  prose interpretation and conditional wording to review. Current sentence
  controls, threat enumeration, expectations and view tests cover actual text.
* `fields-data.js`, `checks.js`, the two crypto modules, combo controls,
  view reducer, DOM, styles and page template consume the same model through
  different paths. A pure projection proof does not cover those paths.
  Keep interaction, focus, motion and browser checks.
* **Input boundary found.** On the baseline, `parseState([])` produces an
  empty placed state, `recorded.direct.extra` loses its suffix and
  `toString.direct` passes inherited-property membership. This matters to
  future authoring. All 403 current item-stage entries passed the stricter
  grammar in compare.mjs. Prefer explicit own-key and exact-component checks
  in a separate change with negative controls.

### Living Exhibit

* The offline build reads pinned Git objects, checks SHA-512 pins,
  package identities, pointers, displays and quotes, then generates the
  provenance ledger, bundle and page. The claim registry distinguishes six
  classes. Figure class membership is explicit in `fromSources`, while
  dataset and table classes are copied there. Add uniform ID, class and
  reference checks before considering a proof. Pinning a value cannot decide
  whether the author labeled it correctly. A reusable rule against upgrading
  evidence by transformation needs an agreed policy first.
* `quantum-lab/src/app.js` draws AM1 from 15 table rows spanning bytes
  0–370. The grid iterates widths while the text reads offsets. Assert
  contiguous offsets, positive widths, unique names and final length on each
  build. This page illustrates a proposed layout. It supplies no general
  authorization encoder for which to prove round-trip or injectivity.
* The verifier reads accepted counts and over-cap outcomes from VE01.
  The last estimate increment extrapolates a drawing width. It does not
  predict a measured cost. Existing span tests check the cap and overflow.
  Check contiguous k, safe integers and positive deltas before drawing.
  A proof about integer division would miss the actual data dependency.
* `compareDigests` requires two canonical lower-case hex strings of length
  128 in normal use. It compares 64 two-character slices, counts equal
  bytes and agrees exactly at 64. Existing UI tests cover malformed
  inputs and verdict semantics. A simple independent byte-array oracle
  and single-position changes are cheaper than proving a second parser.
  The success message and its regression test still direct readers to
  `explore/dist/SHA512SUMS`. The Frontier path is
  `quantum-lab/dist/SHA512SUMS`. Correct the copy and expectation together
  in a separate exhibit rebuild. Embedded agreement cannot authenticate a page.
* `qsim.js` and room scripts separate state evolution, analytic comparisons,
  and presentation. Sealed examples, normalization and UI tests exercise
  actual JS numbers. Exact-real identities would leave floating-point,
  scheduling, accessibility and layout gaps. Retain tolerance-based tests,
  the readiness browser matrix and migration/offline controls.

Both workflows use path filters and pin Node 24.16.0. No verification
directory is imported, bundled or run by a workflow. The research revision,
third-party notices, distribution hashes and Artifact delivery stay unchanged.
