/* ===== UI-1: application shell, roadmap, learning areas, catalogue, topic reader, knowledge checks. Presentation only: reads derived views, writes no record. ===== */
const AREAS = ['Data Structures', 'Algorithms', 'Engineering', 'System Design', 'Systems'];
const AREA_NAME = { 'Data Structures': 'Data structures', 'Algorithms': 'Algorithms', 'Engineering': 'Engineering', 'System Design': 'System design', 'Systems': 'Systems & semiconductor' };
const AREA_PURPOSE = {
  'Data Structures': 'How to store data so the operations you need are fast. Used in almost every coding interview.',
  'Algorithms': 'How to recognize a problem\u2019s pattern, choose a method and prove its cost.',
  'Engineering': 'How to write, test and store data for real Java services. Core daily work for backend SWE II/III.',
  'System Design': 'How to design services and objects that stay correct under load and failure.',
  'Systems': 'How software meets the machine: memory, operating systems, processors and networks. Useful for systems and semiconductor roles, and as deeper backend knowledge.'
};
/* Display-only grouping from the approved design. A topic that is not listed here appears under "Other topics", so new curriculum is never hidden. */
const SECTIONS = {
  'Data Structures': [['Sequences and lookup', 'arrays strings hash-map stack queue linked-list'], ['Trees and priority', 'trees bst heap trie'], ['Graphs and connectivity', 'graphs union-find']],
  'Algorithms': [['Analysis', 'complexity'], ['Core techniques', 'recursion sorting greedy backtracking bit-manipulation'], ['Scanning and searching', 'two-pointers sliding-window prefix-sum intervals binary-search binary-search-answer monotonic-stack'], ['Dynamic programming', 'dynamic-programming dp-grid dp-knapsack dp-strings'], ['Graph algorithms', 'topological-sort shortest-paths negative-weights'], ['Choosing an approach', 'algorithm-selection'], ['External practice only', 'math-matrix']],
  'Engineering': [['Java and testing', 'java-jvm java-collections testing java-concurrency'], ['Services', 'api-design spring'], ['SQL and databases', 'db-sql-queries-joins db-sql-subqueries-ctes db-sql-window-functions db-schema-design-constraints db-transactions-isolation db-indexing-query-plans db-engineering-practice'], ['Event streaming', 'kafka'], ['Reading links only', 'sql kafka containers embeddings']],
  'System Design': [['Start here', 'sd-framework sd-estimation sd-request-path'], ['Traffic, storage and scale', 'sd-load-balancing sd-rate-limiting sd-caching sd-data-store-selection sd-storage-indexing sd-partitioning sd-replication'], ['Messaging and events', 'sd-messaging-models sd-delivery-ordering sd-outbox-events sd-retries-backpressure'], ['Consistency and reliability', 'sd-consistency-models sd-clocks-failures sd-quorums-consensus sd-reliability-patterns sd-multiregion-dr'], ['Technologies in practice', 'sd-redis sd-key-value-wide-column'], ['Worked system designs', 'sd-scenario-url-shortener sd-scenario-rate-limiter sd-scenario-news-feed sd-scenario-chat sd-scenario-notifications sd-scenario-file-sync sd-scenario-search sd-scenario-payments-ledger sd-scenario-ride-matching sd-scenario-metrics-pipeline'], ['Object design principles', 'lld-composition-inheritance lld-solid-cohesion-coupling lld-class-interface-design lld-design-patterns lld-contracts-invariants-errors lld-injection-testability-refactoring lld-concurrency-design'], ['Worked object designs', 'lld-scenario-parking-lot lld-scenario-vending-machine lld-scenario-inventory-reservation lld-scenario-task-scheduler']],
  'Systems': [['Systems foundations', 'c-programming-memory cpp-modern-raii linux-os computer-architecture concurrency-sync networking-sockets debugging-build-profiling gpu-parallel']]
};
const SECTION_NOTE = { 'Reading links only': 'External reading only; no Tamp lessons or checks.', 'External practice only': 'Problems on other sites only; no Tamp lessons or checks.' };
/* P2: math-matrix has lessons and questions from 1.41.0 on. The label follows the curriculum in use: curricula 1.33.0 to 1.40.0 have the topic without questions and keep the old label and its note; before 1.33.0 the topic, and so the section, does not exist. */
const sectionLabel = (label, ns) => label === 'External practice only' && ns.some(n => n.checkIds.length) ? 'Grids and digits' : label;
/* P3: Kafka is listed under two headings above and shown under one. With questions, from 1.42.0 on, that is "Event streaming"; in every earlier curriculum it stays with the reading links. A heading without topics is not shown, so "Technologies in practice" appears only together with its two topics. */
const inSection = (label, n) => n.id !== 'kafka' || (label === 'Event streaming') === n.checkIds.length > 0;
const UI = { maps: {}, sec: Object.create(null), origin: Object.create(null), mapOpen: false, areaDiag: false, back: false, theme: '', after: [] }; /* in memory only; never stored with learning records */

/* ---------- shell ---------- */
const ICON = { home: 'M3 10 10 3 17 10 M5 9v8h10V9 M8 17v-5h4v5', map: 'M3 4 8 2 13 4 17 2v14l-4 2-5-2-5 2Z M8 2v14 M13 4v14', book: 'M3 3h6l1 2 1-2h6v14h-6l-1 1-1-1H3Z M10 5v13', layers: 'M2 7 10 3 18 7 10 11Z M3 11l7 4 7-4 M3 15l7 4 7-4', code: 'M7 4 2 10l5 6 M13 4l5 6-5 6 M11 3 9 17', tool: 'M6 3 3 6l4 4 5 5 3 2 2-2-2-3-5-5-4-4Z M12 7l3-3 M4 16l4-4', cpu: 'M5 5h10v10H5Z M8 8h4v4H8Z M8 2v3 M12 2v3 M8 15v3 M12 15v3 M2 8h3 M2 12h3 M15 8h3 M15 12h3', diagram: 'M2 3h6v5H2Z M12 12h6v5h-6Z M5 8v6h7 M12 3h6v5h-6Z M8 5h4', terminal: 'M2 3h16v14H2Z M5 7l3 3-3 3 M10 13h5', chat: 'M2 3h16v11H8l-5 4v-4H2Z M5 7h10 M5 10h7', chart: 'M3 2v15h15 M6 13v-3 M10 13V6 M14 13V3', target: 'M17 10a7 7 0 1 1-7-7 M13 10a3 3 0 1 1-3-3 M10 10l7-7 M14 3h3v3', box: 'M2 5 10 2l8 3v12H2Z M2 5h16 M8 5v5h4V5', gear: 'M10 2 12 4l3 1 2 3-1 2 1 2-2 3-3 1-2 2-2-2-3-1-2-3 1-2-1-2 2-3 3-1Z M13 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0' };
const NAV = [['', [['today', '', 'Today', 'home']]],
  ['Learn', [['roadmap', '', 'Roadmap', 'map'], ['cat', 'Data Structures', AREA_NAME['Data Structures'], 'layers'], ['cat', 'Algorithms', 'Algorithms', 'code'], ['cat', 'Engineering', 'Engineering', 'tool'], ['cat', 'System Design', AREA_NAME['System Design'], 'diagram'], ['systems', '', AREA_NAME.Systems, 'cpu'], ['all', '', 'All topics', 'book']]],
  ['Practice & interviews', [['practice', '', 'Coding practice', 'terminal'], ['interviews', '', 'Interviews', 'chat']]],
  ['Improve', [['history', '', 'Progress & history', 'chart'], ['queue', '', 'Weaknesses', 'target']]],
  ['Manage', [['library', '', 'Content management', 'box'], ['data', '', 'Settings & data', 'gear']]]];
