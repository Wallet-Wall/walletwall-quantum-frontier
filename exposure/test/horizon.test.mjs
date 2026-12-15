// The Horizon across every configuration, stage and threat model (owner review of PR #1): an explanation never
// asserts visibility, recoverability, authority or exposure beyond what the selected lifecycle state and explicit
// assumptions establish. A regression table fixes each key's exposure class at every stage, and failing controls show
// that the checker refuses premature disclosure claims and unsupported confirmation-window assertions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/model-data.js';
import { horizon, checkHorizon, checkHorizonLines, configById, stateAt, effective } from '../src/model.js';

const THREATS = ['classical', 'crqc', 'pq'];
const clone = () => JSON.parse(JSON.stringify({ ...M }));
const stageOf = (cfg, id) => cfg.stages.findIndex((s) => s.id === id);
const every = (fn) => { for (const cfg of M.CONFIGS) cfg.stages.forEach((stage, si) => THREATS.forEach((t) => fn(cfg, stage, si, t, horizon(M, cfg, si, t)))); };

test('every Horizon line, at every stage and under every threat model, asserts only what its stage establishes', () => {
  let n = 0;
  every(() => { n += 1; });
  assert.equal(n, M.CONFIGS.reduce((k, c) => k + c.stages.length, 0) * THREATS.length);
  assert.deepEqual(checkHorizon(M), []);
  every((cfg, stage, si, t, lines) => lines.forEach((l) => assert.ok(Array.isArray(l.claims) && l.class, `${cfg.id}/${stage.id}/${t}: every line states its claims and class`)));
});

// Each key's exposure class at each stage, written out from the model's lifecycle states (not from horizon()). A change
// to a state or to the Horizon's reading of it fails here. One class per stage, in stage order.
const TABLE = {
  'eth-eoa': { pk: 'held hash hash account long long' },
  'eth-message': { pk: 'held hash hash disclosed disclosed' },
  'eth-4337': { opk: 'held hash hash account long', ask: 'no-known-key no-known-key no-known-key no-known-key no-known-key' },
  'eth-7702': { pk: 'held hash hash account long long' },
  'btc-p2pk': { pk: 'held long long long long long' },
  'btc-p2pkh': { pk: 'held hash hash spend long long' },
  'btc-p2wpkh': { pk: 'held hash hash spend long long' },
  'btc-p2sh': { pks: 'held hash hash spend long long' },
  'btc-p2wsh': { pks: 'held hash hash spend long long' },
  'btc-p2tr-key': { ik: 'held tweak tweak tweak tweak tweak', ok: 'held long long long long long' },
  'btc-p2tr-script': {
    isk: 'nums-unrevealed nums-exposed nums-exposed nums-exposed nums-exposed',
    ik: 'held tweak tweak spend long',
    ok: 'held long long long long',
    leafA: 'held tweak tweak spend long',
    leafB: 'held tweak tweak tweak tweak',
  },
  'sol-wallet': { pk: 'held long long long long' },
  'sol-pda': { psk: 'no-key no-key no-key no-key' },
};

test('regression: each key\'s exposure class at every stage, under the classical and quantum hypotheses', () => {
  assert.deepEqual(Object.keys(TABLE).sort(), M.CONFIGS.map((c) => c.id).sort(), 'every configuration is in the table');
  for (const cfg of M.CONFIGS) {
    for (const [item, row] of Object.entries(TABLE[cfg.id])) assert.equal(row.split(' ').length, cfg.stages.length, `${cfg.id}/${item}: one class per stage`);
    cfg.stages.forEach((stage, si) => {
      for (const t of ['classical', 'crqc']) {
        const lines = horizon(M, cfg, si, t);
        assert.deepEqual([...new Set(lines.map((l) => l.item))].sort(), Object.keys(TABLE[cfg.id]).sort(), `${cfg.id}/${stage.id}/${t}: lines for exactly the tabled items`);
        for (const [item, row] of Object.entries(TABLE[cfg.id])) {
          const want = row.split(' ')[si] + (t === 'crqc' && item === 'psk' ? '+no-key-governance' : '');
          assert.equal(lines.filter((l) => l.item === item).map((l) => l.class).join('+'), want, `${cfg.id}/${stage.id}/${t}/${item}`);
        }
      }
      const pq = horizon(M, cfg, si, 'pq');
      assert.ok(pq.some((l) => l.class === 'pq-path') && pq.every((l) => l.item === null || cfg.items.find((i) => i.id === l.item).kind === 'private-key'), `${cfg.id}/${stage.id}/pq: paths, and only the absences of a key`);
    });
  }
});

