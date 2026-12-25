// The wall: it draws one state, and moves what changed. It decides nothing. Which doorway is open, refused or not
// measured comes from model.js, which reads it from the sealed records.
//
// Motion answers the reader and is never decoration: a request leaves from behind the doorway that made it and goes
// back behind the one that stopped it; at a takeover the named key travels from the rail to the holder's place. Moving
// bricks pass behind the lettering (z-index -1), and travel blank between one place and the other, so that no word is
// covered and no two words cross. Which doorways are bricked up is never left to chance; the order in which their bricks
// are set is, and it is the only thing that is. Reduced motion shows the result at rest.
import { DAY, LAST_DAY, caught, doorsOf, canSilence, grouped, inPlace, instant, nextStop, phaseOf, underOf, vacantOf, verifierOf } from './model.js';

const FLIGHT = { duration: 440, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'backwards' };
const NAMED = '#fff', BLANK = 'rgba(255,255,255,0)';

// The order in which n bricks are set: each once, no place favoured (a Fisher-Yates shuffle on a 32-bit xorshift). The
// same seed gives the same order, so that this can be tested.
export function shuffled(n, seed) {
  let x = (Math.imul(Math.floor(seed * 1000) | 0, 0x9E3779B1) ^ 0x6D2B79F5) || 1;
  const next = (below) => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) % below; };
  for (let i = 0; i < 8; i++) next(1);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = next(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  return order;
}

// Whether something has settled. It is asked in every frame the browser draws, with the time it is then (a frame's own time stamp can
// be older) and the place where the thing stands, and says yes once that place has been the same for ms milliseconds. The count
// starts with the first frame that finds it unmoved: the one before has shown it at rest, and a late one makes the wait no shorter.
export function settled(ms) {
  let last, since = 0;
  return (t, place) => { if (place !== last) since = 0; else since ||= t; last = place; return since > 0 && t - since >= ms; };
}