const NAV_FLAT = NAV.flatMap(g => g[1]);
const NEW_PAGES = new Set(['roadmap', 'cat', 'systems', 'all', 'topic', 'connections', 'check', 'practice', 'interviews', 'attempt', 'review', 'design', 'today', 'queue', 'history', 'library', 'data']);
const byId = id => document.getElementById(id);
function buildNav() {
  const nav = byId('nav'); if (!nav) return;
  for (const [g, rows] of NAV) {
    const box = h('div', { class: 'navgroup' }, g ? h('h2', {}, g) : null);
    for (const [p, arg, label, ic] of rows) { const i = h('span', { class: 'navicon', 'aria-hidden': 'true' }); i.innerHTML = '<svg viewBox="0 0 20 20"><path d="' + ICON[ic] + '"/></svg>'; box.append(h('button', { type: 'button', class: 'navrow', 'data-p': p, 'data-arg': arg || null }, i, label)); }
    nav.append(box);
  }
}
const THEME_KEY = 'tamp.theme', themeMq = matchMedia('(prefers-color-scheme:dark)');
function themeChoice() { try { const v = localStorage.getItem(THEME_KEY); return v === 'light' || v === 'dark' ? v : 'system'; } catch (_) { return UI.theme || 'system'; } }
function applyTheme() { const c = UI.theme || themeChoice(); document.documentElement.dataset.uiTheme = c === 'system' ? (themeMq.matches ? 'dark' : 'light') : c; const s = byId('theme'); if (s) s.value = c; }
/* while the phone menu is open the page behind it takes no focus, taps or screen-reader reading */
function holdPage(on) { byId('main').inert = on; document.querySelector('.skip').inert = on; }
function closeMenu() { holdPage(false); byId('rail').classList.remove('open'); byId('menu').setAttribute('aria-expanded', 'false'); }
function wireShell() {
  const rail = byId('rail'), menu = byId('menu'), size = () => rail.style.setProperty('--menu-top', Math.ceil(document.querySelector('.boardbar').getBoundingClientRect().bottom) + 'px');
  menu.onclick = () => { const open = rail.classList.toggle('open'); menu.setAttribute('aria-expanded', String(open)); holdPage(open); if (open) { size(); rail.querySelector('.navrow').focus(); } };
  const fold = shut => { const d = document.documentElement.dataset; if (shut) d.rail = 'closed'; else delete d.rail; try { localStorage.setItem('tamp.rail', shut ? 'closed' : 'open'); } catch (_) { /* this device refuses storage: the choice lasts until reload */ } byId(shut ? 'railShow' : 'railHide').focus(); }; /* only these two buttons change it */
  byId('railHide').onclick = () => fold(true); byId('railShow').onclick = () => fold(false);
  addEventListener('resize', () => { if (innerWidth >= 900) closeMenu(); else if (rail.classList.contains('open')) size(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && rail.classList.contains('open')) { closeMenu(); menu.focus(); } });
  document.addEventListener('click', e => { if (rail.classList.contains('open') && !rail.contains(e.target) && !e.target.closest('.boardbar')) { closeMenu(); menu.focus(); } });
  themeMq.addEventListener('change', applyTheme);
  byId('theme').onchange = e => { UI.theme = e.target.value; try { localStorage.setItem(THEME_KEY, UI.theme); } catch (_) { /* this device refuses storage: the choice lasts until reload */ } applyTheme(); };
  applyTheme();
}
buildNav(); wireShell();
function say(t) { const e = byId('announce'); if (e) e.textContent = t; }
/* where the reader came from, so Back returns to the same page, filters, map selection and scroll position */
const ORIGIN_PAGES = new Set(['today', 'roadmap', 'cat', 'systems', 'all', 'topic', 'connections', 'practice', 'interviews', 'history', 'queue', 'review']);
function noteOrigin(p, arg) {
  if (UI.back || p !== 'topic' || page === 'check' || S.arg === arg) return;
  if (ORIGIN_PAGES.has(page)) UI.origin[arg] = { p: page, arg: S.arg, y: scrollY }; else delete UI.origin[arg];
}
const originName = o => o.p === 'topic' ? (nodeById(o.arg) || { title: 'topic' }).title : o.p === 'connections' ? 'Relationship map' : o.p === 'review' ? 'Review' : (NAV_FLAT.find(n => n[0] === o.p && n[1] === (o.p === 'cat' ? o.arg : '')) || [0, 0, 'previous page'])[2];
function goOrigin(o) { UI.back = true; setPage(o.p, o.arg); UI.back = false; scrollTo(0, o.y); }
function landed() { /* after navigation the page title takes focus; feedback takes it after an answer */
  closeMenu(); const res = page === 'check' && byId('chkResult'), at = view().querySelector('[data-land]'), t = res || at || view().querySelector('h1') || view().querySelector(':scope > h2'); if (!t) return;
  if (at) at.scrollIntoView({ block: 'start' }); t.tabIndex = -1; t.focus({ preventScroll: !res });
}
function afterRender() {
  const a = navActive(), n = page === 'topic' || page === 'connections' ? nodeById(S.arg) : page === 'check' && S.chk ? nodeById(S.chk.nodeId) : null, row = NAV_FLAT.find(x => x[0] === a.p && x[1] === (a.arg || ''));
  byId('context').textContent = n ? n.title : row ? row[2] : 'Tamp'; byId('appTitle').hidden = !!view().querySelector('h1');
  const q = UI.after; UI.after = []; q.forEach(f => f());
}

/* ---------- shared components ---------- */
const btn = (label, onclick, cls, attrs) => h('button', { type: 'button', class: 'btn' + (cls ? ' ' + cls : ''), onclick, ...attrs }, label);
const goArea = a => a === 'Systems' ? setPage('systems') : setPage('cat', a);
const areaOf = id => S.nav && S.nav.ok ? S.nav.byNode.get(id) || null : null;
const areaLink = a => h('button', { type: 'button', class: 'lnk', 'data-area': a, onclick: () => goArea(a) }, AREA_NAME[a]);
const topicBtn = (n, cls) => h('button', { type: 'button', class: cls || 'relation-link', 'data-topic': n.id, onclick: () => setPage('topic', n.id) }, n.title);
const head = (h2, desc, right) => h('div', { class: 'section-title' }, h('div', {}, h('h2', {}, h2), desc ? h('p', { class: 'quiet' }, desc) : null), right || null);
const plural = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
const leadsOf = id => S.tree.nodes.filter(n => n.prereqs.includes(id)).sort((a, b) => a.order - b.order);
const preOf = n => n.prereqs.map(nodeById).filter(Boolean);
function pageHead(title, desc, trail, actions) {
  return h('div', { class: 'page-title' }, trail && trail.length ? h('div', { class: 'crumbs', role: 'navigation', 'aria-label': 'Breadcrumb' }, trail.flatMap((t, i) => [i ? h('span', { 'aria-hidden': 'true' }, '\u203A') : null, h('button', { type: 'button', class: 'lnk', onclick: t[1] }, t[0])])) : null, h('div', { class: 'pagehead-inline' }, h('h1', { tabindex: '-1' }, title), actions && actions.filter(Boolean).length ? h('div', { class: 'page-actions' }, actions) : null), desc ? h('p', { class: 'desc' }, desc) : null);
}
function needTree(root) {
  if (S.tree) return true;
  root.append(h('div', { class: 'empty' }, h('h2', {}, S.stale || S.loadErr ? 'Your records were not read completely' : 'Curriculum not ready'), h('p', { class: 'quiet' }, S.stale || S.loadErr ? 'Nothing was reset. Reload the page to try again.' : (S.treeErrors[0] || 'The content is not installed yet') + '.'), btn('Open Content management', () => setPage('library'), 'primary'))); return false;
}
/* everything a topic contains, in the authored order; used by the reader, the counts and the finder */
function partsOf(n) {
  const r = n.resources.map(id => itemOf(id)).filter(Boolean), of = p => r.filter(i => i.id.startsWith(p)), sh = n.cheatSheetId ? itemOf(n.cheatSheetId) : null;
  return { cards: of('card-'), sheets: [...(sh ? [sh] : []), ...of('sheet-').filter(x => !sh || x.id !== sh.id)], refs: of('resource-'), probs: of('practice-'), checks: n.checkIds.filter(id => itemOf(id)), drills: n.drillIds.filter(id => itemOf(id)) };
}
function contentLabel(x) {
  const own = [[x.cards, 'lesson'], [x.sheets, 'sheet'], [x.checks, 'check'], [x.drills, 'drill']].filter(([a]) => a.length).map(([a, w]) => plural(a.length, w));
  if (own.length) return own.join(' \u00b7 '); const ext = [[x.refs, 'reading link'], [x.probs, 'outside problem']].filter(([a]) => a.length).map(([a, w]) => plural(a.length, w));
  return ext.length ? ext.join(' \u00b7 ') : 'Not available yet';
}
function groupsOf(area) {
  const ns = S.tree.nodes.filter(n => areaOf(n.id) === area).sort((a, b) => a.order - b.order), seen = new Set(), by = new Map(ns.map(n => [n.id, n]));
  const g = (SECTIONS[area] || []).map(([label, ids]) => [label, ids.split(' ').map(id => by.get(id)).filter(n => n && inSection(label, n))]).filter(x => x[1].length).map(([label, xs]) => [sectionLabel(label, xs), xs]); g.forEach(x => x[1].forEach(n => seen.add(n.id)));
  const rest = ns.filter(n => !seen.has(n.id)); return rest.length ? [...g, ['Other topics', rest]] : g;
}
const sectionOf = n => groupsOf(areaOf(n.id)).find(g => g[1].includes(n)) || ['', [n]];
const statusText = m => { const u = STATE_UI[m.primary]; return u[0] + ' ' + u[2]; };
function areaStatus(ns, models) { /* counts of the recorded state words; no percentage and no readiness claim */
  const c = new Map(); ns.forEach(n => { const k = models.get(n.id).primary; c.set(k, (c.get(k) || 0) + 1); });
  return h('div', { class: 'statusline', 'aria-label': 'Recorded status of these topics' }, Object.keys(STATE_UI).filter(k => c.has(k)).map(k => h('span', { class: 'pill ' + STATE_UI[k][1] }, h('span', { 'aria-hidden': 'true' }, STATE_UI[k][0] + ' '), `${STATE_UI[k][2]}: ${c.get(k)}`)));
}
const recTag = m => m.rec ? h('span', { class: 'rec-label' }, h('span', { 'aria-hidden': 'true' }, '\u2605 '), 'Recommended next') : null;
const freshTag = m => m.fresh ? h('span', { class: 'pill st-prog', 'data-fresh': m.fresh }, nQ(m.fresh)) : null;
function legend() {
  return h('details', { class: 'legend' }, h('summary', {}, 'What the status words mean'), h('div', { class: 'details-body' }, h('div', { class: 'statusline' }, Object.values(STATE_UI).map(u => h('span', { class: 'pill ' + u[1] }, u[0] + ' ' + u[2])), h('span', { class: 'pill st-rec' }, '\u2605 Recommended next')),
    h('p', { class: 'quiet' }, 'Status comes only from what you have recorded: checks, drills, weaknesses and scheduled reviews. Passed checks mean recall was answered correctly. They are not mastery. Drill counts separate aided from unaided attempts.')));
}

