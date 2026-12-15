/**
 * Queries over the exposure model (model-data.js), and the invariants every model must satisfy.
 * Pure: no DOM, no clock, no network. The page and the node tests call the same functions, so what the page shows
 * is what the tests check. `M` is the model data object (STRATA, CITES, CONFIGS, THREATS, PQ_PATHS, MILESTONES).
 */

export const STRATUM_RANK = { held: 0, disclosed: 1, broadcast: 2, recorded: 3 };
export const FORM_RANK = { committed: 1, recoverable: 2, direct: 3 };
const ECDLP = new Set(['ecdsa-secp256k1', 'schnorr-secp256k1', 'ed25519']);
const RECOVERABLE_SCHEMES = new Set(['ecdsa-secp256k1']);

/** A state value as { status, places }: status none | void | held | placed; places [{ stratum, form }]. */
export function parseState(v) {
  if (v === 'none' || v === 'void' || v === 'held') return { status: v, places: [] };
  const list = Array.isArray(v) ? v : [v];
  const places = list.map((s) => {
    const [stratum, form] = String(s).split('.');
    if (!(stratum in STRATUM_RANK) || stratum === 'held' || !(form in FORM_RANK)) throw new RangeError(`bad state "${s}"`);
    return { stratum, form };
  });
  return { status: 'placed', places };
}

export const configById = (M, id) => M.CONFIGS.find((c) => c.id === id);
export const itemOf = (cfg, id) => cfg.items.find((i) => i.id === id);
export const hasKind = (item, kind) => item.kind === kind || item.also === kind;

/**
 * What each audience can obtain. The record is public, so anything recorded is also available to the network and
 * to any counterparty: the effective form at a stratum is the strongest form placed at that stratum or a wider one.
 */
export function effective(state) {
  const out = { held: null, disclosed: null, broadcast: null, recorded: null };
  if (state.status === 'none' || state.status === 'void') return out;
  out.held = 'direct';
  for (const s of ['disclosed', 'broadcast', 'recorded']) {
    let best = null;
    for (const p of state.places) {
      if (STRATUM_RANK[p.stratum] >= STRATUM_RANK[s] && (!best || FORM_RANK[p.form] > FORM_RANK[best])) best = p.form;
    }
    out[s] = best;
  }
  return out;
}

export function stateAt(cfg, stageIndex, itemId) {
  const stage = cfg.stages[stageIndex];
  if (!stage) throw new RangeError(`no stage ${stageIndex} in ${cfg.id}`);
  return parseState(stage.states[itemId]);
}

/** The widest audience that can obtain the item in one of `forms`, or null. */
export function widest(state, forms) {
  let best = null;
  for (const p of state.places) if (forms.includes(p.form) && (!best || STRATUM_RANK[p.stratum] > STRATUM_RANK[best])) best = p.stratum;
  return best;
}

/** The seven distinctions the exhibit keeps apart, for one configuration at one stage. */
export function concepts(cfg, si) {
  const at = (it) => stateAt(cfg, si, it.id);
  const keys = cfg.items.filter((i) => hasKind(i, 'public-key'));
  return {
    address: cfg.items.filter((i) => hasKind(i, 'identifier')).map((i) => ({ item: i.id, visible: widest(at(i), ['direct']) })),
    publicKeyVisible: keys.map((i) => ({ item: i.id, at: at(i).status === 'void' ? null : widest(at(i), ['direct']) })),
    publicKeyRecoverable: keys.map((i) => ({ item: i.id, at: widest(at(i), ['recoverable']) })),
    publicKeyCommitted: keys.map((i) => ({ item: i.id, at: widest(at(i), ['committed']) })),
    signatureVisible: cfg.items.filter((i) => hasKind(i, 'signature') && !i.other).map((i) => ({ item: i.id, at: widest(at(i), ['direct']), exists: at(i).status !== 'void' })),
    privateKeyExposed: cfg.items.filter((i) => i.kind === 'private-key').some((i) => at(i).places.length > 0),
    compromise: false,
  };
}

/** Words for a state: the widest public placement and its form, with any narrower, stronger placement. */
export function stateWords(state, item) {
  if (state.status === 'none') return { head: 'Not yet', tail: '' };
  if (state.status === 'void') return { head: item && ['unknown-dlog', 'unknown-preimage'].includes(item.voidReason) ? 'No known key' : 'Does not exist', tail: '' };
  if (state.status === 'held') return { head: 'Held only', tail: '' };
  const names = { committed: 'commitment only', recoverable: 'recoverable', direct: 'in the clear' };
  const sorted = state.places.slice().sort((a, b) => STRATUM_RANK[b.stratum] - STRATUM_RANK[a.stratum]);
  const [top, ...rest] = sorted;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  return { head: `${cap(top.stratum)}: ${names[top.form]}`, tail: rest.map((p) => `${p.stratum}: ${names[p.form]}`).join('; ') };
}

