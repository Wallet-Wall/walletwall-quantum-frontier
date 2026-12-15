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

/**
 * The Horizon: what one threat model implies for each item at this stage. Every line carries its kind and cites, and
 * also what it asserts, so that a check can hold it to the stage (owner review of PR #1: a Horizon explanation never
 * asserts visibility, recoverability, authority or exposure beyond what the selected lifecycle state and explicit
 * assumptions establish):
 *   claims  [{ item, at, form }]   the item is available at stratum `at` in at least `form` (exact: in exactly `form`)
 *           [{ item, public: false }]  nothing about the item is public at this stage
 *   class   the exposure category of the line, for regression tests
 *   window  'spend' only where the line speaks of a confirmation window: a Bitcoin spend awaiting confirmation
 * Sentences that open with Once, If, When or Unless state explicit assumptions about later stages, not this one.
 */
const WHERE = { disclosed: 'known off-chain to its recipients', broadcast: 'observable on the network', recorded: 'in the chain\'s record' };
const many = (it) => /^Public keys\b/.test(it.name);
/** What Shor's algorithm would yield for a public key: a secret that signs. For Ed25519 not the private key itself. */
function secretOf(cfg, it) {
  if (it.scheme === 'ed25519') return { short: 'the secret scalar behind it', note: ' That scalar is enough to sign; the 32-byte private key from which it is derived by hashing would stay unknown.', cites: ['rfc8032-keygen'] };
  if (it.scheme === 'schnorr-secp256k1' && cfg.items.some((x) => x.committedIn === it.id)) return { short: 'the secret for the output key', note: ' That secret is enough to sign for the key path.', cites: ['bip341-q'] };
  return many(it)
    ? { short: 'their private keys', note: ' The script needs only as many of them as it requires signatures.', cites: [] }
    : { short: 'its private key', note: '', cites: [] };
}
/** The sources that define who holds an account's authority, for the configurations that cite them. */
const authorityCites = (cfg) => (cfg.protocol === 'ethereum' ? ['yp-sender', ...['erc4337', 'eip7702-keep'].filter((c) => cfg.stages.some((s) => (s.cites || []).includes(c)))] : []);