export function mountWall({ root, data, on }) {
  const get = (id) => root.querySelector('#' + id);
  const doors = Object.fromEntries(data.acts.map((a) => {
    const el = get('d-' + a.id), status = get('s-' + a.id);
    return [a.id, { el, way: el.querySelector('.way'), bricks: [...el.querySelectorAll('.c b')], sigs: [...el.querySelectorAll('.sig')], status, word: status.children[0], more: status.children[1], button: el.querySelector('.door-b') }];
  }));
  const ver = root.querySelector('.ver'), track = get('ver-t'), stops = [...track.querySelectorAll('.stop')];
  const rail = get('rail'), time = get('time'), stone = get('stone');
  const marker = document.createElement('span');
  marker.className = 'track-b'; marker.setAttribute('aria-hidden', 'true'); track.append(marker);

  const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
  const flag = (el, name, yes, value = '') => { if (yes) el.setAttribute(name, value); else el.removeAttribute(name); };
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current = null, flights = [], deals = 0;
  // Bricks are set one by one, and taken out one by one, in an order dealt afresh each time: the seed is the moment of the
  // reader's press, and no two doorways share one. The styles turn --o (0 to 1) into the wait before a brick moves.
  const deal = (bricks) => { const order = shuffled(bricks.length, performance.now() + 7919 * ++deals); bricks.forEach((b, i) => b.style.setProperty('--o', (order[i] / bricks.length).toFixed(3))); };

  // ---------------------------------------------------------------- drawing
  function drawDoors(s, selected) {
    for (const d of doorsOf(data, s)) {
      const x = doors[d.act], on = selected === d.act, [word, more] = underOf(data, s, d, on);
      if ((d.status === 'refused') !== (x.el.dataset.s === 'refused')) deal(x.bricks);
      x.el.dataset.s = d.status;
      flag(x.el, 'data-vacant', vacantOf(data, s, d));
      flag(x.el, 'data-on', on);
      x.button.hidden = d.status === 'absent';
      flag(x.button, 'aria-current', on, 'true');
      flag(x.status, 'aria-hidden', d.status !== 'absent', 'true'); // without a button to name, the words are read as they stand
      put(x.word, word);
      put(x.more, more);
      // A newer signature drops out of register when the verifier that would check it is silent.
      for (const b of x.sigs) b.classList.toggle('is-down', s.verifier === 'silent' && inPlace(b.dataset.checks, d.act, s.request && s.request.kind));
    }
  }
  function drawVerifier(s) {
    const fixed = !canSilence(data, s);
    ver.dataset.now = s.verifier;
    flag(ver, 'data-fixed', fixed);
    put(get('key-ver'), 'Verifier ' + s.verifierNo);
    for (const b of stops) b.setAttribute('aria-pressed', String(b.dataset.verifier === s.verifier));
    put(get('ver-x'), verifierOf(data, s));
  }
  const PHASE = { waiting: 'the wait is running', open: 'the wait is over', expired: 'the request has run out' };
  function drawRail(s, dragging) {
    const vault = data.vaults[s.vault], live = Boolean(s.request), since = live ? s.request.since : 0;
    flag(rail, 'data-live', live);
    flag(rail, 'data-drag', dragging);
    flag(rail, 'data-side', since > 14 * DAY, 'left');
    rail.style.setProperty('--day', String(since / DAY));
    put(get('stone-k'), 'Key ' + (s.holder + 1));
    put(get('stone-v'), 'Verifier ' + (s.verifierNo + 1));
    get('stone-v').hidden = !(live && s.request.kind === 'replacing');
    const words = instant(vault, since, dragging);
    put(get('stone-d'), words);
    put(get('rail-none'), { cancelled: 'The holder cancelled the request.', withdrawn: 'The guardians withdrew the request.', taken: 'The request was carried out.' }[s.ended] || 'No request is live.');
    time.disabled = !live;
    if (!dragging && time.value !== String(since)) time.value = String(since);
    time.setAttribute('aria-valuetext', live ? words + ', ' + PHASE[phaseOf(vault, s.request)] : 'No request');
  }
  function drawGround(s) {
    const pile = get('ground-b'), n = s.spent.length;
    while (pile.children.length > n) pile.lastChild.remove();
    while (pile.children.length < n) { const u = document.createElement('i'); u.className = 'unit'; pile.append(u); }
    const keys = [...new Set(s.spent)].map((k) => 'key ' + k);
    put(get('ground-t'), n ? 'Outside the vault: ' + grouped(n * Number(data.figures.unit.raw)) + ' units, spent by ' + keys.join(' and ') + '.' : 'Outside the vault: nothing yet.');
  }
  function placeMarker() {
    const now = stops.find((b) => b.getAttribute('aria-pressed') === 'true');
    if (now) marker.style.transform = 'translateX(' + now.offsetLeft + 'px)';
  }
  function draw(s, selected, dragging) {
    drawDoors(s, selected); drawVerifier(s); drawRail(s, dragging); drawGround(s);
    const holder = get('key-holder');
    put(holder, 'Key ' + s.holder);
    holder.classList.toggle('is-out', s.lost);
    put(get('key-new'), 'Key ' + (s.holder + 1));
    placeMarker();
  }

  // ---------------------------------------------------------------- moving: a copy of a brick, from where it was to where it is
  const rect = (el) => el.getBoundingClientRect();
  const behind = (door, w, h) => { const r = rect(doors[door].way); return { left: r.left + r.width / 2 - w / 2, top: r.top + 6, width: w, height: h }; };
  function fly(source, from, to, hide) {
    const box = rect(root), el = source.cloneNode(true);
    for (const x of [el, ...el.querySelectorAll('[id]')]) x.removeAttribute('id');
    el.classList.add('fly');
    el.setAttribute('aria-hidden', 'true');
    Object.assign(el.style, { left: to.left - box.left + 'px', top: to.top - box.top + 'px', width: to.width + 'px', visibility: 'visible' });
    root.append(el);
    if (hide) hide(true);
    const end = () => { if (!flights.includes(end)) return; flights = flights.filter((f) => f !== end); if (hide) hide(false); el.remove(); };
    flights.push(end);
    requestAnimationFrame(() => {
      if (!flights.includes(end)) return;
      const a = el.animate([{ transform: 'translate(' + (from.left - to.left) + 'px,' + (from.top - to.top) + 'px)', color: NAMED }, { color: BLANK, offset: 0.12 }, { color: BLANK, offset: 0.9 }, { transform: 'none', color: NAMED }], FLIGHT);
      a.startTime = performance.now(); // a long task before this frame would otherwise back-date the start
      a.onfinish = a.oncancel = end;
    });
  }
  const settle = () => { for (const end of [...flights]) end(); };
  const slot = (el) => (yes) => el.classList.toggle('is-slot', yes);
  const veil = (el) => (yes) => { el.style.visibility = yes ? 'hidden' : ''; };

  // cause: the act that led from the state on the wall to this one, or '' for anything else (a cut, the verifier, time).
  function show(s, { selected = '', cause = '', dragging = false } = {}) {
    settle();
    const moving = Boolean(current && cause && !still());
    const old = moving && current.request ? { k: rect(get('stone-k')), v: rect(get('stone-v')), all: rect(stone), copy: stone.cloneNode(true), two: current.request.kind === 'replacing' } : null;
    flag(rail, 'data-ride', cause === 'wait');
    draw(s, selected, dragging);
    if (moving && cause === 'spend') { const u = get('ground-b').lastChild; if (u) { const to = rect(u); fly(u, behind('spend', to.width, to.height), to, veil(u)); } }
    if (moving && /^initiate/.test(cause) && s.request) { const to = rect(stone); fly(stone, behind(cause, to.width, to.height), to, veil(stone)); }
    if (old && /^cancel/.test(cause) && !s.request) fly(old.copy, old.all, behind(cause, old.all.width, old.all.height));
    if (old && cause === 'executeRecovery') {
      fly(get('key-holder'), old.k, rect(get('key-holder')), slot(get('key-holder')));
      if (old.two) fly(get('key-ver'), old.v, rect(get('key-ver')), slot(get('key-ver')));
    }
    current = s;
  }

  // ---------------------------------------------------------------- the reader's hands
  for (const a of data.acts) doors[a.id].button.addEventListener('click', () => on.door(a.id));
  for (const b of stops) b.addEventListener('click', () => on.verifier(b.dataset.verifier));
  // A drag follows the hand, catches on the days the lab tried, and comes to rest on a whole day. The arrow keys also stop
  // at the last second of the wait and of the window, which a hand could never find; the page keys move by seven days.
  time.addEventListener('input', () => { if (current && current.request) on.time(caught(data.vaults[current.vault], Number(time.value)), true); });
  time.addEventListener('change', () => on.time(Math.round(Number(time.value) / DAY) * DAY, false));
  time.addEventListener('keydown', (e) => {
    if (!current || !current.request) return;
    const vault = data.vaults[current.vault], since = current.request.since, week = (n) => (Math.round(since / DAY) + 7 * n) * DAY;
    const to = { ArrowRight: () => nextStop(vault, since, 1), ArrowUp: () => nextStop(vault, since, 1), ArrowLeft: () => nextStop(vault, since, -1), ArrowDown: () => nextStop(vault, since, -1), PageUp: () => week(1), PageDown: () => week(-1), Home: () => 0, End: () => LAST_DAY * DAY }[e.key];
    if (!to) return;
    e.preventDefault();
    on.time(Math.max(0, Math.min(LAST_DAY * DAY, to())), false);
  });

  return { show, resize() { settle(); root.classList.add('still'); placeMarker(); requestAnimationFrame(() => root.classList.remove('still')); }, focus: (act) => doors[act].button.focus({ preventScroll: true }) };
}
