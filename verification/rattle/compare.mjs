// Use the same modules as the page. No DOM, network or cryptographic operations.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { effective, parseState, checkModel } from '../../exposure/src/model.js';
import * as data from '../../exposure/src/model-data.js';

const audiences = ['disclosed', 'broadcast', 'recorded'];
const forms = [null, 'committed', 'recoverable', 'direct'];
const atoms = audiences.flatMap(a => forms.slice(1).map(f => a + '.' + f));
const states = new Map();
let live = 0;
function inspect(raw) {
  const values = Array.isArray(raw) ? raw : [raw];
  assert.ok(values.length && (['none', 'void', 'held'].includes(raw) ||
    values.every(v => atoms.includes(v))), 'outside the placement grammar');
  const state = parseState(raw);
  const at = audiences.map(a => forms.findLastIndex((f, i) =>
    !i || values.includes(a + '.' + f)));
  const result = effective(state);
  const out = audiences.map(a => forms.indexOf(result[a]));
  // Independent threshold oracle. Each answer counts attained thresholds.
  const expected = audiences.map((_, i) => [1, 2, 3].filter(t =>
    at.slice(i).some(rank => rank >= t)).length);
  assert.deepEqual(out, expected);
  const key = at.join('');
  if (!states.has(key)) states.set(key, { at, out, raw });
  else assert.deepEqual(out, states.get(key).out);
}
for (let mask = 0; mask < 512; mask++) {
  const list = atoms.filter((_, i) => mask & (1 << i));
  inspect(list.length ? list : 'held');
  if (list.length) inspect([...list].reverse().concat(list));
}
for (const cfg of data.CONFIGS) for (const stage of cfg.stages) for (const item of cfg.items) {
  inspect(stage.states[item.id]);
  live++;
}
assert.equal(states.size, 64);
assert.throws(() => parseState('recorded.unknown'), RangeError);
assert.throws(() => parseState('held.direct'), RangeError);
assert.deepEqual(checkModel(data), []);

let rejected = 0;
const checks = [], calls = [];
for (const old of states.values()) {
  const { at, out } = old;
  for (let i = 0; i < 3; i++) {
    const args = at.map((v, j) => j < i ? 0 : v);
    const name = 'case_' + at.join('') + '_' + i;
    checks.push(name + ' : scan ' + args.join(' ') + ' ≡ ' + out[i], name + ' = refl');
    calls.push('    assert!(visible(' + args.join(', ') + ') == ' + out[i] + ');');
  }
  for (const next of states.values()) {
    // Isolate the public R7 diagnostic. Synthetic placements need not satisfy R1–R6.
    const stages = [old, next].map(({raw}, i) => ({
      id: String(i), milestone: 'created', cites: ['sample'], states: { sample: raw }
    }));
    const cfg = { id: 'pair', items: [{id: 'sample'}], stages };
    const violations = checkModel({...data, CONFIGS: [cfg], CITES: {sample: true}});
    const got = violations.filter(x => x.includes('less available')).map(x => x.split(' at ')[1].split(' ')[0]);
    // Retention theorem on original placements, including implied narrower losses.
    const want = audiences.filter((_, i) => at.slice(i).some(v => v > next.out[i]));
    assert.deepEqual(got, want);
    if (want.length) rejected++;
  }
}
console.log({ subsets: 512, reorderedWithDuplicates: 511, live, normalized: states.size,
  transitions: states.size ** 2, rejected, queries: calls.length });
if (process.argv[2]) {
  writeFileSync(process.argv[2] + '/Cases.antt', checks.join('\n') + '\n');
  writeFileSync(process.argv[2] + '/calls.rt', calls.join('\n') + '\n');
}
