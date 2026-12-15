// The page's state and rendering: arbitrary interaction sequences keep a valid state; what is drawn always equals
// what the model says; motion plays only for a real forward transition; values are escaped. With failing controls.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as MD from '../src/model-data.js';
import { FIELDS } from '../src/fields-data.js';
import { configById, stateAt, stageAtMilestone, stateWords } from '../src/model.js';
import { initial, reduce, motionPlan, renderSection, renderConcepts, renderStateList, renderMatrix, fieldValue, PROTOCOLS } from '../src/view.js';

const M = { ...MD, FIELDS };
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function randomAction(r, state) {
  const pick = (a) => a[Math.floor(r() * a.length)];
  const cfg = configById(M, state.config);
  const kinds = ['protocol', 'config', 'stage', 'next', 'prev', 'threat', 'milestone', 'field', 'row', 'reset', 'bogus'];
  const k = pick(kinds);
  if (k === 'protocol') return { type: k, id: pick([...PROTOCOLS.map((p) => p.id), 'nonsense']) };
  if (k === 'config' || k === 'row') return { type: k, id: pick([...M.CONFIGS.map((c) => c.id), 'nonsense']) };
  if (k === 'stage') return { type: k, index: Math.floor(r() * 12) - 3 };
  if (k === 'threat') return { type: k, id: pick(['classical', 'crqc', 'pq', 'x']) };
  if (k === 'milestone') return { type: k, id: pick(['shared', 'broadcast', 'recorded', 'later', 'created']) };
  if (k === 'field') return { type: k, id: pick([...(FIELDS[cfg.id] || []).map((f) => f.id), 'nonsense']) };
  return { type: k };
}
function valid(state) {
  const cfg = configById(M, state.config);
  return cfg && cfg.protocol === state.protocol && Number.isInteger(state.stage) && state.stage >= 0 && state.stage < cfg.stages.length
    && (state.field === null || (FIELDS[cfg.id] || []).some((f) => f.id === state.field))
    && ['classical', 'crqc', 'pq'].includes(state.threat) && ['shared', 'broadcast', 'recorded', 'later'].includes(state.milestone);
}

test('5,000 random actions, including nonsense, never leave an invalid state', () => {
  const r = rng(20261214);
  let s = initial(M);
  assert.ok(valid(s));
  for (let i = 0; i < 5000; i += 1) {
    s = reduce(M, s, randomAction(r, s));
    assert.ok(valid(s), `step ${i}: ${JSON.stringify(s)}`);
  }
});

test('repeated presses at the boundaries stay at the boundaries, and reset restores the opening', () => {
  let s = initial(M);
  for (let i = 0; i < 20; i += 1) s = reduce(M, s, { type: 'next' });
  assert.equal(s.stage, configById(M, s.config).stages.length - 1);
  for (let i = 0; i < 20; i += 1) s = reduce(M, s, { type: 'prev' });
  assert.equal(s.stage, 0);
  assert.deepEqual(reduce(M, s, { type: 'reset' }), initial(M));
  assert.equal(reduce(M, s, { type: 'protocol', id: s.protocol }), s, 'pressing the chosen protocol again changes nothing');
});

test('changing configuration keeps the reader at the same point of the new lifecycle', () => {
  let s = initial(M); // eth-eoa at Broadcast
  s = reduce(M, s, { type: 'config', id: 'eth-message' });
  assert.equal(configById(M, s.config).stages[s.stage].id, 'msg-sent');
  s = reduce(M, s, { type: 'protocol', id: 'bitcoin' });
  assert.equal(s.config, 'btc-p2pk');
  assert.equal(configById(M, s.config).stages[s.stage].milestone, 'signed', 'shown off-chain maps to the last stage before broadcast');
});

test('regression (found by the fuzz, step 314): a field id that is only an item id elsewhere is not carried over', () => {
  let s = reduce(M, initial(M), { type: 'config', id: 'btc-p2pkh' });
  s = reduce(M, s, { type: 'field', id: 'sk' });
  assert.equal(s.field, 'sk');
  s = reduce(M, s, { type: 'protocol', id: 'solana' }); // sol-wallet has an item "sk" but its field is "seed"
  assert.equal(s.field, null);
});

