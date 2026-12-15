// Protocol truth, stated once, from the pinned sources. checkModel() enforces rules every model must keep; these
// expectations enforce what each protocol's specification says. Both return lists of failures so that the failing
// controls in model.test.mjs can show that a wrong model is caught.
import { configById, stateAt, effective, hasKind, horizon, concepts } from '../src/model.js';

const stageIdx = (cfg, id) => cfg.stages.findIndex((s) => s.id === id);
const eff = (cfg, sid, item) => effective(stateAt(cfg, typeof sid === 'number' ? sid : stageIdx(cfg, sid), item));

export function protocolExpectations(M) {
  const fail = [];
  const want = (ok, msg) => { if (!ok) fail.push(msg); };
  const C = (id) => configById(M, id);

  // Ethereum: a transaction never carries the public key's bytes; the key is recoverable from the signature (YP App. F,
  // execution-specs recover_sender). Before any signature, the record holds only the address (a hash of the key).
  for (const cfg of M.CONFIGS.filter((c) => c.protocol === 'ethereum')) {
    const key = cfg.items.find((i) => hasKind(i, 'public-key'));
    cfg.stages.forEach((s, si) => {
      const e = eff(cfg, si, key.id);
      want(e.recorded !== 'direct' && e.broadcast !== 'direct' && e.disclosed !== 'direct', `${cfg.id}/${s.id}: Ethereum public key in the clear`);
      if (s.milestone === 'shared') want(e.recorded === 'committed', `${cfg.id}/${s.id}: record should hold only the address`);
    });
  }
  const eoa = C('eth-eoa');
  want(eff(eoa, 'broadcast', 'pk').broadcast === 'recoverable', 'eth-eoa: key recoverable from the broadcast signature');
  want(eff(eoa, 'included', 'pk').recorded === 'recoverable', 'eth-eoa: key recoverable from the record once included');
  const msg = C('eth-message');
  msg.stages.forEach((s, si) => want(eff(msg, si, 'pk').recorded !== 'recoverable', `eth-message/${s.id}: the chain never shows this key's signature`));
  want(eff(msg, 'msg-sent', 'pk').disclosed === 'recoverable', 'eth-message: the application can recover the key');
  const aa = C('eth-4337');
  aa.stages.forEach((s, si) => want(stateAt(aa, si, 'ask').status === 'void', `eth-4337/${s.id}: an account address has no private key`));
  want(eff(aa, 'bundled', 'opk').recorded === 'recoverable', 'eth-4337: owner key recoverable from the recorded call data');
  want(aa.items.find((i) => i.id === 'bsig').other === true, 'eth-4337: the bundler signature belongs to another key');
  want(eff(C('eth-7702'), 'included', 'pk').recorded === 'recoverable', 'eth-7702: authority key recoverable from the recorded authorization');

  // Bitcoin: P2PK and Taproot put a public key in the output; hash outputs reveal the key only when spent (BIP-16,
  // BIP-141, BIP-341, solver.cpp); a script reveals every key in it, signer or not.
  const p2pk = C('btc-p2pk');
  want(eff(p2pk, 'output', 'pk').recorded === 'direct', 'btc-p2pk: key in the output itself');
  for (const id of ['btc-p2pkh', 'btc-p2wpkh']) {
    const c = C(id);
    want(eff(c, 'output', 'pk').recorded === 'committed' && !eff(c, 'output', 'pk').broadcast?.match(/direct|recoverable/), `${id}: only the key hash before the spend`);
    want(eff(c, 'signed', 'pk').recorded === 'committed', `${id}: signing alone reveals nothing`);
    want(eff(c, 'broadcast', 'pk').broadcast === 'direct' && eff(c, 'broadcast', 'pk').recorded === 'committed', `${id}: key observable on the network before confirmation`);
    want(eff(c, 'confirmed', 'pk').recorded === 'direct', `${id}: key recorded once confirmed`);
  }
  for (const id of ['btc-p2sh', 'btc-p2wsh']) {
    const c = C(id);
    want(eff(c, 'output', 'pks').recorded === 'committed', `${id}: keys committed in the script hash`);
    want(eff(c, 'broadcast', 'pks').broadcast === 'direct', `${id}: the spend reveals all keys in the script`);
    want(c.items.find((i) => i.id === 'pks').count === '3' && c.items.find((i) => i.id === 'sigs').name.includes('A and B'), `${id}: three keys revealed, two signatures`);
  }
  const tk = C('btc-p2tr-key');
  want(eff(tk, 'output', 'ok').recorded === 'direct', 'btc-p2tr-key: output key in the record from creation');
  const hiddenEverywhere = (e) => e.recorded === 'committed' && ['disclosed', 'broadcast', 'recorded'].every((k) => e[k] === 'committed');
  tk.stages.slice(1).forEach((s, i) => {
    want(hiddenEverywhere(eff(tk, i + 1, 'ik')) && hiddenEverywhere(eff(tk, i + 1, 'tree')), `btc-p2tr-key/${s.id}: key path hides the internal key and tree`);
  });
  const ts = C('btc-p2tr-script');
  want(eff(ts, 'broadcast', 'ik').broadcast === 'direct' && eff(ts, 'confirmed', 'leafA').recorded === 'direct', 'btc-p2tr-script: the spend reveals the internal key and the used leaf');
  ts.stages.slice(1).forEach((s, i) => want(eff(ts, i + 1, 'leafB').recorded === 'committed' && eff(ts, i + 1, 'leafB').broadcast !== 'direct', `btc-p2tr-script/${s.id}: the unused leaf stays concealed`));
  want(ts.items.find((i) => i.id === 'isk').voidReason === 'unknown-dlog', 'btc-p2tr-script: NUMS internal key has an unknown, not absent, discrete log');

  // Solana: a wallet's address is its Ed25519 public key; a PDA is off the curve and has no key (account-structure.mdx,
  // pda/index.mdx, derive.rs). Ed25519 keys are never "recoverable" (RFC 8032: the key is an input).
  const sw = C('sol-wallet');
  const funded = stageIdx(sw, 'funded');
  want(eff(sw, funded, 'pk').recorded === 'direct', 'sol-wallet: address = public key, recorded once in use');
  const cw = concepts(sw, funded);
  want(cw.address[0].visible === 'recorded' && cw.publicKeyVisible[0].at === 'recorded', 'sol-wallet: address visibility is key visibility');
  const pda = C('sol-pda');
  pda.stages.forEach((s, si) => ['psk', 'ppk', 'psig'].forEach((id) => want(stateAt(pda, si, id).status === 'void', `sol-pda/${s.id}: ${id} cannot exist`)));

  // The distinction the brief insists on: address visibility is not public-key visibility.
  const ce = concepts(eoa, stageIdx(eoa, 'funded'));
  want(ce.address[0].visible === 'recorded' && ce.publicKeyVisible[0].at === null && ce.publicKeyRecoverable[0].at === null, 'eth-eoa: address visible, key neither visible nor recoverable');

  // The Horizon never forecasts and never claims compromise; under the classical model nothing is conditional.
  for (const cfg of M.CONFIGS) {
    cfg.stages.forEach((s, si) => {
      for (const t of ['classical', 'crqc', 'pq']) {
        for (const l of horizon(M, cfg, si, t)) {
          want(!/\b(19|20)\d\d\b/.test(l.text) && !/%/.test(l.text), `${cfg.id}/${s.id}/${t}: no dates or percentages`);
          want(!/\bcompromised\b|\bbroken\b|\bstolen\b/i.test(l.text), `${cfg.id}/${s.id}/${t}: no claim of compromise`);
          want(l.cites.every((c) => M.CITES[c]), `${cfg.id}/${s.id}/${t}: cites resolve`);
          if (t === 'classical') want(l.kind !== 'conditional', `${cfg.id}/${s.id}: classical lines are not conditional`);
        }
      }
      for (const l of horizon(M, cfg, si, 'crqc')) {
        if (/only a commitment is public/.test(l.text)) want(l.cites.includes('ql04-grover'), `${cfg.id}/${s.id}: commitment line cites QL-04`);
      }
    });
  }
  for (const l of horizon(M, pda, 2, 'crqc')) want(!/Shor/.test(l.text), 'sol-pda: nothing for Shor to compute');

  // Brief 2, item 6: a record is not called permanent or irreversible anywhere; finality is stated per protocol.
  const NEVER = /\bpermanent(ly)?\b|\birreversib|\bforever\b|\bfor good\b/i;
  for (const p of ['bitcoin', 'ethereum', 'solana', 'disclosure']) {
    want(M.FINALITY && M.FINALITY[p] && M.FINALITY[p].cites.every((c) => M.CITES[c]), `finality stated and cited for ${p}`);
  }
  const shown = [...M.STRATA.map((s) => s.who), ...Object.values(M.FINALITY || {}).map((f) => f.text), ...Object.values(M.CITES).map((c) => c.says)];
  for (const cfg of M.CONFIGS) {
    shown.push(cfg.summary, ...cfg.stages.map((s) => s.line));
    cfg.stages.forEach((s, si) => ['classical', 'crqc', 'pq'].forEach((t) => horizon(M, cfg, si, t).forEach((l) => shown.push(l.text))));
  }
  for (const t of shown) want(!NEVER.test(t), `no permanence claim: "${String(t).slice(0, 60)}"`);
  return fail;
}

