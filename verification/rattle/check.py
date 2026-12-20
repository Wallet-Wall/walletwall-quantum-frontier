"""Run only on reviewed local inputs, inside a disposable offline environment."""
import json
import os
from pathlib import Path
import hashlib
import subprocess
import sys
import tempfile
import time

here = Path(__file__).resolve().parent
antt = Path(sys.argv[1]).resolve()
bin_dir = antt / 'target/release'


def run(cmd, cwd, cache, negative=False):
    start = time.monotonic()
    process = subprocess.Popen(cmd, cwd=cwd, env=dict(os.environ, ANTT_CACHE_DIR=str(cache)),
                               stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    output = process.stdout.read()
    _, status, usage = os.wait4(process.pid, 0)
    process.returncode = os.waitstatus_to_exitcode(status)
    print(f'{cmd[0]} exit={process.returncode} wall={time.monotonic()-start:.3f}s '
          f'peak={usage.ru_maxrss} KiB', flush=True)
    if negative:
        print(output.split("  (to paste")[0].rstrip())
        if process.returncode != 1 or 'NoProofFound: in `correspondence`' not in output or 'goal fails' not in output:
            raise SystemExit('Expected a proof failure in correspondence. Inspect the diagnostics.')
    else:
        print(output)
        if process.returncode:
            raise SystemExit(process.returncode)


spec = (here / 'specs/Lib.antt').read_text()
theorems = (here / 'Theorems.antt').read_text()
algorithm = (here / 'Algorithm.antt').read_text()
for label, model in [('baseline', algorithm),
                     ('minimum', algorithm.replace(') y x', ') x y')),
                     ('omit-recorded', algorithm.replace('pick (pick d b) r', 'pick d b'))]:
    print(label, flush=True)
    with tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        cache = work / 'cache'
        cache.mkdir()
        (work / 'src').mkdir()
        (work / 'antt-project.json').write_text(json.dumps({
            'name': 'disclosure', 'native-extensions': ['nat'],
            'mounts': {'std': str(antt / 'lib'), 'native': str(antt / 'lib/native')}}))
        source = '\n'.join([spec, theorems, model])
        if label == 'baseline':
            run(['node', here / 'compare.mjs', work], work, cache)
            source += '\n' + (work / 'Cases.antt').read_text()
        elif model == algorithm:
            raise SystemExit('Mutation failed to apply')
        print('project source SHA-512', hashlib.sha512(source.encode()).hexdigest())
        (work / 'src/Lib.antt').write_text(source)
        run([bin_dir / 'antt', 'check', 'src'], work, cache, label != 'baseline')
        if label == 'baseline':
            print('cache bytes', sum(p.stat().st_size for p in cache.rglob('*') if p.is_file()))
            run([bin_dir / 'antt-core', '--allow-native-ext', 'nat', cache], work, cache)
