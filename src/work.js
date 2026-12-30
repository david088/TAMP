/* ===== UI-2: coding practice, external problem finder, interviews, coding review and the shared result components. Presentation only: every value comes from a stored record or the installed content; nothing here writes a record. ===== */
const LANG = { java: 'Java', c: 'C', cpp: 'C++' }, langOf = it => LANG[it.language] || LANG.java;
const MODE_TEXT = { learn: 'Learn \u00b7 untimed', guided: 'Guided \u00b7 aided', timed: 'Independent timed \u00b7 no aids', mock: 'Mock interview \u00b7 no aids' };
const modePill = (m, t) => h('span', { class: 'pill ' + (m === 'guided' ? 'st-drill' : ''), 'data-mode': m }, t || MODE_TEXT[m] || m);
/* C25-R1 (D25-02): the label of an existing attempt comes from its recorded aids, as aidClass() classifies them. The mode alone never shows that no aid was used. */
function attemptLabel(a) {
  const x = a.aids || {}, used = [x.aiAssist === true && 'AI assistance', x.externalDocs === true && 'external documentation'].filter(Boolean), known = ['hints', 'aiAssist', 'externalDocs'].every(k => typeof x[k] === 'boolean');
  if (a.mode === 'guided') return MODE_TEXT.guided + (used.length ? ': ' + used.join(', ') : '');
  if (x.hints === true) used.unshift('hints'); const base = a.mode === 'learn' ? MODE_TEXT.learn : a.mode === 'timed' ? 'Timed' : a.mode === 'mock' ? 'Mock interview' : a.mode;
  if (used.length) return base + ' \u00b7 aided: ' + used.join(', ') + (known ? '' : '; other aids not recorded');
  return a.mode === 'learn' ? base : known ? MODE_TEXT[a.mode] || a.mode : base + ' \u00b7 aid use not recorded';
}
/* Design sessions record the hints they gave, but never outside aids, so the label does not claim that none were used. */
const dsLabel = a => { const m = a.bind.mode, t = m === 'timed' ? 'Timed' : 'Mock interview'; return m === 'guided' ? MODE_TEXT.guided : m !== 'timed' && m !== 'mock' ? MODE_TEXT[m] || m : t + ((a.reveals || []).some(e => e && e.k === 'hint') ? ' \u00b7 aided: hints' : ' \u00b7 outside aids not recorded'); };
const isIndependent = m => m === 'timed' || m === 'mock';
/* a page whose content arrives after a read: the title takes focus once, unless the reader has already moved on */
function titleReady() { const t = view().querySelector('h1'); byId('appTitle').hidden = !!t; if (t && document.activeElement === document.body) { t.tabIndex = -1; t.focus({ preventScroll: true }); } }

