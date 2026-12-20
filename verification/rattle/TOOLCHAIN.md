# Reproducing the experiment

Use only reviewed local snapshots in a disposable x86-64 Linux VM without
secrets, production access, shared build caches or untrusted PR input. Fetch
public dependencies separately. Deny network during proof checks. Review
scripts, build rules and dependencies before execution. Do not install the
upstream agent instructions. Keep the source immutable during each check.
Discard the whole VM and caches between independent reproductions.

## Pin and inspect

Run from this directory. Use GNU tools, Bash, GCC, Python 3.12, Node 24
and rustup. Preserve all upstream symlinks. No service subscription is needed.

```sh
set -eu
PILOT=$PWD
ROOT=$(mktemp -d)
REV=3237c1496bb7566637d2bacf51c67d8c984d4e56
curl -fsSL "https://codeload.github.com/anthropics/rattle/tar.gz/$REV" -o "$ROOT/source.tgz"
(cd "$ROOT" && echo '84dc762c3df8a19256fd845984ef4472d4d2311d7f0cff5cce554be6d0e2750c516fd4f1945b20c954c8e5e2c787421ff7ef7b36ba61f6d5eded1dc075c16104  source.tgz' | sha512sum -c -)
tar -xzf "$ROOT/source.tgz" --strip-components=1 -C "$ROOT"
```

A regenerated GitHub archive can change compression. Investigate any mismatch
against the pinned Git tree before trusting it. This digest identifies the
download used here and supplies no independent author authentication.

## Standalone AnTT

```sh
cd "$ROOT/antt"
rustup toolchain install nightly-2026-08-15 --profile minimal
cargo fetch --locked
# Disconnect after preparation. Keep overflow checks from upstream Cargo.toml.
CARGO_PROFILE_RELEASE_LTO=off CARGO_PROFILE_RELEASE_CODEGEN_UNITS=16 \
  CARGO_PROFILE_RELEASE_OPT_LEVEL=1 cargo build --offline --locked --release -j2 -p antt -p antt-core
cd "$PILOT"
python3 check.py "$ROOT/antt"
rustup run nightly-2026-08-15 python3 replay.py rust
```

These profile changes reduce compiler pressure relative to the upstream
fat-LTO build (estimated 9 GiB). For the run here, Rust components were
checked against the nightly manifest, Cargo sources against all 21 lockfile
checksums and supplied via a local directory source. The build and proof
commands ran with a clean environment, private HOME and a seccomp filter
denying sockets and process inspection in the Cloud sandbox. This is process
isolation, with the host OS and filesystem still trusted.

`check.py` constructs a fresh project and cache per case. It concatenates
the same spec used by Rattle, the order theorems, a left-to-right AnTT
algorithm and generated equalities from Node. The only native extension is
nat. It invokes the main checker and rechecks the baseline cache with
antt-core's default slow kernel. No axioms are requested. Inspect the
diagnostics, including the negative controls. Changes to the toolchain or
diagnostic format require review. `node compare.mjs` runs just the JS checks.
The Rust replay removes the two totality attributes and postcondition, and
substitutes 192 assertions in main. It tests the body under Rust semantics.

## Rattle continuation · unexecuted

Use a **fresh** archive and host with AVX2, at least 32 GiB RAM and more than
10 GB free for bootstrap and build outputs. Upstream estimates four to six
hours on 12 cores, then 16 GiB for normal use. Install Bazelisk as bazel
(Bazel 9.3.1), Bash 4.4+, coreutils 8.31+, GCC and rustup. Stage dependencies
on an isolated build network. Keep the sibling x86-model and antt trees.

```sh
(cd "$ROOT/antt" && rustup target add x86_64-unknown-linux-musl)
(cd "$ROOT/rattle" && ./bootstrap.sh)
python3 "$PILOT/replay.py" stage "$ROOT/pilot"
cd "$ROOT/pilot"
bazel build //:disclosure
./bazel-bin/disclosure
```

The external module follows `rattle/tests/outside`. Use a new output root
for each trial. Require the whole-program verdict, review any assumptions,
check the executable exits zero and record wall time, peak RSS, sizes and
SHA-512. Inspect emitted obligations if automation fails. A development run,
a library-only pass, an unproved binary or a failure to parse is insufficient.
Repeat in two clean copies changing only the implementation, reversing both
comparisons or returning first unconditionally. Require failures on the
return contract itself. No Rattle results or cost estimates from this
procedure count as measurements until those steps run.

## Exhibit checks from repository root

```sh
(cd exposure && node tools/build.mjs --check && node --test "test/*.test.mjs")
(cd quantum-lab && node tools/fetch-research.mjs && node tools/build.mjs --check &&
 node --test test/qsim.test.mjs test/page.test.mjs test/ci-mode.test.mjs test/migration.test.mjs)
for dir in exposure quantum-lab; do (cd "$dir/dist" && sha512sum -c SHA512SUMS); done
```

The research fetch needs network once. It populates an ignored cache at the
existing pin. Live upstream head drift is outside this replay.
