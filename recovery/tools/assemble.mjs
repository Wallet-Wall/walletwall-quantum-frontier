// From the claims registry and the pinned research bytes to the exhibit's data bundle, with every claim checked.
// Pure: it reads only through read(paths) and writes nothing, so the tests can hand it altered bytes or a false claim
// and see it refuse. tools/build.mjs is the command around it.
import { createHash } from 'node:crypto';
import { ACTS, bundleVault, readVault, balanceEffects } from './derive.mjs';
import { FIRST, normalize, doorOf, apply, follows, inPlace, situationOf, keyOf, covers } from '../src/model.js';

export const sha512 = (b) => createHash('sha512').update(b).digest('hex');

// JCS-WW (RFC 8785 with JSON numbers refused), as in quantum-lab/tools/build.mjs.
export function jcs(v, at = '') {
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return JSON.stringify(v);
  if (typeof v === 'number') throw new Error(`JSON number at ${at || '/'} (the lab's contract refuses numbers)`);
  if (Array.isArray(v)) return '[' + v.map((x, i) => jcs(x, `${at}/${i}`)).join(',') + ']';
  return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + jcs(v[k], `${at}/${k}`)).join(',') + '}';
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const grouped = (s) => s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
// How a sealed value becomes a displayed one. A value that does not fit its form gives null, which never matches.
export function format(raw, form) {
  if (!/^\d+$/.test(String(raw))) return null;
  const days = Number(raw) / 86400;
  switch (form) {
    case 'int': return grouped(String(raw));
    case 'days': return Number.isInteger(days) ? String(days) : null;
    case 'dayword': return Number.isInteger(days) ? WORDS[days] ?? null : null;
    case 'word': return WORDS[Number(raw)] ?? null;
    default: return null;
  }
}

// Digits may not be typed into copy, except where a digit is a name.
const NAMES = [/\b[Kk]ey \d\b/g, /\b[Vv]erifier \d\b/g, /\b[Dd]ay 0\b/g, /\bML-DSA-65\b/g];
export function typedNumerals(text) {
  let t = text.replace(/\{\{[a-z0-9-]+\}\}/g, ' ');
  for (const r of NAMES) t = t.replace(r, ' ');
  return t.match(/\S*\d\S*/g) || [];
}

const MANIFEST_TAG = 'walletwall.integrity/0.1/manifest'; // the WalletWall Integrity Profile's manifest identity

// The moments at which the lab made its calls, and the words the copy names them by. A doorway speaks for one second only,
// so copy about when an act was accepted has to name these moments and no others. The page also says that nothing was
// tried on the days between them, so a call that fits none of them, of whatever act, stops the build.
const MOMENTS = [
  ['no request', /\bwith no request\b/],
  ['first minutes', /\bin the first minutes\b/],
  ['last second of the wait', null], // tried, and nothing was accepted there
  ['opening', /\bfirst seconds? of day \{\{day-open\}\}/],
  ['closing', /\blast second before day \{\{day-close\}\}/],
  ['run out', /\bhad just run out\b/]
];
export function momentOf(vault, since) {
  if (since === '') return 'no request';
  const t = Number(since), opens = Number(vault.delay), closes = opens + Number(vault.window);
  return t <= FIRST ? 'first minutes' : t === opens - 1 ? 'last second of the wait' : t >= opens && t < opens + 10 ? 'opening'
    : t === closes - 1 ? 'closing' : t >= closes && t <= closes + FIRST ? 'run out' : '';
}
// The moments the copy names for one vault. A sentence that opens with one prototype ("In the first prototype, also",
// "In the second, also") is about that one; every other sentence is about both. order: "First prototype" or "Second prototype".
function namedFor(when, order) {
  const about = when.split(/(?<=\.) /).filter((s) => { const m = /^in the (first|second)(?= prototype|,)/i.exec(s); return !m || order.toLowerCase().startsWith(m[1].toLowerCase()); });
  return MOMENTS.filter(([, words]) => words && about.some((s) => words.test(s))).map(([name]) => name);
}

const STAGES = ['none', 'waiting', 'open', 'expired'];
// The studies state a rule in the present tense and report a measurement in the past. This looks for a few words and does not
// read their meaning: it stops a sentence like "was refused", and leaves the rest to whoever reads the sentence.
const STATES_A_RULE = /\b(is|are|can|cannot|blocks|answers)\b/i;
const SITUATIONS = ['answers', 'silent'].flatMap((verifier) => STAGES.flatMap((phase) => (phase === 'none' ? [''] : ['ordinary', 'replacing']).flatMap((kind) => ['left', 'spent'].map((count) => ({ verifier, phase, kind, count })))));

