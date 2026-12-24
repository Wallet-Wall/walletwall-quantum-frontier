// Cross-browser check of the built page: Chromium from 320 to 1920 pixels, Firefox and WebKit from 390 to 1440, with a
// mouse, a keyboard and a touch screen, with and without reduced motion, in forced colours, and without JavaScript. Not
// part of CI, because it needs browsers:
//   PLAYWRIGHT_CORE=<path to playwright-core> node recovery/tools/xcheck.mjs [filter]
// It writes recovery/xcheck/xcheck.json and screenshots, which are never committed. Contexts run four at a time.
//
// In every context: all beats against the data the page carries (answer, doorways, words, verifier, request, spends), page
// overflow, labels that touch or are cut off, a dashed outline around every doorway that was not measured and around no
// other, a request on every whole day and in the last second before days 7 and 21, by keyboard and by hand, and moved back in
// time, the main button at rest where the lab saw no such call accepted, every filled cell of the tables shown on the wall at
// its second, the order and visibility of keyboard focus, the dialog's focus, every evidence panel of the tables and limits
// and of the blank doorways, motion (none when the reader asks for none), bricks set in shuffled order, on bare wall unless
// the doorway was open, announcements, the names a screen reader is given, the digest, requests, storage and the console.
// The sentence beside the wall and the panel behind every doorway, also with one cancellation used, do not depend on the
// width and are read at 390 and 1440 pixels. Planted faults must be found, or the context does not count as passed.
// Without JavaScript the page must stand on its first scene, with nothing on show that needs the script.
// There is no server: each browser is handed the page from memory at a reserved address, and any other request is refused
// and reported.
// WebKit here is Playwright's build, not Safari, and reading the accessibility tree is not using a screen reader.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url), LIB = process.env.PLAYWRIGHT_CORE || 'playwright-core', pw = require(LIB);
const EX = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(EX, 'xcheck');
const PAGE = readFileSync(path.join(EX, 'dist', 'living-recovery.html'), 'utf8'), DATA = readFileSync(path.join(EX, 'dist', 'recovery-data.json'), 'utf8');
const beats = JSON.parse(DATA).moments.flatMap((m) => m.beats.map((b) => ({ ...b, moment: m.id })));
const ACTS = ['spend', 'cancelRecovery', 'cancelRecoveryByQuorum', 'initiateRecovery', 'initiateVerifierRecovery', 'executeRecovery'];
mkdirSync(OUT, { recursive: true });

// The same page with one letter of its data changed: the digest check must notice.
const ALTERED = PAGE.replace('"scenario":"Normal operation"', '"scenario":"Normal operatiom"');
if (ALTERED === PAGE) throw new Error('the altered page equals the page');
const HOME = 'https://living-recovery.test/', SERVED = { [HOME]: PAGE, [HOME + 'altered']: ALTERED }; // https, so that WebCrypto is there

const CONTEXTS = [
  ...[320, 640, 768, 1024, 1200, 1440, 1920].map((width) => ({ engine: 'chromium', width })),
  { engine: 'chromium', width: 390, touch: true }, { engine: 'chromium', width: 390, reduce: true }, { engine: 'chromium', width: 1440, reduce: true }, { engine: 'chromium', width: 1440, forced: true },
  ...[390, 768, 1440].map((width) => ({ engine: 'firefox', width })), { engine: 'firefox', width: 1440, reduce: true },
  ...[768, 1440].map((width) => ({ engine: 'webkit', width })), { engine: 'webkit', width: 390, touch: true }, { engine: 'webkit', width: 390, reduce: true },
  { engine: 'chromium', width: 1440, bare: true }, { engine: 'firefox', width: 768, bare: true }, { engine: 'webkit', width: 390, bare: true }
].map((c) => ({ ...c, name: [c.engine, c.width, c.bare && 'noscript', c.touch && 'touch', c.reduce && 'reduced', c.forced && 'forced'].filter(Boolean).join('-') })).filter((c) => c.name.includes(process.argv[2] || ''));