export function horizon(M, cfg, si, threat) {
  const lines = [];
  const stage = cfg.stages[si];
  const placed = (id) => effective(stateAt(cfg, si, id));
  for (const it of cfg.items) {
    const s = stateAt(cfg, si, it.id);
    const isKey = hasKind(it, 'public-key');
    if (it.kind === 'private-key' && s.status === 'void') {
      // Three different absences, kept apart (design review 1, findings 1, 2 and 7).
      if (it.voidReason === 'unknown-dlog') {
        // Taproot's unspendable internal key. What it means under the hypothesis depends on whether the output key it
        // sits inside is public at this stage (owner review F1): before the output exists there is nothing to attack.
        const pubKey = it.pub ? itemOf(cfg, it.pub) : null;
        const outKey = pubKey && pubKey.committedIn ? itemOf(cfg, pubKey.committedIn) : null;
        const outShown = Boolean(outKey) && placed(outKey.id).recorded === 'direct';
        if (threat === 'crqc' && outShown) {
          lines.push({ item: it.id, kind: 'conditional', class: 'nums-exposed', cites: ['bip341-nums', 'bip341-q', 'bip360-types', 'bip360-p2mr', 'nist-vuln'], claims: [{ item: outKey.id, at: 'recorded', form: 'direct' }],
            text: `${it.name}: under this hypothesis this does not protect the output. The output key is a public key in the record, and Shor's algorithm would compute the secret for the output key from it directly, without ever learning this one; that secret is enough to sign for the key path. The construction closes the key path against classical attackers only, which is why BIP-360 proposes outputs without a key path.` });
        } else if (threat === 'crqc') {
          lines.push({ item: it.id, kind: 'conditional', class: 'nums-unrevealed', cites: ['bip341-nums', 'bip341-q', 'bip360-p2mr', 'nist-vuln'], claims: outKey ? [{ item: outKey.id, public: false }] : [],
            text: `${it.name}: nothing about this output is public at this stage, so under this hypothesis there is nothing to attack yet. The construction closes the key path against classical attackers only. If the output is created, its output key will be a public key in the record, and Shor's algorithm could compute the secret for the output key from it without ever learning this one: it would not protect the output then. That is why BIP-360 proposes outputs without a key path.` });
        } else {
          lines.push({ item: it.id, kind: 'published', class: outShown ? 'nums-exposed' : 'nums-unrevealed', cites: ['bip341-nums', 'bip341-dl'], claims: [],
            text: `${it.name}: no one knows it. The internal key is built from a point whose discrete logarithm no one knows, so under the discrete logarithm assumption signing for the key path is believed infeasible: the key path is unusable in practice.` });
        }
      } else if (it.voidReason === 'unknown-preimage') {
        // A contract address: keys whose 160-bit address would match are expected to exist, but none is known; and a
        // matching key would not by that fact hold the account's authority, which its code defines (owner review).
        lines.push(threat === 'crqc'
          ? { item: it.id, kind: 'conditional', class: 'no-known-key', cites: ['yp-addr', 'ql04-160', 'ql04-grover', 'erc4337'], claims: [{ item: it.id, public: false }], text: `${it.name}: no one knows one, and nothing public is a public key for this address, so Shor's algorithm has nothing to work on. Finding a key whose address matches would be a search against a 160-bit hash: QL-04 notes that 160-bit identifiers are weaker than 256-bit ones, and that a Grover query count is far from a cost. A matching key would not by itself hold authority over the account: that is defined by the account's code, and what protocol rules would let such a key do is not modelled here.` }
          : { item: it.id, kind: 'published', class: 'no-known-key', cites: ['yp-addr', 'eip1014', 'erc4337'], claims: [], text: `${it.name}: no one knows one. The address is the rightmost 160 bits of a hash of code and inputs, so keys whose address would match are expected to exist, but finding one is a search believed infeasible for classical computers. A matching key would not by itself hold authority over the account: that is defined by the account's code, and what protocol rules would let such a key do is not modelled here.` });
      } else {
        lines.push({ item: it.id, kind: 'published', class: 'no-key', cites: ['sol-pda', 'sol-derive', 'sol-oncurve', 'rfc8032-dec'], claims: [],
          text: `${it.name}: none exists, under any threat model. The address is not a point of the curve, so no key corresponds to it, and nothing could verify a signature by it.` });
        if (threat === 'crqc') {
          // Owner review F3: the signer of the documented pattern is not an item of this configuration, so it is named
          // only as a condition, and the account's governance only as far as this stage establishes it.
          const acct = it.account ? itemOf(cfg, it.account) : null;
          const created = Boolean(acct) && placed(acct.id).recorded === 'direct';
          lines.push({ item: it.id, kind: 'conditional', class: 'no-key-governance', cites: ['sol-pda-acct', 'sol-addr'], claims: !acct ? [] : created ? [{ item: acct.id, at: 'recorded', form: 'direct' }] : [{ item: acct.id, public: false }],
            text: `Under this hypothesis there is still no key to compute for this address. ${!acct ? 'No account is linked to this address in the model.' : created ? 'The account is governed by its program.' : 'The account does not exist yet, so nothing about it is public.'} If the program also requires a signer, as the documented example does, that signer's key would carry the exposure according to its own history, which this configuration does not model; the Solana wallet configuration shows one such history. Whether, and by which key, the program itself can be changed is not modelled here.` });
        }
      }
      continue;
    }
    if (!isKey || s.status === 'void' || !ECDLP.has(it.scheme) || (threat !== 'classical' && threat !== 'crqc')) continue;
    const e = effective(s);
    const open = ['recorded', 'broadcast', 'disclosed'].find((k) => e[k] === 'direct' || e[k] === 'recoverable');
    const how = open ? (e[open] === 'recoverable' ? 'recoverable from a signature' : 'in the clear') : null;
    const sec = secretOf(cfg, it);
    const they = many(it);
    // What the commitment is: a hash of stated length, or Taproot's tweak inside an output key that is itself public.
    const host = it.committedIn ? itemOf(cfg, it.committedIn) : null;
    const inPublicKey = Boolean(host && hasKind(host, 'public-key') && ECDLP.has(host.scheme) && placed(host.id).recorded === 'direct');
    const commitWords = inPublicKey ? 'only a commitment to it is public, inside the output key' : `only a ${it.bits || ''}${it.bits ? '-bit ' : ''}hash of ${they ? 'them' : 'it'} is public`;
    const openClaim = open ? [{ item: it.id, at: open, form: e[open] }] : [];
    const commitClaims = [{ item: it.id, at: 'recorded', form: 'committed', exact: true }, ...(inPublicKey ? [{ item: host.id, at: 'recorded', form: 'direct' }] : [])];
    const heldLine = (text) => ({ item: it.id, kind: threat === 'crqc' ? 'conditional' : 'published', class: 'held', cites: [], claims: [{ item: it.id, public: false }], text });
    if (!open && e.recorded !== 'committed') {
      lines.push(heldLine(threat === 'crqc' ? `${it.name}: held only; there is nothing public to attack.` : `${it.name}: held only; nothing about ${they ? 'them' : 'it'} is public.`));
      continue;
    }
    if (threat === 'classical') {
      if (open) lines.push({ item: it.id, kind: 'published', class: open === 'recorded' ? 'long' : open === 'broadcast' ? (cfg.protocol === 'bitcoin' ? 'spend' : 'account') : 'disclosed', cites: ['bip341-dl', ...sec.cites], claims: openClaim,
        text: `${it.name}: ${WHERE[open]}, ${how}. Under the discrete logarithm assumption, computing ${sec.short} from ${they ? 'them' : 'it'} is believed infeasible for classical computers.` });
      else lines.push({ item: it.id, kind: 'published', class: inPublicKey ? 'tweak' : 'hash', cites: inPublicKey ? ['bip341-q'] : ['bip341-hash'], claims: commitClaims,
        text: inPublicKey ? `${it.name}: ${commitWords}. Recovering it from the output key is believed infeasible for classical computers.` : `${it.name}: ${commitWords}. Finding a key that matches the hash is believed infeasible for classical computers.` });
    } else if (threat === 'crqc') {
      const controls = `In this synthetic history, what ${they ? 'the keys control' : 'the key controls'} at this stage is ${stage.controls}.`;
      const itControls = `in this synthetic history, what it controls at this stage is ${stage.controls}.`;
      if (open === 'recorded') {
        lines.push({ item: it.id, kind: 'conditional', class: 'long', cites: ['nist-vuln', 'bip360-exp', ...sec.cites], claims: openClaim,
          text: `${it.name}: in the chain's record, ${how}. Under this hypothesis Shor's algorithm could compute ${sec.short} from the record at any later time: a long-exposure attack.${sec.note} ${controls}` });
      } else if (open === 'broadcast' && cfg.protocol === 'bitcoin') {
        // Owner review F2: the confirmation window bounds interference with THIS spend, not the key's exposure.
        const hashed = e.recorded === 'committed' && !inPublicKey;
        lines.push({ item: it.id, kind: 'conditional', class: 'spend', window: 'spend', cites: ['nist-vuln', 'bip360-exp', ...(hashed ? ['bip341-weak'] : []), 'btc-reorg', ...sec.cites], claims: [...openClaim, ...(e.recorded === 'committed' ? commitClaims : [])],
          text: `${it.name}: observable on the network while the spend awaits confirmation, ${how}. Under this hypothesis, interfering with this spend would mean computing ${sec.short} and getting a conflicting spend of the same output confirmed first: a short-exposure attack, bounded by this spend's confirmation.${sec.note}${hashed ? ` The hash in the record does not protect ${they ? 'the keys' : 'the key'} during this window.` : ''} A confirmed spend can still be reorganized away, so this window narrows with depth rather than closing at the first block. The window bounds interference with this spend only: confirmation does not make ${they ? 'the keys secret' : 'the key secret'} again, since whoever saw ${they ? 'them keeps them' : 'it keeps it'}. Once the spend is recorded, so ${they ? 'are the keys' : 'is the key'}.${inPublicKey ? ' The output key it is committed in is already a public key in the record, so under this hypothesis the output was exposed before this spend revealed this key.' : ''}` });
      } else if (open === 'broadcast') {
        // Owner review F2: an account key's authority outlasts the transaction that reveals it.
        lines.push({ item: it.id, kind: 'conditional', class: 'account', cites: ['nist-vuln', 'bip360-exp', ...authorityCites(cfg), ...sec.cites], claims: openClaim,
          text: `${it.name}: ${how === 'recoverable from a signature' ? 'recoverable from the pending transaction\'s signature' : 'in the clear'} by anyone who sees it on the network. Under this hypothesis whoever sees it could compute ${sec.short}.${sec.note} That key's authority is not limited to this transaction: ${itControls} The exposure does not end when the transaction is included: whoever computed the key keeps it. Once the transaction is included, the signature also makes the key recoverable from the record.` });
      } else if (open === 'disclosed') {
        lines.push({ item: it.id, kind: 'conditional', class: 'disclosed', cites: ['nist-vuln', 'erc191-rec', 'eip712', ...authorityCites(cfg), ...sec.cites], claims: openClaim,
          text: `${it.name}: recoverable by anyone who holds the signed message: the recipient, and whoever it passes the message to. The chain's record does not show it, unless someone submits the signature on-chain. Under this hypothesis whoever holds the message could compute ${sec.short}.${sec.note} That key's authority is not limited to this message: ${itControls} The message stays recoverable for as long as anyone keeps it.` });
      } else if (inPublicKey) {
        lines.push({ item: it.id, kind: 'conditional', class: 'tweak', cites: ['bip360-types', 'bip341-q', 'nist-vuln'], claims: commitClaims,
          text: `${it.name}: ${commitWords}. Under this hypothesis that does not protect the output: the output key is a public key in the record, and Shor's algorithm would compute the secret for the output key from it directly.` });
      } else {
        lines.push({ item: it.id, kind: 'conditional', class: 'hash', cites: ['ql04-grover', ...(it.bits === '160' ? ['ql04-160'] : []), 'nist-sym'], claims: commitClaims,
          text: `${it.name}: ${commitWords}. Shor's algorithm does not invert a hash; the generic attack is a search, and a Grover query count is far from a cost.${it.bits === '160' ? ' A 160-bit hash leaves less margin than a 256-bit one.' : ''}` });
      }
    }
  }
  if (threat === 'pq') {
    const p = M.PQ_PATHS[cfg.protocol];
    lines.push({ item: null, kind: p.kind, class: 'pq-path', cites: p.cites, claims: [], text: p.text });
    if (cfg.conditional) lines.push({ item: null, kind: 'conditional', class: 'pq-account', cites: ['erc4337', 'erc1271', 'eip7951'], claims: [], text: cfg.conditional });
    lines.push({ item: null, kind: 'published', class: 'pq-dual', cites: ['nist-dual'], claims: [], text: 'A dual signature is accepted only if every component verifies, and NIST notes that the security properties of such combinations need careful analysis.' });
  }
  return lines;
}