test('F1: the Taproot NUMS line follows the output key\'s placement at every stage', () => {
  const ts = configById(M, 'btc-p2tr-script');
  ts.stages.forEach((stage, si) => {
    const l = horizon(M, ts, si, 'crqc').find((x) => x.item === 'isk');
    if (effective(stateAt(ts, si, 'ok')).recorded === 'direct') {
      assert.match(l.text, /does not protect the output/);
      assert.match(l.text, /The output key is a public key in the record/);
    } else {
      assert.match(l.text, /nothing about this output is public at this stage/, stage.id);
      assert.doesNotMatch(l.text.replace(/If [^.]*\./g, ''), /in the record/, `${stage.id}: no record claim outside the explicit assumption`);
    }
  });
  // Derivation, not wording: a model whose output is not yet created at "output" gets the held reading there.
  const mod = clone();
  const st = mod.CONFIGS.find((c) => c.id === 'btc-p2tr-script').stages[1].states;
  Object.assign(st, { ik: 'held', ok: 'held', leafA: 'held', leafB: 'held' });
  const cfg = mod.CONFIGS.find((c) => c.id === 'btc-p2tr-script');
  assert.equal(horizon(mod, cfg, 1, 'crqc').find((x) => x.item === 'isk').class, 'nums-unrevealed');
  assert.deepEqual(checkHorizonLines(mod, cfg, 1, 'crqc', horizon(mod, cfg, 1, 'crqc')), []);
});

test('F2: confirmation windows bound Bitcoin spends only; revealed keys and account authority persist', () => {
  every((cfg, stage, si, t, lines) => {
    for (const l of lines) {
      if (l.window) assert.ok(cfg.protocol === 'bitcoin' && stage.milestone === 'broadcast' && l.class === 'spend', `${cfg.id}/${stage.id}/${t}: a window only on a Bitcoin spend awaiting confirmation`);
      if (l.class === 'spend' && t === 'crqc') assert.match(l.text, /confirmation does not make (the key|the keys) secret again/);
      if (l.class === 'account' && t === 'crqc') {
        assert.equal(cfg.protocol, 'ethereum');
        assert.match(l.text, /authority is not limited to this transaction/);
        assert.match(l.text, /does not end when the transaction is included/);
        assert.doesNotMatch(l.text, /\bwindow\b|short-exposure|would have to finish/);
      }
    }
  });
  // After a Bitcoin spend is confirmed, the key it revealed is still exposed: its class is long, not gone.
  for (const id of ['btc-p2pkh', 'btc-p2wpkh', 'btc-p2sh', 'btc-p2wsh']) {
    const cfg = configById(M, id);
    const key = cfg.items.find((i) => i.kind === 'public-key').id;
    assert.equal(horizon(M, cfg, stageOf(cfg, 'confirmed'), 'crqc').find((l) => l.item === key).class, 'long', id);
  }
});

test('F3: the PDA line names the program\'s signer only as an assumption and its account only once created', () => {
  const pda = configById(M, 'sol-pda');
  pda.stages.forEach((stage, si) => {
    const l = horizon(M, pda, si, 'crqc').find((x) => x.class === 'no-key-governance');
    for (const sentence of l.text.split(/(?<=\.)\s+/)) {
      if (/\bsigner\b|\bwallet\b/.test(sentence)) assert.match(sentence, /^If |does not model|configuration shows/, `${stage.id}: "${sentence}"`);
    }
    assert.doesNotMatch(l.text, /already in the record|whose address is one of the seeds/);
    const created = effective(stateAt(pda, si, 'pda')).recorded === 'direct';
    assert.equal(/The account is governed by its program/.test(l.text), created, `${stage.id}: governance only once the account exists`);
    assert.doesNotMatch(l.text, /Shor/);
  });
});