export function assemble({ reg, read, pins, pinning = false }) {
  const errors = [], unavailable = [];
  const fail = (m) => errors.push(m);
  const COMMIT = reg.meta.commit;

  // ---------------------------------------------------------------- the pinned bytes
  const packages = reg.studies.filter((s) => s.dir);
  const wanted = [...new Set([
    ...packages.flatMap((s) => ['MANIFEST.wwip.identity.txt', 'MANIFEST.wwip.json', 'SHA512SUMS', 'inputs/plan.json', 'records/world.json'].map((f) => `${s.dir}/${f}`)),
    ...reg.studies.map((s) => s.record), ...reg.quotes.map((q) => q.file)
  ])];
  const cited = new Map();
  for (const [rel, bytes] of read(wanted)) { if (!bytes) unavailable.push(rel); cited.set(rel, bytes || Buffer.alloc(0)); }
  if (unavailable.length) return { errors, unavailable, bundle: null };
  const text = (rel) => cited.get(rel).toString('utf8');
  const json = (rel) => { try { return JSON.parse(text(rel)); } catch (e) { fail(`${rel}: ${e.message}`); return null; } };

  const files = {};
  for (const rel of [...cited.keys()].sort()) files[rel] = sha512(cited.get(rel));
  if (!pinning) {
    if (pins.commit !== COMMIT) fail(`pins.json was written for research commit ${pins.commit || '(none)'}, the registry presents ${COMMIT}; re-pin deliberately`);
    for (const [rel, h] of Object.entries(files)) {
      if (!pins.files[rel]) fail(`${rel}: cited but not pinned (run --pin after reviewing it)`);
      else if (pins.files[rel] !== h) fail(`${rel}: the bytes at ${COMMIT} do not match their pin in pins.json`);
    }
    for (const rel of Object.keys(pins.files)) if (!files[rel]) fail(`${rel}: pinned but no longer cited`);
  }

  // ---------------------------------------------------------------- packages: identity, manifest, sums, bytes
  const studies = [], loaded = {};
  for (const s of reg.studies) {
    const out = { id: s.id, pr: s.pr, title: s.title, record: s.record, results: s.results, dir: s.dir, head: s.head, landed: s.landed, vault: s.vault, gives: s.gives, identity: '' };
    for (const k of ['head', 'landed', 'vault']) if (!/^[0-9a-f]{40}$/.test(s[k])) fail(`study ${s.id}: ${k} is not a full commit`);
    if (s.dir) {
      const m = /^([0-9a-f]{128}) {2}MANIFEST\.wwip\.json$/.exec(text(`${s.dir}/MANIFEST.wwip.identity.txt`).trim());
      if (!m) fail(`${s.dir}: identity line not in the expected form`);
      const manifest = json(`${s.dir}/MANIFEST.wwip.json`);
      out.identity = m ? m[1] : '';
      if (manifest && m && sha512(MANIFEST_TAG + '\0' + jcs(manifest)) !== m[1]) fail(`${s.dir}: the manifest does not have its recorded identity`);
      const sums = text(`${s.dir}/SHA512SUMS`).split('\n');
      for (const inner of ['inputs/plan.json', 'records/world.json']) {
        const h = files[`${s.dir}/${inner}`];
        if (!sums.includes(`${h}  ${inner}`)) fail(`${s.dir}/${inner}: SHA-512 differs from the sealed package's SHA512SUMS`);
        if (manifest && !(manifest.files || []).some((f) => f.path === inner && f.sha512 === h)) fail(`${s.dir}/${inner}: SHA-512 differs from the sealed package's manifest`);
      }
      loaded[s.id] = { plan: json(`${s.dir}/inputs/plan.json`), world: json(`${s.dir}/records/world.json`), dir: s.dir };
    }
    studies.push(out);
  }
  if (errors.length) return { errors, unavailable, bundle: null };

  // ---------------------------------------------------------------- the two vaults, sorted from their sealed calls
  const vaults = {}, raw = {};
  for (const v of reg.vaults) {
    const { plan, world, dir } = loaded[v.study];
    try {
      const one = bundleVault({ plan, world, closure: v.closure });
      raw[v.id] = readVault({ plan, world, closure: v.closure });
      const ci = plan.closures.findIndex((c) => c.id === v.closure);
      for (const [id, call] of Object.entries(one.calls)) {
        call.plan = `/closures/${ci}/script/${plan.closures[ci].script.findIndex((x) => x.id === id)}`;
        call.world = `/transitions/${world.transitions.findIndex((t) => t.closure === v.closure && t.id === id)}`;
      }
      vaults[v.id] = { study: v.study, order: v.order, name: v.name, line: v.line, replaces: v.replaces, silence: v.silence, plan: `${dir}/inputs/plan.json`, world: `${dir}/records/world.json`, index: String(ci), ...one };
      // The review's own claim about refusals, checked call by call: a refused call left the storage as it was.
      for (const t of world.transitions) if (t.closure === v.closure && t.outcome !== 'ACCEPT' && t.storageUnchanged !== true) fail(`${v.closure} ${t.id}: refused, and the storage changed`);
      for (const [id, c] of Object.entries(one.calls)) if (!momentOf(one, c.since)) fail(`vault ${v.id}: ${id} was made ${c.since} seconds after the request, a moment the page has no words for`);
    } catch (e) { fail(`vault ${v.id}: ${e.message}`); }
  }
  if (errors.length) return { errors, unavailable, bundle: null };
  const ids = Object.keys(vaults);
  const callOf = (ref, where) => {
    const [v, id] = [ref.slice(0, ref.indexOf(':')), ref.slice(ref.indexOf(':') + 1)];
    const c = vaults[v] && vaults[v].calls[id];
    if (!c) fail(`${where}: no sealed call ${ref}`);
    return c;
  };

  // ---------------------------------------------------------------- quotes
  const lineOf = (rel, n) => {
    const lines = text(rel).split('\n');
    const [a, b] = String(n).split('-').map(Number);
    if (!b) return lines[a - 1];
    if (b < a || b - a > 6 || b > lines.length) return undefined;
    return lines.slice(a - 1, b).map((l) => l.trim()).join(' ');
  };
  const quotes = {};
  for (const q of reg.quotes) {
    if (quotes[q.id]) fail(`quote ${q.id}: duplicate id`);
    const line = lineOf(q.file, q.line);
    if (line === undefined || !line.includes(q.quote)) fail(`quote ${q.id}: not found word for word at ${q.file}:${q.line}`);
    quotes[q.id] = { file: q.file, line: String(q.line), quote: q.quote };
  }

  // ---------------------------------------------------------------- figures
  const agree = (pick, what) => {
    const xs = ids.map((id) => pick(vaults[id], raw[id]));
    if (xs.some((x) => x !== xs[0])) fail(`${what}: the two vaults differ (${xs.join(', ')})`);
    return xs[0];
  };
  const PARAM = { recoveryDelay: 'delay', recoveryExpiry: 'window', challengeLimit: 'limit' };
  const everywhere = (tail) => ids.map((id) => `${vaults[id].plan} /closures/${vaults[id].index}/${tail}`);
  const recoveryVaults = loaded.V02.plan.closures.filter((c) => c.kind === 'verifierRecovery').map((c) => c.id);
  let effects;
  try { effects = [balanceEffects({ ...loaded.S03, closures: [vaults.A.closure] }), balanceEffects({ ...loaded.V02, closures: recoveryVaults })]; }
  catch (e) { fail(`balances: ${e.message}`); return { errors, unavailable, bundle: null }; }
  const wallCalls = ids.flatMap((id) => Object.values(vaults[id].calls)), filled = wallCalls.filter((c) => c.proper && ACTS.includes(c.act));
  const COUNT = { calls: wallCalls, filled, trials: filled.filter((c) => c.trial) };
  const quorums = (r) => [...new Set(r.calls.filter((c) => c.outcome === 'ACCEPT' && c.step.seats).map((c) => c.step.seats.length))].join(' or ');
  // What a figure is follows from where its value comes from: set before the run, recorded by it, or counted from it.
  const kindOf = (s) => (s.parameter || s.mint || s.seats || s.step ? 'setting' : s.after ? 'measured' : 'derived');
  const valueOf = (f) => {
    const s = f.source;
    if (s.parameter) return { raw: agree((v) => v[PARAM[s.parameter]], s.parameter), at: everywhere(`parameters/${s.parameter}/value`) };
    if (s.sum) return { raw: String(s.sum.reduce((n, p) => n + Number(agree((v) => v[PARAM[p]], p)), 0)), at: s.sum.flatMap((p) => everywhere(`parameters/${p}/value`)) };
    if (s.mint) return { raw: agree((v) => v.mint, 'mint'), at: everywhere('mint') };
    if (s.seats) return { raw: agree((v, r) => String(r.closure.initial.roster.length), 'guardian seats'), at: everywhere('initial/roster') };
    if (s.quorum) return { raw: agree((v, r) => quorums(r), 'signing seats'), at: everywhere('script (seats of each accepted call)') };
    if (s.effect === 'vaults') return { raw: String(recoveryVaults.length), at: [`${loaded.V02.dir}/inputs/plan.json /closures (kind verifierRecovery)`] };
    if (s.effect) return { raw: String(effects.reduce((n, e) => n + e[s.effect], 0)), at: [`${loaded.S03.dir}/records/world.json /transitions (${vaults.A.closure})`, `${loaded.V02.dir}/records/world.json /transitions (${recoveryVaults.join(', ')})`] };
    if (s.count) return { raw: String(COUNT[s.count].length), at: ids.map((id) => `${vaults[id].plan} /closures/${vaults[id].index}/script`) };
    if (s.call) {
      const v = vaults[s.vault], c = v.calls[s.call];
      if (!c) { fail(`figure ${f.id}: no sealed call ${s.vault}:${s.call}`); return { raw: '', at: [] }; }
      const study = loaded[v.study];
      if (s.step) return { raw: study.plan.closures[Number(v.index)].script[Number(c.plan.split('/').pop())][s.step], at: [`${v.plan} ${c.plan}/${s.step}`] };
      const after = study.world.transitions[Number(c.world.split('/').pop())].after;
      return { raw: (after.closureReports || after)[s.after], at: [`${v.world} ${c.world}/after/${after.closureReports ? 'closureReports/' : ''}${s.after}`] };
    }
    return null;
  };
  const figures = {};
  const CLASSES = new Set([...reg.classes.map((c) => c.id), 'setting']);
  for (const f of reg.figures) {
    const where = `figure ${f.id}`;
    if (figures[f.id]) fail(`${where}: duplicate id`);
    if (!CLASSES.has(f.class)) fail(`${where}: unknown class ${f.class}`);
    else if (f.class !== kindOf(f.source)) fail(`${where}: registered as ${f.class}, and its source makes it ${kindOf(f.source)}`);
    for (const k of ['display', 'meaning', 'labLabel', 'caveat']) if (!f[k]) fail(`${where}: missing ${k}`);
    const out = { display: f.display, class: f.class, labLabel: f.labLabel, meaning: f.meaning, caveat: f.caveat };
    const v = valueOf(f);
    if (!v) { fail(`${where}: no source`); continue; }
    const shown = format(v.raw, f.source.form);
    if (shown !== f.display) fail(`${where}: ${f.source.form}(${v.raw}) = ${shown}, the page shows ${f.display}`);
    figures[f.id] = { ...out, raw: String(v.raw), form: f.source.form, at: v.at };
  }
  // Statements the figures' own words make about every spend.
  const unit = figures.unit && figures.unit.raw;
  for (const e of effects) if (String(e.spendDelta) !== `-${unit}`) fail(`a spend changed a balance by ${e.spendDelta}, not by the ${unit} the page names`);
  // Copy says "two guardians" and "both cancellations" in words; these two figures carry those words.
  for (const id of ['quorum-w', 'limit-w']) if (!figures[id] || figures[id].display !== 'two') fail(`copy says two; figure ${id} does not`);

  // ---------------------------------------------------------------- copy: tokens, typed numerals
  const used = new Set(['quorum-w', 'limit-w']);
  const say = (s, where) => {
    for (const n of typedNumerals(s)) fail(`${where}: numeral "${n}" typed into copy; make it a figure`);
    return s.replace(/\{\{([a-z0-9-]+)\}\}/g, (all, id) => {
      if (!figures[id]) { fail(`${where}: unknown figure ${id}`); return all; }
      used.add(id); return figures[id].display;
    });
  };
  const quoted = (list, where) => { for (const q of list) if (!quotes[q]) fail(`${where}: unknown quote ${q}`); return [...list]; };
  // What stands beside one prototype is quoted from its own study (its text, or the tables made from its sealed records),
  // or from the review, which is about both.
  const sourcesOf = (vault) => { const s = reg.studies.find((x) => x.id === vaults[vault].study); return [s.record, s.results]; }, review = reg.studies.filter((s) => !s.dir).map((s) => s.record);
  const own = (list, vault, where, also = []) => { for (const q of quoted(list, where)) if (quotes[q] && ![...sourcesOf(vault), ...also].includes(quotes[q].file)) fail(`${where}: quote ${q} is from ${quotes[q].file}, which is not the study of vault ${vault}`); return [...list]; };
  for (const [id, f] of Object.entries(figures)) { f.meaning = say(f.meaning, `figure ${id} meaning`); f.caveat = say(f.caveat, `figure ${id} caveat`); }
  for (const v of Object.values(vaults)) v.line = say(v.line, `vault ${v.closure}`);
  for (const s of studies) s.gives = say(s.gives, `study ${s.id}`);

  const actIds = reg.acts.map((a) => a.id);
  if (actIds.join() !== ACTS.join()) fail(`the registry's acts are ${actIds.join(', ')}; the wall's are ${ACTS.join(', ')}`);
  const acceptances = (v, act) => Object.values(vaults[v].calls).filter((c) => c.proper && c.act === act && c.outcome === 'ACCEPT').map((c) => [c.key.split('.')[0], momentOf(vaults[v], c.since)]);
  const acts = reg.acts.map(({ accepted, ...a }) => {
    const where = `act ${a.id}`;
    for (const v of ids) {
      const seen = acceptances(v, a.id), list = (xs) => [...new Set(xs)].sort().join(', ') || 'nowhere';
      const said = list(accepted[v]), got = list(seen.map((x) => x.join(' ')));
      if (said !== got) fail(`${where}: the copy has vault ${v} accept it in ${said}; the records show ${got}`);
      const named = namedFor(a.when, vaults[v].order).join(', ') || 'nothing', at = MOMENTS.map(([name]) => name).filter((name) => seen.some((x) => x[1] === name)).join(', ') || 'nothing';
      if (named !== at) fail(`${where}: its words speak of ${named}; the records show it accepted in ${at} (vault ${v})`);
    }
    for (const ref of a.tried) { const c = callOf(ref, where); if (c && c.outcome === 'ACCEPT') fail(`${where}: ${ref} was accepted, and is listed as refused`); }
    return { ...a, needs: say(a.needs, where), checks: say(a.checks, where), when: say(a.when, where), tried: [...a.tried], quotes: Object.fromEntries(ids.map((v) => [v, own(a.quotes[v], v, where)])) };
  });

  const reasons = {};
  for (const r of reg.reasons) reasons[r.id] = { short: say(r.short, `reason ${r.id}`), long: say(r.long, `reason ${r.id}`) };
  const refusals = new Set(ids.flatMap((id) => Object.values(vaults[id].cells).flatMap((row) => Object.values(row).map((c) => c.outcome)))); refusals.delete('ACCEPT');
  for (const r of refusals) if (!reasons[r]) fail(`no plain words for the sealed refusal ${r}`);
  for (const r of Object.keys(reasons)) if (!refusals.has(r)) fail(`reason ${r} explains a refusal no doorway shows`);

  const gaps = reg.gaps.map((g) => {
    quoted([g.quote], `gap ${g.act}`);
    const v = vaults[g.vault], at = { '': '', expiry: String(Number(v.delay) + Number(v.window)) }[g.when.at || '']; // the second at which a request expires
    if (at === undefined) fail(`gap ${g.act}: unknown moment ${g.when.at}`);
    return { vault: g.vault, act: g.act, when: { verifier: g.when.verifier, phases: [...g.when.phases], kind: g.when.kind || '', ended: g.when.ended || '', since: at || '' }, quote: g.quote };
  });

  // A rule is a sentence on record about a stage of a request. It may speak of moments nobody tried; no call may contradict it.
  const rules = reg.rules.map((r) => {
    const where = `rule ${r.vault} ${r.act} (${r.when.phases.join(', ')})`;
    const when = { phases: [...r.when.phases], verifier: r.when.verifier || '', kind: r.when.kind || '', count: r.when.count || '' };
    for (const p of when.phases) if (!STAGES.includes(p)) fail(`${where}: unknown stage ${p}`);
    if (!SITUATIONS.some((x) => covers(when, x))) fail(`${where}: covers no situation`);
    if (r.says !== 'allowed' && r.says !== 'refused') fail(`${where}: says ${r.says}, not allowed or refused`);
    if (!r.quotes.length) fail(`${where}: cites no sentence`);
    for (const q of r.quotes) if (quotes[q] && !STATES_A_RULE.test(quotes[q].quote)) fail(`${where}: quote ${q} has none of the words is, are, can, cannot, blocks, answers`);
    for (const [id, c] of Object.entries(vaults[r.vault].calls)) {
      const [verifier, phase, ...rest] = c.key.split('.'), count = rest.pop();
      if (c.proper && c.act === r.act && covers(when, { verifier, phase, kind: rest[0] || '', count }) && (c.outcome === 'ACCEPT') !== (r.says === 'allowed')) fail(`${where}: says ${r.says}, and ${r.vault}:${id} answered ${c.outcome}`);
    }
    // Where no call was made none can contradict the rule, so it is also held against what the act needs.
    if (r.says === 'allowed' && vaults[r.vault].silence) for (const x of SITUATIONS) {
      if (x.verifier === 'silent' && covers(when, x) && reg.acts.some((a) => a.id === r.act && a.signs.some((g) => inPlace(g.checks, a.id, x.kind)))) fail(`${where}: says allowed in ${keyOf(x)}, where the silent verifier would have to check a signature`);
    }
    return { vault: r.vault, act: r.act, when, says: r.says, quotes: own(r.quotes, r.vault, where, review) };
  });
  for (const v of ids) for (const act of ACTS) for (const x of SITUATIONS) {
    const n = rules.filter((r) => r.vault === v && r.act === act && covers(r.when, x)).length;
    if (n > 1) fail(`rule ${v} ${act}: ${n} rules speak of ${keyOf(x)}`);
  }

  const cases = reg.cases.map((c) => ({
    id: c.id, title: say(c.title, `case ${c.id}`), text: say(c.text, `case ${c.id}`), quotes: own(c.quotes, 'B', `case ${c.id}`),
    calls: c.calls.map((ref) => {
      const m = /^([a-z]+):(.+)=(.+)$/.exec(ref);
      const { plan, world, dir } = loaded.V02;
      const ci = plan.closures.findIndex((x) => x.id === m[1]), wi = world.transitions.findIndex((t) => t.closure === m[1] && t.id === m[2]);
      if (ci < 0 || wi < 0) { fail(`case ${c.id}: no sealed call ${m[1]}:${m[2]}`); return { id: m[2] }; }
      const t = world.transitions[wi];
      if (t.outcome !== m[3]) fail(`case ${c.id}: ${m[1]}:${m[2]} was ${t.outcome}, the registry says ${m[3]}`);
      const pi = plan.closures[ci].script.findIndex((x) => x.id === m[2]);
      return { vault: m[1], id: m[2], outcome: t.outcome, what: t.what, trial: Boolean(plan.closures[ci].script[pi].trial), plan: `${dir}/inputs/plan.json /closures/${ci}/script/${pi}`, world: `${dir}/records/world.json /transitions/${wi}` };
    })
  }));
  const decisions = quoted(reg.decisions, 'decisions');

  // ---------------------------------------------------------------- the page's state machine against the records
  const data = { vaults, acts, gaps, rules };
  for (const v of reg.vaults) for (const problem of replay(data, v.id, raw[v.id].calls, unit)) fail(problem);

  // ---------------------------------------------------------------- the moments: every beat is what the records show
  const moments = [];
  let previous = null;
  for (const m of reg.moments) {
    const beats = m.beats.map((b) => {
      const where = `beat ${b.id}`;
      const s = normalize(b.state);
      for (const act of ACTS) {
        const got = doorOf(data, s, act).status, said = b.doors[act] || 'absent';
        if (got !== said) fail(`${where}: the copy relies on ${act} being ${said}; the records show ${got} (${keyOf(situationOf(vaults[s.vault], s))}${s.request ? `, ${s.request.since} seconds after the request` : ''}${act === 'cancelRecovery' ? `, ${s.used} cancellation${s.used === 1 ? '' : 's'} used` : ''})`);
      }
      if (b.by[0] !== 'cut' && !(previous && follows(data, previous, b))) fail(`${where}: ${b.by.join(', ')} does not lead from the beat before it to this state`);
      previous = s;
      for (const ref of b.basis) callOf(ref, where);
      const compares = /\b(balance|money|outside)\b/i.test(`${b.answer} ${b.say}`);
      if (compares !== Boolean(b.derived)) fail(`${where}: ${compares ? 'speaks of the balance and is not marked derived' : 'is marked derived and compares nothing'}`);
      return { id: b.id, cta: say(b.cta, where), by: [...b.by], focus: b.focus, premise: Boolean(b.premise), derived: Boolean(b.derived), state: { ...b.state, spent: [...b.state.spent] }, doors: { ...b.doors }, answer: say(b.answer, where), say: say(b.say, where), basis: [...b.basis], quotes: own(b.quotes, s.vault, where, review) };
    });
    moments.push({ id: m.id, name: say(m.name, `moment ${m.id}`), scenario: m.scenario, beats });
  }

  const bundle = { type: 'walletwall.living-recovery.data', version: '1', research: { ...reg.meta }, classes: reg.classes.map((c) => ({ ...c })), studies, vaults, figures, quotes, acts, rules, reasons, moments, gaps, cases, decisions, files };
  let canonical = '';
  try { canonical = jcs(bundle); } catch (e) { fail(`bundle: ${e.message}`); }
  if (canonical.includes('<')) fail('the bundle contains "<", which cannot sit inside a script element unescaped');
  if (/[^\x20-\x7e]/.test(canonical)) fail(`the bundle is not printable ASCII at ${canonical.search(/[^\x20-\x7e]/)}`);
  return { errors, unavailable, bundle: canonical ? JSON.parse(canonical) : null, canonical, digest: sha512(canonical), files, used };
}

