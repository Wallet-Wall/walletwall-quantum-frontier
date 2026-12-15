/**
 * The page's state and what it shows, as pure functions: reduce(M, state, action) and render*(...) return plain
 * values and HTML strings. app.js only assigns their output and adds motion over it, so what is drawn is always a
 * function of the current state, never of the order in which controls were pressed. Every value from the bundle
 * is escaped before it joins markup.
 */
import { configById, stateAt, parseState, effective, stateWords, changedAt, concepts, horizon, cell, COLUMNS, stageAtMilestone, hasKind, itemOf } from './model.js';

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const PROTOCOLS = [{ id: 'ethereum', name: 'Ethereum' }, { id: 'bitcoin', name: 'Bitcoin' }, { id: 'solana', name: 'Solana' }];
const STRATA_TOP_DOWN = ['recorded', 'broadcast', 'disclosed', 'held'];
const MATRIX_MILESTONES = ['shared', 'broadcast', 'recorded', 'later'];

// ------------------------------------------------------------------------------------------------ state
export function initial(M) {
  return { protocol: 'ethereum', config: 'eth-eoa', stage: 3, threat: 'crqc', milestone: 'recorded', field: 'pk' };
}
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
/** Move to another configuration at the same point of its own lifecycle (by milestone). */
function enter(M, state, cfgId) {
  const from = configById(M, state.config);
  const to = configById(M, cfgId);
  const milestone = from.stages[state.stage].milestone;
  const si = stageAtMilestone(M, to, milestone);
  const field = FIELDS_OF(M, to).some((f) => f.id === state.field) ? state.field : null;
  return { ...state, protocol: to.protocol, config: to.id, stage: si < 0 ? 0 : si, field };
}
export function reduce(M, state, a) {
  const cfg = configById(M, state.config);
  switch (a.type) {
    case 'protocol': {
      if (!PROTOCOLS.some((p) => p.id === a.id)) return state;
      if (a.id === state.protocol) return state;
      return enter(M, state, M.CONFIGS.find((c) => c.protocol === a.id).id);
    }
    case 'config': return configById(M, a.id) ? enter(M, state, a.id) : state;
    case 'stage': return { ...state, stage: clamp(Number(a.index) | 0, 0, cfg.stages.length - 1) };
    case 'next': return { ...state, stage: clamp(state.stage + 1, 0, cfg.stages.length - 1) };
    case 'prev': return { ...state, stage: clamp(state.stage - 1, 0, cfg.stages.length - 1) };
    case 'threat': return M.THREATS.some((t) => t.id === a.id) ? { ...state, threat: a.id } : state;
    case 'milestone': return MATRIX_MILESTONES.includes(a.id) ? { ...state, milestone: a.id } : state;
    case 'field': return FIELDS_OF(M, cfg).some((f) => f.id === a.id) ? { ...state, field: a.id } : state;
    case 'row': {
      const to = configById(M, a.id);
      if (!to) return state;
      const si = stageAtMilestone(M, to, state.milestone);
      return { ...state, protocol: to.protocol, config: to.id, stage: si < 0 ? 0 : si, field: null };
    }
    case 'reset': return initial(M);
    default: return state;
  }
}
const FIELDS_OF = (M, cfg) => (M.FIELDS && M.FIELDS[cfg.id]) || [];

/**
 * Motion is allowed only for a forward step of one stage within one configuration: that is a real state
 * transition. A jump, a step back or a change of configuration is shown at rest: information never leaves the
 * record, so it is never animated downward. Returns the items to register, the one nearest the edge first.
 */
export function motionPlan(M, prev, next) {
  if (!prev || prev.config !== next.config || next.stage !== prev.stage + 1) return [];
  const cfg = configById(M, next.config);
  const ids = changedAt(cfg, next.stage);
  const order = cfg.items.map((i) => i.id).filter((id) => ids.includes(id)).reverse();
  return order.map((id, k) => ({ item: id, delay: Math.min(k * 112, 500) }));
}