// ---------------------------------------------------------------- run in the page
// Everything that is wrong with what the page shows now. want: the beat it should show, or null for layout alone.
async function look(want) {
  const out = [], $ = (id) => document.getElementById(id), root = document.documentElement;
  // measure where things come to rest: a moving brick starts on the next frame and is taken away when it lands
  for (let i = 0; i < 40 && (document.getAnimations().length || document.querySelector('.fly')); i++) { for (const a of document.getAnimations()) a.finish(); await new Promise((r) => requestAnimationFrame(r)); }
  if (document.querySelector('.fly')) out.push('a moving brick never landed');
  // the wall ends at the window's edge and cuts off what is beyond it, so it is measured by itself
  for (const [what, box] of [['page', root], ['wall', document.querySelector('.elev-c')]]) if (box.scrollWidth > box.clientWidth) out.push(`the ${what} is ${box.scrollWidth - box.clientWidth}px too wide`);
  // each of the two bricks that mark a stop stands at the stop that is chosen (the first prototype has no switch for the verifier)
  for (const [brick, stop] of [['#moments .track-b', '[data-moment][aria-current]'], ['#ver-t .track-b', '[data-verifier][aria-pressed="true"]']].map((l) => l.map((q) => document.querySelector(q)))) {
    const at = brick.getBoundingClientRect(), due = stop.getBoundingClientRect(), off = [at.left - due.left, at.top + 7 - due.top];
    if (due.width ? !at.width || off.some((x) => Math.abs(x) > 2) : at.width) out.push(`the brick that marks "${stop.textContent.trim()}" stands ${off.map(Math.round).join(' and ')}px beside it`);
  }
  if (visualViewport.scale !== 1) out.push(`the page is zoomed to ${visualViewport.scale}`);
  // what only a screen reader is told holds the sentence or the words of the chosen doorway, as they are now, or nothing yet
  const line = $('say').textContent; if (line && ![$('answer').textContent, ['pick-h', 'pick-is', 'pick-why'].map((id) => $(id).textContent).join(' ')].includes(line)) out.push(`the hidden line says "${line}"`);
  // on a narrow screen the answer stays at the top; what gets the focus has to stop below it, however tall it is
  const bar = document.querySelector('.now'), tall = bar.getBoundingClientRect().height, kept = parseFloat(getComputedStyle(root).scrollPaddingTop);
  if (getComputedStyle(bar).position === 'sticky' && !(kept >= tall)) out.push(`the bar at the top is ${Math.ceil(tall)}px tall, and the page keeps ${kept}px free for it`);
  const labels = [];
  for (const el of document.querySelectorAll('.ins-t,.ins-x,.keyb,.door-n,.door-s b,.door-s span,.sig,.rail-d,.rail-none,.stone-d,.stone span,.ver .stop,.ver-x,.ground-t,.answer,.deck .btn')) {
    if (!el.textContent.trim() || !el.checkVisibility({ visibilityProperty: true })) continue;
    const r = document.createRange(); r.selectNodeContents(el);
    for (const b of r.getClientRects()) if (b.width > 0 && b.height > 0) labels.push({ el, b, bar: Boolean(el.closest('.now')), t: el.textContent.trim().slice(0, 28) });
  }
  if (labels.length < 20) out.push(`only ${labels.length} labels measured`);
  for (const { b, t } of labels) if (b.left < -0.5 || b.right > root.clientWidth + 0.5) out.push(`"${t}" runs off the side`);
  for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
    const a = labels[i], c = labels[j];
    if (a.bar !== c.bar || a.el === c.el || a.el.contains(c.el) || c.el.contains(a.el)) continue; // on a phone the answer is an opaque bar that stays above the wall
    const w = Math.min(a.b.right, c.b.right) - Math.max(a.b.left, c.b.left), h = Math.min(a.b.bottom, c.b.bottom) - Math.max(a.b.top, c.b.top);
    // line boxes are taller than letters: two lines may share a few pixels of their leading
    if (w > 1 && h > 6) out.push(`"${a.t}" and "${c.t}" overlap by ${Math.round(w)} x ${Math.round(h)}`);
  }
  // a shut doorway is bricked up from side to side and to the top, and no other has a brick in it
  const silent = document.querySelector('[data-verifier][aria-pressed="true"]').dataset.verifier === 'silent', ordinary = !$('time').disabled && $('stone-v').hidden;
  for (const door of document.querySelectorAll('.door')) {
    const box = door.querySelector('.way'), way = box.getBoundingClientRect(), { act, s } = door.dataset, rim = box.clientLeft + 0.6, rows = [...door.querySelectorAll('.c')].filter((x) => x.checkVisibility()).map((x) => [...x.children].map((b) => b.getBoundingClientRect()).filter((r) => r.width > 1)), laid = rows.flat();
    const full = laid.length > 0 && rows.every((r) => r.length && Math.min(...r.map((b) => b.left)) <= way.left + rim && Math.max(...r.map((b) => b.right)) >= way.right - rim) && Math.min(...laid.map((r) => r.top)) <= way.top + rim + 1;
    if (s === 'refused' ? !full : laid.length) out.push(`${act}: ${laid.length} bricks in a doorway that is ${s}`);
    // a dashed outline on bare wall is how "not measured" looks, and nothing else looks like it
    const edge = getComputedStyle(box), dashed = edge.outlineStyle === 'dashed' && parseFloat(edge.outlineWidth) >= 1, ground = !/, 0\)$|^transparent$/.test(edge.backgroundColor);
    if (dashed !== (s === 'unmeasured') || (dashed && ground)) out.push(`${act}: ${s}, and drawn ${dashed ? 'with' : 'without'} a dashed outline${ground ? ' on a ground' : ''}`);
    // a newer signature drops out of its row while the verifier that has to check it is silent, and then no rule lets the act through
    const newer = [...door.querySelectorAll('.sig--newer')], row = door.querySelector('.sigs').getBoundingClientRect().top, under = door.querySelector('.door-s span').textContent;
    const down = newer.filter((b) => b.getBoundingClientRect().top - row > 2).length, due = silent ? newer.filter((b) => b.dataset.checks === 'in place' || (act === 'executeRecovery' && ordinary)).length : 0;
    if (down !== due) out.push(`${act}: ${down} newer signatures out of their row, not ${due}`);
    if (due && (s === 'open' || under === 'The rules allow it.')) out.push(`${act}: ${s}, "${under}", and nobody checks its newer signature`);
  }
  if (!want) return out;
  const is = (what, got, wanted) => { if (got !== wanted) out.push(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(wanted)}`); };
  is('answer', $('answer').textContent, want.answer);
  is('told', $('told').textContent, want.say);
  is('marks', [...$('told-k').children].map((x) => x.className).join(), ['measured', want.state.lost && 'conditional', want.derived && 'derived'].filter(Boolean).map((k) => 'tag ' + k).join());
  is('moment', [...document.querySelectorAll('[data-moment][aria-current="step"]')].map((x) => x.dataset.moment).join(), want.moment);
  is('chosen doorway', [...document.querySelectorAll('.door-b[aria-current="true"]')].map((x) => x.closest('.door').dataset.act).join(), want.focus);
  for (const door of document.querySelectorAll('.door')) {
    const s = want.doors[door.dataset.act] || 'absent';
    is(door.dataset.act, door.dataset.s, s);
    is(`${door.dataset.act} in words`, door.querySelector('.door-s b').textContent, { open: 'Open', refused: 'Shut', unmeasured: 'Not measured', absent: 'No doorway' }[s]);
  }
  is('holder', $('key-holder').textContent, 'Key ' + want.state.holder);
  is('verifier', $('key-ver').textContent, 'Verifier ' + want.state.verifierNo);
  is('verifier state', document.querySelector('[data-verifier][aria-pressed="true"]').dataset.verifier, want.state.verifier);
  is('request', !$('time').disabled, Boolean(want.state.request));
  if (want.state.request) { is('seconds', $('time').value, want.state.request.since); is('day', $('time').getAttribute('aria-valuetext').split(',')[0], 'Day ' + Number(want.state.request.since) / 86400); }
  is('spends outside', document.querySelectorAll('#ground-b .unit').length, want.state.spent.length);
  is('the main button rests', $('next').disabled, false);
  return out;
}

// A request on every whole day, in each scene given. On the days the lab tried in it, some doorway shows a result. On all
// others every doorway is dashed and says so, a rule is called a rule, nothing can be used, however often it is pressed,
// and the main button goes on only if its step is a wait whose end is still ahead, or a new scene.
function everyDay(scenes) {
  const $ = (id) => document.getElementById(id), time = $('time'), out = []; let n = 0;
  scrollTo(0, 0);
  for (const s of scenes) for (let day = 0; day <= 24; day++) {
    const at = String(day * 86400), bad = (m) => out.push(`${s.id}, day ${day}: ${m}`);
    document.querySelector(`[data-moment="${s.moment}"]`).click(); for (let i = 0; i < s.step; i++) $('next').click();
    time.value = at; time.dispatchEvent(new Event('change', { bubbles: true })); n++;
    const doors = [...document.querySelectorAll('.door')].filter((d) => d.dataset.s !== 'absent'), drawn = doors.filter((d) => d.dataset.s !== 'unmeasured').map((d) => d.dataset.act);
    if (s.tried.includes(day)) { if (!drawn.length) bad('no doorway shows a result'); continue; }
    if (drawn.length) bad(`${drawn} drawn as measured`);
    for (const d of doors) {
      const [b, x] = ['b', 'span'].map((t) => d.querySelector('.door-s ' + t).textContent), gone = s.lost && ['spend', 'cancelRecovery'].includes(d.dataset.act);
      if (b !== 'Not measured' || !['', gone ? 'Nobody holds key 1.' : 'The rules allow it.', 'The rules refuse it.'].includes(x)) bad(`${d.dataset.act} says "${b} ${x}"`);
    }
    if (!/^Not measured\. By the rules, /.test($('answer').textContent)) bad(`the answer is "${$('answer').textContent}"`);
    if (!/It is not a result\.$/.test($('told').textContent) || $('told-k').querySelector('.measured')) bad('the text speaks of a result');
    if ($('next').disabled !== (s.by === 'act' || (s.by === 'wait' && day > 7))) bad(`the main button ${$('next').disabled ? 'rests' : 'goes on'}`);
    if ([3, 10, 23].includes(day)) for (const d of doors) { for (let i = 0; i < 2; i++) d.querySelector('.door-b').click(); if (!$('do').hidden || time.value !== at || d.dataset.s !== 'unmeasured') bad(`${d.dataset.act} can be used`); }
  }
  return { n, out };
}

// Beside the wall, for every doorway of every scene, and at the end of the ways given, which lead to where no scene stands:
// the lab "saw" something only where the doorway shows a result. Then the sentence names the seconds of just those calls
// and, for Cancel, how many cancellations had been used; a rule is repeated only where one stands under the doorway. The
// panel carries the same finding in its title and lists just those calls (blankPanels reads those of the dashed doorways).
// Where Take over is open the sentence also says how wide its doorway is, and why, and nowhere else. A way: a scene,
// then acts, a verifier or keys of the rail. used, cancel and answer, what the page must show there, are worked out by
// hand.
// This goes through the texts faster than any hand. Firefox would remark that it gave up keeping the page in place
// meanwhile, so the page does not ask for that as long as this runs.
async function beside([src, ways]) {
  const $ = (id) => document.getElementById(id), data = JSON.parse($('recovery-data').textContent), look = new Function('return ' + src)(), out = []; let n = 0;
  const COUNT = ['no cancellation', 'one cancellation', 'both cancellations'], RESULT = { open: 'accepted', refused: 'refused', unmeasured: 'not measured' }, IS = { open: 'Open.', refused: 'Shut.', unmeasured: 'Not measured.' };
  const choose = (door) => { const b = door.querySelector('.door-b'); if (!b.hasAttribute('aria-current')) b.click(); }; // a press on the chosen doorway would go through
  scrollTo(0, 0); document.documentElement.style.overflowAnchor = 'none';
  for (const w of ways) {
    document.querySelector(`[data-moment="${w.moment}"]`).click(); for (let i = 0; i < w.step; i++) $('next').click();
    for (const s of w.go || []) {
      if (/^[A-Z]/.test(s)) $('time').dispatchEvent(new KeyboardEvent('keydown', { key: s, bubbles: true, cancelable: true }));
      else if (['silent', 'answers'].includes(s)) document.querySelector(`[data-verifier="${s}"]`).click();
      else { choose($('d-' + s)); if ($('do').hidden) out.push(`${w.id}: ${s} cannot be used`); else $('do').click(); }
    }
    if (w.go) for (const p of await look(null)) out.push(`${w.id}: ${p}`);
    if (w.cancel && $('d-cancelRecovery').dataset.s !== w.cancel) out.push(`${w.id}: Cancel is ${$('d-cancelRecovery').dataset.s}, not ${w.cancel}`);
    if (w.answer && $('answer').textContent !== w.answer) out.push(`${w.id}: the answer is "${$('answer').textContent}"`);
    const vault = data.vaults[$('d-initiateVerifierRecovery').dataset.s === 'absent' ? 'A' : 'B'], live = !$('time').disabled, since = live ? Number($('time').value) : '';
    const key = [document.querySelector('[data-verifier][aria-pressed="true"]').dataset.verifier, live ? $('stone-v').hidden ? 'ordinary' : 'replacing' : 'none', w.used > 1 ? 'spent' : 'left'].join();
    for (const door of document.querySelectorAll('.door')) {
      const { act, s } = door.dataset, counted = act === 'cancelRecovery', bad = (m) => out.push(`${w.id}, ${act}, ${s}: ${m}`); if (s === 'absent') continue;
      const calls = s === 'unmeasured' ? [] : Object.entries(vault.calls).filter(([, c]) => { const p = c.key.split('.'); if (p.length > 3) p.splice(1, 1); return c.proper && c.act === act && p.join() === key && (!live || (since ? Number(c.since) === since : Number(c.since) <= 1000)) && (!counted || Number(c.used) === w.used); });
      choose(door); n++;
      const why = $('pick-why').textContent, name = data.acts.find((a) => a.id === act).name, with_ = counted ? `, with ${COUNT[w.used]} used.` : '.', under = door.querySelector('.door-s span').textContent;
      if (`${$('pick-h').textContent} ${$('pick-is').textContent}` !== `${name} ${IS[s]}`) bad(`beside the wall "${$('pick-h').textContent} ${$('pick-is').textContent}"`);
      const at = [...new Set(calls.map(([, c]) => Number(c.since)))].sort((a, b) => a - b).map((t) => t.toLocaleString('en')), last = at.pop();
      const then = !live ? ' in this situation' : since ? ' at this very second' : ` ${at.length ? at.join(', ') + ' and ' : ''}${last} second${last === '1' ? '' : 's'} after the request`;
      const rule = s !== 'unmeasured' ? '' : { 'The rules allow it.': 'allow', 'Nobody holds key 1.': 'allow', 'The rules refuse it.': 'refuse' }[under] || 'none';
      const must = s === 'unmeasured' ? [rule === 'none' ? 'This page does not guess.' : `The vault's rules ${rule} it. That is what the documents say, not something the lab saw.`, ...(counted ? [`is on record ${live ? 'at this moment' : 'in this situation'}${with_}`] : [])] : [`The lab saw this ${RESULT[s]}${then}${with_}`];
      const wide = act === 'executeRecovery' && s === 'open'; if (wide) must.push(' The doorway is as wide as the days the vault sets for a takeover, from day 7 until day 21 begins, but it stands for this second only.');
      // an open Take over that is not the chosen doorway says it under itself
      const gate = $('d-executeRecovery'), foot = gate.querySelector('.door-s span').textContent; if (gate.dataset.s === 'open' ? foot !== (gate === door ? 'Press to use it.' : 'Measured at this second.') : foot === 'Measured at this second.') bad(`Take over is ${gate.dataset.s}, and under it stands "${foot}"`);
      if (!must.every((m) => why.includes(m)) || (!wide && why.includes('as wide as')) || (s === 'unmeasured') !== /^(No properly made call of this act is on record|The lab's own review lists this situation as not on record)/.test(why) || (s === 'unmeasured' && /The lab saw/.test(why))) bad(`beside the wall "${why}"`);
      if (s === 'unmeasured') continue;
      $('pick-ev').click();
      const title = $('ev-h').textContent, first = [...$('ev').querySelector('.ev-l').children].map((li) => li.textContent), had = counted ? COUNT[w.used].slice(1) + ' had been used by then.' : '';
      if (title !== `${name}: ${RESULT[s]}`) bad(`the panel says "${title}"`);
      const ids = first.map((t) => /Call ([^,]+), /.exec(t)[1]).sort().join(), due = calls.map(([id]) => id).sort().join();
      if (ids !== due || first.some((t) => !t.includes(had))) bad(`the panel lists ${ids}, not ${due}`);
      $('ev').close();
    }
  }
  document.documentElement.style.overflowAnchor = '';
  return { n, out };
}

