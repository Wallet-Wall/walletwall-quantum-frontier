// Derive, from the sealed records of published studies, who could act in each situation the lab reached.
//
// Nothing here is typed from a document. For one vault of a study this file reads the sealed plan (who signs what,
// at which block time) and the sealed world record (what the vault answered, and its state), and files every call under
// the situation it was made in:
//
//   verifier in place   answers | silent
//   request             none | waiting | open | expired          (from the request's own recorded instants)
//   its kind            ordinary | replacing                     (replacing: it also names a new verifier)
//   cancellations       left | spent                             (spent: the holder's count is at the limit)
//
// Every call also keeps how many cancellations had been used before it: the vault counts them.
//
// A call fills a cell only when it was properly made: the right parties, distinct seats in order, current nonce, a
// deadline not yet passed, and nothing the plan changed on purpose. A refusal of a badly made call says nothing about
// whether the act was available. Properly made calls of one act in one situation must all have had one outcome;
// two outcomes in one cell stop the derivation, because the sorting would then hide something that matters.
// A cell with no properly made call is simply absent. The page shows it as "Not measured".
//
// An earlier call that the lab kept and sent again is not counted as properly made: most were sent again to see them refused. But
// some were sent again with nothing in them out of date. Those say something of their moment, and the page may not be silent
// about them, so each is marked (again.good).
//
// This is a sorting of calls the lab already published, not a new measurement.

export const ACTS = ['spend', 'cancelRecovery', 'cancelRecoveryByQuorum', 'initiateRecovery', 'initiateVerifierRecovery', 'executeRecovery'];
export const PHASES = ['none', 'waiting', 'open', 'expired'];

// Fields a plan step carries only when the lab changed the call on purpose: a part left out or wrong, or another gas limit.
const FAULT_FIELDS = ['omit', 'signedFor', 'pqFrom', 'knownAnswer', 'gas', 'unsigned', 'alsoBadSeats', 'rosterBy'];
// Which recorded nonce each act must carry.
const NONCE_OF = {
  spend: 'spendNonce', cancelRecovery: 'cancelNonce', cancelRecoveryByQuorum: 'guardianNonce',
  initiateRecovery: 'guardianNonce', initiateVerifierRecovery: 'guardianNonce', rotateGuardians: 'guardianNonce'
};

// The acts whose signatures name the request they belong to.
const OF_A_REQUEST = ['cancelRecovery', 'cancelRecoveryByQuorum', 'executeRecovery'];

// What an accepted call leaves on record: how the last request ended, or '' while one is on record.
const ENDS = { cancelRecovery: 'cancelled', cancelRecoveryByQuorum: 'withdrawn', executeRecovery: 'taken', initiateRecovery: '', initiateVerifierRecovery: '' };

export const situationKey = (s) => (s.phase === 'none' ? [s.verifier, 'none', s.count] : [s.verifier, s.phase, s.kind, s.count]).join('.');

// The state a call left, in one shape for both studies (the first keeps it under closureReports and model).
const shape = (a, model) => (a.closureReports
  ? { ...a.closureReports, credential: a.model.credential, roster: a.model.roster, request: a.model.request, verifier: 'build' }
  : model ? { ...a, ...model } : a);

const genuine = (v) => v && (v.kind === 'primary' || v.kind === 'build');
const helperOf = (v) => (v.kind === 'primary' ? 'primary' : v.helper);