// Design review 1 (independent review findings 1, 2, 5, 6): absences kept apart, Taproot commitments inside a public
// output key, every hash commitment's length stated, multisig keys committed in the script hash.
export function reviewExpectations(M) {
  const fail = [];
  const want = (ok, msg) => { if (!ok) fail.push(msg); };
  for (const cfg of M.CONFIGS) {
    for (const it of cfg.items) {
      if (it.voidReason === 'no-key') want(cfg.protocol === 'solana', `${cfg.id}/${it.id}: only an off-curve Solana address can claim that no key exists`);
      const host = it.committedIn && cfg.items.find((x) => x.id === it.committedIn);
      if (host && it.kind === 'public-key' && !(host.kind === 'public-key' || host.also === 'public-key')) want(['160', '256'].includes(it.bits), `${cfg.id}/${it.id}: hash commitment without a stated length`);
    }
    cfg.stages.forEach((s, si) => {
      for (const l of horizon(M, cfg, si, 'crqc')) {
        if (/hash of it is public/.test(l.text)) want(l.cites.includes('ql04-grover'), `${cfg.id}/${s.id}: hash line cites QL-04`);
        if (/inside the output key/.test(l.text)) want(/does not protect the output/.test(l.text), `${cfg.id}/${s.id}: Taproot commitment line says it does not protect the output`);
      }
    });
  }
  const ts = configById(M, 'btc-p2tr-script');
  ts.stages.forEach((s, si) => {
    const l = horizon(M, ts, si, 'crqc').find((x) => x.item === 'isk');
    const outShown = effective(stateAt(ts, si, 'ok')).recorded === 'direct';
    want(l && (outShown ? /does not protect the output/.test(l.text) : /nothing about this output is public at this stage/.test(l.text) && !/The output key is a public key in the record/.test(l.text)) && !/once the internal key is public/.test(l.text), `btc-p2tr-script/${s.id}: NUMS line under the hypothesis, as the output key's placement allows`);
  });
  want(configById(M, 'eth-4337').items.find((i) => i.id === 'ask').voidReason === 'unknown-preimage', 'eth-4337: a contract address has no KNOWN key, not no key');
  for (const id of ['btc-p2sh', 'btc-p2wsh']) want(configById(M, id).items.find((i) => i.id === 'pks').committedIn === 'lock', `${id}: keys are committed in the script hash`);
  return fail;
}