// ------------------------------------------------------------------------------------------------ helpers
const FORM_WORD = { direct: 'in the clear', recoverable: 'recoverable', committed: 'committed' };
const KIND_WORD = { measured: 'Measured', simulated: 'Simulated', published: 'Published', derived: 'Derived', conditional: 'Conditional', open: 'Open' };
export const tag = (kind) => `<span class="tag ${esc(kind === 'open' ? 'unresolved' : kind)}">${esc(KIND_WORD[kind] || kind)}</span>`;
export function citeButtons(M, keys) {
  // A proposal is labelled wherever it is cited (owner brief 3): it is never presented as a rule in force.
  return keys.filter((k) => M.CITES[k]).map((k) => `<button type="button" class="cite" data-cite="${esc(k)}">${esc(shortSource(M.CITES[k].id))} ${esc(M.CITES[k].at)}${M.CITES[k].standing === 'proposal' ? ` <span class="cite-p">${esc(M.CITES[k].status)} proposal</span>` : ''}</button>`).join(' ');
}
export function shortSource(id) {
  const [repo, path = ''] = id.split(':');
  const file = path.split('/').pop();
  const names = { 'ethereum/yellowpaper': 'Yellow Paper', 'ietf/rfc8032': 'RFC 8032', 'ietf/rfc6979': 'RFC 6979', 'nist/ir8547': 'NIST IR 8547' };
  if (names[repo]) return names[repo];
  if (repo === 'walletwall-quantum-lab') return 'Quantum Lab QL-04';
  const stem = file.replace(/\.(mediawiki|md|mdx|rs|py|cpp|js)$/, '').replace(/^bip-0*/, 'BIP-').replace(/^eip-/, 'EIP-').replace(/^erc-/, 'ERC-');
  const home = { 'ethereum/execution-specs': 'Execution specs', 'bitcoin/bitcoin': 'Bitcoin Core', 'anza-xyz/solana-sdk': 'Solana SDK', 'solana-foundation/solana-com': 'Solana docs' };
  return home[repo] ? `${home[repo]} ${stem}` : stem;
}
function relation(cfg, it) {
  const out = [];
  if (it.recoverFrom) out.push(`recoverable from: ${itemOf(cfg, it.recoverFrom).name}`);
  if (it.committedIn) out.push(`committed in: ${itemOf(cfg, it.committedIn).name}`);
  if (it.voidReason === 'unknown-dlog') out.push('a discrete logarithm exists, unknown to anyone');
  if (it.voidReason === 'unknown-preimage') out.push('keys whose address would match exist; none is known');
  if (it.voidReason === 'no-key') out.push('structurally absent: not a curve point');
  return out.join('; ');
}