test('motion only for a forward step of one stage, and only for items that changed', () => {
  const s0 = initial(M);
  const s1 = reduce(M, s0, { type: 'next' });
  assert.deepEqual(motionPlan(M, s0, s1).map((p) => p.item).sort(), ['body', 'pk', 'sig']);
  assert.deepEqual(motionPlan(M, s1, s0), [], 'never backwards: the record does not un-publish');
  assert.deepEqual(motionPlan(M, s0, reduce(M, s0, { type: 'stage', index: 5 })), [], 'never for a jump');
  assert.deepEqual(motionPlan(M, s0, reduce(M, s0, { type: 'config', id: 'eth-7702' })), [], 'never across configurations');
  const s4 = reduce(M, reduce(M, s1, { type: 'next' }), { type: 'prev' });
  const last = reduce(M, s4, { type: 'next' });
  assert.deepEqual(motionPlan(M, s4, last), [], 'a stage that reveals nothing new moves nothing');
  const plan = motionPlan(M, s0, s1);
  assert.ok(plan.every((p, i) => p.delay === Math.min(i * 112, 500)), 'outer first, 112 ms apart, capped');
});

// Bricks drawn, read back from the markup: [item, stratum, form].
const drawn = (html) => [...html.matchAll(/<div class="xs-cell" data-s="(\w+)" data-item="([\w]+)"[^>]*>(?:<span class="bk" data-form="(\w+)")?/g)]
  .filter((m) => m[3]).map((m) => `${m[2]}@${m[1]}=${m[3]}`).sort();
function expected(cfg, si) {
  const out = [];
  for (const it of cfg.items) {
    const st = stateAt(cfg, si, it.id);
    if (st.status === 'void') out.push(`${it.id}@held=${it.voidReason === 'no-key' ? 'void' : 'unknown'}`);
    else if (st.status !== 'none') out.push(`${it.id}@held=held`);
    for (const p of st.places) out.push(`${it.id}@${p.stratum}=${p.form}`);
  }
  return out.sort();
}

test('the cross-section draws exactly the model, at every stage of every configuration', () => {
  let n = 0;
  for (const cfg of M.CONFIGS) cfg.stages.forEach((s, si) => { assert.deepEqual(drawn(renderSection(M, cfg, si)), expected(cfg, si), `${cfg.id}/${s.id}`); n += 1; });
  assert.equal(n, 72);
});

test('control: a stale drawing (the previous stage) is caught wherever a stage changes something', () => {
  let caught = 0; let changing = 0;
  for (const cfg of M.CONFIGS) cfg.stages.forEach((s, si) => {
    if (si === 0) return;
    const differs = JSON.stringify(expected(cfg, si)) !== JSON.stringify(expected(cfg, si - 1));
    if (!differs) return;
    changing += 1;
    if (JSON.stringify(drawn(renderSection(M, cfg, si - 1))) !== JSON.stringify(expected(cfg, si))) caught += 1;
  });
  assert.ok(changing > 40);
  assert.equal(caught, changing);
});

