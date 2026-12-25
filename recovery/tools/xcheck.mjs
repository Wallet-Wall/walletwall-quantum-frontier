// Cross-browser check of the built page: Chromium from 320 to 1920 pixels, Firefox and WebKit from 390 to 1440, with a
// mouse, a keyboard and a touch screen, with and without reduced motion, in forced colours, and without JavaScript. Not
// part of CI, because it needs browsers:
//   PLAYWRIGHT_CORE=<path to playwright-core> node recovery/tools/xcheck.mjs [filter]
// It writes recovery/xcheck/xcheck.json and screenshots, which are never committed. Contexts run four at a time.
//
// In every context: all beats against the data the page carries (answer, doorways, words, verifier, request, spends), the
// cancellations that are left, in every scene, after the reader's own acts, and in sight at the last doorway and beside the
// words of the chosen one, that those words stand close under the storey of that doorway and are read in that order, that
// nothing the reader touches moves because of them, that the page moves by itself only where the story goes on out of sight
// and gives way to the reader, quick presses, the pause after an act however the page comes to rest, that the doorway is in sight after a jump from the tables or from the later
// study's list, page overflow, labels that touch or are cut off, a dashed outline around every doorway that was not
// measured and around no other, a request on every whole day and in the last second before days 7 and 21, by keyboard and by
// hand, and moved back in time, the main button at rest where the lab saw no such call accepted, every filled cell of the
// tables shown on the wall at its second, the order and visibility of keyboard focus, the dialog's focus, every evidence
// panel of the tables and limits and of the blank doorways, motion (none when the reader asks for none), bricks set in
// shuffled order, on bare wall unless the doorway was open, announcements, the names a screen reader is given, the digest,
// requests, storage and the console.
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
// By hand, from the later study's records: the dashed doorways of the story at whose moment it called another vault, and what
// came of the call there; and the words for each second at which one of its calls was made.
const ELSEWHERE = { 'silent-1': { cancelRecovery: 'Refused' }, 'silent-2': { cancelRecovery: 'Refused', cancelRecoveryByQuorum: 'Refused' }, 'cancel-1': { cancelRecoveryByQuorum: 'Refused' }, 'returns-1': { initiateRecovery: 'Refused' }, 'returns-2': { spend: 'Accepted', cancelRecovery: 'Accepted' }, 'maturity-2': { cancelRecovery: 'Refused' } };
const MADE = { '': '', 1: ' Made one second after the request.', 13: ' Made 13 seconds after the request.', 1010: ' Made 1,010 seconds after the request.', 1050: ' Made 1,050 seconds after the request.', 1060: ' Made 1,060 seconds after the request.', 1070: ' Made 1,070 seconds after the request.', 1072: ' Made 1,072 seconds after the request.', 604799: ' Made one second before day 7.', 604800: ' Made in the first second of day 7.', 1814399: ' Made one second before day 21.', 1814400: ' Made in the first second of day 21.', 1814501: ' Made on day 21, 101 seconds in.', 1814502: ' Made on day 21, 102 seconds in.', 1814503: ' Made on day 21, 103 seconds in.', 1814600: ' Made on day 21, 200 seconds in.' };
const CUTOFF = '(research cutoff: December 23, 2026)';
// The longest sentence over the wall that a reader can reach (test/model.test.mjs looks for a longer one): the bar must have room for it.
const LONGEST = 'The holder can spend or cancel the request. Two guardians can withdraw the request. In this vault the rest was refused or not measured.';
const LEFT = { 'cancel-1': 1, 'cancel-2': 0, 'cancel-3': 0 }, allowance = (n) => `Cancellation allowance: ${n} of 2 left`; // by hand: of the two cancellations, how many a scene has left
const beats = JSON.parse(DATA).moments.flatMap((m) => m.beats.map((b) => ({ ...b, moment: m.id, there: ELSEWHERE[b.id] || {}, left: allowance(LEFT[b.id] ?? 2) })));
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
  { engine: 'webkit', width: 844, height: 390, touch: true }, // a phone held sideways
  { engine: 'chromium', width: 1440, bare: true }, { engine: 'firefox', width: 768, bare: true }, { engine: 'webkit', width: 390, bare: true }
].map((c) => ({ ...c, name: [c.engine, c.width, c.height && 'low', c.bare && 'noscript', c.touch && 'touch', c.reduce && 'reduced', c.forced && 'forced'].filter(Boolean).join('-'), tall: c.height || (c.width < 700 ? 844 : 900) })).filter((c) => c.name.includes(process.argv[2] || ''));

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
  // what only a screen reader is told holds the sentence, with the allowance if that changed too, or the words of the chosen
  // doorway, as they are now, or nothing yet
  const line = $('say').textContent, left = $('left-n').textContent, chosen = document.querySelector('.door-b[aria-current="true"]').closest('.door').dataset.act;
  if (line && ![$('answer').textContent, `${$('answer').textContent} ${left}.`, ['pick-h', 'pick-is', 'pick-why', 'pick-left'].map((id) => $(id).textContent).filter(Boolean).join(' ')].includes(line)) out.push(`the hidden line says "${line}"`);
  // the allowance is always on show, and beside the wall it is explained for Cancel, and for nothing else
  if (!/^Cancellation allowance: [012] of 2 left$/.test(left) || !$('left-n').checkVisibility({ opacityProperty: true, visibilityProperty: true })) out.push(`the allowance is ${JSON.stringify(left)}, or out of sight`);
  if ($('left').querySelector('.left-x').checkVisibility() !== innerWidth > 760) out.push('the rest of its line is on show on a phone, or missing on a wider screen');
  if ($('pick-left').checkVisibility() !== (chosen === 'cancelRecovery') || $('pick-left').textContent !== (chosen === 'cancelRecovery' ? `${left} until the next takeover. An allowance is not a permission: only this doorway shows whether the lab saw a cancellation accepted at this moment.` : '')) out.push(`beside the wall ${chosen} says "${$('pick-left').textContent}"`);
  // The answer stays at the top, unless the window is lower than 420 pixels. What gets the focus has to stop below it, however tall
  // it is, and close below it.
  const bar = document.querySelector('.now'), tall = bar.getBoundingClientRect().height, kept = parseFloat(getComputedStyle(root).scrollPaddingTop), stays = getComputedStyle(bar).position === 'sticky';
  if (stays !== innerHeight >= 420) out.push(`the bar ${stays ? 'stays at the top of' : 'scrolls away in'} a window of ${innerHeight}px`);
  if (stays && !(kept >= tall && kept <= tall + 16)) out.push(`the bar at the top is ${Math.ceil(tall)}px tall, and the page keeps ${kept}px free for it`);
  // The words of the chosen doorway stand close under the storey of that doorway and above the next: below the wall where it has
  // one storey, and else in it. A keyboard and a screen reader meet them in the same order as the eye.
  const words = $('pick'), told = document.querySelector('.told'), box = (e) => e.getBoundingClientRect(), leads = (a, b) => Boolean(a.compareDocumentPosition(b) & 4), storeys = $('wall').clientWidth < 712 ? 3 : $('wall').clientWidth < 1178 ? 2 : 1;
  const storey = (act) => ({ spend: 1, cancelRecovery: 1, executeRecovery: storeys }[act] || Math.ceil(storeys / 2)), apart = Math.round(box(words).top - box($('d-' + chosen)).bottom);
  for (const door of document.querySelectorAll('.door')) {
    const due = storey(door.dataset.act) <= storey(chosen);
    if (due ? box(words).top < box(door).bottom - 1 : box(words).bottom > box(door).top + 1) out.push(`the words of ${chosen} do not stand ${due ? 'below' : 'above'} ${door.dataset.act}`);
    if (leads(door, words) !== due) out.push(`the words of ${chosen} are read ${due ? 'before' : 'after'} ${door.dataset.act}`);
  }
  if (apart > 80) out.push(`the words of ${chosen} stand ${apart}px under it`);
  if (leads(words, told) !== (box(words).bottom <= box(told).top + 1)) out.push('the words of the doorway and those of the scene are not read as they stand');
  const name = box($('pick-h')), way = box($('pick-ev')), level = (r) => (r.top + r.bottom) / 2; // the way to the evidence stands beside the name, not under the words
  if (way.left < name.right - 1 || Math.abs(level(way) - level(name)) > 4) out.push(`"Show the evidence" stands ${Math.round(way.left - name.right)}px beside the name of ${chosen} and ${Math.round(level(way) - level(name))}px below it`);
  const strip = told.parentElement, pad = getComputedStyle(strip); // alone below the wall, the scene's words have its whole width
  if (strip.children.length === 1 && box(told).width < strip.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight) - 1) out.push('the words of the scene are narrow, with nothing beside them');
  const labels = [];
  for (const el of document.querySelectorAll('.ins-t,.ins-x,.keyb,.door-n,.door-s b,.door-s span,.sig,.rail-d,.rail-none,.stone-d,.stone span,.ver .stop,.ver-x,.ground-t,.answer,#left-n,.left-x,.deck .btn,.pick-h,#pick-is,#pick-why,#pick-left,#pick-needs,.pick .btn,.pick .lk')) {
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
  is('allowance', left, want.left);
  is('marks', [...$('told-k').children].map((x) => x.className).join(), ['measured', want.state.lost && 'conditional', want.derived && 'derived'].filter(Boolean).map((k) => 'tag ' + k).join());
  is('moment', [...document.querySelectorAll('[data-moment][aria-current="step"]')].map((x) => x.dataset.moment).join(), want.moment);
  is('chosen doorway', [...document.querySelectorAll('.door-b[aria-current="true"]')].map((x) => x.closest('.door').dataset.act).join(), want.focus);
  for (const door of document.querySelectorAll('.door')) {
    const s = want.doors[door.dataset.act] || 'absent';
    is(door.dataset.act, door.dataset.s, s);
    const there = want.there[door.dataset.act], under = door.querySelector('.door-s span').textContent;
    is(`${door.dataset.act} in words`, door.querySelector('.door-s b').textContent, { open: 'Open', refused: 'Shut', unmeasured: there ? 'Not measured here' : 'Not measured', absent: 'No doorway' }[s]);
    if (there ? under !== `${there} in another vault.` : /another vault/.test(under)) out.push(`${door.dataset.act}: under it stands "${under}"`);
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
// and the main button goes on only if its step is a wait whose end is still ahead, or a new scene. there: by hand, what a
// later study saw on such a day in another vault. The doorway names it and is dashed all the same.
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
    const there = (s.there || {})[day] || {};
    for (const d of doors) {
      const [b, x] = ['b', 'span'].map((t) => d.querySelector('.door-s ' + t).textContent), gone = s.lost && ['spend', 'cancelRecovery'].includes(d.dataset.act), told = there[d.dataset.act];
      if (told ? b !== 'Not measured here' || x !== `${told} in another vault.` : b !== 'Not measured' || !['', gone ? 'Nobody holds key 1.' : 'The rules allow it.', 'The rules refuse it.'].includes(x)) bad(`${d.dataset.act} says "${b} ${x}"`);
    }
    if (!$('answer').textContent.startsWith(`Not measured${Object.keys(there).length ? ' here' : ''}. By the rules, `)) bad(`the answer is "${$('answer').textContent}"`);
    if (!/It is not a result\.$/.test($('told').textContent) || $('told-k').querySelector('.measured')) bad('the text speaks of a result');
    // number: the days on which this vault was tried with another number of cancellations used, so the sentence names the number
    const says = `The request is at day ${day}. No doorway was measured ${Object.keys(there).length ? 'in this vault ' : ''}at this moment${(s.number || {})[day] || ''}, so each is a dashed outline.`; if (!$('told').textContent.startsWith(says)) bad(`the text says "${$('told').textContent}"`);
    if ($('next').disabled !== (s.by === 'act' || (s.by === 'wait' && day > 7))) bad(`the main button ${$('next').disabled ? 'rests' : 'goes on'}`);
    if ([3, 10, 23].includes(day)) for (const d of doors) { for (let i = 0; i < 2; i++) d.querySelector('.door-b').click(); if (!$('do').hidden || time.value !== at || d.dataset.s !== 'unmeasured') bad(`${d.dataset.act} can be used`); }
  }
  return { n, out };
}