/* ---------- prerequisite map ---------- */
const mapCache = new Map();
function mapModel(scope) {
  const N = S.tree.nodes, k = S.tree.treeVersion + '|' + scope; if (mapCache.has(k)) return mapCache.get(k);
  const all = N.flatMap(n => n.prereqs.filter(p => p !== n.id && nodeById(p)).map(p => ({ from: p, to: n.id, cross: areaOf(p) !== areaOf(n.id) })));
  let nodes, edges, main;
  if (scope.startsWith('topic:')) { const id = scope.slice(6), n = nodeById(id); main = new Set([id]); edges = all.filter(e => e.from === id || e.to === id); nodes = [...new Set([...n.prereqs, id, ...leadsOf(id).map(x => x.id)])].map(nodeById).filter(Boolean); }
  else { const core = scope === 'all' ? N : N.filter(n => areaOf(n.id) === scope); main = new Set(core.map(n => n.id)); const out = new Set(core.flatMap(n => n.prereqs).filter(id => !main.has(id))); nodes = [...core, ...[...out].map(nodeById).filter(Boolean)]; edges = all.filter(e => main.has(e.to)); }
  const m = { nodes, edges, main, scope, ids: new Set(nodes.map(n => n.id)) }; m.layout = RMAP.layoutMap(m); m.paths = RMAP.routeTopicConnectors(m, m.layout); mapCache.set(k, m); return m;
}
const mapEmpty = id => ({ focus: id || '', hover: '', key: '', x: 0, y: 0, ty: 0, zoom: 1 });
function mapPanel(key, scope0, o = {}) {
  const c = UI.maps[key] || (UI.maps[key] = { ...mapEmpty(scope0.startsWith('topic:') ? scope0.slice(6) : ''), scope: scope0, view: matchMedia('(max-width:720px)').matches ? 'text' : 'visual' });
  if (c.scope !== 'all' && !c.scope.startsWith('topic:') && !(S.nav && S.nav.ok)) c.scope = 'all';
  const sec = h('div', { class: 'panel map-panel flow', id: 'roadmap-panel' }); let m;
  try { m = mapModel(c.scope); } catch (x) { sec.append(h('h2', {}, o.heading), h('p', { class: 'bad', role: 'status' }, 'The map could not be drawn (' + x.message + '). Every topic is still listed.'), btn('Open All topics', () => setPage('all'), 'primary')); return sec; }
  if (c.focus && !m.ids.has(c.focus)) c.focus = '';
  const models = nodeModels(), L = m.layout, pos = L.pos, name = id => nodeById(id).title, outside = m.nodes.length - m.main.size, isOut = id => !m.main.has(id);
  const redraw = sel => { const n = mapPanel(key, scope0, o); sec.replaceWith(n); const q = UI.after; UI.after = []; q.forEach(f => f()); const t = n.querySelector(sel); if (t) t.focus({ preventScroll: true }); };
  const hint = 'Preview a topic, or select to keep its relationships highlighted.';
  /* inspector: fixed size, so neither preview nor selection moves the map */
  const info = h('div', { id: 'map-info', class: 'map-info', role: 'region', 'aria-label': 'Selected topic relationships', tabindex: '0' }), label = h('p', { id: 'map-preview-label', class: 'map-preview-label' });
  const picker = h('select', { id: 'map-focus', onchange: e => select(e.target.value, { move: true }) }, h('option', { value: '' }, 'Choose a topic'), m.nodes.slice().sort((a, b) => a.title.localeCompare(b.title)).map(n => h('option', { value: n.id }, n.title + (isOut(n.id) ? ' \u00b7 outside scope' : ''))));
  const open = btn('Open topic', () => { if (c.focus) setPage('topic', c.focus); }, 'primary', { id: 'map-open' }), clear = btn('Clear selection', () => select(''), '', { id: 'map-clear' });
  const rel = (ns, none) => ns.length ? ns.map(n => m.ids.has(n.id) ? h('button', { type: 'button', class: 'relation-link', 'data-rel': n.id, onclick: () => { select(n.id, { move: true }); picker.focus({ preventScroll: true }); } }, n.title) : h('button', { type: 'button', class: 'relation-link', onclick: () => setPage('connections', n.id) }, n.title + ' \u00b7 outside view')) : h('span', { class: 'quiet' }, none);
  const fillInfo = () => {
    const n = c.focus && nodeById(c.focus); info.scrollTop = 0;
    if (!n) { info.replaceChildren(h('p', { class: 'quiet' }, 'Select a topic in the diagram, list or picker to inspect its direct relationships. Hover or keyboard focus previews them without changing the selection.')); return; }
    const mm = models.get(n.id), a = areaOf(n.id);
    info.replaceChildren(h('div', { class: 'map-focus-title' }, h('strong', {}, n.title), a ? h('span', {}, AREA_NAME[a]) : null, stBadge(mm), recTag(mm)), h('div', { class: 'map-focus-grid' }, h('div', {}, h('h4', {}, 'Suggested first'), h('div', { class: 'relation-links' }, rel(preOf(n), 'No direct prerequisites'))), h('div', {}, h('h4', {}, 'Leads to'), h('div', { class: 'relation-links' }, rel(leadsOf(n.id), 'Nothing builds directly on this yet')))));
  };
  let nodeEls = [], edgeEls = [], textEls = [], vp = null, list = null;
  const paint = () => {
    const pv = c.hover || c.key || '', id = pv || c.focus || '', near = new Set(m.edges.filter(e => e.from === id || e.to === id).flatMap(e => [e.from, e.to]));
    nodeEls.forEach(el => { const k = el.dataset.mapNode, s = k === c.focus, L = el.classList; L.toggle('map-selected', s); L.toggle('map-preview', !!pv && k === pv && !s); L.toggle('map-related', !!id && k !== id && near.has(k)); L.toggle('map-dim', !!id && !near.has(k) && k !== id && !s); el.setAttribute('aria-pressed', String(s)); });
    edgeEls.forEach(el => { const hot = !!id && (el.dataset.from === id || el.dataset.to === id); el.classList.toggle('map-edge-hot', hot); el.classList.toggle('edge-dim', !!id && !hot); });
    textEls.forEach(el => { const k = el.dataset.textNode; el.classList.toggle('focused', k === c.focus); el.classList.toggle('related', !!id && k !== id && near.has(k)); el.querySelector('.map-text-choice').setAttribute('aria-pressed', String(k === c.focus)); });
    label.textContent = pv && pv !== c.focus ? 'Preview: ' + name(pv) + (c.focus ? ' \u00b7 selection kept' : ' \u00b7 select to keep') : c.focus ? 'Selected: ' + name(c.focus) : hint;
  };
  const syncSel = () => { picker.value = c.focus; if (c.focus) { open.disabled = false; open.setAttribute('aria-label', 'Open topic: ' + name(c.focus)); } else { open.disabled = true; open.removeAttribute('aria-label'); } };
  function select(id, { move } = {}) {
    if (id && !m.ids.has(id)) return; const changed = c.focus !== id; c.focus = id; c.hover = c.key = ''; if (changed) fillInfo(); syncSel(); paint();
    if (changed) say(id ? 'Selected ' + name(id) + '. Open topic to study, or clear the selection.' : 'Roadmap selection cleared.');
    if (move && id) { if (vp) { const p = pos.get(id); vp.scrollTo(Math.max(0, (p.x + p.w / 2) * c.zoom - vp.clientWidth / 2), Math.max(0, (p.y + p.h / 2) * c.zoom - vp.clientHeight / 2)); } else if (list) { const r = textEls.find(e => e.dataset.textNode === id); list.scrollTop += r.getBoundingClientRect().top - list.getBoundingClientRect().top; } }
  }
  const preview = (id, kind) => { if (c[kind] === id) return; c[kind] = id; if (id) c[kind === 'hover' ? 'key' : 'hover'] = ''; paint(); };
  const viewBtn = (v, t) => btn(t, () => { c.view = v; c.hover = c.key = ''; redraw(`[data-view=${v}]`); }, c.view === v ? 'primary' : '', { 'aria-pressed': String(c.view === v), 'data-view': v });
  const chooser = o.chooser && S.nav && S.nav.ok ? h('div', { class: 'map-scope' }, h('label', { for: 'map-scope' }, 'Scope'), h('select', { id: 'map-scope', onchange: e => { Object.assign(c, mapEmpty(), { scope: e.target.value }); redraw('#map-scope'); } }, [['all', `All ${S.tree.nodes.length} topics`], ...AREAS.map(a => [a, AREA_NAME[a]])].map(([v, t]) => h('option', { value: v, selected: c.scope === v }, t)))) : h('div', { class: 'map-scope' });
  sec.append(h('div', {}, h('h2', {}, o.heading), h('p', { class: 'quiet', id: 'map-count' }, `${m.main.size} ${c.scope.startsWith('topic:') ? 'selected topic' : 'topics'}${outside ? ` + ${plural(outside, 'connected topic')} outside scope` : ''} \u00b7 ${plural(m.edges.length, 'prerequisite link')} in this view. Prerequisites are suggestions, never locks.`)),
    h('div', { class: 'map-tools' }, chooser, h('div', { class: 'map-tools-right', role: 'group', 'aria-label': 'Map view' }, viewBtn('visual', 'Diagram'), viewBtn('text', 'Text relationships'))),
    h('div', { class: 'map-inspector' }, h('div', { class: 'map-focus-controls' }, h('label', { for: 'map-focus' }, 'Inspect a topic'), picker, clear, open), info), label);
  if (c.view === 'visual') {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'map-edges'); svg.setAttribute('width', L.width); svg.setAttribute('height', L.height); svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<defs><marker id="map-arrow" viewBox="0 0 8 8" refX="8" refY="4" markerUnits="userSpaceOnUse" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L8 4L0 8Z" fill="context-stroke"/></marker></defs>';
    edgeEls = m.paths.map(({ edge: e, points }) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', 'map-edge' + (e.cross ? ' cross' : '')); p.dataset.from = e.from; p.dataset.to = e.to; p.setAttribute('d', RMAP.connectorPath(points)); p.setAttribute('marker-end', 'url(#map-arrow)'); return p; }); svg.append(...edgeEls);
    nodeEls = L.columns.flat().map(n => { const p = pos.get(n.id), mm = models.get(n.id), a = areaOf(n.id), out = isOut(n.id), u = STATE_UI[mm.primary];
      return h('button', { type: 'button', class: 'map-node ' + u[1] + (out ? ' outside' : ''), 'data-map-node': n.id, style: `left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px`, 'aria-label': [n.title, a && AREA_NAME[a], out && 'outside scope', u[2], mm.rec && 'recommended next'].filter(Boolean).join(', '), onclick: () => select(n.id) },
        h('span', { class: 'map-node-title' }, n.title), h('span', { class: 'map-node-meta' }, (out ? 'Outside \u00b7 ' : '') + (a ? AREA_NAME[a] : 'Topic')), h('span', { class: 'map-node-meta map-node-state' }, (mm.rec ? '\u2605 ' : '') + statusText(mm))); });
    const heads = L.columns.map((col, i) => { const p = pos.get(col[0].id); return h('div', { class: 'map-column-head', style: `left:${p.x}px;top:9px;width:${p.w}px` }, 'Level ' + i); });
    const stage = h('div', { id: 'map-stage', style: `width:${L.width}px;height:${L.height}px` }, svg, heads, nodeEls), scaled = h('div', { id: 'map-scaled' }, stage), zv = h('span', { id: 'map-zoom-value', class: 'zoom-value' });
    vp = h('div', { id: 'map-viewport', class: 'map-viewport', tabindex: '0', role: 'group', 'aria-label': 'Prerequisite map, scrollable. Select a topic with click, tap, Enter or Space. Open topic separately.' }, scaled);
    const size = () => { stage.style.transform = `scale(${c.zoom})`; scaled.style.width = Math.round(L.width * c.zoom) + 'px'; scaled.style.height = Math.round(L.height * c.zoom) + 'px'; zv.textContent = Math.round(c.zoom * 100) + '%'; };
    const zoom = k => { const cx = (vp.scrollLeft + vp.clientWidth / 2) / c.zoom, cy = (vp.scrollTop + vp.clientHeight / 2) / c.zoom; c.zoom = k === 'fit' ? Math.min(1, Math.max(.04, (vp.clientWidth - 5) / L.width)) : k === 'reset' ? 1 : k === 'in' ? Math.min(2, c.zoom * 1.2) : Math.max(.04, c.zoom / 1.2); size(); if (k === 'fit' || k === 'reset') vp.scrollTo(0, 0); else vp.scrollTo(cx * c.zoom - vp.clientWidth / 2, cy * c.zoom - vp.clientHeight / 2); };
    vp.addEventListener('scroll', () => { c.x = vp.scrollLeft; c.y = vp.scrollTop; }, { passive: true });
    const at = e => e.target.closest && e.target.closest('[data-map-node]');
    stage.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const n = at(e); preview(n ? n.dataset.mapNode : '', 'hover'); }); stage.addEventListener('pointerleave', () => preview('', 'hover'));
    stage.addEventListener('focusin', e => { const n = at(e); if (n && n.matches(':focus-visible')) preview(n.dataset.mapNode, 'key'); }); stage.addEventListener('focusout', () => preview('', 'key'));
    sec.append(h('div', { class: 'zoom-tools', role: 'group', 'aria-label': 'Map zoom and fit' }, btn('\u2212', () => zoom('out'), '', { 'aria-label': 'Zoom out', 'data-zoom': 'out' }), zv, btn('+', () => zoom('in'), '', { 'aria-label': 'Zoom in', 'data-zoom': 'in' }), btn('Fit', () => zoom('fit'), '', { 'data-zoom': 'fit' }), btn('Reset', () => zoom('reset'), '', { 'data-zoom': 'reset' }), h('span', { class: 'quiet' }, 'Scroll or swipe to explore')), vp);
    size(); const x = c.x, y = c.y; UI.after.push(() => vp.scrollTo(x, y));
  } else {
    const fact = (ids, cross) => ids.length ? ids.flatMap((id, i) => [i ? ' ' : '', h('button', { type: 'button', class: 'relation-link', onclick: () => { select(id, { move: true }); textEls.find(e => e.dataset.textNode === id).querySelector('.map-text-choice').focus({ preventScroll: true }); } }, name(id) + (cross(id) ? ' (other area)' : ''))]) : 'None in this view';
    list = h('div', { id: 'map-text-list', class: 'map-text-list', tabindex: '0', role: 'group', 'aria-label': 'Text relationships, scrollable' }, L.columns.map((col, i) => h('div', { class: 'map-level' }, h('h3', {}, `Level ${i}${i ? '' : ' \u00b7 no prerequisite within this view'}`), col.map(n => { const mm = models.get(n.id), a = areaOf(n.id), x = id => areaOf(id) !== a;
      const el = h('div', { class: 'map-text-node' + (isOut(n.id) ? ' outside' : ''), 'data-text-node': n.id }, h('div', { class: 'map-text-heading' }, h('button', { type: 'button', class: 'map-text-choice', onclick: () => select(n.id) }, n.title), btn('Open topic', () => setPage('topic', n.id), '', { 'aria-label': 'Open topic: ' + n.title })), h('p', { class: 'small-text' }, (a ? AREA_NAME[a] : 'Topic') + (isOut(n.id) ? ' \u00b7 outside scope' : '') + ' \u00b7 ' + statusText(mm), mm.rec ? ' \u00b7 ' : '', recTag(mm)),
        h('div', { class: 'map-text-rel' }, h('p', {}, h('strong', {}, 'Suggested first: '), fact(m.edges.filter(e => e.to === n.id).map(e => e.from), x)), h('p', {}, h('strong', {}, 'Leads to: '), fact(m.edges.filter(e => e.from === n.id).map(e => e.to), x)))); textEls.push(el); return el; }))));
    list.addEventListener('scroll', () => { c.ty = list.scrollTop; }, { passive: true }); const ty = c.ty; UI.after.push(() => { list.scrollTop = ty; }); sec.append(list);
  }
  sec.append(h('div', { class: 'map-legend' }, h('span', {}, h('i', { class: 'line-sample' }), 'Suggested first \u2192 dependent topic'), h('span', {}, h('i', { class: 'line-sample dashed' }), 'Prerequisite from another area'), outside ? h('span', {}, h('i', { class: 'node-sample' }), 'Topic outside this scope') : null), legend());
  sec.addEventListener('keydown', e => { if (e.key === 'Escape' && c.focus && !byId('rail').classList.contains('open')) { e.preventDefault(); select(''); } });
  c.hover = c.key = ''; fillInfo(); syncSel(); paint(); return sec;
}

