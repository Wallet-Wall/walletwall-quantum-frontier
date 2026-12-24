// The Living Recovery: the state of one wall, and what may change it. Pure functions; no clock, no randomness, no page.
//
// Authority is never computed here. A doorway is open or refused because the lab made a call in this situation at this
// very second (data.vaults[id].cells, sorted by tools/derive.mjs), and not measured at every other second. What the
// documents say of a moment nobody tried is carried beside that, as a rule, and never changes what a doorway shows. This
// file only names the situation a state is in, and says what an accepted act leaves behind. The build replays it against
// every accepted call of both studies before a page is written, and refuses to build when one differs.
//
// A state: { vault, verifier: answers|silent, request: null | { kind: ordinary|replacing, since: seconds }, used,
//            holder, verifierNo, spent: [key numbers], lost, ended: ''|cancelled|withdrawn|taken }

export const ACTS = ['spend', 'cancelRecovery', 'cancelRecoveryByQuorum', 'initiateRecovery', 'initiateVerifierRecovery', 'executeRecovery'];
export const DAY = 86400;
export const LAST_DAY = 24; // the rail runs three days past the end of the window, so an expired request stays visible
// The first stop of the rail stands for the first minutes of a request: for every call made up to this second. All other
// moments are single seconds. The build refuses a call that would fall between the two.
export const FIRST = 1000;

// The registry and the bundle hold strings only; the page works on this form.
export function normalize(s) {
  return {
    vault: s.vault, verifier: s.verifier, request: s.request ? { kind: s.request.kind, since: Number(s.request.since) } : null,
    used: Number(s.used), holder: Number(s.holder), verifierNo: Number(s.verifierNo), spent: s.spent.map(Number), lost: Boolean(s.lost), ended: s.ended || ''
  };
}
export const same = (a, b) => JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));

export function phaseOf(vault, request) {
  if (!request) return 'none';
  const opens = Number(vault.delay), closes = opens + Number(vault.window);
  return request.since < opens ? 'waiting' : request.since < closes ? 'open' : 'expired';
}
export function situationOf(vault, s) {
  return { verifier: s.verifier, phase: phaseOf(vault, s.request), kind: s.request ? s.request.kind : 'none', count: s.used >= Number(vault.limit) ? 'spent' : 'left' };
}
// The same key tools/derive.mjs files the sealed calls under.
export const keyOf = (x) => (x.phase === 'none' ? [x.verifier, 'none', x.count] : [x.verifier, x.phase, x.kind, x.count]).join('.');

// Does an entry of the registry cover this situation? An empty field covers every value.
export const covers = (when, x) => when.phases.includes(x.phase) && ['verifier', 'kind', 'count', 'ended', 'since'].every((k) => !when[k] || when[k] === x[k]);
function about(list, data, s, act) {
  const x = { ...situationOf(data.vaults[s.vault], s), ended: s.ended, since: s.request ? String(s.request.since) : '' };
  return list.find((e) => e.vault === s.vault && e.act === act && covers(e.when, x)) || null;
}
// A situation the documentation review itself names as unmeasured, more finely than the cells are sorted.
export const gapOf = (data, s, act) => about(data.gaps, data, s, act);
// What the documents say of a properly made call here: { says: allowed|refused, quotes }, or null when none speaks.
export const ruleOf = (data, s, act) => about(data.rules, data, s, act);

// Whether the verifier in place has to check a newer signature. checks: what the registry says of it. A takeover is checked
// by the verifier that will serve the new key, and that is the one in place unless the request replaces it.
export const inPlace = (checks, act, kind) => checks === 'in place' || (checks === 'incoming' && act === 'executeRecovery' && kind === 'ordinary');

// Was this call made at this moment? since: seconds after the request, 0 for the first minutes, or '' with no request: then
// there is no clock, and the situation is the moment.
const madeAt = (since, call) => since === '' || (Number(since) === 0 ? Number(call.since) <= FIRST : Number(call.since) === Number(since));
// The calls of one act in one situation at one moment: one cell of the tables, which tell whether a cancellation is left.
export function callsAt(vault, key, since, act) {
  const cell = (vault.cells[key] || {})[act];
  return cell ? cell.calls.filter((id) => madeAt(since, vault.calls[id])) : [];
}
// The wall also tells how many are used. The vault counts the holder's cancellations, so a call of Cancel speaks only for a
// moment with the same number used.
const asMany = (s, call) => call.used === '' || Number(call.used) === Number(s.used);