// ------------------------------------------------------------------------------------------------ I. the lifecycle
export function renderStops(cfg, si) {
  return cfg.stages.map((s, i) => `<button type="button" class="stop" data-stage="${i}" aria-pressed="${i === si}">${esc(s.name)}</button>`).join('');
}
export function renderConfigOptions(M, protocol, current) {
  return M.CONFIGS.filter((c) => c.protocol === protocol).map((c) => `<option value="${esc(c.id)}"${c.id === current ? ' selected' : ''}>${esc(c.name)}</option>`).join('');
}
/** The cross-section: strata as courses, items as columns; a brick wherever an audience can obtain an item. */
export function renderSection(M, cfg, si) {
  const changed = changedAt(cfg, si);
  const n = cfg.items.length;
  // Each cell carries --s (stratum, 0 = held ... 3 = recorded) and --i (item): the stylesheet lays the same cells
  // out as a vertical section on wide screens and transposes them on narrow ones.
  let h = `<div class="xs" style="--n:${n}" aria-hidden="true">`;
  h += '<div class="xs-corner"></div>';
  cfg.items.forEach((it, c) => { h += `<div class="xs-head${changed.includes(it.id) && si > 0 ? ' is-changed' : ''}" style="--i:${c}">${esc(it.name)}</div>`; });
  STRATA_TOP_DOWN.forEach((sid) => {
    const s = M.STRATA.find((x) => x.id === sid);
    const k = 3 - STRATA_TOP_DOWN.indexOf(sid);
    h += `<div class="xs-lab" data-s="${sid}" style="--s:${k}"><b>${esc(s.name)}</b><span>${esc(s.who)}</span></div>`;
    cfg.items.forEach((it, c) => {
      const st = stateAt(cfg, si, it.id);
      let brick = '';
      if (sid === 'held') {
        // Five kinds of availability are drawn apart: in the clear, recoverable, committed, no KNOWN key (a key exists,
        // unknown to anyone: data-form "unknown") and no key at all (nothing could correspond: data-form "void").
        if (st.status === 'void') brick = it.voidReason === 'no-key'
          ? `<span class="bk" data-form="void" data-item="${esc(it.id)}">none exists</span>`
          : `<span class="bk" data-form="unknown" data-item="${esc(it.id)}">no known key</span>`;
        else if (st.status !== 'none') brick = `<span class="bk" data-form="held" data-item="${esc(it.id)}">held</span>`;
      } else {
        const p = st.places.find((x) => x.stratum === sid);
        if (p) brick = `<span class="bk" data-form="${p.form}" data-item="${esc(it.id)}">${FORM_WORD[p.form]}</span>`;
      }
      h += `<div class="xs-cell" data-s="${sid}" data-item="${esc(it.id)}" style="--s:${k};--i:${c}">${brick}</div>`;
    });
  });
  return `${h}</div>`;
}
export function renderStateList(M, cfg, si) {
  const changed = changedAt(cfg, si);
  return cfg.items.map((it) => {
    const st = stateAt(cfg, si, it.id);
    const w = stateWords(st, it);
    const rel = relation(cfg, it);
    return `<li data-item="${esc(it.id)}"${changed.includes(it.id) && si > 0 ? ' class="is-changed"' : ''}><span class="sl-n">${esc(it.name)}</span><span class="sl-w">${esc(w.head)}${w.tail ? `<small>${esc(w.tail)}</small>` : ''}</span>${rel ? `<span class="sl-r">${esc(rel)}</span>` : ''}</li>`;
  }).join('');
}
const STRAT_WORD = { recorded: 'in the chain\'s record', broadcast: 'on the network, unconfirmed', disclosed: 'off-chain, to its recipients' };
/** The seven distinctions, each computed from the model, never from a counter of presses. */
export function renderConcepts(M, cfg, si) {
  const c = concepts(cfg, si);
  const nameOf = (id) => itemOf(cfg, id).name;
  const list = (rows, none) => (rows.length ? rows.join('; ') : none);
  const addr = c.address.filter((a) => a.visible).map((a) => `${nameOf(a.item)}: ${STRAT_WORD[a.visible] || 'held only'}`);
  const vis = c.publicKeyVisible.filter((k) => k.at && k.at !== 'held').map((k) => `${nameOf(k.item)}: ${STRAT_WORD[k.at]}`);
  const rec = c.publicKeyRecoverable.filter((k) => k.at).map((k) => `${nameOf(k.item)}: ${STRAT_WORD[k.at]}`);
  const sig = c.signatureVisible.filter((k) => k.at).map((k) => `${nameOf(k.item)}: ${STRAT_WORD[k.at]}`);
  const voidSig = c.signatureVisible.some((k) => !k.exists);
  // Counted in keys, not items: a 2-of-3 script holds three (design review 1, finding 10).
  let long = 0; let short = 0; let off = 0; let commit = 0; let inKey = 0;
  for (const it of cfg.items.filter((i) => hasKind(i, 'public-key'))) {
    const n = Number(it.count || 1);
    const e = effective(stateAt(cfg, si, it.id));
    const open = (k) => e[k] === 'direct' || e[k] === 'recoverable';
    const host = it.committedIn ? itemOf(cfg, it.committedIn) : null;
    const hostIsPublicKey = host && hasKind(host, 'public-key') && effective(stateAt(cfg, si, host.id)).recorded === 'direct';
    if (open('recorded')) long += n; else if (open('broadcast')) short += n; else if (open('disclosed')) off += n;
    else if (e.recorded === 'committed') { if (hostIsPublicKey) inKey += n; else commit += n; }
  }
  const keys = (k) => `${k} key${k > 1 ? 's' : ''}`;
  const q = [long && `${keys(long)} in the record (long exposure)`, short && `${keys(short)} only while unconfirmed (short exposure)`, off && `${keys(off)} known off-chain`,
    commit && `${keys(commit)} behind a hash`, inKey && `${keys(inKey)} inside a public output key, which does not protect the output`].filter(Boolean);
  const rows = [
    ['Address visibility', list(addr, 'No identifier is public yet.')],
    ['Public key in the clear', list(vis, 'No public key is written out where anyone can read it.')],
    ['Public key recoverable', list(rec, vis.length ? 'Not needed: the key is already written out.' : 'No public key can be computed from public signatures at this stage.')],
    ['Signature visibility', list(sig, voidSig ? 'No signature by this address can exist.' : 'No signature of this identity is public.')],
    ['Private key exposure', c.privateKeyExposed ? 'Exposed' : 'None in the modelled lifecycle: no protocol step reveals a private key. The demonstration keys on this page are public by construction, outside the model, and must never hold funds.'],
    ['Conditional quantum vulnerability', q.length ? `Only under the hypothetical CRQC: ${q.join('; ')}.` : 'No public key or key commitment is public.'],
    ['Actual compromise', 'None shown or simulated. Nothing here attacks any key.'],
  ];
  return rows.map(([k, v]) => `<div class="cc"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
}

/** What "recorded" means on this protocol, and why disclosure is not undone by a replaced block. */
export function renderFinality(M, cfg) {
  return [M.FINALITY[cfg.protocol], M.FINALITY.disclosure]
    .map((x) => `<p>${tag(x.kind)} ${esc(x.text)}</p><p class="cites">${citeButtons(M, x.cites)}</p>`).join('');
}

// ------------------------------------------------------------------------------------------------ II. the anatomy
export function fieldValue(fx, path) {
  if (path === null || path === undefined) return null;
  const one = (p) => String(p).split('.').reduce((o, k) => (o == null ? o : o[k]), fx);
  const v = Array.isArray(path) ? path.map(one) : one(path);
  const flat = (x) => (Array.isArray(x) ? x.map(flat).join(' ') : x == null ? '' : String(x));
  const s = flat(v).trim();
  return s.length ? s : null;
}
const brief = (s) => (s.length > 26 ? `${s.slice(0, 12)}...${s.slice(-8)}` : s);
/** Brief 2, item 4: the words beside every demonstration key and address. */
export const WARN = {
  key: 'Publicly known demonstration key. This page prints it, and anyone can recompute it from its public label, so it must never hold funds: anything sent to its address could be taken by anyone.',
  'known-key': 'Demonstration address of a publicly known key. It must never hold funds: anything sent here could be taken by anyone.',
  synthetic: 'Demonstration address computed from synthetic inputs that no network runs. It must never hold funds.',
};
export function renderFieldList(M, B, cfg, si, fieldId) {
  const fx = B.fixtures[cfg.id];
  return (B.fields[cfg.id] || []).map((f) => {
    const v = fieldValue(fx, f.value);
    const st = stateAt(cfg, si, f.item);
    const isKey = /privateKey|privateSeed/.test(JSON.stringify(f.value));
    const demo = isKey ? ' (publicly known demonstration key)' : f.address ? ' (demonstration address: never fund)' : '';
    return `<li><button type="button" class="fl" data-field="${esc(f.id)}" aria-pressed="${f.id === fieldId}"><span class="fl-n">${esc(f.name)}</span><span class="fl-v mono">${esc(v === null ? (f.none || 'Not computed.') : isKey ? 'collapsed: open the field to show it' : brief(v))}</span><span class="fl-s">${esc(stateWords(st, itemOf(cfg, f.item)).head)}${esc(demo)}</span></button></li>`;
  }).join('');
}
export function renderFieldDetail(M, B, cfg, si, fieldId) {
  const f = (B.fields[cfg.id] || []).find((x) => x.id === fieldId);
  if (!f) return '<p class="note">Choose a field to inspect it.</p>';
  const it = itemOf(cfg, f.item);
  const st = stateAt(cfg, si, it.id);
  const w = stateWords(st, it);
  const v = fieldValue(B.fixtures[cfg.id], f.value);
  const rel = relation(cfg, it);
  // Stage-aware (design review 1, finding 5): what can be derived depends on what is public now.
  const eff = effective(st);
  const pub = ['recorded', 'broadcast', 'disclosed'].find((k) => eff[k] === 'direct' || eff[k] === 'recoverable');
  const isKey = hasKind(it, 'public-key');
  const derive = st.status === 'void' ? (it.voidReason === 'no-key' ? 'Does not exist.' : 'None is known.')
    : it.kind === 'private-key' ? 'No protocol step makes it public, and under the classical assumption computing it from anything public is believed infeasible. (This demonstration key is public anyway: see the warning above.)'
      : isKey && pub && eff[pub] === 'direct' ? `Public at this stage, written out in the clear.${it.scheme === 'ecdsa-secp256k1' && !it.recoverFrom ? ' (An ECDSA key could also be recovered from its signature, but here it is written out anyway.)' : ''}`
        : isKey && pub ? `Recoverable at this stage by anyone who holds ${itemOf(cfg, it.recoverFrom).name.toLowerCase()} (ECDSA public-key recovery).`
          : isKey && it.recoverFrom ? `Not public yet. Once ${itemOf(cfg, it.recoverFrom).name.toLowerCase()} is public, anyone can recover it (ECDSA public-key recovery).`
            : isKey && (st.status === 'held' || st.status === 'none') ? 'Held only: nothing about it is public at this stage.'
            : isKey && it.committedIn ? `Not public yet: only a commitment in ${itemOf(cfg, it.committedIn).name.toLowerCase()} is public, and under the classical assumption computing the key from it is believed infeasible.${it.scheme !== 'ecdsa-secp256k1' ? ' This scheme never lets a key be recovered from a signature.' : ''}`
              : isKey && it.scheme !== 'ecdsa-secp256k1' ? 'Never recovered from a signature: this scheme takes the public key as an input.'
                : 'Computed from the values above.';
  const kind = v === null ? 'open' : 'derived';
  const synth = /privateKey|privateSeed/.test(JSON.stringify(f.value));
  return `<h4 class="fd-h">${esc(f.name)}</h4>
${synth ? `<p class="fd-warn">${esc(WARN.key)}</p><details class="fd-key"><summary>Show the publicly known demonstration key</summary><p class="fd-v mono">${esc(v)}</p></details>` : `<p class="fd-v mono">${esc(v === null ? (f.none || 'Not computed.') : v)}</p>`}
${f.address ? `<p class="fd-warn">${esc(WARN[f.address])}</p>` : ''}
<dl class="fd">
<div><dt>What it is</dt><dd>${esc(f.what)}</dd></div>
<div><dt>How it was produced</dt><dd>${esc(f.how)} ${tag(kind)}</dd></div>
<div><dt>At this stage</dt><dd>${esc(w.head)}${w.tail ? `; ${esc(w.tail)}` : ''}.</dd></div>
<div><dt>Derivable or recoverable</dt><dd>${esc(derive)}${rel ? ` <small>(${esc(rel)})</small>` : ''}</dd></div>
${f.conditional ? `<div><dt>Assumptions</dt><dd>${esc(cfg.conditional)} ${tag('conditional')}</dd></div>` : ''}
<div><dt>Sources</dt><dd>${citeButtons(M, f.cites) || '<span class="note">The value itself; see the ledger for its label.</span>'}</dd></div>
</dl>`;
}
export function renderCheckResult(r) {
  if (!r) return '';
  if (r.ok === null) return `<p class="ck-v">Not computed: ${esc(r.unavailable)}. Nothing was checked, and nothing is claimed.</p>`;
  return `<ol class="ck">${r.steps.map((s) => `<li><span class="ck-l">${esc(s.label)}</span><span class="ck-x mono">${esc(s.value)}</span>${s.note ? `<span class="ck-n">${esc(s.note)}</span>` : ''}</li>`).join('')}</ol>
<p class="ck-v" data-ok="${r.ok}">${r.ok ? 'Computed in this browser and equal to the values in this page.' : 'Computed in this browser and NOT equal to the values in this page. Do not rely on them.'}</p>`;
}

// ------------------------------------------------------------------------------------------------ III. the exposure
export function renderMatrix(M, milestone, currentCfg) {
  const head = `<thead><tr><th scope="col">Configuration</th>${COLUMNS.map((c) => `<th scope="col">${esc(c.name)}</th>`).join('')}</tr></thead>`;
  const body = PROTOCOLS.map((p) => {
    const rows = M.CONFIGS.filter((c) => c.protocol === p.id).map((cfg) => {
      const si = stageAtMilestone(M, cfg, milestone);
      const at = si < 0 ? null : cfg.stages[si];
      const cells = COLUMNS.map((col) => {
        const items = cell(cfg, si, col.id);
        if (!items.length) return '<td class="mx-na">-</td>';
        return `<td>${items.map((x) => `<span class="mx" data-form="${esc(topForm(x))}"><i></i>${esc(x.words.head)}${items.length > 1 ? ` <small>${esc(x.name)}</small>` : ''}</span>`).join('')}</td>`;
      }).join('');
      return `<tr${cfg.id === currentCfg ? ' class="is-cur"' : ''}><th scope="row"><button type="button" class="mx-row" data-row="${esc(cfg.id)}">${esc(cfg.short)}</button><small>${esc(at ? at.name : 'not reached')}</small></th>${cells}</tr>`;
    }).join('');
    return `<tbody><tr class="mx-p"><th colspan="6" scope="rowgroup">${esc(p.name)}</th></tr>${rows}</tbody>`;
  }).join('');
  return `<table class="mxt">${head}${body}</table>`;
}
function topForm(x) {
  if (x.status === 'void') return x.voidReason === 'no-key' ? 'void' : 'unknown';
  if (x.status === 'none') return 'none';
  if (x.status === 'held') return 'held';
  for (const s of ['recorded', 'broadcast', 'disclosed']) if (x.eff[s]) return `${s}-${x.eff[s]}`;
  return 'held';
}

// ------------------------------------------------------------------------------------------------ IV. the horizon
export function renderHorizon(M, cfg, si, threat) {
  const t = M.THREATS.find((x) => x.id === threat);
  const lines = horizon(M, cfg, si, threat);
  return `<div class="hz-def"><p>${esc(t.defines)}</p><p class="hz-c">${citeButtons(M, t.cites)}</p></div>
<ul class="hz">${lines.map((l) => `<li>${tag(l.kind)}<p>${esc(l.text)}</p>${l.cites.length ? `<p class="hz-c">${citeButtons(M, l.cites)}</p>` : ''}</li>`).join('')}</ul>`;
}