// The state machine, held against the records: for every properly made, accepted call of a wall act, the page's state
// before it, moved by apply(), must be what the lab recorded after it. unit: what one spend sends out.
export function replay(data, id, calls, unit) {
  const problems = [];
  let n = 0;
  for (const c of calls) {
    if (!c.proper || c.outcome !== 'ACCEPT' || !ACTS.includes(c.act)) continue;
    n++;
    const before = {
      vault: id, verifier: c.situation.verifier, request: c.before.request ? { kind: c.situation.kind, since: c.since } : null,
      used: c.before.challengesUsed, holder: '1', verifierNo: '1', spent: [], lost: false, ended: ''
    };
    const got = apply(data, before, c.act), a = c.after, where = `state machine, ${id}:${c.id}`;
    if (!got) { problems.push(`${where}: the page would refuse an act the lab recorded as accepted`); continue; }
    if (!a) { problems.push(`${where}: no recorded state to compare`); continue; }
    if (String(got.used) !== a.challengesUsed) problems.push(`${where}: ${got.used} cancellations, the lab recorded ${a.challengesUsed}`);
    if (Boolean(got.request) !== Boolean(a.request)) problems.push(`${where}: request ${got.request ? 'live' : 'none'}, the lab recorded ${a.request ? 'live' : 'none'}`);
    if (got.request && a.request) {
      const minedSince = Number(c.at) - Number(a.request.initiatedAt);
      if (got.request.since !== minedSince) problems.push(`${where}: ${got.request.since} seconds since the request, the lab recorded ${minedSince}`);
      if (Number(a.request.executableAt) - Number(a.request.initiatedAt) !== Number(data.vaults[id].delay)) problems.push(`${where}: the recorded wait is not the delay`);
      if (Number(a.request.expiresAt) - Number(a.request.executableAt) !== Number(data.vaults[id].window)) problems.push(`${where}: the recorded window is not the window`);
    }
    if ((got.holder === 2) !== (a.credentialGeneration !== c.before.credentialGeneration)) problems.push(`${where}: whose key holds the vault differs from the record`);
    if (a.verifierGeneration !== undefined && (got.verifierNo === 2) !== (a.verifierGeneration !== c.before.verifierGeneration)) problems.push(`${where}: which verifier is in place differs from the record`);
    if (BigInt(a.assetBalance) - BigInt(c.before.assetBalance) !== -BigInt(unit) * BigInt(got.spent.length)) problems.push(`${where}: what was spent differs from the record`);
  }
  if (!n) problems.push(`state machine, ${id}: no accepted call was replayed`);
  return problems;
}