// One vault: every scripted call, the situation it met, whether it was properly made, and what followed.
export function readVault({ plan, world, closure }) {
  const c = plan.closures.find((x) => x.id === closure);
  if (!c) throw new Error(`plan ${plan.id} has no closure ${closure}`);
  const verifiers = new Map((plan.verifiers || []).map((v) => [v.id, v]));
  const transitions = new Map(world.transitions.filter((t) => t.closure === closure).map((t) => [t.id, t]));
  if (transitions.size !== c.script.length) throw new Error(`${closure}: ${c.script.length} scripted calls, ${transitions.size} recorded`);
  const limit = Number(c.parameters.challengeLimit.value);
  const answersNow = (id, answering) => {
    const v = verifiers.get(id);
    if (!v) return true; // the first study's one verifier: a deployment of the build, never varied
    if (genuine(v)) return true;
    if (v.switchable) return (answering || {})[id] === 'on';
    return false;
  };
  const eligible = (id) => {
    const v = verifiers.get(id);
    return genuine(v) && (c.eligible || []).some((e) => genuine(verifiers.get(e)) && helperOf(verifiers.get(e)) === helperOf(v));
  };
  // What is wrong with a call that is sent at this time to a vault in this state; nothing, if it is properly made.
  const faultsOf = (step, state, at) => {
    const faults = [], r = state.request;
    for (const f of FAULT_FIELDS) if (step[f]) faults.push(f);
    if (step.deadline && Number(step.deadline) < at) faults.push('deadline');
    const nonce = NONCE_OF[step.act];
    if (nonce && step.nonce !== undefined && step.nonce !== state[nonce]) faults.push('nonce');
    const signer = step.act === 'spend' || step.act === 'cancelRecovery' ? state.credential : step.act === 'executeRecovery' && r ? r.incoming : null;
    if (signer && step.ecdsaBy !== signer) faults.push('signer');
    if (signer && step.pqBy && step.pqBy !== signer) faults.push('pqSigner');
    if (step.seats) {
      const seats = step.seats.map((x) => Number(x[0]));
      if (seats.length !== 2 || !(seats[0] < seats[1]) || seats[1] >= state.roster.length) faults.push('seats');
      else if (step.seats.some((x) => x.length !== 2 || state.roster[Number(x[0])] !== x[1])) faults.push('seatSigner');
    }
    if (step.incoming && (step.incoming === state.credential || state.roster.includes(step.incoming))) faults.push('party');
    if (step.act === 'initiateVerifierRecovery' && (!eligible(step.incomingVerifier) || step.incomingVerifier === state.verifier || (state.retired || []).includes(step.incomingVerifier))) faults.push('incomingVerifier');
    return faults;
  };
  let state = {
    credential: c.initial.credential, roster: c.initial.roster, verifier: c.initial.verifier || 'build', request: null,
    spendNonce: '0', guardianNonce: '0', cancelNonce: '0', challengesUsed: '0', credentialGeneration: '0', verifierGeneration: '0', assetBalance: c.mint, retired: []
  };
  let ended = '';
  const calls = [];
  for (const step of c.script) {
    const t = transitions.get(step.id);
    if (!t) throw new Error(`${closure}: no record of step ${step.id}`);
    if (t.outcome !== step.expect) throw new Error(`${closure} ${step.id}: recorded ${t.outcome}, planned ${step.expect}`);
    const at = Number(t.minedAt);
    const r = state.request;
    // Every trial runs on a snapshot; what the lab restored must be the state followed here.
    if (t.restored) for (const k of ['assetBalance', 'challengesUsed', 'spendNonce', 'guardianNonce', 'cancelNonce', 'credentialGeneration']) {
      if (state[k] !== undefined && t.restored[k] !== state[k]) throw new Error(`${closure} ${step.id}: ${k} was ${state[k]}, the lab restored ${t.restored[k]}`);
    }
    const phase = !r ? 'none' : at < Number(r.executableAt) ? 'waiting' : at < Number(r.expiresAt) ? 'open' : 'expired';
    const situation = {
      verifier: answersNow(state.verifier, t.answering) ? 'answers' : 'silent', phase,
      kind: r ? (r.replacesVerifier ? 'replacing' : 'ordinary') : 'none',
      count: Number(state.challengesUsed) >= limit ? 'spent' : 'left'
    };
    const faults = step.act === 'replay' ? ['replay'] : faultsOf(step, state, at);
    // What a call that was kept says when it is sent again: nothing, if by now one of the rules above is broken, or if its
    // signatures name an earlier key, verifier or request.
    let again = null;
    if (step.act === 'replay') {
      const kept = calls.find((x) => x.id === step.of);
      if (!kept) throw new Error(`${closure} ${step.id}: sent again, and the script has no call ${step.of} before it`);
      const then = kept.before, asThen = ['credentialGeneration', 'verifierGeneration'].every((k) => (then[k] ?? '0') === (state[k] ?? '0'));
      const itsRequest = !OF_A_REQUEST.includes(kept.act) || (r !== null && then.request !== null && r.initiatedAt === then.request.initiatedAt);
      again = { of: kept.id, act: kept.act, good: asThen && itsRequest && faultsOf(kept.step, state, at).length === 0 };
      if (t.outcome === 'ACCEPT' && !again.good) throw new Error(`${closure} ${step.id}: accepted when it was sent again, though something in it was out of date`);
    }
    const afterRaw = t.after || t.afterTrial || null;
    const after = t.after ? shape(t.after) : null;
    calls.push({
      id: step.id, act: step.act, what: step.what, outcome: t.outcome, trial: Boolean(step.trial), at,
      since: r ? at - Number(r.initiatedAt) : null, ended, situation, key: situationKey(situation), faults, proper: faults.length === 0, again,
      before: { ...state }, after: after || (afterRaw ? shape(afterRaw) : null), step
    });
    if (!step.trial) { state = after; if (t.outcome === 'ACCEPT') ended = ENDS[step.act] ?? ended; }
  }
  return { closure: c, calls };
}