/* ---------- roadmap ---------- */
function areaRelations() { const out = Object.fromEntries(AREAS.map(a => [a, {}])); for (const n of S.tree.nodes) for (const p of preOf(n)) { const a = areaOf(n.id), b = areaOf(p.id); if (a && b && a !== b) out[a][b] = (out[a][b] || 0) + 1; } return out; }
function openMap() { UI.mapOpen = true; render(); const m = byId('roadmap-panel'); if (m) { m.scrollIntoView({ block: 'start' }); const t = byId('map-scope') || byId('map-focus'); if (t) t.focus({ preventScroll: true }); } }
function areaOverview(models) {
  const r = areaRelations(), pos = { 'Data Structures': [26, 20], 'Algorithms': [26, 155], 'Engineering': [386, 20], 'System Design': [746, 20], 'Systems': [386, 155] }, w = 228, ht = 78, ns = a => S.tree.nodes.filter(n => areaOf(n.id) === a);
  let d = '';
  for (const [to, fs] of Object.entries(r)) for (const from of Object.keys(fs)) {
    const [ax, ay] = pos[from], [bx, by] = pos[to]; let x1 = ax + w / 2, y1 = ay + ht / 2, x2 = bx + w / 2, y2 = by + ht / 2;
    if (Math.abs(x2 - x1) > Math.abs(y2 - y1)) { const rt = x2 > x1; if (r[from][to]) { y1 += rt ? -20 : 20; y2 += rt ? -20 : 20; } x1 += rt ? w / 2 : -w / 2; x2 += rt ? -w / 2 : w / 2; } else { const dn = y2 > y1; x1 += dn ? 24 : -24; x2 += dn ? 24 : -24; y1 += dn ? ht / 2 : -ht / 2; y2 += dn ? -ht / 2 : ht / 2; }
    const mx = Math.round((x1 + x2) / 2); d += `<path d="M${x1} ${y1}C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}" marker-end="url(#area-arrow)" class="area-edge"/>`;
  }
  const vis = h('div', { class: 'area-overview-visual' }); vis.innerHTML = '<svg class="area-edges" viewBox="0 0 1000 260" preserveAspectRatio="none" aria-hidden="true"><defs><marker id="area-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L8 4L0 8Z" fill="context-stroke"/></marker></defs>' + d + '</svg>';
  for (const a of AREAS) { const [x, y] = pos[a]; vis.append(h('button', { type: 'button', class: 'area-overview-node', 'data-area': a, style: `left:${x / 10}%;top:${y / 2.6}%;width:${w / 10}%;height:${ht / 2.6}%`, onclick: () => goArea(a) }, h('strong', {}, AREA_NAME[a]), h('span', {}, plural(ns(a).length, 'topic')))); }
  const wrap = h('div', { class: 'area-overview-wrap' + (UI.areaDiag ? ' show-mobile' : '') }, vis), tg = btn(UI.areaDiag ? 'Hide area diagram' : 'Show area diagram', () => { UI.areaDiag = !UI.areaDiag; wrap.classList.toggle('show-mobile', UI.areaDiag); tg.textContent = UI.areaDiag ? 'Hide area diagram' : 'Show area diagram'; tg.setAttribute('aria-expanded', String(UI.areaDiag)); }, 'area-mobile-toggle', { 'aria-expanded': String(UI.areaDiag) });
  return h('div', { class: 'panel flow', id: 'areaOverview' }, head('How the areas connect', 'Arrows show where topics in one area build on topics in another. Areas can support one another in both directions.', btn(`Explore all ${S.tree.nodes.length} topics`, openMap, 'primary', { id: 'bFullMap' })), tg, wrap,
    h('div', { class: 'area-relations' }, AREAS.map(a => h('div', { class: 'area-relation-row' }, h('div', {}, areaLink(a), h('p', { class: 'small-text' }, AREA_PURPOSE[a]), areaStatus(ns(a), models)), h('div', {}, h('span', { class: 'fieldhint' }, 'Builds on'), h('p', {}, Object.keys(r[a]).length ? Object.entries(r[a]).flatMap(([k, v], i) => [i ? ' \u00b7 ' : '', areaLink(k), ` (${plural(v, 'link')})`]) : 'No other area'))))));
}
function learningPaths() {
  if (!S.paths) return h('div', { class: 'panel', id: 'pathsHidden' }, h('p', { class: 'quiet' }, 'Learning paths are hidden until the matching vocabulary and curriculum are in use.'));
  const ps = S.paths.paths, same = ps.every(p => p.steps.map(s => s.nodeId).join() === ps[0].steps.map(s => s.nodeId).join());
  const steps = p => h('ol', { class: 'path-steps' }, p.steps.map((s, i) => { const n = nodeById(s.nodeId), tiers = same ? [...new Set(ps.map(q => q.steps[i].tier))] : [s.tier]; return h('li', {}, h('span', { class: 'path-step-no' }, 'Step ' + (i + 1)), n ? topicBtn(n, 'lnk') : s.nodeId, h('span', { class: 'small-text' }, tiers.length === 1 ? tiers[0] : ps.map(q => `${q.steps[i].tier} (${q.title.split('\u00b7').pop().trim()})`).join(' \u00b7 '))); }));
  return h('div', { class: 'panel flow', id: 'paths' }, head('Systems learning paths', same && ps.length > 1 ? 'Both paths share the same steps. The order is guidance, not a prerequisite or completion sequence.' : 'The order is guidance, not a prerequisite or completion sequence.'),
    h('div', { class: 'balanced' }, ps.map(p => h('div', { class: 'path-audience', id: 'path-' + p.id }, h('strong', {}, p.title), h('p', {}, p.summary), same ? null : steps(p)))), same ? steps(ps[0]) : null);
}
function pRoadmap(root) {
  root.append(pageHead('Roadmap', 'See how areas support one another, explore prerequisites, and choose your next activity.'), installNotice()); if (!needTree(root)) return;
  const rs = recs(), models = nodeModels(), ok = S.nav && S.nav.ok;
  root.append(h('div', { class: 'panel flow', id: 'rmRec' }, head('Recommended next', 'Same suggestions as Today. They are advice and do not lock anything.', h('button', { type: 'button', class: 'lnk', onclick: () => setPage('today') }, 'Open Today')), rs.length ? h('div', { class: 'tiles' }, rs.map(r => h('div', { class: 'rec-tile' }, topicBtn(nodeById(r.nodeId), 'lnk strong'), h('p', {}, recReason(r))))) : h('p', { class: 'quiet' }, 'Nothing to suggest right now.')));
  if (ok) root.append(areaOverview(models)); else root.append(h('p', { class: 'bad', role: 'status' }, 'The area map could not be used, so only the overall roadmap is shown.'));
  root.append(learningPaths());
  root.append(UI.mapOpen || !ok ? mapPanel('roadmap', 'all', { chooser: true, heading: 'Full prerequisite roadmap' }) : h('div', { class: 'panel' }, head('Explore the complete prerequisite map', `${S.tree.nodes.length} topics and ${S.tree.nodes.reduce((k, n) => k + preOf(n).length, 0)} prerequisite links, as a diagram or as text. Choose an area or inspect any topic.`, btn('Open full map', openMap, 'primary'))));
}

