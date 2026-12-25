// Invariants of the built page and its data, and altered pages that must be refused. Offline; run after tools/build.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import reg from '../claims/registry.mjs';
import { assemble, jcs, sha512 } from '../tools/assemble.mjs';
import { ACTS } from '../tools/derive.mjs';
import { FIRST, canSilence, doorsOf, instant, momentsOf, normalize, underOf, verifierOf } from '../src/model.js';
import { settled, shuffled } from '../src/wall.js';
import { provenanceMd, renderPage } from '../tools/page.mjs';
import { cacheDir, cacheProblem, commitAt, readAt } from '../tools/research-cache.mjs';
import { compareDigests, VERDICT } from '../src/integrity.js';

const EX = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = (...p) => readFileSync(path.join(EX, ...p), 'utf8');
{ const problem = cacheProblem(cacheDir()); if (problem) throw new Error(`${problem}: run node recovery/tools/fetch-research.mjs`); }

const html = text('dist', 'living-recovery.html'), dataText = text('dist', 'recovery-data.json'), data = JSON.parse(dataText);
const source = Object.fromEntries(['model', 'integrity', 'wall', 'app'].map((m) => [m, text('src', `${m}.js`)]));
const code = Object.values(source).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
const markup = html.replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/<style\b[\s\S]*?<\/style>/g, '');
const count = (s, re) => [...s.matchAll(re)].length;

const made = assemble({ reg, pins: JSON.parse(text('claims', 'pins.json')), commit: commitAt(cacheDir(), reg.meta.commit), read: (paths) => readAt(cacheDir(), reg.meta.commit, paths) });
const parts = () => ({
  bundle: made.bundle, canonical: made.canonical, digest: made.digest, used: made.used,
  fonts: reg.fonts.map((f) => ({ ...f, bytes: Buffer.from(text('fonts', f.file).trim(), 'base64') })),
  template: text('src', 'page.html'), style: text('src', 'style.css'), app: source.app, modules: ['model', 'integrity', 'wall'].map((m) => [m, source[m]])
});

// ---------------------------------------------------------------- one file, one data text
test('the committed page, data, checksums and evidence map are what the sources and the pinned research produce', () => {
  assert.deepEqual(made.errors, []);
  const page = renderPage(parts());
  assert.deepEqual(page.errors, []);
  assert.ok(page.html === html, 'dist/living-recovery.html');
  assert.ok(made.canonical === dataText, 'dist/recovery-data.json');
  assert.ok(provenanceMd(made) === text('PROVENANCE.md'), 'PROVENANCE.md');
  assert.equal(text('dist', 'SHA512SUMS'), `${sha512(html)}  living-recovery.html\n${sha512(dataText)}  recovery-data.json\n`);
});

test('the data is one canonical text without JSON numbers, embedded byte for byte beside its digest', () => {
  assert.equal(jcs(data), dataText);
  assert.equal(/<script type="application\/json" id="recovery-data">([^<]*)<\/script>/.exec(html)[1], dataText);
  assert.equal(/id="digest-rec">([^<]*)</.exec(html)[1], sha512(dataText));
});

