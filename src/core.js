/* ===== CORE: pure logic, contract v1.2.0. No DOM, no platform calls. Tested in Node and shipped verbatim in the page. ===== */
const CONTRACT = '1.3.0';
const ID_RE = /^[a-z0-9][a-z0-9._-]{2,63}$/;
const ATT_RE = /^att-[0-9a-z]{26}$/;
const SUB_RE = /^(att-[0-9a-z]{26})-s([1-9][0-9]*)$/;
const GJOB_RE = /^(att-[0-9a-z]{26}-s[1-9][0-9]*)-g-([a-z0-9][a-z0-9._-]*)-v([1-9][0-9]*)$/;
const TYPES = ['coding', 'mcq', 'short-answer', 'debugging', 'sql', 'design', 'ood', 'behavioral', 'ai-assisted', 'foundation'];
const OPEN_TYPES = ['short-answer', 'debugging', 'design', 'ood', 'behavioral', 'ai-assisted', 'coding'];
const VERDICTS = ['NO_HIRE', 'LEAN_NO_HIRE', 'LEAN_HIRE', 'HIRE', 'STRONG_HIRE']; // ordinal, low to high
const STATUSES = ['assessed', 'not_demonstrated', 'not_assessed', 'not_applicable'];
const APPLIC = ['always', 'if-code-submitted', 'if-execution-recorded', 'if-ai-assist-allowed'];
const norm = s => String(s == null ? '' : s).split(/\s+/).filter(Boolean).join(' ');