// Beside the wall, for every doorway of every scene, and at the end of the ways given, which lead to where no scene stands:
// the lab "saw" something only where the doorway shows a result. Then the sentence names the seconds of just those calls
// and, for Cancel, how many cancellations had been used; a rule is repeated only where one stands under the doorway. The
// panel carries the same finding in its title and lists just those calls (blankPanels reads those of the dashed doorways).
// Where Take over is open the sentence also says how wide its doorway is, and why, and nowhere else. Where a later study
// called another vault at that moment, the sentence names the study, the vault and what came of it, and the panel lists that
// call first and says that it fills no doorway. An earlier call that was sent again is told as that, and nowhere called properly
// made. Where the lab's review names the situation as not on record, its words come first, and then what the later study saw.
// Which cancellations are left belongs to the moment: the words of Cancel always name the number used, and those of another
// dashed doorway say whether one is left where a call of its act stands at the same moment with the other of the two.
// A way: a scene, then acts, a verifier or keys of the rail. used, cancel and answer, what the page must show there, are worked
// out by hand, and so is withdrawn: that the last request ended in a cancellation, which the review's words can depend on.
async function beside([src, ways, cutoff]) {
  const $ = (id) => document.getElementById(id), data = JSON.parse($('recovery-data').textContent), look = new Function('return ' + src)(), out = []; let n = 0;
  const COUNT = ['no cancellation', 'one cancellation', 'both cancellations'], RESULT = { open: 'accepted', refused: 'refused', unmeasured: 'not measured' }, IS = { open: 'Open.', refused: 'Shut.', unmeasured: 'Not measured.' }, blank = new Set();
  // what a call says of the cancellations used before it: always for Cancel, and else only if the number beside the answer is another
  const told = (t) => (/ (\w+ cancellations?) had been used by then\./.exec(t) || ['', ''])[1], numbers = [], due = (c) => (c.act === 'cancelRecovery' || Number(c.used) !== used ? COUNT[c.used][0].toUpperCase() + COUNT[c.used].slice(1) : ''); let used = 0, another = 0;
  const choose = (door) => { const b = door.querySelector('.door-b'); if (!b.hasAttribute('aria-current')) b.click(); }; // a press on the chosen doorway would go through
  scrollTo(0, 0);
  for (const w of ways) {
    document.querySelector(`[data-moment="${w.moment}"]`).click(); for (let i = 0; i < w.step; i++) $('next').click();
    for (const s of w.go || []) {
      if (/^[A-Z]/.test(s)) $('time').dispatchEvent(new KeyboardEvent('keydown', { key: s, bubbles: true, cancelable: true }));
      else if (['silent', 'answers'].includes(s)) document.querySelector(`[data-verifier="${s}"]`).click();
      else { choose($('d-' + s)); if ($('do').hidden) out.push(`${w.id}: ${s} cannot be used`); else $('do').click(); }
    }
    if (w.go) for (const p of await look(null)) out.push(`${w.id}: ${p}`);
    used = w.used; if ($('left-n').textContent !== `Cancellation allowance: ${2 - used} of 2 left`) out.push(`${w.id}: "${$('left-n').textContent}" with ${used} used`);
    if (w.cancel && $('d-cancelRecovery').dataset.s !== w.cancel) out.push(`${w.id}: Cancel is ${$('d-cancelRecovery').dataset.s}, not ${w.cancel}`);
    if (w.answer && $('answer').textContent !== w.answer) out.push(`${w.id}: the answer is "${$('answer').textContent}"`);
    const which = $('d-initiateVerifierRecovery').dataset.s === 'absent' ? 'A' : 'B', vault = data.vaults[which], live = !$('time').disabled, since = live ? Number($('time').value) : '';
    const key = [document.querySelector('[data-verifier][aria-pressed="true"]').dataset.verifier, live ? $('stone-v').hidden ? 'ordinary' : 'replacing' : 'none', w.used > 1 ? 'spent' : 'left'].join();
    const twin = key.replace(/\w+$/, w.used > 1 ? 'left' : 'spent'), LEFT = ['with a cancellation left', 'with both cancellations used'], mine = LEFT[w.used > 1 ? 1 : 0], theirs = LEFT[w.used > 1 ? 0 : 1];
    for (const door of document.querySelectorAll('.door')) {
      const { act, s } = door.dataset, counted = act === 'cancelRecovery', bad = (m) => out.push(`${w.id}, ${act}, ${s}: ${m}`); if (s === 'absent') continue;
      const then_ = (k) => ([, c]) => { const p = c.key.split('.'); if (p.length > 3) p.splice(1, 1); return c.act === act && p.join() === k && (!live || (since ? Number(c.since) === since : Number(c.since) <= 1000)) && (!counted || Number(c.used) === w.used); };
      const own = Object.entries(vault.calls).filter(([, c]) => c.proper), there = Object.entries(data.later.calls).filter(([, c]) => c.of === which);
      const calls = s === 'unmeasured' ? [] : own.filter(then_(key)), other = s === 'unmeasured' ? there.filter(then_(key))[0] : null;
      const number = counted ? `with ${COUNT[w.used]} used` : s === 'unmeasured' && [...own, ...there].some(then_(twin)) ? mine : ''; if (number && !counted) numbers.push(`${w.id}:${act}`);
      choose(door); n++;
      const why = $('pick-why').textContent, name = data.acts.find((a) => a.id === act).name, with_ = number && s !== 'unmeasured' ? `, ${number}.` : '.', under = door.querySelector('.door-s span').textContent;
      if (`${$('pick-h').textContent} ${$('pick-is').textContent}` !== `${name} ${other ? 'Not measured here.' : IS[s]}`) bad(`beside the wall "${$('pick-h').textContent} ${$('pick-is').textContent}"`);
      const at = [...new Set(calls.map(([, c]) => Number(c.since)))].sort((a, b) => a - b).map((t) => t.toLocaleString('en')), last = at.pop();
      const then = !live ? ' in this situation' : since ? ' at this very second' : ` ${at.length ? at.join(', ') + ' and ' : ''}${last} second${last === '1' ? '' : 's'} after the request`;
      const rule = s !== 'unmeasured' ? '' : { 'The rules allow it.': 'allow', 'Nobody holds key 1.': 'allow', 'The rules refuse it.': 'refuse' }[under] || 'none';
      // a dashed doorway: the whole sentence, with the studies it speaks of. Where another vault answered, a rule under the doorway gives way to that.
      const here = (live ? 'at this moment' : 'in this situation') + (number && `, ${number}`), with__ = number && ` ${number}`, saw = other && (other[1].outcome === 'ACCEPT' ? 'accepted' : 'refused'), again = other && other[1].again;
      // by hand, the situations with a request that the lab's review names as not on record
      const review = w.withdrawn ? act === 'initiateVerifierRecovery' : live && which === 'B' && key.startsWith('answers,replacing') && (act === 'initiateRecovery' ? since < 1814400 : act === 'initiateVerifierRecovery' && since === 1814400), REVIEW = 'When the lab\'s own review was written, this situation was not on record.';
      const must = s !== 'unmeasured' ? [`The lab saw this ${RESULT[s]}${then}${with_}`]
        : other ? [`${review ? `${REVIEW} The studies cited here ${cutoff} now have ${again ? `a repeat${with__}, made` : `a properly made call of this act${with__},`}` : `The run on this wall has no properly made call of this act ${here}. The studies cited here ${cutoff} have ${again ? 'a repeat' : 'one'}, made in a later study`} to another vault with the same contract and settings: Lab #34, vault ${other[1].vault}. ${again ? 'An earlier call to that vault was sent again, unchanged. ' : ''}It was ${saw} there`, 'This wall shows one run, so the doorway stays dashed.']
        : [`${review ? `${REVIEW} A later study has since tried it in other vaults, at other moments${there.some(then_(twin)) ? ` or ${theirs}` : ''}, and it was refused each time. ` : ''}No properly made call of this act is on record ${here}${number && ','} for a vault with this contract and these settings in the studies cited here ${cutoff}.`, rule === 'none' ? 'This page does not guess.' : `The vault's rules ${rule} it. That is what the documents say, not something the lab saw.`];
      if (other && (under !== `${saw[0].toUpperCase()}${saw.slice(1)} in another vault.` || /does not guess|not something the lab saw/.test(why) || (/By the documents/.test(why) && !why.includes(`By the documents, the vault's rules ${saw === 'accepted' ? 'allow' : 'refuse'} it too.`)))) bad(`"${under}" stands under it, and beside the wall "${why}"`);
      const wide = act === 'executeRecovery' && s === 'open'; if (wide) must.push(' The doorway is as wide as the days the vault sets for a takeover, from day 7 until day 21 begins, but it stands for this second only.');
      // an open Take over that is not the chosen doorway says it under itself
      const gate = $('d-executeRecovery'), foot = gate.querySelector('.door-s span').textContent; if (gate.dataset.s === 'open' ? foot !== (gate === door ? 'Press to use it.' : 'Measured at this second.') : foot === 'Measured at this second.') bad(`Take over is ${gate.dataset.s}, and under it stands "${foot}"`);
      if (!must.every((m) => why.includes(m)) || (!wide && why.includes('as wide as')) || (s === 'unmeasured' ? !why.startsWith(must[0]) || /The lab saw/.test(why) : /not on record|no properly made call|sent again/i.test(why))) bad(`beside the wall "${why}"`);
      if (other) {
        blank.add(other[0]); $('pick-ev').click();
        const lead = $('ev-h').textContent, call = $('ev').querySelector('.ev-l > li').textContent, id = other[0].slice(other[0].indexOf(':') + 1);
        if (told(call) !== due(other[1])) bad(`of the count, call ${id} says "${told(call)}", not "${due(other[1])}"`);
        if (lead !== `${name}: not measured here` || !call.includes(`Call ${id}, Lab #34, vault ${other[1].vault}.`) || !/It does not fill this doorway:/.test($('ev').textContent)) bad(`the panel "${lead}" does not give ${other[0]} first: "${call}"`);
        $('ev').close();
      }
      if (s === 'unmeasured') continue;
      $('pick-ev').click();
      const title = $('ev-h').textContent, first = [...$('ev').querySelector('.ev-l').children].map((li) => li.textContent);
      if (title !== `${name}: ${RESULT[s]}`) bad(`the panel says "${title}"`);
      const line = (id, t) => `${id}: ${t}`, listed = first.map((t) => line(/Call ([^,]+), /.exec(t)[1], told(t))).sort().join(), wanted = calls.map(([id, c]) => line(id, due(c))).sort().join();
      if (listed !== wanted) bad(`the panel lists ${listed}, not ${wanted}`);
      if (!counted && calls.some(([, c]) => Number(c.used) !== w.used)) another++;
      $('ev').close();
    }
  }
  return { n, out, another, numbers, blank: [...blank] };
}