/**
 * The Horizon invariant, checked for every configuration, stage and threat model. Returns violations; empty means
 * every line asserts only what its stage establishes. `lines` may be supplied to check text that horizon() did not
 * write (the failing controls do this).
 */
const ASSERTS = [
  // [what a plain (non-conditional) sentence says, the claim that must back it]
  [/\bin the (chain's )?record\b|\bfrom the record\b/, (c) => c.at === 'recorded', 'a place in the record'],
  [/\bon the network\b|\bawaits confirmation\b|\bpending\b/, (c) => c.at === 'broadcast', 'a place on the network'],
  [/\boff-chain\b|\bholds? the (signed )?message\b/, (c) => c.at === 'disclosed', 'an off-chain disclosure'],
  [/\brecoverable\b/, (c) => c.form === 'recoverable', 'recoverability'],
  [/\blong-exposure\b/, (c) => c.at === 'recorded' && (c.form === 'direct' || c.form === 'recoverable'), 'a key in the record'],
];
const NONE_PUBLIC = /\bnothing (about [^.]*?)?(is )?public\b|\bheld only\b|\bnothing public to attack\b/;
const CONDITIONAL = /^(Once|If|When|Unless)\b/;
const FORBIDDEN = [
  [/\b(would|will|could|can|does) (grant|give|confer)\b|\bgains? (control|authority)\b/, 'implies that finding a key grants authority'],
  [/\bimpossible\b|\bcannot be (computed|inverted|found|recovered)\b|\bno one can (sign|compute|find)\b|\bunbreakable\b/, 'states hardness as impossibility, not computational infeasibility'],
];
export function checkHorizonLines(M, cfg, si, threat, lines) {
  const bad = [];
  const where = `${cfg.id}/${cfg.stages[si].id}/${threat}`;
  const v = (l, msg) => bad.push(`${where}${l.item ? `/${l.item}` : ''}: ${msg}`);
  for (const l of lines) {
    const claims = l.claims || [];
    for (const c of claims) {
      const it = itemOf(cfg, c.item);
      if (!it) { v(l, `claim about an unknown item ${c.item}`); continue; }
      const e = effective(stateAt(cfg, si, c.item));
      if (c.public === false) { if (e.disclosed || e.broadcast || e.recorded) v(l, `claims ${c.item} is not public, but it is`); continue; }
      const got = e[c.at];
      if (!got || (c.exact ? got !== c.form : FORM_RANK[got] < FORM_RANK[c.form])) v(l, `claims ${c.item} is ${c.at}.${c.form}, but the stage has it ${got ? `${c.at}.${got}` : `not ${c.at}`}`);
    }
    const plain = l.item === null || l.item === undefined ? [] : l.text.split(/(?<=[.:;])\s+/).filter((x) => !CONDITIONAL.test(x));
    for (const sentence of plain) {
      if (NONE_PUBLIC.test(sentence)) { if (!claims.some((c) => c.public === false)) v(l, `says nothing is public without a claim that backs it: "${sentence.slice(0, 70)}"`); continue; }
      for (const [re, ok, what] of ASSERTS) if (re.test(sentence) && !claims.some((c) => c.public !== false && ok(c))) v(l, `asserts ${what} that its stage does not establish: "${sentence.slice(0, 70)}"`);
    }
    for (const [re, what] of FORBIDDEN) if (re.test(l.text)) v(l, what);
    // Confirmation windows: only a Bitcoin spend awaiting confirmation has one, it bounds that spend only, and the
    // key it revealed stays revealed (owner review F2).
    const speaksOfWindow = /\bwindow\b|\bshort-exposure\b|\bbefore (it is |the spend is |the transaction is )?confirm/.test(l.text);
    if (speaksOfWindow || l.window) {
      const key = claims.find((c) => c.at === 'broadcast' && c.item === l.item);
      const e = l.item ? effective(stateAt(cfg, si, l.item)) : {};
      if (l.window !== 'spend') v(l, 'speaks of a confirmation window without declaring one');
      else if (cfg.protocol !== 'bitcoin') v(l, 'a confirmation window bounds a Bitcoin spend; on this protocol the key\'s authority outlasts the transaction');
      else if (!key || e.recorded === 'direct' || e.recorded === 'recoverable') v(l, 'a confirmation window applies only to a key first revealed by a spend that awaits confirmation');
      if (!/does not make (the key|the keys|it|them) secret again/.test(l.text)) v(l, 'a window line must say that confirmation does not make the key secret again');
    }
    // Ed25519: Shor's algorithm yields the secret scalar, not the 32-byte private key it is hashed from.
    const it = l.item && itemOf(cfg, l.item);
    if (it && it.scheme === 'ed25519' && /Shor/.test(l.text) && (!/secret scalar/.test(l.text) || /compute (its|the) private key/.test(l.text))) v(l, 'Ed25519: Shor\'s algorithm yields the secret scalar, not the private key it is hashed from');
  }
  return bad;
}
export function checkHorizon(M) {
  const bad = [];
  for (const cfg of M.CONFIGS) cfg.stages.forEach((_, si) => {
    for (const t of M.THREATS.map((x) => x.id)) bad.push(...checkHorizonLines(M, cfg, si, t, horizon(M, cfg, si, t)));
  });
  return bad;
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