/* ---------- P12: coding practice, two lanes with their own filters ---------- */
const TAMP_F = () => ({ q: '', mode: '', lang: '', diff: '' }), EXT_F = () => ({ q: '', area: '', topic: '', limit: 40 });
UI.prac = { lane: 'tamp', tamp: TAMP_F(), external: EXT_F() };
function goPractice(lane, f) { UI.prac.lane = lane; if (f) UI.prac[lane] = { ...(lane === 'tamp' ? TAMP_F() : EXT_F()), ...f }; setPage('practice'); }
/* display-only identity: LeetCode by problem slug, any other provider by its exact address, never by title */
function externalId(item) {
  const src = item && item.source; if (!src || item.type !== 'coding' || src.kind !== 'canonical-link' || typeof src.url !== 'string') return null; const url = src.url.trim();
  const m = /^https:\/\/(?:www\.)?leetcode\.com\/problems\/([a-z0-9-]+)(?:[/?#].*)?$/i.exec(url); if (m) { const slug = m[1].toLowerCase(); return { key: 'leetcode:' + slug, slug, provider: 'LeetCode', url: 'https://leetcode.com/problems/' + slug + '/' }; }
  return /^https:\/\/[a-z0-9.-]+(?::\d+)?(?:[/?#]\S*)?$/i.test(url) ? { key: 'url:' + url, slug: '', provider: url.split('/')[2], url } : null;
}
function externalCatalogue(items, nodes) {
  const by = new Map(), at = new Map(); for (const n of nodes) for (const id of n.resources) (at.get(id) || at.set(id, []).get(id)).push(n);
  for (const it of items) { const x = externalId(it); if (!x) continue; const row = by.get(x.key) || { ...x, title: it.title, difficulty: it.difficulty, ids: [], topics: [] }; row.ids.push(it.id); for (const n of at.get(it.id) || []) if (!row.topics.includes(n)) row.topics.push(n); by.set(x.key, row); }
  return [...by.values()].sort((a, b) => a.title.localeCompare(b.title) || a.key.localeCompare(b.key));
}
const externalRows = () => externalCatalogue([...S.items.values()].map(s => itemOf(s.item.id)).filter(Boolean), S.tree ? S.tree.nodes : []);
function externalHit(x, f) {
  if (f.topic && !x.topics.some(n => n.id === f.topic)) return false; if (f.area && !x.topics.some(n => areaOf(n.id) === f.area)) return false;
  const hay = [x.title, x.slug, x.provider, ...x.topics.flatMap(n => [n.id, n.title, AREA_NAME[areaOf(n.id)] || '', ...n.skills, ...n.skills.map(human)])].join(' \n').toLowerCase(); return words(f.q).every(w => hay.includes(w));
}
const pick = (id, label, f, key, opts, draw) => h('label', { for: id }, label, h('select', { id, onchange: e => { f[key] = e.target.value; draw(key); } }, opts.map(([v, t]) => h('option', { value: v, selected: f[key] === v }, t))));
const search = (id, label, hint, f, draw) => h('label', { class: 'searchfield', for: id }, label, h('input', { id, type: 'search', value: f.q, placeholder: hint, oninput: e => { f.q = e.target.value; draw('q'); } }));
const noMatch = (text, id, clear) => h('div', { class: 'empty', id }, h('h2', {}, text), h('p', { class: 'quiet' }, 'Try another word, or clear the filters.'), btn('Clear filters', clear));
function pPractice(root) {
  const P = UI.prac, own = practiceItems(), ext = externalRows(), lane = (id, label, n) => btn(`${label} \u00b7 ${n}`, () => { P.lane = id; render(); const b = byId('lane-' + id); if (b) b.focus(); }, P.lane === id ? 'primary' : '', { id: 'lane-' + id, 'aria-pressed': String(P.lane === id) });
  root.append(pageHead('Coding practice', 'Work on Tamp\u2019s own exercises, or find a problem on another site.', null, [btn('Interviews', () => setPage('interviews'))]), h('div', { class: 'lanes' }, h('div', { class: 'practice-lanes', role: 'group', 'aria-label': 'Where to practice' }, lane('tamp', 'Tamp exercises', own.length), lane('external', 'External problems', ext.length)),
    h('p', { class: 'quiet' }, 'Looking for the weekly blind question? ', h('button', { type: 'button', class: 'lnk', onclick: () => setPage('interviews') }, 'Open Interviews'), '.')));
  (P.lane === 'external' ? externalLane : tampLane)(root, P.lane === 'external' ? ext : own);
}
function tampLane(root, all) {
  const f = UI.prac.tamp, list = h('div', { id: 'tampList' }), count = h('p', { class: 'countline', role: 'status', id: 'tampCount' }), owner = new Map(); if (S.tree) for (const n of S.tree.nodes) for (const id of n.drillIds) if (!owner.has(id)) owner.set(id, n);
  const start = (it, m, label, cls) => it.modes.includes(m) ? btn(label, e => begin(it.id, m, e.currentTarget), cls, { 'data-pg': 'begin', 'data-start': m, 'aria-label': `${label}: ${it.title}` }) : null;
  const rows = heldLast(all.map(x => x.itemId)).map(id => {
    const it = S.items.get(id).item, tn = owner.get(id), att = attemptsFor(id), rv = S.reviews.find(r => r.questionRef.itemId === id), lim = limitFor(it, 'timed') / 60, seen = att.length ? `attempted ${att.length}\u00d7` : recorded(id) ? 'opened before, then abandoned' : 'no prior recorded attempt';
    return { it, hay: [it.title, tn ? tn.title : '', ...it.skills, ...it.skills.map(human), langOf(it), it.language || 'java', it.difficulty].join(' \n').toLowerCase(), el: h('div', { class: 'listrow exercise', 'data-ex': id }, h('div', { class: 'lead' }, h('h3', {}, it.title), h('p', { class: 'item-subtitle' }, tn ? [topicBtn(tn, 'lnk'), ' \u00b7 '] : null, `${langOf(it)} \u00b7 ${it.difficulty}`, it.skills.length ? ' \u00b7 skills: ' + it.skills.map(human).join(', ') : ''), h('div', { class: 'statusline' }, pill(seen), verBadge(it), rv ? h('button', { type: 'button', class: 'lnk small-text', 'data-last': rv.id, onclick: () => setPage('review', rv.id) }, 'Last result: ' + codingOutcome(rv).title) : null), isHeld(id) ? h('p', { class: 'small-text', 'data-held': id }, 'Held for timed practice later. If you start it now, it can\u2019t be used as an unseen question.') : null),
      h('div', { class: 'actions' }, start(it, 'learn', 'Learn (untimed)'), start(it, 'guided', 'Guided (aided)', 'primary'), start(it, 'timed', `Timed, no aids (${lim} min)`, it.modes.includes('guided') ? '' : 'primary'))) };
  });
  const draw = () => { const q = words(f.q), hit = rows.filter(r => (!f.mode || r.it.modes.includes(f.mode)) && (!f.lang || (r.it.language || 'java') === f.lang) && (!f.diff || r.it.difficulty === f.diff) && q.every(w => r.hay.includes(w)));
    count.textContent = `${hit.length} of ${rows.length} Tamp exercises`; list.replaceChildren(hit.length ? h('div', { class: 'listpanel' }, hit.map(r => r.el)) : noMatch('No exercise matches', 'tampNone', clear)); syncPend(); };
  const clear = () => { UI.prac.tamp = TAMP_F(); render(); const e = byId('tampQ'); if (e) e.focus(); };
  root.append(h('div', { class: 'flow' }, head('Tamp exercises', 'You write and submit the answer here. Learn and guided work is practice; only timed work without aids counts as independent. A timer never submits for you. Mock mode is not available for coding.'),
    h('div', { class: 'filterbar', role: 'search' }, search('tampQ', 'Search exercises', 'e.g. window, relay, C', f, draw), pick('tampM', 'Mode', f, 'mode', [['', 'All modes'], ['learn', 'Learn'], ['guided', 'Guided'], ['timed', 'Independent timed']], draw), pick('tampL', 'Language', f, 'lang', [['', 'All languages'], ...Object.entries(LANG)], draw), pick('tampD', 'Difficulty', f, 'diff', [['', 'All difficulties'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']], draw), btn('Clear filters', clear, '', { id: 'tampClear' })), h('div', {}, count, list)));
  draw();
}
function externalLane(root, all) {
  const f = UI.prac.external, list = h('div', { id: 'extList' }), count = h('p', { class: 'countline', role: 'status', id: 'extCount', tabindex: '-1' }), placed = new Set(all.flatMap(x => x.topics)), nodes = [...placed].sort((a, b) => a.title.localeCompare(b.title)), areas = AREAS.filter(a => nodes.some(n => areaOf(n.id) === a));
  const row = x => h('div', { class: 'listrow external', 'data-ext': x.key }, h('div', { class: 'lead' }, h('h3', {}, x.title), h('p', { class: 'item-subtitle' }, [x.provider, x.difficulty, 'link only'].filter(Boolean).join(' \u00b7 ')), x.topics.length ? h('div', { class: 'relation-links', 'aria-label': 'Study topics' }, x.topics.map(n => topicBtn(n))) : null), h('div', { class: 'actions' }, h('a', { class: 'btn', href: x.url, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Open ${x.title} on ${x.provider} (new tab)` }, `Open on ${x.provider}`, h('span', { 'aria-hidden': 'true' }, ' \u2197'))));
  const topics = () => pick('extT', 'Study topic', f, 'topic', [['', 'All topics'], ...nodes.filter(n => !f.area || areaOf(n.id) === f.area).map(n => [n.id, n.title])], draw);
  const draw = key => {
    if (key) f.limit = 40; if (key === 'area') { if (f.topic && f.area && areaOf(f.topic) !== f.area) f.topic = ''; byId('extT').parentNode.replaceWith(topics()); }
    const hit = all.filter(x => externalHit(x, f)), shown = hit.slice(0, f.limit), left = hit.length - shown.length; count.textContent = hit.length ? `Showing ${shown.length} of ${hit.length} matching \u00b7 ${all.length} external problems` : `0 of ${all.length} external problems`;
    list.replaceChildren(...(hit.length ? [h('div', { class: 'listpanel' }, shown.map(row)), left ? h('div', { class: 'more' }, btn(`Show ${Math.min(40, left)} more`, () => { const n = shown.length; f.limit += 40; draw(); const a = list.querySelectorAll('.external a')[n]; if (a) a.focus({ preventScroll: true }); }, '', { id: 'extMore' })) : null].filter(Boolean) : [noMatch('No external problem matches', 'extNone', clear)]));
  };
  const clear = () => { UI.prac.external = EXT_F(); render(); const e = byId('extQ'); if (e) e.focus(); };
  root.append(h('div', { class: 'flow' }, head('External problems'), h('p', { class: 'note', id: 'extNote' }, 'You solve these on the other site, with its editor and judge. Opening a link is not an attempt: Tamp records nothing, grades nothing and counts nothing toward your progress.'),
    h('div', { class: 'filterbar three', role: 'search' }, search('extQ', 'Search problems', 'Problem, topic or skill', f, draw), areas.length ? pick('extA', 'Area', f, 'area', [['', 'All areas'], ...areas.map(a => [a, AREA_NAME[a]])], draw) : null, topics(), btn('Clear filters', clear, '', { id: 'extClear' })), h('div', {}, count, list)));
  draw();
}

/* ---------- P13: workspace parts ---------- */
function attemptHead(att, it, blind) {
  return pageHead(blind ? 'Mixed assessment question' : it.title, null, blind || att.mode === 'mock' ? [['Interviews', () => setPage('interviews')]] : [['Coding practice', () => setPage('practice')]], [modePill(att.mode, attemptLabel(att))]);
}
function questionPane(att, it, blind) {
  const tc = isSystems(it) && it.toolchain;
  return h('div', { class: 'panel flow ws-question' }, blind ? null : h('div', { class: 'statusline' }, pill(langOf(it)), pill(it.difficulty), verBadge(it)), h('h2', {}, 'Problem'), h('p', { class: 'prompt' }, it.prompt), blind ? h('p', { class: 'small-text' }, 'Title, topic, tags and difficulty are hidden until you submit. Starter code and the prompt are shown as authored.') : null,
    tc ? h('div', { id: 'toolchainBox', class: 'flow ws-part' }, h('h3', {}, 'Toolchain'), h('p', { class: 'quiet' }, `Standard ${tc.standard} \u00b7 compilers ${tc.compilers.join(', ')} \u00b7 sanitizer coverage across builds: ${tc.sanitizers.join(', ') || 'none'}. QA\u2019s reference runs are not your run. This app never runs code.`), h('p', { class: 'quiet' }, 'Example build command (plain text; copy it into your own terminal):'), h('div', { class: 'codebox' }, h('pre', { id: 'buildCmd', tabindex: '0' }, tc.build))) : null,
    att.mode === 'guided' ? guidePanel(att.questionRef.itemId, it) : null);
}

/* ---------- shared result components (P14, P18). A criterion that was answered wrongly and one with no evidence are never shown alike. ---------- */
function critState(c) {
  if (c.status === 'assessed') return c.score >= 3 ? ['met', 'Met', '\u2713'] : c.score === 2 ? ['part', 'Partly met', '~'] : ['unmet', 'Not met', '\u2715'];
  return c.status === 'not_demonstrated' ? ['miss', 'No evidence given', '\u25cb'] : c.status === 'not_applicable' ? ['na', 'Not applicable', '\u2013'] : c.status === 'abstained' ? ['na', 'Reviewer could not judge', '\u2013'] : ['na', 'Not assessed', '\u2013'];
}
const stateTag = c => { const [k, t, i] = critState(c); return h('span', { class: 'cstate c-' + k, 'data-cs': k }, h('span', { 'aria-hidden': 'true' }, i + ' '), t); };
const tally = cs => { const n = k => cs.filter(c => critState(c)[0] === k).length; return { met: n('met'), part: n('part'), unmet: n('unmet'), miss: n('miss'), na: n('na') }; };
function tallyLine(cs) { const t = tally(cs); return h('div', { class: 'statusline tally' }, [['met', 'met'], ['part', 'partly met'], ['unmet', 'not met'], ['miss', 'with no evidence given'], ['na', 'not assessed']].filter(([k]) => t[k]).map(([k, w]) => h('span', { class: 'cstate c-' + k }, `${t[k]} ${w}`))); }
function critRow(c, o) { /* o: name, weight (0..1), why, evidence [nodes], open */
  return h('div', { class: 'criterion', 'data-c': c.id }, h('div', { class: 'crit-top' }, h('div', {}, h('h3', {}, o.name), h('p', { class: 'small-text' }, [o.weight ? 'Weight ' + Math.round(o.weight * 100) + '%' : null, 'reviewer confidence: ' + c.confidence].filter(Boolean).join(' \u00b7 '))), h('div', { class: 'crit-status' }, c.status === 'assessed' ? h('span', { class: 'score' }, h('b', {}, c.score), ' / 4') : null, stateTag(c))),
    h('p', {}, o.why), o.evidence && o.evidence.length ? h('details', {}, h('summary', {}, c.status === 'not_demonstrated' ? 'What was expected' : 'Supporting evidence'), h('div', { class: 'details-body' }, o.evidence)) : null);
}
const evBox = (label, text, code) => h('div', { class: 'evidence' }, h('strong', {}, label), h(code ? 'code' : 'p', {}, text));
const squash = s => String(s || '').replace(/\s+/g, '');
/* The run exactly as recorded: the counts come from the line the app wrote into the stored submission; the source is always named. */
function runFacts(rv, sub) {
  const log = sub && sub.id === rv.submissionId && sub.execution && sub.execution.log || '', [l1, l2 = ''] = log.split('\n'), m = /^\[counts: planned (\d+), passed (\d+), failed (\d+), not run (\d+)/.exec(l1), c = m ? { planned: +m[1], passed: +m[2], failed: +m[3], unrun: +m[4] } : {}, result = rv.executionResult;
  const word = { passed: 'passed', failed: 'failed', partial: 'incomplete' }[result] || 'not known', src = execLabel(rv.executionProvenance), finding = /^\[env: .*; finding reported;/.test(l2);
  const q = rv.questionRef && pinned(rv.questionRef), sys = !!q && isSystems(q.item); /* only a systems run can be recorded as failed with no failing test */
  return { ...c, result, finding, sys, text: rv.executionProvenance === 'absent' ? 'No run recorded.' : src.charAt(0).toUpperCase() + src.slice(1) + '. ' + (m ? `${c.passed} passed, ${c.failed} failed, ${c.unrun} not run of ${c.planned} planned` + (finding ? '; a tool reported a defect' : '') + '. ' : '') + `Recorded result: ${word}.` };
}
/* The headline states what this attempt showed. It is derived only from the stored criterion states, the reported test result and whether any code beyond the starter was submitted. */
function codingOutcome(rv, sub, it) {
  const c = rv.criteria.find(x => x.id === 'correctness') || rv.criteria[0], rest = rv.criteria.filter(x => x !== c), short = rest.filter(x => ['part', 'unmet', 'miss'].includes(critState(x)[0])).length, run = runFacts(rv, sub);
  if (sub && it && (!squash(sub.code) || squash(sub.code) === squash(it.starterCode)) && critState(c)[0] !== 'met') return { k: 'unmet', title: 'Implementation not completed', why: squash(sub.code) ? 'You submitted the starter code unchanged.' : 'No code was submitted.' };
  const k = critState(c)[0];
  if (k === 'miss') return { k, title: 'No solution shown', why: 'The reviewer found nothing to assess for the main criterion.' };
  if (k === 'na') return { k, title: 'Solution not assessed', why: 'The main criterion has no assessment in this review.' };
  if (k === 'unmet') return { k, title: 'Core task not solved', why: 'The reviewer found that the submitted solution does not meet the main requirement.' };
  if (k === 'part') return { k, title: 'Partly working solution', why: 'The main idea is there, but the reviewer found a material gap.' };
  /* C25-R1 (D25-01): a failed run and an unfinished run are different facts */
  if (run.result === 'failed') return run.failed ? { k: 'part', title: 'Solution still failing tests', why: `The reviewer accepted the approach, but your run recorded ${plural(run.failed, 'failing test')}.` } : !run.planned && !run.sys ? { k: 'part', title: 'Solution still failing tests', why: 'The reviewer accepted the approach, but your run recorded failing tests.' } : run.finding ? { k: 'part', title: 'Approach accepted, but a defect was reported', why: 'No test failed, but your run recorded a defect found by a tool.' } : { k: 'part', title: 'Approach accepted, but the run failed', why: 'The reviewer accepted the approach, but the run on record is marked as failed.' };
  if (run.result === 'partial') return { k: 'part', title: 'Approach accepted, testing incomplete', why: run.unrun ? `The reviewer accepted the approach. No test that ran failed, but ${run.unrun} of ${run.planned} planned tests ${run.unrun === 1 ? 'was' : 'were'} not run.` : run.planned ? 'The reviewer accepted the approach and every planned test passed, but not every required build was run.' : 'The reviewer accepted the approach, but the run on record did not finish everything planned.' };
  return short ? { k: 'part', title: 'Core task solved, with gaps elsewhere', why: `${plural(short, 'other criterion').replace('criterions', 'criteria')} still ${short === 1 ? 'needs' : 'need'} work or evidence.` } : { k, title: 'Solved, with the main skills shown', why: 'Every assessed criterion was met on this attempt.' };
}
const resultHero = (o, ...kids) => h('section', { class: 'resulthero r-' + o.k, id: o.id || null }, h('p', { class: 'eyebrow' }, 'This attempt'), h('h2', { class: 'outcome' }, o.title), ...kids);

/* ---------- P14: coding review ---------- */
function pReview(root) {
  const rv = S.reviews.find(r => r.id === S.arg); if (!rv) { root.append(pageHead('Review not found', 'This review is not in your readable records.', [['Coding practice', () => setPage('practice')]]), h('div', {}, btn('Progress & history', () => setPage('history')))); return; }
  const it = (pinned(rv.questionRef) || { item: { title: LOST_Q, skills: [] } }).item, rub = S.allRubrics.get(`${rv.rubricRef.rubricId}@v${rv.rubricRef.rubricVersion}`).rubric, vd = rv.verdictDetail, at = S.attempts.find(a => a.id === rv.attemptId), ind = !!at && isIndependent(at.mode), def = id => rub.criteria.find(x => x.id === id) || {};
  const order = rub.criteria.map(c => c.id), cs = [...rv.criteria].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)), nameOf = c => def(c.id).name || c.id, inState = (...k) => cs.filter(c => k.includes(critState(c)[0]));
  const o = codingOutcome(rv), why = h('p', { id: 'rvWhy' }, o.why), hero = resultHero({ ...o, id: 'rvHero' }, why, tallyLine(cs), h('p', {}, h('strong', {}, 'Main risk: '), rv.highestRisk), h('p', { id: 'rvRun' }, h('strong', {}, 'Test run: '), h('span', {}, runFacts(rv).text)),
    ind ? h('p', { class: 'qual', id: 'rvQual' }, h('strong', {}, 'Provisional interview verdict: '), vtext(rv.verdict) + (vd.insufficient ? ' (not enough assessed evidence)' : '') + '. The grader is uncalibrated, so this is not a readiness score.' + ({ aided: ' Aids were recorded, so it is not independent evidence.', unaided: '' }[aidClass({ status: 'graded', rv, aids: at.aids, mode: at.mode })] ?? ' Aid use was not recorded, so it is not shown to be independent.')) : h('p', { class: 'qual' }, 'Provisional practice feedback from an uncalibrated grader. It is not a readiness score.'));
  root.append(pageHead(it.title, at ? 'Coding feedback for your ' + fmtDate(at.startedAt) + ' attempt.' : 'Coding feedback.', [['Coding practice', () => setPage('practice')], ['Progress & history', () => setPage('history')]], [at ? modePill(at.mode, attemptLabel(at)) : pill('mode not recorded')]));
  const evidence = c => (c.evidence || []).map(e => e.kind === 'quote' ? evBox('From your explanation', '\u201c' + e.text + '\u201d') : e.kind === 'code-lines' ? evBox(`Your code, lines ${e.start}\u2013${e.end}`, e.excerpt, true) : e.kind === 'run-log' ? evBox(`Run log (${execLabel(rv.executionProvenance)})`, e.excerpt, true) : evBox('Not found in your answer', `${e.expected} (asked in ${e.promptRef})`));
  const left = h('div', { class: 'flow' }, hero, h('section', { class: 'flow', id: 'rvCriteria' }, head('Skill by skill', 'Not met means the answer was judged wrong or too weak. No evidence given means it was not in your answer, so it could not be judged.'), h('div', { class: 'listpanel' }, cs.map(c => critRow(c, { name: nameOf(c), weight: def(c.id).weight, why: c.rationale, evidence: evidence(c) })))));
  const wrong = inState('unmet', 'part'), miss = inState('miss'), of = c => rv.weaknesses.filter(w => w.criterionId === c.id), li = c => h('li', {}, h('strong', {}, nameOf(c)), ...of(c).map(w => h('span', { class: 'small-text wk-line' }, `${wkName(w)} \u00b7 severity ${w.severity}`))), other = rv.weaknesses.filter(w => ![...wrong, ...miss].some(c => c.id === w.criterionId));
  const missText = c => ((c.evidence || []).find(e => e.expected) || {}).expected;
  const groups = new Map(); for (const w of rv.weaknesses) { const x = codingNext({ skill: w.skill, cause: w.cause, itemId: rv.questionRef.itemId }), k = JSON.stringify([x.study.map(n => n.id), x.next, x.listed]); (groups.get(k) || groups.set(k, []).get(k)).push(w); }
  const queued = S.weaknesses.filter(w => w.history.some(x => x.reviewId === rv.id));
  const right = h('div', { class: 'flow' },
    h('section', { class: 'panel flow', id: 'rvGood' }, h('h2', {}, 'What went well'), rv.strengths.length ? h('ul', { class: 'ticks' }, rv.strengths.map(s => h('li', {}, s))) : h('p', { class: 'quiet' }, 'The review recorded no strengths.')),
    h('section', { class: 'panel flow', id: 'rvWrong' }, h('h2', {}, 'What to correct'), wrong.length || other.length ? h('ul', { class: 'plainlist' }, wrong.map(li), other.map(w => h('li', {}, h('strong', {}, def(w.criterionId).name || w.criterionId), h('span', { class: 'small-text wk-line' }, `${wkName(w)} \u00b7 severity ${w.severity}`)))) : h('p', { class: 'quiet' }, 'The reviewer found nothing incorrect in what you submitted.'),
      miss.length ? h('div', { id: 'rvMissing', class: 'flow ws-part' }, h('h3', {}, 'Missing from your answer'), h('p', { class: 'small-text' }, 'These were not judged wrong. There was nothing to judge.'), h('ul', { class: 'plainlist' }, miss.map(c => { const e = li(c), t = missText(c); if (t) e.append(h('span', { class: 'small-text wk-line' }, 'Expected: ' + t)); return e; }))) : null),
    h('section', { class: 'panel flow', id: 'rvNext' }, h('h2', {}, 'What to do next'), h('p', {}, rv.nextDrill), [...groups.values()].map(ws => h('div', { class: 'ws-part' }, h('p', { class: 'small-text' }, 'For ' + ws.map(wkName).join(' and ')), nextStep({ skill: ws[0].skill, cause: ws[0].cause, itemId: rv.questionRef.itemId }))),
      queued.length ? h('div', { class: 'ws-part flow', id: 'rvQueue' }, h('h3', {}, 'Queued for rehearsal'), h('ul', { class: 'plainlist' }, queued.map(w => h('li', { class: 'small-text' }, `${wkName(w)} \u00b7 due ${w.dueDate || 'n/a'} \u00b7 ${w.status}${w.improvement === 'provisional' ? ' \u00b7 provisionally improving, verified clearance pending' : ''}`))), h('div', {}, btn('Open Weaknesses', () => setPage('queue'), 'small'))) : null, h('div', { class: 'page-actions ws-part' }, btn('Next exercise', () => goPractice('tamp'), 'primary'), btn('History', () => setPage('history')))));
  const ans = h('section', { id: 'rvAnswer', class: 'panel flow answer' }, h('h2', {}, 'Your answer'), h('p', { class: 'quiet', id: 'rvAnsWait', role: 'status' }, 'Loading your saved answer\u2026'));
  const row = (k, v) => [h('dt', {}, k), h('dd', {}, v)];
  const record = h('details', { id: 'rvRecord', class: 'panel' }, h('summary', {}, 'Assessment details and stored verdict'), h('div', { class: 'details-body' }, h('dl', { class: 'facts' }, row('Stored verdict', vtext(rv.verdict) + ' (provisional)'), row('Weighted mean', vd.insufficient ? 'Not enough assessed evidence to give a verdict' : String(vd.mean)), row('Verdict before caps', vd.preCap ? vtext(vd.preCap) : 'none'), row('Caps applied', vd.capsApplied.length ? vd.capsApplied.map(c => `${c.id} (max ${vtext(c.maxVerdict)})`).join(', ') : 'none'),
    row('Execution', execLabel(rv.executionProvenance) + (rv.executionProvenance === 'self-reported' ? ', result ' + rv.executionResult : '')), row('Rubric', `${rv.rubricRef.rubricId} v${rv.rubricRef.rubricVersion}`), row('AI model', `tier requested: ${rv.modelRequested.tier}; model ${rv.modelReported || 'not reported'}`), row('Calibration', rv.calibrationStatus || 'not recorded'), row('Mode', at ? at.mode : 'not recorded'), at && at.aids ? row('Aids recorded', Object.entries(at.aids).filter(([, v]) => v).map(([k]) => human(k.replace(/[A-Z]/g, m => '-' + m.toLowerCase()))).join(', ') || 'none') : null, row('Reviewed', fmtDate(rv.createdAt)), row('Review', rv.id)),
    h('h3', {}, 'Stored criterion values'), h('div', { class: 'table-wrap' }, h('table', { class: 'data-table', id: 'rvTable' }, h('thead', {}, h('tr', {}, ['Criterion', 'Status', 'Score', 'Confidence', 'Weight'].map(x => h('th', { scope: 'col' }, x)))), h('tbody', {}, cs.map(c => h('tr', {}, h('th', { scope: 'row' }, nameOf(c)), h('td', {}, c.status.replace(/_/g, ' ')), h('td', {}, c.score == null ? 'none' : c.score + ' of 4'), h('td', {}, c.confidence), h('td', {}, def(c.id).weight ? Math.round(def(c.id).weight * 1000) / 10 + '%' : 'none'))))))));
  right.classList.add('side'); root.append(h('div', { class: 'result-grid' }, left, right, h('div', { class: 'flow tail' }, ans, record)));
  const say1 = t => { const w = byId('rvAnsWait'); if (w) w.textContent = t; };
  if (!at) { say1('The attempt behind this review is not in your readable records.'); return; }
  readSubs(at.id).then(subs => { if (!ans.isConnected) return; const s = subs.find(x => x.id === rv.submissionId); if (!s) return say1('Your saved answer for this review was not found. Nothing was changed.');
    byId('rvRun').lastChild.textContent = runFacts(rv, s).text; const o2 = codingOutcome(rv, s, it); if (o2.title !== o.title || o2.why !== o.why) { hero.querySelector('.outcome').textContent = o2.title; why.textContent = o2.why; hero.className = 'resulthero r-' + o2.k; }
    byId('rvAnsWait').remove(); ans.append(answerDetails(s, it, false), solutionBox(at, s)); }).catch(x => say1('Your saved answer could not be read just now: ' + x.message + '. Nothing was changed.'));
}
function answerDetails(s, it, open) { return h('details', { id: 'subAnswer', open }, h('summary', {}, 'Your submitted answer (read-only)'), h('div', { class: 'details-body' }, h('h3', {}, 'Code'), s.code ? h('div', { class: 'codebox' }, h('div', { class: 'codehead' }, langOf(it)), h('pre', { 'data-sub': s.id, tabindex: '0' }, s.code)) : h('p', { class: 'quiet' }, 'No code was submitted.'), h('h3', {}, 'Explanation'), h('p', { class: 'prompt', 'data-sub': s.id }, s.answer || '(no explanation)'))); }

/* ---------- P15: interviews ---------- */
function pInterviews(root) {
  const seq = renderSeq, open = S.attempts.filter(a => a.status === 'in_progress'), sub = S.attempts.filter(a => a.status === 'submitted'), design = () => { S.dsAtt = null; setPage('design'); };
  root.append(pageHead('Interviews', 'Independent timed work and staged design interviews. Nothing here awards credit or claims readiness.'));
  root.append(h('section', { class: 'panel flow', id: 'ivLearn' }, head('Learn first', 'Study the area before you test it.'), h('div', { class: 'page-actions' }, ['Data Structures', 'Algorithms', 'System Design'].map(a => btn(AREA_NAME[a], () => goArea(a))), btn('Roadmap', () => setPage('roadmap')))));
  const rows = h('div', { class: 'listpanel', id: 'ivRows' }), wait = h('p', { class: 'quiet', role: 'status', id: 'ivWait' }, 'Reading your design interviews\u2026'), openBtn = (a, label) => btn(label, e => openAttempt(a.id, e.currentTarget), 'small', { 'data-pg': 'openatt' });
  for (const a of open) { const it = itemTitleOf(a), bl = S.blind && S.blind.has(a.id); rows.append(rowItem(bl ? 'Mixed question in progress' : it ? it.title : 'Attempt', 'Coding \u00b7 ' + attemptLabel(a) + ' \u00b7 in progress', openBtn(a, 'Resume'))); }
  for (const a of sub) { const it = itemTitleOf(a); rows.append(rowItem(it ? it.title : 'Attempt', 'Coding \u00b7 ' + attemptLabel(a) + ' \u00b7 submitted, not graded yet', openBtn(a, 'Open'))); }
  root.append(h('section', { class: 'flow', id: 'ivResume' }, head('Continue your work'), rows, wait)); rows.hidden = !rows.children.length;
  list('attempts').then(all => { if (seq !== renderSeq) return; const mine = all.filter(isDA).filter(a => a.status === 'in_progress' || a.status === 'submitted').sort((a, b) => b.id.localeCompare(a.id));
    for (const a of mine) rows.append(rowItem((pinned(a.bind) || { item: { title: LOST_Q } }).item.title, 'System design \u00b7 ' + dsLabel(a) + ' \u00b7 ' + (a.status === 'in_progress' ? 'in progress' : 'submitted, not graded yet'), btn(a.status === 'in_progress' ? 'Resume' : 'Open', () => { S.dsAtt = a.id; setPage('design'); }, 'small', { 'data-ds': a.id }))); rows.hidden = !rows.children.length; if (rows.children.length) wait.remove(); else wait.textContent = 'Nothing is in progress or waiting for grading.'; }, e => { if (seq === renderSeq) wait.textContent = 'Your design interviews could not be read just now: ' + e.message; });
  root.append(h('div', { class: 'balanced', id: 'ivSupported' }, h('section', { class: 'panel flow tile' }, h('h2', {}, 'Independent coding'), h('p', {}, 'Timed coding questions with no hints and no aids. Topics and titles are shown. Graded only when you ask.'), h('div', {}, btn('Find timed practice', () => goPractice('tamp', { mode: 'timed' }), 'primary', { id: 'bTimed' }))), mixedCard(),
    h('section', { class: 'panel flow tile', id: 'ivPilot' }, h('h2', {}, 'System design interviews'), h('p', {}, 'Seven stages: scope, estimates, interfaces, architecture, a deep dive, changes and an incident. Guided or independent.'), h('details', {}, h('summary', {}, 'What AI grading covers'), h('p', { class: 'quiet' }, 'Grading is a restricted pilot for the two pilot interviews. Each request, including a retry, needs its own confirmation, up to 3 requests. Reviews are provisional and give no credit. Nothing is graded automatically.')), h('div', {}, btn('Choose an interview', design, 'primary', { id: 'bDesign' }))),
    h('section', { class: 'panel flow tile', id: 'ivSoon' }, h('h2', {}, 'Not available yet'), h('p', { class: 'quiet' }, 'Nothing below records progress or credit.'), h('ul', { class: 'plainlist' }, ['Mock coding interviews', 'Free-form interviewing', 'Behavioral interviews', 'Python, SQL and Kafka interview tracks', 'Multi-file and repository exercises'].map(t => h('li', {}, t))))));
  const ev = evAttempts(a => isIndependent(a.mode)).slice(0, 20);
  root.append(h('section', { class: 'flow', id: 'ivRecord' }, head('Your timed attempts', 'What each graded attempt showed, including failures. This is not interview readiness.'), ev.length ? h('div', { class: 'listpanel' }, ev.map(x => rowItem(x.item.title, [aidClass(x), x.rv ? 'provisional verdict: ' + vtext(x.rv.verdict) : 'not graded', x.execution ? 'execution: ' + execLabel(x.execution.provenance) + (x.execution.provenance === 'absent' ? '' : ', ' + x.execution.result) : null].filter(Boolean).join(' \u00b7 '), x.rv ? btn('Open result', () => setPage('review', x.rv.id), 'small') : null, x.rv ? h('p', { class: 'small-text' }, codingOutcome(x.rv).title) : null))) : h('p', { class: 'quiet' }, 'No timed attempts yet.')));
}

/* ---------- P18: the outcome of one design interview, in words. Numbers stay in the scores section for guided work. ---------- */
function dsOutcome(r) { const cs = r.criteria || [], t = tally(cs), n = t.met + t.part + t.unmet + t.miss; return { k: !n ? 'na' : t.met === n ? 'met' : t.met ? 'part' : 'unmet', title: !n ? 'No criterion was assessed' : t.met === n ? 'Every assessed area was met' : `${t.met} of ${n} areas met` }; }