// The lists of the later study. Each call opens its own evidence, which names the study, the vault and its very second, and the
// call it repeats if it is one that was sent again, and says that it fills no doorway. From there the wall shows that moment: the doorway is dashed and says what the other vault
// answered, the request stands at the second of the call, or on the first stop for one of the first minutes, and nothing can
// be used. Between the stops no other doorway may name a call, or one of another second would have been folded in. The words
// beside the wall rest on the calls of that moment, or on none up to the cutoff, and apart from those on the calls named. If
// this vault's run was tried at the moment with another number of cancellations used, they say with which number it was not.
function laterList([calls, made, cutoff, src, parts, only]) {
  const outOfView = new Function('return ' + src)();
  const $ = (id) => document.getElementById(id), data = JSON.parse($('recovery-data').textContent), names = Object.fromEntries(data.acts.map((a) => [a.id, a.name])), out = [], seen = [], numbers = []; let rests = 0;
  for (const b of document.querySelectorAll('[data-later]')) if (!only || only.includes(b.dataset.later)) {
    const ref = b.dataset.later, c = calls[ref], [vault, id] = [ref.slice(0, ref.indexOf(':')), ref.slice(ref.indexOf(':') + 1)], bad = (m) => out.push(`${ref}: ${m}`), saw = c.outcome === 'ACCEPT' ? 'accepted' : 'refused';
    const is = (what, got, want) => { if (got !== want) bad(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
    b.scrollIntoView({ block: 'center', behavior: 'instant' }); b.click(); seen.push(ref);
    is('title', $('ev-h').textContent, `${names[c.act]}: ${saw} in another vault`);
    if (!$('ev').querySelector('.ev-lead').textContent.startsWith(`Lab #34, vault ${vault}. The verifier ${c.key.startsWith('silent') ? 'is silent' : 'answers'}.`)) bad(`opens with "${$('ev').querySelector('.ev-lead').textContent}"`);
    if (!/It is a run of its own, so the call fills no doorway and belongs to no scene of this page\./.test($('ev').textContent)) bad('does not say that it fills no doorway');
    const items = [...$('ev').querySelectorAll('.ev-l > li')], line = items[0].querySelector('.ev-m').textContent;
    is('calls listed', items.length, 1);
    is('the call', line, `${saw === 'accepted' ? 'Accepted' : `Refused as ${c.outcome}`}. Call ${id}, Lab #34, vault ${vault}.${c.again ? ` It is call ${c.again}, sent again unchanged.` : ''}${made[c.since]}${c.act === 'cancelRecovery' ? ` ${['No cancellation', 'One cancellation', 'Both cancellations'][c.used]} had been used by then.` : ''}${c.trial ? ' Tried on a copy of the vault that was then thrown away.' : ''}`);
    is('where it is written', items[0].querySelectorAll('.ev-m')[1].textContent, `Script: ${c.plan} in ${vault === 'dc' ? 'plan-delayed-counted' : 'plan-verifier'}.json. Record: ${c.world} in world.json.`);
    $('ev').querySelector('.ev-go .btn').click();
    const lost = outOfView(parts); if (lost) bad(`out of sight, ${lost}`);
    const door = $('d-' + c.act), under = ['b', 'span'].map((t) => door.querySelector('.door-s ' + t).textContent).join(' '), at = $('time').disabled ? '' : $('time').value;
    is('on the wall', `${$('ev').open} ${door.dataset.s} ${under}`, `false unmeasured Not measured here ${saw === 'accepted' ? 'Accepted' : 'Refused'} in another vault.`);
    is('its second', at, c.since === '' ? '' : Number(c.since) <= 1000 ? '0' : c.since);
    is('the prototype', $('d-initiateVerifierRecovery').dataset.s === 'absent' ? 'A' : 'B', c.of);
    is('chosen', `${$('pick-h').textContent}: ${$('pick-is').textContent}`, `${names[c.act]}: Not measured here.`);
    for (let i = 0; i < 2; i++) door.querySelector('.door-b').click();
    if (!$('do').hidden || door.dataset.s !== 'unmeasured') bad('it can be used');
    const named = [...document.querySelectorAll('.door-s span')].filter((x) => /in another vault/.test(x.textContent)).length;
    if (/^(10[1-7]\d|1814[56]\d\d)$/.test(c.since) && named !== 1) bad(`${named} doorways name another vault at ${c.since} seconds`);
    const left = (e) => Math.round(e.getBoundingClientRect().left), row = [...$('told-ev').parentElement.children].find((e) => e.textContent);
    is('the line under the words of the wall begins', left(row), left($('told')));
    if ($('back').textContent === 'Put it back') { // not one of the story's own scenes
      $('told-ev').click(); rests++;
      const side = (k) => k.slice(k.lastIndexOf('.') + 1), near = Object.values(data.vaults[c.of].calls).filter((x) => x.proper && names[x.act] && x.key.slice(0, x.key.lastIndexOf('.')) === c.key.slice(0, c.key.lastIndexOf('.')) && (x.since === c.since || (c.since !== '' && Math.max(Number(x.since), Number(c.since)) <= 1000)));
      const number = near.some((x) => x.act === 'cancelRecovery' && side(x.key) === side(c.key)) ? ` with ${['no cancellation', 'one cancellation', 'both cancellations'][c.used]} used` : near.some((x) => side(x.key) !== side(c.key)) ? side(c.key) === 'left' ? ' with a cancellation left' : ' with both cancellations used' : '';
      const lead = $('ev').querySelector('.ev-lead').textContent, none = !document.querySelector('.door[data-s="open"],.door[data-s="refused"]'), there = [...$('ev').querySelectorAll('.ev-l > li')].map((li) => li.textContent).filter((t) => t.includes(', Lab #34, vault '));
      if (none ? lead !== `No properly made call of any act is on record ${at === '' ? 'in this situation' : 'at this moment'}${number && `,${number},`} in this vault's run ${cutoff}.` : !lead.endsWith('These calls decide the doorways now on the wall.')) bad(`the words rest on "${lead}"`);
      if (none && number) numbers.push(ref + number);
      if (there.length !== named || !there.some((t) => t.includes(`Call ${id}, Lab #34, vault ${vault}.`))) bad(`${there.length} calls to other vaults behind the words, and ${named} doorways name one`);
      $('ev').close();
    }
  }
  return { seen, out, rests, numbers };
}

// How tall the bar at the top gets with other sentences, and how much room the page then keeps for it. Nothing tells the page of
// the change: it has to notice, as it must when the reader's letters grow or the fonts arrive.
async function barWith(sentences) {
  const now = document.querySelector('.now'), a = document.getElementById('answer'), was = a.textContent, out = [];
  const change = (text) => { a.textContent = text; return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); };
  for (const text of sentences) { await change(text); out.push([text, Math.ceil(now.getBoundingClientRect().height), parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)]); }
  await change(was);
  return out;
}

// What is out of sight, of these parts: the chosen doorway, whole and below the bar that stays at the top; the first line of its
// words; and what has the focus.
function outOfView(parts) {
  const $ = (id) => document.getElementById(id), bar = document.querySelector('.now'), from = getComputedStyle(bar).position === 'sticky' ? bar.getBoundingClientRect().bottom : 0, focus = document.activeElement;
  return [parts.includes('door') && document.querySelector('.door[data-on]'), parts.includes('words') && $('pick-is'), parts.includes('focus') && focus].filter(Boolean).map((e) => { const r = e.getBoundingClientRect(); return e !== document.body && r.top >= from - 1 && r.bottom <= innerHeight + 1 ? '' : `${e.id || e.closest('.door')?.id || e.tagName} at ${Math.round(r.top)} to ${Math.round(r.bottom)} of ${Math.round(from)} to ${innerHeight}`; }).filter(Boolean).join(', ');
}

// What the reader has under their hand stays where it is on the screen, though on a phone the words stand above it, and grow,
// shrink or move away: a doorway when it is pressed, and the rail while the request moves.
function steady() {
  const $ = (id) => document.getElementById(id), out = []; let n = 0;
  const top = (e) => e.getBoundingClientRect().top, at = (e, block) => e.scrollIntoView({ block, behavior: 'instant' }), go = (m) => document.querySelector(`[data-moment="${m}"]`).click();
  const doors = () => [...document.querySelectorAll('.door')].filter((d) => d.dataset.s !== 'absent'), choose = (d) => { const b = d.querySelector('.door-b'); if (!b.hasAttribute('aria-current')) b.click(); };
  const hold = (what, e, act) => { const was = top(e); act(); n++; if (Math.abs(top(e) - was) > 1) out.push(`${what} moves by ${Math.round(top(e) - was)}px`); };
  for (const m of ['lost', 'guardians', 'maturity']) { go(m); for (const a of doors()) for (const b of doors()) if (a !== b) { choose(a); at(b, 'center'); hold(`${m}: ${b.id}, pressed after ${a.id},`, b, () => choose(b)); } }
  for (const id of ['d-cancelRecovery', 'd-initiateRecovery']) {
    go('guardians'); choose($(id)); at($('rail'), 'center');
    for (const day of [1, 3, 6.9, 7, 7.5, 12, 20.9, 21, 22, 3, 0]) hold(`the rail, on day ${day} with ${id} chosen,`, $('rail'), () => { $('time').value = String(Math.round(day * 86400)); $('time').dispatchEvent(new Event('input', { bubbles: true })); });
    $('time').dispatchEvent(new Event('change', { bubbles: true }));
  }
  return { n, out };
}

// Every step of the story, on by the main button and back again by Back, with the page standing at each of these places before
// the step. If at least half of the opening where the story goes on is in sight, nothing moves: the first doorway under the bar
// keeps its place. If less of it is, the page brings it into sight under the bar with the first line of its words, and with the
// name above it where the window has room for all three. A reader at the scene's text stays there, in a window lower than 420
// pixels nothing moves, and the button keeps the focus. All of it is measured in the same breath as the press, so it is for a
// reader who asks for no motion.
function steps(places) {
  const $ = (id) => document.getElementById(id), out = [], tally = { held: 0, text: 0, moved: 0 }, bar = document.querySelector('.now'), told = document.querySelector('.told');
  const box = (e) => e.getBoundingClientRect(), edge = () => Math.max(0, box(bar).bottom), stays = getComputedStyle(bar).position === 'sticky', pct = (x) => `${Math.round(100 * x)}%`;
  const share = (e, by = 0) => { const r = box(e); return Math.max(0, Math.min(r.bottom - by, innerHeight) - Math.max(r.top - by, edge())) / r.height; };
  const last = JSON.parse($('recovery-data').textContent).moments.flatMap((m) => m.beats).length - 1;
  for (const place of places) {
    document.querySelector('[data-moment]').click();
    for (let i = 0; i < 2 * last; i++) {
      const button = $(i < last ? 'next' : 'back'), bad = (what) => out.push(`${button.id} to scene ${i < last ? i + 2 : 2 * last - i} from ${place}: ${what}`);
      if (place === 'top') scrollTo({ top: 0, behavior: 'instant' }); else document.querySelector(place).scrollIntoView({ block: 'start', behavior: 'instant' });
      const first = box(bar).top < 1 ? [...document.querySelectorAll('.door,.told')].find((e) => box(e).bottom > edge()) : null, text = first === told && share(told) >= 0.5, at = () => (first ? box(first).top : -scrollY), was = at();
      button.focus({ preventScroll: true }); button.click();
      const by = at() - was, door = document.querySelector('.door[data-on]'), way = door.querySelector('.way'), line = box($('pick-is')), free = innerHeight - edge() - 24;
      if (document.activeElement !== button) bad(`the focus goes to ${document.activeElement.id || document.activeElement.tagName}`);
      if (Math.abs(by) <= 1) { tally[text ? 'text' : 'held']++; if (stays && !text && share(way) < 0.5) bad(`${pct(share(way))} of ${door.id} is in sight`); continue; }
      tally.moved++;
      if (text || !stays) bad(`the page moves by ${Math.round(-by)}px, though ${text ? 'the reader is at the scene\'s text' : 'the window is low'}`);
      else if (share(way, by) >= 0.5) bad(`the page moves by ${Math.round(-by)}px, though ${pct(share(way, by))} of ${door.id} was in sight`);
      if (Math.abs(box(bar).top) > 1) bad(`the answer ends ${Math.round(box(bar).top)}px from the top`);
      if (share(way) < 0.99) bad(`${pct(share(way))} of ${door.id} is in sight after the move`);
      if (line.bottom - box(way).top <= free && !(line.top >= edge() - 1 && line.bottom <= innerHeight + 1)) bad(`the first line of the words of ${door.id} is out of sight after the move`);
      if (line.bottom - box(door).top <= free && share(door) < 0.99) bad(`the name above ${door.id} is out of sight after the move`);
    }
  }
  return { out, ...tally };
}