// What the wall shows for one act: open (seen accepted at this moment), refused (seen refused at this moment),
// unmeasured (no call at this moment), or absent (this vault has no such act). rule: what the documents say, either way.
export function doorOf(data, s, act) {
  const vault = data.vaults[s.vault], none = { act, status: 'unmeasured', outcome: '', calls: [], key: '', gap: '', rule: null };
  if (act === 'initiateVerifierRecovery' && !vault.replaces) return { ...none, status: 'absent' };
  const key = keyOf(situationOf(vault, s)), gap = gapOf(data, s, act), rule = ruleOf(data, s, act);
  const calls = gap ? [] : callsAt(vault, key, s.request ? s.request.since : '', act).filter((id) => asMany(s, vault.calls[id]));
  if (!calls.length) return { ...none, key, gap: gap ? gap.quote : '', rule };
  const { outcome } = vault.cells[key][act];
  return { act, status: outcome === 'ACCEPT' ? 'open' : 'refused', outcome, calls, key, gap: '', rule };
}
export const doorsOf = (data, s) => ACTS.map((act) => doorOf(data, s, act));

// Take over is drawn as wide as the days the vault sets for it, its window, and stands under them on the rail. That width is
// a setting and not a result. So where the doorway is open the words beside the wall end with this, and while another
// doorway is chosen the caption under this one says that it was measured at this second (underOf).
export function widthOf(vault, d) {
  const opens = Number(vault.delay) / DAY, closes = opens + Number(vault.window) / DAY;
  return d.act === 'executeRecovery' && d.status === 'open' ? ' The doorway is as wide as the days the vault sets for a takeover, from day ' + opens + ' until day ' + closes + ' begins, but it stands for this second only.' : '';
}

// What an accepted act leaves behind, or null when the records do not show the act accepted here. A refused call
// changes nothing: every refusal on record left the vault's storage as it was, and the build checks that too.
export function apply(data, s, act) {
  if (doorOf(data, s, act).status !== 'open') return null;
  const n = normalize(s);
  switch (act) {
    case 'spend': n.spent.push(n.holder); break;
    case 'cancelRecovery': n.request = null; n.used += 1; n.ended = 'cancelled'; break;
    case 'cancelRecoveryByQuorum': n.request = null; n.ended = 'withdrawn'; break;
    case 'initiateRecovery': n.request = { kind: 'ordinary', since: 0 }; n.ended = ''; break;
    case 'initiateVerifierRecovery': n.request = { kind: 'replacing', since: 0 }; n.ended = ''; break;
    case 'executeRecovery':
      if (n.request.kind === 'replacing') { n.verifierNo += 1; n.verifier = 'answers'; }
      n.holder += 1; n.request = null; n.used = 0; n.lost = false; n.ended = 'taken'; break;
    default: return null;
  }
  return n;
}

// The two things that are not acts: the test verifier going silent or answering again, and time passing.
// Only the second study silenced a verifier, and only the one the vault was born with.
export const canSilence = (data, s) => Boolean(data.vaults[s.vault].silence) && Number(s.verifierNo) === 1;
export function setVerifier(data, s, verifier) {
  if (!canSilence(data, s)) return null;
  const n = normalize(s); n.verifier = verifier; return n;
}
export function elapse(s, since) {
  if (!s.request) return null;
  const n = normalize(s); n.request.since = Math.max(0, Math.min(LAST_DAY * DAY, Math.round(since))); return n;
}
export function lose(s) { const n = normalize(s); n.lost = true; return n; }

// Whether a scene of the story follows from a state: each of its steps can be carried out there, in turn, and together they
// give that scene and nothing else. A cut starts afresh, so it can follow anything.
export function follows(data, s, scene) {
  if (scene.by[0] === 'cut') return true;
  const until = scene.state.request && scene.state.request.since;
  const step = (x, by) => (!x ? null : by === 'lose' ? lose(x) : by === 'silence' ? setVerifier(data, x, 'silent') : by === 'wait' ? (x.request && x.request.since < until ? elapse(x, until) : null) : apply(data, x, by));
  const n = scene.by.reduce(step, normalize(s));
  return n !== null && same(n, scene.state);
}

// The scene of the story that stands on this very state, or -1: the next one if it does, otherwise the nearest. act: what led
// here, or '' for time and the verifier. A later scene that opens with a new request tells of that request, so only naming
// one leads there: a request moved back to its first minutes is still the old one.
export function arrival(beats, at, s, act) {
  const names = (b) => /^initiate/.test(b.by[b.by.length - 1]);
  const near = beats.map((b, i) => i).filter((i) => same(beats[i].state, s) && (act || i <= at || !names(beats[i])));
  return near.sort((a, b) => (b === at + 1) - (a === at + 1) || Math.abs(a - at) - Math.abs(b - at))[0] ?? -1;
}

