// Cross-browser check of the built page: Chromium, Firefox and WebKit, phone to desktop widths, with and without
// reduced motion. For each: console errors, page overflow, label collisions in every configuration and stage, the
// board by keyboard, motion and ripple (none under reduced motion), a live Bitcoin check, SHA-512 agreement, and DOM
// consistency after random presses with a stale-drawing control. Not run in CI (it needs browsers); run it locally:
//   PLAYWRIGHT_CORE=<path to playwright-core> node tools/xcheck.mjs   -> xcheck/xcheck.json and xcheck/x-*.png
// WebKit here is Playwright's Windows build, not Safari; an accessibility-tree or DOM check is not a screen reader.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';

const require = createRequire(import.meta.url);
const pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const PAGE = readFileSync(join(ROOT, 'dist', 'living-exposure.html'));
const OUT = join(ROOT, 'xcheck');
mkdirSync(OUT, { recursive: true });

const server = createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(PAGE); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const URL_ = `http://127.0.0.1:${server.address().port}/`;

const CONTEXTS = [
  ...[360, 390, 768, 1024, 1280, 1440].map((w) => ['chromium', w, 'no-preference']),
  ['chromium', 390, 'reduce'], ['chromium', 1280, 'reduce'],
  ...[390, 768, 1280].map((w) => ['firefox', w, 'no-preference']), ['firefox', 390, 'reduce'],
  ...[390, 768, 1280].map((w) => ['webkit', w, 'no-preference']), ['webkit', 1280, 'reduce'],
];