// Scene 14, whose next step stays at the same doorway, with the page where that step will find this share of its opening in sight,
// at the lower or the upper edge of the view. (Lines above the gate can wrap otherwise in the next scene, so it is not where it is
// now.) Returns the middle of the main button and what keeps its place, or null where the page is too short for that.
function atGate([share, side]) {
  const $ = (id) => document.getElementById(id), box = (e) => e.getBoundingClientRect(), way = $('d-executeRecovery').querySelector('.way'), bar = document.querySelector('.now'), doors = [...document.querySelectorAll('.door')];
  document.querySelector('[data-moment="maturity"]').click();
  const { height } = box(way), below = new Map(doors.map((d) => [d, box(way).top - box(d).top])), top = box(way).top + scrollY, want = side === 'lower' ? innerHeight - share * height : box(bar).height - (1 - share) * height;
  document.querySelector('[data-moment="returns"]').click(); $('next').click();
  const held = () => (box(bar).top < 1 ? doors.find((d) => box(d).bottom > box(bar).bottom) : null), by = () => (held() ? box(held()).top + below.get(held()) : top - scrollY) - want;
  for (let i = 0; i < 5; i++) scrollBy({ top: by(), behavior: 'instant' }); // the bar comes to its place on the way, and another doorway may be the first
  const r = box($('next'));
  return Math.abs(by()) < 1.5 && r.top >= 0 && r.bottom <= innerHeight ? { x: r.left + r.width / 2, y: r.top + r.height / 2, held: held()?.id || '' } : null;
}
// Scene 4, before a step to a doorway in another storey, with the bar in the middle of the window. Returns the middle of a button.
function barLow(id) {
  const $ = (id) => document.getElementById(id), bar = document.querySelector('.now');
  document.querySelector('[data-moment="lost"]').click(); $('next').click();
  scrollTo({ top: 0, behavior: 'instant' }); scrollTo({ top: bar.getBoundingClientRect().top - innerHeight * 0.4, behavior: 'instant' });
  const r = $(id).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}
// From here on: where the page stands in every frame, and at every event by which a reader acts, with what it hit and what has the focus.
function record() {
  window.log = [];
  const note = (what, on = '') => window.log.push([what, performance.now(), scrollY, on, document.activeElement.id]), hit = ({ target }) => { const on = target.closest?.('button,input,a'); return target.className === 'stand-in' ? 'stand-in' : on ? on.id || on.closest('.door')?.id || on.textContent.trim() : 'nothing'; };
  for (const type of ['pointerdown', 'pointercancel', 'click', 'wheel', 'keydown', 'resize']) addEventListener(type, (e) => note(type, type === 'click' ? hit(e) : ''), { capture: true, passive: true });
  const frame = () => { note('frame'); requestAnimationFrame(frame); }; frame();
}
// From the next press, on the act in the words, until the spot of that press has been free for a while: when each frame was drawn,
// where the page stood in it, and whether the spot was still kept. hold: when the browser is kept busy, and for how long, as by a
// computer with too much to do. scroll: when something else than the reader scrolls the page. Both in milliseconds after the press.
function follow({ x, y, hold, scroll }) {
  const busy = (ms) => { for (const from = performance.now(); performance.now() - from < ms;); };
  window.spot = new Promise((done) => addEventListener('click', () => {
    const press = performance.now(), frames = [];
    if (hold && !hold[0]) { busy(hold[1]); hold = null; }
    const frame = () => {
      const t = performance.now() - press;
      frames.push([t, [scrollX, scrollY, innerWidth, innerHeight].join(), document.elementFromPoint(x, y)?.className === 'stand-in']);
      if (t > 6000 || frames.length - 1 - frames.findLastIndex(([, , kept]) => kept) > 15) return done(frames);
      if (hold && t >= hold[0]) { busy(hold[1]); hold = null; }
      if (scroll && t >= scroll) { scroll = 0; scrollBy({ top: -30, behavior: 'instant' }); }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, { once: true }));
}

// The button of an act in the words, pressed in every scene and from every doorway that offers one, once in the middle of the window
// and once at its lower edge, near one end of the button and near the other; and a second press at the same spot at once. It is a
// second act where the button still offers the same one, wherever it is now. Anywhere else it may not choose, use or open anything,
// not even a next act that has come to rest under the finger: nobody has read that yet.
function twice(scenes) {
  const $ = (id) => document.getElementById(id), out = [], tally = { once: 0, again: 0 };
  const state = () => [$('answer').textContent, document.querySelector('.door[data-on]').id, document.querySelectorAll('#ground-b .unit').length, $('time').value, $('ev').open].join(' | ');
  for (const s of scenes) for (const door of document.querySelectorAll('.door')) for (const [block, share] of [['center', 0.1], ['nearest', 0.9]]) {
    document.querySelector(`[data-moment="${s.moment}"]`).click(); for (let i = 0; i < s.step; i++) $('next').click();
    if (!door.hasAttribute('data-on')) door.querySelector('.door-b').click();
    const button = $('do'), label = button.textContent; if (button.hidden) continue;
    door.scrollIntoView({ block: 'start', behavior: 'instant' }); button.scrollIntoView({ block, behavior: 'instant' });
    const r = button.getBoundingClientRect(), clientX = r.left + share * r.width, clientY = r.top + r.height / 2, act = `${s.id}, "${label}"`;
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX, clientY }));
    const was = state(), same = !button.hidden && button.textContent === label;
    document.elementFromPoint(clientX, clientY)?.closest('button,a,input,summary,.stand-in')?.click();
    tally[same ? 'again' : 'once']++;
    if ((state() !== was) !== same) out.push(`${act}: a second press at the same spot ${same ? 'does nothing' : `goes on to ${state()}`}`);
    if ($('ev').open) $('ev').close();
  }
  return { out, ...tally };
}

// What the reader sees of the doorway where the story stands: the share of its opening, how far the bar is from the top, and what
// a step should have brought into sight with the opening and has not, where the window has room for it: the first line of the
// words, and the name above the doorway.
function onShow() {
  const box = (e) => e.getBoundingClientRect(), door = document.querySelector('.door[data-on]'), way = box(door.querySelector('.way')), bar = box(document.querySelector('.now')), edge = Math.max(0, bar.bottom);
  const share = (r) => Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, edge)) / r.height, line = box(document.getElementById('pick-is')), free = innerHeight - edge - 24;
  const cut = [line.bottom - way.top <= free && !(line.top >= edge - 1 && line.bottom <= innerHeight + 1) && 'the first line of the words', line.bottom - box(door).top <= free && share(box(door)) < 0.99 && 'the name'].filter(Boolean).join(' and ');
  return { share: share(way), bar: Math.round(bar.top), y: scrollY, cut };
}

// The act of the scene that is on show, used once, and a spot that belongs both to its button and to the button of the next act
// where that has come to rest, if there is one. units: what is outside the vault after the act.
function sharedSpot() {
  const b = document.getElementById('do'); b.scrollIntoView({ block: 'center', behavior: 'instant' });
  const a = b.getBoundingClientRect(), act = b.textContent; b.click();
  const n = b.getBoundingClientRect(), x = [Math.max(a.left, n.left), Math.min(a.right, n.right)], y = [Math.max(a.top, n.top), Math.min(a.bottom, n.bottom)];
  return !b.hidden && b.textContent !== act && x[1] - x[0] > 12 && y[1] - y[0] > 8 ? { x: (x[0] + x[1]) / 2, y: (y[0] + y[1]) / 2, units: document.querySelectorAll('#ground-b .unit').length } : null;
}

