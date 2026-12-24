// From the checked data bundle to one self-contained HTML page, and to PROVENANCE.md.
// Pure: everything comes in as arguments, so the tests can render an altered template and see it refused.
import { FIRST, allowanceOf, callsAt, doorsOf, grouped, instant, laterCallsAt, laterWords, lower, momentsOf, normalize, situationOf, situationWords, sourceOf, offStops, underOf, upper, verifierOf } from '../src/model.js';
import { ACTS } from './derive.mjs';
import { sha512 } from './assemble.mjs';

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Beside the six kinds of evidence, a figure can be a value set before a run. That is not evidence, and is not marked as such.
export const SETTING = 'test setting';
const wordsOf = (classes) => ({ ...Object.fromEntries(classes.map((c) => [c.id, c.word])), setting: SETTING });
// The research documents' own markdown emphasis, inside a quotation.
export const md = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>');
export const blobUrl = (research, rel, line) => `https://github.com/${research.repository}/blob/${research.commit}/${rel}${line ? '#L' + String(line).replace('-', '-L') : ''}`;

// ES modules become one classic script: each module a function that returns its exports, as in exposure/tools/build.mjs.
export function wrap(name, source, fail) {
  const exported = [];
  let body = source.replace(/\r\n/g, '\n').replace(/^import\s*\{([^}]*)\}\s*from\s*'\.\/([\w-]+)\.js';[ \t]*$/gm, (m, names, mod) => `const {${names}} = NS_${mod.replace(/-/g, '_')};`);
  body = body.replace(/^export\s+(function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm, (m, kw, n) => { exported.push(n); return `${kw} ${n}`; });
  if (/^\s*(import|export)\b/m.test(body)) fail(`${name}: an import or export the build does not handle`);
  return `const NS_${name.replace(/-/g, '_')} = (() => {\n'use strict';\n${body}\nreturn { ${exported.join(', ')} };\n})();\n`;
}