// Runs in the page. Returns everything the check needs; nothing here changes the research.
async function inPage(reduced) {
  const $ = (id) => document.getElementById(id);
  const out = { problems: [] };
  const fail = (m) => out.problems.push(m);
  const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  // Label collisions: siblings inside each instrument container must not overlap; labels must not be clipped.
  function collisions(where) {
    const groups = ['#section .xs', '.stops-track', '.xs-key', '.legend', '#concepts', '#states', '#fields', '.hz', '#finality', '.mxt tbody tr', '.top-in'];
    for (const g of groups) document.querySelectorAll(g).forEach((box) => {
      const kids = [...box.children].filter((k) => vis(k) && !k.classList.contains('stops-brick'));
      for (let i = 0; i < kids.length; i += 1) for (let j = i + 1; j < kids.length; j += 1) {
        const a = kids[i].getBoundingClientRect(); const b = kids[j].getBoundingClientRect();
        if (overlap(a, b) > 2) fail(`${where}: overlap in ${g}: "${kids[i].textContent.trim().slice(0, 24)}" / "${kids[j].textContent.trim().slice(0, 24)}"`);
      }
    });
    for (const e of document.querySelectorAll('.xs-head, .xs-lab b, .stop, .cc dt, .fl-n, .sl-n, .lb-btn, .btn, .inst-h')) {
      if (vis(e) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') fail(`${where}: clipped label "${e.textContent.trim().slice(0, 30)}"`);
    }
  }
  out.overflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (out.overflow > 0) fail(`page wider than the screen by ${out.overflow}px`);
  collisions('opening state');
  // Every configuration at every stage: labels must not collide anywhere in the cross-section.
  const B = JSON.parse($('exposure-data').textContent);
  for (const cfg of B.model.CONFIGS) {
    document.querySelector(`[data-protocol="${cfg.protocol}"]`).click();
    const i = B.model.CONFIGS.filter((c) => c.protocol === cfg.protocol).findIndex((c) => c.id === cfg.id);
    const opt = document.querySelectorAll('#cfgb-u .lb-opt')[i];
    $('cfgb-b').click(); (document.querySelectorAll('#cfgb-u .lb-opt')[i] || opt).click();
    for (let s = 0; s < cfg.stages.length; s += 1) { $('stops').querySelectorAll('[data-stage]')[s].click(); collisions(`${cfg.id}/${cfg.stages[s].id}`); }
    if (document.documentElement.scrollWidth > document.documentElement.clientWidth) fail(`${cfg.id}: overflow`);
  }
  // The board by keyboard.
  const btn = $('cfgb-b'); btn.focus();
  btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
  btn.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  out.board = btn.getAttribute('aria-expanded') === 'false' && document.activeElement === btn;
  if (!out.board) fail('board keyboard path');
  // Motion: a forward step animates only when motion is allowed; reduced motion leaves nothing running.
  document.querySelector('[data-protocol="ethereum"]').click();
  $('cfgb-b').click(); document.querySelectorAll('#cfgb-u .lb-opt')[0].click();
  $('stops').querySelectorAll('[data-stage]')[2].click();
  $('next').click();
  out.animationsAfterStep = document.getAnimations().length;
  if (reduced && out.animationsAfterStep !== 0) fail('reduced motion: an animation ran');
  const lede = document.querySelector('.open-text .lede'); const r = lede.getBoundingClientRect();
  lede.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: r.left + 10, clientY: r.top + 10 }));
  out.ripple = !!document.querySelector('.spark-set');
  if (reduced && out.ripple) fail('reduced motion: a ripple appeared');
  // Live computation (Bitcoin, Taproot script path) and the integrity check.
  document.querySelector('[data-protocol="bitcoin"]').click();
  $('cfgb-b').click(); document.querySelectorAll('#cfgb-u .lb-opt')[6].click();
  $('run').click(); await new Promise((res) => setTimeout(res, 600));
  out.live = $('run-out').querySelector('.ck-v')?.dataset.ok;
  if (out.live !== 'true') fail(`live Bitcoin check: ${out.live}`);
  $('hash').click(); await new Promise((res) => setTimeout(res, 600));
  out.sha512 = $('digest-now').textContent === $('digest-rec').textContent.trim();
  if (!out.sha512) fail('SHA-512 did not agree');
  // DOM consistency after rapid random presses, with a stale-drawing control.
  const M = { ...B.model, FIELDS: B.fields }; const V = NS_view; const MD = NS_model;
  let seed = 31; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const norm = (h) => { const t = document.createElement('template'); t.innerHTML = h; return t.innerHTML; };
  const compare = () => { const S = window.__livingExposure.state(); const c = MD.configById(M, S.config); const e = [];
    if ($('section').innerHTML !== norm(V.renderSection(M, c, S.stage))) e.push('section');
    if ($('concepts').innerHTML !== norm(V.renderConcepts(M, c, S.stage))) e.push('concepts');
    if ($('hz-out').innerHTML !== norm(V.renderHorizon(M, c, S.stage, S.threat))) e.push('horizon');
    if ($('matrix').innerHTML !== norm(V.renderMatrix(M, S.milestone, S.config))) e.push('matrix');
    if ($('cfgb-v').textContent !== c.name) e.push('board'); return { S, e, c }; };
  const targets = () => [...document.querySelectorAll('[data-protocol],#stops [data-stage],#prev,#next,[data-mile],[data-threat],[data-field]')].filter((x) => !x.disabled);
  for (let i = 0; i < 120; i += 1) { const t = targets(); t[Math.floor(rnd() * t.length)].click(); }
  await new Promise((res) => setTimeout(res, 900));
  const c1 = compare(); out.mismatches = c1.e; if (c1.e.length) fail(`DOM mismatch: ${c1.e.join(', ')}`);
  const other = c1.c.stages.findIndex((s, i) => i !== c1.S.stage && V.renderSection(M, c1.c, i) !== V.renderSection(M, c1.c, c1.S.stage));
  if (other >= 0) { $('section').innerHTML = V.renderSection(M, c1.c, other); out.control = compare().e.includes('section') ? 'caught' : 'MISSED'; if (out.control !== 'caught') fail('control missed'); }
  return out;
}

const results = [];
for (const [engine, width, motion] of CONTEXTS) {
  const browser = await pw[engine].launch();
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: motion });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(URL_);
  await page.waitForFunction(() => document.fonts.status === 'loaded');
  const name = `${engine}-${width}${motion === 'reduce' ? '-reduced' : ''}`;
  if ([390, 1280].includes(width) && motion !== 'reduce') await page.screenshot({ path: join(OUT, `x-${name}.png`) });
  let r;
  try { r = await page.evaluate(inPage, motion === 'reduce'); } catch (e) { r = { problems: [`evaluate failed: ${e.message.slice(0, 200)}`] }; }
  r.errors = errors;
  if (errors.length) r.problems.push(`console or page errors: ${errors.length}`);
  results.push({ context: name, ...r });
  console.log(`${name}: ${r.problems.length ? `${r.problems.length} problem(s)` : 'pass'}`);
  await browser.close();
}
server.close();
const pass = results.filter((r) => !r.problems.length).length;
writeFileSync(join(OUT, 'xcheck.json'), JSON.stringify({ pass, of: results.length, playwright: pw.chromium ? require(join(dirname(require.resolve(process.env.PLAYWRIGHT_CORE || 'playwright-core')), 'package.json')).version : 'unknown', results }, null, 1));
console.log(`XCHECK ${pass}/${results.length} contexts pass`);
