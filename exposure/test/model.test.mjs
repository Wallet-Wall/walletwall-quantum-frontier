// The exposure model: its structural rules, its protocol truth, and failing controls showing both checks catch
// the defects they are written for.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/model-data.js';
import { checkModel, stageAtMilestone, changedAt, configById, horizon, cell, stateWords, parseState } from '../src/model.js';
import { protocolExpectations, reviewExpectations } from './expectations.mjs';

const clone = () => JSON.parse(JSON.stringify({ ...M }));
function mutate(cfgId, stageId, itemId, value, mod = clone()) {
  const cfg = mod.CONFIGS.find((c) => c.id === cfgId);
  cfg.stages.find((s) => s.id === stageId).states[itemId] = value;
  return mod;
}

test('the model satisfies every structural rule', () => {
  assert.deepEqual(checkModel(M), []);
});

test('the model agrees with every protocol expectation', () => {
  assert.deepEqual(protocolExpectations(M), []);
});

test('the model is plain data a canonical bundle can carry (no numbers, no functions)', () => {
  const walk = (v, at) => {
    assert.notEqual(typeof v, 'number', `number at ${at}`);
    assert.notEqual(typeof v, 'function', `function at ${at}`);
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${at}/${k}`);
  };
  walk(clone(), '');
});

// ---- failing controls: each corrupt model must be refused, and refused for the right reason ----
const structural = [
  ['a private key in the record', ['eth-eoa', 'included', 'sk', 'recorded.direct'], /private key sk placed/],
  ['an Ed25519 key called recoverable', ['sol-wallet', 'recorded', 'pk', 'recorded.recoverable'], /recoverable without an ECDSA/],
  ['a recorded signature whose key is left committed', ['eth-eoa', 'included', 'pk', 'recorded.committed'], /not recoverable there/],
  ['a recorded key that is later withdrawn', ['btc-p2pkh', 'reuse', 'pk', 'recorded.committed'], /less available at recorded/],
  ['a recoverable key with no public signature', ['eth-eoa', 'signed', 'pk', 'broadcast.recoverable'], /without its signature there/],
  ['a missing private key that reappears', ['sol-pda', 'acted', 'psk', 'held'], /void status disagrees/],
  ['an item that stops existing', ['eth-eoa', 'after', 'body', 'none'], /ceased to exist/],
];
for (const [name, args, why] of structural) {
  test(`control: the structural rules refuse ${name}`, () => {
    const bad = checkModel(mutate(...args));
    assert.ok(bad.length > 0, 'refused');
    assert.ok(bad.some((b) => why.test(b)), `refused for the right reason: ${bad.join(' | ')}`);
  });
}
const truth = [
  ['a P2PKH key in the clear before its spend', ['btc-p2pkh', 'output', 'pk', 'recorded.direct'], /only the key hash before the spend/],
  ['a P2TR key-path spend that reveals the internal key', ['btc-p2tr-key', 'broadcast', 'ik', ['recorded.committed', 'broadcast.direct']], /hides the internal key/],
  ['an Ethereum key written in the clear', ['eth-eoa', 'included', 'pk', 'recorded.direct'], /public key in the clear/],
  ['a Solana address that hides its key', ['sol-wallet', 'funded', 'pk', 'held'], /address = public key/],
  ['a P2TR script spend that reveals the unused leaf', ['btc-p2tr-script', 'confirmed', 'leafB', 'recorded.direct'], /unused leaf stays concealed/],
];
for (const [name, args, why] of truth) {
  test(`control: the protocol expectations refuse ${name}`, () => {
    const fails = protocolExpectations(mutate(...args));
    assert.ok(fails.some((f) => why.test(f)), `refused for the right reason: ${fails.join(' | ')}`);
  });
}
test('control: a stage that calls the record permanent is refused (brief 2, item 6)', () => {
  const mod = clone();
  mod.CONFIGS.find((c) => c.id === 'eth-eoa').stages[4].line = 'The signature is now part of the permanent record.';
  assert.ok(protocolExpectations(mod).some((f) => /no permanence claim/.test(f)));
  const gone = clone();
  delete gone.FINALITY.solana;
  assert.ok(protocolExpectations(gone).some((f) => /finality stated and cited for solana/.test(f)));
});

test('control: a Horizon line with a date is refused', () => {
  const mod = clone();
  mod.PQ_PATHS.bitcoin.text += ' Expected by 2031.';
  assert.ok(protocolExpectations(mod).some((f) => /no dates/.test(f)));
});

// ---- the queries the page uses ----
test('stageAtMilestone keeps a reader at the same point of a different lifecycle', () => {
  const eoa = configById(M, 'eth-eoa');
  const msg = configById(M, 'eth-message');
  const pda = configById(M, 'sol-pda');
  assert.equal(eoa.stages[stageAtMilestone(M, eoa, 'broadcast')].id, 'broadcast');
  assert.equal(msg.stages[stageAtMilestone(M, msg, 'broadcast')].id, 'msg-sent', 'a lifecycle with no broadcast stops at its last earlier stage');
  assert.equal(pda.stages[stageAtMilestone(M, pda, 'signed')].id, 'created');
  assert.equal(stageAtMilestone(M, eoa, 'created'), 0);
});

test('changedAt names exactly the items whose state changed', () => {
  const eoa = configById(M, 'eth-eoa');
  assert.deepEqual(changedAt(eoa, 1), ['pk', 'addr']);
  assert.deepEqual(changedAt(eoa, 5), []);
  assert.deepEqual(changedAt(configById(M, 'btc-p2pkh'), 3), ['pk', 'body', 'sig']);
});

test('state words name the widest audience first and keep the narrower placement', () => {
  const w = stateWords(parseState(['recorded.committed', 'broadcast.direct']));
  assert.equal(w.head, 'Recorded: commitment only');
  assert.equal(w.tail, 'broadcast: in the clear');
});

test('the comparison never counts another party\'s signature as this identity\'s', () => {
  const aa = configById(M, 'eth-4337');
  assert.deepEqual(cell(aa, 4, 'signature').map((c) => c.item), ['osig']);
});

test('the Horizon distinguishes long and short exposure and the hash commitment', () => {
  const pkh = configById(M, 'btc-p2pkh');
  const at = (id) => pkh.stages.findIndex((s) => s.id === id);
  assert.match(horizon(M, pkh, at('output'), 'crqc').find((l) => l.item === 'pk').text, /only a 160-bit hash of it is public/);
  assert.match(horizon(M, pkh, at('broadcast'), 'crqc').find((l) => l.item === 'pk').text, /short-exposure/);
  assert.match(horizon(M, pkh, at('confirmed'), 'crqc').find((l) => l.item === 'pk').text, /long-exposure/);
  const ts = configById(M, 'btc-p2tr-script');
  // Owner review F1: before the output exists nothing is public, so the NUMS line may not say the output key is.
  assert.match(horizon(M, ts, 0, 'crqc').find((l) => l.item === 'isk').text, /nothing about this output is public at this stage/);
  assert.doesNotMatch(horizon(M, ts, 0, 'crqc').find((l) => l.item === 'isk').text, /The output key is a public key in the record/);
  assert.match(horizon(M, ts, 1, 'crqc').find((l) => l.item === 'isk').text, /does not protect the output/);
  assert.match(horizon(M, ts, 0, 'classical').find((l) => l.item === 'isk').text, /no one knows it/);
});

test('the model satisfies every design-review expectation', () => {
  assert.deepEqual(reviewExpectations(M), []);
});
const review = [
  ['a contract address that claims no key can exist', ['eth-4337', 'keys', null, null], (m) => { m.CONFIGS.find((c) => c.id === 'eth-4337').items.find((i) => i.id === 'ask').voidReason = 'no-key'; }, /only an off-curve Solana address/],
  ['a hash commitment with no stated length', null, (m) => { delete m.CONFIGS.find((c) => c.id === 'btc-p2pkh').items.find((i) => i.id === 'pk').bits; }, /without a stated length/],
  ['multisig keys committed in the script itself', null, (m) => { m.CONFIGS.find((c) => c.id === 'btc-p2wsh').items.find((i) => i.id === 'pks').committedIn = 'script'; }, /committed in the script hash/],
];
for (const [name, , change, why] of review) {
  test(`control: the review expectations refuse ${name}`, () => {
    const mod = clone();
    change(mod);
    assert.ok(reviewExpectations(mod).some((f) => why.test(f)), reviewExpectations(mod).join(' | '));
  });
}