// Every filled cell of the tables, shown on the wall: the same act there, at the same second, drawn as the cell says.
function fromTables() {
  const $ = (id) => document.getElementById(id), cells = [...document.querySelectorAll('.g-b')], out = [];
  for (const b of cells) {
    const { vault, key, since, act } = b.dataset, kind = /g--(\w+)/.exec(b.closest('td').className)[1];
    b.click(); $('ev').querySelector('.ev-go .btn').click();
    const got = [$('ev').open, $('d-' + act).dataset.s, $('time').disabled ? '' : $('time').value].join();
    if (got !== [false, kind, since].join()) out.push(`${vault} ${key} ${since} ${act}: ${got}, not ${kind}`);
  }
  return { n: cells.length, out };
}

// The controls that are out of sight when they get the focus, forwards and then backwards: under the bar that stays at the
// top of a narrow screen, under the fixed column of a table, behind the bar that closes a panel, or scrolled away. On the
// page every fold-out is open; with a cell named, its evidence panel is read instead.
async function outOfSight({ wait, cell }) {
  const ev = document.getElementById('ev'), shut = [...document.querySelectorAll('details:not([open])')], out = [];
  for (const d of shut) d.open = true;
  if (cell) document.querySelector(`.g-b[data-vault="${cell.vault}"][data-key="${cell.key}"][data-since="${cell.since}"][data-act="${cell.act}"]`).click();
  const all = [...(cell ? ev : document).querySelectorAll('a[href],button,input,summary,[tabindex="0"]')].filter((e) => ev.contains(e) === Boolean(cell) && !e.disabled && e.checkVisibility());
  for (const e of [...all, ...[...all].reverse()]) {
    e.focus();
    if (wait) await new Promise((r) => setTimeout(r, 0)); // WebKit scrolls to the focus a task later
    const seen = [...e.getClientRects()].some((r) => {
      const l = Math.max(0, r.left), t = Math.max(0, r.top), w = Math.min(innerWidth, r.right) - l, h = Math.min(innerHeight, r.bottom) - t;
      return w > 0 && h > 0 && [0.02, 0.25, 0.5, 0.75, 0.98].some((x) => [0.1, 0.5, 0.9].some((y) => e.contains(document.elementFromPoint(l + w * x, t + h * y))));
    });
    if (!seen) out.push(e.id || `${e.className} ${e.textContent.trim().slice(0, 30)}`);
  }
  if (cell) ev.close();
  for (const d of shut) d.open = false;
  return { of: 2 * all.length, out };
}