// The instants a keyboard steps through: every whole day, the last second of the wait and the last second of the window.
export function stopsOf(vault) {
  const opens = Number(vault.delay), closes = opens + Number(vault.window), out = [];
  for (let d = 0; d <= LAST_DAY; d++) {
    const t = d * DAY;
    if (t === opens || t === closes) out.push(t - 1);
    out.push(t);
  }
  return out;
}
export function nextStop(vault, since, step) {
  const stops = stopsOf(vault);
  if (step > 0) return stops.find((t) => t > since) ?? stops[stops.length - 1];
  return [...stops].reverse().find((t) => t < since) ?? 0;
}

// Whether the lab tried anything at this very second, or it is the first stop.
const tried = (vault, since) => since === 0 || Object.values(vault.calls).some((c) => c.proper && ACTS.includes(c.act) && Number(c.since) === since);
// A dragged request catches on the days whose first second the lab tried, from a third of a day to either side, and on the
// first stop. Everywhere else it stays where the hand put it.
export function caught(vault, since) {
  const near = Math.round(since / DAY) * DAY;
  return tried(vault, near) && Math.abs(since - near) < DAY / 3 ? near : since;
}

// An instant in plain words, counted from the request. coarse: a hand is dragging, so only the day is read, and on a day
// the lab tried also whether the tried second is past.
export function instant(vault, since, coarse = false) {
  const opens = Number(vault.delay), closes = opens + Number(vault.window);
  const day = Math.floor(since / DAY), rest = since - day * DAY;
  if (since === 0) return 'Day 0, the first minutes';
  if (rest === 0 || coarse) return 'Day ' + day + (rest && tried(vault, day * DAY) ? ', later on' : '');
  if (since === opens - 1 || since === closes - 1) return 'One second before day ' + (day + 1);
  if (since < 60) return since === 1 ? 'One second in' : since + ' seconds in';
  return 'Day ' + day + ', ' + rest + (rest === 1 ? ' second in' : ' seconds in');
}

// Every moment at which the lab tried the wall's acts, in the order of the clock: a situation and, while a request is live,
// a second (0 for the first minutes, '' for no request). The tables have one row for each, and stateAt() is the wall then.
export function momentsOf(vault) {
  const found = new Map(), stages = ['none', 'waiting', 'open', 'expired'];
  for (const [key, row] of Object.entries(vault.cells)) for (const id of Object.values(row).flatMap((cell) => cell.calls)) {
    const t = vault.calls[id].since, since = t === '' ? '' : Number(t) <= FIRST ? 0 : Number(t);
    found.set(key + ' ' + since, { key, since });
  }
  const rank = ({ key, since }) => { const p = key.split('.'); return [p[0] === 'silent', stages.indexOf(p[1]), p[2] === 'replacing', since, p[p.length - 1] === 'spent'].map(Number); };
  return [...found.values()].sort((a, b) => { const x = rank(a), y = rank(b), i = x.findIndex((n, k) => n !== y[k]); return i < 0 ? 0 : x[i] - y[i]; });
}
// used: how many cancellations are used by then; left out, none, or all of them where the key says so.
export function stateAt(data, id, key, since, used = '') {
  const p = key.split('.'), count = used !== '' ? used : p[p.length - 1] === 'spent' ? data.vaults[id].limit : 0;
  return normalize({ vault: id, verifier: p[0], request: p[1] === 'none' ? null : { kind: p[2], since: Number(since) }, used: count, holder: 1, verifierNo: 1, spent: [], lost: false, ended: '' });
}
// Every moment at which the lab tried one act. For a cancellation each number used by then is a moment of its own.
export function triedAt(vault, act) {
  return momentsOf(vault).flatMap(({ key, since }) => {
    const used = new Set(callsAt(vault, key, since, act).map((id) => vault.calls[id].used));
    return [...used].sort().map((n) => ({ key, since, used: n, outcome: vault.cells[key][act].outcome }));
  });
}

// A situation key in plain words, for the tables (tools/page.mjs) and the evidence dialog (app.js).
export function situationWords(key) {
  const p = key.split('.');
  const none = p[1] === 'none';
  return {
    verifier: p[0], request: none ? 'none' : p[2] === 'replacing' ? 'new key and verifier' : 'new key',
    stage: none ? '' : { waiting: 'waiting', open: 'wait over', expired: 'run out' }[p[1]], count: p[p.length - 1] === 'spent' ? 'used up' : 'left'
  };
}