test('the seven distinctions never report exposure or compromise, and keep address and key apart', () => {
  for (const cfg of M.CONFIGS) cfg.stages.forEach((s, si) => {
    const h = renderConcepts(M, cfg, si);
    assert.match(h, /Private key exposure<\/dt><dd>None in the modelled lifecycle/);
    assert.match(h, /Actual compromise<\/dt><dd>None shown or simulated/);
  });
  const eoa = configById(M, 'eth-eoa');
  const funded = renderConcepts(M, eoa, 1);
  assert.match(funded, /Address visibility<\/dt><dd>Address: in the chain&#39;s record/);
  assert.match(funded, /Public key in the clear<\/dt><dd>No public key/);
  assert.match(funded, /behind a hash/);
});

test('the comparison shows each configuration\'s own stage for the chosen milestone', () => {
  for (const m of ['shared', 'broadcast', 'recorded', 'later']) {
    const h = renderMatrix(M, m, 'eth-eoa');
    for (const cfg of M.CONFIGS) {
      const si = stageAtMilestone(M, cfg, m);
      assert.ok(h.includes(`data-row="${cfg.id}">`), cfg.id);
      if (si >= 0) {
        const pk = cfg.items.find((i) => i.kind === 'private-key');
        assert.ok(h.includes(stateWords(stateAt(cfg, si, pk.id), pk).head));
      }
    }
    assert.ok(h.includes('<tr class="is-cur">'));
  }
});

test('values from the bundle are escaped before they join markup', () => {
  const evil = JSON.parse(JSON.stringify(MD));
  evil.CONFIGS[0].items[0].name = '<img src=x onerror=alert(1)>';
  const h = renderStateList({ ...evil, FIELDS }, evil.CONFIGS[0], 0);
  assert.ok(!h.includes('<img'));
  assert.ok(h.includes('&lt;img'));
});

test('field values: dotted paths, arrays and missing values', () => {
  const fx = { a: { b: 'x' }, l: ['p', 'q'], n: null };
  assert.equal(fieldValue(fx, 'a.b'), 'x');
  assert.equal(fieldValue(fx, 'l'), 'p q');
  assert.equal(fieldValue(fx, ['a.b', 'l.1']), 'x q');
  assert.equal(fieldValue(fx, null), null);
  assert.equal(fieldValue(fx, 'n'), null);
});

// Brief 2, item 4: every demonstration key and address carries its warning, wherever it is shown.
import { renderFieldDetail as detail, WARN } from '../src/view.js';
import { buildFixtures } from '../tools/fixtures.mjs';
function warningGaps(fields) {
  const B = { fields, fixtures: buildFixtures() };
  const gaps = [];
  for (const cfg of M.CONFIGS) {
    const list = fields[cfg.id] || [];
    if (!list.some((f) => f.address)) gaps.push(`${cfg.id}: no address field is marked`);
    for (const f of list) {
      const h = detail({ ...M, FIELDS: fields }, B, cfg, 0, f.id);
      if (/privateKey|privateSeed/.test(JSON.stringify(f.value)) && !h.includes(WARN.key.slice(0, 40))) gaps.push(`${cfg.id}/${f.id}: key without warning`);
      if (['addr', 'address', 'acct', 'oaddr', 'pda'].includes(f.id) && !f.address) gaps.push(`${cfg.id}/${f.id}: address not marked`);
      if (f.address && !h.includes(WARN[f.address].slice(0, 40))) gaps.push(`${cfg.id}/${f.id}: address without warning`);
    }
  }
  return gaps;
}
test('every demonstration key and address is marked as publicly known and never to be funded', () => {
  assert.deepEqual(warningGaps(FIELDS), []);
  assert.match(buildFixtures().note, /never hold funds/);
  for (const v of Object.values(buildFixtures())) if (v && typeof v === 'object') assert.match(v.synthetic, /never fund/);
});
test('control: an address field that loses its mark is caught', () => {
  const copy = JSON.parse(JSON.stringify(FIELDS));
  delete copy['eth-eoa'].find((f) => f.id === 'addr').address;
  assert.ok(warningGaps(copy).some((g) => /eth-eoa\/addr: address not marked/.test(g)));
});

// Owner brief 3: five kinds of availability, drawn apart, and proposals never shown as facts.
import { citeButtons } from '../src/view.js';
import { readFileSync as readSrc } from 'node:fs';
test('the five kinds of availability are drawn distinctly, on the cases that define them', () => {
  const at = (cfgId, stageId) => { const c = configById(M, cfgId); return drawn(renderSection(M, c, c.stages.findIndex((s) => s.id === stageId))); };
  assert.ok(at('eth-eoa', 'included').includes('addr@recorded=direct'), 'in the clear');
  assert.ok(at('eth-eoa', 'included').includes('pk@recorded=recoverable'), 'recoverable');
  assert.ok(at('btc-p2pkh', 'output').includes('pk@recorded=committed'), 'concealed behind a commitment');
  assert.ok(at('btc-p2tr-script', 'keys').includes('isk@held=unknown'), 'no known key: NUMS');
  assert.ok(at('eth-4337', 'keys').includes('ask@held=unknown'), 'no known key: contract address');
  assert.ok(at('sol-pda', 'derived').includes('psk@held=void'), 'no key can exist: PDA');
  const legend = readSrc(new URL('../src/page.html', import.meta.url), 'utf8').match(/<p class="xs-key"[\s\S]*?<\/p>/)[0];
  for (const f of ['direct', 'recoverable', 'committed', 'unknown', 'void']) assert.match(legend, new RegExp(`data-form="${f}"`), `legend shows ${f}`);
});
test('every citation states its standing, and a proposal is labelled wherever it is cited', () => {
  for (const [k, c] of Object.entries(M.CITES)) assert.ok(c.standing && c.label, `${k} has a standing`);
  for (const k of ['bip360-exp', 'bip360-types', 'bip360-p2mr']) {
    assert.equal(M.CITES[k].standing, 'proposal');
    assert.match(citeButtons(M, [k]), /Draft proposal/);
  }
  assert.doesNotMatch(citeButtons(M, ['bip341-q', 'eip7702-auth', 'es-recover']), /proposal/);
  assert.equal(M.CITES['bip141-comp'].standing, 'policy');
  assert.equal(M.CITES.erc4337.standing, 'application');
  // control: a proposal stripped of its standing is caught by the same check
  const copy = { ...M, CITES: { ...M.CITES, 'bip360-exp': { ...M.CITES['bip360-exp'], standing: 'protocol' } } };
  assert.doesNotMatch(citeButtons(copy, ['bip360-exp']), /Draft proposal/);
  assert.notEqual(copy.CITES['bip360-exp'].standing, 'proposal');
});