// What every evidence panel of the tables and of the limits shows: its calls, and where its quotations are from.
function openPanels() {
  const ev = document.getElementById('ev'), texts = (sel) => [...ev.querySelectorAll(sel)].map((x) => x.textContent);
  return [...document.querySelectorAll('.g-b,[data-case]')].map((b) => { b.click(); const p = { ...b.dataset, calls: texts('.ev-l > li'), cites: texts('.ev-q .cite') }; ev.close(); return p; });
}
// Each must list the calls of its moment or case in order, and no others, say which were tried on a copy of the vault, and
// quote only the study of its own prototype. A cell at 0 stands for the first minutes.
function panelProblems(panels, data) {
  const out = [], pr = (v) => data.studies.find((s) => s.id === data.vaults[v].study).pr, cells = panels.filter((p) => p.key), cases = panels.filter((p) => p.case);
  if (cells.length < 50 || cases.length !== data.cases.length) out.push(`${cells.length} cells and ${cases.length} cases`);
  for (const p of [...cells, ...cases]) {
    const v = data.vaults[p.vault], c = data.cases.find((x) => x.id === p.case), name = c ? c.id : `${p.vault} ${p.key} ${p.since} ${p.act}`;
    const then = (id) => p.since === '' || (p.since === '0' ? Number(v.calls[id].since) <= 1000 : v.calls[id].since === p.since);
    const calls = c ? c.calls.map((k) => [k.id, k.trial]) : v.cells[p.key][p.act].calls.filter(then).map((id) => [id, v.calls[id].trial]);
    if (p.calls.length !== calls.length) out.push(`${name}: ${p.calls.length} calls, not ${calls.length}`);
    calls.forEach(([id, trial], i) => {
      if (!(p.calls[i] || '').includes(`Call ${id}, `)) out.push(`${name}: call ${id} is not in its place`);
      if (/thrown away/.test(p.calls[i]) !== trial) out.push(`${name}: ${id} ${trial ? 'does not say' : 'says'} it was tried on a copy`);
    });
    for (const x of p.cites) if (!x.startsWith(`Lab #${pr(c ? 'B' : p.vault)}, line`)) out.push(`${name}: quotes ${x}`);
  }
  return out;
}

// The panels of the blank doorways, in every scene, on days between the lab's calls, and after a cancellation with the
// verifier answering again: each says that nothing is on record here, none opens with the very words under which it then
// lists the act as tried, and each quotes the rule that stands under its doorway, or none.
function blankPanels(scenes) {
  const $ = (id) => document.getElementById(id), ev = $('ev'), out = []; let n = 0;
  scrollTo(0, 0); // the scenes change faster than any reader turns them; here the browser has no scroll position to hold
  const read = (name) => {
    for (const door of document.querySelectorAll('.door[data-s="unmeasured"]')) {
      door.querySelector('.door-b').click(); $('pick-ev').click(); n++;
      const [here, rest] = ev.querySelector('.ev-lead').textContent.split(' No properly made call'), which = `${name} ${door.dataset.act}`;
      if (!rest || !/: not measured$/.test($('ev-h').textContent)) out.push(`${which}: "${$('ev-h').textContent}" opens with "${here}"`);
      const under = door.querySelector('.door-s span').textContent, gone = under === 'Nobody holds key 1.', rule = { 'The rules allow it.': 'allowed', 'The rules refuse it.': 'refused' }[under] || (gone && 'allowed'), told = ev.textContent;
      if (gone !== $('pick-why').textContent.includes('Here nobody holds key 1, so nobody can make the call.')) out.push(`${which}: "${under}" stands under the doorway, and beside the wall "${$('pick-why').textContent}"`);
      if (rule ? !told.includes(`a properly made call is ${rule} here. That is a rule, not a result:`) || !ev.querySelector('.ev-q') : told.includes('That is a rule')) out.push(`${which}: "${under}" stands under the doorway, and the panel does not say so`);
      for (const p of ev.querySelectorAll('.ev-l > li > p:first-child')) if (p.textContent.startsWith(`${here} Accepted`) || p.textContent.startsWith(`${here} Refused`)) out.push(`${which}: "${here}" is also listed as tried`);
      ev.close();
    }
  };
  const show = (s) => { document.querySelector(`[data-moment="${s.moment}"]`).click(); for (let i = 0; i < s.step; i++) $('next').click(); };
  for (const s of scenes) { show(s); read(s.id); }
  for (const s of scenes) if (['lost-2', 'guardians-1', 'returns-1'].includes(s.id)) for (const day of [3, 10, 22]) { show(s); $('time').value = String(day * 86400); $('time').dispatchEvent(new Event('change', { bubbles: true })); read(`${s.id}, day ${day}`); }
  document.querySelector('[data-moment="cancel"]').click(); document.querySelector('[data-verifier="answers"]').click(); read('cancelled, answering');
  return { n, out };
}

// The page without its script: what is drawn, not only what is declared. The bricks of a shut doorway stand in place, and
// no other has one.
function bare(first) {
  const out = [], root = document.documentElement, is = (what, got, want) => { if (got !== want) out.push(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
  is('too wide by', Math.max(0, root.scrollWidth - root.clientWidth), 0);
  is('answer', document.getElementById('answer').textContent, first.answer);
  is('told', document.getElementById('told').textContent, first.say);
  for (const door of document.querySelectorAll('.door')) {
    const act = door.dataset.act, s = first.doors[act] || 'absent';
    const bricks = [...door.querySelectorAll('.c b')].filter((x) => x.checkVisibility()), laid = bricks.filter((x) => x.getBoundingClientRect().width > 1);
    is(`${act} in words`, door.querySelector('.door-s b').textContent, { open: 'Open', refused: 'Shut', unmeasured: 'Not measured', absent: 'No doorway' }[s]);
    if (bricks.length < 40) out.push(`${act}: only ${bricks.length} bricks`);
    is(`${act}, bricks in place`, laid.length, s === 'refused' ? bricks.length : 0);
  }
  is('controls that need the script', [...document.querySelectorAll('button')].filter((b) => !b.closest('.door,.tried') && b.checkVisibility()).map((b) => b.id || b.textContent).join(), '');
  is('a note says so', /need JavaScript/.test(document.querySelector('.nojs').textContent) && document.querySelector('.nojs').checkVisibility(), true);
  return out;
}
async function checkBare(c, browser) {
  const problems = [], ctx = await browser.newContext({ viewport: { width: c.width, height: c.width < 700 ? 844 : 900 }, javaScriptEnabled: false }), page = await ctx.newPage();
  await ctx.route('**/*', (route) => (SERVED[route.request().url()] ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: SERVED[route.request().url()] }) : (problems.push(`request: ${route.request().url()}`), route.abort())));
  try {
    await page.goto(HOME);
    problems.push(...await page.evaluate(bare, beats[0]));
    if (!(await page.evaluate(bare, { ...beats[0], doors: { ...beats[0].doors, spend: 'refused' } })).length) problems.push('a planted fault was not found');
    await page.locator('.stage').screenshot({ path: path.join(OUT, `${c.name}.png`) });
  } catch (e) { problems.push(`stopped: ${e.message.split('\n')[0]}`); }
  await ctx.close();
  return { context: c.name, problems };
}