// Every filled cell of the tables, shown on the wall: the same act there, at the same second, drawn as the cell says, with an
// allowance that one of its calls had, and in sight.
function fromTables([src, parts]) {
  const outOfView = new Function('return ' + src)();
  const $ = (id) => document.getElementById(id), cells = [...document.querySelectorAll('.g-b')], { vaults } = JSON.parse($('recovery-data').textContent), out = [];
  for (const b of cells) {
    const { vault, key, since, act } = b.dataset, kind = /g--(\w+)/.exec(b.closest('td').className)[1];
    b.scrollIntoView({ block: 'center', behavior: 'instant' }); b.click(); $('ev').querySelector('.ev-go .btn').click();
    const lost = outOfView(parts); if (lost) out.push(`${vault} ${key} ${since} ${act}: out of sight, ${lost}`);
    const got = [$('ev').open, $('d-' + act).dataset.s, $('time').disabled ? '' : $('time').value].join();
    if (got !== [false, kind, since].join()) out.push(`${vault} ${key} ${since} ${act}: ${got}, not ${kind}`);
    const had = vaults[vault].cells[key][act].calls.map((id) => vaults[vault].calls[id]).filter((c) => !since || (since === '0' ? Number(c.since) <= 1000 : c.since === since)).map((c) => 2 - c.used), left = Number($('left-n').textContent[24]);
    if (!had.includes(left)) out.push(`${vault} ${key} ${since} ${act}: ${left} left, and its calls had ${had}`);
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
// lists the act as tried, and each quotes the rule that stands under its doorway, or none. A panel lists a call to another vault
// where the doorway names one. Where the lab's review names the situation, and the later study tried it at other moments only, it
// lists those calls, which are written here by hand, and says that they do not fill the doorway. or: by hand too, what else
// set them apart. Where the words name the number of cancellations, each row of the tried moments says whether one was left. Only
// the list says that one is left, so opening and list are compared without that. Some panels differ from a listed moment only in
// how the last request ended: they are counted, since a comparison that never comes that close would notice nothing.
function blankPanels(scenes) {
  const $ = (id) => document.getElementById(id), ev = $('ev'), out = [], SINCE = 'vc:p2-second-ordinary-initiation vc:p2-second-ordinary-initiation-in-the-last-live-second ve:e14-ordinary-initiation-in-the-last-live-second ve:e2-ordinary-initiation'; let n = 0, since = 0, numbers = 0, apart = 0;
  scrollTo(0, 0); // the scenes change faster than any reader turns them; here the browser has no scroll position to hold
  const read = (name, or = '') => {
    for (const door of document.querySelectorAll('.door[data-s="unmeasured"]')) {
      door.querySelector('.door-b').click(); $('pick-ev').click(); n++;
      const [here, rest] = ev.querySelector('.ev-lead').textContent.split(/ (?:When the lab's own review was written|No properly made call|The run on this wall has no properly made call)/), which = `${name} ${door.dataset.act}`, other = /in another vault/.test(door.querySelector('.door-s span').textContent);
      if (!rest || !$('ev-h').textContent.endsWith(other ? ': not measured here' : ': not measured')) out.push(`${which}: "${$('ev-h').textContent}" opens with "${here}"`);
      const under = door.querySelector('.door-s span').textContent, gone = under === 'Nobody holds key 1.', rule = { 'The rules allow it.': 'allowed', 'The rules refuse it.': 'refused' }[under] || (gone && 'allowed'), told = ev.textContent;
      if (gone !== $('pick-why').textContent.includes('Here nobody holds key 1, so nobody can make the call.')) out.push(`${which}: "${under}" stands under the doorway, and beside the wall "${$('pick-why').textContent}"`);
      if (rule ? !told.includes(`a properly made call is ${rule} here. That is a rule, not a result:`) || !ev.querySelector('.ev-q') : !other && told.includes('That is a rule')) out.push(`${which}: "${under}" stands under the doorway, and the panel does not say so`);
      const others = [...ev.querySelectorAll('.ev-l > li')].map((li) => / Call ([^,]+), Lab #34, vault (\w+)\./.exec(li.textContent)).filter(Boolean).map((m) => `${m[2]}:${m[1]}`).sort().join(' '), later = ev.querySelector('.ev-lead').textContent.includes(`A later study has since tried it in other vaults, at other moments${or}, and it was refused each time.`);
      if (later ? others !== SINCE || !told.includes(`measured in other vaults, at other moments${or}. These calls do not fill this doorway:`) : (others.split(' ').filter(Boolean).length === 1) !== other || /at other moments[^.]*\. These calls/.test(told)) out.push(`${which}: of other vaults the panel lists "${others}"`);
      if (later) since++;
      const number = /(?: at this moment,| in this situation,| now have a repeat| now have a properly made call of this act) with (?:a cancellation left|both cancellations used)/.test(ev.querySelector('.ev-lead').textContent), rows = [...ev.querySelectorAll('.ev-l > li > p:first-child')].map((p) => p.textContent).filter((t) => /The verifier (?:answers|is silent)\. /.test(t));
      if (number) numbers++;
      if (door.dataset.act !== 'cancelRecovery' && (number ? !rows.every((t) => /(?:A cancellation is left|Both cancellations are used)\./.test(t)) : rows.some((t) => t.includes('A cancellation is left.')))) out.push(`${which}: the words ${number ? 'name' : 'do not name'} the cancellations, and the panel lists "${rows.join('" "')}"`);
      const tried = rows.map((t) => t.replace(' A cancellation is left.', '')), lists = (words) => tried.some((t) => t.startsWith(`${words} Accepted`) || t.startsWith(`${words} Refused`));
      if (lists(here)) out.push(`${which}: "${here}" is also listed as tried`);
      else if (lists(here.replace(' The holder cancelled the last request.', ''))) apart++;
      ev.close();
    }
  };
  const show = (s) => { document.querySelector(`[data-moment="${s.moment}"]`).click(); for (let i = 0; i < s.step; i++) $('next').click(); };
  for (const s of scenes) { show(s); read(s.id); }
  for (const s of scenes) if (['lost-2', 'guardians-1', 'returns-1'].includes(s.id)) for (const day of [3, 10, 22]) { show(s); $('time').value = String(day * 86400); $('time').dispatchEvent(new Event('change', { bubbles: true })); read(`${s.id}, day ${day}`); }
  for (const s of scenes) if (/^cancel-/.test(s.id)) { show(s); document.querySelector('[data-verifier="answers"]').click(); read(`${s.id}, answering`, s.id === 'cancel-3' ? ' or with a cancellation left' : ''); }
  return { n, out, since, numbers, apart };
}

// The page without its script: what is drawn, not only what is declared. The bricks of a shut doorway stand in place, and
// no other has one.
function bare(first) {
  const out = [], root = document.documentElement, is = (what, got, want) => { if (got !== want) out.push(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
  is('too wide by', Math.max(0, root.scrollWidth - root.clientWidth), 0);
  is('answer', document.getElementById('answer').textContent, first.answer);
  is('told', document.getElementById('told').textContent, first.say);
  is('allowance', document.getElementById('left-n').checkVisibility() && document.getElementById('left-n').textContent, first.left);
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
  const problems = [], ctx = await browser.newContext({ viewport: { width: c.width, height: c.tall }, javaScriptEnabled: false }), page = await ctx.newPage();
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
// The page moves by itself only at a step of the story whose doorway is out of sight, and after an act from the words. Here: the
// steps, at rest and in windows of several sizes; quick presses; and a reader who does something else while the page glides.
async function itself({ c, ctx, page, fail, is, press, text, focusIs, rest, outOf, within }) {
  const motion = (reducedMotion) => page.emulateMedia({ reducedMotion }), own = () => motion(c.reduce ? 'reduce' : 'no-preference');
  const pause = (ms) => new Promise((r) => setTimeout(r, ms)), at = () => page.evaluate(() => scrollY), step = () => page.evaluate(() => document.getElementById('next').click());
  const place = (id) => page.evaluate((id) => (id ? document.getElementById(id).getBoundingClientRect().top : -scrollY), id); // of what is to stay, on the screen
  const size = async (width, height) => { await page.setViewportSize({ width, height }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); };
  const set = async (where, how) => { await motion('reduce'); const spot = await page.evaluate(where, how); await own(); return spot; }; // the page put somewhere, at once
  const scene = async () => { const answer = await text('#answer'), act = await page.evaluate(() => document.querySelector('.door[data-on]').dataset.act); return beats.findIndex((b) => b.answer === answer && b.focus === act) + 1; };

  // Every step, at once, for a reader who asks for no motion. One context of each engine reads other windows too: upright phones,
  // tablets, a laptop, the same laptop at a browser zoom of 150 percent, a screen at 200 percent, and a phone held sideways.
  const more = /^(chromium-1440-reduced|firefox-1440-reduced|webkit-1440)$/.test(c.name) ? [[320, 568], [360, 640], [390, 664], [768, 1024], [1024, 768], [1280, 720], [853, 480], [640, 512], [844, 390]] : [];
  await motion('reduce');
  for (const [width, height] of [[c.width, c.tall], ...more]) {
    await size(width, height);
    const here = `in a window of ${width} x ${height}`, s = await page.evaluate(steps, ['top', '#d-spend', '#d-initiateRecovery', '#d-executeRecovery', '#pick', '.told']);
    for (const p of s.out.slice(0, 5)) fail(`${here}, ${p}`);
    if (s.out.length > 5) fail(`${here}, and ${s.out.length - 5} more`);
    if (height < 420) is(`${here}, steps that move the page`, s.moved, 0);
    else is(`${here}, steps that move the page, that do not, and at the scene's text`, [width >= 1178 || s.moved > 20, s.held > 20, s.text > 20].join(), 'true,true,true');
    // where it starts to move: with a little less than half of the opening in sight, and not with a little more
    for (const side of ['lower', 'upper']) for (const [share, moves] of [[0.42, true], [0.58, false]]) {
      const spot = await page.evaluate(atGate, [share, side]); if (!spot) continue;
      const was = await place(spot.held); await step();
      is(`${here}, with ${share} of the opening in sight at the ${side} edge, the page moves`, Math.abs(await place(spot.held) - was) > 1, moves);
    }
  }
  await size(c.width, c.tall);

  // Back rests at the first scene, keeps the focus there and goes no further.
  await press('[data-moment="ordinary"]'); await press('#next'); await page.focus('#back');
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  is('Back at the first scene', [await scene(), await focusIs('#back'), await page.getAttribute('#back', 'aria-disabled')].join(), '1,true,true');
  await page.keyboard.press('Tab'); is('and on from there', await focusIs('#next'), true);

  // Quick presses at one spot, with real input: each means the button that the first one hit, also when that has moved away from
  // under the finger. A press anywhere else, a key and the wheel work at once.
  await page.evaluate(record); await own();
  const tap = ({ x, y }) => (c.touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)), clear = () => page.evaluate(() => { window.log.length = 0; });
  const clicks = () => page.evaluate(() => window.log.filter(([what]) => what === 'click').map(([, t, , on, focus]) => ({ t, on, focus })));
  for (const [id, gaps, to] of [['next', [110], 6], ['next', [60, 60, 60], 8], ['back', [110], 2]]) {
    const spot = await set(barLow, id), what = `${gaps.length + 1} quick presses on ${id}`;
    await clear(); await tap(spot);
    for (const gap of gaps) { await pause(gap); await tap(spot); }
    await rest();
    const hit = await clicks();
    is(what, [await scene(), ...hit.map((k) => k.on).filter((on) => on !== id && on !== 'stand-in')].join(), String(to));
    is(`the focus after ${what}`, await page.evaluate(() => document.activeElement.id), hit[0].focus);
    const { share } = await page.evaluate(onShow);
    if (c.tall >= 420 && share < 0.5) fail(`after ${what} ${Math.round(100 * share)}% of the doorway is in sight`);
  }
  // "Put it back" is wider than "Back", so its right end belongs to the main button after the first press
  const ends = [];
  for (const share of [0.15, 0.85]) {
    await press('[data-moment="guardians"]'); await page.focus('#time'); await page.keyboard.press('ArrowRight'); await rest();
    const spot = await page.evaluate((share) => { document.getElementById('back').scrollIntoView({ block: 'nearest', behavior: 'instant' }); const r = document.getElementById('back').getBoundingClientRect(); return { x: r.left + share * r.width, y: r.top + r.height / 2 }; }, share);
    await tap(spot); await pause(110); await tap(spot); await rest(); ends.push(await scene());
  }
  is('two quick presses at the left and at the right end of "Put it back"', ends.join(), '8,8');

  // Two quick presses on an act in the words: the holder spends twice, and an act that is done is not followed by the next one,
  // also while the page glides after it. A browser can be slow to hand on a press, so each case is judged by how far apart the page
  // got the two, and tried again if that was not what the case is about. (Playwright's WebKit takes some 150 ms to hand on a click.)
  const show = async (n) => { const { moment } = beats[n - 1]; await press(`[data-moment="${moment}"]`); for (let i = beats.findIndex((b) => b.moment === moment) + 1; i < n; i++) await step(); };
  if (c.width < 700) await size(c.width, 664); // a phone where the page has to move
  // Another case puts the page somewhere else, faster than any hand, and presses at the spot of the last one. That has to be free first.
  const freed = () => page.waitForFunction(() => !document.querySelector('.stand-in'));
  const middle = (id) => { const b = document.getElementById(id); if (id === 'do') b.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const units = () => page.evaluate(() => document.querySelectorAll('#ground-b .unit').length), twoPresses = async (from, gap) => { await motion('reduce'); await show(from); const spot = await set(middle, 'do'); await freed(); return apart(spot, gap); }, apart = async (spot, gap) => { await clear(); await tap(spot); await pause(gap); await tap(spot); await pause(500); await rest(); const [a, b] = await clicks(); return b ? b.t - a.t : Infinity; };
  const tried = async (what, pair, fits, judge) => { for (let i = 0; i < 5; i++) if (fits(await pair())) return judge(); fail(`${what}: the two presses never came as far apart as that`); };
  await twoPresses(1, 110); is('units spent by two quick presses', await units(), 2);
  for (const from of [5, 8]) { const what = `two quick presses on the act of scene ${from}`; await tried(what, () => twoPresses(from, 20), (ms) => ms < 250, async () => is(what, [await scene(), (await clicks()).map((k) => k.on)].join(), `${from + 1},do,stand-in`)); }
  // On a laptop the button of the next act can come to rest partly under the finger. A second press at once is not that act, and
  // one that comes half a second later is.
  if (!within) for (const [gap, fits, spent, when] of [[20, (ms) => ms < 250, 0, 'at once'], [400, (ms) => ms > 330 && ms < 660, 1, 'about half a second later']]) {
    let spot = null, from = 0; const what = `units spent by a press on the next act that has come under the finger, ${when}`;
    await tried(what, async () => {
      await motion('reduce');
      for (from of [15, 5, 14]) { await show(from); if ((spot = await page.evaluate(sharedSpot))) break; }
      if (!spot) { fail('no scene whose next act comes to rest under the finger'); return -1; }
      await show(from); await page.evaluate(() => document.getElementById('do').scrollIntoView({ block: 'center', behavior: 'instant' })); await own(); await freed();
      return apart(spot, gap);
    }, (ms) => ms < 0 || fits(ms), async () => spot && is(what, await units() - spot.units, spent));
  }
  // Another act that has come under the finger waits until the page has been at rest for 0.28 seconds, and not much longer, however
  // it came to rest: by itself, ended on the way by the reader or by something else, on a phone that is turned, or after a frame that
  // came late. A glide is over 420 ms after the press, so a browser that is held up until later has not brought the page to rest yet.
  const high = c.width < 700 ? 664 : c.tall, turned = c.width < 700 ? [700, 520] : [c.width - 120, c.tall - 80], hand = c.engine === 'chromium' && c.touch ? await ctx.newCDPSession(page) : null;
  const pull = async ({ x, y }) => { const send = (type, ...touchPoints) => hand.send('Input.dispatchTouchEvent', { type, touchPoints }); await send('touchStart', { x, y }); for (let i = 1; i <= 6; i++) { await pause(16); await send('touchMove', { x, y: y - 20 * i }); } await pause(150); await send('touchEnd'); };
  let glides = false; // whether the page has to move after this act, in this window
  const waits = async (name, { event, then, ...on } = {}) => {
    for (let i = 0; i < 6; i++) {
      await motion('reduce'); await show(5); const spot = await set(middle, 'do'); await freed();
      await page.evaluate(follow, { ...spot, ...on }); await clear(); await tap(spot); if (then) { await pause(110 - 20 * i); await then(spot); }
      const frames = await page.evaluate(() => window.spot), free = frames.findIndex(([, , kept]) => !kept), moved = Math.max(0, frames.findLastIndex(([, at], k) => k && (free < 0 || k <= free) && at !== frames[k - 1][1])), [at, press] = await page.evaluate((what) => [window.log.find(([w]) => w === what)?.[1], window.log.find(([w]) => w === 'click')[1]], event || 'click');
      if (!event && !on.hold) glides ||= moved > 3;
      if (event && glides && !(at - press < 380)) continue; // too late: the glide was over
      const rest = frames[moved][0], over = free < 0 ? Infinity : frames[free][0] - rest, before = free < 2 ? 0 : frames[free - 2][0] - frames[Math.min(moved + 1, free)][0];
      if (over < 280 || before > 290 || frames.slice(free).some(([, , kept]) => kept)) fail(`${name}: the page comes to rest ${Math.round(rest)} ms after the press, and the spot is ${free < 0 ? 'never free' : `free ${Math.round(over)} ms after that`}`);
      return on.hold && glides && rest < 700 && fail(`${name}: the page was at rest after ${Math.round(rest)} ms, so nothing was late`);
    }
    fail(`${name}: never while the page was gliding`);
  };
  await waits('after an act'); await waits('after an act whose frames stop for a while', { hold: [150, 650] }); await waits('after an act whose first frame comes late', { hold: [0, 750] });
  await waits('after an act, scrolled by something else', { scroll: 170 });
  await waits('after an act and a key', { event: 'keydown', then: () => page.keyboard.press('Shift') });
  await waits('after an act and a press elsewhere', { event: 'pointerdown', then: async () => { await clear(); await page.evaluate(() => window.log.push(['click', performance.now(), scrollY, '', ''])); await tap({ x: 3, y: high / 2 }); } });
  if (!(c.engine === 'webkit' && c.touch)) await waits('after an act and a turn of the wheel at the same spot', { event: 'wheel', then: async ({ x, y }) => { await page.mouse.move(x, y); await page.mouse.wheel(0, 90); } });
  if (hand) await waits('after an act and a finger that scrolls from the same spot', { event: 'pointercancel', then: pull });
  await waits('after an act, turned', { event: 'resize', then: () => size(...turned) }); await size(c.width, high);
  // What the reader does meanwhile works at once. The wheel and a finger move the page from that very spot. They are tried with the page
  // at rest, because a glide that goes the other way would hide some of it.
  const moves = async (name, type, act) => {
    for (let i = 0; i < 5; i++) {
      await motion('reduce'); await show(5); const spot = await page.evaluate(middle, 'do'); await freed(); await clear(); await tap(spot); await act(spot); await pause(250); await rest();
      const [after, by] = await page.evaluate((type) => { const i = window.log.findLastIndex(([w]) => w === type), was = window.log.slice(0, i).findLast(([w]) => w === 'frame'); return [window.log[i][1] - window.log.find(([w]) => w === 'click')[1], scrollY - was[2]]; }, type);
      if (after < 280) return by > 60 || fail(`${name} at the spot of an act moves the page by ${Math.round(by)}px`);
    }
    fail(`${name}: never while the spot of an act was kept`);
  };
  if (!(c.engine === 'webkit' && c.touch)) { await moves('the wheel', 'wheel', async ({ x, y }) => { await page.mouse.move(x, y); await page.mouse.wheel(0, 90); }); await pause(600); }
  if (hand) await moves('a finger', 'pointercancel', pull);
  // So do the next act by keyboard, Back, and the same act once more, also after a key.
  const soonAfter = async (from, then) => { await motion('reduce'); await show(from); const spot = await set(middle, 'do'); await freed(); await clear(); await tap(spot); await then(spot); await rest(); };
  await soonAfter(5, async () => { await page.focus('#do'); await page.keyboard.press('Enter'); }); is('units outside after an act and the next one by keyboard at once', await units(), beats[5].state.spent.length + 1);
  if (c.tall >= 420) { await soonAfter(5, async () => tap(await page.evaluate(middle, 'back'))); is('the scene after an act and Back at once', await scene(), 5); }
  await soonAfter(1, async (spot) => { await page.keyboard.press('Shift'); await tap(spot); }); is('units spent by two quick presses with a key between them', await units(), 2);
  // A phone turned upright, whose window no longer holds the spot
  if (c.width === 390) { await size(844, 500); await soonAfter(5, () => size(c.width, high)); await pause(700); is('a spot outside the window is gone, and the page as wide as its window', [await page.evaluate(() => document.querySelectorAll('.stand-in').length), await page.evaluate(() => visualViewport.scale)].join(), '0,1'); }
  // The keyboard never meets what stands in for a button: a step and an act by Enter leave none on the page.
  const spots = () => page.evaluate(() => document.querySelectorAll('.stand-in').length), byKey = [];
  await set(barLow, 'next'); await freed(); await page.focus('#next'); await page.keyboard.press('Enter'); byKey.push(await scene(), await spots());
  await show(1); await freed(); await page.focus('#do'); await page.keyboard.press('Enter'); byKey.push(await units(), await spots());
  is('the scene and the guarded spots after a step by keyboard, the units and the spots after an act', byKey.join(), '5,0,1,0');
  await motion('reduce'); const { out, once, again } = await page.evaluate(twice, beats.map((b, i) => ({ id: b.id, moment: b.moment, step: i - beats.findIndex((x) => x.moment === b.moment) })));
  for (const p of out.slice(0, 5)) fail(p);
  if (out.length > 5) fail(`and ${out.length - 5} more acts pressed twice`);
  is('acts followed by another or by none, and by the same', [once > 30, again > 10].join(), 'true,true');
  await own(); await size(c.width, c.tall);
  await pause(750); is('what stood in for a button is gone', await page.evaluate(() => document.querySelectorAll('.stand-in').length), 0);

  await motion('reduce'); // at rest at once, so there is no doubt what stands where
  const soon = async (name, find, right) => { // a press at another place, less than 0.7 seconds after the first
    for (let i = 0; i < 5; i++) {
      const spot = await page.evaluate(barLow, 'next'); await clear(); await tap(spot);
      const other = await page.evaluate(find, spot);
      if (!other) return fail(`${name}: nothing there to press`);
      await tap(other); const [a, b] = await clicks();
      if (b.t - a.t < 600) return is(`${name} right after the first press`, await right(other), true);
    }
    fail(`${name}: never within 0.7 seconds`);
  };
  await soon('a press on Back', () => { const r = document.getElementById('back').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, async () => await scene() === 4);
  if (c.tall >= 420) await soon('a press on the wall or its words', ({ x, y }) => {
    const top = Math.max(0, document.querySelector('.now').getBoundingClientRect().bottom);
    for (const b of document.querySelectorAll('.door:not([data-on]) .door-b,#pick-ev')) {
      const r = b.getBoundingClientRect(), from = Math.max(r.top, top), to = Math.min(r.bottom, innerHeight), at = { x: r.left + r.width / 2, y: (from + to) / 2, id: b.id || b.closest('.door').id };
      if (to - from > 16 && Math.hypot(at.x - x, at.y - y) > 40 && b.contains(document.elementFromPoint(at.x, at.y))) return at;
    }
    return null;
  }, async ({ id }) => { const got = await page.evaluate((id) => (id === 'pick-ev' ? document.getElementById('ev').open : document.querySelector('.door[data-on]').id === id), id); await page.evaluate(() => document.getElementById('ev').close()); return got; });
  await tap(await page.evaluate(barLow, 'next')); await page.focus('#next'); await page.keyboard.press('Enter'); is('the scene after a press and Enter', await scene(), 6);
  if (!(c.engine === 'webkit' && c.touch)) { // Playwright turns no wheel there
    const spot = await page.evaluate(barLow, 'next'); await tap(spot); const was = await at();
    await page.mouse.move(spot.x, spot.y); await page.mouse.wheel(0, 90); await rest(); is('the wheel moves the page right after a press, at the same spot', await at() - was > 40, true);
    await pause(600); // until the browser takes the turn of the wheel for ended
  }
  await own();
  if (c.reduce || c.tall < 420) return;

  // The glide, and that it gives way: whatever the reader does on the way, the page stays where that leaves it.
  let button = null; // the middle of the main button
  const side = (await set(atGate, [0.2, 'lower'])) ? 'lower' : 'upper', start = async () => { button = await set(atGate, [0.2, side]); await clear(); await tap(button); };
  // every place where the page stood since the press, one after another; the first is where the glide starts
  const stood = () => page.evaluate(() => window.log.slice(window.log.findIndex(([what]) => what === 'click')).filter(([what]) => what === 'frame').map(([, , y]) => y).filter((y, i, all) => !i || y !== all[i - 1]));
  await start(); await pause(700); await rest();
  const all = await stood(), goal = await at(), ahead = Math.sign(goal - all[0]);
  is('the page glides, and only ahead, until the whole doorway is in sight', [Math.abs(goal - all[0]) > 60, all.length > 4, all.every((y, i) => !i || (y - all[i - 1]) * ahead > 0), (await page.evaluate(onShow)).share > 0.99, (await page.evaluate(onShow)).cut].join(), 'true,true,true,true,');
  // what: the event that comes on the way; act: how; stays: whether the page may come to rest at end, if it stood at y when the event
  // came. (The wheel can have moved the page before its event comes, so there y is where the frame before found it.)
  const gives = async (what, act, stays) => {
    for (let i = 0; i < 6; i++) {
      await start(); await pause(40 + 30 * i); await act(); await pause(650); await rest();
      const y = await page.evaluate((what) => { const i = window.log.findLastIndex(([w]) => w === what); return what === 'wheel' ? window.log.slice(0, Math.max(0, i)).findLast(([w]) => w === 'frame')?.[2] : window.log[i]?.[2]; }, what), end = await at(), [from] = await stood();
      if (y === undefined || Math.abs(y - from) < 2 || Math.abs(goal - y) < 25) continue; // before the page moved, or too late
      return stays(y, end) || fail(`${what} at ${Math.round(y)}, on the way from ${Math.round(from)} to ${Math.round(goal)}, and the page comes to rest at ${Math.round(end)}`);
    }
    fail(`${what}: never while the page was gliding`);
  };
  const there = (y, end) => Math.abs(end - y) < 12, beside = { x: 3, y: c.tall - 30 }; // a piece of plain wall
  if (!(c.engine === 'webkit' && c.touch)) await gives('wheel', () => page.mouse.wheel(0, -120 * ahead), (y, end) => (y - end) * ahead > 40);
  await gives('keydown', () => page.keyboard.press('Shift'), there); // a key that scrolls nothing by itself
  await gives('keydown', () => page.keyboard.press('Tab'), (y, end) => there(y, end) || !there(goal, end)); is('what Tab went to, on the way', await outOf('focus'), '');
  await gives('pointerdown', () => tap(beside), there);
  // a finger that pulls the page back, from the wall and from the main button itself, where a press alone would be the next step.
  // It rests before it lifts: while a page still coasts, Chromium takes the next tap for a wish to stop it, and for nothing else.
  if (c.engine === 'chromium' && c.touch) {
    const cdp = await ctx.newCDPSession(page), finger = (type, ...touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
    const pull = async ({ x, y }) => { await finger('touchStart', { x, y }); for (let i = 1; i <= 6; i++) { await pause(16); await finger('touchMove', { x, y: y + 25 * i * ahead }); } await pause(150); await finger('touchEnd'); };
    for (const from of [() => ({ x: beside.x, y: c.tall / 2 }), () => button]) await gives('pointercancel', () => pull(from()), (y, end) => (y - end) * ahead > 60);
  }
  // scrolling that comes with no event of its own, as from the scroll bar: here by a script of the check, a little after the start
  await start(); const moved = await page.evaluate(async (from) => {
    let t = 0; for (const now = performance.now(); performance.now() - (t || now) < (t ? 130 : 2000);) { await new Promise((r) => requestAnimationFrame(r)); if (!t && Math.abs(scrollY - from) > 1) t = performance.now(); }
    scrollTo({ top: from, behavior: 'instant' }); return t > 0;
  }, all[0]);
  await pause(650); is('scrolled back by something else on the way, the page stays there', [moved, Math.abs(await at() - all[0]) < 1.5].join(), 'true,true');

  // a phone that is turned on the way: the page still arrives, where the doorway is now and not where it was, and in a low window it stops
  if (c.width === 390) for (const height of [500, 390]) for (let i = 0; i < 6; i++) {
    await start(); await pause(40 + 20 * i); await size(844, height); await pause(600); await rest();
    const early = await page.evaluate(() => { const of = (type) => window.log.find(([what]) => what === type)?.[1]; return of('resize') - of('click') < 350; }), show = await page.evaluate(onShow);
    await pause(200); const later = await at(); await size(c.width, c.tall);
    if (!early) { if (i === 5) fail('never turned while the page was gliding'); continue; }
    is(`turned on the way, to a height of ${height}, the page is at rest`, Math.abs(later - show.y) < 1.5, true);
    if (height === 500) is('and the doorway is in sight under the answer, with its name and the first line of its words', [show.share > 0.99, show.bar, show.cut].join(), 'true,0,');
    break;
  }
  // zoomed in with two fingers, the reader chooses what they see
  if (c.engine === 'chromium' && c.touch) {
    const cdp = await ctx.newCDPSession(page), zoom = async (pageScaleFactor) => { await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor }); is('zoom', await page.evaluate(() => visualViewport.scale), pageScaleFactor); };
    const { held } = await set(atGate, [0.2, side]); await zoom(2); const was = await place(held); await step(); await pause(600);
    is('zoomed in with two fingers, the page stays', Math.abs(await place(held) - was) < 1.5, true); await zoom(1);
  }
}

async function check(c, browser) {
  const problems = [], fail = (m) => problems.push(m), is = (what, got, want) => { if (got !== want) fail(`${what}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`); };
  const ctx = await browser.newContext({ viewport: { width: c.width, height: c.tall }, reducedMotion: c.reduce ? 'reduce' : 'no-preference', forcedColors: c.forced ? 'active' : 'none', hasTouch: Boolean(c.touch), ...(c.touch && c.engine !== 'firefox' ? { isMobile: true } : {}) });
  const asked = [];
  let planting = false; // true once the check itself plants a request that is refused
  await ctx.route('**/*', (route) => { const url = route.request().url(); asked.push(url); return SERVED[url] ? route.fulfill({ contentType: 'text/html; charset=utf-8', body: SERVED[url] }) : route.abort(); });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  page.on('console', (m) => { if (!planting && ['error', 'warning'].includes(m.type())) fail(`console: ${m.text()}`); });
  page.on('pageerror', (e) => fail(`page error: ${e.message}`));
  const text = (sel) => page.textContent(sel), gate = () => page.getAttribute('#d-executeRecovery', 'data-s'), when = () => page.getAttribute('#time', 'aria-valuetext'), rests = async () => ((await page.isDisabled('#next')) ? 'the button rests' : 'the button goes on');
  // After a press by hand on one of the three buttons that can move away, the spot keeps meaning that button for a moment. The check
  // looks at the page after that moment, as a reader does: it asks what is at a place, and would be told of the spot instead.
  const press = async (sel) => { await (c.touch ? page.tap(sel) : page.click(sel)); if (/^#(?:next|back|do)$/.test(sel)) await page.waitForFunction(() => !document.querySelector('.stand-in')); };
  const focusIs = (sel) => page.evaluate((s) => document.activeElement === document.querySelector(s), sel);
  try {
    await page.goto(HOME);
    // The answer can take another line in these letters. The page notices when the browser next renders, before anybody sees it.
    await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))));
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
      const wrong = (await run({ ...b, doors: { ...b.doors, spend: 'refused' } })).length, count = (await run({ ...b, left: b.left.replace('2 of', '1 of') })).length, line = document.getElementById('left'); line.style.visibility = 'hidden';
      const unseen = (await run(null)).some((x) => x.startsWith('the allowance is ')); line.style.visibility = '';
      door.style.transform = 'translateY(' + (document.querySelector('#ins-holder .ins-t').getBoundingClientRect().top - door.getBoundingClientRect().top) + 'px) translateX(' + (document.querySelector('#ins-holder .ins-t').getBoundingClientRect().left - door.getBoundingClientRect().left) + 'px)';
      const touching = (await run(null)).some((x) => /overlap/.test(x)); door.style.transform = '';
      const words = document.getElementById('pick'), next = words.nextSibling, home = words.parentElement; if (home.id === 'wall') document.querySelector('.strip').append(words); else document.querySelector('.bay--holder').after(words);
      const astray = (await run(null)).some((x) => x.startsWith('the words of spend ')); home.insertBefore(words, next);
      add.style.cssText = 'width:3000px;height:1px'; const wide = [];
      for (const [what, box] of [['page', document.body], ['wall', document.querySelector('.elev-c')]]) { box.append(add); wide.push((await run(null)).some((x) => x.startsWith(`the ${what} is `) && x.endsWith('too wide'))); add.remove(); }
      return [wrong > 0, count === 1, unseen, touching, astray, ...wide, (await run(null)).length === 0].join();
    }, [look.toString(), beats[0]]);
    is('planted faults found, and gone again', planted, 'true,true,true,true,true,true,true,true');

    // a doorway: the first press chooses it, the second goes through; what is said aloud follows
    await press('#d-spend .door-b'); is('press Spend', await text('#answer'), beats[1].answer);
    await page.waitForFunction((t) => document.getElementById('say').textContent === t, beats[1].answer);
    await press('#d-cancelRecovery .door-b'); is('choose Cancel', await text('#pick-h'), 'Cancel');
    await page.waitForFunction(() => /^Cancel Shut\. No request is live/.test(document.getElementById('say').textContent));
    is('a shut doorway stays shut', await page.isVisible('#do'), false);
    await press('[data-moment="silent"]'); await press('[data-verifier="silent"]'); is('silence', await text('#answer'), beats.find((b) => b.id === 'silent-2').answer);

    // the cancellations that are left, after each of the reader's own acts: said aloud when the number changes, and in sight at
    // the last doorway too, where the wall is higher than the window
    const left = () => text('#left-n'), use = async (act) => { if (!(await page.getAttribute(`#d-${act} .door-b`, 'aria-current'))) await press(`#d-${act} .door-b`); await press('#do'); };
    for (const [act, n, news] of [['initiateVerifierRecovery', 2, false], ['cancelRecovery', 1, true], ['initiateVerifierRecovery', 1, false], ['cancelRecovery', 0, true], ['initiateVerifierRecovery', 0, false]]) {
      await use(act); is(`the allowance after ${act}`, await left(), allowance(n));
      const told = `${await text('#answer')}${news ? ` ${allowance(n)}.` : ''}`; await page.waitForFunction((t) => document.getElementById('say').textContent === t, told).catch(() => fail(`after ${act} the hidden line does not say "${told}"`));
      const seen = await page.evaluate(() => ['d-executeRecovery', 'pick-ev', 'told-ev'].map((id) => { document.getElementById(id).scrollIntoView({ block: 'end', behavior: 'instant' }); const r = document.getElementById('left-n').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && document.getElementById('left').contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }).join());
      if (c.tall >= 420) is(`the allowance is in sight at the last doorway, beside its words and beside the scene's, after ${act}`, seen, 'true,true,true');
    }
    await page.focus('#time'); await page.keyboard.press('PageUp'); await use('executeRecovery'); is('the allowance after a takeover', await left(), allowance(2));
    await press('[data-moment="lost"]'); await press('#next'); await use('cancelRecoveryByQuorum'); is('the allowance after a withdrawal', await left(), allowance(2));
    await press('[data-moment="silent"]'); await press('[data-verifier="silent"]');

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
    for (const [text, tall, kept] of c.tall < 420 ? [] : await page.evaluate(barWith, [LONGEST, 'Yes.', LONGEST])) if (!(kept >= tall && kept <= tall + 16)) fail(`with "${text.slice(0, 30)}" the bar at the top is ${tall}px tall, and the page keeps ${kept}px free for it`);
    const told = (id) => { const b = beats.find((x) => x.id === id); return `${b.answer} ${b.say}`; }, tells = async () => `${await text('#answer')} ${await text('#told')}`;
    await press('[data-moment="expiry"]'); await page.focus('#time'); await page.keyboard.press('Home'); is('moved back from the end', await tells(), told('guardians-1'));
    await press('[data-moment="expiry"]'); await press('#d-initiateVerifierRecovery .door-b'); await press('#do'); is('named anew', await tells(), told('expiry-2'));

    // What only a screen reader is told may not outlast the second it was true at. First a rule that turns when the request runs
    // out, while the sentence over the wall stays the same: the words of the chosen doorway are told. Then a result left behind:
    // there the sentence changes as well, and that is told.
    const hears = async () => { await page.waitForFunction(() => document.getElementById('say').textContent); return text('#say'); };
    const calls = (name) => `${name} Not measured. No properly made call of this act is on record at this moment for a vault with this contract and these settings in the studies cited here ${CUTOFF}. The vault's rules `, docs = ' it. That is what the documents say, not something the lab saw.';
    await press('[data-moment="silent"]'); await press('#d-initiateRecovery .door-b'); await press('#do'); await page.focus('#time'); await keys('PageUp'); await keys('ArrowRight', 3);
    await press('#d-initiateRecovery .door-b'); is('told on day 10', await hears(), calls('Name a new key') + 'refuse' + docs);
    await page.focus('#time'); await keys('End'); is('told once the request has run out', await hears(), calls('Name a new key') + 'allow' + docs);
    await press('[data-moment="cancel"]'); await press('#do'); await page.waitForSelector('#stone-v'); await page.focus('#time'); await keys('End'); await keys('ArrowLeft', 4);
    await press('#d-initiateVerifierRecovery .door-b'); is('told of a call in the last second before day 21', /^Name a new key and verifier Shut\. .* The lab saw this refused at this very second\.$/.test(await hears()), true);
    await page.evaluate(() => { const t = document.getElementById('time'); t.value = '604800'; t.dispatchEvent(new Event('change', { bubbles: true })); }); is('told after a move to day 7', `${await hears()} ${await text('#pick-why')}`, 'Key 2 can take over. The rest was refused or not measured. ' + (calls('Name a new key and verifier') + 'refuse' + docs).replace(/^.*? Not measured\. /, ''));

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
    const span = await page.evaluate(([src, scenes]) => new Function('return ' + src)()(scenes), [everyDay.toString(), [scene('lost-2', 'wait', 0, 7, 21), scene('guardians-1', 'act', 0, 7, 21), { ...scene('returns-1', 'wait', 0, 7), there: { 21: { cancelRecovery: 'Refused', cancelRecoveryByQuorum: 'Refused', initiateRecovery: 'Accepted', initiateVerifierRecovery: 'Refused', executeRecovery: 'Refused' } } }, { ...scene('cancel-3', 'cut', 0, 7), there: { 21: { spend: 'Refused', initiateVerifierRecovery: 'Accepted' } }, number: { 21: ' with both cancellations used' } }]]);
    for (const p of span.out) fail(p);
    is('days', span.n, 100);
    is('a day that was not tried is noticed', (await page.evaluate(([src, s]) => new Function('return ' + src)()([s]), [everyDay.toString(), scene('guardians-1', 'act', 0, 7, 14, 21)])).out.join(), 'guardians-1, day 14: no doorway shows a result');
    // beside the wall and behind it: every scene, then a second cancellation in each prototype, and a silent verifier that would have to check the new key
    if ([390, 1440].includes(c.width)) {
      const again = ['initiateRecovery', 'cancelRecovery', 'initiateRecovery'], end = ['End', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowLeft'], alone = ['initiateRecovery', 'silent'];
      const ways = [...beats.map((b) => ({ ...scene(b.id), used: Number(b.state.used) })), ...[
        ['ordinary-1', again, 1, 'unmeasured'], ['ordinary-1', [...again, 'PageUp'], 1, 'unmeasured'], ['ordinary-1', [...again, ...end], 1, 'open'], ['ordinary-1', [...again, ...end, 'cancelRecovery', 'initiateRecovery'], 2, 'refused'],
        ['cancel-1', ['initiateVerifierRecovery'], 1, 'open'], ['cancel-1', ['initiateVerifierRecovery', 'answers'], 1, 'unmeasured'], ['cancel-1', ['initiateVerifierRecovery', 'PageUp'], 1, 'unmeasured'],
        ['ordinary-1', ['initiateRecovery', 'PageUp', 'ArrowLeft'], 0, 'unmeasured', 'In this vault, nothing the lab tried here was accepted.'],
        ['cancel-1', ['answers'], 1, 'unmeasured', 'The holder can spend. Two guardians can name a new key. In this vault the rest was refused or not measured.', true], ['cancel-2', ['answers'], 2, 'unmeasured', 'No doorway here was measured in this vault.', true],
        ['cancel-3', ['answers'], 2, 'refused', 'Two guardians can withdraw the request. The rest was refused or not measured.'], ['silent-1', ['initiateRecovery', 'PageUp', 'PageUp', 'PageUp'], 0, 'unmeasured', 'No doorway here was measured in this vault.'],
        ['silent-1', alone, 0, 'unmeasured', 'No doorway here was measured.'], ['silent-1', ['initiateRecovery', 'PageUp', 'ArrowRight', 'ArrowRight', 'ArrowRight'], 0, 'unmeasured', 'No doorway here was measured.'], ['silent-1', [...alone, 'PageUp'], 0, 'unmeasured', 'Not measured. The wait is over, but the verifier is silent.'],
        ['silent-1', [...alone, 'PageUp', 'ArrowRight', 'ArrowRight', 'ArrowRight'], 0, 'unmeasured', 'Not measured. The wait is over, but the verifier is silent.'], ['silent-1', [...alone, 'PageUp', 'PageUp', 'PageUp', 'ArrowRight'], 0, 'unmeasured', 'No doorway here was measured.'],
        ['cancel-3', end.slice(0, 4), 2, 'unmeasured'], ['cancel-3', ['answers', ...end.slice(0, 4)], 2, 'unmeasured'] // where earlier calls were sent again
      ].map(([id, go, used, cancel, answer, withdrawn]) => ({ ...scene(id), id: `${id}, then ${go.join(' ')}`, go, used, cancel, answer, withdrawn }))];
      const said = await page.evaluate(beside, [look.toString(), ways, CUTOFF]);
      for (const p of said.out) fail(`beside the wall: ${p}`);
      is('calls of other vaults read beside the wall', said.blank.sort().join(' '), 'dc:a1-cancellation-one-second-before-maturity dc:k4 vc:p0-cancellation-with-nothing-recorded vc:p0-withdrawal-with-nothing-recorded vc:p2-cancellation-at-maturity vc:p2-spend-at-maturity vc:p3-cancellation-after-the-execution vc:p4-cancellation-at-the-expiry vc:p4-execution-at-the-expiry ve:e11-ordinary-initiation ve:e11-spend ve:e11-the-same-initiation-sent-again ve:e14-execution-at-the-expiry ve:e14-spend-at-the-expiry ve:e14-the-same-initiation-at-the-expiry ve:e14-the-same-ordinary-initiation-at-the-expiry ve:e15-spend-at-the-expiry ve:e15-the-same-initiation-at-the-expiry ve:e2-ordinary-initiation ve:e7-replacing-initiation');
      is('dashed doorways of the story whose words name the number', said.numbers.filter((x) => !x.includes(', then ')).join(' '), 'cancel-2:spend cancel-2:cancelRecoveryByQuorum cancel-2:initiateRecovery cancel-2:executeRecovery cancel-3:spend cancel-3:cancelRecoveryByQuorum cancel-3:initiateVerifierRecovery cancel-3:executeRecovery expiry-1:spend');
      is('doorways read out', said.n, 6 * 5 + 12 * 6 + 5 * 5 + 14 * 6); // the first prototype has five doorways, the second six
      is('doorways with a call made at another count', said.another > 20, true);
      is('a wrong count is noticed', (await page.evaluate(beside, [look.toString(), [{ ...ways[11], used: 1 }], CUTOFF])).out.length > 0, true);
    }
    // where the wall has storeys, the doorway comes into sight with the first line of its words
    const within = c.width < 1178, outOf = (parts) => page.evaluate(([src, p]) => new Function('return ' + src)()(p), [outOfView.toString(), parts]);
    const jump = [outOfView.toString(), within ? 'door words focus' : 'door focus'], cells = await page.evaluate(fromTables, jump);
    for (const p of cells.out) fail(`from the tables: ${p}`);
    is('cells shown on the wall', cells.n > 50, true);
    await page.evaluate(() => document.querySelector('#ledger').scrollIntoView({ behavior: 'instant' })); is('a wall out of sight is noticed', (await outOf('door words')).split(', ').length, 2);

    // nothing the reader touches moves because of the words, and an act from the words takes the focus along to where they go
    const calm = await page.evaluate(steady);
    for (const p of calm.out.slice(0, 6)) fail(p);
    is('things held still', calm.n >= 3 * 20 + 22, true);
    const rest = () => page.evaluate(async () => { for (let y = scrollY, same = 0; same < 8; same = scrollY === y ? same + 1 : 0, y = scrollY) await new Promise((r) => requestAnimationFrame(r)); });
    // by hand: a scene, the doorway of the scene that its act leads to, and whether that one can be used in its turn. If not, the focus goes to the doorway
    for (const [id, then, usable] of [['ordinary-1', 'spend', true], ['lost-1', 'cancelRecoveryByQuorum', true], ['lost-3', 'spend', true], ['guardians-1', 'initiateVerifierRecovery', true], ['cancel-2', 'cancelRecovery', false], ['maturity-1', 'spend', true]]) {
      const i = beats.findIndex((b) => b.id === id); await press(`[data-moment="${beats[i].moment}"]`); for (let k = beats.findIndex((b) => b.moment === beats[i].moment); k < i; k++) await press('#next');
      await page.focus('#do'); await page.keyboard.press('Enter'); await rest();
      is(`after the act of ${id}, the doorway and the focus`, await page.evaluate(() => [document.querySelector('.door[data-on]').dataset.act, document.activeElement.closest('.door')?.id || document.activeElement.id].join()), `${then},${usable ? 'do' : `d-${then}`}`);
      // a window lower than 420 pixels has room for the doorway and the first line, but not for the button under them as well
      is(`out of sight after the act of ${id}`, await outOf(within && !(usable && c.tall < 420) ? 'door words focus' : 'focus'), '');
    }
    // the way to the evidence stands above the result: after a move from the panel, both are in sight again
    await press('[data-moment="lost"]'); await press('#next'); await press('#next'); await page.focus('#pick-ev'); await page.keyboard.press('Enter'); await page.evaluate(() => { [...document.querySelectorAll('#ev .ev-l button')].find((b) => b.textContent === 'Move the request there').click(); }); await rest();
    is('out of sight after a move from the panel', await outOf(within ? 'door words focus' : 'words focus'), '');

    await itself({ c, ctx, page, fail, is, press, text, focusIs, rest, outOf, within });

    // the later study's list, call by call; held against a record that says otherwise, the same call must fail
    const newer = JSON.parse(DATA).later.calls, list = await page.evaluate(laterList, [newer, MADE, CUTOFF, ...jump]);
    for (const p of list.out) fail(`the later study: ${p}`);
    is('calls of the later study', [...list.seen].sort().join(), Object.keys(newer).sort().join()); is('as many as there are', list.seen.length, 50); is('panels behind the words', list.rests > 30, true); is('walls whose words name the number', list.numbers.length > 3, true);
    const ref = 'vc:p2-spend-in-the-second-of-its-deadline', three = [ref, ...Object.keys(newer).filter((x) => x !== ref).slice(0, 2)], wrong = (change) => page.evaluate(laterList, [{ ...newer, [ref]: { ...newer[ref], ...change } }, MADE, CUTOFF, ...jump, three]);
    is('another outcome, another second and another act are noticed', [await wrong({ outcome: 'PqRejected' }), await wrong({ since: '1050' }), await wrong({ act: 'cancelRecovery' })].map((r) => r.seen.length === 3 && r.out.length > 0 && r.out.every((p) => p.startsWith(ref))).join(), 'true,true,true');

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
    // the words of Cancel follow the storey of its doorway, and only where that is the last one the words of the scene come before them
    const [holder, guardians, last] = ['d-spend d-cancelRecovery', 'd-cancelRecoveryByQuorum d-initiateRecovery d-initiateVerifierRecovery', 'time d-executeRecovery'];
    is('focus order', order.join(' '), ['verifier verifier', ...(c.width < 712 ? [holder, 'pick-ev do', guardians, last, 'told-ev'] : within ? [holder, guardians, 'pick-ev do', last, 'told-ev'] : [holder, guardians, last, 'told-ev pick-ev do'])].join(' '));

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
    is('blank doorways read', blank.n > 30, true); is('of them, doorways that a later study tried at other moments only', blank.since > 2, true); is('and doorways whose words name the number', blank.numbers > 9, true); is('and doorways that only the end of the last request sets apart from a moment in their list', blank.apart > 0, true);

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
    await page.setViewportSize({ width: c.width, height: c.tall });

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
        await page.setViewportSize({ width, height: c.height || 900 }); await page.waitForFunction((w) => window.heard === w, width);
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
