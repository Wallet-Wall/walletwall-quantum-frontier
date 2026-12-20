# What a verdict would mean

All upstream paths refer to [Anthropic Rattle at 3237c14](https://github.com/anthropics/rattle/tree/3237c1496bb7566637d2bacf51c67d8c984d4e56).
The release calls itself unaudited, unmaintained and closed to contributions.
Neither its goals nor performance anecdotes are WalletWall measurements.

| Layer | Evidence available | What remains trusted or outside scope |
|---|---|---|
| AnTT | Predicative Cartesian cubical type theory. Fast kernel checks elaborated terms. The slow kernel can check the same artifacts separately. | Intended meaning, elaboration, native naturals, Rust and dependencies, serialization and cache. Slow kernel rules have a reported model result with unpublished proof. Both checks share infrastructure. |
| Rattle source | Contracts and generated obligations over MIR. Total functions must terminate without panic under stated assumptions. The proof generator and borrow checker output face checking. | No formal surface semantics. Lowering, contract interpretation, standard library contracts, logic definitions and statement selection matter. Wrong method selection and pattern binding can verify the wrong claim. |
| Backend | For fault-free verified programs without foreign code, IsCompiledFrom relates fair modeled process runs to fair MIR runs, preserving observable system calls apart from runtime operations and subject to termination exceptions. | Driver, bootstrap, AnTT and musl linkage, compiler executable and build tools. Stage 4/5 equality checks self-reproduction. It cannot establish compiler binary correctness. Foreign contracts become axioms and lose the executable theorem. |
| Machine | Modeled x86-64-v3 and Linux process, with scheduling and syscall assumptions. | Model fidelity, kernel behavior, startup descriptors, external interference, signals, debugger, special files and resource limits. Even immediate stack exhaustion can satisfy the theorem. No timing, side-channel, physical output or general liveness claim. |
| Exhibit | Separate finite Node observations of the deployed source functions. | No translation theorem to JS, engine, HTML, DOM, uploaded Artifact, evidence truth, security or readiness. |

## Review notes and navigation

* Read the [language guide](https://github.com/anthropics/rattle/blob/3237c1496bb7566637d2bacf51c67d8c984d4e56/rattle/docs/GUIDE.md)
  with `rattle/README.md`, `bootstrap/README.md`,
  `compiler/backend/refinement/README.md`, `docs/THREAT_MODEL.md` and
  `docs/THREAT_MODEL_DETAILS.md` under rattle. See the processor and
  Linux assumptions in `x86-model/{x86,x86-user}/docs/CLAIM.md`.
  Resource failure, missed machine executions, stale caches, inferred
  axioms, changing inputs mid-build, unlinked modules and frontend defects
  limit reliance. Optimized output can vary. Keep proof outputs outside dist.
* The official `skills/{rattle,antt}/SKILL.md` are reference text.
  The separate/a example uses a generated branch record to prove maximum.
  Here the candidate relies on the standard auto tactic. If it leaves goals,
  read the exact generated records before writing a branch proof.
  `antt/README.md`, `docs/primer.md`, `docs/overview.md` and
  `docs/core-checker.md` under antt explain controlled unfolding,
  arithmetic, rechecking and trust. The standalone experiment can check
  a specification even without the compiler that generates MIR obligations.
* Root LICENSE is Apache-2.0. NOTICE points to component notices including
  separate third-party and port licenses. No toolchain code, binaries,
  upstream skills or libraries are distributed here. Review all notices
  before redistributing a compiler image.

## Alternatives and adoption threshold

The existing deterministic checks establish source-to-output agreement on
the real exhibits. They detect changed bytes, stale research references and
broken interactions a detached proof misses. A small finite test over all
current ranks already covers the normalized input space. The extra value of
a theorem is reasoning over arbitrary ranks and justifying a different
lifecycle decision rule, including future extensions.

For more extensive algebra, try Lean 4 with a maintained library. For
imperative contracts and automatic arithmetic, compare Dafny. For lifecycle
state exploration, consider bounded model checking with explicit bounds.
All require a bridge to JavaScript. None was benchmarked here. Rattle's
distinctive executable guarantee would matter most if a component actually
ran its native output. That is a poor fit for offline HTML.

Quantum Lab could reuse the decision method for explicit provenance
transformations after researchers define allowed transitions. Vault could
evaluate a separately specified policy order against synthetic conformance
vectors. Neither inherits these results. No access to operational data,
deployment or cross-repository write is required.