export const milestoneRank = (M, id) => M.MILESTONES.findIndex((m) => m.id === id);
/** The last stage whose milestone is at or before `milestone`; -1 when the configuration has none. */
export function stageAtMilestone(M, cfg, milestone) {
  const r = milestoneRank(M, milestone);
  let found = -1;
  cfg.stages.forEach((s, i) => { if (milestoneRank(M, s.milestone) <= r) found = i; });
  return found;
}

/** The items whose state changed on entering stage si (all items at stage 0). */
export function changedAt(cfg, si) {
  if (si === 0) return cfg.items.map((i) => i.id);
  const a = cfg.stages[si - 1].states; const b = cfg.stages[si].states;
  return cfg.items.filter((i) => JSON.stringify(a[i.id]) !== JSON.stringify(b[i.id])).map((i) => i.id);
}

/** The Horizon: what one threat model implies for each item at this stage. Every line carries its kind and cites. */
export function horizon(M, cfg, si, threat) {
  const lines = [];
  const stage = cfg.stages[si];
  for (const it of cfg.items) {
    const s = stateAt(cfg, si, it.id);
    const isKey = hasKind(it, 'public-key');
    if (it.kind === 'private-key' && s.status === 'void') {
      // Three different absences, kept apart (design review 1, findings 1, 2 and 7).
      if (it.voidReason === 'unknown-dlog') {
        // Taproot's unspendable internal key: it guards nothing against a quantum computer, because the output key
        // itself has been a public key in the record since the output was created.
        lines.push(threat === 'crqc'
          ? { item: it.id, kind: 'conditional', cites: ['bip341-nums', 'bip360-types', 'bip360-p2mr', 'nist-vuln'], text: `${it.name}: under this hypothesis this does not protect the output. The output key has been in the record since the output was created, and Shor's algorithm would compute the key-path private key from the output key directly, without ever learning this one. The construction closes the key path against classical attackers only, which is why BIP-360 proposes outputs without a key path.` }
          : { item: it.id, kind: 'published', cites: ['bip341-nums'], text: `${it.name}: no one knows it. The internal key is built so that its discrete logarithm is unknown, which makes the key path unspendable.` });
      } else if (it.voidReason === 'unknown-preimage') {
        // A contract address: keys whose 160-bit address would match exist, but none is known.
        lines.push(threat === 'crqc'
          ? { item: it.id, kind: 'conditional', cites: ['yp-addr', 'ql04-160', 'ql04-grover'], text: `${it.name}: no one knows one, and nothing public is a key for this address, so Shor's algorithm has nothing to work on. Finding a key whose address matches would be a search against a 160-bit hash: QL-04 notes that 160-bit identifiers are weaker than 256-bit ones, and that a Grover query count is far from a cost. Authority rests on the account's code.` }
          : { item: it.id, kind: 'published', cites: ['yp-addr', 'eip1014'], text: `${it.name}: no one knows one. The address is the last 160 bits of a hash of code and inputs, so keys whose address would match exist, but finding one means searching for a key whose address matches. Authority rests on the account's code.` });
      } else {
        lines.push({ item: it.id, kind: 'published', cites: ['sol-pda', 'sol-derive', 'sol-oncurve', 'rfc8032-dec'],
          text: `${it.name}: none exists, under any threat model. The address is not a point of the curve, so no key corresponds to it, and nothing could verify a signature by it.` });
        if (threat === 'crqc') lines.push({ item: it.id, kind: 'conditional', cites: ['sol-pda-acct', 'sol-addr', 'nist-vuln'], text: 'Under this hypothesis the exposure moves to the keys the program trusts. The account is governed by its program, and the documented pattern also requires a signer, here the wallet whose address is one of the seeds and is already in the record. Whether, and by which key, the program itself can be changed is outside the pinned sources.' });
      }
      continue;
    }
    if (!isKey || s.status === 'void' || !ECDLP.has(it.scheme)) continue;
    const e = effective(s);
    const open = ['recorded', 'broadcast', 'disclosed'].find((k) => e[k] === 'direct' || e[k] === 'recoverable');
    const how = open ? (e[open] === 'recoverable' ? 'recoverable from a signature' : 'in the clear') : null;
    // What the commitment is: a hash of stated length, or Taproot's tweak inside an output key that is itself public.
    const host = it.committedIn ? itemOf(cfg, it.committedIn) : null;
    const inPublicKey = host && hasKind(host, 'public-key') && ECDLP.has(host.scheme) && effective(stateAt(cfg, si, host.id)).recorded === 'direct';
    const commitWords = inPublicKey ? 'only a commitment to it is public, inside the output key' : `only a ${it.bits || ''}${it.bits ? '-bit ' : ''}hash of it is public`;
    if (threat === 'classical') {
      if (open) lines.push({ item: it.id, kind: 'published', cites: ['bip341-dl'], text: `${it.name}: ${open === 'disclosed' ? 'known off-chain to its recipients' : open === 'broadcast' ? 'observable on the network' : 'in the chain\'s record'}, ${how}. Under the assumption that the discrete logarithm problem is hard, its private key cannot be computed from it.` });
      else if (e.recorded === 'committed') lines.push({ item: it.id, kind: 'published', cites: inPublicKey ? ['bip341-q'] : ['bip341-hash'], text: `${it.name}: ${commitWords}. Under the classical assumption the commitment cannot be inverted.` });
      else lines.push({ item: it.id, kind: 'published', cites: [], text: `${it.name}: held only; nothing about it is public.` });
    } else if (threat === 'crqc') {
      const btc = cfg.protocol === 'bitcoin';
      if (open === 'recorded') lines.push({ item: it.id, kind: 'conditional', cites: ['nist-vuln', 'bip360-exp'], text: `${it.name}: in the chain's record, ${how}. Under this hypothesis Shor's algorithm would compute its private key from the record at any later time: a long-exposure attack. In this synthetic history the key controls ${stage.controls}.` });
      else if (open === 'broadcast') lines.push({ item: it.id, kind: 'conditional', cites: ['nist-vuln', 'bip360-exp', ...(e.recorded === 'committed' ? ['bip341-weak'] : []), ...(btc ? ['btc-reorg'] : [])], text: `${it.name}: observable while the transaction awaits confirmation, ${how}. Under this hypothesis an attack would have to finish within that window: a short-exposure attack.${e.recorded === 'committed' ? ' The hash in the record does not protect the key during this window.' : ''}${btc ? ' On Bitcoin a confirmed spend can still be reorganized away, so the window narrows with depth rather than closing at the first block.' : ''}` });
      else if (open === 'disclosed') lines.push({ item: it.id, kind: 'conditional', cites: ['nist-vuln', 'erc191-rec', 'eip712'], text: `${it.name}: recoverable by anyone who holds the signed message: the recipient, and whoever it passes the message to. The chain's record does not show it, unless someone submits the signature on-chain. Under this hypothesis whoever holds the message could compute the private key.` });
      else if (e.recorded === 'committed' && inPublicKey) lines.push({ item: it.id, kind: 'conditional', cites: ['bip360-types', 'nist-vuln'], text: `${it.name}: ${commitWords}. Under this hypothesis that does not protect the output: the output key is a public key in the record, and Shor's algorithm would compute its private key directly.` });
      else if (e.recorded === 'committed') lines.push({ item: it.id, kind: 'conditional', cites: ['ql04-grover', ...(it.bits === '160' ? ['ql04-160'] : []), 'nist-sym'], text: `${it.name}: ${commitWords}. Shor's algorithm does not invert a hash; the generic attack is a search, and a Grover query count is far from a cost.${it.bits === '160' ? ' A 160-bit hash leaves less margin than a 256-bit one.' : ''}` });
      else lines.push({ item: it.id, kind: 'conditional', cites: [], text: `${it.name}: held only; there is nothing public to attack.` });
    }
  }
  if (threat === 'pq') {
    const p = M.PQ_PATHS[cfg.protocol];
    lines.push({ item: null, kind: p.kind, cites: p.cites, text: p.text });
    if (cfg.conditional) lines.push({ item: null, kind: 'conditional', cites: ['erc4337', 'erc1271', 'eip7951'], text: cfg.conditional });
    lines.push({ item: null, kind: 'published', cites: ['nist-dual'], text: 'A dual signature is accepted only if every component verifies, and NIST notes that the security properties of such combinations need careful analysis.' });
  }
  return lines;
}