// The two lines under a doorway, and what stands beside the verifier's name. The build writes them into the page for the
// first scene, and wall.js for every other. Where the lab saw the holder's act accepted, or the rules allow it, and the
// key is lost, there is nobody to act, and the caption says that instead. An open doorway is vacant then.
export const nobodyFor = (data, s, d) => Boolean(s.lost) && data.acts.find((a) => a.id === d.act).party === 'holder' && (d.status === 'open' || (d.status === 'unmeasured' && d.rule !== null && d.rule.says === 'allowed'));
export const vacantOf = (data, s, d) => d.status === 'open' && nobodyFor(data, s, d);
export function underOf(data, s, d, chosen) {
  return [{ open: 'Open', refused: 'Shut', unmeasured: 'Not measured', absent: 'No doorway' }[d.status],
    d.status === 'refused' ? data.reasons[d.outcome].short
      : d.status === 'absent' ? 'This prototype keeps its verifier.'
      : nobodyFor(data, s, d) ? 'Nobody holds key ' + s.holder + '.'
      : d.status === 'open' && chosen ? 'Press to use it.'
      : d.status === 'open' && d.act === 'executeRecovery' ? 'Measured at this second.'
      : d.status === 'unmeasured' && d.rule ? (d.rule.says === 'allowed' ? 'The rules allow it.' : 'The rules refuse it.') : ''];
}
export function verifierOf(data, s) {
  if (canSilence(data, s)) return s.verifier === 'silent' ? 'It checks no PQ signatures now.' : 'It checks the PQ signatures.';
  return data.vaults[s.vault].silence ? 'It checks the PQ signatures. The lab never silenced this one.' : 'It checks the PQ signatures. In this study it always answered.';
}

// What the page says once the reader has moved the request: where it is now, and whether anything was measured there. It is
// given the state it speaks of, so it cannot speak of the one the reader has just left.
export function movedTo(data, s, coarse = false) {
  const at = instant(data.vaults[s.vault], s.request.since, coarse), measured = doorsOf(data, s).some((d) => d.calls.length);
  return 'The request is at ' + at.charAt(0).toLowerCase() + at.slice(1) + '. ' + (measured ? 'The doorways show what the lab recorded at this moment.' : 'No doorway was measured at this moment, so each is a dashed outline. A rule under a doorway comes from the documents. It is not a result.');
}

// Who can act, as one sentence built from the doorways alone. Used wherever no scene supplies its own words. "Can" is said
// of an open doorway only. Where the lab tried nothing the sentence gives the rule on the takeover, as a rule, if there is
// one on record. If there is none, it only says that nothing was measured or, once the wait is over, that the verifier the
// takeover would need is silent.
export function answerFor(data, s) {
  const doors = doorsOf(data, s);
  const verb = Object.fromEntries(data.acts.map((a) => [a.id, a.verb]));
  const open = (ids) => doors.filter((d) => ids.includes(d.act) && d.status === 'open').map((d) => verb[d.act]);
  const list = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' or ' + xs[xs.length - 1]);
  const holder = open(['spend', 'cancelRecovery']), guardians = open(['cancelRecoveryByQuorum', 'initiateRecovery', 'initiateVerifierRecovery']), incoming = open(['executeRecovery']);
  const out = [];
  if (holder.length && !s.lost) out.push('The holder can ' + list(holder) + '.');
  if (holder.length && s.lost) out.push('Nobody holds key ' + s.holder + '.');
  if (guardians.length) out.push('Two guardians can ' + list(guardians) + '.');
  if (incoming.length) out.push('Key ' + (Number(s.holder) + 1) + ' can take over.');
  const blank = doors.filter((d) => d.status === 'unmeasured').length, shown = doors.filter((d) => d.status !== 'absent').length;
  if (blank === shown) {
    const phase = phaseOf(data.vaults[s.vault], s.request), next = 'By the rules, key ' + (Number(s.holder) + 1);
    if (ruleOf(data, s, 'executeRecovery')) return 'Not measured. ' + { waiting: next + ' still has to wait.', open: next + ' may take over.', expired: 'By the rules, the request has run out.' }[phase];
    return phase === 'open' && s.verifier === 'silent' ? 'Not measured. The wait is over, but the verifier is silent.' : 'No doorway here was measured.';
  }
  if (!holder.length && !guardians.length && !incoming.length) return 'Nothing the lab tried here was accepted.';
  if (blank) out.push('The rest was refused or not measured.');
  return out.join(' ');
}