// File the properly made calls of the wall's acts under their situations.
export function cellsOf(calls, acts = ACTS) {
  const cells = {};
  for (const c of calls) {
    if (!c.proper || !acts.includes(c.act)) continue;
    const row = (cells[c.key] ??= {});
    const cell = (row[c.act] ??= { outcome: c.outcome, calls: [] });
    if (cell.outcome !== c.outcome) throw new Error(`two outcomes for ${c.act} in ${c.key}: ${cell.outcome} (${cell.calls.join(', ')}) and ${c.outcome} (${c.id})`);
    cell.calls.push(c.id);
  }
  return cells;
}

// What accepted calls did to the balance the lab recorded, over every recovery vault of a study.
export function balanceEffects({ plan, world, closures }) {
  const out = { spends: 0, spendDelta: null, takeovers: 0, others: 0 };
  for (const closure of closures) {
    for (const c of readVault({ plan, world, closure }).calls) {
      if (c.outcome !== 'ACCEPT' || !c.after) continue;
      const delta = BigInt(c.after.assetBalance) - BigInt(c.before.assetBalance);
      const spend = c.act === 'spend' || (c.act === 'replay' && delta !== 0n);
      if (spend) {
        if (out.spendDelta !== null && out.spendDelta !== delta) throw new Error(`${closure} ${c.id}: a spend changed the balance by ${delta}`);
        out.spendDelta = delta; out.spends++;
      } else {
        if (delta !== 0n) throw new Error(`${closure} ${c.id}: ${c.act} changed the balance by ${delta}`);
        if (c.act === 'executeRecovery') out.takeovers++; else out.others++;
      }
    }
  }
  return out;
}

const digits = (n) => (n === null ? '' : String(n));

// What a call does: a call sent again is the act of the one that was kept.
export const actOf = (c) => (c.again ? c.again.act : c.act);

// The bundle's form of one vault: strings only, and only what the page shows.
export function bundleVault({ plan, world, closure }) {
  const { closure: c, calls } = readVault({ plan, world, closure });
  const out = {};
  for (const k of calls) {
    if (k.act === 'switch') continue;
    out[k.id] = {
      act: actOf(k), what: k.what, outcome: k.outcome, key: k.key, since: digits(k.since),
      used: k.before.challengesUsed, proper: k.proper, faults: k.faults, trial: k.trial
    };
  }
  return {
    closure: c.id, contract: c.contract, mint: c.mint,
    delay: c.parameters.recoveryDelay.value, window: c.parameters.recoveryExpiry.value, limit: c.parameters.challengeLimit.value,
    calls: out, cells: cellsOf(calls)
  };
}
