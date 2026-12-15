// Owner brief 3: the Living Exhibit's selector (its combobox logic, reused verbatim) and collapsed demonstration keys.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comboReduce, comboType } from '../src/combo.js';
import * as MD from '../src/model-data.js';
import { FIELDS } from '../src/fields-data.js';
import { configById } from '../src/model.js';
import { renderFieldDetail, renderFieldList } from '../src/view.js';
import { buildFixtures } from '../tools/fixtures.mjs';

const k = (key, extra = {}) => ({ key, ...extra });
test('combobox: opening, moving, committing, cancelling, tabbing away', () => {
  let s = { open: false, sel: 1, act: 1, count: 4 };
  let r = comboReduce(s, k('ArrowDown'));
  assert.deepEqual([r.state.open, r.state.act, r.commit, r.handled], [true, 1, false, true], 'ArrowDown opens on the selection');
  s = r.state;
  s = comboReduce(s, k('ArrowDown')).state; s = comboReduce(s, k('ArrowDown')).state; s = comboReduce(s, k('ArrowDown')).state;
  assert.equal(s.act, 3, 'stops at the last option');
  r = comboReduce(s, k('Enter'));
  assert.deepEqual([r.state.open, r.state.sel, r.commit], [false, 3, true], 'Enter commits');
  s = comboReduce({ open: true, sel: 0, act: 2, count: 4 }, k('Escape')).state;
  assert.deepEqual([s.open, s.sel], [false, 0], 'Escape keeps the old selection');
  r = comboReduce({ open: true, sel: 0, act: 2, count: 4 }, k('Tab'));
  assert.deepEqual([r.state.sel, r.commit, r.handled], [2, true, false], 'Tab commits and lets focus move');
  assert.equal(comboReduce({ open: true, sel: 0, act: 2, count: 4 }, k('Home')).state.act, 0);
  assert.equal(comboReduce({ open: false, sel: 0, act: 0, count: 4 }, k('End')).state.act, 3);
  assert.equal(comboReduce({ open: false, sel: 0, act: 0, count: 4 }, k('x')).handled, false, 'other keys are left alone');
  assert.equal(comboType(['Pay to public key', 'Pay to public-key hash', 'Taproot output'], 'ta'), 2);
  assert.equal(comboType(['A', 'B'], 'z'), -1);
});

test('D-6: every synthetic private key is collapsed by default and still labelled', () => {
  const B = { fields: FIELDS, fixtures: buildFixtures() };
  const M = { ...MD, FIELDS };
  let n = 0;
  for (const cfg of M.CONFIGS) {
    for (const f of FIELDS[cfg.id] || []) {
      if (!/privateKey|privateSeed/.test(JSON.stringify(f.value))) continue;
      n += 1;
      const h = renderFieldDetail(M, B, cfg, 0, f.id);
      assert.match(h, /<details class="fd-key"><summary>/, `${cfg.id}/${f.id} collapsed`);
      assert.doesNotMatch(h, /<details[^>]* open/, `${cfg.id}/${f.id} not open`);
      assert.match(h, /Publicly known demonstration key/);
      const list = renderFieldList(M, B, cfg, 0, null);
      const hex = String(B.fixtures[cfg.id][String(f.value).split('.').pop()] ?? '').slice(0, 12);
      if (hex) assert.ok(!list.includes(hex), `${cfg.id}/${f.id}: the list does not show the key`);
    }
  }
  assert.ok(n >= 12, `checked ${n} key fields`);
  // control: a detail rendered without the collapse would fail the first assertion
  assert.doesNotMatch('<p class="fd-v mono">abc</p>', /<details class="fd-key"><summary>/);
  void configById;
});
