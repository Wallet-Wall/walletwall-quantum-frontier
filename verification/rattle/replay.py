"""Generate native test inputs. A Rust replay is empirical only."""
from pathlib import Path
import subprocess
import sys
import tempfile

here = Path(__file__).resolve().parent
src = (here / 'src/main.rt').read_text()
sample = '    assert!(visible(1, 3, 2) == 3);'
contract = '    ensures { result ≡ specs.visible d b r }\n'
if src.count(sample) != 1 or src.count(contract) != 1:
    raise SystemExit('Review the adapter against the changed Rattle source')


def generate(work):
    subprocess.run(['node', here / 'compare.mjs', work], check=True)
    return src.replace(sample, (work / 'calls.rt').read_text().rstrip())


if sys.argv[1:] == ['rust']:
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        rust = generate(work).replace('#[total]\n', '').replace(contract, '')
        for name, body in [('baseline', rust), ('minimum', rust.replace(' > ', ' < ')),
                           ('omit-recorded', rust.replace('if first > r { first } else { r }', 'first'))]:
            file = work / 'main.rs'
            file.write_text(body)
            subprocess.run(['rustc', '--edition=2024', file, '-o', work / 'test'], check=True)
            p = subprocess.run([work / 'test'], capture_output=True, text=True)
            print(name, 'exit', p.returncode, 'binary bytes', (work / 'test').stat().st_size)
            if name == 'baseline':
                p.check_returncode()
            elif p.returncode != 101 or 'assertion failed: visible(' not in p.stderr:
                raise SystemExit('Expected an assertion failure')
            else:
                print(next(line for line in p.stderr.splitlines() if 'assertion failed:' in line))
elif len(sys.argv) == 3 and sys.argv[1] == 'stage':
    # Place the crate in a new external module beside a disposable rattle/ tree.
    dest = Path(sys.argv[2])
    dest.mkdir()
    for rel in ['BUILD.bazel', 'proofs/Lib.antt', 'specs/Lib.antt']:
        (dest / rel).parent.mkdir(exist_ok=True)
        (dest / rel).write_bytes((here / rel).read_bytes())
    (dest / 'src').mkdir()
    (dest / 'src/main.rt').write_text(generate(dest))
    (dest / 'MODULE.bazel').write_text(
        'bazel_dep(name = "rattle")\nlocal_path_override(module_name = "rattle", path = "../rattle")\n')
    (dest / '.bazelversion').write_text('9.3.1\n')
else:
    raise SystemExit('Use replay.py rust | replay.py stage NEW_DIRECTORY')