/* ---------- area pages ---------- */
function pArea(root) {
  const area = page === 'systems' ? 'Systems' : S.arg, title = AREA_NAME[area] || 'Area';
  root.append(pageHead(title, AREA_PURPOSE[area], [['Roadmap', () => setPage('roadmap')]], S.tree && AREA_NAME[area] ? [btn('Search these topics', () => { S.flt = null; FLT().area = area; setPage('all'); })] : null), installNotice()); if (!needTree(root)) return;
  if (!AREA_NAME[area] || !S.nav || !S.nav.ok) { root.append(h('div', { class: 'panel flow' }, h('p', { class: 'bad', role: 'status' }, 'The area map could not be used (' + ((S.nav && S.nav.errors && S.nav.errors[0]) || 'not loaded') + '). Every topic is still listed in All topics.'), btn('Open All topics', () => setPage('all'), 'primary'))); return; }
  const gs = groupsOf(area), ns = gs.flatMap(g => g[1]), models = nodeModels();
  if (!ns.length) { root.append(h('div', { class: 'empty', id: 'areaNone' }, h('h2', {}, 'Not in the installed curriculum yet'), h('p', { class: 'quiet' }, 'Install the bundled content to add these topics.'), btn('Open Content management', () => setPage('library'), 'primary'))); return; }
  if (area === 'Systems') root.append(h('p', { class: 'quiet' }, 'This is a foundation course, not a full semiconductor specialization. The app never runs your code and never sends it to a compiler.'));
  const secs = gs.map(([g, xs], i) => h('div', { class: 'panel flow study-section', id: 'study-section-' + i, tabindex: '-1' }, h('div', { class: 'section-title' }, h('div', {}, h('span', { class: 'fieldhint' }, 'Section ' + (i + 1)), h('h2', {}, g)), h('span', { class: 'small-text' }, plural(xs.length, 'topic'))),
    SECTION_NOTE[g] ? h('p', { class: 'quiet' }, SECTION_NOTE[g], g === 'Reading links only' && nodeById('db-sql-queries-joins') ? [' For SQL lessons start with ', topicBtn(nodeById('db-sql-queries-joins'), 'lnk'), '.'] : null) : null,
    h('div', { class: 'section-topic-grid' }, xs.map(n => { const x = partsOf(n), m = models.get(n.id), langs = [...new Set(x.drills.map(id => itemOf(id).language))].filter(l => l === 'c' || l === 'cpp').map(l => l === 'c' ? 'C' : 'C++'); return h('button', { type: 'button', class: 'section-topic', 'data-topic': n.id, onclick: () => setPage('topic', n.id) }, h('strong', {}, n.title), h('span', { class: 'small-text' }, contentLabel(x) + (langs.length ? ` (${langs.join(', ')}, guided)` : '')), h('span', { class: 'section-topic-state' }, m.primary === 'resources only' ? null : stBadge(m), freshTag(m), recTag(m)), h('span', { class: 'section-topic-arrow', 'aria-hidden': 'true' }, '\u2192')); }))));
  root.append(h('div', { class: 'panel flow' }, head('Study sequence', 'Suggested sections in study order. Open any topic; nothing is gated.', h('span', { class: 'small-text', id: 'areaCount' }, plural(ns.length, 'topic'))),
    h('div', { class: 'section-index' }, gs.map(([g, xs], i) => h('button', { type: 'button', class: 'section-index-item', onclick: () => { secs[i].scrollIntoView({ block: 'start' }); secs[i].focus({ preventScroll: true }); } }, h('span', { class: 'section-number' }, i + 1), h('span', {}, h('strong', {}, g), h('small', {}, plural(xs.length, 'topic'))), h('span', { 'aria-hidden': 'true' }, '\u2193')))), areaStatus(ns, models)),
    mapPanel('area:' + area, area, { heading: 'Area prerequisite map' }));
  if (area === 'Systems') root.append(learningPaths()); root.append(...secs);
  const out = mapModel(area).nodes.filter(n => areaOf(n.id) !== area);
  if (out.length) root.append(h('div', { class: 'panel flow' }, head('Builds on other areas', 'Outside topics that topics here suggest first. They are not additional requirements.'), h('div', { class: 'cross-area-list' }, AREAS.filter(a => out.some(n => areaOf(n.id) === a)).map(a => h('div', {}, h('h3', {}, areaLink(a)), h('div', { class: 'relation-links' }, out.filter(n => areaOf(n.id) === a).map(n => topicBtn(n))))))));
  root.append(h('div', { class: 'panel' }, head('Put learning into practice', area === 'System Design' ? 'Staged design sessions use what this area teaches.' : 'Labelled exercises, guided drills and independent timed questions.', area === 'System Design' ? btn('Open Interviews', () => setPage('interviews')) : btn('Open Coding practice', () => goPractice('tamp')))));
}