test('precision: Ed25519 yields a secret scalar, hardness is computational, a matching address key holds no authority', () => {
  const sw = configById(M, 'sol-wallet');
  sw.stages.forEach((stage, si) => {
    const l = horizon(M, sw, si, 'crqc').find((x) => x.item === 'pk');
    if (l.class === 'long') {
      assert.match(l.text, /secret scalar/);
      assert.match(l.text, /32-byte private key from which it is derived by hashing would stay unknown/);
      assert.ok(l.cites.includes('rfc8032-keygen'));
    }
  });
  every((cfg, stage, si, t, lines) => {
    for (const l of lines) assert.doesNotMatch(l.text, /\bimpossible\b|\bcannot be (computed|inverted|found)\b|\bno one can\b/, `${cfg.id}/${stage.id}/${t}`);
  });
  const shown = [...M.CONFIGS.flatMap((c) => [c.summary, ...c.stages.map((s) => s.line)]), ...M.THREATS.map((x) => x.defines), ...Object.values(M.PQ_PATHS).map((p) => p.text)];
  for (const text of shown) assert.doesNotMatch(text, /\bimpossible\b|\bcannot be (computed|inverted|found)\b|\bno one can (sign|compute|find)\b/, text.slice(0, 60));
  const aa = configById(M, 'eth-4337');
  aa.stages.forEach((stage, si) => THREATS.forEach((t) => {
    const l = horizon(M, aa, si, t).find((x) => x.item === 'ask');
    assert.match(l.text, /would not by itself hold authority over the account/);
    assert.match(l.text, /defined by the account's code/);
  }));
});

// ---- failing controls: the checker refuses each kind of over-claim ----
const ts = configById(M, 'btc-p2tr-script');
const eoa = configById(M, 'eth-eoa');
const msg = configById(M, 'eth-message');
const pkh = configById(M, 'btc-p2pkh');
const sw = configById(M, 'sol-wallet');
const aa = configById(M, 'eth-4337');
const refused = (cfg, stageId, t, line, why) => {
  const got = checkHorizonLines(M, cfg, stageOf(cfg, stageId), t, [line]);
  assert.ok(got.some((g) => why.test(g)), `refused for the right reason (${why}): ${got.join(' | ') || 'nothing refused'}`);
};
const PRE_F1 = 'Internal key\'s private key: under this hypothesis this does not protect the output. The output key has been in the record since the output was created, and Shor\'s algorithm would compute the key-path private key from the output key directly, without ever learning this one.';
const PRE_F2 = 'Public key: observable while the transaction awaits confirmation, recoverable from a signature. Under this hypothesis an attack would have to finish within that window: a short-exposure attack.';
const controls = [
  ['F1 premature disclosure: the pre-fix NUMS text before the output exists', ts, 'keys', 'crqc', { item: 'isk', text: PRE_F1, claims: [] }, /asserts a place in the record/],
  ['F1 premature disclosure: the same text with the claim it needs', ts, 'keys', 'crqc', { item: 'isk', text: PRE_F1, claims: [{ item: 'ok', at: 'recorded', form: 'direct' }] }, /claims ok is recorded\.direct, but the stage has it not recorded/],
  ['a message called disclosed before it is sent', msg, 'msg-signed', 'crqc', { item: 'pk', text: 'Public key: known off-chain to its recipients, recoverable from a signature.', claims: [{ item: 'pk', at: 'disclosed', form: 'recoverable' }] }, /claims pk is disclosed\.recoverable/],
  ['the same, without the claim', msg, 'msg-signed', 'crqc', { item: 'pk', text: 'Public key: known off-chain to its recipients, recoverable from a signature.', claims: [] }, /asserts an off-chain disclosure/],
  ['a key called observable on the network before the spend is sent', pkh, 'signed', 'crqc', { item: 'pk', text: 'Public key (compressed): observable on the network, in the clear.', claims: [{ item: 'pk', at: 'broadcast', form: 'direct' }] }, /claims pk is broadcast\.direct/],
  ['a key called recoverable while it is only hashed', eoa, 'funded', 'classical', { item: 'pk', text: 'Public key: in the chain\'s record, recoverable from a signature.', claims: [{ item: 'pk', at: 'recorded', form: 'recoverable' }] }, /claims pk is recorded\.recoverable, but the stage has it recorded\.committed/],
  ['"nothing public" said of a key that is in the record', pkh, 'confirmed', 'crqc', { item: 'pk', text: 'Public key (compressed): held only; there is nothing public to attack.', claims: [{ item: 'pk', public: false }] }, /claims pk is not public, but it is/],
  ['F2 unsupported window: the pre-fix broadcast text on an Ethereum account', eoa, 'broadcast', 'crqc', { item: 'pk', text: PRE_F2, claims: [{ item: 'pk', at: 'broadcast', form: 'recoverable' }] }, /speaks of a confirmation window without declaring one/],
  ['F2 unsupported window: declared on an Ethereum account', eoa, 'broadcast', 'crqc', { item: 'pk', window: 'spend', text: PRE_F2, claims: [{ item: 'pk', at: 'broadcast', form: 'recoverable' }] }, /the key's authority outlasts the transaction/],
  ['F2 a Bitcoin window that forgets the key stays revealed', pkh, 'broadcast', 'crqc', { item: 'pk', window: 'spend', text: 'Public key (compressed): observable on the network while the spend awaits confirmation, in the clear. Under this hypothesis an attack would have to finish within that window: a short-exposure attack.', claims: [{ item: 'pk', at: 'broadcast', form: 'direct' }] }, /must say that confirmation does not make the key secret again/],
  ['F2 a window after the spend is confirmed', pkh, 'confirmed', 'crqc', horizon(M, pkh, stageOf(pkh, 'broadcast'), 'crqc').find((l) => l.item === 'pk'), /applies only to a key first revealed by a spend that awaits confirmation/],
  ['a matching contract-address key said to grant authority', aa, 'deployed', 'crqc', { item: 'ask', text: 'Account\'s private key: finding a key whose address matches would grant authority over the account.', claims: [] }, /grants authority/],
  ['hardness stated as impossibility', pkh, 'output', 'classical', { item: 'pk', text: 'Public key (compressed): only a 160-bit hash of it is public. Under the classical assumption the commitment cannot be inverted.', claims: [{ item: 'pk', at: 'recorded', form: 'committed', exact: true }] }, /computational infeasibility/],
  ['Ed25519: Shor said to yield the private key itself', sw, 'recorded', 'crqc', { item: 'pk', text: 'Public key = address: in the chain\'s record, in the clear. Under this hypothesis Shor\'s algorithm would compute its private key from the record at any later time: a long-exposure attack.', claims: [{ item: 'pk', at: 'recorded', form: 'direct' }] }, /Ed25519/],
];
for (const [name, cfg, stageId, t, line, why] of controls) test(`control: ${name} is refused`, () => refused(cfg, stageId, t, line, why));