/** One cell of the comparison: every item of a column at one stage, strongest public placement first. */
export const COLUMNS = [
  { id: 'identifier', name: 'Identifier' },
  { id: 'public-key', name: 'Public keys' },
  { id: 'signature', name: 'Signatures' },
  { id: 'conditions', name: 'Spending conditions' },
  { id: 'private-key', name: 'Private keys' },
];
export function cell(cfg, si, column) {
  if (si < 0) return [];
  return cfg.items.filter((i) => hasKind(i, column) && !i.other).map((i) => {
    const s = stateAt(cfg, si, i.id);
    return { item: i.id, name: i.name, status: s.status, voidReason: i.voidReason || null, words: stateWords(s, i), eff: effective(s) };
  });
}

/** Every rule a model must keep. Returns a list of violations; an empty list means the model is admissible. */
export function checkModel(M) {
  const bad = [];
  const v = (cfg, msg) => bad.push(`${cfg.id}: ${msg}`);
  for (const cfg of M.CONFIGS) {
    let lastRank = -1;
    cfg.stages.forEach((stage, si) => {
      const r = milestoneRank(M, stage.milestone);
      if (r < 0) v(cfg, `stage ${stage.id}: unknown milestone ${stage.milestone}`);
      if (r < lastRank) v(cfg, `stage ${stage.id}: milestones go backwards`);
      lastRank = r;
      for (const c of stage.cites) if (!M.CITES[c]) v(cfg, `stage ${stage.id}: unknown citation ${c}`);
      if (!stage.cites.length) v(cfg, `stage ${stage.id}: no citation`);
      for (const it of cfg.items) {
        if (!(it.id in stage.states)) { v(cfg, `stage ${stage.id}: no state for ${it.id}`); continue; }
        let s;
        try { s = parseState(stage.states[it.id]); } catch (e) { v(cfg, `stage ${stage.id}: ${it.id}: ${e.message}`); continue; }
        // R1: a private key never leaves its holder (this exhibit models no compromise).
        if (it.kind === 'private-key' && s.places.length) v(cfg, `stage ${stage.id}: private key ${it.id} placed beyond its holder`);
        // R2: void is structural, so it holds at every stage or none, and only void items carry a void reason.
        if ((s.status === 'void') !== Boolean(it.voidReason)) v(cfg, `stage ${stage.id}: ${it.id} void status disagrees with its voidReason`);
        // R3: only ECDSA public keys can be recovered from a signature (BIP-340, RFC 8032 commit to the key).
        if (s.places.some((p) => p.form === 'recoverable') && !(RECOVERABLE_SCHEMES.has(it.scheme) && it.recoverFrom)) v(cfg, `stage ${stage.id}: ${it.id} recoverable without an ECDSA recovery source`);
        // R4: a recoverable placement needs its signature in the clear at the same or a wider stratum.
        // (Without a recovery source R3 has already refused it; the checker reports, it never throws.)
        for (const p of s.places.filter((x) => x.form === 'recoverable' && Boolean(it.recoverFrom))) {
          const sig = parseState(stage.states[it.recoverFrom]);
          if (!effective(sig)[p.stratum] || effective(sig)[p.stratum] !== 'direct') v(cfg, `stage ${stage.id}: ${it.id} recoverable at ${p.stratum} without its signature there`);
        }
        // R5: completeness: wherever the signature is in the clear, a recoverable key is at least recoverable.
        if (it.recoverFrom && RECOVERABLE_SCHEMES.has(it.scheme)) {
          const sig = effective(parseState(stage.states[it.recoverFrom]));
          const key = effective(s);
          for (const k of ['disclosed', 'broadcast', 'recorded']) {
            if (sig[k] === 'direct' && !(key[k] && FORM_RANK[key[k]] >= FORM_RANK.recoverable)) v(cfg, `stage ${stage.id}: signature of ${it.id} public at ${k} but key not recoverable there`);
          }
        }
        // R6: a commitment needs the item it is committed in to be public at that stratum.
        for (const p of s.places.filter((x) => x.form === 'committed')) {
          if (!it.committedIn) { v(cfg, `stage ${stage.id}: ${it.id} committed with no committedIn`); continue; }
          const host = effective(parseState(stage.states[it.committedIn]));
          if (!host[p.stratum]) v(cfg, `stage ${stage.id}: ${it.id} committed in ${it.committedIn}, which is not public at ${p.stratum}`);
        }
        // R7: nothing becomes less available as a lifecycle advances. This is about DISCLOSURE, which is never withdrawn
        // (copies may exist even if a block is later reorganized); the ledger's finality is separate and protocol-specific (FINALITY).
        if (si > 0) {
          const prev = parseState(cfg.stages[si - 1].states[it.id]);
          if (prev.status !== 'none' && s.status === 'none') v(cfg, `stage ${stage.id}: ${it.id} ceased to exist`);
          const a = effective(prev); const b = effective(s);
          for (const k of ['disclosed', 'broadcast', 'recorded']) {
            if (a[k] && (!b[k] || FORM_RANK[b[k]] < FORM_RANK[a[k]])) v(cfg, `stage ${stage.id}: ${it.id} less available at ${k} than before`);
          }
        }
      }
    });
  }
  return bad;
}
