// Invariants of the built page and its data, and altered pages that must be refused. Offline; run after tools/build.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import reg from '../claims/registry.mjs';
import { assemble, jcs, sha512 } from '../tools/assemble.mjs';
import { ACTS } from '../tools/derive.mjs';
import { FIRST, canSilence, doorsOf, instant, momentsOf, normalize, stateAt, underOf, verifierOf } from '../src/model.js';
import { shuffled } from '../src/wall.js';
import { provenanceMd, renderPage } from '../tools/page.mjs';
import { cacheDir, cacheProblem, readAt } from '../tools/research-cache.mjs';
import { compareDigests, VERDICT } from '../src/integrity.js';

const EX = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const text = (...p) => readFileSync(path.join(EX, ...p), 'utf8');
{ const problem = cacheProblem(cacheDir()); if (problem) throw new Error(`${problem}: run node recovery/tools/fetch-research.mjs`); }

const html = text('dist', 'living-recovery.html'), dataText = text('dist', 'recovery-data.json'), data = JSON.parse(dataText);
const source = Object.fromEntries(['model', 'integrity', 'wall', 'app'].map((m) => [m, text('src', `${m}.js`)]));
const code = Object.values(source).join('\n').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '');
const markup = html.replace(/<script\b[\s\S]*?<\/script>/g, '').replace(/<style\b[\s\S]*?<\/style>/g, '');
const count = (s, re) => [...s.matchAll(re)].length;

const made = assemble({ reg, pins: JSON.parse(text('claims', 'pins.json')), read: (paths) => readAt(cacheDir(), reg.meta.commit, paths) });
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
        if (kind === 'unmeasured') { blank++; assert.match(inner, />Not measured</, where); return; }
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
});

test('nothing on the page lets one answer stand for a whole stage of a request', () => {
  // the marks around a registered figure are comments, which leave no gap in what a reader sees
  const seen = markup.replace(/<!--[^>]*-->/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), all = seen + ' ' + source.app + ' ' + source.wall + ' ' + dataText;
  for (const must of ['Each doorway is one act at one moment', 'even where the rules would allow it', 'Each row is one moment', 'no properly made call of that act is on record for that moment', 'At every other stop a filled doorway stands for one second', 'Take over is drawn as wide as the days the vault sets for it, from day 7 until day 21 begins. That width is a setting, not a result.', 'With no request no clock runs, and a filled doorway stands for the situation', 'Cancel stands only for calls made with the same number used', 'numbers the keys and the verifiers as a scene uses them']) assert.ok(seen.includes(must), `does not say "${must}"`);
  for (const never of ['keeps the answer', 'in the same phase', 'the gate can open', 'with the gate open', 'stays open for', 'the gate then stays']) assert.ok(!all.includes(never), `says "${never}"`);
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
  assert.match(text('src/page.html').replace(/\s+/g, ' '), /In the second prototype, what follows a request for a new key alone was tried only after the verifier had been replaced once\./);
});

test('the page says of which vaults the takeovers and the spends were counted', () => {
  // three of the spends were made in vaults that saw no takeover, so "the vaults of the takeovers" would be too few
  const said = text('src/page.html').replace(/\s+/g, ' ');
  assert.match(said, /takeovers the lab saw accepted in its recovery vaults, the recorded balance was the same before and after every one\. Each of the \{\{v:spends\}\} spends accepted there lowered it/);
});

test('what the page says of a step the visitor takes alone compares no balances: only a derived scene may', () => {
  const said = source.app.slice(source.app.indexOf('function go(act)'), source.app.indexOf('}[act]);'));
  assert.deepEqual([...said.matchAll(/^ {4}(\w+): /gm)].map((m) => m[1]), ACTS);
  assert.doesNotMatch(said, /\b(balance|money|outside)\b/i);
});

test('the page keeps the boundaries of the research it presents', () => {
  const seen = markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), all = (seen + ' ' + dataText).toLowerCase();
  for (const must of ['Both vaults here are experimental prototypes on a simulated chain.', 'GEN2_NOT_ADMITTED', 'measures nothing itself', 'were tried on a copy of the vault that was then thrown away.', 'by an AI reviewer, which is not an audit', 'These are two separate prototypes, and no vault that combines them is shown here.', 'This page takes no position on them.', 'the asset is made up', 'Not measured']) assert.ok(seen.includes(must), must);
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
  assert.deepEqual(rules.filter(([, body]) => /;opacity:/.test(body)).map(([selector]) => selector), ['.wall::before', '.btn:disabled', '.rail:not([data-live]) .rail-t,.rail:not([data-live]) .plumb']);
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