// ---------------------------------------------------------------- one context
async function check(c, browser) {
  const problems = [], fail = (m) => problems.push(m), is = (what, got, want) => { if (got !== want) fail(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
  const ctx = await browser.newContext({ viewport: { width: c.width, height: c.width < 700 ? 844 : 900 }, reducedMotion: c.reduce ? 'reduce' : 'no-preference', forcedColors: c.forced ? 'active' : 'none', hasTouch: Boolean(c.touch), ...(c.touch && c.engine !== 'firefox' ? { isMobile: true } : {}) });
  const asked = [];
  let planting = false; // true once the check itself plants a request that is refused
  await ctx.route('**/*', (route) => { const url = route.request().url(); asked.push(url); return SERVED[url] ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: SERVED[url] }) : route.abort(); });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('console', (m) => { if (!planting && ['error', 'warning'].includes(m.type())) fail(`console: ${m.text()}`); });
  page.on('pageerror', (e) => fail(`page error: ${e.message}`));
  const text = (sel) => page.textContent(sel), gate = () => page.getAttribute('#d-executeRecovery', 'data-s'), when = () => page.getAttribute('#time', 'aria-valuetext'), rests = async () => ((await page.isDisabled('#next')) ? 'the button rests' : 'the button goes on');
  const press = (sel) => (c.touch ? page.tap(sel) : page.click(sel)), focusIs = (sel) => page.evaluate((s) => document.activeElement === document.querySelector(s), sel);
  try {
    await page.goto(HOME);
    await page.evaluate(() => document.fonts.ready.then(() => true));
    is('fonts', await page.evaluate(() => ['600 20px Sora', '400 16px Manrope', '400 13px "IBM Plex Mono"'].every((f) => document.fonts.check(f))), true);

    // From here to the end every frame is watched. If the page is wider than its window even for one, a phone may zoom out and stay so.
    // (While Playwright takes a picture the window is one pixel wide for a frame. That is no window of a reader.)
    await page.evaluate(() => { const root = document.documentElement; window.wide = []; const watch = () => { const over = root.scrollWidth - root.clientWidth; if (over > 0 && root.clientWidth > 1 && window.wide.length < 4) window.wide.push(`${over}px at ${root.clientWidth}, ${document.getElementById('time').getAttribute('aria-valuetext') || 'no request'}`); requestAnimationFrame(watch); }; watch(); });

    // Beside an open Take over the page says that the doorway is as wide as day 7 until day 21: its edges stand under those marks.
    is('Take over stands between the marks of day 7 and day 21', await page.evaluate(() => {
      const at = (q) => document.querySelector(q).getBoundingClientRect(), way = at('#d-executeRecovery .way');
      return [way.left - at('.plumb[data-at="open"]').left, way.right - at('.plumb[data-at="close"]').left].map((x) => Math.abs(x) < 1.5).join();
    }), 'true,true');

    // every beat by its own button, and once round to the start
    for (const b of beats) {
      for (const p of await page.evaluate(look, b)) fail(`${b.id}: ${p}`);
      if (['ordinary-1', 'silent-2', 'guardians-1', 'maturity-1'].includes(b.id) && [390, 768, 1440].includes(c.width)) await page.locator('.stage').screenshot({ path: path.join(OUT, `${c.name}-${b.id}.png`), animations: 'disabled' });
      await press('#next');
    }
    for (const p of await page.evaluate(look, beats[0])) fail(`round to the start: ${p}`);

    // planted faults: a wrong expectation, a label on a label, a page too wide, a wall too wide
    const planted = await page.evaluate(async ([src, b]) => {
      const run = new Function('return ' + src)(), door = document.querySelector('#n-spend'), add = document.createElement('div');
      const wrong = (await run({ ...b, doors: { ...b.doors, spend: 'refused' } })).length;
      door.style.transform = 'translateY(' + (document.querySelector('#ins-holder .ins-t').getBoundingClientRect().top - door.getBoundingClientRect().top) + 'px) translateX(' + (document.querySelector('#ins-holder .ins-t').getBoundingClientRect().left - door.getBoundingClientRect().left) + 'px)';
      const touching = (await run(null)).some((x) => /overlap/.test(x)); door.style.transform = '';
      add.style.cssText = 'width:3000px;height:1px'; const wide = [];
      for (const [what, box] of [['page', document.body], ['wall', document.querySelector('.elev-c')]]) { box.append(add); wide.push((await run(null)).some((x) => x.startsWith(`the ${what} is `) && x.endsWith('too wide'))); add.remove(); }
      return [wrong > 0, touching, ...wide, (await run(null)).length === 0].join();
    }, [look.toString(), beats[0]]);
    is('planted faults found, and gone again', planted, 'true,true,true,true,true');

    // a doorway: the first press chooses it, the second goes through; what is said aloud follows
    await press('#d-spend .door-b'); is('press Spend', await text('#answer'), beats[1].answer);
    await page.waitForFunction((t) => document.getElementById('say').textContent === t, beats[1].answer);
    await press('#d-cancelRecovery .door-b'); is('choose Cancel', await text('#pick-h'), 'Cancel');
    await page.waitForFunction(() => /^Cancel Shut\. No request is live/.test(document.getElementById('say').textContent));
    is('a shut doorway stays shut', await page.isVisible('#do'), false);
    await press('[data-moment="silent"]'); await press('[data-verifier="silent"]'); is('silence', await text('#answer'), beats.find((b) => b.id === 'silent-2').answer);

    // motion: a request leaves its doorway as a moving brick, unless the reader asked for no motion
    const motion = await page.evaluate(() => {
      document.getElementById('next').click();
      const all = document.querySelectorAll('.fly'), at = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top]; }, to = at(document.getElementById('stone'));
      return { n: all.length, lands: [...all].every((f) => at(f).every((x, i) => Math.abs(x - to[i]) < 1)) }; // before its first frame a copy stands where it will rest
    });
    is('moving bricks', motion.n, c.reduce ? 0 : 1); is('it rests where the request is', motion.lands, true);
    if (c.reduce) is('animations', await page.evaluate(() => document.getAnimations().length), 0);
    else await page.waitForFunction(() => !document.querySelector('.fly'));
    is('nothing left hidden', await page.evaluate(() => getComputedStyle(document.getElementById('stone')).visibility), 'visible');

    // bricks: each doorway in an order of its own, and a new one every time; under way, some stand and some do not
    const bricks = await page.evaluate(() => {
      const go = (m) => document.querySelector(`[data-moment="${m}"]`).click(), of = (id) => [...document.querySelectorAll(`#${id} .c b`)], orders = [];
      for (let i = 0; i < 3; i++) { go('ordinary'); for (const a of document.getAnimations()) a.finish(); go('guardians'); for (const id of ['d-spend', 'd-initiateRecovery']) orders.push(of(id).map((b) => b.style.getPropertyValue('--o'))); }
      const all = document.getAnimations(); for (const a of all) { a.pause(); a.currentTime = 200; }
      const stand = of('d-spend').filter((b) => b.checkVisibility()).map((b) => b.getBoundingClientRect().width > 1); for (const a of all) a.finish();
      return { orders: new Set(orders.map(String)).size, once: orders.every((o) => new Set(o).size === o.length && o.length > 40), mixed: orders.every((o) => String([...o].sort()) !== String(o)), stand: stand.every(Boolean) ? 'all' : stand.some(Boolean) ? 'some' : 'none' };
    });
    is('brick by brick', JSON.stringify(bricks), JSON.stringify({ orders: 6, once: true, mixed: true, stand: c.reduce ? 'all' : 'some' }));

    // behind them while they are laid, from every moment to every other: light only where a doorway is open, or was open
    // until then, and never where nothing had been measured
    const behind = await page.evaluate((reduce) => {
      const doors = [...document.querySelectorAll('.door')], moments = [...document.querySelectorAll('[data-moment]')].map((b) => b.dataset.moment), wrong = [];
      const go = (m) => { document.querySelector(`[data-moment="${m}"]`).click(); return document.getAnimations(); }, rest = (all) => { for (const a of all) a.finish(); };
      // the ground and the frame around it go together: light, dark, or neither, which is always wrong
      const lit = (d) => { const way = d.querySelector('.way'), jamb = getComputedStyle(way, '::before'), ground = !/, 0\)$/.test(getComputedStyle(way).backgroundColor); return jamb.display === 'none' || ground === (jamb.visibility !== 'hidden') ? ground : 'half'; };
      let laid = 0, kept = 0;
      for (const from of moments) for (const to of moments) if (from !== to) {
        rest(go(from)); const was = doors.map((d) => d.dataset.s), all = go(to);
        for (const a of all) { a.pause(); a.currentTime = 200; }
        doors.forEach((d, i) => { const s = d.dataset.s, shuts = s === 'refused' && was[i] === 'open'; if (shuts) kept++; else if (s === 'refused' && was[i] !== s) laid++; if (lit(d) !== (s === 'open' || (shuts && !reduce))) wrong.push(`${d.id}, ${from} to ${to}, ${was[i]} to ${s}`); });
        rest(all);
        for (const d of doors) if (lit(d) !== (d.dataset.s === 'open')) wrong.push(`${d.id} at rest in ${to}, ${d.dataset.s}`);
      }
      return { wrong: wrong.slice(0, 3), seen: laid > 9 && kept > 9 };
    }, Boolean(c.reduce));
    is('behind the bricks', JSON.stringify(behind), JSON.stringify({ wrong: [], seen: true }));

    // the rail by keyboard: refused and accepted only at the very seconds the lab tried, dashed at all others
    await press('[data-moment="guardians"]'); await page.focus('#time');
    const keys = async (k, n = 1) => { for (let i = 0; i < n; i++) await page.keyboard.press(k); return `${await when()} / ${await gate()} / ${await rests()}`; };
    is('one step', await keys('ArrowRight'), 'Day 1, the wait is running / unmeasured / the button rests');
    is('seven steps', await keys('ArrowRight', 6), 'One second before day 7, the wait is running / refused / the button rests');
    for (const p of await page.evaluate(look, null)) fail(`one second before day 7: ${p}`); // on the narrowest phone these words come closest to the window's edge
    is('page up from there', await keys('PageUp'), 'Day 14, the wait is over / unmeasured / the button rests');
    is('page down', await keys('PageDown'), 'Day 7, the wait is over / open / the button goes on');
    is('a day later', await keys('ArrowRight'), 'Day 8, the wait is over / unmeasured / the button rests');
    is('home', await keys('Home'), 'Day 0, the first minutes, the wait is running / refused / the button goes on');
    is('end', await keys('End'), 'Day 24, the request has run out / unmeasured / the button rests');
    is('back to the last second', await keys('ArrowLeft', 4), 'One second before day 21, the wait is over / open / the button rests');
    is('and the next', await keys('ArrowRight'), 'Day 21, the request has run out / refused / the button goes on');
    is('a day past the end', await keys('ArrowRight'), 'Day 22, the request has run out / unmeasured / the button rests');
    // moved back to its first minutes it is still the old request, and nothing tells of a new one; naming a new one does
    const told = (id) => { const b = beats.find((x) => x.id === id); return `${b.answer} ${b.say}`; }, tells = async () => `${await text('#answer')} ${await text('#told')}`;
    await press('[data-moment="expiry"]'); await page.focus('#time'); await page.keyboard.press('Home'); is('moved back from the end', await tells(), told('guardians-1'));
    await press('[data-moment="expiry"]'); await press('#d-initiateVerifierRecovery .door-b'); await press('#do'); is('named anew', await tells(), told('expiry-2'));

    // What only a screen reader is told may not outlast the second it was true at. In both cases the sentence stays the same
    // while the words of the chosen doorway change: a rule that turns when the request runs out, and a result left behind.
    const hears = async () => { await page.waitForFunction(() => document.getElementById('say').textContent); return text('#say'); };
    const calls = (name) => `${name} Not measured. No properly made call of this act is on record at this moment. The vault's rules `, docs = ' it. That is what the documents say, not something the lab saw.';
    await press('[data-moment="silent"]'); await press('#d-initiateRecovery .door-b'); await press('#do'); await page.focus('#time'); await keys('PageUp'); await keys('ArrowRight', 3);
    await press('#d-initiateRecovery .door-b'); is('told on day 10', await hears(), calls('Name a new key') + 'refuse' + docs);
    await page.focus('#time'); await keys('End'); is('told once the request has run out', await hears(), calls('Name a new key') + 'allow' + docs);
    await press('[data-moment="cancel"]'); await press('#do'); await page.waitForSelector('#stone-v'); await page.focus('#time'); await keys('End'); await keys('ArrowLeft', 4);
    await press('#d-initiateVerifierRecovery .door-b'); is('told of a call in the last second before day 21', /^Name a new key and verifier Shut\. .* The lab saw this refused at this very second\.$/.test(await hears()), true);
    await page.evaluate(() => { const t = document.getElementById('time'); t.value = '604800'; t.dispatchEvent(new Event('change', { bubbles: true })); }); is('told after a move to day 7', await hears(), calls('Name a new key and verifier') + 'refuse' + docs);

    // from the last day back to the first: the words beside the stone change sides at once, while the stone is still far away
    await press('[data-moment="guardians"]');
    await page.evaluate(async () => { const t = document.getElementById('time'); for (const key of ['End', 'Home', 'End', 'Home']) { t.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); for (let i = 0; i < 15; i++) await new Promise((r) => requestAnimationFrame(r)); } });

    // from the evidence for an open gate to another second at which the lab tried it, and through it from there
    await press('[data-moment="lost"]'); await press('#next'); await press('#next'); await press('#pick-ev');
    const later = page.locator('#ev .ev-l > li', { hasText: '5 seconds in' }).getByRole('button', { name: 'Move the request there' });
    await (c.touch ? later.tap() : later.click());
    const there = 'The request is at day 7, 5 seconds in. The doorways show what the lab recorded at this moment.';
    is('five seconds in', `${await when()} / ${await gate()} / ${await rests()}`, 'Day 7, 5 seconds in, the wait is over / open / the button goes on');
    is('and the words go along', await text('#told'), there);
    await press('#next'); is('through the gate', await text('#answer'), beats.find((b) => b.id === 'lost-4').answer);
    // the same second again, now from a day on which nothing was tried
    await press('[data-moment="lost"]'); await press('#next'); await press('#next'); await page.focus('#time'); is('three days later', await keys('ArrowRight', 3), 'Day 10, the wait is over / unmeasured / the button rests'); await press('#pick-ev');
    const shown = page.locator('#ev li', { hasText: '5 seconds in' }).getByRole('button', { name: 'Show this moment on the wall' });
    await (c.touch ? shown.tap() : shown.click());
    is('and back to those five seconds', `${await when()} / ${await gate()} / ${await text('#told')}`, `Day 7, 5 seconds in, the wait is over / open / ${there}`);

    // every whole day, and every filled cell of the tables
    const scene = (id, by, ...tried) => { const i = beats.findIndex((b) => b.id === id); return { id, by, tried, lost: beats[i].state.lost, moment: beats[i].moment, step: i - beats.findIndex((x) => x.moment === beats[i].moment) }; };
    const span = await page.evaluate(([src, scenes]) => new Function('return ' + src)()(scenes), [everyDay.toString(), [scene('lost-2', 'wait', 0, 7, 21), scene('guardians-1', 'act', 0, 7, 21), scene('returns-1', 'wait', 0, 7), scene('cancel-3', 'cut', 0, 7)]]);
    for (const p of span.out) fail(p);
    is('days', span.n, 100);
    is('a day that was not tried is noticed', (await page.evaluate(([src, s]) => new Function('return ' + src)()([s]), [everyDay.toString(), scene('guardians-1', 'act', 0, 7, 14, 21)])).out.join(), 'guardians-1, day 14: no doorway shows a result');
    // beside the wall and behind it: every scene, then a second cancellation in each prototype, and a silent verifier that would have to check the new key
    if ([390, 1440].includes(c.width)) {
      const again = ['initiateRecovery', 'cancelRecovery', 'initiateRecovery'], end = ['End', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft'], alone = ['initiateRecovery', 'silent'];
      const ways = [...beats.map((b) => ({ ...scene(b.id), used: Number(b.state.used) })), ...[
        ['ordinary-1', again, 1, 'unmeasured'], ['ordinary-1', [...again, 'PageUp'], 1, 'unmeasured'], ['ordinary-1', [...again, ...end], 1, 'open'], ['ordinary-1', [...again, ...end, 'cancelRecovery', 'initiateRecovery'], 2, 'refused'],
        ['cancel-1', ['initiateVerifierRecovery'], 1, 'open'], ['cancel-1', ['initiateVerifierRecovery', 'answers'], 1, 'unmeasured'], ['cancel-1', ['initiateVerifierRecovery', 'PageUp'], 1, 'unmeasured'],
        ['silent-1', alone, 0, 'unmeasured', 'No doorway here was measured.'], ['silent-1', ['initiateRecovery', 'PageUp', 'ArrowRight', 'ArrowRight', 'ArrowRight'], 0, 'unmeasured', 'No doorway here was measured.'], ['silent-1', [...alone, 'PageUp'], 0, 'unmeasured', 'Not measured. The wait is over, but the verifier is silent.'],
        ['silent-1', [...alone, 'PageUp', 'ArrowRight', 'ArrowRight', 'ArrowRight'], 0, 'unmeasured', 'Not measured. The wait is over, but the verifier is silent.'], ['silent-1', [...alone, 'PageUp', 'PageUp', 'PageUp', 'ArrowRight'], 0, 'unmeasured', 'No doorway here was measured.']
      ].map(([id, go, used, cancel, answer]) => ({ ...scene(id), id: `${id}, then ${go.join(' ')}`, go, used, cancel, answer }))];
      const said = await page.evaluate(beside, [look.toString(), ways]);
      for (const p of said.out) fail(`beside the wall: ${p}`);
      is('doorways read out', said.n, 6 * 5 + 12 * 6 + 4 * 5 + 8 * 6); // the first prototype has five doorways, the second six
      is('a wrong count is noticed', (await page.evaluate(beside, [look.toString(), [{ ...ways[11], used: 1 }]])).out.length > 0, true);
    }
    const cells = await page.evaluate(fromTables);
    for (const p of cells.out) fail(`from the tables: ${p}`);
    is('cells shown on the wall', cells.n > 50, true);

    // the rail by hand: a mouse, or a finger where the engine lets a script move one
    const rail = async () => { await page.locator('.rail-t').scrollIntoViewIfNeeded(); return page.evaluate(() => { const r = document.querySelector('.rail-t').getBoundingClientRect(); return { x: r.left, y: r.top - 18, u: r.width / 24 }; }); };
    await press('[data-moment="guardians"]');
    const g = await rail(), seen = async () => `${await text('#stone-d')} / ${await gate()}`;
    // through the days between, dashed; over day 7, where the drag catches and the gate opens; and on
    const drag = async (to) => {
      await to(2); await to(6.4); is('dragging, before day 7', await seen(), 'Day 6 / unmeasured');
      await to(7.1); is('dragging, near day 7', await seen(), 'Day 7 / open');
      await to(9); await to(12.3); is('dragging, past day 7', await seen(), 'Day 12 / unmeasured');
    };
    if (!c.touch) {
      await page.mouse.move(g.x, g.y); await page.mouse.down(); await drag((d) => page.mouse.move(g.x + d * g.u, g.y)); await page.mouse.up();
      is('released', `${await when()} / ${await gate()}`, 'Day 12, the wait is over / unmeasured');
    } else if (c.engine === 'chromium') {
      const cdp = await ctx.newCDPSession(page), touch = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: d === null ? [] : [{ x: g.x + d * g.u, y: g.y }] });
      await touch('touchStart', 0); await drag((d) => touch('touchMove', d)); await touch('touchEnd', null);
      is('dragged by a finger', `${await when()} / ${await gate()}`, 'Day 12, the wait is over / unmeasured');
    }

    // keyboard focus: in reading order through the wall, always visible
    await press('[data-moment="guardians"]'); await page.focus('#next');
    const order = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      order.push(await page.evaluate(() => {
        const e = document.activeElement, door = e.closest('.door'), ring = getComputedStyle(e.id === 'time' ? document.getElementById('stone') : e); // the slider's ring is drawn on the brick it moves
        const name = door ? door.id : e.dataset.verifier ? 'verifier' : e.id;
        return name + (ring.outlineStyle === 'none' || parseFloat(ring.outlineWidth) < 2 ? ' (no ring)' : '');
      }));
    }
    is('focus order', order.join(' '), 'verifier verifier d-spend d-cancelRecovery d-cancelRecoveryByQuorum d-initiateRecovery d-initiateVerifierRecovery time d-executeRecovery told-ev do pick-ev');

    // the evidence: focus goes in, Escape closes it, focus comes back
    await page.focus('#pick-ev'); await page.keyboard.press('Enter');
    is('dialog', await text('#ev-h'), 'Cancel: accepted'); is('focus in the dialog', await focusIs('#ev-h'), true);
    is('dialog fits', await page.evaluate(() => { const d = document.getElementById('ev'); return d.scrollWidth <= d.clientWidth && d.getBoundingClientRect().right <= innerWidth; }), true);
    await page.keyboard.press('Escape'); // WebKit closes it a task later, so wait for the closing and then read the focus
    await page.waitForFunction(() => !document.getElementById('ev').open); is('focus returned', await focusIs('#pick-ev'), true);

    // every other panel; held against swapped studies, the same panels must fail
    const panels = await page.evaluate(openPanels), real = JSON.parse(DATA), swapped = JSON.parse(DATA);
    [swapped.studies[0].pr, swapped.studies[1].pr] = [real.studies[1].pr, real.studies[0].pr];
    for (const p of panelProblems(panels, real)) fail(`evidence: ${p}`);
    is('swapped studies are noticed', panelProblems(panels, swapped).length > 50, true);

    // the blank doorways
    const blank = await page.evaluate(blankPanels, beats.map((b, i) => ({ id: b.id, moment: b.moment, step: i - beats.findIndex((x) => x.moment === b.moment) })));
    for (const p of blank.out) fail(`blank doorway: ${p}`);
    is('blank doorways read', blank.n > 30, true);

    // the sentence that takes the most lines, of all a reader can reach: the last second of the window, with the key lost
    await press('[data-moment="lost"]'); await press('#next'); await press('#next'); await page.focus('#time'); await page.keyboard.press('End'); for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowLeft');
    is('the longest answer', await text('#answer'), 'Nobody holds key 1. Two guardians can withdraw the request. Key 2 can take over. The rest was refused or not measured.');
    for (const p of await page.evaluate(look, null)) fail(`the longest answer: ${p}`);

    // whatever gets the focus is in sight, under that answer, on the page and in the longest panel, in a low window; under a lid, nothing is
    const longest = panels.filter((p) => p.key).sort((a, b) => b.calls.length - a.calls.length)[0];
    await page.setViewportSize({ width: c.width, height: 560 });
    for (const cell of [null, longest]) for (const x of new Set((await page.evaluate(outOfSight, { wait: true, cell })).out)) fail(`out of sight when it gets the focus${cell ? ' in a panel' : ''}: ${x}`);
    const lid = await page.addStyleTag({ content: 'body::after{content:"";position:fixed;inset:0;z-index:99;background:#000}' }), under = await page.evaluate(outOfSight, { wait: false, cell: null });
    is('a covered page is noticed', under.of > 300 && under.out.length === under.of, true); await lid.evaluate((e) => e.remove());
    await page.setViewportSize({ width: c.width, height: c.width < 700 ? 844 : 900 });

    // the names a screen reader is given, in the scene they are written for
    await press('[data-moment="guardians"]');
    const tree = await page.locator('#stage').ariaSnapshot();
    for (const line of ['heading "When something goes wrong, who can still act?" [level=1]', 'navigation "Eight moments"', 'group "Verifier 1"', 'group "Holder Key 1"', 'group "Guardians any two of three"', 'group "New key Key 2"', 'button "Spend Shut The verifier is silent."', 'button "Cancel Open', 'button "Take over Shut Too early."', 'slider "Time since the request"', 'button "Silent" [pressed]']) if (!tree.includes(line)) fail(`the accessibility tree has no ${line}`);
    if (c.name === 'chromium-1440') writeFileSync(path.join(OUT, 'accessibility-tree.txt'), tree);

    // The page laid out again while a request is live. A brick that still stood where the old width had put it would make the
    // page too wide before any script hears of the new one, and a phone answers that by zooming out, for good. So the page is
    // measured before its own script hears (a capturing listener comes first) and looked at two frames after.
    await page.evaluate(() => {
      const root = document.documentElement; window.heard = root.clientWidth; window.early = [];
      addEventListener('resize', () => { const over = root.scrollWidth - root.clientWidth; if (over > 0) window.early.push(`${over}px`); }, true);
      addEventListener('resize', () => { const width = root.clientWidth; requestAnimationFrame(() => requestAnimationFrame(() => { window.heard = width; })); });
    });
    const turned = async (what) => {
      for (const width of [1440, 800, 360, c.width]) {
        await page.setViewportSize({ width, height: 900 }); await page.waitForFunction((w) => window.heard === w, width);
        is(`${what}resized to ${width}, too wide in the first layout`, await page.evaluate(() => window.early.splice(0).join(', ')), '');
        for (const p of await page.evaluate(look, null)) fail(`${what}resized to ${width}: ${p}`);
      }
    };
    await turned('');

    // and once more with the gate open and another doorway chosen: then the gate says under itself what it stands for
    await press('[data-moment="maturity"]'); await press('#d-cancelRecovery .door-b');
    is('under an open gate that is not chosen', await text('#s-executeRecovery'), 'Open Measured at this second.');
    await turned('the open gate, ');
    await press('[data-moment="expiry"]'); await turned('the request run out, ');
    is('wider than its window, even for one frame', await page.evaluate(() => window.wide.join('; ')), '');

    // the page's data against its embedded digest, and an altered page that must not agree
    const verdict = async () => { await press('#hash'); await page.waitForFunction(() => document.getElementById('verdict').textContent); return (await text('#verdict')).slice(0, 34); };
    is('digest', await verdict(), 'The two agree: 64 of 64 bytes. The');
    is('storage', await page.evaluate(async () => `${localStorage.length} ${sessionStorage.length} "${document.cookie}" ${indexedDB.databases ? (await indexedDB.databases()).length : 0}`), '0 0 "" 0');
    await page.goto(HOME + 'altered'); is('altered page', /^The two differ in \d+ of 64 bytes/.test(await verdict()), true);
    is('requests', asked.join(' '), `${HOME} ${HOME}altered`);
    planting = true; await page.evaluate(() => fetch('/elsewhere').catch(() => {})); is('a planted request is seen', asked.length, 3);
  } catch (e) { fail(`stopped at line ${(/xcheck\.mjs:(\d+)/.exec(e.stack) || [])[1]}: ${e.message.split('\n').filter((l) => /Timeout|intercepts|Error|rror:/.test(l)).slice(0, 2).join(' ') || e.message.split('\n')[0]}`); }
  await ctx.close();
  return { context: c.name, problems };
}

// ---------------------------------------------------------------- four at a time, one browser each
const queue = [...CONTEXTS], results = [], started = Date.now();
await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
  for (let c = queue.shift(); c; c = queue.shift()) {
    const browser = await pw[c.engine].launch();
    const r = await (c.bare ? checkBare : check)(c, browser).finally(() => browser.close());
    results.push(r);
    console.log(`${r.context}: ${r.problems.length ? `${r.problems.length} problem(s)\n  ${r.problems.slice(0, 12).join('\n  ')}` : 'pass'}`);
  }
}));
const pass = results.filter((r) => !r.problems.length).length, version = require(path.join(path.dirname(require.resolve(LIB)), 'package.json')).version;
writeFileSync(path.join(OUT, 'xcheck.json'), JSON.stringify({ page: createHash('sha512').update(PAGE).digest('hex'), playwright: version, pass, of: results.length, results: results.sort((a, b) => a.context.localeCompare(b.context)) }, null, 1) + '\n');
console.log(`XCHECK ${pass}/${results.length} contexts pass, ${Math.round((Date.now() - started) / 1000)} s, Playwright ${version}`);
process.exit(pass === results.length && results.length ? 0 : 1);
