/* The Living Exposure: the page. Everything shown is a pure function of the state S (view.js); this file assigns it
   and adds motion over a resting page that is already correct. Motion follows WalletWall's registration language:
   a piece is shown one whole unit out of register, held 140 ms, then travels 280 ms to rest, the outer piece first.
   It plays only for a forward step of one stage (a real transition), never on load, never under reduced motion,
   and every new action cancels what is running. */
{
  const B = JSON.parse(document.getElementById('exposure-data').textContent);
  const M = { ...B.model, FIELDS: B.fields };
  const V = NS_view;
  const MD = NS_model;
  const CK = NS_checks;
  const $ = (id) => document.getElementById(id);
  const T = { hold: 140, settle: 280 };
  const EASE_TRAVEL = 'cubic-bezier(.45,0,.25,1)';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const motionOK = () => !reduced.matches && !document.hidden && typeof Element.prototype.animate === 'function';

  let S = V.initial(M);
  let lastCheck = null;   // { config, result } of the last live computation, shown only for that configuration
  let runId = 0;

  /* Keep keyboard focus on the same control across a re-render (stops and fields are rebuilt). */
  const KEYS = ['data-stage', 'data-field', 'data-row', 'data-cite'];
  function focusKey() {
    const a = document.activeElement;
    if (!a || a === document.body) return null;
    for (const k of KEYS) if (a.hasAttribute(k)) { const box = a.closest('[id]'); return box ? { box: box.id, k, v: a.getAttribute(k) } : null; }
    return null;
  }
  function restoreFocus(f) {
    if (!f) return;
    const box = $(f.box);
    const el = box && box.querySelector(`[${f.k}="${CSS.escape(f.v)}"]`);
    if (el) el.focus({ preventScroll: true });
  }

  function render() {
    const f = focusKey();
    const cfg = MD.configById(M, S.config);
    const stage = cfg.stages[S.stage];
    document.querySelectorAll('[data-protocol]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.protocol === S.protocol)));
    cfgBoard.select(boardList().findIndex((c) => c.id === S.config));
    $('cfg-sum').textContent = cfg.summary;
    $('stage-n').textContent = `${S.stage + 1} of ${cfg.stages.length}: ${stage.name}`;
    $('stops').innerHTML = V.renderStops(cfg, S.stage);
    $('stops').style.gridTemplateColumns = '';
    $('section').innerHTML = V.renderSection(M, cfg, S.stage);
    $('prev').disabled = S.stage === 0;
    $('next').disabled = S.stage === cfg.stages.length - 1;
    $('stage-name').textContent = `${cfg.short}: ${stage.name}`;
    $('stage-line').textContent = stage.line;
    $('stage-cites').innerHTML = V.citeButtons(M, stage.cites);
    $('states').innerHTML = V.renderStateList(M, cfg, S.stage);
    $('concepts').innerHTML = V.renderConcepts(M, cfg, S.stage);
    $('finality').innerHTML = V.renderFinality(M, cfg);
    // II
    $('anat-what').textContent = `${cfg.name.toLowerCase()} (${S.protocol.charAt(0).toUpperCase()}${S.protocol.slice(1)}), at "${stage.name}"`;
    $('fields').innerHTML = V.renderFieldList(M, B, cfg, S.stage, S.field);
    $('field').innerHTML = V.renderFieldDetail(M, B, cfg, S.stage, S.field);
    const live = B.live[cfg.id];
    $('live').hidden = !live;
    $('live-l').textContent = live ? B.liveText[live] : '';
    $('run-out').innerHTML = lastCheck && lastCheck.config === cfg.id ? lastCheck.html : '';
    // III
    document.querySelectorAll('[data-mile]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mile === S.milestone)));
    $('matrix').innerHTML = V.renderMatrix(M, S.milestone, S.config);
    // IV
    document.querySelectorAll('[data-threat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.threat === S.threat)));
    $('hz-where').textContent = `${cfg.name.toLowerCase()} at "${stage.name}"`;
    $('hz-out').innerHTML = V.renderHorizon(M, cfg, S.stage, S.threat);
    restoreFocus(f);
    placeStopBricks();
  }

  /* ---- stops on a rule: the Living Exhibit's brick, which travels one whole stop to the chosen one ---- */
  const brickAt = new Map();
  function placeStopBricks() {
    document.querySelectorAll('.stops-track').forEach((track) => {
      let brick = track.querySelector(':scope > .stops-brick');
      if (!brick) { brick = document.createElement('span'); brick.className = 'stops-brick'; brick.setAttribute('aria-hidden', 'true'); track.appendChild(brick); }
      const on = track.querySelector('.stop[aria-pressed="true"]');
      brick.hidden = !on;
      if (!on) return;
      const x = on.offsetLeft - 3; const y = on.offsetTop - 9;
      const was = brickAt.get(track.id || track);
      brick.getAnimations().forEach((a) => a.cancel());
      brick.style.left = `${x}px`; brick.style.top = `${y}px`;   // the resting place is written first
      brickAt.set(track.id || track, { x, y });
      if (was && motionOK() && (was.x !== x || was.y !== y)) {
        brick.animate([{ transform: `translate(${was.x - x}px,${was.y - y}px)` }, { transform: 'none' }], { duration: T.settle, easing: EASE_TRAVEL });
      }
    });
  }

  /* ---- the account or output type: the Living Exhibit's board (select-only combobox), from its app.js lines
     373-433 at main 765677ce, adapted only to take its options from the chosen protocol ---- */
  const CODE = { 'eth-eoa': 'EOA', 'eth-message': 'ERC-191', 'eth-4337': 'ERC-4337', 'eth-7702': 'EIP-7702', 'btc-p2pk': 'P2PK', 'btc-p2pkh': 'P2PKH',
    'btc-p2wpkh': 'P2WPKH', 'btc-p2sh': 'P2SH', 'btc-p2wsh': 'P2WSH', 'btc-p2tr-key': 'P2TR', 'btc-p2tr-script': 'P2TR', 'sol-wallet': 'Ed25519', 'sol-pda': 'PDA' };
  const boardList = () => M.CONFIGS.filter((c) => c.protocol === S.protocol);
  function board(host, label, items, start, onPick) {
    const id = host.id;
    const head = `<li class="lb-head" role="presentation" aria-hidden="true">${items.head.map((h) => `<span>${V.esc(h)}</span>`).join('')}</li>`;
    host.innerHTML = `<div class="lb"><span class="lb-l" id="${id}-l">${V.esc(label)}</span>`
      + `<button type="button" class="lb-btn" id="${id}-b" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="${id}-u" aria-labelledby="${id}-l ${id}-v"><span class="lb-v" id="${id}-v"></span><svg class="lb-caret" viewBox="0 0 12 8" aria-hidden="true" focusable="false"><path d="M1 1.5 6 6.5 11 1.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button>`
      + `<ul class="lb-list" role="listbox" id="${id}-u" aria-labelledby="${id}-l" tabindex="-1" hidden>${head}</ul></div>`;
    const btn = $(`${id}-b`); const list = $(`${id}-u`); const val = $(`${id}-v`);
    let sel = start; let act = start; let open = false; let typed = ''; let typedAt = 0;
    function paint() {
      list.querySelectorAll('.lb-opt').forEach((li) => li.remove());
      for (let i = 0; i < items.count(); i += 1) {
        const li = document.createElement('li');
        li.className = `lb-opt${i === act ? ' is-active' : ''}`;
        li.id = `${id}-o${i}`;
        li.setAttribute('role', 'option');
        li.setAttribute('aria-selected', String(i === sel));
        li.dataset.i = String(i);
        li.innerHTML = items.row(i).map((c, k) => `<span class="lb-c${k}">${V.esc(c)}</span>`).join('');
        list.appendChild(li);
      }
      val.textContent = items.name(sel);
      if (open) btn.setAttribute('aria-activedescendant', `${id}-o${act}`); else btn.removeAttribute('aria-activedescendant');
    }
    const show = () => { const li = $(`${id}-o${act}`); if (li && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' }); };
    function setOpen(v) { open = v; list.hidden = !v; btn.setAttribute('aria-expanded', String(v)); if (v) act = sel; paint(); if (v) show(); }
    function choose(i) { sel = i; setOpen(false); onPick(i); }
    function move(to) { act = Math.max(0, Math.min(items.count() - 1, to)); paint(); show(); }
    btn.addEventListener('click', () => setOpen(!open));
    btn.addEventListener('keydown', (e) => {
      const r = NS_combo.comboReduce({ open, sel, act, count: items.count() }, e);
      if (r.handled) e.preventDefault();
      if (r.handled && e.key === 'Escape') e.stopPropagation();
      if (r.commit) { choose(r.state.act); return; }
      if (r.state.open !== open) { setOpen(r.state.open); if (r.state.open && r.state.act !== act) move(r.state.act); return; }
      if (r.state.act !== act) { move(r.state.act); return; }
      if (r.handled || e.key.length !== 1 || !/\S/.test(e.key)) return;
      const now = Date.now();
      typed = now - typedAt > 600 ? e.key.toLowerCase() : typed + e.key.toLowerCase();
      typedAt = now;
      const names = [];
      for (let i = 0; i < items.count(); i += 1) names.push(items.name(i));
      const hit = NS_combo.comboType(names, typed);
      if (hit >= 0) { if (!open) setOpen(true); move(hit); }
    });
    list.addEventListener('mousedown', (e) => e.preventDefault());   // focus stays on the combobox
    list.addEventListener('click', (e) => { const li = e.target.closest('.lb-opt'); if (li) choose(Number(li.dataset.i)); });
    list.addEventListener('mousemove', (e) => {
      const li = e.target.closest('.lb-opt');
      if (!li || Number(li.dataset.i) === act) return;
      act = Number(li.dataset.i);
      list.querySelectorAll('.lb-opt').forEach((x) => x.classList.toggle('is-active', x === li));
      btn.setAttribute('aria-activedescendant', li.id);
    });
    btn.addEventListener('blur', () => { if (open) setOpen(false); });
    /* A press anywhere else closes the list, also where a click does not focus a button (Safari). */
    document.addEventListener('pointerdown', (e) => { if (open && !host.contains(e.target)) setOpen(false); });
    paint();
    // Added for this exhibit: the protocol stops change the options, and the state chooses the selection.
    return { refresh: paint, select(i) { sel = Math.max(0, i); act = sel; if (open) setOpen(false); else paint(); } };
  }
  const cfgBoard = board($('cfgb'), 'Account or output type', {
    head: ['', 'Configuration', 'Type'],
    count: () => boardList().length,
    row: (i) => [String(i + 1).padStart(2, '0'), boardList()[i].name, CODE[boardList()[i].id] || ''],
    name: (i) => boardList()[i].name,
  }, 0, (i) => dispatch({ type: 'config', id: boardList()[i].id }));

  /* Registration over the resting section. For each item placed at a new audience on this step, the brick starts
     where the information was a stage earlier (or, for a key that becomes recoverable, at the signature it is
     recovered from), one whole cell away, is held, then travels to rest. */
  function register(prevStage) {
    if (!motionOK()) return;
    const cfg = MD.configById(M, S.config);
    const plan = V.motionPlan(M, { config: S.config, stage: prevStage }, S);
    const sec = $('section');
    for (const step of plan) {
      const it = MD.itemOf(cfg, step.item);
      const was = MD.stateAt(cfg, prevStage, step.item);
      const now = MD.stateAt(cfg, S.stage, step.item);
      for (const p of now.places) {
        if (was.places.some((q) => q.stratum === p.stratum && q.form === p.form)) continue;
        const brick = sec.querySelector(`.xs-cell[data-s="${p.stratum}"][data-item="${CSS.escape(step.item)}"] .bk`);
        let from;
        if (p.form === 'recoverable' && it.recoverFrom) from = sec.querySelector(`.xs-cell[data-s="${p.stratum}"][data-item="${CSS.escape(it.recoverFrom)}"]`);
        else {
          const lower = was.places.filter((q) => MD.STRATUM_RANK[q.stratum] < MD.STRATUM_RANK[p.stratum]).sort((a, b) => MD.STRATUM_RANK[b.stratum] - MD.STRATUM_RANK[a.stratum])[0];
          from = sec.querySelector(`.xs-cell[data-s="${lower ? lower.stratum : 'held'}"][data-item="${CSS.escape(step.item)}"]`);
        }
        if (!brick || !from) continue;
        const a = from.getBoundingClientRect(); const b = brick.parentElement.getBoundingClientRect();
        const dx = (a.left + a.width / 2) - (b.left + b.width / 2); const dy = (a.top + a.height / 2) - (b.top + b.height / 2);
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
        const off = `translate(${Math.round(dx)}px,${Math.round(dy)}px)`;
        const total = T.hold + T.settle;
        brick.animate([{ transform: off, offset: 0 }, { transform: off, offset: T.hold / total, easing: EASE_TRAVEL }, { transform: 'none', offset: 1 }],
          { duration: total, delay: step.delay, fill: 'backwards' });
      }
    }
  }

  function dispatch(action) {
    const before = S;
    const next = V.reduce(M, S, action);
    if (next === S) return;
    S = next;
    render();
    if (before.config === S.config && S.stage === before.stage + 1) register(before.stage);
    const cfg = MD.configById(M, S.config);
    if (before.config !== S.config || before.stage !== S.stage) $('say').textContent = `${cfg.name}: ${cfg.stages[S.stage].name}. ${cfg.stages[S.stage].line}`;
  }

  // ---- controls ----
  document.querySelectorAll('[data-protocol]').forEach((b) => b.addEventListener('click', () => dispatch({ type: 'protocol', id: b.dataset.protocol })));
  $('stops').addEventListener('click', (e) => { const b = e.target.closest('[data-stage]'); if (b) dispatch({ type: 'stage', index: Number(b.dataset.stage) }); });
  $('prev').addEventListener('click', () => dispatch({ type: 'prev' }));
  $('next').addEventListener('click', () => dispatch({ type: 'next' }));
  $('fields').addEventListener('click', (e) => { const b = e.target.closest('[data-field]'); if (b) dispatch({ type: 'field', id: b.dataset.field }); });
  document.querySelectorAll('[data-mile]').forEach((b) => b.addEventListener('click', () => dispatch({ type: 'milestone', id: b.dataset.mile })));
  $('matrix').addEventListener('click', (e) => {
    const b = e.target.closest('[data-row]');
    if (!b) return;
    dispatch({ type: 'row', id: b.dataset.row });
    $('lifecycle').scrollIntoView({ behavior: motionOK() ? 'smooth' : 'auto', block: 'start' });
    $('cfgb-b').focus({ preventScroll: true });
  });
  document.querySelectorAll('[data-threat]').forEach((b) => b.addEventListener('click', () => dispatch({ type: 'threat', id: b.dataset.threat })));

  // ---- live computations: run on request, owned by the latest press, shown only once computed ----
  $('run').addEventListener('click', async () => {
    const run = ++runId;
    const cfg = MD.configById(M, S.config);
    const kind = B.live[cfg.id];
    const fx = B.fixtures[cfg.id];
    let result;
    const t0 = performance.now();
    try {
      if (kind === 'recover') result = CK.checkEthRecover(fx);
      else if (kind === 'bitcoin') result = CK.checkBitcoinConfig(cfg.id, fx);
      else if (kind === 'hash160') result = CK.checkHash160(fx);
      else if (kind === 'script') result = CK.checkScriptHash(fx);
      else if (kind === 'taproot') result = CK.checkTaproot(fx);
      else if (kind === 'pda') result = CK.checkPda(fx);
      else if (kind === 'ed25519') result = await CK.checkEd25519(fx, window.crypto && window.crypto.subtle);
    } catch (err) { result = { ok: null, unavailable: err && err.name ? err.name : 'an error', steps: [] }; }
    const ms = performance.now() - t0;
    if (run !== runId || S.config !== cfg.id) return;   // a later press, or another configuration, owns the panel
    const html = V.renderCheckResult(result) + (result.ok === null ? '' : `<p class="note">${ms < 1 ? 'Under 1' : Math.round(ms)} ms in this browser.</p>`);
    lastCheck = { config: cfg.id, html };
    $('run-out').innerHTML = html;
  });

  // ---- sources ----
  const SRC = new Map(B.sources.map((s) => [s.id, s]));
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-cite]');
    if (!b) return;
    const c = M.CITES[b.dataset.cite];
    const s = SRC.get(c.id);
    const lines = /^\d/.test(c.at) ? c.at.split(',')[0].trim().split('-') : null;
    const href = s && s.url && s.url.startsWith('https://github.com/') && lines ? `${s.url}#L${lines[0]}${lines[1] ? `-L${lines[1]}` : ''}` : s && s.url;
    const row = (k, v) => `<div><dt>${V.esc(k)}</dt><dd>${v}</dd></div>`;
    $('src-h').textContent = V.shortSource(c.id);
    $('src-b').innerHTML = `<p>${V.esc(c.says)}</p><dl>${[
      row('Source', V.esc(s ? (s.repo || s.id) : c.id)),
      row('File', V.esc(s ? s.path : '')),
      row('At', V.esc(c.at)),
      row('Standing', V.esc(c.label || '')),
      row('Revision', V.esc(s && s.commit ? s.commit : s && s.retrieved ? `retrieved ${s.retrieved.slice(0, 10)}` : '')),
      row('SHA-512', `<span class="mono">${V.esc(s ? `${s.sha512.slice(0, 32)}...` : '')}</span>`),
      row('Read it', href ? `<a href="${V.esc(href)}" target="_blank" rel="noopener">${V.esc(href)}</a>` : V.esc(s && s.visibility ? `${s.visibility}: no public link` : 'no public link')),
    ].join('')}</dl>`;
    $('src').showModal();
  });

  // ---- the ledger: built once, from the bundle ----
  $('kinds-list').innerHTML = B.kinds.map((k) => `<div><dt>${V.tag(k.id)}</dt><dd>${V.esc(k.meaning)}<small>${V.esc(k.here)}</small></dd></div>`).join('');
  $('vectors').innerHTML = B.vectors.map((v) => `<li>${V.tag('measured')}${V.esc(v.text)}</li>`).join('');
  $('demo-note').textContent = B.fixtures.note;
  $('demo-keys').innerHTML = Object.entries(B.fixtures).filter(([, v]) => v && typeof v === 'object' && v.synthetic)
    .map(([id, v]) => `<li><b>${V.esc(M.CONFIGS.find((c) => c.id === id).short)}</b> <span class="mono">${V.esc(v.synthetic)}</span></li>`).join('');
  $('limits').innerHTML = B.limitations.map((t) => `<li>${V.esc(t)}</li>`).join('');
  $('open-q').innerHTML = B.open.map((t) => `<li>${V.tag('open')}${V.esc(t)}</li>`).join('');
  $('sources').innerHTML = `<thead><tr><th>Source</th><th>File</th><th>Revision</th><th>SHA-512 (first 16 bytes)</th></tr></thead><tbody>${
    B.sources.map((s) => `<tr><td>${V.esc(s.repo || s.id)}</td><td>${V.esc(s.path)}</td><td>${V.esc(s.commit ? s.commit.slice(0, 12) : s.retrieved ? `retrieved ${s.retrieved.slice(0, 10)}` : '')}</td><td>${V.esc(s.sha512.slice(0, 32))}</td></tr>`).join('')
  }${B.unpinned.map((u) => `<tr><td>${V.esc(u.title)}</td><td>${V.esc(u.url)}</td><td>${V.esc(u.status)}</td><td>not pinned</td></tr>`).join('')}</tbody>`;

  // ---- integrity: agreement with the commitment embedded in this page, and nothing more (the Living Exhibit's check) ----
  const DATA_TEXT = document.getElementById('exposure-data').textContent;
  const EMBEDDED = $('digest-rec').textContent.trim();
  let hashRun = 0;
  $('hash').addEventListener('click', async () => {
    const run = ++hashRun;
    let hex = null; let errName = '';
    try {
      const buf = await crypto.subtle.digest('SHA-512', new TextEncoder().encode(DATA_TEXT));
      hex = Array.from(new Uint8Array(buf), (x) => x.toString(16).padStart(2, '0')).join('');
    } catch (err) { errName = err && err.name ? err.name : 'unavailable'; }
    if (run !== hashRun) return;
    let res = null;
    if (hex !== null) { try { res = NS_integrity.compareDigests(EMBEDDED, hex); } catch (err) { errName = 'malformed digest'; } }
    if (res === null) { $('digest-now').textContent = ''; $('verdict').textContent = B.verdict.unavailable.replace('%s', errName); return; }
    $('digest-now').textContent = hex;
    $('verdict').textContent = res.agree ? B.verdict.agree : B.verdict.differ.replace('%d', String(64 - res.equal));
  });

  /* ---- the ripple: the homepage's, with the homepage's rules, as the Living Exhibit ports it (its app.js lines
     1024-1070 at main 765677ce). A pointer click on empty paper shows a brick in the other half of the screen, and that
     brick, never the pointer, sends out a short ripple of fragments. Decorative: it encodes nothing and verifies
     nothing. One at a time; never from a key press; never under reduced motion; never over a control, an instrument,
     the charcoal Horizon or any key, signature or digest bytes (its hex glyphs must not be read as data). ---- */
  const GLYPHS = ['0', '1', '0', '1', '00', '11', '01', '10', 'A', 'F', '3', '7', 'C', 'E', '9', 'D', '0x', '4F', 'B1', '2E'];
  const BUSY = 'button,a,input,select,textarea,label,summary,details,dialog,[role="option"],[role="listbox"],[role="combobox"],.open-inst,.xs-wrap,.xs-key,.stops,.lb,.reading,.anatomy,.mx-wrap,.horizon,.ledger,.notice,.legend,.top,.foot';
  let rippleLive = false;
  document.addEventListener('click', (e) => {
    if (e.detail === 0 || !Number.isFinite(e.clientX) || !motionOK() || rippleLive) return;
    if (e.target.closest && e.target.closest(BUSY)) return;
    const W = window.innerWidth; const H = window.innerHeight;
    if (!(W > 0 && H > 0)) return;
    const radius = W < 600 ? 2 : 3; const cell = W < 600 ? 22 : 28; const size = (2 * radius + 1) * cell; const half = size / 2;
    const left = e.clientX < W / 2;
    const x0 = left ? W / 2 : 8; const x1 = left ? W - 8 : W / 2;
    const clear = (p) => [[0, 0], [half, 0], [-half, 0], [0, half], [0, -half]].every((d) => {
      const hit = document.elementFromPoint(Math.min(W - 1, Math.max(0, p.x + d[0])), Math.min(H - 1, Math.max(0, p.y + d[1])));
      return !(hit && hit.closest && hit.closest(BUSY));
    });
    let spot = { x: x0 + Math.random() * (x1 - x0), y: 8 + Math.random() * (H - 16) };
    let ok = clear(spot);
    for (let n = 1; n < 12 && !ok; n += 1) { spot = { x: x0 + Math.random() * (x1 - x0), y: 8 + Math.random() * (H - 16) }; ok = clear(spot); }
    const set = document.createElement('div');
    set.className = 'spark-set';
    set.setAttribute('aria-hidden', 'true');
    let h = '<span class="spark" style="left:' + spot.x.toFixed(1) + 'px;top:' + spot.y.toFixed(1) + 'px"></span>';
    if (ok) {
      h += '<div class="ripple" style="left:' + (spot.x - half).toFixed(1) + 'px;top:' + (spot.y - half).toFixed(1) + 'px;width:' + size + 'px;height:' + size + 'px"><svg class="ripple-traces" viewBox="0 0 ' + size + ' ' + size + '" width="' + size + '" height="' + size + '" focusable="false">';
      for (let i = 0; i < 2 * radius + 2; i += 1) h += '<line x1="0" y1="' + i * cell + '" x2="' + size + '" y2="' + i * cell + '"/>';
      for (let r = 0; r < 2 * radius + 1; r += 1) { const jx = half + (r % 2 === 0 ? -cell / 2 : cell / 2); h += '<line x1="' + jx + '" y1="' + r * cell + '" x2="' + jx + '" y2="' + (r + 1) * cell + '"/>'; }
      h += '<rect class="ring" x="' + (half - cell * 1.5) + '" y="' + (half - cell * 1.5) + '" width="' + cell * 3 + '" height="' + cell * 3 + '"/><rect class="ring ring--outer" x="' + cell * 0.5 + '" y="' + cell * 0.5 + '" width="' + (size - cell) + '" height="' + (size - cell) + '"/></svg>';
      for (let row = -radius; row <= radius; row += 1) for (let col = -radius; col <= radius; col += 1) {
        const ring = Math.max(Math.abs(row), Math.abs(col));
        if (ring === 0) continue;
        h += '<span class="glyph" data-ring="' + ring + '" style="left:' + (col + radius) * cell + 'px;top:' + (row + radius) * cell + 'px;width:' + cell + 'px;height:' + cell + 'px">' + GLYPHS[Math.floor(Math.random() * GLYPHS.length)] + '</span>';
      }
      h += '</div>';
    }
    set.innerHTML = h;
    document.body.appendChild(set);
    rippleLive = true;
    set.querySelector('.spark').animate([{ opacity: 0, transform: 'scale(.2)' }, { opacity: 0.78, transform: 'scale(1.12)', offset: 0.2 }, { opacity: 0.65, transform: 'scale(1)', offset: 0.42 }, { opacity: 0, transform: 'scale(.1)' }], { duration: 480, easing: 'ease-out', fill: 'forwards' });
    const traces = set.querySelector('.ripple-traces');
    if (traces) traces.animate([{ opacity: 0 }, { opacity: 0.55, offset: 0.25 }, { opacity: 0 }], { duration: 760, easing: 'ease-out', fill: 'both' });
    set.querySelectorAll('.glyph').forEach((g) => g.animate([{ opacity: 0, transform: 'scale(.6)' }, { opacity: 0.9, transform: 'scale(1.04)', offset: 0.3 }, { opacity: 0, transform: 'scale(.92)' }], { duration: 380, delay: 40 + Number(g.dataset.ring) * 70, easing: 'ease-out', fill: 'both' }));
    setTimeout(() => { set.remove(); rippleLive = false; }, 880);
  });

  // Read-only hook for the consistency probe in tools/xcheck.mjs: the current state, never a way to change it.
  Object.defineProperty(window, '__livingExposure', { value: Object.freeze({ state: () => JSON.parse(JSON.stringify(S)) }) });
  render();
}