/* ---------- All topics: the only full finder ---------- */
const FLT = () => S.flt || (S.flt = { q: '', area: '', status: '', has: '', diff: '' });
const words = q => q.trim().toLowerCase().split(/\s+/).filter(Boolean);
function matches(n, m, x, f) {
  if (f.area && areaOf(n.id) !== f.area) return false;
  if (f.status && (f.status === 'recommended' ? !m.rec : m.primary !== f.status)) return false;
  if (f.has && !{ cards: x.cards, sheet: x.sheets, links: [...x.refs, ...x.probs], checks: x.checks, drills: x.drills }[f.has].length) return false;
  if (f.diff && !x.drills.some(i => itemOf(i).difficulty === f.diff)) return false;
  const q = words(f.q); if (!q.length) return true;
  const hay = [n.id, n.title, ...n.skills, ...[...nodeItemIds(n)].map(i => (itemOf(i) || {}).title || '')].join(' \n').toLowerCase(); // public titles only: no private or answer fields
  return q.every(w => hay.includes(w));
}
const kindOf = id => id.startsWith('card-') ? 'lesson' : id.startsWith('sheet-') ? 'sheet' : id.startsWith('resource-') ? 'reading' : id.startsWith('practice-') ? 'outside problem' : (itemOf(id) || {}).type === 'mcq' ? 'check' : 'drill';
function foundIn(n, f) { const q = words(f.q), own = (n.id + ' ' + n.title).toLowerCase(); if (!q.length || q.every(w => own.includes(w))) return null; const hit = [...nodeItemIds(n)].filter(i => { const t = ((itemOf(i) || {}).title || '').toLowerCase(); return t && q.every(w => t.includes(w)); }); return hit.length ? h('p', { class: 'small-text' }, 'Found in: ', hit.slice(0, 3).flatMap((i, k) => [k ? ', ' : '', h('button', { type: 'button', class: 'lnk', 'data-found': i, onclick: () => openRef(n.id, i) }, itemOf(i).title), ` (${kindOf(i)})`]), hit.length > 3 ? ` and ${hit.length - 3} more` : '') : null; }
function pAll(root) {
  root.append(pageHead('All topics', 'Find a specific topic, skill, lesson, check or exercise.', [['Roadmap', () => setPage('roadmap')]]), installNotice()); if (!needTree(root)) return;
  const f = FLT(), models = nodeModels(), N = S.tree.nodes.slice().sort((a, b) => a.order - b.order), P = new Map(N.map(n => [n.id, partsOf(n)])), ok = S.nav && S.nav.ok, list = h('div', { id: 'curList', class: 'flow' }), count = h('p', { class: 'countline', role: 'status', id: 'curCount' });
  if (!ok) f.area = '';
  const sel = (id, label, key, opts) => h('label', { for: id }, label, h('select', { id, onchange: e => { f[key] = e.target.value; draw(); } }, opts.map(([v, t]) => h('option', { value: v, selected: f[key] === v }, t))));
  const row = n => { const m = models.get(n.id); return h('div', { class: 'listrow', 'data-node': n.id }, h('div', { class: 'lead' }, h('h4', {}, topicBtn(n, 'titlelink')), h('p', { class: 'item-subtitle' }, contentLabel(P.get(n.id))), m.rec ? h('p', { class: 'small-text' }, recTag(m), ' \u00b7 ' + recReason(m.rec)) : null, foundIn(n, f)), h('div', { class: 'actions' }, stBadge(m), freshTag(m), m.due ? h('span', { class: 'pill st-rev' }, 'Review due') : null)); };
  const draw = () => {
    const hit = N.filter(n => matches(n, models.get(n.id), P.get(n.id), f)), ids = new Set(hit.map(n => n.id)); count.textContent = `${hit.length} of ${N.length} topics shown`;
    list.replaceChildren(...(!hit.length ? [h('div', { class: 'empty' }, h('h2', {}, 'No topic matches'), h('p', { class: 'quiet' }, 'Try another title, skill, content filter or difficulty.'), btn('Clear filters', reset))] : ok ? AREAS.filter(a => hit.some(n => areaOf(n.id) === a)).map(a => h('div', { class: 'catalogue-area' }, h('h2', {}, areaLink(a)), groupsOf(a).map(([g, xs]) => { const v = xs.filter(n => ids.has(n.id)); return v.length ? h('div', {}, h('h3', { class: 'catalogue-heading' }, g), h('div', { class: 'listpanel' }, v.map(row))) : null; }))) : [h('div', { class: 'listpanel' }, hit.map(row))]));
  };
  const reset = () => { S.flt = null; render(); const q = byId('curQ'); if (q) q.focus(); };
  root.append(h('div', { class: 'filterbar catalogue-filter', role: 'search' }, h('label', { class: 'searchfield', for: 'curQ' }, 'Search topics, skills and material titles', h('input', { id: 'curQ', type: 'search', value: f.q, placeholder: 'e.g. heap, rate limiting, rotate image', oninput: e => { f.q = e.target.value; draw(); } })),
    ok ? sel('curA', 'Area', 'area', [['', 'All areas'], ...AREAS.map(a => [a, AREA_NAME[a]])]) : null, sel('curS', 'Status', 'status', [['', 'All statuses'], ['recommended', '\u2605 Recommended next'], ...Object.entries(STATE_UI).map(([k, u]) => [k, u[0] + ' ' + u[2]])]),
    sel('curH', 'Contains', 'has', [['', 'Any content'], ['cards', 'Lessons'], ['sheet', 'Cheat sheets'], ['links', 'Reading or outside problems'], ['checks', 'Knowledge checks'], ['drills', 'Guided drills']]), sel('curD', 'Drill difficulty', 'diff', [['', 'Any difficulty'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]), btn('Clear filters', reset, '', { id: 'curClear' })), h('div', {}, count, list), legend());
  draw();
}

/* ---------- topic reader ---------- */
function sectionOfItem(id) { return id.startsWith('card-') || id.startsWith('sheet-') ? id : id.startsWith('resource-') || id.startsWith('practice-') ? 'links' : (itemOf(id) || {}).type === 'mcq' ? 'recall' : 'apply'; }
function openRef(nodeId, itemId) { UI.sec[nodeId] = sectionOfItem(itemId); setPage('topic', nodeId); }
function openSection(nodeId, sec) { UI.sec[nodeId] = sec; setPage('topic', nodeId); }
const isWorked = n => /^(sd|lld)-scenario-/.test(n.id);
function relationRow(ns, none) { if (!ns.length) return h('p', { class: 'quiet' }, none); const rest = ns.slice(5); return [h('div', { class: 'relation-links' }, ns.slice(0, 5).map(n => topicBtn(n))), rest.length ? h('details', {}, h('summary', {}, `Show ${rest.length} more`), h('div', { class: 'relation-links' }, rest.map(n => topicBtn(n)))) : null]; }
function connectionStrip(n, m, onMap) {
  const a = areaOf(n.id), g = a ? sectionOf(n) : ['', []], lead = leadsOf(n.id), others = g[1].filter(x => x !== n);
  return h('div', { class: 'panel topic-connections', id: 'whereYouAre' }, h('div', { class: 'connection-head' }, h('div', { class: 'statusline' }, a ? h('span', { class: 'fieldhint' }, areaLink(a), ' \u00b7 ' + g[0]) : null, stBadge(m), badges(m)), onMap ? null : btn('Relationship map', () => setPage('connections', n.id), 'small', { id: 'bRelMap' })),
    m.rec ? h('p', { class: 'small-text' }, 'Why it is recommended: ' + recReason(m.rec)) : null, m.weak ? h('p', {}, h('button', { type: 'button', class: 'lnk', onclick: () => setPage('queue') }, 'See the remediation plan for this topic\u2019s weakness')) : null,
    h('div', { class: 'connection-grid' }, h('div', {}, h('h3', {}, 'Suggested first'), relationRow(preOf(n), 'No direct prerequisites. Start here if useful.')), h('div', {}, h('h3', {}, 'Leads to'), relationRow(lead, 'Nothing builds directly on this yet.'), !lead.length && others.length ? h('details', {}, h('summary', {}, 'Explore the rest of this section'), h('div', { class: 'relation-links' }, others.map(x => topicBtn(x)))) : null)));
}
const rowItem = (title, sub, actions, extra) => h('div', { class: 'listrow' }, h('div', { class: 'lead' }, h('h3', {}, title), sub ? h('p', { class: 'item-subtitle' }, sub) : null, extra || null), actions ? h('div', { class: 'actions' }, actions) : null);
/* most checks are only titled "<topic> \u00b7 <number>", and that number is not the position in the topic: show the position instead */
const checkName = (q, i) => / \u00b7 \d+$/.test(q.title) ? 'Question ' + (i + 1) : q.title;
function topicSections(n, x, m) {
  const out = [], lab = i => (scenInfo(n, i) || [])[0], one = (i, kind) => out.push({ id: i.id, kind, group: kind === 'lesson' ? (isWorked(n) ? 'Design steps' : 'Lessons') : 'Study sheets', label: lab(i) || i.title.replace(/^Cheat sheet \u00b7 /, ''), item: i });
  x.cards.forEach(i => one(i, 'lesson')); x.sheets.forEach(i => one(i, 'sheet'));
  const add = (id, label) => out.push({ id, kind: id, group: 'Practice and review', label });
  if (x.refs.length || x.probs.length) add('links', x.refs.length && x.probs.length ? 'Reading and outside practice' : x.refs.length ? 'Reading links' : 'Outside practice');
  if (x.checks.length) add('recall', 'Knowledge checks' + (m.fresh ? ` \u00b7 ${m.fresh} new` : '')); if (x.drills.length) add('apply', 'Guided practice'); add('transfer', 'Independent practice'); add('retain', 'Review schedule'); add('overview', 'Seven learning stages'); return out;
}
/* Sources of a lesson or sheet, from the item's own stored citations. A citation whose link is also an approved reading reference carries that reference's title and attribution. */
const outLink = (url, text) => /^https:\/\//.test(url || '') ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, text) : h('span', {}, text);
function refsByUrl() { const m = new Map(); for (const s of S.items.values()) if (/^(resource|practice)-/.test(s.item.id) && itemOf(s.item.id)) m.set(s.item.source.url, m.has(s.item.source.url) ? null : s.item); return m; }
function sourceBox(it) {
  const src = it.source || {}, C = it.citations || [], by = refsByUrl(), host = u => { try { return new URL(u).hostname; } catch (_) { return ''; } };
  return h('div', { class: 'source' }, h('p', { class: 'small-text' }, src.url ? ['Main source: ', outLink(src.url, src.attribution || host(src.url)), ' \u00b7 '] : null, verBadge(it).textContent),
    C.length ? h('details', { class: 'citations' }, h('summary', {}, `Source citations (${C.length})`), h('div', { class: 'details-body' }, h('p', { class: 'small-text' }, 'External sites open in a new tab, only when you click. This app sends nothing to them.'),
      h('ol', {}, C.map(c => { const r = by.get(c.url); return h('li', {}, outLink(c.url, c.section), h('span', { class: 'small-text' }, [r ? (r.title === c.section ? r.source.attribution : `${r.title} (${r.source.attribution})`) : null, host(c.url), c.checkedAt ? 'checked ' + c.checkedAt : null].filter(Boolean).join(' \u00b7 '))); })),
      src.license ? h('p', { class: 'small-text' }, 'Rights: ' + src.license) : null)) : null);
}
function drawSection(n, x, m, s, secs, open) {
  const box = h('div', { class: 'reading-content', id: 'lesson-content', tabindex: '-1', 'data-sec': s.id, 'data-kind': s.kind }), it = s.item, tr = transferOf(n);
  if (it) {
    const peers = secs.filter(q => q.kind === s.kind), k = peers.indexOf(s) + 1;
    box.append(h('p', { class: 'eyebrow' }, s.kind === 'lesson' ? `${isWorked(n) ? 'Step' : 'Lesson'} ${k} of ${peers.length}` : `Study sheet ${k} of ${peers.length}` + (/interview/i.test(it.id) ? ' \u00b7 interview' : '')), h('h2', {}, it.title.replace(/^Cheat sheet \u00b7 /, '')));
    if (isWorked(n) && s === secs[0]) box.append(h('p', { class: 'quiet', id: 'scenIntro' }, (x.cards.length > 6 ? 'A first lesson, a complete design in six steps' : 'A complete design in six steps') + `, then ${['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'][x.sheets.length] || x.sheets.length} study sheets. ` + 'Components are linked from earlier topics rather than repeated. Nothing here is scored, timed or recorded; only the knowledge checks record learning results.'));
    box.append(renderBody(it.body, { figures: n.id.startsWith('sd-scenario-') }), sourceBox(it)); return box;
  }
  if (s.id === 'links') {
    box.append(h('h2', {}, s.label), !x.cards.length && !x.sheets.length ? h('p', { class: 'note' }, x.refs.length ? 'Reading links only: this topic has no Tamp lesson or sheet.' : 'Outside practice only: this topic has no Tamp lesson, sheet or check.') : null, n.id === 'sql' && nodeById('db-sql-queries-joins') ? h('p', {}, 'For full SQL lessons, begin with ', topicBtn(nodeById('db-sql-queries-joins'), 'lnk'), '.') : null, h('p', { class: 'quiet' }, 'External sites open only when you click. This app sends nothing to them.'));
    if (x.refs.length) box.append(h('h3', {}, 'Reading and visualization'), h('div', { class: 'listpanel' }, x.refs.map(r => rowItem(r.title, r.body, extLink(r)))));
    if (x.probs.length) box.append(h('h3', {}, 'Practice problems on other sites'), h('p', { class: 'quiet' }, 'Title and link only. Correctness depends on that site\u2019s judge; nothing here is execution-verified.'), h('div', { class: 'listpanel' }, x.probs.map(r => rowItem(r.title, pill(r.difficulty), extLink(r)))), h('div', {}, btn('Search all external problems for this topic', () => goPractice('external', { topic: n.id }), 'small', { id: 'bExtFind' })));
  } else if (s.id === 'recall') {
    box.append(h('h2', {}, 'Knowledge checks'), h('p', { class: 'quiet' }, 'Your first click is your answer: it is saved, then the explanation appears. Fixed answers, no AI call. Results are learning only.'), newNote(n) || '', h('div', { class: 'listpanel' }, x.checks.map((id, i) => { const q = itemOf(id), st = checkState(id), nw = isNewCheck(id); const nm = checkName(q, i); return rowItem(nm, nm === q.title ? `Question ${i + 1} \u00b7 ${q.difficulty}` : q.difficulty, [pill(st === 'passed' ? 'last answer correct' : st === 'missed' ? 'last answer wrong' : nw ? 'new, not tried yet' : 'not tried', st === 'passed' ? 'ok' : st === 'missed' ? 'warn' : nw ? 'st-prog' : 'st-none'), h('button', { type: 'button', class: 'btn', id: 'chk-' + id, 'aria-label': (st === 'new' ? 'Answer: ' : 'Answer again: ') + nm, onclick: () => openCheck(id, n.id) }, st === 'new' ? 'Answer' : 'Answer again')]); })));
    const odd = S.badChecks.filter(c => c.questionRef && [...x.checks, ...pastIds(n)].includes(String(c.questionRef.itemId))).length; if (odd) box.append(h('p', { class: 'quiet', id: 'badChecks' }, `${plural(odd, 'saved answer')} ${odd === 1 ? 'does' : 'do'} not match the approved question. ${odd === 1 ? 'It is' : 'They are'} kept unchanged, but not shown and not counted.`));
    const old = pastChecks(n); if (old.length) box.append(h('details', { id: 'pastChecks' }, h('summary', {}, `Your answers to earlier versions (${old.length})`), h('p', { class: 'quiet' }, 'These questions were later replaced, or their wording or explanation was updated. Your answers are kept with the question and explanation you saw. A replaced question is not scheduled for review.'), h('div', { class: 'listpanel' }, old.map(c => { const q = pinned(c.questionRef).item; return rowItem(q.title, fmtDate(c.submittedAt), [pill(c.correct ? 'correct' : 'wrong', c.correct ? 'ok' : 'warn'), btn('View answer', () => { S.chk = { itemId: q.id, nodeId: n.id, checkId: c.id, contentHash: c.questionRef.contentHash }; setPage('check'); }, 'small', { 'data-past': q.id, 'aria-label': 'View answer: ' + q.title })]); }))));
  } else if (s.id === 'apply') {
    box.append(h('h2', {}, 'Guided practice'), h('p', { class: 'quiet' }, 'Guided attempts are recorded as aided. They are learning evidence, not an independent assessment.'), h('div', { class: 'listpanel' }, heldLast(x.drills).map(id => { const d = itemOf(id); return rowItem(d.title, [pill(d.difficulty), ' ', ({ c: 'C', cpp: 'C++', java: 'Java' })[d.language] || ''], h('button', { type: 'button', class: 'btn', 'data-pg': 'begin', 'data-drill': id, 'aria-label': 'Start guided: ' + d.title, onclick: e => begin(id, 'guided', e.currentTarget) }, 'Start guided'), heldNote(id)); })));
  } else if (s.id === 'transfer') box.append(h('h2', {}, 'Independent practice'), h('p', { id: 'transferText' }, tr.text), tr.go ? h('div', {}, btn(tr.label, tr.go, 'primary', { id: 'transferGo' })) : '', h('p', { class: 'quiet' }, 'Independent work is kept separate from guided evidence.'));
  else if (s.id === 'retain') box.append(h('h2', {}, 'Review schedule'), h('p', {}, !x.checks.length ? 'This topic has no knowledge checks, so nothing is scheduled.' : m.due ? 'A review is due now.' : m.nextDue ? `Next scheduled check: ${m.nextDue}.` : 'Spaced reviews begin after your first answered check.'), h('p', { class: 'quiet' }, 'Only answered checks set the schedule. Reading never does.'), x.checks.length ? h('div', {}, btn('Open knowledge checks', () => open('recall'))) : '');
  else {
    const first = k => (secs.find(q => q.kind === k) || {}).id, to = { Diagnose: first('recall'), Understand: first('lesson'), Compare: first('sheet'), Apply: first('apply'), Transfer: 'transfer', Defend: first('sheet'), Retain: 'retain' };
    box.append(h('h2', {}, 'Seven learning stages'), h('p', { class: 'quiet' }, 'A guide, not a completion sequence. Status comes only from recorded checks, drills, weaknesses and reviews. Reading a lesson or opening a link is never recorded and never counts as mastery.'), h('div', { class: 'listpanel', id: 'stageBox' }, LEARN.stageLabels(nodeEvidence(n, { nextDue: new Map([[n.id, m.nextDue]]) })).map(q => rowItem([q.stage, q.recorded ? h('span', { class: 'rec' }, ' (recorded)') : null], q.stage === 'Transfer' && !q.recorded ? tr.text : q.note, to[q.stage] ? btn('Open', () => open(to[q.stage]), '', { 'aria-label': 'Open: ' + q.stage }) : null))), evLine(n, m), h('p', { class: 'small-text' }, 'Skills: ', n.skills.map(k => skillPill(k))));
  }
  return box;
}
function pTopic(root) {
  const n = nodeById(S.arg); if (!n) { root.append(pageHead('Topic not found'), installNotice(), h('div', {}, btn('Open All topics', () => setPage('all'), 'primary'))); return; }
  const a = areaOf(n.id), o = UI.origin[n.id], x = partsOf(n), m = nodeModels().get(n.id), secs = topicSections(n, x, m);
  root.append(pageHead(n.title, '', [a ? [AREA_NAME[a], () => goArea(a)] : ['All topics', () => setPage('all')]], [o ? h('button', { type: 'button', class: 'btn', id: 'topicBack', onclick: () => goOrigin(o) }, '\u2190 Back to ' + originName(o)) : null]));
  const miss = [...n.resources, ...n.checkIds, ...n.drillIds, ...(n.cheatSheetId ? [n.cheatSheetId] : [])].filter(id => !itemOf(id));
  if (miss.length) root.append(h('div', { class: 'notice', id: 'topicMissing', role: 'status' }, h('strong', {}, `${plural(miss.length, 'linked item')} ${miss.length > 1 ? 'are' : 'is'} not available`), h('p', {}, 'Not installed, or a stored copy failed a check. Install the bundled content to repair it.'), h('div', {}, btn('Open Content management', () => setPage('library'), 'primary'))));
  root.append(connectionStrip(n, m)); const lay = h('div', { class: 'lesson-layout' }); root.append(lay);
  const open = id => { UI.sec[n.id] = id; draw(); const c = byId('lesson-content'); c.focus({ preventScroll: true }); if (c.getBoundingClientRect().top < 80 || innerWidth < 900) c.scrollIntoView({ block: 'start' }); syncPend(); };
  const draw = () => {
    let k = secs.findIndex(s => s.id === UI.sec[n.id]); if (k < 0) k = 0; const s = secs[k]; let g = '';
    const nav = h('div', { class: 'outline-nav', role: 'navigation', 'aria-label': 'Topic sections' }, secs.flatMap(q => { const hd = q.group !== g ? h('p', { class: 'sectionlabel' }, g = q.group) : null; return [hd, h('button', { type: 'button', 'data-open': q.id, class: q === s ? 'selected' : '', 'aria-current': q === s ? 'true' : null, onclick: () => open(q.id) }, q.label)].filter(Boolean); }));
    const top = (lay.querySelector('.outline-nav') || {}).scrollTop || 0, step = (q, t, side) => q ? h('button', { type: 'button', class: 'btn', 'data-step': side, onclick: () => open(q.id) }, t) : h('span', {});
    const was = lay.querySelector('.lesson-nav'), wide = innerWidth >= 900; /* on a small screen the section list folds away so the lesson comes first */
    lay.replaceChildren(h('details', { class: 'panel lesson-nav', open: wide ? !was || was.open : false }, h('summary', {}, 'In this topic', h('span', { class: 'here' }, s.label)), nav), h('div', { class: 'reading' }, drawSection(n, x, m, s, secs, open), h('div', { class: 'reading-footer' }, step(secs[k - 1], '\u2190 ' + ((secs[k - 1] || {}).label || ''), 'prev'), step(secs[k + 1], ((secs[k + 1] || {}).label || '') + ' \u2192', 'next')))); nav.scrollTop = top;
  };
  draw();
}
function pConnections(root) {
  const n = nodeById(S.arg); if (!n) return pTopic(root); const a = areaOf(n.id), m = nodeModels().get(n.id), linked = preOf(n).length + leadsOf(n.id).length;
  root.append(pageHead('Relationships', `What ${n.title} builds on, and what builds on it.`, [a ? [AREA_NAME[a], () => goArea(a)] : ['All topics', () => setPage('all')], [n.title, () => setPage('topic', n.id)]], [btn('Return to topic', () => setPage('topic', n.id), 'primary', { id: 'bToTopic' })]));
  root.append(linked ? mapPanel('topic:' + n.id, 'topic:' + n.id, { heading: n.title }) : connectionStrip(n, m, true));
}

/* ---------- knowledge check ---------- */
function pCheck(root) {
  const c = S.chk, rec = c && [...S.checks, ...S.badChecks].find(x => x.id === c.checkId), snap = c && (rec ? pinned(rec.questionRef) : S.items.get(c.itemId)); if (c) $('view').dataset.rec = c.checkId; if (c && !rec && !checkIsLive(c)) { root.append(pageHead('This question changed'), h('p', { id: 'chkMoved' }, 'It was updated or replaced after you opened it. Nothing was saved.'), h('div', {}, btn('Back to the questions', () => c.nodeId && nodeById(c.nodeId) ? openSection(c.nodeId, 'recall') : setPage('all'), 'primary'))); return; } if (rec && !snap) { root.append(pageHead('This saved answer cannot be shown'), h('p', { id: 'chkLost' }, S.badChecks.includes(rec) ? 'Its reference does not match the approved question, so no question is shown for it. The record is kept unchanged and does not count as a result.' : LOST_Q + '. Your saved answer is kept.'), h('div', {}, btn('Back', () => c.nodeId && nodeById(c.nodeId) ? openSection(c.nodeId, 'recall') : setPage('all'), 'primary'))); return; } if (!snap) { root.append(pageHead('No check selected'), h('div', {}, btn('Open All topics', () => setPage('all'), 'primary'))); return; }
  const it = snap.item, live = activeChecks().has(c.itemId), now1 = S.items.get(c.itemId), past = rec && !(live && now1 && now1.contentHash === rec.questionRef.contentHash), order = rec ? rec.order : shuffleOrder(it.options.length, c.checkId), n = c.nodeId && nodeById(c.nodeId), a = n && areaOf(n.id);
  const ids = n ? n.checkIds.filter(i => itemOf(i)) : [], at = ids.indexOf(c.itemId), next = at >= 0 ? ids[at + 1] : null, back = () => n ? openSection(n.id, 'recall') : setPage('all');
  const nm = at >= 0 ? checkName(it, at) : it.title;
  root.append(pageHead(nm, '', [a ? [AREA_NAME[a], () => goArea(a)] : ['All topics', () => setPage('all')], ...(n ? [[n.title, () => setPage('topic', n.id)]] : [])]));
  const box = h('div', { class: 'opt-group', role: 'group', 'aria-label': 'Answer options' }, order.map((orig, d) => { const right = rec && orig === it.private.answerIndex, mine = rec && orig === rec.selectedIndex;
    return h('button', { type: 'button', class: 'answer-option' + (rec ? right ? ' correct' : mine ? ' wrong' : '' : ' opt'), disabled: !!rec, 'data-d': d, 'data-pg': 'check', onclick: e => answerCheck(d, e.currentTarget) }, h('span', { class: 'option-letter' }, String.fromCharCode(65 + d)), h('span', { class: 'option-text' }, it.options[orig]), rec && (right || mine) ? h('span', { class: 'option-tag' }, right ? mine ? '\u2713 Your answer, correct' : '\u2713 Correct answer' : '\u2715 Your answer') : null); }));
  root.append(h('div', { class: 'panel flow check-panel' }, h('p', { class: 'eyebrow' }, (past ? `Earlier version, answered ${fmtDate(rec.submittedAt)} \u00b7 ` : at >= 0 ? `Question ${at + 1} of ${ids.length} \u00b7 ` : '') + it.difficulty), h('p', { class: 'prompt check-prompt', id: 'chkPrompt' }, idText(it.prompt, false)), box,
    rec ? h('div', { id: 'chkResult', class: 'notice ' + (rec.correct ? 'success' : 'danger') }, h('h2', {}, rec.correct ? 'Correct' : 'Not quite'), h('p', {}, idText(it.private.rationale, false))) : h('p', { class: 'quiet' }, 'Your first click is your answer. The explanation appears after it is saved.'),
    rec && it.source.url ? h('p', { class: 'small-text' }, extLink(it)) : null, h('div', { class: 'page-actions' }, rec && next && !past ? btn('Next question', () => openCheck(next, c.nodeId), 'primary', { id: 'chkNext' }) : null, rec && live ? btn(past ? 'Answer the current version' : 'Try again (new attempt)', () => openCheck(c.itemId, c.nodeId), next ? '' : 'primary', { id: 'chkRetry' }) : null, btn(n ? 'Back to the questions' : 'All topics', back, '', { id: 'chkBack' }), n && !!x0(n) ? h('button', { type: 'button', class: 'lnk', onclick: () => openSection(n.id, x0(n)) }, 'Review the first lesson') : null), h('p', { class: 'small-text' }, 'Learning only. This result does not change your weaknesses, clearance or mastery.')));
}
const x0 = n => (partsOf(n).cards[0] || {}).id;

/* ---------- lesson text: authored text becomes paragraphs, lists, tables and code. Inert: never executed, wording unchanged. ---------- */
const CODE_NAME = { java: 'Java', cpp: 'C++', c: 'C', sql: 'SQL', text: 'Trace or output' };
function codeBox(code, lang) { const t = CODE_NAME[lang] || lang || 'Code'; return h('div', { class: 'codebox' }, h('div', { class: 'codehead' }, t), h('pre', { tabindex: '0', role: 'region', 'aria-label': t }, h('code', {}, code))); }
function renderBody(text, opt) {
  const lk = !(opt && opt.links === false), box = h('div', { class: 'body' }), rows = String(text).split(/\r?\n/), T = t => idText(t, lk);
  const lbl = l => { const m = /^([^\u2022\u00b7\n.?!]{2,44}?) [\u2022\u00b7] /.exec(l); return m ? m[1].length + 2 : 0; }, isFig = j => { const l = (rows[j] || '').trim(); return /^Illustrative( |$)/.test(l) && ((opt && opt.figures && /\u2192|->/.test((rows[j + 1] || '').trim())) || !/\u2022|\u00b7/.test(l)); }, bar = l => l !== undefined && l.includes(' | ');
  const literal = l => { const t = (l || '').trim(); return !!t && t.length <= 60 && !/[.?!:]$|\u2022|\u00b7|\u2192|->|^Illustrative|^```|^[-*] | \| /.test(t); };
  let list = null; const LI = /^([-*\u2022]|\d+[.)])\s+(.*)$/;
  for (let i = 0; i < rows.length; i++) {
    const line = rows[i].trim(); if (!line) { list = null; continue; }
    const f = /^```(\w*)$/.exec(line);
    if (f) { const code = []; while (++i < rows.length && rows[i].trim() !== '```') code.push(rows[i]); box.append(codeBox(code.join('\n'), f[1])); list = null; continue; }
    if (isFig(i)) { const a = []; while (/\u2192|->/.test((rows[i + 1] || '').trim())) a.push(rows[++i].trim()); list = null;
      if (!a.length) { /* a heading without a diagram: commands, a trace or fields go in a text box, prose stays prose */
        const nx = (rows[i + 1] || '').trim(), kv = nx.split(', '); if (kv.length > 1 && kv.every(q => /^\w+ = /.test(q))) { i++; a.push(...kv.map((q, k) => k < kv.length - 1 ? q + ',' : q)); } else while (literal(rows[i + 1])) a.push(rows[++i].trim());
        if (a.length) box.append(codeBox(a.join('\n'), line)); else box.append(h('p', { class: 'example-title' }, line)); continue;
      }
      box.append(h('figure', { class: 'diagram', role: 'group', 'aria-label': line + ' (text diagram)' }, h('figcaption', {}, line), h('pre', { tabindex: '0' }, a.join('\n')))); list = null; continue; }
    if (bar(rows[i]) && bar(rows[i + 1])) {
      const t = [rows[i]]; while (bar(rows[i + 1])) t.push(rows[++i]); const c = t.map(r => r.split(' | ').map(q => q.trim())); list = null;
      if (c.every(r => r.length === c[0].length)) box.append(h('div', { class: 'table-wrap', tabindex: '0', role: 'region', 'aria-label': 'Table: ' + c[0].filter(Boolean).join(', ') }, h('table', { class: 'data-table' }, h('thead', {}, h('tr', {}, c[0].map(q => h('th', { scope: 'col' }, T(q))))), h('tbody', {}, c.slice(1).map(r => h('tr', {}, r.map(q => h('td', {}, T(q)))))))));
      else box.append(...t.map(r => h('p', {}, T(r.trim())))); continue;
    }
    const b = LI.exec(line);
    if (b) { const num = /\d/.test(b[1]), tag = num ? 'OL' : 'UL'; if (!list || list.tagName !== tag) { list = h(tag.toLowerCase(), {}); box.append(list); } list.append(h('li', num ? { value: parseInt(b[1], 10) } : {}, T(b[2]))); continue; }
    list = null; const k = lbl(line), cls = /^If /.test(line) ? 'rule' : null; box.append(k ? h('p', { class: cls }, h('span', { class: 'lbl' }, T(line.slice(0, k - 1))), T(line.slice(k - 1))) : h('p', { class: cls }, T(line)));
  }
  [...box.children].forEach(c => c.after('\n')); /* keeps one line per block in the text content */
  return box;
}