test('the page is one ASCII document that loads nothing and links only to the pinned research', () => {
  assert.ok(html.startsWith('<!DOCTYPE html>\n<html lang="en">'));
  assert.doesNotMatch(html, /[^\x0a\x20-\x7e]/, 'printable ASCII and LF only');
  assert.match(html, /<title>WalletWall \| Recovery<\/title>\n<meta name="claude:search" content="[^"]{80,599}">/);
  for (const m of html.matchAll(/\s(src|srcset|poster|data|action|formaction|ping|background)=["']([^"']*)["']/g)) assert.match(m[2], /^data:/, `loads ${m[2]}`);
  for (const m of html.matchAll(/url\(([^)]*)\)/g)) assert.match(m[1], /^["']?data:/, `loads ${m[1]}`);
  assert.doesNotMatch(markup, /<(iframe|object|embed|base|video|audio|img|form(?! method="dialog"))\b/i);
  assert.doesNotMatch(markup, /\son[a-z]+\s*=/i, 'no inline handlers');
  assert.deepEqual([...html.matchAll(/<link\b[^>]*>/g)].map((m) => m[0]), ['<link rel="icon" href="data:,">']);
  const lab = 'https://github.com/Wallet-Wall/walletwall-quantum-lab', pin = reg.meta.commit, prs = data.studies.map((s) => s.pr).join('|');
  const allowed = new RegExp(`^(#[a-z][a-z0-9-]*|${lab}/(tree/${pin}|blob/${pin}/(research|evidence)/[\\w./-]+(#L\\d+(-L\\d+)?)?|commit/[0-9a-f]{40}|pull/(${prs})))$`);
  const links = [...markup.matchAll(/href="([^"]*)"/g)].map((m) => m[1]).filter((h) => h !== 'data:,');
  assert.ok(links.length > 60);
  for (const h of links) { assert.match(h, allowed); if (h.startsWith('#')) assert.ok(markup.includes(`id="${h.slice(1)}"`), h); }
});

test('the scripts have no route to a network, to storage, to other code or to the clock', () => {
  const REACH = /\b(fetch|XMLHttpRequest|WebSocket|WebTransport|EventSource|sendBeacon|RTCPeerConnection|importScripts|localStorage|sessionStorage|indexedDB|caches|cookie|cookieStore|serviceWorker|SharedWorker|Worker|BroadcastChannel|postMessage|eval|innerHTML|outerHTML|insertAdjacentHTML|srcdoc|alert|confirm|prompt|Date|random|navigator|history|location|setInterval)\b|\bimport\s*\(|\bFunction\s*\(|document\.write|window\.open|setTimeout\(\s*['"`]/;
  assert.doesNotMatch(code, REACH);
  for (const bad of ["fetch('/x')", 'localStorage.x = 1', 'new Function("x")', "import('./x.js')", 'el.innerHTML = s', 'document.cookie', 'navigator.sendBeacon(u)', 'location.href = u', "setTimeout('x()', 1)", 'Date.now()']) assert.match(bad, REACH, 'positive control');
  assert.match(code, /crypto\.subtle\.digest\('SHA-512'/, 'positive control: the scan reads the page\'s own scripts');
});

// ---------------------------------------------------------------- the page says what the data says
// The calls a later study made at one moment to a vault with the same contract and settings, worked out from the data alone.
const elsewhere = (id, key, since, act) => Object.entries(data.later.calls).filter(([, c]) => c.of === id && c.key === key && c.act === act && (since === '' || (since === 0 ? Number(c.since) <= 1000 : Number(c.since) === since))).map(([ref]) => ref);
test('every row of the tables is one moment the lab tried, and every cell is the doorway at that moment', () => {
  const tables = [...markup.matchAll(/<table class="tried">([\s\S]*?)<\/table>/g)].map((m) => [...m[1].split('<tbody>')[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((r) => r[1]));
  const calls = [], plain = (s) => s.replace(/<br>|&#160;/g, ' ').replace(/<[^>]+>/g, '');
  let filled = 0, blank = 0;
  Object.entries(data.vaults).forEach(([id, v], t) => {
    const acts = ACTS.filter((a) => a !== 'initiateVerifierRecovery' || v.replaces), moments = momentsOf(v);
    assert.equal(tables[t].length, moments.length, `vault ${id}: one row for each moment`);
    moments.forEach(({ key, since }, i) => {
      // worked out from the calls alone: properly made, in this situation, at this second or in the first minutes
      const where = `${id} ${key} ${since}`, then = (c) => since === '' || (since === 0 ? Number(c.since) <= 1000 : Number(c.since) === since);
      const doors = acts.map((act) => Object.entries(v.calls).filter(([, c]) => c.proper && c.act === act && c.key === key && then(c)));
      const cells = [...tables[t][i].matchAll(/<td class="g g--(open|refused|unmeasured)">([\s\S]*?)<\/td>/g)];
      assert.deepEqual(cells.map((c) => c[1]), doors.map(([first]) => (!first ? 'unmeasured' : first[1].outcome === 'ACCEPT' ? 'open' : 'refused')), where);
      cells.forEach(([, kind, inner], k) => {
        if (kind === 'unmeasured') { blank++; assert.match(inner, elsewhere(id, key, since, acts[k]).length ? />Not measured here</ : />Not measured</, `${where} ${acts[k]}`); return; }
        filled++;
        assert.ok(inner.includes(`data-vault="${id}" data-key="${key}" data-since="${since}" data-act="${acts[k]}"`), where);
        calls.push(...doors[k].map(([c]) => `${id}:${c}`));
      });
      // on a wide screen and on a narrow one the row says which moment it is, never only a stage
      if (since !== '') assert.equal(plain(tables[t][i]).toLowerCase().split(instant(v, since).toLowerCase()).length - 1, 2, `${where}: ${plain(tables[t][i])}`);
      assert.doesNotMatch(tables[t][i], /\bday \d/i, `${where}: the day and its number can come apart at the end of a line`);
    });
  });
  const proper = Object.entries(data.vaults).flatMap(([id, v]) => Object.entries(v.calls).filter(([, c]) => c.proper && ACTS.includes(c.act)).map(([c]) => `${id}:${c}`));
  assert.deepEqual(calls.sort(), proper.sort(), 'every properly made call stands in one cell, and in one only');
  assert.ok(filled > 50 && blank > 50, `${filled} filled, ${blank} blank`);
  // by hand, of the forty-three: nine meet a dashed cell. Two more meet a row whose cell is filled, because the rows tell neither
  // one used cancellation from none nor how the last request ended; the others were made at moments these two runs never tried.
  // So were the seven earlier calls that were sent again.
  assert.equal(count(tables.flat().join(''), />Not measured here</g), 9);
});

test('nothing on the page lets one answer stand for a whole stage of a request', () => {
  // the marks around a registered figure are comments, which leave no gap in what a reader sees
  const seen = markup.replace(/<!--[^>]*-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), all = seen + ' ' + source.app + ' ' + source.wall + ' ' + dataText;
  for (const must of ['Each doorway is one act at one moment', 'even where the rules would allow it', 'Each row is one moment', 'no properly made call of that act is on record for that moment', 'The stop at day 0 stands for the calls of the first minutes after the request, up to 1,000 seconds.', 'At every other stop a filled doorway stands for one second', 'Take over is drawn as wide as the days the vault sets for it, from day 7 until day 21 begins. That width is a setting, not a result.', 'With no request no clock runs, and a filled doorway stands for the situation', 'Cancel stands only for calls made with the same number used', 'numbers the keys and the verifiers as a scene uses them']) assert.ok(seen.includes(must), `does not say "${must}"`);
  for (const never of ['keeps the answer', 'in the same phase', 'the gate can open', 'with the gate open', 'stays open for', 'the gate then stays']) assert.ok(!all.includes(never), `says "${never}"`);
});

// "Not measured" is true only of the studies cited, and only up to the day of the commit they come from. Six kinds of public
// statement say it. The day is written here by hand, from the committer line of the pinned commit; two of the six change with
// the wall and are tested in model.test.mjs, for every state a reader can reach.
const CUTOFF = 'December 23, 2026';
test('every standing statement about what was not measured names the research cutoff', () => {
  const plain = (s) => s.replace(/<!--.*?-->|<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
  const part = (re) => plain(re.exec(markup)[1]), item = (start) => [...markup.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => plain(m[1])).find((t) => t.startsWith(start));
  assert.ok(part(/<p class="lede">([\s\S]*?)<\/p>/).includes(`Each doorway is one act at one moment in one vault: open if WalletWall's Quantum Lab saw it accepted, bricked up if the lab saw it refused, dashed if not measured (research cutoff: ${CUTOFF}), even where the rules would allow it.`), 'the introduction');
  assert.ok(part(/<h2 id="h-tried">[\s\S]*?<p class="narrow">([\s\S]*?)<\/p>/).endsWith(`a dashed one means that no properly made call of that act is on record for that moment in that vault's run (research cutoff: ${CUTOFF}).`), 'the tables');
  assert.ok(item('One uninterrupted run.').includes(`(research cutoff: ${CUTOFF})`), 'the limits');
  assert.ok(part(/<dt><span class="tag unresolved">[\s\S]*?<\/dt>([\s\S]*?)(?=<dt>|<\/dl>)/).includes(`Not measured means that the studies cited here have no call for that moment that was properly made, or sent again with nothing in it out of date, in a vault with the same contract and settings. Not measured here means that they have one, made to another vault (research cutoff: ${CUTOFF}). The moment includes whether a cancellation is left, and for Cancel how many were used.`), 'the kinds of evidence');
  assert.match(part(/<h2 id="h-ledger">[\s\S]*?<p class="narrow">([\s\S]*?)<\/p>/), new RegExp(`one commit of the lab's public repository, made on ${CUTOFF} \\(UTC\\)\\. That day is the research cutoff: `), 'the ledger says where the day comes from');
});

// ---------------------------------------------------------------- the cancellations that are left
test('the allowance stands beside the answer from the first moment on, without the script too, and says what it is not', () => {
  const line = /<p class="left" id="left">([\s\S]*?)<\/p>/.exec(markup.replace(/<!--.*?-->/g, '')), now = /<div class="now">([\s\S]*?)\n  <\/div><\/div>/.exec(markup)[1];
  assert.equal(line[1].replace(/<[^>]+>/g, ''), 'Cancellation allowance: 2 of 2 left until the next takeover. Only the Cancel doorway shows if a cancellation was accepted at this moment.');
  assert.match(line[1], /^<span id="left-n">Cancellation allowance: 2 of 2 left<\/span><span class="left-x">/);
  assert.ok(now.indexOf('id="answer"') < now.indexOf('id="left"') && now.indexOf('id="left"') < now.indexOf('id="next"'), 'between the answer and the buttons, in the bar that stays in view on a phone');
  // it is text: no picture of a level, and nothing that would take it off a screen or away from a screen reader
  assert.doesNotMatch(line[0], /hidden|aria-|<i\b|<svg|role=/);
  const css = text('src', 'style.css');
  for (const m of css.matchAll(/([^{}]*\.left(?![\w-])[^{}]*)\{([^}]*)\}/g)) assert.doesNotMatch(m[2], /display:none|visibility|opacity|clip|text-indent|font-size:0/, m[1]);
  assert.match(markup, /<p id="pick-left" hidden><\/p>/);
  // the count on the wall is the scene's own, and the limits say so
  assert.ok(markup.includes('numbers the keys and the verifiers as a scene uses them. The cancellations that are left are counted the same way.'));
  assert.ok(markup.includes('Cancel stands only for calls made with the same number used. The other doorways tell only whether one is left, and their evidence says where a call was made with another number used.'));
});

// ---------------------------------------------------------------- what a later study adds
const words = (s) => s.replace(/<!--.*?-->|<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&#160;/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,)])/g, '$1').trim();
const LATER = /<h3 class="sub-h" id="h-later">([\s\S]*?)<\/section>/, laterRows = () => [...LATER.exec(markup)[1].matchAll(/<tr data-ref="([^"]+)">([\s\S]*?)<\/tr>/g)].map((m) => [m[1], [...m[2].matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/g)].map((c) => words(c[1])), m[2]]);
// by hand: every second at which one of the fifty was made, and the words for it. None of them names a stop that stands for more.
const SECOND = { '': 'No request', 1: 'One second after the request', 13: '13 seconds after the request', 1010: '1,010 seconds after the request', 1050: '1,050 seconds after the request', 1060: '1,060 seconds after the request', 1070: '1,070 seconds after the request', 1072: '1,072 seconds after the request', 604799: 'One second before day 7', 604800: 'The first second of day 7', 1814399: 'One second before day 21', 1814400: 'The first second of day 21', 1814501: 'Day 21, 101 seconds in', 1814502: 'Day 21, 102 seconds in', 1814503: 'Day 21, 103 seconds in', 1814600: 'Day 21, 200 seconds in' };
const OFF_THE_STOPS = ['vc:p2-spend-in-the-second-of-its-deadline', 'vc:p2-cancellation-in-the-second-of-its-deadline', 'vc:p2-withdrawal-in-the-second-of-its-deadline', 'vc:p2-second-replacing-initiation', 'vc:p2-second-ordinary-initiation', 've:e16-spend', 've:e17'];
// by hand, from the lab's plan: earlier calls that it kept and sent again, unchanged, at moments the wall leaves dashed
const REPEATS = ['ve:e11-the-same-initiation-sent-again', 've:e14-the-same-initiation-at-the-expiry', 've:e14-the-same-ordinary-initiation-at-the-expiry', 've:e15-the-same-initiation-at-the-expiry', 've:e15-the-same-initiation-in-the-last-live-second', 've:e16-the-same-initiation-sent-again', 've:e16-the-same-ordinary-initiation-sent-again'];

test('the later study has lists of its own: forty-three calls and seven repeats, each once, with its act, its second, its outcome, its study and its vault', () => {
  const rows = laterRows();
  assert.deepEqual(rows.map(([ref]) => ref).sort(), Object.keys(data.later.calls).sort());
  assert.deepEqual([rows.length, rows.filter(([ref]) => !REPEATS.includes(ref)).length], [50, 43]);
  assert.deepEqual([...new Set(Object.values(data.later.calls).map((c) => c.since))].sort((a, b) => a - b), Object.keys(SECOND).sort((a, b) => a - b), 'the seconds written here by hand are all there are');
  for (const [ref, cells, row] of rows) {
    const c = data.later.calls[ref], act = data.acts.find((a) => a.id === c.act).name;
    assert.deepEqual([cells[0], cells[1]], [act, SECOND[c.since]], ref);
    assert.equal(cells[3], c.outcome === 'ACCEPT' ? 'Accepted' : `Refused. ${data.reasons[c.outcome].short}`, ref);
    assert.equal(cells[4], `Lab #34, vault ${ref.split(':')[0]} ${ref.startsWith('dc:') ? 'First' : 'Second'} prototype's contract`, ref);
    assert.ok(row.includes(`data-later="${ref}"`), `${ref}: its evidence can be opened`);
  }
  // the names of the buttons tell the fifty apart, and begin with the word that is seen
  const names = rows.map(([, , row]) => /<button\b[^>]* aria-label="([^"]*)"[^>]*>Evidence<\/button>/.exec(row)[1]);
  assert.equal(new Set(names).size, 50); for (const n of names) assert.match(n, /^Evidence: /);
});

test('the situation of a later call is said in full: the verifier, the request, how the last one ended and the cancellations used', () => {
  // by hand, from the lab's scripts
  const at = Object.fromEntries(laterRows().map(([ref, cells]) => [ref, cells[2]]));
  assert.equal(at['vc:p2-spend-in-the-second-of-its-deadline'], 'The verifier answers. A request for a new key and verifier.');
  assert.equal(at['vc:p2-cancellation-in-the-second-of-its-deadline'], 'The verifier answers. A request for a new key and verifier. No cancellation used.');
  assert.equal(at['vc:p1-withdrawal-with-the-verifier-dead-in-the-last-live-second'], 'The verifier is silent. A request for a new key and verifier.');
  assert.equal(at['dc:k4'], 'The verifier answers. A request for a new key. One cancellation used.');
  assert.equal(at['vc:p0-withdrawal-with-nothing-recorded'], 'The verifier is silent.');
  assert.equal(at['vc:p3-cancellation-after-the-execution'], 'The verifier answers. The last request ended in a takeover. No cancellation used.');
  assert.equal(at['ve:e7-replacing-initiation'], 'The verifier answers. The holder had cancelled the last request.');
  assert.equal(at['ve:e11-spend'], 'The verifier answers. The holder had cancelled the last request. Both cancellations used.');
  assert.equal(at['ve:e15-spend-at-the-expiry'], 'The verifier is silent. A request for a new key and verifier. Both cancellations used.');
});

test('the seven made between the stops of the wall stand apart, in sight, each at its own second and in no other moment', () => {
  const part = LATER.exec(markup)[1], [seen, folded] = part.split('<details'), ref = (s) => [...s.matchAll(/<tr data-ref="([^"]+)">/g)].map((m) => m[1]);
  assert.deepEqual(ref(seen).sort(), [...OFF_THE_STOPS].sort());
  assert.equal(ref(folded).length, 36);
  for (const [r, cells] of laterRows().filter(([x]) => OFF_THE_STOPS.includes(x))) assert.doesNotMatch(cells[1], /first minutes|^Day \d+$|first second/, r);
  assert.match(words(seen), /seven were made at seconds for which the wall has no stop\. Each keeps its own second\. Those of day 0 came after the first minutes, which end here at 1,000 seconds; those of day 21 came after its first second\./);
});

test('an earlier call that the lab sent again stands in a list of its own, and the page says how many there are and that it counts none', () => {
  const part = LATER.exec(markup)[1], lists = part.split('<details'), refs = (s) => [...s.matchAll(/<tr data-ref="([^"]+)">/g)].map((m) => m[1]);
  assert.equal(lists.length, 3);
  assert.deepEqual(refs(lists[2]).sort(), REPEATS);
  assert.deepEqual(Object.keys(data.later.calls).filter((ref) => data.later.calls[ref].again).sort(), REPEATS);
  for (const must of ['In one of these vaults the lab also sent nine earlier calls again, unchanged, while nothing in them had gone out of date.', 'This page calls each of them a repeat and does not count it as properly made, so they are not among the 135.', 'Of these repeats, two fall on doorways that the wall\'s own runs had filled, and had the same answer.', 'The other seven fall on dashed doorways. The words of those doorways name them, and each keeps its own second.'])
    assert.ok(words(lists[1]).includes(must), `in sight, before the list, it does not say "${must}": ${words(lists[1]).slice(-700)}`);
  assert.match(words(lists[2]), /The seven repeats at dashed doorways Act When /, 'the name of the list');
  assert.deepEqual([...new Set([...REPEATS, ...made.agreeAgain].map((ref) => ref.split(':')[0]))], ['ve'], 'one vault');
});

test('the page says what it does with the later study: how many calls, how many agree, and that no two runs are joined', () => {
  const said = words(LATER.exec(markup)[1].split('<table')[0]);
  for (const must of ['Of these, three have the same settings as the vaults on the wall.', 'the lab made 135 properly made calls of the six acts', '92 fall on doorways that the wall\'s own runs had filled, and every one had the same answer', 'The other 43 fall on doorways that are dashed on the wall', 'Each of these vaults is a run of its own, so no doorway and no scene on this page uses its calls, and no two runs are joined.', 'the doorway stays dashed, and the words of that doorway say what another vault answered', 'For two of them the tables above show a filled cell: the tables tell neither how many cancellations were used nor how the last request ended, and for these calls the wall does.', 'The lab tried 40 of the 43 on a copy of the vault that was then thrown away; the evidence says which.', 'their 89 properly made calls of the six acts are left out']) assert.ok(said.includes(must), `does not say "${must}": ${said}`);
  // its own words, from its own record: how many vaults, that the contracts are the same, and that the review is not edited
  for (const id of ['later-five', 'later-same', 'unedited']) { assert.equal(data.quotes[id].file, 'research/GEN2-RECOVERY-CONFORMANCE-04.md'); assert.ok(LATER.exec(markup)[1].includes(`GEN2-RECOVERY-CONFORMANCE-04.md#L${data.quotes[id].line.replace('-', '-L')}"`), id); }
});

test('a later call never looks like a doorway: the list has no drawn cell, and the tables of the wall\'s vaults hold none of its calls', () => {
  assert.doesNotMatch(LATER.exec(markup)[1], /class="g[ "]|class="gl"|g--open|g--refused|class="tried"/);
  const own = [...markup.matchAll(/<table class="tried">([\s\S]*?)<\/table>/g)].map((m) => m[1]).join('');
  assert.doesNotMatch(own, /data-later|data-ref/);
  assert.equal(count(markup, /data-later="/g), 50, 'and nowhere else on the page');
});

test('the calls that fill no table are told apart: changed on purpose, sent again, or about who sits as a guardian', () => {
  assert.ok(words(markup).includes('The others were changed on purpose, for example by leaving out a signature, or were earlier calls sent again, or were about who sits as a guardian.'));
  assert.equal(data.figures.filled.caveat, 'The other calls to them were changed on purpose, for example by leaving out a signature, or were earlier calls sent again, or were about who sits as a guardian.');
});

// The table of figures stands in the order of their names. A line that leans on "those" or "the same vault" leans on whatever
// stands above it, which is another figure than the one that was meant.
test('every line of the ledger can be read alone, and says of which calls and vaults it is a count', () => {
  const ids = [...markup.matchAll(/<tr id="fig-([a-z0-9-]+)">/g)].map((m) => m[1]);
  assert.deepEqual([ids, ids.length], [Object.keys(data.figures).sort(), 32], 'positive control: the order of the names');
  const shown = new Set(Object.values(data.figures).map((f) => f.display));
  for (const [id, { meaning, caveat }] of Object.entries(data.figures)) {
    assert.doesNotMatch(meaning, /\b(of|in) those\b|\bnew ones\b|\bthe same vaults?\b|\bthen\b(?! thrown away)|^(They|It|Those|These)\b/i, `${id}: ${meaning}`);
    for (const [, n] of meaning.matchAll(/^Of the (\S+) /g)) assert.ok(shown.has(n), `${id}: of the ${n}`);
    if (/^later-/.test(id)) assert.match(meaning, /\blater study\b/, id);
    assert.doesNotMatch(caveat, /^No other figure counts them/, `${id}: two do`);
  }
  assert.ok(Object.values(data.figures).filter((f) => /^Of the /.test(f.meaning)).length > 7, 'positive control');
  // what a repeat is, and what it is not: an earlier call sent again. The 92 are properly made calls, and no repeats
  for (const [id, f] of Object.entries(data.figures)) if (/\brepeats?\b/i.test(`${f.meaning} ${f.caveat}`)) assert.ok(/^later-again-/.test(id) && /\bearlier calls? (of the six acts that the lab )?sent again\b/.test(`${f.meaning} ${f.caveat}`), `${id}: ${f.meaning} ${f.caveat}`);
  assert.equal(data.figures['later-again-w'].caveat, 'A call sent again is not counted as properly made.');
});

test('the words "not measured here" mean one thing: another vault was asked. No scene uses them for something else', () => {
  for (const b of data.moments.flatMap((m) => m.beats)) assert.doesNotMatch(`${b.answer} ${b.say}`, /not measured here/i, b.id);
  assert.ok(data.moments.flatMap((m) => m.beats).find((b) => b.id === 'cancel-2').say.endsWith('The rest of the wall was not measured at this moment, with both cancellations used.'));
});

test('no standing sentence claims for every study what holds for the two runs on the wall', () => {
  const page = words(markup);
  assert.ok(page.includes('When the lab saw it accepted in these two vaults'), 'the heading over the moments of each act');
  assert.equal(count(markup, /<span class="nar">In these two vaults the lab saw it accepted <\/span>/g), 6, 'and on a narrow screen its own words, once for each act');
  for (const order of ['First', 'Second']) assert.ok(markup.includes(`aria-label="${order} prototype, every moment the lab tried in this vault"`), order);
  assert.ok(page.includes('The lab tried the first minutes after a request and moments close to the beginning of day 7 and of day 21, not the days between.'));
  // by hand, from the records of all five vaults: nothing between 1,072 seconds and the last second before day 7, nor from there to day 21
  const seconds = [...Object.values(data.vaults).flatMap((v) => Object.values(v.calls)), ...Object.values(data.later.calls)].filter((c) => c.since).map((c) => Number(c.since));
  assert.ok(seconds.every((t) => t <= 1072 || (t >= 604799 && t <= 604810) || (t >= 1814399 && t <= 1814600)), String(seconds.filter((t) => t > 1072 && !(t >= 604799 && t <= 604810) && !(t >= 1814399 && t <= 1814600))));
  for (const [id, part] of [['status-34', 'A product.'], ['finite-34', 'Every order of events.']]) {
    const item = [...markup.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1]).find((t) => words(t).startsWith(part));
    assert.ok(item.includes(`GEN2-RECOVERY-CONFORMANCE-04.md#L${data.quotes[id].line}"`), `${part} speaks for the later study too`);
  }
  assert.match(markup, /which is not an audit\. Some later changes were not read again\.[^\n]*GEN2-RECOVERY-CONFORMANCE-04\.md#L264-L265"[^\n]*GEN2-RECOVERY-CONFORMANCE-04\.md#L269"/);
});

test('the evidence map holds every call of the later study: the new ones with vault, second and place in the records, the agreeing ones by name, and the vaults left out', () => {
  const map = text('PROVENANCE.md'), part = map.split('## What a later study adds')[1].split('\n## ')[0];
  for (const [ref, c] of Object.entries(data.later.calls)) {
    const row = part.split('\n').filter((l) => l.includes(`| \`${ref}\``));
    assert.equal(row.length, 1, ref);
    assert.ok(row[0].includes(c.since === '' ? '| no request |' : `| ${c.since} s |`), `${ref}: ${row[0]}`);
    assert.ok(row[0].includes(c.outcome === 'ACCEPT' ? '| accepted |' : `| refused as \`${c.outcome}\` |`) && row[0].includes(`\`${c.plan}\``) && row[0].includes(`\`${c.world}\``), ref);
  }
  assert.equal(made.agree.length, 92); for (const ref of made.agree) assert.ok(part.includes(`\`${ref}\``), ref);
  assert.match(part, /`dz`: 39 calls\. `vz`: 50 calls\./);
  // a call that was sent again names the one it repeats
  for (const ref of Object.keys(data.later.calls)) assert.equal(part.includes(`| \`${ref}\`*, which is \`${data.later.calls[ref].again}\` sent again |`), REPEATS.includes(ref), ref);
  assert.deepEqual([...made.agreeAgain].sort(), ['ve:e4-the-same-initiation-sent-again', 've:e8-the-same-initiation-sent-again']); for (const ref of made.agreeAgain) assert.ok(part.includes(`\`${ref}\``), ref);
  assert.match(part, /An earlier call that the lab sent again, unchanged and with nothing in it out of date, is not counted as properly made\./);
  assert.match(part, /No doorway and no scene uses them\./);
});

test('the evidence map gives the second of every call, the count before every cancellation, and the source of every rule', () => {
  const map = text('PROVENANCE.md');
  for (const v of Object.values(data.vaults)) for (const row of Object.values(v.cells)) for (const cell of Object.values(row)) for (const c of cell.calls) {
    const k = v.calls[c];
    const said = [k.since && `${k.since} s`, k.act === 'cancelRecovery' && `${k.used} used`].filter(Boolean).join(', ');
    assert.equal(map.split(`\`${c}\`${k.trial ? '*' : ''}${said && ` (${said})`}`).length > 1, true, `${c}: ${said}`);
  }
  assert.match(map, /`r9` \(1814399 s, 1 used\)/, 'by hand: the first prototype\'s second cancellation');
  assert.match(map, /In brackets, the seconds from the request to the call and, for a cancellation, how many had been used before it\./);
  const part = map.split('## What the documents say of moments nobody tried')[1].split('\n## ')[0], rows = part.split('\n').filter((l) => /^\| [AB] \|/.test(l));
  assert.match(part, /Where nothing was measured and a document speaks of the act, the page writes "The rules allow it" or "The rules refuse it"/);
  assert.equal(rows.length, data.rules.length);
  data.rules.forEach((r, i) => {
    assert.ok(rows[i].startsWith(`| ${r.vault} | ${data.acts.find((a) => a.id === r.act).name} |`) && rows[i].includes(`| ${r.says} |`), rows[i]);
    for (const q of r.quotes) assert.ok(rows[i].includes(`${data.quotes[q].file}:${data.quotes[q].line}`), `${r.act}: ${q}`);
  });
});

test('every beat, doorway, figure, quotation and pinned file is in the evidence map', () => {
  const map = text('PROVENANCE.md');
  for (const b of data.moments.flatMap((m) => m.beats)) { assert.ok(map.includes(`| ${b.answer} |`), b.id); for (const ref of b.basis) assert.ok(map.includes(`\`${ref}\``), ref); }
  for (const v of Object.values(data.vaults)) for (const [key, row] of Object.entries(v.cells)) for (const c of Object.values(row)) assert.ok(map.includes(`| \`${key}\` |`) && c.calls.every((x) => map.includes(`\`${x}\``)), key);
  for (const [id, f] of Object.entries(data.figures)) assert.ok(map.includes(`| ${id} | ${f.display} |`), id);
  for (const [id, q] of Object.entries(data.quotes)) assert.ok(map.includes(`| ${id} | \`${q.file}:${q.line}\` |`), id);
  for (const [f, h] of Object.entries(data.files)) assert.ok(map.includes(`| \`${f}\` | \`${h}\` |`), f);
  for (const s of data.studies) for (const k of ['head', 'landed', 'vault']) assert.ok(map.includes(`\`${s[k]}\``), `${s.id} ${k}`);
});

test('the six kinds of evidence are the Living Exhibit\'s, word for word', () => {
  assert.equal(sha512(JSON.stringify(data.classes.map((c) => [c.id, c.word, c.meaning]))), 'ab877658fae9cff62b410556d7bb2d97ba1495700f601edb1ae5b1c93f56a82df6ef0d5a6b2217828561d22b912dfb21974a7c56613025047f57b07991e36a00');
  for (const c of data.classes) assert.ok(markup.includes(`<span class="tag ${c.id}">${c.word}</span>`));
});

test('a value set before a run is marked as a test setting, and never as evidence', () => {
  const word = Object.fromEntries(data.classes.map((c) => [c.id, c.word])), set = Object.keys(data.figures).filter((id) => data.figures[id].class === 'setting').sort();
  assert.deepEqual(set, ['day-open', 'delay-w', 'limit-w', 'mint', 'seats-w', 'unit', 'window-w']);
  assert.ok(!('setting' in word), 'it is not one of the six kinds');
  for (const [id, f] of Object.entries(data.figures)) assert.ok(new RegExp(`<tr id="fig-${id}">.*?</tr>`).exec(markup)[0].includes(`<span class="tag ${f.class}">${word[f.class] || 'test setting'}</span>`), id);
});

test('the words for a refusal are true wherever the lab met it: with no request, and with one that has run out', () => {
  const met = new Set(Object.values(data.vaults).flatMap((v) => Object.values(v.calls)).filter((c) => c.proper && c.outcome === 'NoRecovery').map((c) => c.key.split('.')[1]));
  assert.deepEqual([...met].sort(), ['expired', 'none'], 'positive control');
  const { short, long } = data.reasons.NoRecovery;
  assert.match(short, /No live request\./); assert.match(long, /No request is live/);
});

test('the page says what the second prototype tried only after its verifier had been replaced once', () => {
  const { calls } = data.vaults.B, first = Object.keys(calls).findIndex((c) => calls[c].act === 'executeRecovery' && calls[c].outcome === 'ACCEPT' && !calls[c].trial);
  const ordinary = Object.entries(calls).filter(([, c]) => c.proper && ACTS.includes(c.act) && /\.ordinary\./.test(c.key));
  assert.deepEqual([...new Set(ordinary.map(([, c]) => c.act))].sort(), ['cancelRecovery', 'cancelRecoveryByQuorum', 'executeRecovery']);
  assert.ok(first > 0 && ordinary.length > 3 && ordinary.every(([id]) => Object.keys(calls).indexOf(id) > first), `${ordinary.map(([id]) => id)} after ${Object.keys(calls)[first]}`);
  assert.match(text('src/page.html').replace(/\s+/g, ' '), /In the second prototype's run, what follows a request for a new key alone was tried only after the verifier had been replaced once, and so it was in the later study's vault vc\. With the first verifier still in place the studies cited here hold one such call, made to vault ve \(research cutoff: /);
  assert.ok(data.later.calls['ve:e17-replacing-initiation'].key.includes('.ordinary.'), 'that one; test/provenance.test.mjs looks for others in every vault of that contract');
  assert.deepEqual([...new Set(Object.values(data.later.calls).filter((c) => c.of === 'B' && c.key.includes('.ordinary.')).map((c) => c.vault))].sort(), ['vc', 've'], 'the page names every vault that such a listed call was made to');
});

test('the page does not say that the second prototype was never asked to replace its guardians: it cannot be', () => {
  const said = text('src/page.html').replace(/\s+/g, ' ');
  assert.match(said, /Replacing the guardians\. In the first prototype the outcome depended on who was being seated, so one doorway could not show it honestly\. The second prototype has no such act\. \{\{c:guardians-first\}\}/);
  assert.match(data.quotes['guardians-first'].quote, /^`rotateGuardians` \(delayed closure only\)$/);
});

test('the page says of which vaults the takeovers and the spends were counted', () => {
  // three of the spends were made in vaults that saw no takeover, so "the vaults of the takeovers" would be too few
  const said = text('src/page.html').replace(/\s+/g, ' ');
  assert.match(said, /takeovers the lab saw accepted in the recovery vaults of the two studies behind the wall, the recorded balance was the same before and after every one\. Each of the \{\{v:spends\}\} spends accepted there lowered it/);
});

test('what the page says of a step the visitor takes alone compares no balances: only a derived scene may', () => {
  const said = source.app.slice(source.app.indexOf('function go(act)'), source.app.indexOf('}[act]);'));
  assert.deepEqual([...said.matchAll(/^ {4}(\w+): /gm)].map((m) => m[1]), ACTS);
  assert.doesNotMatch(said, /\b(balance|money|outside)\b/i);
});

test('the page keeps the boundaries of the research it presents', () => {
  const seen = markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), all = (seen + ' ' + dataText).toLowerCase();
  for (const must of ['Both vaults here are experimental prototypes on a simulated chain.', 'The Vault\'s own status for them stays GEN2_NOT_ADMITTED.', 'measures nothing itself', 'were tried on a copy of the vault that was then thrown away.', 'by an AI reviewer, which is not an audit', 'These are two separate prototypes, and no vault that combines them is shown here.', 'This page takes no position on them.', 'the asset is made up', 'Not measured']) assert.ok(seen.includes(must), must);
  for (const never of ['quantum-proof', 'quantum-secure', 'quantum-safe', 'q-day', 'unhackable', 'hacked', 'guaranteed', 'unsafe wallet', 'production-ready', 'production ready', 'trustless', 'successor', 'gen2_admitted', 'rv-1', 'rv-2']) assert.ok(!all.includes(never), `says "${never}"`);
  assert.doesNotMatch(dataText, /0x[0-9a-fA-F]{40}\b/, 'no address');
});

// ---------------------------------------------------------------- hands, eyes and ears
test('ids are unique, and everything the scripts and labels refer to exists', () => {
  const ids = [...(markup + html.match(/<script type="application\/json"[^>]*>/)[0]).matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((x, i) => ids.indexOf(x) !== i), []);
  const looked = [...source.app.matchAll(/\$\('([a-z0-9-]+)'\)/g), ...source.wall.matchAll(/\bget\('([a-z0-9-]+)'\)/g)].map((m) => m[1]);
  assert.ok(looked.length > 40, 'positive control');
  for (const id of [...looked, ...ACTS.flatMap((a) => [`d-${a}`, `s-${a}`, `n-${a}`])]) assert.ok(ids.includes(id), `#${id}`);
  for (const m of markup.matchAll(/\s(?:aria-labelledby|for)="([^"]+)"/g)) for (const id of m[1].split(' ')) assert.ok(ids.includes(id), `label ${id}`);
});

test('every control has a name and a role a keyboard can reach', () => {
  const buttons = [...markup.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)];
  for (const [all, attrs, inner] of buttons) {
    const filledLater = /\bid="(do|next|back|pick-ev)"/.test(attrs);
    assert.ok(inner.replace(/<[^>]+>/g, '').trim() || /aria-label(ledby)?="[^"]+"/.test(attrs) || filledLater, `a button without a name: ${all.slice(0, 90)}`);
    assert.ok(/type="button"/.test(attrs) || /value="close"/.test(attrs), 'only the dialog\'s own button submits');
  }
  assert.ok(buttons.length > 60);
  assert.equal(count(markup, /<input\b/g), 1);
  assert.match(markup, /<label class="vh" for="time">Time since the request<\/label>\s*<input type="range" id="time"/);
  assert.match(markup, /<dialog id="ev" aria-labelledby="ev-h">/);
  assert.match(markup, /<p class="vh" id="say" aria-live="polite"><\/p>/);
  assert.doesNotMatch(markup, /tabindex="[1-9]/);
  for (const m of markup.matchAll(/<div class="scroll"([^>]*)>/g)) assert.match(m[1], /tabindex="0" role="region" aria-label="[^"]+"/, 'a region that scrolls can be reached and is named');
  assert.ok(count(markup, /<th\b/g) > 60);
  assert.doesNotMatch(markup, /<th\b[^>]*>\s*<\/th>/, 'every table heading says something');
});

test('the way to the evidence stands beside the name of the doorway, before its result, and the button of the act comes last', () => {
  const pick = /<div class="pick" id="pick">([\s\S]*?)\n    <\/div>/.exec(markup)[1], ids = (s) => [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids(pick), ['pick-h', 'pick-ev', 'pick-is', 'pick-why', 'pick-left', 'pick-needs', 'do'], 'a keyboard and a screen reader meet them in this order');
  assert.deepEqual(ids(/<div class="pick-t">([\s\S]*?)<\/div>/.exec(pick)?.[1] ?? ''), ['pick-h', 'pick-ev'], 'one row for the name and the way to the evidence');
});

test('Back rests at the first scene without giving up the focus, and looks as every resting button does', () => {
  assert.doesNotMatch(code, /\$\('back'\)\.disabled/, 'a disabled button loses the focus of whoever pressed it');
  assert.match(text('src', 'style.css'), /\n\.btn:disabled,\.btn\[aria-disabled="true"\]\{opacity:\.45;cursor:default;box-shadow:none\}/);
});

test('the page arrives showing its first scene, so an unread wall never looks like an open one', () => {
  const beat = data.moments[0].beats[0], first = normalize(beat.state), plain = (s) => s.replace(/<!--.*?-->|<[^>]+>/g, '').trim();
  const at = (id) => plain(new RegExp(`<p[^>]* id="${id}"[^>]*>([\\s\\S]*?)</p>`).exec(markup)[1]);
  assert.deepEqual([at('answer'), at('told'), at('ver-x'), at('moment-n')], [beat.answer, beat.say, verifierOf(data, first), data.moments[0].name]);
  for (const d of doorsOf(data, first)) {
    const door = new RegExp(`<div class="door" id="d-${d.act}"[\\s\\S]*?</button></div>`).exec(markup)[0], absent = d.status === 'absent';
    assert.ok(door.startsWith(`<div class="door" id="d-${d.act}" data-act="${d.act}" data-s="${d.status}">`), d.act);
    assert.equal(at(`s-${d.act}`), underOf(data, first, d, false).join(' ').trim());
    assert.equal(/<button[^>]* hidden>/.test(door), absent); assert.equal(/id="s-[^"]*" aria-hidden="true"/.test(door), !absent);
  }
  assert.ok(doorsOf(data, first).some((d) => d.status === 'refused'), 'positive control: the first scene has a shut doorway');
  // what the template types for this scene: a verifier nobody silenced, the keys, no request and no spend
  assert.match(markup, /<div class="ver"[^>]* data-now="answers" data-fixed>/);
  assert.deepEqual([first.verifier, canSilence(data, first), first.holder, first.verifierNo, first.request, first.spent, first.lost], ['answers', false, 1, 1, null, [], false]);
  assert.deepEqual(['key-ver', 'key-holder', 'key-new'].map((id) => new RegExp(`id="${id}">([^<]*)<`).exec(markup)[1]), ['Verifier 1', 'Key 1', 'Key 2']);
  assert.deepEqual([at('rail-none'), at('ground-t')], ['No request is live.', 'Outside the vault: nothing yet.']);
  // without the script, what needs it is not shown, and a note says so
  assert.match(html, /<noscript><style>\.moments,\.deck,\.pick,\.btn,\.lk,[^<]*\{display:none\}<\/style><\/noscript>\s*<\/head>/);
  assert.match(markup, /<p class="note nojs">[^<]*need JavaScript/);
});

test('the marks EC and PQ are explained beside the wall, to a screen reader too', () => {
  const key = /<ul class="sig-key">([\s\S]*?)<\/ul>/.exec(markup)[1];
  assert.doesNotMatch(key, /aria-hidden/);
  assert.deepEqual([...key.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => m[1].replace(/<[^>]+>/g, '')), ['EC An older kind of signature, ECDSA.', 'PQ A newer kind, ML-DSA-65. A verifier has to check it.']);
});

// Contrast as WCAG 2 defines it, from the colours in the styles. Text of any size is held to the limit for small text.
const css = text('src', 'style.css');
const colour = (name) => {
  const v = name.startsWith('#') ? `#${name.slice(1).repeat(2)}` : new RegExp(`--${name}:(#[0-9A-Fa-f]{6}|rgba\\([\\d.,]+\\));`).exec(css)[1];
  return v[0] === '#' ? [1, 3, 5].map((i) => parseInt(v.slice(i, i + 2), 16)).concat(1) : v.slice(5, -1).split(',').map(Number);
};
const light = (c) => c.slice(0, 3).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (name, ground, dim = 1) => {
  const c = colour(name), g = colour(ground), a = c[3] * dim, [hi, lo] = [light(c.map((v, i) => v * a + (g[i] ?? 0) * (1 - a))), light(g)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
test('every text colour reaches 4.5 to 1 on its ground, and nothing dims text', () => {
  const GROUND = { ink: 'paper', 'ink-2': 'paper', 'ink-solid': 'paper', 'terra-ink': 'paper', cream: 'char', 'cream-2': 'char', 'cream-3': 'char', char: 'cream' };
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => [m[1].trim(), `;${m[2]};`]), set = (body, name) => (new RegExp(`;${name}:(?:var\\(--([\\w-]+)\\)|(#fff))[; ]`).exec(body) || []).slice(1).find(Boolean);
  const pairs = rules.map(([selector, body]) => [selector, set(body, 'color'), set(body, 'background')]).filter(([, ink]) => ink);
  assert.deepEqual([...new Set(pairs.map(([, ink]) => ink))].filter((ink) => ink !== '#fff').sort(), Object.keys(GROUND).sort(), 'every text colour is judged');
  for (const [selector, ink, ground] of pairs) if (ground || ink !== '#fff') assert.ok(contrast(ink, ground || GROUND[ink]) >= 4.5, `${selector}: ${contrast(ink, ground || GROUND[ink]).toFixed(2)}`);
  assert.ok(pairs.filter(([, ink, ground]) => ink === '#fff' && ground).length >= 4, 'white is judged on the ground its own rule sets');
  // what may be translucent: the drawing behind headings, a button that is switched off, and the empty rail
  assert.deepEqual(rules.filter(([, body]) => /;opacity:/.test(body)).map(([selector]) => selector), ['.wall::before', '.btn:disabled,.btn[aria-disabled="true"]', '.rail:not([data-live]) .rail-t,.rail:not([data-live]) .plumb']);
  assert.ok(contrast('cream-2', 'char', 0.55) < 4.5, 'control: the day labels dimmed to 55% are too faint');
});

test('the first stop of the rail stands for the calls of the first minutes, and says so', () => {
  for (const [id, v] of Object.entries(data.vaults)) {
    const early = Object.values(v.calls).filter((c) => c.proper && ACTS.includes(c.act) && c.since !== '' && Number(c.since) <= FIRST);
    assert.ok(early.length > 5 && early.every((c) => Number(c.since) > 0), `vault ${id}`);
    assert.equal(instant(v, 0), 'Day 0, the first minutes');
  }
  assert.match(markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), /The stop at day 0 stands for the calls of the first minutes after the request/);
});

test('nothing moves on its own, and a reader who asks for less motion gets none', () => {
  const css = text('src', 'style.css');
  assert.doesNotMatch(css, /@keyframes|animation:\s*(?!none)[a-z]/i);
  assert.match(css, /@media \(prefers-reduced-motion:reduce\)\{\*,\*::before,\*::after\{transition:none!important;animation:none!important/);
  assert.equal(count(code, /\.animate\(/g), 1, 'one place starts a movement');
  assert.match(source.wall, /const moving = Boolean\(current && cause && !still\(\)\);/, 'and only for an act of the reader, with motion allowed');
  const flights = [...source.wall.matchAll(/^.*\bfly\((?!source).*$/gm)].map((m) => m[0]);
  assert.equal(flights.length, 5, 'positive control: spend, name, stop, and the two of a takeover');
  for (const line of flights) assert.match(line, /if \((moving|old)\b|if \(old\.two\)|^\s+fly\(get\('key-holder'\)/, line);
  assert.match(css, /@media \(forced-colors:active\)/);
});

// ---------------------------------------------------------------- the bricks
test('the order in which bricks are laid is a shuffle: every brick once, the same for the same seed, another for another', () => {
  for (const n of [1, 2, 60, 96, 192]) for (const seed of [1, 2, 3.5, 1234.567, 98765432.1]) {
    const order = shuffled(n, seed);
    assert.deepEqual([...order].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i), `${n} bricks, seed ${seed}`);
    assert.deepEqual(shuffled(n, seed), order, 'the same seed lays them the same way');
  }
  const runs = Array.from({ length: 200 }, (_, i) => shuffled(48, i + 1));
  assert.equal(new Set(runs.map(String)).size, 200, 'two hundred seeds, two hundred orders');
  // no brick and no corner is favoured: each place is laid first, and in the first half, about as often as any other
  const early = Array.from({ length: 48 }, (_, b) => runs.filter((r) => r[b] < 24).length);
  assert.ok(Math.min(...early) > 65 && Math.max(...early) < 135, `laid in the first half ${Math.min(...early)} to ${Math.max(...early)} times of 200`);
  assert.notDeepEqual(shuffled(48, 0), Array.from({ length: 48 }, (_, i) => i), 'a seed of zero still shuffles');
});

// The pause after an act (DESIGN.md): what has come under the finger can be pressed when the page has stood still for a while. The
// browser is played here by a list of frames, each with its time and with where the page stands in it.
test('a page has settled when it has stood still for a while, however it came to a stop and however late its frames come', () => {
  const steps = (from, to, by = 16) => Array.from({ length: Math.ceil((to - from) / by) }, (_, i) => from + i * by), still = (from, to, place) => steps(from, to).map((t) => [t, place]), glide = (from, to) => steps(from, to).map((t) => [t, 'at ' + t]);
  const since = (frames) => { const asked = settled(280), i = frames.findIndex(([t, place]) => asked(t, place)); return i < 0 ? null : frames[i][0]; };
  // after: the time of the last frame in which the page moved, or of the first one if it never did. The wait counts from the frame after it.
  for (const [what, frames, after] of [
    ['at rest from the first frame, as with reduced motion', still(8, 600, 'there'), 8],
    ['a first frame that comes late', [[450, 'there'], ...still(466, 1200, 'there')], 450],
    ['a glide', [...glide(8, 420), ...still(424, 1200, 'there')], 424],
    ['a glide that is ended on the way', [...glide(8, 200), ...still(200, 900, 'at 184')], 184],
    ['a glide whose frames stop for half a second, and that arrives in the next one', [...glide(8, 200), [750, 'there'], ...still(766, 1500, 'there')], 750],
    ['a phone that is turned after the page had come to rest', [...still(8, 200, 'upright'), ...still(200, 900, 'sideways')], 200],
    ['a page that is scrolled again and again', [...still(8, 200, 'a'), ...still(200, 440, 'b'), ...still(440, 1200, 'c')], 440]
  ]) {
    const at = since(frames), next = frames.find(([t]) => t > after)[0];
    assert.ok(at - after >= 280, `${what}: settled ${at - after} ms after it came to rest`);
    assert.equal(at, frames.find(([t]) => t - next >= 280)[0], `${what}: at the first frame that is late enough`);
  }
  assert.equal(since([...glide(8, 420), ...still(424, 700, 'there')]), null, 'too soon to say');
  assert.equal(since([...still(8, 200, 'there'), [900, 'there']]), 900, 'a late frame that finds it where it was: it stood there all the time');
});

test('every course is made of bricks, enough of them for the widest doorway', () => {
  for (const a of ACTS) {
    const way = /<div class="way" aria-hidden="true">([\s\S]*?)<\/div>/.exec(new RegExp(`<div class="door" id="d-${a}"[\\s\\S]*?</button></div>`).exec(markup)[0])[1];
    const courses = [...way.matchAll(/<i class="c" style="--i:(\d+)">((?:<b><\/b>)+)<\/i>/g)];
    assert.deepEqual(courses.map((c) => Number(c[1])), Array.from({ length: 12 }, (_, i) => i), a);
    for (const c of courses) assert.equal(count(c[2], /<b>/g), a === 'executeRecovery' ? 16 : 8, a);
    assert.equal(way.replace(/<i class="c"[^>]*>(?:<b><\/b>)+<\/i>/g, ''), '', `${a}: nothing but courses`);
  }
});

test('the digest comparison reports agreement only when all sixty-four bytes are equal', () => {
  const d = sha512('x'), last = d.slice(0, -1) + (d.endsWith('0') ? '1' : '0');
  assert.deepEqual([compareDigests(d, d).agree, compareDigests(d, d).equal], [true, 64]);
  assert.deepEqual([compareDigests(d, last).agree, compareDigests(d, last).equal], [false, 63]);
  for (const bad of ['', d.toUpperCase(), d.slice(1), undefined]) assert.throws(() => compareDigests(d, bad), RangeError);
  assert.match(VERDICT.agree, /nothing more: not who built the page/);
  assert.match(VERDICT.differ(63), /differ in 1 of 64 bytes/);
});

// ---------------------------------------------------------------- altered pages
const REFUSED = [
  ['a number typed into the template', (p) => { p.template = p.template.replace('<h2 id="h-money">', '<h2 id="h-money">In 9 days '); }, /numeral "9" typed into the page/],
  ['a figure nobody registered', (p) => { p.template = p.template.replace('{{v:takeovers}}', '{{v:nope}}'); }, /unknown figure nope/],
  ['a quotation nobody registered', (p) => { p.template = p.template.replace('{{q:owner}}', '{{q:nope}}'); }, /unknown quote nope/],
  ['a registered figure the page no longer shows', (p) => { p.template = p.template.replace('{{v:spends}}', 'many'); }, /figure spends is registered but never used/],
  ['a registered quotation nothing on the page uses', (p) => { p.template = p.template.replace('{{c:trial}}', ''); }, /quote trial is registered but never used/],
  ['an unknown placeholder', (p) => { p.template += '%%NOPE%%'; }, /unknown placeholder NOPE/],
  ['a character outside ASCII', (p) => { p.template = p.template.replace('Skip to the wall', 'Skip to the wall\u2026'); }, /page is not printable ASCII near/],
  ['an image from a server', (p) => { p.template += '<img src="https://example.invalid/x.png">'; }, /page loads https:\/\/example\.invalid/],
  ['a stylesheet from a server', (p) => { p.template += '<link rel="stylesheet" href="https://example.invalid/x.css">'; }, /page links <link rel="stylesheet"/],
  ['an imported stylesheet', (p) => { p.style += '@import "https://example.invalid/x.css";'; }, /page imports @import/],
  ['a background from a server', (p) => { p.style += '.x{background:url(https://example.invalid/x.png)}'; }, /page loads https:\/\/example\.invalid/],
  ['a script that would end early', (p) => { p.app += '\nconst x = "</script>";'; }, /a script contains "<\/script"/],
  ['altered font bytes', (p) => { p.fonts[0].bytes = Buffer.concat([p.fonts[0].bytes, Buffer.from([0])]); }, /font sora-latin-wght\.woff2\.b64: SHA-512 of the decoded bytes differs/],
  ['a module form the build does not know', (p) => { p.modules[0][1] += '\nexport default 1;'; }, /model: an import or export the build does not handle/]
];
for (const [what, change, reason] of REFUSED) {
  test(`refused: ${what}`, () => {
    const p = parts(), before = JSON.stringify([p.template, p.style, p.app, p.modules, p.fonts.map((f) => f.bytes.length)]);
    change(p);
    assert.notEqual(JSON.stringify([p.template, p.style, p.app, p.modules, p.fonts.map((f) => f.bytes.length)]), before, 'the control changes the page');
    const { errors } = renderPage(p);
    assert.ok(errors.some((e) => reason.test(e)), `expected ${reason}, got:\n${errors.join('\n') || '(no error)'}`);
  });
}