/* ---------- canonical JSON and hashing (matches Python json.dumps(sort_keys, separators, ensure_ascii)) ---------- */
function canonJSON(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (typeof v === 'number') { if (!Number.isFinite(v)) throw new Error('non-finite number'); return JSON.stringify(v); }
  if (typeof v === 'string') return JSON.stringify(v).replace(/[^\x20-\x7e]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  if (Array.isArray(v)) return '[' + v.map(canonJSON).join(',') + ']';
  return '{' + Object.keys(v).sort().map(k => canonJSON(k) + ':' + canonJSON(v[k])).join(',') + '}';
}
async function sha256hex(s) {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const chash = async o => 'sha256:' + await sha256hex(canonJSON(o));
async function submissionKey(attemptId, s) {
  return 'sha256:' + await sha256hex(attemptId + await chash({ answer: s.answer, code: s.code, execution: s.execution }));
}
const B32 = '0123456789abcdefghjkmnpqrstvwxyz';
function newAttemptId(nowMs = Date.now()) {
  let t = nowMs, ts = '';
  for (let i = 0; i < 10; i++) { ts = B32[t % 32] + ts; t = Math.floor(t / 32); }
  const r = new Uint8Array(16); globalThis.crypto.getRandomValues(r);
  return 'att-' + ts + [...r].map(b => B32[b % 32]).join('');
}
const gradingJobId = (submissionId, rubricId, v) => `${submissionId}-g-${rubricId}-v${v}`;
const reviewId = (submissionId, rubricId, v, k = 1) => `${submissionId}-r-${rubricId}-v${v}-${k}`;

/* ---------- vocabulary ---------- */
function vVocab(v) {
  const e = [];
  if (!v || typeof v !== 'object' || Array.isArray(v)) return ['vocab is not an object'];
  if (v.schemaVersion !== 1) e.push('unsupported schemaVersion');
  if (!/^\d+\.\d+\.\d+$/.test(String(v.vocabVersion))) e.push('vocabVersion not semver');
  for (const k of ['skills', 'causes']) {
    if (!Array.isArray(v[k]) || !v[k].length) { e.push(k + ' must be a non-empty array'); continue; }
    if (new Set(v[k]).size !== v[k].length) e.push(k + ' has duplicates');
    if (v[k].some(x => !ID_RE.test(String(x)))) e.push(k + ' has an invalid id');
  }
  const extra = Object.keys(v).filter(k => !['schemaVersion', 'vocabVersion', 'skills', 'causes'].includes(k));
  if (extra.length) e.push('unknown fields ' + extra.sort().join(','));
  return e;
}

/* ===== 1.3.0 (additive): language c/cpp, toolchain, systems drill profile (contract section 2.7) ===== */
const LANGS = ['java', 'c', 'cpp'], SAN_LIST = ['address', 'undefined', 'thread', 'memory', 'leak'], SYS_STD = { c: 'c17', cpp: 'c++20' };
const isSystems = it => it && ['coding', 'debugging'].includes(it.type) && (it.language === 'c' || it.language === 'cpp');
const RUNLOG_KEYS = ['casesPassed', 'casesTotal', 'checkedAt', 'command', 'kind', 'outputHash', 'runtime'];
function sysItem(it, link, e) {
  const t = it.type, codeish = t === 'coding' || t === 'debugging';
  if ('language' in it) {
    if (!codeish) e.push('language only applies to coding and debugging items (1.3.0)');
    else if (typeof it.language !== 'string' || !LANGS.includes(it.language)) e.push('language must be exactly java, c or cpp (1.3.0)');
  }
  const sys = isSystems(it);
  if ('toolchain' in it) {
    if (!(t === 'coding' && sys && !link)) e.push('toolchain is only allowed on original c or cpp coding items (1.3.0)');
    else toolchainErrors(it, e);
  } else if (t === 'coding' && sys && !link) e.push('toolchain is required for c and cpp drills (1.3.0)');
  if (it.rubricId === 'coding-systems' && !(t === 'coding' && sys)) e.push('rubric coding-systems requires a c or cpp coding item (1.3.0)');
  if (t === 'coding' && sys && !link) {
    if (it.rubricId !== 'coding-systems') e.push('c and cpp drills must use rubricId coding-systems, with no Java fallback (1.3.0)');
    if (!Array.isArray(it.modes) || it.modes.some(m => !['learn', 'guided'].includes(m))) e.push('systems drills in this release allow only modes learn and guided (1.3.0)');
    if (it.source && it.source.kind !== 'original') e.push('systems drills must be original in this release (1.3.0)');
  }
}
function toolchainErrors(it, e) {
  const tc = it.toolchain;
  if (!tc || typeof tc !== 'object' || Array.isArray(tc)) { e.push('toolchain must be an object'); return; }
  const extra = Object.keys(tc).filter(k => !['standard', 'compilers', 'build', 'sanitizers'].includes(k)); if (extra.length) e.push('toolchain has unknown fields ' + extra.sort().join(','));
  if (tc.standard !== SYS_STD[it.language]) e.push(`toolchain.standard must be ${SYS_STD[it.language]} for language ${it.language}`);
  if (!Array.isArray(tc.compilers) || !tc.compilers.length || tc.compilers.some(c => typeof c !== 'string' || !/^[a-z][a-z0-9+_-]*\s\d+(\.\d+){0,3}$/i.test(c))) e.push('toolchain.compilers must be a non-empty list of versioned names such as "gcc 14.2.0"');
  else if (new Set(tc.compilers.map(c => c.toLowerCase())).size !== tc.compilers.length) e.push('toolchain.compilers has duplicates');
  if (typeof tc.build !== 'string' || !tc.build.trim() || tc.build.length > 400 || /[\r\n\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(tc.build)) e.push('toolchain.build must be one line of plain text (400 characters at most)');
  if (!Array.isArray(tc.sanitizers) || tc.sanitizers.some(x => !SAN_LIST.includes(x))) e.push('toolchain.sanitizers must be a list from ' + SAN_LIST.join(', '));
  else if (new Set(tc.sanitizers).size !== tc.sanitizers.length) e.push('toolchain.sanitizers has duplicates');
}
function runConfig(ev) { // family and sanitizer set read from the host compile command of one run-log
  const host = String(ev.command || '').split(' | ')[0], fam = /(^|[\s/])clang(\+\+)?(-\d+)?(?=\s)/.test(host) ? 'clang' : /(^|[\s/])g(cc|\+\+)(-\d+)?(?=\s)/.test(host) ? 'gcc' : null; /* gcc family: gcc or g++; clang family: clang or clang++ (4A.0b: the C++ drivers) */
  const m = /-fsanitize=([a-z,]+)/.exec(host);
  return { fam, san: m ? m[1].split(',').sort().join(',') : '' };
}
function systemsEvidence(it, v, e) { // extends the section 2.4 requirement for verified c/cpp coding items
  const rl = (v.evidence || []).filter(x => x && x.kind === 'run-log');
  if (rl.some(x => Object.keys(x).some(k => !RUNLOG_KEYS.includes(k)))) e.push('run-log has undeclared keys (1.3.0 systems profile)');
  if (rl.length < 4) { e.push('verified systems drill needs at least four distinct run-log configurations (1.3.0)'); return; }
  const cfg = rl.map(runConfig), keys = rl.map((x, i) => cfg[i].fam + '|' + cfg[i].san + '|' + x.runtime);
  if (new Set(keys).size !== rl.length || new Set(rl.map(x => x.command)).size !== rl.length) e.push('run-log configurations must be distinct (1.3.0)');
  if (cfg.some(c => !c.fam)) e.push('every run-log command must name gcc or clang (1.3.0)');
  if (rl.some(x => !(Number.isInteger(x.casesTotal) && x.casesTotal >= 10 && x.casesPassed === x.casesTotal && HASH_RE.test(String(x.outputHash || ''))))) e.push('every systems run-log needs at least 10 cases, all passed, and a sha256 output hash (1.3.0)');
  if (new Set(rl.map(x => x.casesTotal)).size > 1) e.push('all configurations must run the same suite (equal casesTotal) (1.3.0)');
  for (const fam of ['gcc', 'clang']) {
    if (!cfg.some(c => c.fam === fam && c.san === '')) e.push(`missing a warning-clean default build for ${fam} (1.3.0)`);
    if (!cfg.some(c => c.fam === fam && c.san === 'address,undefined')) e.push(`missing an address+undefined build for ${fam} (1.3.0)`);
    if (!(it.toolchain && (it.toolchain.compilers || []).some(c => (fam === 'gcc' ? /^(gcc|g\+\+)\b|^(gcc|g\+\+)(?=[ -])/ : /^clang/).test(c.toLowerCase())))) e.push(`toolchain.compilers must list ${fam}`);
  }
  rl.forEach((x, i) => { if (/-fsanitize=[a-z,]*address/.test(String(x.command))) { if (/detect_leaks=0/.test(x.command) || !/detect_leaks=1/.test(x.command)) e.push('address builds must show leak detection enabled (detect_leaks=1) (1.3.0)'); } });
  const tc = it.toolchain || {}; if (!((tc.sanitizers || []).includes('address') && (tc.sanitizers || []).includes('undefined'))) e.push('toolchain.sanitizers must list address and undefined');
}
/* Systems capture (contract 4.3, 1.3.0 amendment): pure classification, then the log is built here, never parsed back. */
const SYS_COVERAGE = ['default', ...SAN_LIST];
const ctrlBad = x => /[\r\n\[\]\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(String(x));
function requiredCoverage(item) { const s = (item.toolchain && item.toolchain.sanitizers) || []; return ['default', ...['address', 'undefined', 'leak'].filter(x => s.includes(x))]; }
function classifySystemsRun(inp) {
  const n = x => (typeof x === 'number' && Number.isInteger(x) && x >= 0) ? x : null;
  const c = inp.counts || {}, planned = n(c.planned), passed = n(c.passed), failed = n(c.failed), finding = inp.finding === true, startup = inp.startupFailure === true;
  const cov = new Set(inp.coverage || []), req = inp.required || ['default'];
  if ((inp.coverage || []).some(x => !SYS_COVERAGE.includes(x))) return { ok: false, error: 'Unknown build coverage.' };
  if (planned === null || passed === null || failed === null) return { ok: false, error: 'Enter whole numbers (0 or more) for planned, passed and failed tests.' };
  if (planned < 1) return { ok: false, error: 'Planned tests must be at least 1.' };
  if (passed + failed > planned) return { ok: false, error: 'Passed plus failed cannot exceed the planned tests.' };
  const unrun = planned - passed - failed;
  if (finding) return { ok: true, result: 'failed', unrun, reason: 'a defect was reported, so the result is failed even when every test passed' };
  if (startup && passed + failed > 0) return { ok: false, error: 'A startup failure means no test ran. Fix the counts or untick the startup failure.' };
  if (passed + failed === 0) return startup ? { ok: true, absent: true, reason: 'the tool or build failed to start and nothing ran' } : { ok: false, error: 'No test was actually run. Choose "No run recorded", or tick the startup failure box.' };
  if (failed > 0) return { ok: true, result: 'failed', unrun, reason: 'at least one test failed' };
  if (unrun > 0) return { ok: true, result: 'partial', unrun, reason: 'some planned tests did not run' };
  const miss = req.filter(x => !cov.has(x));
  if (miss.length) return { ok: true, result: 'partial', unrun, reason: 'required coverage was not run: ' + miss.join(', ') };
  return { ok: true, result: 'passed', unrun, reason: 'all planned tests passed with every required build run and no defect reported' };
}
function buildSystemsExecution(inp) {
  const cl = classifySystemsRun(inp); if (!cl.ok) return cl;
  for (const [k, v] of [['compiler', inp.compiler], ['flags', inp.flags], ['where', inp.where]]) if (ctrlBad(v || '')) return { ok: false, error: `The ${k} field may not contain line breaks, brackets or control characters.` };
  const at = inp.recordedAt;
  if (cl.absent) return { ok: true, execution: { provenance: 'absent', result: 'unknown', envFailure: 'startup failed: ' + String(inp.compiler || 'tool not named').slice(0, 80) } };
  const c = inp.counts, cov = (inp.coverage || []).slice().sort(), line1 = `[counts: planned ${c.planned}, passed ${c.passed}, failed ${c.failed}, not run ${cl.unrun} -> ${cl.result}]`;
  const line2 = `[env: language ${inp.language}; compiler ${inp.compiler || 'not stated'}; flags ${inp.flags || 'not stated'}; coverage ${cov.join('+') || 'none'}; finding ${inp.finding === true ? 'reported' : 'none'}; startup ${inp.startupFailure === true ? 'failed' : 'ok'}]`;
  const pasted = String(inp.pasted || '').split('\n').map(l => /^\s*\[(counts|env):/i.test(l) ? '(pasted) ' + l : l).join('\n');
  return { ok: true, result: cl.result, execution: { provenance: 'self-reported', result: cl.result, where: inp.where || '', log: line1 + '\n' + line2 + (pasted ? '\n' + pasted : ''), recordedAt: at } };
}
/* Learning paths asset (contract 4.5, 1.3.0): display only, validated against the matching tree */
function vPaths(p, tree) {
  const e = [];
  if (!p || typeof p !== 'object' || Array.isArray(p)) return ['paths is not an object'];
  if (p.schemaVersion !== 1) e.push('unsupported schemaVersion');
  if (!/^\d+\.\d+\.\d+$/.test(String(p.pathsVersion))) e.push('pathsVersion not semver');
  const ex = Object.keys(p).filter(k => !['schemaVersion', 'pathsVersion', 'paths'].includes(k)); if (ex.length) e.push('unknown fields ' + ex.sort().join(','));
  if (!Array.isArray(p.paths) || !p.paths.length) return e.concat('paths must be a non-empty array');
  const ids = new Set(), nodes = new Set(((tree && tree.nodes) || []).map(n => n.id));
  for (const q of p.paths) {
    if (!q || !ID_RE.test(String(q.id || ''))) { e.push('bad path id'); continue; }
    if (ids.has(q.id)) e.push('duplicate path ' + q.id); ids.add(q.id);
    const x = Object.keys(q).filter(k => !['id', 'title', 'summary', 'steps'].includes(k)); if (x.length) e.push(`${q.id}: unknown fields ${x.sort().join(',')}`);
    if (typeof q.title !== 'string' || !q.title.trim() || typeof q.summary !== 'string') e.push(q.id + ': title and summary required');
    if (!Array.isArray(q.steps) || !q.steps.length) { e.push(q.id + ': steps required'); continue; }
    const seen = new Set(), auds = new Set();
    for (const st of q.steps) {
      const y = Object.keys(st || {}).filter(k => !['nodeId', 'tier', 'audience'].includes(k)); if (y.length) e.push(`${q.id}: unknown step fields ${y.sort().join(',')}`);
      if (!st || !nodes.has(st.nodeId)) e.push(`${q.id}: unknown or unreleased node ${st && st.nodeId}`);
      else { if (seen.has(st.nodeId)) e.push(`${q.id}: repeated node ${st.nodeId}`); seen.add(st.nodeId); }
      if (!['core', 'next', 'stretch'].includes(st && st.tier)) e.push(`${q.id}: bad tier`);
      if (!Array.isArray(st && st.audience) || st.audience.length !== 1 || !['internship', 'fulltime'].includes(st.audience[0])) e.push(`${q.id}: audience must be one of internship or fulltime`); else auds.add(st.audience[0]);
    }
    if (auds.size > 1) e.push(`${q.id}: one audience per path`);
  }
  return e;
}

/* ---------- content pack (C2, C5, C6) ---------- */
const REQ = {
  'coding:false': { scope: ['source', 'execution'], ev: 'runlog10', priv: ['referenceSolution', 'tests'] },
  'coding:true': { scope: ['source', 'link-only'], ev: null, priv: [] },
  'debugging:true': { scope: ['source', 'link-only'], ev: null, priv: [] },
  'debugging:false': { scope: ['source', 'execution'], ev: 'runlog', priv: ['buggyCode', 'fixedCode', 'tests'] },
  'sql:false': { scope: ['source', 'execution'], ev: 'runlog', priv: ['expectedRows'] },
  'mcq:false': { scope: ['source', 'answer-review'], ev: 'cite+review', priv: ['answerIndex', 'rationale'] },
  'short-answer:false': { scope: ['source', 'answer-review'], ev: 'cite+review', priv: ['acceptedPoints'] },
  'foundation:false': { scope: ['source', 'answer-review'], ev: 'cite+review', priv: [] },
  'design:false': { scope: ['source', 'rubric-fit'], ev: 'review', priv: ['strongAnswerOutline'] },
  'ood:false': { scope: ['source', 'rubric-fit'], ev: 'review', priv: ['strongAnswerOutline'] },
  'behavioral:false': { scope: ['source', 'rubric-fit'], ev: 'review', priv: ['strongAnswerOutline'] },
  'ai-assisted:false': { scope: ['source', 'execution', 'rubric-fit'], ev: 'runlog+review', priv: ['tests'] },
};
const HASH_RE = /^sha256:[0-9a-f]{64}$/;
function evidenceOk(kind, ev, method) {
  const rl = ev.filter(e => e && e.kind === 'run-log');
  const good = e => ['command', 'runtime', 'outputHash', 'checkedAt'].every(k => e[k] != null && e[k] !== '') && Number.isInteger(e.casesTotal) && e.casesTotal > 0 && e.casesPassed === e.casesTotal && HASH_RE.test(e.outputHash);
  const cites = ev.filter(e => e && e.kind === 'citation' && String(e.url || '').startsWith('https://') && e.section && e.checkedAt);
  const revs = ev.filter(e => e && e.kind === 'review' && e.reviewer && e.summary);
  switch (kind) {
    case 'runlog10': return rl.some(e => good(e) && (e.casesTotal >= 10 || String(method || '').includes('fewer cases:')));
    case 'runlog': return rl.some(good);
    case 'cite+review': return cites.length > 0 && revs.length > 0;
    case 'review': return revs.length > 0;
    case 'runlog+review': return rl.some(good) && revs.length > 0;
    default: return true;
  }
}
function vItem(it, vis, vocab) {
  const e = [];
  if (!it || typeof it !== 'object') return ['item is not an object'];
  if (!ID_RE.test(String(it.id || ''))) return ['bad item id'];
  if (!Number.isInteger(it.itemVersion) || it.itemVersion < 1) e.push('itemVersion must be integer >= 1 (C2)');
  const t = it.type;
  if (!TYPES.includes(t)) return e.concat('unknown type');
  if (typeof it.title !== 'string' || !it.title.trim()) e.push('title required');
  if (!['easy', 'medium', 'hard'].includes(it.difficulty)) e.push('difficulty must be easy, medium or hard');
  if (!Array.isArray(it.modes) || !it.modes.length || it.modes.some(m => !['learn', 'guided', 'timed', 'mock'].includes(m))) e.push('modes must be a non-empty subset of learn, guided, timed, mock');
  if (!Array.isArray(it.skills) || it.skills.length < 1 || it.skills.length > 6 || new Set(it.skills).size !== it.skills.length || it.skills.some(s => !vocab.skills.includes(s))) e.push('skills must come from vocab (C4)');
  const s = it.source || {}, k = s.kind, link = k === 'canonical-link';
  if (!['original', 'licensed', 'canonical-link', 'personal-interview'].includes(k)) e.push('bad source.kind');
  if (link) {
    if (!String(s.url || '').startsWith('https://')) e.push('canonical-link needs https url');
    if (it.prompt !== null && it.prompt !== undefined) e.push('canonical-link prompt must be null (C6)');
    if (!['coding', 'debugging'].includes(t)) e.push('canonical-link only for coding/debugging');
  } else if (!it.prompt) e.push('prompt required unless canonical-link');
  if (k === 'licensed' && !(s.license && s.attribution && s.version)) e.push('licensed needs license, attribution, version');
  if (k === 'personal-interview' && (vis !== 'private' || !['generalized', 'permitted'].includes(s.confidentiality))) e.push('personal-interview only in private packs, never restricted (Q-08)');
  if (OPEN_TYPES.includes(t) && !link && !it.rubricId) e.push('rubricId required for open-ended type');
  if (t === 'mcq' && !(Array.isArray(it.options) && it.options.length >= 2 && it.options.length <= 6)) e.push('mcq needs 2-6 options');
  sysItem(it, link, e);
  const v = it.verification || {};
  if (!['draft', 'verified', 'flagged'].includes(v.status)) e.push('bad verification status');
  if (v.reviewer && v.reviewer.humanReviewed && v.reviewer.kind !== 'human') e.push('humanReviewed true requires a human reviewer');
  if (v.status === 'verified') {
    const req = REQ[t + ':' + link];
    if (!req) e.push('no verification rule for this type/source');
    else {
      const sc = v.scope || [];
      if (!req.scope.every(x => sc.includes(x))) e.push(`verified ${t}${link ? ' link-only' : ''} needs scope ${JSON.stringify([...req.scope].sort())} (C5)`);
      if (link && sc.includes('execution')) e.push('link-only item cannot claim execution scope (C6)');
      if (req.ev && !evidenceOk(req.ev, v.evidence || [], v.method)) e.push(`verified ${t} missing required evidence ${req.ev} (C5)`);
      const p = it.private || {}, miss = req.priv.filter(x => p[x] == null || p[x] === '' || (Array.isArray(p[x]) && !p[x].length));
      if (miss.length) e.push('verified item missing private ' + miss.join(',') + ' (C5)');
      if (isSystems(it) && t === 'coding' && !link) systemsEvidence(it, v, e);
      if (t === 'coding' && !link && p.tests && Number.isInteger(p.tests.cases)) {
        const rl = (v.evidence || []).find(x => x.kind === 'run-log');
        if (rl && rl.casesTotal !== p.tests.cases) e.push('private.tests.cases does not match run-log casesTotal');
      }
    }
  }
  return e;
}
async function vPack(p, vocab, installed, installedRubrics) {
  const e = [];
  if (!p || typeof p !== 'object' || Array.isArray(p)) return ['pack is not an object'];
  if (p.schemaVersion !== 1) e.push('unsupported schemaVersion');
  if (!ID_RE.test(String(p.packId || ''))) e.push('bad packId');
  if (!/^\d+\.\d+\.\d+$/.test(String(p.packVersion || ''))) e.push('packVersion not semver');
  if (!['shareable', 'private'].includes(p.visibility)) e.push('visibility must be shareable or private');
  const extra = Object.keys(p).filter(k => !['schemaVersion', 'packId', 'packVersion', 'title', 'createdAt', 'author', 'visibility', 'items'].includes(k));
  if (extra.length) e.push('unknown fields ' + extra.sort().join(','));
  if (!Array.isArray(p.items)) return e.concat('items must be an array');
  const seen = new Set();
  for (const it of p.items) {
    const key = (it && it.id) + '@' + (it && it.itemVersion);
    if (seen.has(key)) e.push(`duplicate item ${it.id} v${it.itemVersion}`);
    seen.add(key);
    vItem(it, p.visibility, vocab).forEach(x => e.push(`${it && it.id}: ${x}`));
    if (installedRubrics && it && it.rubricId && !installedRubrics.has(it.rubricId)) e.push(`${it.id}: rubricId ${it.rubricId} is not installed`);
    if (installed && it && Number.isInteger(it.itemVersion)) {
      const old = installed.get(it.id + '@v' + it.itemVersion); // same key format as the stored items records
      if (old !== undefined && old !== await chash(it)) e.push(`${it.id} v${it.itemVersion} already installed with different content; bump itemVersion (C2)`);
    }
  }
  return e;
}

/* ---------- rubric and verdict function weighted-mean-v1 ---------- */
/* caps.when closed grammar. 1.1.0 adds exactly one literal: execution:partial (matches iff execution.result === 'partial', any provenance). */
const CAP_RE_V10 = /^(criterion:([a-z0-9-]+)(<=([1-4])|=not_demonstrated)|execution:(absent|failed|self-reported))$/;
const CAP_RE = /^(criterion:([a-z0-9-]+)(<=([1-4])|=not_demonstrated)|execution:(absent|failed|self-reported|partial))$/;
const milli = x => Math.round(x * 1000);
const isMilli = x => typeof x === 'number' && Math.abs(x * 1000 - Math.round(x * 1000)) < 1e-6;
/* [1.3.0 builder note] The contract allows any weights that sum to 1 (+-0.001). Up to 1.2.0 this engine did exact integer math in thousandths. Rubrics whose weights, thresholds and minAssessedWeight are all multiples of 0.001 still use scale 1000 and give byte-identical results; coding-systems v1 uses 0.3125 and 0.125, so those rubrics use scale 10000 (exact, no rounding). */
const isDeci = x => typeof x === 'number' && Math.abs(x * 10000 - Math.round(x * 10000)) < 1e-6;
function scaleOf(r) {
  const vm = r.verdictMapping || {}, xs = [...(r.criteria || []).map(c => c.weight), vm.minAssessedWeight, ...(vm.thresholds || []).map(t => t.min)];
  return xs.every(isMilli) ? 1000 : 10000;
}
function vRubric(r, vocab, opts) {
  const e = [], capRe = (opts && opts.contract === '1.0.0') ? CAP_RE_V10 : CAP_RE; // default: current contract; '1.0.0' only for compatibility tests

  if (!r || typeof r !== 'object' || Array.isArray(r)) return ['rubric is not an object'];
  if (r.schemaVersion !== 1) e.push('unsupported schemaVersion');
  if (!ID_RE.test(String(r.rubricId || ''))) e.push('bad rubricId');
  if (!Number.isInteger(r.rubricVersion) || r.rubricVersion < 1) e.push('rubricVersion must be integer >= 1 (C2)');
  const cs = Array.isArray(r.criteria) ? r.criteria : [];
  if (!cs.length) e.push('criteria required');
  const ids = new Set();
  for (const c of cs) {
    if (ids.has(c.id)) e.push('duplicate criterion ' + c.id);
    ids.add(c.id);
    if (!isDeci(c.weight) || c.weight <= 0) e.push(`${c.id}: weight must be a positive multiple of 0.0001`);
    if (typeof c.required !== 'boolean') e.push(`${c.id}: required must be boolean`);
    if (!c.anchors || JSON.stringify(Object.keys(c.anchors).sort()) !== '["1","2","3","4"]') e.push(`${c.id}: anchors 1-4 required`);
    if (!APPLIC.includes(c.applicability)) e.push(`${c.id}: bad applicability (C4)`);
    if (!Array.isArray(c.skills) || (c.skills || []).some(s => !vocab.skills.includes(s))) e.push(`${c.id}: skills outside vocab`);
    if (!Array.isArray(c.evidenceKinds) || !c.evidenceKinds.length || c.evidenceKinds.some(k => !['quote', 'code-lines', 'run-log'].includes(k))) e.push(`${c.id}: evidenceKinds must be a non-empty subset of quote, code-lines, run-log`);
  }
  if (Math.abs(cs.reduce((a, c) => a + (c.weight || 0), 0) - 1) > 0.001) e.push('weights must sum to 1');
  const capIds = new Set();
  for (const cap of r.caps || []) {
    const m = capRe.exec(cap.when || '');
    if (!m) e.push('bad cap condition ' + (cap.when || ''));
    else if (m[2] && !ids.has(m[2])) e.push('cap refers to unknown criterion ' + m[2]);
    if (!VERDICTS.includes(cap.maxVerdict)) e.push('bad cap verdict');
    if (capIds.has(cap.id)) e.push('duplicate cap id ' + cap.id);
    capIds.add(cap.id);
  }
  const vm = r.verdictMapping || {};
  if (vm.method !== 'weighted-mean-v1') e.push('verdictMapping.method must be weighted-mean-v1');
  if (!isDeci(vm.minAssessedWeight) || vm.minAssessedWeight <= 0 || vm.minAssessedWeight > 1) e.push('minAssessedWeight must be in (0,1] with at most 4 decimals');
  const th = vm.thresholds || [];
  if (!th.length || th.some((t, i) => !isDeci(t.min) || !VERDICTS.includes(t.verdict) || (i && t.min >= th[i - 1].min)) || th[th.length - 1].min !== 0) e.push('thresholds must be strictly descending with a final min of 0');
  if (!Array.isArray(r.fixtures)) e.push('fixtures must be an array');
  if (r.rubricId === 'coding-systems') { // contract 3.4 (1.3.0) pins
    for (const id of ['correctness', 'safety']) { const c = cs.find(x => x.id === id); if (!c || c.required !== true) e.push(`coding-systems needs a required ${id} criterion (3.4)`); }
    const need = { 'execution:self-reported': 'HIRE', 'execution:absent': 'LEAN_HIRE', 'execution:partial': 'LEAN_HIRE', 'execution:failed': 'LEAN_NO_HIRE' };
    for (const [w, v] of Object.entries(need)) { const cp = (r.caps || []).find(c => c.when === w); if (!cp || cp.maxVerdict !== v) e.push(`coding-systems needs cap ${w} at ${v} (3.4)`); }
    if ((r.fixtures || []).length < 40) e.push('coding-systems needs at least 40 pinned fixtures (3.4)');
  }
  return e;
}
class RubricError extends Error { }
function criterionApplies(c, ctx) {
  switch (c.applicability) {
    case 'always': return true;
    case 'if-code-submitted': return !!ctx.codeSubmitted;
    case 'if-execution-recorded': return ctx.execution !== 'absent';
    case 'if-ai-assist-allowed': return !!ctx.aiAssist;
    default: return false;
  }
}
/* entries: [{id,status,score}] ; ctx: {codeSubmitted, execution: verified|self-reported|absent, executionResult, aiAssist}. Throws RubricError on a malformed set. */
function computeVerdict(rubric, ctx, entries) {
  if (!['verified', 'self-reported', 'absent'].includes(ctx.execution)) throw new RubricError('bad execution provenance');
  if (!['passed', 'failed', 'partial', 'unknown'].includes(ctx.executionResult)) throw new RubricError('bad execution result');
  if (ctx.execution === 'absent' && ctx.executionResult !== 'unknown') throw new RubricError('absent execution must have result unknown');
  const crit = new Map(rubric.criteria.map(c => [c.id, c])), by = new Map();
  for (const x of entries) {
    if (!crit.has(x.id)) throw new RubricError('unknown criterion ' + x.id);
    if (by.has(x.id)) throw new RubricError('duplicate criterion ' + x.id);
    if (!STATUSES.includes(x.status)) throw new RubricError('bad status ' + x.status);
    if (x.status === 'assessed') { if (!Number.isInteger(x.score) || x.score < 1 || x.score > 4) throw new RubricError('assessed needs integer score 1-4'); }
    else if (x.score !== null) throw new RubricError('score must be null unless assessed');
    by.set(x.id, x);
  }
  for (const [id, c] of crit) {
    const ap = criterionApplies(c, ctx), x = by.get(id);
    if (ap && !x) throw new RubricError('missing applicable criterion ' + id);
    if (x && ap && x.status === 'not_applicable') throw new RubricError('applicable criterion marked not_applicable: ' + id);
    if (x && !ap && x.status !== 'not_applicable') throw new RubricError('inapplicable criterion must be not_applicable: ' + id);
  }
  const scale = scaleOf(rubric), q = x => Math.round(x * scale);
  let sum = 0, W = 0, insufficient = false;
  for (const [id, c] of crit) {
    if (!criterionApplies(c, ctx)) continue;
    const x = by.get(id);
    if (x.status === 'not_assessed') { if (c.required) insufficient = true; continue; }
    const s = x.status === 'assessed' ? x.score : 1;
    sum += q(c.weight) * s; W += q(c.weight);
  }
  const out = { method: 'weighted-mean-v1', includedWeightMilli: W, meanNumerator: sum, meanDenominator: W, mean: W ? Math.round(sum / W * 1000) / 1000 : null, preCap: null, capsApplied: [], insufficient: false, verdict: null };
  if (insufficient || W < q(rubric.verdictMapping.minAssessedWeight)) { out.insufficient = true; out.verdict = 'INSUFFICIENT_EVIDENCE'; return out; }
  let v = null;
  for (const t of rubric.verdictMapping.thresholds) if (sum * scale >= q(t.min) * W) { v = t.verdict; break; } // exact integer comparison
  out.preCap = v;
  let idx = VERDICTS.indexOf(v);
  for (const cap of rubric.caps || []) {
    const m = CAP_RE.exec(cap.when); let hit = false;
    if (m[2]) {
      const x = by.get(m[2]), c = crit.get(m[2]);
      if (x && criterionApplies(c, ctx)) {
        if (m[3] === '=not_demonstrated') hit = x.status === 'not_demonstrated';
        else { const s = x.status === 'assessed' ? x.score : x.status === 'not_demonstrated' ? 1 : null; hit = s !== null && s <= Number(m[4]); }
      }
    } else if (m[5] === 'absent') hit = ctx.execution === 'absent';
    else if (m[5] === 'self-reported') hit = ctx.execution === 'self-reported';
    else if (m[5] === 'failed') hit = ctx.execution !== 'absent' && ctx.executionResult === 'failed';
    else if (m[5] === 'partial') hit = ctx.executionResult === 'partial'; // 1.1.0: result only, any provenance; applies only because the pinned rubric declares it
    if (hit) { out.capsApplied.push({ id: cap.id, maxVerdict: cap.maxVerdict }); idx = Math.min(idx, VERDICTS.indexOf(cap.maxVerdict)); }
  }
  out.verdict = VERDICTS[idx];
  if (scale !== 1000) out.weightScale = scale; // only for rubrics that need it; older results are unchanged
  return out;
}
function runFixtures(rubric) {
  const res = [];
  for (const fx of rubric.fixtures || []) {
    const ctx = { codeSubmitted: fx.applicable.codeSubmitted, execution: fx.applicable.execution, executionResult: fx.applicable.executionResult };
    let got, err = null;
    try { got = computeVerdict(rubric, ctx, fx.criteria).verdict; } catch (x) { if (!(x instanceof RubricError)) throw x; err = x.message; }
    const ok = fx.expectError ? err !== null : (err === null && got === fx.expectVerdict);
    res.push({ id: fx.id, ok, expected: fx.expectError ? 'rejection' : fx.expectVerdict, got: err !== null ? 'rejected: ' + err : got });
  }
  return res;
}

/* ---------- attempts, submissions, grading jobs (C1, C3) ---------- */
function vAttempt(a) {
  const e = [];
  if (!ATT_RE.test(String(a.id || ''))) e.push('attempt id must be att- + 26-char ULID (C1)');
  const q = a.questionRef || {};
  if (!(q.itemId && Number.isInteger(q.itemVersion) && String(q.contentHash || '').startsWith('sha256:'))) e.push('questionRef must pin itemId, itemVersion, contentHash (C2)');
  const rr = a.rubricRef;
  if (rr != null && !(rr.rubricId && Number.isInteger(rr.rubricVersion))) e.push('rubricRef must pin rubricId and rubricVersion (C2)');
  return e;
}
async function vSubmission(s, existingKeys = []) {
  const e = [];
  if (!SUB_RE.test(String(s.id || '')) || !String(s.id).startsWith(s.attemptId || '~')) e.push('submission id must be {attemptId}-s{n} (C1)');
  if (s.submissionKey !== await submissionKey(s.attemptId || '', s)) e.push('submissionKey does not match content (C1)');
  if (existingKeys.includes(s.submissionKey)) e.push('duplicate submission: return existing, write nothing (C1)');
  const x = s.execution || {};
  if (!['verified', 'self-reported', 'absent'].includes(x.provenance)) e.push('execution.provenance must be verified, self-reported or absent (C3)');
  if (x.provenance === 'absent' && x.result !== 'unknown') e.push('absent execution must have result unknown (C3)');
  if (x.provenance === 'verified' && !(x.runLogRef && ['import', 'approved-runner'].includes(x.source))) e.push('verified execution needs runLogRef from import or approved runner; owner cannot self-select (C3)');
  if (!['passed', 'failed', 'partial', 'unknown'].includes(x.result)) e.push('bad execution result');
  return e;
}
function vGrading(g) {
  const e = [];
  if (!GJOB_RE.test(String(g.id || ''))) e.push('grading job id must be {submissionId}-g-{rubricId}-v{rubricVersion} (C1)');
  if (!['pending', 'invalid', 'failed', 'final'].includes(g.status)) e.push('bad job status');
  for (const t of g.tries || []) {
    if (!t.modelRequested || !('tier' in t.modelRequested)) e.push('each try records modelRequested.tier');
    if (!('modelReported' in t)) e.push('each try records modelReported (null if not reported)');
  }
  if ((g.tries || []).filter(t => t.outcome === 'final').length > 1) e.push('at most one final try per grading job (C1)');
  return e;
}

/* ---------- AI response validation (C4), run against the actual submission ---------- */
function vResponse(r, ctx) {
  const e = [];
  if (!r || typeof r !== 'object' || Array.isArray(r)) return ['response is not a JSON object'];
  const crit = new Map(ctx.criteria.map(c => [c.id, c])), app = ctx.applicable;
  const ans = norm(ctx.answer), lines = String(ctx.code || '').split('\n'), log = ctx.log || '';
  if (!Array.isArray(r.criteria)) return ['criteria must be an array'];
  const got = r.criteria.map(c => c && c.id);
  for (const [id] of crit) if (app[id] && got.filter(x => x === id).length !== 1) e.push(`applicable criterion ${id} must appear exactly once`);
  for (const c of r.criteria) {
    if (!c || typeof c !== 'object') { e.push('criteria entry is not an object'); continue; }
    const id = c.id, st = c.status;
    if (!crit.has(id)) { e.push('unknown criterion ' + id); continue; }
    if (!STATUSES.includes(st)) e.push(id + ': bad status');
    if (st === 'not_applicable' && app[id]) e.push(id + ': AI may not mark an applicable criterion not_applicable (C4)');
    if (!app[id] && st !== 'not_applicable') e.push(id + ': inapplicable criterion must be not_applicable');
    if (st === 'assessed' && !(Number.isInteger(c.score) && c.score >= 1 && c.score <= 4)) e.push(id + ': score 1-4 required');
    if (st !== 'assessed' && c.score !== null) e.push(id + ': score must be null unless assessed');
    const rat = String(c.rationale == null ? '' : c.rationale);
    if (rat.length < 1 || rat.length > 300) e.push(id + ': rationale 1-300 chars');
    if (!['low', 'medium', 'high'].includes(c.confidence)) e.push(id + ': bad confidence');
    const ev = Array.isArray(c.evidence) ? c.evidence : [];
    if (st === 'assessed' && !ev.length) e.push(id + ': evidence required when assessed');
    for (const x of ev) {
      const k = x && x.kind;
      if (st === 'assessed' && k !== 'absence' && !crit.get(id).evidenceKinds.includes(k)) e.push(`${id}: evidence kind ${k} not allowed for criterion`);
      if (k === 'quote') { const q = norm(x.text); if (q.length < 8 || q.length > 300 || !ans.includes(q)) e.push(id + ': quote must be 8-300 chars and appear verbatim in the answer (C4)'); }
      else if (k === 'code-lines') {
        const s0 = x.start, e0 = x.end;
        if (!(Number.isInteger(s0) && Number.isInteger(e0) && s0 >= 1 && s0 <= e0 && e0 <= lines.length) || !norm(x.excerpt) || !norm(lines.slice(s0 - 1, e0).join('\n')).includes(norm(x.excerpt))) e.push(id + ': code-lines out of range or excerpt not in those lines (C4)');
      } else if (k === 'run-log') {
        if (ctx.execution === 'absent') e.push(id + ': run-log evidence with absent execution (C3, C4)');
        else if (!norm(x.excerpt) || !norm(log).includes(norm(x.excerpt))) e.push(id + ': run-log excerpt not in recorded log');
      } else if (k === 'absence') {
        if (st !== 'not_demonstrated') e.push(id + ': absence evidence only for not_demonstrated');
        if (!x.expected || !ctx.promptRefs.includes(x.promptRef)) e.push(id + ': absence needs expected and a valid promptRef (C4)');
      } else e.push(id + ': unknown evidence kind');
    }
    if (st === 'not_demonstrated' && !ev.some(x => x && x.kind === 'absence')) e.push(id + ': not_demonstrated needs absence evidence (C4)');
  }
  const byId = new Map(r.criteria.filter(Boolean).map(c => [c.id, c]));
  const ws = Array.isArray(r.weaknesses) ? r.weaknesses : null;
  if (!ws) e.push('weaknesses must be an array');
  else {
    if (ws.length > 5) e.push('at most 5 weaknesses');
    for (const w of ws) {
      if (!w || typeof w !== 'object') { e.push('weakness is not an object'); continue; }
      if (!ctx.vocab.skills.includes(w.skill) || !ctx.vocab.causes.includes(w.cause)) e.push('weakness skill/cause outside vocab (C4)');
      if (![1, 2, 3].includes(w.severity)) e.push('weakness severity 1-3');
      const c = byId.get(w.criterionId);
      if (!c || !((c.status === 'assessed' && c.score <= 2) || c.status === 'not_demonstrated')) e.push('weakness must cite a criterion scored <=2 or not_demonstrated (C4)');
      else if (!(Number.isInteger(w.evidenceIndex) && w.evidenceIndex >= 0 && w.evidenceIndex < (c.evidence || []).length)) e.push('weakness evidenceIndex invalid (C4)');
    }
  }
  if (!Array.isArray(r.strengths) || r.strengths.some(s => typeof s !== 'string')) e.push('strengths must be an array of strings');
  else if (r.strengths.length > 5) e.push('at most 5 strengths');
  for (const f of ['highestRisk', 'nextDrill']) { const n = String(r[f] == null ? '' : r[f]).length; if (n < 1 || n > 300) e.push(f + ' 1-300 chars'); }
  return e;
}
function parseJsonObject(text) {
  const t = String(text == null ? '' : text), m = t.match(/\{[\s\S]*\}/);
  if (!m) return { ok: false, error: 'no JSON object found' };
  try { return { ok: true, value: JSON.parse(m[0]) }; } catch (x) { return { ok: false, error: 'JSON parse error: ' + x.message }; }
}

/* ---------- weakness queue (R-01, R-03) ---------- */
const dayStr = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function addDays(ds, n) { const [y, m, d] = ds.split('-').map(Number); return dayStr(new Date(y, m - 1, d + n)); }
const wkId = (skill, cause) => `wk-${skill}-${cause}`;
const isActive = w => w.status === 'active' || w.status === 'maintenance';
/* st: array of weakness records. inp: {reviewId, submissionId, itemId, questionSkills, isCoding, verdict, criteria[], weaknesses[], execution, unaided, unseen, today, at, activeCap}
   Returns {changed: [records to write], newlyQueued, merged, deferred, notQueued, results} - idempotent per reviewId. */
function updateQueue(st, inp) {
  const res = { changed: [], newlyQueued: [], merged: [], deferred: [], notQueued: [], results: [] };
  if (st.some(w => (w.history || []).some(h => h.reviewId === inp.reviewId))) return res;
  const map = new Map(st.map(w => [w.id, structuredCloneSafe(w)])), touched = new Set();
  const tomorrow = addDays(inp.today, 1);
  const failedRequired = inp.criteria.some(c => (c.status === 'assessed' && c.score <= 2) || c.status === 'not_demonstrated');
  const failed = ['NO_HIRE', 'LEAN_NO_HIRE'].includes(inp.verdict) || failedRequired;
  const passed = !failed && ['HIRE', 'STRONG_HIRE'].includes(inp.verdict);
  const hist = (w, result, why) => w.history.push({ reviewId: inp.reviewId, submissionId: inp.submissionId, itemId: inp.itemId, at: inp.at, result, why: why || null });
  // existing items for skills practised in this attempt
  for (const w of map.values()) {
    if (!isActive(w) || !inp.questionSkills.includes(w.skill)) continue;
    if (failed) { w.consecutivePasses = 0; w.maintenanceStep = 0; w.status = 'active'; w.dueDate = tomorrow; resetProvisional(w); hist(w, 'fail'); touched.add(w.id); res.results.push([w.id, 'fail']); }
    else if (passed) {
      const why = [];
      if (!inp.unaided) why.push('aided');
      if (!inp.unseen) why.push(inp.exposure === 'unknown' ? 'Prior exposure could not be verified.' : 'repeated or previously seen question');
      const passRan = inp.executionResult === undefined || inp.executionResult === 'passed'; // a coding pass needs a run that actually passed
      const verifiedRun = inp.execution === 'verified' && passRan;
      const selfRun = inp.execution === 'self-reported' && inp.executionResult === 'passed';
      if (inp.isCoding && !verifiedRun && !selfRun) why.push(inp.execution === 'absent' ? 'coding pass without a recorded run' : 'coding pass without a passing run');
      if ((w.history || []).some(h => h.itemId === inp.itemId && (h.result === 'pass' || h.result === 'pass-self-reported'))) why.push('same question already counted');
      if (why.length) { w.learningPasses = (w.learningPasses || 0) + 1; hist(w, 'pass-unqualified', why.join('; ')); res.results.push([w.id, 'pass-unqualified: ' + why.join('; ')]); }
      else if (inp.isCoding && !verifiedRun && w.status === 'active') {
        // Self-reported pass: provisional improvement only. Never counts toward verified clearance or mastery.
        w.selfReportedPasses = (w.selfReportedPasses || 0) + 1; hist(w, 'pass-self-reported');
        if (w.selfReportedPasses >= 2) { w.improvement = 'provisional'; w.verifiedClearance = 'pending'; w.rehearsalPriority = 'reduced'; w.dueDate = addDays(inp.today, 7); res.results.push([w.id, 'provisional-improvement (verified clearance pending)']); }
        else { w.dueDate = addDays(inp.today, 3); res.results.push([w.id, 'pass-self-reported 1/2']); }
      }
      else if (inp.isCoding && !verifiedRun) { w.learningPasses = (w.learningPasses || 0) + 1; hist(w, 'pass-unqualified', 'self-reported pass does not count during maintenance'); res.results.push([w.id, 'pass-unqualified: self-reported pass does not count during maintenance']); }
      else if (w.status === 'active') {
        w.consecutivePasses += 1; hist(w, 'pass');
        if (w.consecutivePasses >= 2) { w.status = 'maintenance'; w.maintenanceStep = 1; w.dueDate = addDays(inp.today, 7); resetProvisional(w); } else w.dueDate = addDays(inp.today, 3);
        res.results.push([w.id, 'pass']);
      } else { // maintenance review
        hist(w, 'pass');
        if ((w.maintenanceStep || 1) >= 2) { w.status = 'cleared'; w.dueDate = null; } else { w.maintenanceStep = 2; w.dueDate = addDays(inp.today, 14); }
        res.results.push([w.id, 'maintenance-pass']);
      }
      touched.add(w.id);
    }
  }
  // new findings from this review: merge by skill+cause, at most two genuinely new, active cap
  const cand = new Map();
  for (const f of inp.weaknesses) {
    const id = wkId(f.skill, f.cause), c = inp.criteria.find(x => x.id === f.criterionId) || {};
    const cur = cand.get(id), ev = (c.evidence || []).length, sc = c.status === 'assessed' ? c.score : 1;
    if (!cur || f.severity > cur.severity) cand.set(id, { id, skill: f.skill, cause: f.cause, severity: f.severity, ev, sc });
  }
  const ordered = [...cand.values()].sort((a, b) => b.severity - a.severity || b.ev - a.ev || a.sc - b.sc);
  const cap = inp.activeCap || 10; let created = 0;
  for (const f of ordered) {
    const ex = map.get(f.id);
    if (ex) {
      ex.severity = Math.max(ex.severity, f.severity);
      if (!touched.has(ex.id)) { ex.consecutivePasses = 0; ex.maintenanceStep = 0; hist(ex, 'fail'); }
      resetProvisional(ex);
      if (!isActive(ex)) { ex.status = 'active'; }
      ex.dueDate = tomorrow; touched.add(ex.id); res.merged.push(ex.id); continue;
    }
    if (created >= 2) { res.notQueued.push({ id: f.id, why: 'limit of 2 new items per review' }); continue; }
    const act = [...map.values()].filter(isActive);
    if (act.length >= cap) {
      const lowest = act.sort((a, b) => a.severity - b.severity || (b.dueDate || '').localeCompare(a.dueDate || ''))[0];
      if (lowest.severity < f.severity) { lowest.status = 'deferred'; touched.add(lowest.id); res.deferred.push(lowest.id); }
      else { res.notQueued.push({ id: f.id, why: 'active cap reached; not higher priority than any active item' }); continue; }
    }
    const w = { id: f.id, schemaVersion: 1, skill: f.skill, cause: f.cause, severity: f.severity, status: 'active', dueDate: tomorrow, consecutivePasses: 0, learningPasses: 0, maintenanceStep: 0, provisional: true, createdAt: inp.at, history: [] };
    hist(w, 'fail'); map.set(w.id, w); touched.add(w.id); created++; res.newlyQueued.push(w.id);
  }
  for (const id of touched) { const w = map.get(id); w.updatedAt = inp.at; res.changed.push(w); }
  return res;
}
/* Provisional-improvement state is cleared by any failure, a recurrence, or real (verified) progress. */
function resetProvisional(w) { if (w.selfReportedPasses || w.improvement) { w.selfReportedPasses = 0; w.improvement = 'none'; w.verifiedClearance = null; w.rehearsalPriority = 'normal'; } }
function structuredCloneSafe(o) { return JSON.parse(JSON.stringify(o)); }

/* ---------- selection (Q-06, Q-07) ---------- */
function selectable(item, mode) {
  const v = item.verification || {};
  if (!(item.modes || []).includes(mode)) return false;
  if ((mode === 'timed' || mode === 'mock') && v.status !== 'verified') return false; // draft and flagged are excluded from timed and mock
  return true;
}
/* §4.3 (1.1.0): classify a self-reported run when it is recorded. A known failed test wins, even if the suite stopped early.
   in: {planned, passed, failed} non-negative integers. unrun = planned - passed - failed. Returns {ok, result, unrun, error}. */
function classifyRun(c) {
  const n = x => (typeof x === 'number' && Number.isInteger(x) && x >= 0) ? x : null;
  const planned = n(c && c.planned), passed = n(c && c.passed), failed = n(c && c.failed);
  if (planned === null || passed === null || failed === null) return { ok: false, error: 'Enter whole numbers (0 or more) for planned, passed and failed tests.' };
  if (planned < 1) return { ok: false, error: 'Planned tests must be at least 1.' };
  if (passed + failed > planned) return { ok: false, error: 'Passed plus failed cannot exceed the planned tests.' };
  if (passed + failed === 0) return { ok: false, error: 'No test was actually run. Choose "No run recorded" instead.' };
  const unrun = planned - passed - failed;
  if (failed > 0) return { ok: true, result: 'failed', unrun };
  if (unrun > 0) return { ok: true, result: 'partial', unrun };
  return { ok: true, result: 'passed', unrun };
}
function execLabel(p) { return p === 'verified' ? 'verified run' : p === 'self-reported' ? 'self-reported run (not verified)' : 'no run recorded'; }


/* ===== 1.2.0 (additive): Foundations tree, deterministic knowledge checks (checkResults), learning recommendations ===== */
const SHUFFLE = 'fnv1a-mulberry32-v1';
const TREE_GROUPS = ['dsa-core', 'swe', 'ai-backend', 'stretch', 'systems']; // 'systems' added in 1.3.0
function fnv1a(str) { let h = 0x811c9dc5; const b = new TextEncoder().encode(String(str)); for (const x of b) { h ^= x; h = Math.imul(h, 0x01000193) >>> 0; } return h >>> 0; }
function mulberry32(a) { return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/* Display order for n options: returns an array of ORIGINAL indices in display order. Pure in (n, seed); pinned by SHUFFLE. */
function shuffleOrder(n, seed) { const r = mulberry32(fnv1a(seed)), o = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
function vTree(t, ids, vocab) {
  const e = []; if (!t || typeof t !== 'object' || Array.isArray(t)) return ['tree is not an object'];
  if (t.schemaVersion !== 1) e.push('unsupported schemaVersion');
  if (!/^\d+\.\d+\.\d+$/.test(String(t.treeVersion))) e.push('treeVersion not semver');
  const extra = Object.keys(t).filter(k => !['schemaVersion', 'treeVersion', 'nodes'].includes(k)); if (extra.length) e.push('unknown fields ' + extra.sort().join(','));
  if (!Array.isArray(t.nodes) || !t.nodes.length) return e.concat('nodes must be a non-empty array');
  const byId = new Map(), orders = new Set();
  for (const n of t.nodes) {
    if (!n || !ID_RE.test(String(n.id || ''))) { e.push('bad node id'); continue; }
    if (byId.has(n.id)) e.push('duplicate node ' + n.id); byId.set(n.id, n);
    const ex = Object.keys(n).filter(k => !['id', 'title', 'group', 'order', 'prereqs', 'skills', 'resources', 'cheatSheetId', 'checkIds', 'drillIds'].includes(k)); if (ex.length) e.push(`${n.id}: unknown fields ${ex.sort().join(',')}`);
    if (typeof n.title !== 'string' || !n.title.trim()) e.push(n.id + ': title required');
    if (!TREE_GROUPS.includes(n.group)) e.push(n.id + ': bad group');
    if (!Number.isInteger(n.order) || orders.has(n.order)) e.push(n.id + ': order must be a unique integer'); orders.add(n.order);
    for (const k of ['prereqs', 'skills', 'resources', 'checkIds', 'drillIds']) if (!Array.isArray(n[k])) e.push(`${n.id}: ${k} must be an array`);
    if (n.cheatSheetId !== null && typeof n.cheatSheetId !== 'string') e.push(n.id + ': cheatSheetId must be null or an id');
    if (Array.isArray(n.skills)) { if (!n.skills.length) e.push(n.id + ': needs a skill'); n.skills.forEach(s => { if (!vocab.skills.includes(s)) e.push(`${n.id}: skill ${s} not in vocab`); }); }
  }
  for (const n of byId.values()) {
    for (const p of n.prereqs || []) { if (p === n.id) e.push(n.id + ': prerequisite on itself'); else if (!byId.has(p)) e.push(`${n.id}: unknown prerequisite ${p}`); }
    for (const k of [...(n.resources || []), ...(n.checkIds || []), ...(n.drillIds || []), ...(n.cheatSheetId ? [n.cheatSheetId] : [])]) if (ids && !ids.has(k)) e.push(`${n.id}: unresolved reference ${k}`);
  }
  const state = new Map(); // 1 = visiting, 2 = done
  const dfs = (id, path) => { if (state.get(id) === 2) return; if (state.get(id) === 1) { e.push('prerequisite cycle: ' + [...path, id].join(' > ')); return; } state.set(id, 1); for (const p of (byId.get(id).prereqs || [])) if (byId.has(p)) dfs(p, [...path, id]); state.set(id, 2); };
  for (const id of byId.keys()) dfs(id, []);
  return e;
}
/* Check result record (family checkResults, Option B). id = a pre-generated att- id, persisted before the question is shown. */
function vCheckResult(r, item) {
  const e = []; if (!r || typeof r !== 'object') return ['not an object'];
  if (r.schemaVersion !== 1) e.push('schemaVersion must be 1');
  if (!ATT_RE.test(String(r.id || ''))) e.push('id must be att- + 26 chars');
  const q = r.questionRef || {};
  if (!(q.itemId && Number.isInteger(q.itemVersion) && q.packId && q.packVersion && String(q.contentHash || '').startsWith('sha256:'))) e.push('questionRef must pin itemId, itemVersion, packId, packVersion, contentHash');
  if (!Number.isInteger(r.selectedIndex) || r.selectedIndex < 0) e.push('selectedIndex must be a non-negative integer (original option index)');
  if (!Array.isArray(r.order) || [...r.order].sort((a, b) => a - b).some((x, i) => x !== i)) e.push('order must be a permutation of original indices');
  if (r.shuffle !== SHUFFLE) e.push('unknown shuffle version');
  if (typeof r.correct !== 'boolean') e.push('correct must be boolean');
  if (!/^\d{4}-\d{2}-\d{2}T/.test(String(r.submittedAt || ''))) e.push('submittedAt must be an ISO time');
  if (e.length) return e;
  if (!(r.order.includes(r.selectedIndex))) e.push('selectedIndex outside the option range');
  if (Number.isInteger(r.displayIndex) && r.order[r.displayIndex] !== r.selectedIndex) e.push('displayIndex does not map to selectedIndex');
  if (item) {
    if (item.type !== 'mcq') e.push('item is not an mcq');
    else { if (r.order.length !== item.options.length) e.push('order length does not match options'); if (r.correct !== (r.selectedIndex === item.private.answerIndex)) e.push('correct does not match the answer key'); }
  }
  return e;
}
/* Build a record for a click on display position d. The answer is compared in ORIGINAL index space. */
function makeCheckResult(item, pin, checkId, displayIndex, at) {
  const order = shuffleOrder(item.options.length, checkId), sel = order[displayIndex];
  return { id: checkId, schemaVersion: 1, questionRef: pin, shuffle: SHUFFLE, order, displayIndex, selectedIndex: sel, correct: sel === item.private.answerIndex, submittedAt: at };
}
/* Idempotent write rule: one result per id. Same answer returns the original; a conflicting answer is refused. */
function resolveCheckWrite(existing, rec) {
  if (!existing) return { action: 'write' };
  if (existing.selectedIndex === rec.selectedIndex && existing.questionRef.contentHash === rec.questionRef.contentHash) return { action: 'return-existing', record: existing };
  return { action: 'refuse', why: 'a different answer is already recorded for this check; start a fresh check' };
}
/* Learning recommendations: pure, deterministic, explainable. Never writes weaknesses, clearance or mastery.
   inp: {nodes, itemsById: Map(id -> item), weaknesses, checks: [records], today, max}. */
function recommendLearning(inp) {
  const ok = id => !inp.itemsById || (inp.itemsById.has(id) && inp.itemsById.get(id).verification.status === 'verified'); // draft, flagged and uninstalled content is never recommended
  const max = inp.max || 3, nodes = inp.nodes.map(n => ({ ...n, resources: n.resources.filter(ok), checkIds: n.checkIds.filter(ok), cheatSheetId: n.cheatSheetId && ok(n.cheatSheetId) ? n.cheatSheetId : null })).sort((a, b) => a.order - b.order), byId = new Map(nodes.map(n => [n.id, n]));
  const latest = new Map(); for (const c of [...inp.checks].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt))) latest.set(c.questionRef.itemId, c);
  const missed = n => n.checkIds.filter(id => latest.has(id) && !latest.get(id).correct);
  const done = n => n.checkIds.length > 0 && n.checkIds.every(id => latest.has(id) && latest.get(id).correct);
  const hasContent = n => n.checkIds.length > 0 || n.resources.some(r => r.startsWith('card-')) || !!n.cheatSheetId;
  const cardOf = n => n.resources.find(r => r.startsWith('card-')) || n.cheatSheetId || null;
  const act = (inp.weaknesses || []).filter(w => w.status === 'active');
  const out = [], seen = new Set();
  const push = (n, tier, reason, cites) => { if (seen.has(n.id) || out.length >= max) return false; seen.add(n.id); const cd = cardOf(n); out.push({ nodeId: n.id, title: n.title, tier, reason, target: cd ? { kind: cd.startsWith('card-') ? 'card' : 'sheet', id: cd } : { kind: 'topic', id: n.id }, cites: cites || [] }); return true; };
  const withPrereq = (n, tier, reason, cites) => {
    if (!push(n, tier, reason, cites)) return;
    const p = n.prereqs.map(id => byId.get(id)).filter(q => q && q.checkIds.length && !done(q) && !seen.has(q.id) && q.group !== 'stretch');
    if (p[0]) push(p[0], tier, `prerequisite of ${n.title}, a suggestion and not a requirement: its checks are not all passed yet`, []);
  };
  const wk = (w, n) => `active weakness ${w.skill} / ${w.cause} (severity ${w.severity})`;
  const pool = nodes.filter(n => n.group !== 'stretch');
  // tier 0: active weaknesses at normal priority
  for (const n of pool) { const w = act.filter(x => x.rehearsalPriority !== 'reduced' && n.skills.includes(x.skill)).sort((a, b) => b.severity - a.severity)[0]; if (w) withPrereq(n, 0, wk(w, n), []); }
  // tier 1: latest result on a check was wrong (cite the item id)
  for (const n of pool) { const m = missed(n); if (m.length) withPrereq(n, 1, `missed check ${m[0]} (latest answer was wrong)`, m); }
  // tier 2: provisionally improving weaknesses rank below everything above
  for (const n of pool) { const w = act.filter(x => x.rehearsalPriority === 'reduced' && n.skills.includes(x.skill))[0]; if (w) withPrereq(n, 2, wk(w, n) + ', provisionally improving, so lower priority', []); }
  // tier 3: next unfinished topic in tree order that has study content
  for (const n of pool) if (hasContent(n) && !done(n)) push(n, 3, n.checkIds.length ? 'next topic in order whose knowledge checks you have not all passed' : 'next topic in order with study material (it has no knowledge checks, so completion is not tracked)', []);
  // stretch topics only when nothing else is left, at most one entry (never above 15% of a normal list)
  if (!out.length) { const s = nodes.find(n => n.group === 'stretch' && hasContent(n) && !done(n)); if (s) push(s, 4, 'stretch topic, offered only because nothing else is pending', []); }
  return out;
}

const CORE = { isSystems, sysItem, classifySystemsRun, buildSystemsExecution, requiredCoverage, vPaths, scaleOf, SAN_LIST, CONTRACT, canonJSON, sha256hex, chash, submissionKey, newAttemptId, gradingJobId, reviewId, vVocab, vItem, vPack, vRubric, computeVerdict, runFixtures, classifyRun, RubricError, vAttempt, vSubmission, vGrading, vResponse, parseJsonObject, updateQueue, addDays, dayStr, wkId, selectable, execLabel, criterionApplies, SHUFFLE, TREE_GROUPS, shuffleOrder, vTree, vCheckResult, makeCheckResult, resolveCheckWrite, recommendLearning, VERDICTS, norm, isActive };
if (typeof module !== 'undefined') module.exports = CORE;