export function renderPage({ bundle, canonical, digest, fonts, template, style, modules, app, used = new Set() }) {
  const errors = [];
  const fail = (m) => errors.push(m);
  const { figures, quotes, classes, studies, vaults, later, acts, rules, moments, gaps, cases, decisions, research } = bundle;
  const word = wordsOf(classes);
  const tag = (id) => `<span class="tag ${id}">${esc(word[id])}</span>`;
  // A citation is short on the page (the pull request and the lines) and points at the pinned bytes.
  const prOf = Object.fromEntries(studies.flatMap((s) => [s.record, s.results].filter(Boolean).map((f) => [f, s.pr])));
  const cite = (q) => `<a class="cite" href="${esc(blobUrl(research, q.file, q.line))}" title="${esc(q.file)}">Lab #${prOf[q.file]}, ${q.line.includes('-') ? 'lines' : 'line'} ${esc(q.line)}</a>`;
  const pull = (s) => `<a class="cite" href="https://github.com/${research.repository}/pull/${s.pr}">${esc(research.repository.split('/')[1])}#${s.pr}</a>`;
  const commit = (c) => `<a class="cite hash" href="https://github.com/${research.repository}/commit/${c}">${c}</a>`;
  const SIG = { older: 'EC', newer: 'PQ' };
  const PARTY = { holder: 'The holder', guardians: 'Two guardians', incoming: 'The new key' };
  // The page arrives showing its first scene. Before the script runs, or without it, a wall nobody has read yet would
  // otherwise look like one with every doorway open.
  const opening = moments[0].beats[0], first = normalize(opening.state), stands = Object.fromEntries(doorsOf(bundle, first).map((d) => [d.act, d]));
  // One doorway. The button lies over it and is named by its texts, which are hidden from assistive technology so that
  // nothing is read twice; where there is no doorway there is no button, and the texts are read as they stand. The
  // courses lie from the ground up, with bricks enough for the widest doorway; wall.js only sets and removes them.
  const door = (a) => `<div class="door" id="d-${a.id}" data-act="${a.id}" data-s="${stands[a.id].status}"><p class="door-n" id="n-${a.id}" aria-hidden="true">${esc(a.name)}</p><div class="sigs" aria-hidden="true">${a.signs.map((s) => `<i class="sig sig--${s.kind}" data-checks="${s.checks || ''}">${SIG[s.kind]}</i>`).join('')}</div><div class="way" aria-hidden="true">${Array.from({ length: 12 }, (_, i) => `<i class="c" style="--i:${i}">${'<b></b>'.repeat(a.party === 'incoming' ? 16 : 8)}</i>`).join('')}</div><p class="door-s" id="s-${a.id}"${stands[a.id].status === 'absent' ? '' : ' aria-hidden="true"'}><b>${esc(underOf(bundle, first, stands[a.id], false)[0])}</b> <span>${esc(underOf(bundle, first, stands[a.id], false)[1])}</span></p><button type="button" class="door-b" aria-labelledby="n-${a.id} s-${a.id}"${stands[a.id].status === 'absent' ? ' hidden' : ''}></button></div>`;
  const doorsFor = (party) => acts.filter((a) => a.party === party).map(door).join('\n');

  // One row for each call of the later study, with its own second, its outcome and its vault. No doorway is drawn here: the
  // calls fill none. between: those made at a second for which the wall has no stop, which stand apart from the others. The
  // earlier calls that were sent again have a list of their own.
  const between = (c) => offStops(vaults[c.of], c.since);
  const laterRows = (which) => Object.entries(later.calls).filter(([, c]) => which(c))
    .sort(([, a], [, b]) => (a.vault < b.vault ? -1 : a.vault > b.vault ? 1 : Number(a.since) - Number(b.since) || ACTS.indexOf(a.act) - ACTS.indexOf(b.act)))
    .map(([ref, c]) => {
      const { name, at, situation } = laterWords(bundle, ref);
      return `<tr data-ref="${esc(ref)}"><th scope="row">${esc(name)}</th><td>${esc(at)}</td><td>${esc(situation)}</td><td>${c.outcome === 'ACCEPT' ? 'Accepted' : `Refused. ${esc(bundle.reasons[c.outcome].short)}`}</td><td>${esc(sourceOf(bundle, ref))}<span class="who">${esc(vaults[c.of].order)}'s contract</span></td><td><button type="button" class="lk" data-later="${esc(ref)}" aria-label="Evidence: ${esc(name)}, ${esc(lower(at))}, ${esc(ref.replace(':', ', '))}">Evidence</button></td></tr>`;
    }).join('\n');

  // ---------------------------------------------------------------- the parts drawn from the bundle
  let n = 0;
  const chapters = [];
  for (const m of moments) {
    const v = m.beats[0].state.vault;
    if (!chapters.length || chapters[chapters.length - 1].v !== v) chapters.push({ v, items: [] });
    chapters[chapters.length - 1].items.push({ ...m, n: ++n });
  }
  const parts = {
    ANSWER: esc(opening.answer), LEFT: esc(allowanceOf(bundle, first)), TOLD: esc(opening.say), VERIFIER: esc(verifierOf(bundle, first)), MOMENT: esc(moments[0].name),
    HOLDER: doorsFor('holder'), GUARDIANS: doorsFor('guardians'), GATE: doorsFor('incoming'),
    MOMENTS: chapters.map((c) => `<div class="chap" style="--n:${c.items.length}"><p class="chap-l" id="chap-${c.v}">${esc(vaults[c.v].order)}<span class="chap-x">: ${esc(vaults[c.v].name.toLowerCase())}</span></p><ol class="track" aria-labelledby="chap-${c.v}">${c.items.map((m) => `<li><button type="button" class="stop" data-moment="${m.id}"${m.n === 1 ? ' aria-current="step"' : ''}><span class="stop-n">${m.n}</span><span class="stop-t">${esc(m.name)}</span></button></li>`).join('')}</ol></div>`).join('\n'),

    NEEDS: acts.map((a) => `<tr><th scope="row">${esc(a.name)}<span class="who">${PARTY[a.party]}</span></th><td><span class="sigs sigs--ink" aria-hidden="true">${a.signs.map((s) => `<i class="sig sig--${s.kind}">${SIG[s.kind]}</i>`).join('')}</span>${esc(a.needs)}</td><td>${esc(a.checks)}</td><td><span class="nar">In these two vaults the lab saw it accepted </span><span class="when">${esc(a.when)}</span></td><td><button type="button" class="lk" data-tried="${a.id}" aria-label="Refusals on record: ${esc(a.name)}">Refusals</button></td></tr>`).join('\n'),

    TRIED: Object.entries(vaults).map(([id, v]) => {
      const cols = ACTS.filter((a) => a !== 'initiateVerifierRecovery' || v.replaces);
      const head = `<tr><th scope="col"><span class="sit-w">Verifier</span><span class="sit-n">Situation</span></th><th scope="col">Request for a</th><th scope="col">Moment</th><th scope="col">Cancellations</th>${cols.map((a) => `<th scope="col">${esc(acts.find((x) => x.id === a).name)}</th>`).join('')}</tr>`;
      // One row for each moment the lab tried, and in it what it recorded of each act then.
      const body = momentsOf(v).map(({ key, since }) => {
        const w = situationWords(key), at = since === '' ? '' : instant(v, since).replace(/(day) (?=\d)/i, '$1&#160;');
        const cells = cols.map((a) => {
          const kind = callsAt(v, key, since, a).length ? (v.cells[key][a].outcome === 'ACCEPT' ? 'open' : 'refused') : '', name = acts.find((x) => x.id === a).name;
          if (!kind) return `<td class="g g--unmeasured"><span class="gl" aria-hidden="true"></span><span class="g-t">Not measured${laterCallsAt(bundle, id, key, since, a).length ? ' here' : ''}</span></td>`;
          return `<td class="g g--${kind}"><button type="button" class="g-b" data-vault="${id}" data-key="${key}" data-since="${since}" data-act="${a}" aria-label="${esc(name)}: ${kind === 'open' ? 'accepted' : 'refused'}. Show the evidence"><span class="gl" aria-hidden="true"></span><span class="g-t">${kind === 'open' ? 'Accepted' : 'Refused'}</span></button></td>`;
        }).join('');
        // Four columns on a wide screen, one on a narrow one, where the outcomes must stay in view. Only one of the two is ever shown.
        const narrow = [`<b>Verifier ${w.verifier}</b>`, at ? `${upper(w.request)}: ${lower(at)}` : 'No request', w.count === 'left' ? '' : 'Cancellations used up'].filter(Boolean).join('<br>');
        return `<tr><th scope="row"><span class="sit-w">${w.verifier}</span><span class="sit-n">${narrow}</span></th>${at ? `<th scope="row">${w.request}</th><th scope="row">${at}</th>` : `<th scope="row" colspan="2">${w.request}</th>`}<th scope="row">${w.count}</th>${cells}</tr>`;
      }).join('\n');
      return `<h3 class="sub-h">${esc(v.order)}: ${esc(v.name.toLowerCase())}</h3><p class="note">${esc(v.line)}</p><div class="scroll" tabindex="0" role="region" aria-label="${esc(v.order)}, every moment the lab tried in this vault"><table class="tried">${`<thead>${head}</thead><tbody>${body}</tbody>`}</table></div>`;
    }).join('\n'),

    FIRST: grouped(FIRST), LATEROFF: laterRows((c) => !c.again && between(c)), LATERAT: laterRows((c) => !c.again && !between(c)), LATERAGAIN: laterRows((c) => c.again),
    CASES: cases.map((c) => `<li><h3 class="sub-h">${esc(c.title)}</h3><p>${esc(c.text)}</p><p><button type="button" class="lk" data-case="${c.id}">Show the evidence</button></p></li>`).join('\n'),
    DECISIONS: decisions.map((id) => `<li><q>${md(quotes[id].quote)}</q> ${cite(quotes[id])}</li>`).join('\n'),
    KINDS: classes.map((c) => `<dt>${tag(c.id)}</dt><dd>${esc(c.meaning)}<span class="here">${esc(c.here)}</span></dd>`).join('\n'),
    STUDIES: studies.map((s) => `<tr><th scope="row">${esc(s.title)}<span class="who">${pull(s)}</span></th><td>${esc(s.gives)}</td><td><dl class="pins"><dt>Record</dt><dd><a class="cite" href="${esc(blobUrl(research, s.record))}">${esc(s.record)}</a></dd><dt>Pull request head</dt><dd>${commit(s.head)}</dd><dt>Merged as</dt><dd>${commit(s.landed)}</dd><dt>Vault commit studied</dt><dd><span class="hash">${s.vault}</span></dd>${s.identity ? `<dt>Evidence package</dt><dd><span class="hash">${esc(s.dir)}</span></dd><dt>Package identity (SHA-512)</dt><dd><span class="hash">${s.identity}</span></dd>` : ''}</dl></td></tr>`).join('\n'),
    FIGURES: Object.entries(figures).map(([id, f]) => `<tr id="fig-${id}"><td class="num">${esc(f.display)}</td><td>${esc(f.meaning)} <span class="note">${esc(f.caveat)}</span></td><td>${tag(f.class)}</td><td class="src">${f.at.map((x) => esc(x)).join('<br>')}</td></tr>`).join('\n'),
    QUOTES: Object.values(quotes).map((q) => `<tr><td>${md(q.quote)}</td><td class="src">${cite(q)}</td></tr>`).join('\n')
  };

  // ---------------------------------------------------------------- the template
  let page = template.replace(/\r\n/g, '\n');
  page = page.replace(/%%([A-Z]+)%%/g, (all, k) => (k in parts ? `<!--n-->${parts[k]}<!--/n-->` : all));
  const shown = new Set(used), quoted = new Set([...acts.flatMap((a) => Object.values(a.quotes).flat()), ...moments.flatMap((m) => m.beats.flatMap((b) => b.quotes)), ...cases.flatMap((c) => c.quotes), ...rules.flatMap((r) => r.quotes), ...gaps.map((g) => g.quote), ...decisions]);
  page = page.replace(/\{\{(v|q|c|tag):([a-z0-9-]+)\}\}/g, (all, kind, id) => {
    if (kind === 'tag') { if (!word[id]) { fail(`template: unknown class ${id}`); return all; } return tag(id); }
    if (kind === 'v') { if (!figures[id]) { fail(`template: unknown figure ${id}`); return all; } shown.add(id); return `<!--n-->${esc(figures[id].display)}<!--/n-->`; }
    if (!quotes[id]) { fail(`template: unknown quote ${id}`); return all; }
    quoted.add(id);
    return kind === 'q' ? `<!--n--><q>${md(quotes[id].quote)}</q><!--/n-->` : `<!--n-->${cite(quotes[id])}<!--/n-->`;
  });
  for (const id of Object.keys(figures)) if (!shown.has(id)) fail(`figure ${id} is registered but never used`);
  for (const id of Object.keys(quotes)) if (!quoted.has(id)) fail(`quote ${id} is registered but never used`);

  // Numerals typed into the template must be names, never figures.
  const bare = page.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<!--n-->[\s\S]*?<!--\/n-->/g, ' ')
    .replace(/<meta name="viewport"[^>]*>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&[a-z0-9#]+;/gi, ' ').replace(/%%[A-Z]+%%/g, ' ')
    .replace(/\bSHA-512\b/g, ' ').replace(/\bML-DSA-65\b/g, ' ').replace(/\bGEN2_NOT_ADMITTED\b/g, ' ').replace(/\bGeneration-2\b/g, ' ').replace(/\b[Kk]ey \d\b/g, ' ').replace(/\b[Vv]erifier \d\b/g, ' ').replace(/\b[Dd]ay 0\b/g, ' ');
  for (const b of bare.match(/\S*\d\S*/g) || []) fail(`template: numeral "${b}" typed into the page; make it a figure`);

  const script = [...modules, ['app', app]].map(([name, source]) => wrap(name, source, fail)).join('\n');
  if (/<\/script/i.test(script)) fail('a script contains "</script"');
  const fontCss = fonts.map((f) => {
    if (sha512(f.bytes) !== f.sha512) fail(`font ${f.file}: SHA-512 of the decoded bytes differs from the registry`);
    return `@font-face{font-family:"${f.family}";src:url(data:font/woff2;base64,${f.bytes.toString('base64')}) format("woff2");font-weight:${f.weight};font-style:normal;font-display:swap}`;
  }).join('\n');
  const FILL = { FONTS: fontCss, STYLE: style.replace(/\r\n/g, '\n'), DATA: canonical, DIGEST: digest, SCRIPT: script, COMMIT: research.commit, REPO: `https://github.com/${research.repository}/tree/${research.commit}` };
  page = page.replace(/%%([A-Z]+)%%/g, (all, k) => { if (!(k in FILL)) { fail(`template: unknown placeholder ${k}`); return ''; } return FILL[k]; });

  if (/\{\{[^}]*\}\}/.test(page.replace(/<script[\s\S]*?<\/script>/g, ''))) fail('template: an unresolved placeholder');
  const bad = page.search(/[^\x09\x0a\x20-\x7e]/);
  if (bad >= 0) fail(`page is not printable ASCII near ${JSON.stringify(page.slice(Math.max(0, bad - 40), bad + 10))}`);
  for (const m of page.matchAll(/\s(src|srcset|poster|data)=["']([^"']+)["']/g)) if (!/^(data:|#)/.test(m[2])) fail(`page loads ${m[2]}`);
  for (const m of page.matchAll(/url\(([^)]+)\)/g)) if (!/^["']?data:/.test(m[1])) fail(`page loads ${m[1]}`);
  for (const m of page.matchAll(/<link\b[^>]*>/g)) if (m[0] !== '<link rel="icon" href="data:,">') fail(`page links ${m[0]}`);
  for (const m of page.matchAll(/@import\b[^;]*/g)) fail(`page imports ${m[0]}`);
  return { html: page, errors };
}

// ---------------------------------------------------------------- PROVENANCE.md, the evidence map
export function provenanceMd({ bundle, digest, agree, agreeAgain, aside }) {
  const { research, studies, vaults, later, figures, quotes, acts, rules, moments, gaps, cases, classes, files } = bundle;
  const word = wordsOf(classes);
  const actName = Object.fromEntries(acts.map((a) => [a.id, a.name]));
  const L = [];
  const row = (...c) => L.push(`| ${c.map((x) => String(x).replace(/\|/g, '\\|')).join(' | ')} |`);
  L.push('# Evidence map (generated)', '');
  L.push(`Generated by \`recovery/tools/build.mjs\` from \`recovery/claims/registry.mjs\` and the sealed records of ${research.repository} at commit \`${research.commit}\`, read from the research cache's Git objects. Do not edit by hand.`, '');
  L.push(`Data bundle (canonical text of \`dist/recovery-data.json\`, no final LF) SHA-512: \`${digest}\`.`, '');
  L.push('## Studies', '');
  row('Study', 'Pull request', 'Pull request head', 'Merged as', 'Vault commit studied', 'Evidence package identity (SHA-512)'); row('---', '---', '---', '---', '---', '---');
  for (const s of studies) row(s.title, `${research.repository}#${s.pr}`, `\`${s.head}\``, `\`${s.landed}\``, `\`${s.vault}\``, s.identity ? `\`${s.dir}\` \`${s.identity}\`` : 'none: a review of documents');
  L.push('', '## What each beat rests on', '', `A doorway is read from the sealed calls made in the situation named and at the second named, counted from the request. Cancel is read only from calls made with the same number of cancellations used. The stop at 0 s stands for the first minutes: for every call up to ${FIRST} s. At any other second without a call the doorway is not measured. The copy states which doorways it relies on, and the build refuses when the records differ.`, '');
  row('Moment', 'Beat', 'Situation', 'Open', 'Refused', 'Not measured', 'Calls the copy rests on', 'Quoted'); row('---', '---', '---', '---', '---', '---', '---', '---');
  for (const m of moments) for (const b of m.beats) {
    const by = (k) => Object.entries(b.doors).filter(([, v]) => v === k).map(([a]) => actName[a]).join('; ') || 'none';
    const s = b.state, x = situationOf(vaults[s.vault], { ...s, used: Number(s.used), request: s.request && { kind: s.request.kind, since: Number(s.request.since) } });
    row(m.name, b.answer, `${s.vault}: verifier ${x.verifier}; ${x.phase === 'none' ? 'no request' : `${x.kind} request, ${x.phase}, ${s.request.since} s`}; ${s.used} cancellation${s.used === '1' ? '' : 's'} used`, by('open'), by('refused'), by('unmeasured'), b.basis.map((r) => `\`${r}\``).join(' '), b.quotes.map((q) => `${quotes[q].file.replace('research/', '')}:${quotes[q].line}`).join(' '));
  }
  L.push('', '## What each act needs', '', 'The build reads the moments these words name, for each vault, and compares them with the second of every accepted call. The refused calls are those in which one required thing was missing or wrong.', '');
  row('Act', 'Needs', 'Accepted', 'Refused calls', 'Quoted'); row('---', '---', '---', '---', '---');
  for (const a of acts) row(a.name, `${a.needs} ${a.checks}`, a.when, a.tried.map((r) => `\`${r}\``).join(' '), Object.values(a.quotes).flat().map((q) => `${quotes[q].file.replace('research/', '')}:${quotes[q].line}`).join(' '));
  L.push('', '## How situations are written', '', '`answers.waiting.ordinary.left` reads: the verifier in place answers (or is `silent`); the request is waiting (or `open`, `expired`, or `none`, and then the next part is left out); it names a new key (`replacing`: a new key and a new verifier); the holder has a cancellation left (or they are `spent`).');
  for (const [id, v] of Object.entries(vaults)) {
    L.push('', `## Vault ${id}: every filled doorway`, '', `${v.name}, contract \`${v.contract}\`, closure \`${v.closure}\` of \`${v.plan}\`. ${Object.keys(v.calls).length} calls, apart from switching the test verifier. Each row is one act at one moment. An act missing at a moment was not measured then. In brackets, the seconds from the request to the call and, for a cancellation, how many had been used before it. The wall tells cancellations apart by that number too. A call marked * was tried on a copy of the vault that was then thrown away.`, '');
    row('Situation', 'Moment', 'Act', 'Recorded outcome', 'Calls'); row('---', '---', '---', '---', '---');
    const said = (c) => [c.since && `${c.since} s`, c.act === 'cancelRecovery' && `${c.used} used`].filter(Boolean).join(', ');
    for (const { key, since } of momentsOf(v)) for (const a of ACTS) {
      const calls = callsAt(v, key, since, a), outcome = calls.length ? v.cells[key][a].outcome : '';
      if (calls.length) row(`\`${key}\``, since === '' ? 'no request' : instant(v, since), actName[a], outcome === 'ACCEPT' ? 'accepted' : `refused as \`${outcome}\``, calls.map((i) => `\`${i}\`${v.calls[i].trial ? '*' : ''}${said(v.calls[i]) && ` (${said(v.calls[i])})`}`).join(' '));
    }
  }
  const newest = studies.find((s) => s.id === later.study);
  L.push('', '## What a later study adds', '', `${newest.title} (${research.repository}#${newest.pr}) ran the same two contracts in vaults of its own. Each call below was made to a vault built from the same contract file and born with the same settings as the vault named beside it, at a moment that this vault's run leaves dashed. The build compares files and settings, and refuses a call that contradicts a doorway or a rule. No doorway and no scene uses them. Under the dashed doorway the page writes "Accepted in another vault" or "Refused in another vault", or "Nobody holds key 1" where the key is lost and the act would need it. An earlier call that the lab sent again, unchanged and with nothing in it out of date, is not counted as properly made. Its row names the call it repeats, and the build refuses it if something in it was out of date. All other calls below were properly made. The second is counted from the request and is the call's own: a call up to ${FIRST} s after the request is named at the first stop of the wall, and every other only at its own second. A call marked * was tried on a copy of the vault that was then thrown away.`, '');
  row('Call', 'Beside', 'Situation', 'Moment', 'Act', 'Recorded outcome', 'Where'); row('---', '---', '---', '---', '---', '---', '---');
  for (const [ref, c] of Object.entries(later.calls)) row(`\`${ref}\`${c.trial ? '*' : ''}${c.again ? `, which is \`${c.again}\` sent again` : ''}`, c.of, `\`${c.key}\`; ${c.used} used${c.ended ? `; last request ${c.ended}` : ''}`, c.since === '' ? 'no request' : `${c.since} s`, actName[c.act], c.outcome === 'ACCEPT' ? 'accepted' : `refused as \`${c.outcome}\``, `\`${later.vaults[c.vault].plan}\` \`${c.plan}\` \`${later.vaults[c.vault].world}\` \`${c.world}\``);
  L.push('', `These ${agree.length} calls of the same vaults meet a doorway that the wall's own run had filled, and had the same outcome: ${agree.map((r) => `\`${r}\``).join(' ')}.`);
  L.push('', `So did these ${agreeAgain.length} earlier calls that were sent again with nothing in them out of date: ${agreeAgain.map((r) => `\`${r}\``).join(' ')}.`);
  L.push('', `Left out, with their properly made calls of the six acts, because these vaults allow no cancellation and the wall's allow ${figures['limit-w'].display}: ${aside.map((v) => `\`${v.id}\`: ${v.calls} calls.`).join(' ')}`);
  L.push('', '## What the documents say of moments nobody tried', '', 'A rule never fills a doorway. Where nothing was measured and a document speaks of the act, the page writes "The rules allow it" or "The rules refuse it" under the dashed outline, and quotes the sentence. With the key lost, "Nobody holds key 1" stands there in place of a rule that would let the holder act, and the sentence is still quoted. The build refuses a rule that any properly made call contradicts, a rule with a quotation that has none of the words "is", "are", "can", "cannot", "blocks" and "answers", a rule that lets an act through where the silent verifier would have to check a signature, and two rules for one situation. The second of these checks reads words and not their meaning: whether a sentence states its rule is for a reader to judge.', '');
  row('Vault', 'Act', 'Stage of the request', 'Where it matters', 'The rule', 'Source'); row('---', '---', '---', '---', '---', '---');
  for (const r of rules) row(r.vault, actName[r.act], r.when.phases.join(', '), [r.when.verifier && `verifier ${r.when.verifier}`, r.when.kind && `${r.when.kind} request`, r.when.count && `cancellations ${r.when.count}`].filter(Boolean).join('; ') || 'always', r.says, r.quotes.map((q) => `\`${quotes[q].file}:${quotes[q].line}\``).join(' '));
  L.push('', '## Situations the documentation review names as unmeasured', '');
  row('Vault', 'Act', 'Situation', 'Source'); row('---', '---', '---', '---');
  for (const g of gaps) row(g.vault, actName[g.act], `verifier ${g.when.verifier}; ${g.when.phases.join(' or ')}${g.when.kind ? `; ${g.when.kind} request` : ''}${g.when.ended ? `; after a request was ${g.when.ended}` : ''}${g.when.since ? `; at second ${g.when.since}, when it expires` : ''}`, `\`${quotes[g.quote].file}:${quotes[g.quote].line}\``);
  L.push('', '## Limits shown from other vaults of the second study', '');
  row('Shown as', 'Call', 'Recorded outcome', 'Where'); row('---', '---', '---', '---');
  for (const c of cases) for (const k of c.calls) row(c.title, `\`${k.vault}:${k.id}\``, k.outcome === 'ACCEPT' ? 'accepted' : `refused as \`${k.outcome}\``, `\`${k.plan}\` \`${k.world}\``);
  L.push('', '## Figures', '');
  row('Id', 'Shown', 'Kind', 'Source label', 'Source', 'Check'); row('---', '---', '---', '---', '---', '---');
  for (const [id, f] of Object.entries(figures)) row(id, f.display, word[f.class], f.labLabel, f.at.map((x) => `\`${x}\``).join('; '), `${f.form}(\`${f.raw}\`)`);
  L.push('', '## Quoted statements', '');
  row('Id', 'Source'); row('---', '---');
  for (const [id, q] of Object.entries(quotes)) row(id, `\`${q.file}:${q.line}\``);
  L.push('', '## Pinned research files (SHA-512)', '');
  row('File', 'SHA-512'); row('---', '---');
  for (const [rel, h] of Object.entries(files)) row(`\`${rel}\``, `\`${h}\``);
  return L.join('\n') + '\n';
}
