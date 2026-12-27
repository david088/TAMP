/* G4 grading engine (module DG): packet measurement, strict response validation with evidence resolution, application-computed verdict, S10 job integrity. Pure; injected store/clock. No network, no AI call: `send` is injected and only ever receives a packet digest in tests. */
const DG = (() => {
  const enc = new TextEncoder(), cp = s => Array.from(s).length, by = s => enc.encode(s).length;
  const need = (b, m) => { if (!b) throw new Error(m); };
  const bounded = (s, c, b) => need(typeof s === 'string' && s.length > 0 && cp(s) <= c && by(s) <= b, 'length');
  const squash = s => s.split(/\s+/).filter(Boolean).join(' ');
  /* strict JSON: duplicate keys rejected */
  function strictParse(raw) {
    let i = 0; const ws = () => { while (' \n\r\t'.includes(raw[i])) i++; };
    const val = () => { ws(); const c = raw[i];
      if (c === '{') { i++; const o = {}; ws(); if (raw[i] === '}') { i++; return o; } for (;;) { ws(); need(raw[i] === '"', 'json'); const k = str(); ws(); need(raw[i++] === ':', 'json'); need(!Object.prototype.hasOwnProperty.call(o, k), 'duplicate key'); Object.defineProperty(o, k, { value: val(), writable: true, enumerable: true, configurable: true }); ws(); if (raw[i] === ',') { i++; continue; } need(raw[i++] === '}', 'json'); return o; } }
      if (c === '[') { i++; const a = []; ws(); if (raw[i] === ']') { i++; return a; } for (;;) { a.push(val()); ws(); if (raw[i] === ',') { i++; continue; } need(raw[i++] === ']', 'json'); return a; } }
      if (c === '"') return str();
      const m = /^(-?\d+(\.\d+)?([eE][+-]?\d+)?|true|false|null)/.exec(raw.slice(i, i + 40)); need(m, 'json'); i += m[0].length; return JSON.parse(m[0]); };
    const str = () => { const s = i; i++; while (i < raw.length && raw[i] !== '"') { if (raw[i] === '\\') i++; i++; } need(i < raw.length, 'json'); i++; return JSON.parse(raw.slice(s, i)); };
    const v = val(); ws(); need(i === raw.length, 'json'); return v;
  }
  const receive = raw => { need(typeof raw === 'string' && cp(raw) > 0 && cp(raw) <= 40000 && by(raw) <= 60000, 'length'); return strictParse(raw); };
  const present = (item, prefix) => { const refs = new Set(prefix.map(e => (e.k === 'stage-presented' ? 'stage' : e.k) + '\u0000' + e.r)); const has = f => refs.has(f.t + '\u0000' + f.id);
    return Object.fromEntries(item.opportunities.map(r => [r.criterionId, r.allOf.every(has) && (!(r.anyOf && r.anyOf.length) || r.anyOf.some(has))])); };
  const CAUSES = ['unclear-requirements unclear-communication', 'estimate-error inconsistent-design', 'weak-data-model inconsistent-design missing-failure-handling', 'inconsistent-design weak-data-model missing-failure-handling', 'missing-tradeoff', 'scaling-bottleneck-missed estimate-error', 'missing-failure-handling inconsistent-design', 'no-metrics missing-failure-handling', 'unclear-communication unclear-requirements'];
  const SHAPES = { quote: 'kind stageId text', field: 'kind stageId fieldId', 'section-lines': 'kind stageId from to', absence: 'kind expected promptRef', check: 'kind checkId' };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), keysEq = (o, s) => { const k = Object.keys(o).sort().join(' '), w = s.split(' ').sort().join(' '); return k === w; };
  /* ctx: {item, criteria (rubric.criteria), sections (locked stage records), prefix, checks, dispatch{jobId,tryId,packetDigest}, target}; returns resolved evidence (app-resolved values) */
  function validate(ctx, b) {
    const { item: it, criteria: cs } = ctx, V2 = ctx.validatorRev === 'dd-validate-2', sec = Object.fromEntries(ctx.sections.filter(r => r.disposition === 'locked').map(r => [r.stageId, r]));
    const off = present(it, ctx.prefix), CK = ckFacts(ctx.checks), ff = Object.assign(Object.create(null), CK, CK.relations || {}), own = (o, k) => o !== null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k), plain = o => o !== null && typeof o === 'object' && !Array.isArray(o), strs = a => Array.isArray(a) && a.every(x => typeof x === 'string');
    need(b && typeof b === 'object' && keysEq(b, 'schema jobId tryId packetDigest target criteria violations strengths weaknesses') && b.schema === (V2 ? 'dd-response-2' : 'dd-response-1'), 'shape');
    need(same(b.target, ctx.target) && ['jobId', 'tryId', 'packetDigest'].every(k => typeof b[k] === 'string' && b[k] === ctx.dispatch[k]), 'correlation');
    need(Array.isArray(b.criteria) && b.criteria.length === 9 && b.criteria.every(plain) && (V2 ? Array.isArray(b.strengths) && b.strengths.every(plain) : strs(b.strengths)) && Array.isArray(b.weaknesses) && b.weaknesses.every(plain) && Array.isArray(b.violations) && b.violations.every(plain) && b.strengths.length <= 5 && b.weaknesses.length <= 5 && b.violations.length <= 2, 'counts');
    if (!V2) for (const s of b.strengths) bounded(s, 160, 320);
    const disclosed = [it.prompt, ...it.stages.map(s => s.prompt), ...it.injections.map(e => e.text), ...(it.hints || []).map(h => h.text)];
    let tally = 0; const resolved = [], bm = [];
    b.criteria.forEach((r, ci) => {
      const c = cs[ci], op = it.opportunities[ci]; need(r && c.id === r.id, 'id'); const s = r.status, n = r.score;
      need(['assessed', 'not_assessed', 'not_demonstrated', 'abstained'].includes(s) && (s !== 'not_assessed') === off[c.id], 'status');
      need(s === 'assessed' ? Number.isInteger(n) && n >= 1 && n <= 4 : n === null, 'score');
      let keys = 'id status score rationale evidence topClaims confidence';
      if (s === 'assessed') { keys += ' anchorJustification'; need(!!r.anchorJustification, 'justification'); bounded(r.anchorJustification, 200, 400); }
      if (s === 'abstained') { keys += ' reason'; bounded(r.reason, 120, 240); }
      need(keysEq(r, keys) && ['low', 'medium', 'high'].includes(r.confidence), 'shape'); bounded(r.rationale, 300, 600);
      const ev = r.evidence; need(Array.isArray(ev) && ev.every(plain), 'shape'); tally += ev.length; need(ev.length <= 6 && tally <= 30, 'counts');
      const behavior = new Set(); let absent = false; bm[ci] = behavior;
      ev.forEach((e, m) => {
        const k = e.kind; need(SHAPES[k] && c.evidenceKinds.includes(k) && keysEq(e, SHAPES[k]), 'evidence shape');
        need(by(JSON.stringify(e)) - by(e.text !== undefined ? e.text : (e.expected || '')) <= 90, 'structure');
        if (k === 'check') { need(typeof e.checkId === 'string' && c.checks.includes(e.checkId) && own(ff, e.checkId), 'check'); resolved.push(ff[e.checkId]); return; }
        if (k === 'absence') { bounded(e.expected, 200, 400); need(s === 'not_demonstrated' && op.allOf.some(f => same(f, e.promptRef)) && off[c.id], 'absence'); absent = true; return; }
        const sid = e.stageId; need(typeof sid === 'string' && c.stageIds.includes(sid) && own(sec, sid), k); const t = sec[sid].text;
        if (k === 'quote') { const q = e.text; bounded(q, 300, 600); need((V2 ? (Array.from(t).length < 8 ? (q.length >= 1 && q === t) : Array.from(squash(q)).length >= 8) : squash(q).length >= 8) && t.includes(q) && disclosed.every(d => !squash(d).includes(squash(q))), 'quote'); resolved.push(q); }
        else if (k === 'field') { const v = Object.assign(Object.create(null), Object.fromEntries(sec[sid].fields.map(f => [f.id, f.value]))); need(typeof e.fieldId === 'string' && own(v, e.fieldId) && !!v[e.fieldId], 'field'); resolved.push(v[e.fieldId]); }
        else { const i = e.from, j = e.to, L = t.split('\n'); need(Number.isInteger(i) && Number.isInteger(j) && i >= 1 && i <= j && j <= L.length && j - i < 40 && (!V2 || L.slice(i - 1, j).join('\n').trim() !== ''), 'lines'); resolved.push(L.slice(i - 1, j).join('\n')); }
        behavior.add(m);
      });
      need((s !== 'assessed' || behavior.size) && (s !== 'not_demonstrated' || absent), 'support');
      const claims = r.topClaims; need(Array.isArray(claims) && claims.every(plain) && claims.length <= 4 && (claims.length > 0) === (n === 4), 'claims');
      for (const cl of claims) { bounded(cl.claim, 160, 320); need(keysEq(cl, 'claim evidenceIdx') && Array.isArray(cl.evidenceIdx) && cl.evidenceIdx.length && cl.evidenceIdx.every(i => Number.isInteger(i) && behavior.has(i)), 'claims'); }
    });
    if (V2) for (const g of b.strengths) { const ci = cs.findIndex(c => c.id === g.criterionId), ix = g.evidenceIdx; need(keysEq(g, 'criterionId evidenceIdx text') && ci >= 0 && b.criteria[ci].status === 'assessed' && Array.isArray(ix) && ix.length >= 1 && ix.length <= 3 && new Set(ix).size === ix.length && ix.every(i => Number.isInteger(i) && bm[ci].has(i)), 'strength'); bounded(g.text, 160, 320); }
    for (const v of b.violations) { const arch = b.criteria[3], i = v.evidenceIdx;
      need(keysEq(v, 'criterionId kind evidenceIdx') && v.criterionId === 'architecture' && arch.score === 1 && ['cross-tenant-access', 'lost-durable-write'].includes(v.kind) && Number.isInteger(i) && i >= 0 && i < arch.evidence.length && ['quote', 'section-lines'].includes(arch.evidence[i].kind), 'violation'); }
    for (const z of b.weaknesses) { const i = cs.findIndex(c => c.id === z.criterionId); need(i >= 0, 'weakness'); const r = b.criteria[i], m = z.evidenceIdx;
      need(keysEq(z, 'skill cause criterionId evidenceIdx why') && it.weaknessSkills.includes(z.skill) && cs[i].skills.includes(z.skill) && CAUSES[i].split(' ').includes(z.cause) && Number.isInteger(m) && m >= 0 && m < r.evidence.length && (r.status === 'not_demonstrated' || (r.status === 'assessed' && r.score <= 2)), 'weakness'); bounded(z.why, 200, 400); }
    return resolved;
  }

  /* I1: the stored final holds check RESULT RECORDS {id, status, detail}; grading uses the keyed representation (QA oracle). One normalizer feeds packet, validation and verdict. */
  const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  function normChecks(c) { if (!Array.isArray(c)) return c; const st = id => { const r = c.find(x => x && x.id === id); return r ? r.status : undefined; }, rel = {}, pre = p => c.filter(x => x && typeof x.id === 'string' && x.id.startsWith(p));
    const out = {}; for (const id of ['size-limits', 'completeness']) if (st(id) !== undefined) out[id] = st(id);
    if (st('estimate-consistency') !== undefined) out['estimate-consistency'] = st('estimate-consistency'); for (const x of pre('estimate-consistency:')) rel[x.id.slice(21)] = x.status; if (pre('estimate-consistency:').length) out.relations = rel;
    out['estimate-range'] = pre('estimate-range:').filter(x => x.status !== 'clear').map(x => x.id.slice(15));
    const ea = c.find(x => x && x.id === 'essentials-asked'); if (ea) { try { out['essentials-asked'] = JSON.parse(ea.detail); } catch (e) { /* absent */ } }
    out['prompt-echo'] = pre('prompt-echo:').filter(x => x.status !== 'clear').map(x => x.id.slice(12)); out.padding = pre('padding:').filter(x => x.status !== 'clear').map(x => x.id.slice(8));
    const dv = c.find(x => x && x.id === 'diagram-valid'); if (dv) { try { const d = JSON.parse(dv.detail); out['diagram-valid'] = [d.components, d.edges, d.malformed, d.duplicate, d.dangling, d.isolated]; } catch (e) { /* absent */ } }
    return out; }
  const ckFacts = c => { need(c && typeof c === 'object', 'stored checks missing'); return normChecks(c); };
  /* verdict (S8): application-computed, always provisional; the model never supplies it */
  const ORDER = ['NO_HIRE', 'LEAN_NO_HIRE', 'LEAN_HIRE', 'HIRE', 'STRONG_HIRE'];
  function verdict(rubric, entries, checkResults, opportunities) {
    const crit = new Map(rubric.criteria.map(c => [c.id, c])), by_ = new Map(entries.map(x => [x.id, x]));
    need(entries.length === crit.size && by_.size === crit.size && [...crit.keys()].every(k => by_.has(k)), 'rows'); const S = 1000;
    let sum = 0, W = 0, insufficient = false;
    for (const [id, c] of crit) { const x = by_.get(id), w = Math.round(c.weight * S); if (opportunities) { need(typeof opportunities[id] === 'boolean', 'opportunity row'); need(opportunities[id] ? x.status !== 'not_assessed' : x.status === 'not_assessed', 'opportunity conflict'); } need(['assessed', 'not_demonstrated', 'not_assessed', 'abstained'].includes(x.status), 'status');
      need(x.status === 'assessed' ? Number.isInteger(x.score) && x.score >= 1 && x.score <= 4 : x.score === null || x.score === undefined, 'score');
      if (x.status === 'not_assessed' || x.status === 'abstained') { if (c.required) insufficient = true; continue; }
      sum += w * (x.status === 'assessed' ? x.score : 1); W += w; }
    const full = [...crit.values()].reduce((a, c) => a + Math.round(c.weight * S), 0);
    const out = { method: 'weighted-mean-v1', provisional: true, includedWeightMilli: W, weightedSumMilli: sum, capsTriggered: [] };
    if (insufficient || W * 100 < Math.round(rubric.verdictMapping.minAssessedWeight * 100) * full) { out.verdict = 'INSUFFICIENT_EVIDENCE'; out.insufficient = true; return out; }
    let v = 'NO_HIRE'; for (const t of rubric.verdictMapping.thresholds) if (sum * 10 >= Math.round(t.min * 10) * W) { v = t.verdict; break; }
    out.preCapVerdict = v; let idx = ORDER.indexOf(v);
    for (const cap of rubric.caps) { const m = /^(criterion:([a-z0-9-]+)(<=([1-4])|=not_demonstrated)|check:([a-z-]+)=([a-z]+))$/.exec(cap.when); need(m, 'cap'); let hit = false;
      if (m[2]) { const x = by_.get(m[2]); hit = !!x && (m[3] === '=not_demonstrated' ? x.status === 'not_demonstrated' : (x.status === 'assessed' ? x.score : x.status === 'not_demonstrated' ? 1 : null) !== null && (x.status === 'assessed' ? x.score : 1) <= Number(m[4])); }
      else hit = !!checkResults && checkResults[m[5]] === m[6];
      if (hit) { out.capsTriggered.push(cap.id); idx = Math.min(idx, ORDER.indexOf(cap.maxVerdict)); } }
    out.verdict = ORDER[idx]; out.mean = Math.round(sum * 1000 / W) / 1000; return out;
  }
  /* S9: the stored integers reproduce the verdict without the rounded mean: weighted sum and included weight are recomputed from the stored criterion rows (milli-weights), compared with the stored integers, then thresholds and the stored caps are applied in integer arithmetic */
  function reproduceVerdict(rubric, r) { const S = 1000, full = rubric.criteria.reduce((a, c) => a + Math.round(c.weight * S), 0); let sum = 0, W = 0, insufficient = false;
    need(Number.isSafeInteger(r.includedWeightMilli) && Number.isSafeInteger(r.weightedSumMilli) && Array.isArray(r.criteria) && r.criteria.length === rubric.criteria.length, 'stored integers');
    rubric.criteria.forEach((c, i) => { const x = r.criteria[i]; need(x && x.id === c.id, 'row'); const w = Math.round(c.weight * S); if (x.status === 'not_assessed' || x.status === 'abstained') { if (c.required) insufficient = true; return; } sum += w * (x.status === 'assessed' ? x.score : 1); W += w; });
    need(W === r.includedWeightMilli && sum === r.weightedSumMilli, 'stored integers differ from the stored criterion rows');
    if (insufficient || W * 100 < Math.round(rubric.verdictMapping.minAssessedWeight * 100) * full) return 'INSUFFICIENT_EVIDENCE';
    let v = 'NO_HIRE'; for (const t of rubric.verdictMapping.thresholds) if (sum * 10 >= Math.round(t.min * 10) * W) { v = t.verdict; break; }
    need(r.preCapVerdict === undefined || r.preCapVerdict === null || r.preCapVerdict === v, 'pre-cap verdict'); let idx = ORDER.indexOf(v); for (const id of r.capsTriggered) { const cap = rubric.caps.find(c => c.id === id); need(cap, 'cap'); idx = Math.min(idx, ORDER.indexOf(cap.maxVerdict)); } return ORDER[idx]; }
  /* classification of a callback against the page's own dispatch record and a strict read of the job (S10.3) */
  function classify(job, rec, validateFn, raw) {
    if (job.integrity && job.integrity.state === 'conflict') return { cls: 'ignore' };
    const t = job.tries.find(x => x.tryId === rec.tryId);
    if (!t || job.activeTryId !== rec.tryId || t.status !== 'pending' || t.packetDigest !== rec.packetDigest || job.rev !== t.dispatchRev || rec.dispatchRev !== t.dispatchRev) return { cls: 'ignore' };
    try { const body = receive(raw); const resolved = validateFn(body); return { cls: 'final', body, resolved }; }
    catch (e) { return { cls: 'invalid', error: ('invalid:' + e.message).slice(0, 500) }; }
  }
    /* S10 grading jobs on an injected store {get,set}; the job document is the only commit point; every commit is read back twice before anything is shown or sent. Every action first passes the attempt gate (S10.1): strict read, integrity != conflict, status submitted/graded, and this page holds a live attempt lease. */
  /* rev 4.5 G45-1: authoritative size basis = core.js canonJSON text, counted in Unicode code points */
  function canonJ(v) { if (v === null || v === undefined) return 'null'; if (typeof v === 'boolean') return v ? 'true' : 'false'; if (typeof v === 'number') { if (!Number.isFinite(v)) throw new Error('non-finite number'); return JSON.stringify(v); } if (typeof v === 'string') return JSON.stringify(v).replace(/[^\x20-\x7e]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')); if (Array.isArray(v)) return '[' + v.map(canonJ).join(',') + ']'; return '{' + Object.keys(v).sort().map(k => canonJ(k) + ':' + canonJ(v[k])).join(',') + '}'; }
  const REVIEW_CEIL = 30000, cpLen = s => Array.from(s).length, reviewSize = doc => cpLen(canonJ(doc));
  const rowSubst = r => !!(r && r.status === 'assessed' && (r.evidence || []).some(e => e && ['quote', 'field', 'section-lines'].includes(e.kind) && e.resolved && String(e.resolved.text !== undefined ? e.resolved.text : e.resolved.value !== undefined ? e.resolved.value : e.resolved.excerpt || '').trim() !== ''));
  const substantive = rv => rv && rv.validatorRev === 'dd-validate-2' ? (rv.criteria || []).some(rowSubst) : true; /* G45-5: prospective, shared by creditGate and designEvidence */
  const pinnedValidator = at => (at && at.bind && at.bind.engines && at.bind.engines.validate) || 'dd-validate-1';
  const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(x => [x, v[x]])) : v);
  const LEASE_MS = 600000, TERMINAL = ['final', 'failed', 'cancelled'];
  class Jobs {
    constructor(d) { this.d = d; this.known = new Map(); this.busy = new Set(); }
    jobId(finalId, r) { return finalId + '-g-' + r.rubricId + '-v' + r.rubricVersion; }
    reviewId(j, k) { return j.finalId + '-r-' + j.rubricId + '-v' + j.rubricVersion + '-' + k; }
    async gate(x) { const a = await this.d.store.get('attempts/' + x.attemptId); need(a, 'attempt missing'); need(!(a.integrity && a.integrity.state === 'conflict'), 'attempt in integrity conflict'); need(['submitted', 'graded'].includes(a.status), 'attempt not eligible');
      need(a.lease && a.lease.writerId === this.d.writerId && this.d.now() - a.lease.at < LEASE_MS, 'attempt lease not held by this writer');
      need(a.finalId === x.finalId && a.bind && a.bind.rubricId === x.rubricId && a.bind.rubricVersion === x.rubricVersion, 'final or binding not owned by the attempt');
      const fin = await this.d.store.get('submissions/' + x.finalId); need(fin && fin.attemptId === a.id && fin.commitRev <= a.rev && fin.payload && canon(fin.payload.bind) === canon(a.bind), 'final submission not bound to the committed attempt'); return a; }
    async load(id) { const j = await this.d.store.get('jobs/' + id); if (!j) return null; const k = this.known.get(id); if (k && (j.rev < k.rev || (j.rev === k.rev && canon(j) !== canon(k)))) { return { ...j, integrity: { ...j.integrity, state: 'conflict', why: 'rev regression or changed content' } }; } if (j.integrity && j.integrity.state === 'conflict') return j; this.known.set(id, j); return j; }
    live(j) { need(j, 'job missing'); need(!(j.integrity && j.integrity.state === 'conflict'), 'job in integrity conflict'); return j; }
    async orphans(j) { const out = []; const ids = new Set(); for (let k = 0; k <= 2; k++) ids.add(this.reviewId(j, k)); for (const rid of ids) { if (rid === j.reviewId) continue; const r = await this.d.store.get('reviews/' + rid); if (r && r.jobId === j.id) { if (await this.excluded(j, r)) continue; out.push({ rid, kind: r.commitRev <= j.rev ? 'conflict' : 'residue' }); } } return out; }
    async excluded(j, r) { need(!(j.status === 'final' && j.reviewId === r.id), 'a committed review cannot be excluded'); const x = ((j.integrity && j.integrity.discarded) || []).find(d => d && d.id === r.id); if (!x) return false; need(x.digest === await this.d.sha256hex(canon(r)), 'excluded review changed (digest differs from the recorded exclusion)'); return true; }
    async clean(j) { const o = await this.orphans(j); need(!o.some(x => x.kind === 'conflict'), 'job in integrity conflict (committed orphan review)'); need(!o.length, 'unfinished finalization: reconcile before any new action'); }
    async commit(j, extra, isNew) { const cur = await this.d.store.get('jobs/' + j.id); need(isNew ? !cur : (cur && cur.rev === j.rev), 'stale job revision'); const next = { ...j, rev: j.rev + 1, writerId: this.d.writerId }; if (extra) await extra(next.rev); await this.d.store.set('jobs/' + j.id, next);
      for (let i = 0; i < 2; i++) { await this.d.sleep(500); const r = await this.d.store.get('jobs/' + j.id); if (!r || canon(r) !== canon(next)) { throw Object.assign(new Error('integrity conflict (read-back)'), { conflict: true }); } }
      this.known.set(j.id, next); return next; }
    async create(finalId, rubric, attemptId) { await this.gate({ attemptId, finalId, rubricId: rubric.rubricId, rubricVersion: rubric.rubricVersion }); const id = this.jobId(finalId, rubric); const ex = await this.d.store.get('jobs/' + id); if (ex) return ex;
      return this.commit({ id, rev: 0, writerId: this.d.writerId, attemptId, finalId, rubricId: rubric.rubricId, rubricVersion: rubric.rubricVersion, kind: 'base', n: 0, status: 'pending', activeTryId: null, tries: [], reviewId: null, integrity: { state: 'ok', discarded: [] }, supersedes: null }, null, true); }
    async dispatch(id, packetDigest, send, confirmed, provenance) { need(confirmed === true, 'explicit confirmation required'); need(!this.busy.has(id), 'job busy: finalizing'); this.busy.add(id); try {
      let j = this.live(await this.load(id)); await this.gate(j); need(j.status === 'pending' && j.tries.length < 3, 'dispatch refused'); await this.clean(j);
      if (j.activeTryId) j = await this.commit({ ...j, tries: j.tries.map(t => t.tryId === j.activeTryId ? { ...t, status: 'retired' } : t), activeTryId: null });
      const tryId = id + '-t' + (j.tries.length + 1); const nj = await this.commit({ ...j, activeTryId: tryId, tries: [...j.tries, { tryId, packetDigest, dispatchRev: j.rev + 1, status: 'pending', provenance: provenance === 'live' ? 'live' : 'synthetic', at: this.d.now() }] });
      const rec = { tryId, packetDigest, dispatchRev: nj.rev }; await send(rec); return rec; } finally { this.busy.delete(id); } }
    bound(j, rec) { const t = j.tries.find(x => x.tryId === rec.tryId); return !!t && j.activeTryId === rec.tryId && t.status === 'pending' && t.packetDigest === rec.packetDigest && t.dispatchRev === rec.dispatchRev && j.rev === t.dispatchRev; }
    async fail(id, rec, status, error, internal) { if (!internal) { need(!this.busy.has(id), 'job busy: finalizing'); this.busy.add(id); } try { return await this.failInner(id, rec, status, error); } finally { if (!internal) this.busy.delete(id); } }
    async failInner(id, rec, status, error) { need(['failed', 'invalid', 'timeout'].includes(status), 'try status'); const j = this.live(await this.load(id)); await this.gate(j); need(this.bound(j, rec), 'stale'); await this.clean(j);
      const tries = j.tries.map(t => t.tryId === rec.tryId ? { ...t, status, error: (error || '').slice(0, 500) } : t); const dead = tries.length === 3 && !tries.some(t => t.status === 'final' || t.status === 'pending'); return this.commit({ ...j, tries, activeTryId: null, status: dead ? 'failed' : 'pending' }); }
    async callback(id, rec, raw, validateFn, makeReview) {
      if (this.busy.has(id)) return { cls: 'ignore' }; this.busy.add(id); /* finalization guard: acquired synchronously, before any asynchronous read */
      try {
        const j = await this.load(id); if (!j || (j.integrity && j.integrity.state === 'conflict')) return { cls: 'ignore' };
        try { await this.gate(j); } catch (e) { return { cls: 'ignore' }; }
        const c = classify(j, rec, validateFn, raw); if (c.cls === 'ignore') return c;
        if (c.cls === 'invalid') { await this.failInner(id, rec, 'invalid', c.error); return c; }
        await this.clean(j); const rev = await makeReview(c, j);
        const j2 = await this.load(id); if (!j2 || (j2.integrity && j2.integrity.state === 'conflict') || !this.bound(j2, rec) || j2.rev !== j.rev) return { cls: 'ignore' };
        try { await this.gate(j2); } catch (e) { return { cls: 'ignore' }; }
        const k = j2.kind === 'base' ? 0 : j2.n, rid = this.reviewId(j2, k);
        const responseDigest = await this.d.sha256hex(canon(c.body));
        if (rev && rev.validatorRev === 'dd-validate-2') { /* rev 4.5 A3.2 / G45-1: the exact document that would be written (real id, position, supersedes, commitRev, digest), measured before any write */
          let position = { at: rev.finalizedAt, id: rid }; if (j2.supersedes) { const src = await this.d.store.get('reviews/' + j2.supersedes); if (src && src.position && src.position.id) position = { at: src.position.at, id: src.position.id }; }
          const doc = { ...rev, id: rid, jobId: j2.id, k, position, supersedes: j2.supersedes, commitRev: j2.rev + 1, responseDigest };
          if (reviewSize(doc) > REVIEW_CEIL) { await this.failInner(id, rec, 'invalid', 'invalid:review-size'); return { cls: 'invalid', error: 'invalid:review-size' }; } } /* S10-2: the validated response is committed with the job, so a stored review can later be checked against it */
        const done = await this.commit({ ...j2, status: 'final', reviewId: rid, activeTryId: null, tries: j2.tries.map(t => t.tryId === rec.tryId ? { ...t, status: 'final', responseDigest } : t) },
          async nrev => { await this.gate(j2); await this.clean(j2); /* re-checked immediately before the review is written: attempt, final, binding, writer lease, orphans */
            let position = { at: rev.finalizedAt, id: rid }; if (j2.supersedes) { const src = await this.d.store.get('reviews/' + j2.supersedes); need(src && src.position && src.position.id, 'superseded review missing'); position = { at: src.position.at, id: src.position.id }; } /* correction keeps the position of the review it supersedes (S9, S11) */
            await this.d.store.set('reviews/' + rid, { ...rev, id: rid, jobId: j2.id, k, position, supersedes: j2.supersedes, commitRev: nrev, responseDigest }); });
        return { ...c, job: done, reviewId: rid }; } finally { this.busy.delete(id); } }
    async cancel(id) { need(!this.busy.has(id), 'job busy: finalizing'); this.busy.add(id); try { const j = this.live(await this.load(id)); await this.gate(j); need(!j.activeTryId && j.status === 'pending', 'cancel refused'); await this.clean(j); return await this.commit({ ...j, status: 'cancelled' }); } finally { this.busy.delete(id); } }
    /* S10 recovery and authorized reconciliation. inspect() reads only; reconcile() needs authorized === true. Reviews are never deleted or rewritten: an excluded review stays in the store, recorded by id and digest in the job (integrity.discarded), and its slot is consumed. */
    async inspect(id) { const j = await this.load(id); if (!j) return { state: 'missing' }; if (j.integrity && j.integrity.state === 'conflict') return { state: 'conflict', job: j };
      let o; try { o = await this.orphans(j); } catch (e) { return { state: 'conflict', job: j, why: e.message }; }
      if (o.some(x => x.kind === 'conflict')) return { state: 'orphan-conflict', job: j, orphans: o }; if (o.length) return { state: 'residue', job: j, orphans: o };
      if (j.status === 'pending' && j.activeTryId) return { state: 'interrupted', job: j }; return { state: 'ok', job: j }; }
    async reconcile(id, o) { need(o && o.authorized === true, 'authorization required'); need(!this.busy.has(id), 'job busy: finalizing'); this.busy.add(id); try {
      const st = await this.inspect(id); need(st.state !== 'missing', 'job missing'); if (o.decision === 'keep') return { state: st.state, job: st.job, changed: false };
      need(st.state !== 'conflict', 'job in integrity conflict: read-only, nothing is written'); const j = st.job; await this.gate(j);
      if (o.decision === 'retire') { need(st.state === 'interrupted', 'nothing interrupted'); const t = j.tries.find(x => x.tryId === j.activeTryId); need(t && t.status === 'pending', 'no pending try');
        return { state: st.state, changed: true, job: await this.failInner(id, { tryId: t.tryId, packetDigest: t.packetDigest, dispatchRev: t.dispatchRev }, 'timeout', 'interrupted: recovered by the owner') }; }
      if (o.decision === 'adopt') { need(st.state === 'residue' && st.orphans.length === 1, 'only a single uncommitted residue review can be adopted'); const rid = st.orphans[0].rid, r = await this.d.store.get('reviews/' + rid), t = j.tries.find(x => x.tryId === j.activeTryId), k = j.kind === 'base' ? 0 : j.n;
        need(t && t.status === 'pending' && rid === this.reviewId(j, k), 'no bound pending try for this residue'); need(r.id === rid && r.k === k && r.jobId === j.id && r.supersedes === (j.supersedes || null) && r.commitRev === j.rev + 1 && r.tryId === t.tryId && r.packetDigest === t.packetDigest && r.dispatchRev === t.dispatchRev, 'residue review does not match the job and its pending try');
        need(o.rubric && o.rubric.rubricId === j.rubricId && o.rubric.rubricVersion === j.rubricVersion && r.rubricRef && r.rubricRef.id === j.rubricId && r.rubricRef.version === j.rubricVersion, 'rubric pin mismatch'); reproduceVerdict(o.rubric, r);
        need(typeof o.inputs === 'function', 'committed inputs required to re-verify the review'); const inp = await o.inputs(j); const ve = await verifyReview(r, j, inp, 'review', this.d.sha256hex, true); need(!ve.length, 'residue review failed re-verification: ' + ve.join('; '));
        if (j.kind === 'correction') { const bid = j.id.replace(/-rg\d$/, ''), hd = await this.head(bid); need(hd && hd.id === j.supersedes, 'supersession chain is not verified'); for (let q = 0; q < j.n; q++) { const pj = await this.d.store.get('jobs/' + (q ? bid + '-rg' + q : bid)); if (!pj || pj.status !== 'final') continue; const pr = await this.d.store.get('reviews/' + pj.reviewId), pe = pr ? await verifyReview(pr, pj, await o.inputs(pj), 'superseded review', this.d.sha256hex) : ['superseded review missing']; need(!pe.length, 'earlier review branch failed re-verification: ' + pe.join('; ')); } }
        if (j.supersedes) { const src = await this.d.store.get('reviews/' + j.supersedes); need(src && src.position && r.position && r.position.id === src.position.id && r.position.at === src.position.at, 'correction position differs from the superseded review'); } else need(r.position && r.position.id === rid && r.position.at === r.finalizedAt, 'position');
        return { state: st.state, changed: true, job: await this.commit({ ...j, status: 'final', reviewId: rid, activeTryId: null, tries: j.tries.map(x => x.tryId === t.tryId ? { ...x, status: 'final', responseDigest: r.responseDigest } : x) }) }; }
      if (o.decision === 'discard') { need(['residue', 'orphan-conflict'].includes(st.state), 'nothing to exclude'); need(typeof o.reason === 'string' && o.reason.trim().length > 3, 'reason required'); const ex = [];
        for (const x of st.orphans) { const r = await this.d.store.get('reviews/' + x.rid); ex.push({ id: x.rid, digest: await this.d.sha256hex(canon(r)), kind: x.kind, reason: o.reason.slice(0, 200), at: this.d.now() }); }
        return { state: st.state, changed: true, job: await this.commit({ ...j, status: 'failed', activeTryId: null, tries: j.tries.map(x => x.status === 'pending' ? { ...x, status: 'retired' } : x), integrity: { state: 'reconciled', discarded: [...((j.integrity && j.integrity.discarded) || []), ...ex] } }) }; }
      need(false, 'unknown decision'); } finally { this.busy.delete(id); } }
    /* head = highest-k review whose job is final and whose supersedes chain verifies (read from stored state only) */
    async head(baseId) { const b = await this.d.store.get('jobs/' + baseId); if (!b || b.status !== 'final' || (b.integrity && b.integrity.state === 'conflict')) return null; let head = null, prev = null, open = false;
      for (let k = 0; k <= 2; k++) { const jid = k ? baseId + '-rg' + k : baseId, j = k ? await this.d.store.get('jobs/' + jid) : b, rid = this.reviewId(b, k), stray = await this.d.store.get('reviews/' + rid);
        if (!j) { if (stray) return null; continue; }                                  /* an unused slot; a review without its job is an orphan */
        if (j.integrity && j.integrity.state === 'conflict') return null;
        if (j.status === 'final' && (j.integrity.discarded || []).some(d => d && d.id === j.reviewId)) return null; /* a committed review is never excluded: fail closed */
        if (k && (j.status === 'cancelled' || j.status === 'failed')) { if (stray && !(await this.excluded(j, stray).catch(() => false))) return null; continue; }    /* a consumed slot never becomes the head and never reopens */
        if (j.status !== 'final') { if (k && j.status === 'pending') { open = true; continue; } return null; }
        if (open) return null;                                                        /* a later final over a still-open slot is inconsistent */
        const r = await this.d.store.get('reviews/' + j.reviewId);
        if (!r || r.jobId !== jid || r.k !== k || r.id !== rid || j.reviewId !== rid || (k && r.supersedes !== prev) || r.disputed) return null;  /* disputed or conflicting head: fail closed */
        head = { id: r.id, k, disputed: false }; prev = r.id; }
      return head; }
    async createCorrection(baseId, reason, confirmed) { need(confirmed === true && typeof reason === 'string' && reason.trim().length > 3, 'confirmation and reason required'); need(!this.busy.has(baseId), 'job busy: finalizing'); this.busy.add(baseId); try { return await this.createCorrectionInner(baseId, reason); } finally { this.busy.delete(baseId); } }
    async createCorrectionInner(baseId, reason) { const b = this.live(await this.load(baseId)); await this.gate(b);
      const head = await this.head(baseId); need(head, 'head not verified'); const slots = []; for (let n = 1; n <= 2; n++) slots.push(await this.d.store.get('jobs/' + baseId + '-rg' + n));
      const n = slots[0] ? (slots[1] ? 3 : 2) : 1; need(n <= 2, 'at most 2 corrections'); if (n === 2) { need(TERMINAL.includes(slots[0].status), 'previous correction not terminal'); } need(!slots[n - 1], 'correction slot consumed');
      const id = baseId + '-rg' + n; return this.commit({ id, rev: 0, writerId: this.d.writerId, attemptId: b.attemptId, finalId: b.finalId, rubricId: b.rubricId, rubricVersion: b.rubricVersion, kind: 'correction', n, status: 'pending', activeTryId: null, tries: [], reviewId: null, integrity: { state: 'ok', discarded: [] }, supersedes: head.id, reason }, null, true); }
  }
  /* S10 re-verification: a stored review is rebuilt from the committed final, the pinned rubric and item, and the packet reconstructed from them, using the same validate() and makeReview() as grading; nothing stored (digests, resolved values, caps, sums, verdict) is trusted. inp = {rubric, final, attempt, item, build()}; build() returns buildPacket's result. */
  async function verifyReview(r, j, inp, w, sha, residue) { try {
    need(inp && inp.rubric && inp.final && inp.attempt && inp.item && typeof inp.build === 'function', 'inputs'); const P = inp.final.payload, e = [], bd = await inp.build();
    if (!bd || bd.blocked || !bd.packetDigest) return [w + ': packet cannot be reconstructed from the committed submission and pinned inputs' + (bd && bd.reason ? ' (' + bd.reason + ')' : '')];
    const t = (j.tries || []).find(q => q.tryId === r.tryId); if (!t) return [w + ': its try is missing from the job'];
    if (t.packetDigest !== bd.packetDigest || r.packetDigest !== bd.packetDigest) e.push(w + ': packet digest differs from the packet reconstructed from the committed submission');
    const PIN = pinnedValidator(inp.attempt); if ((r.validatorRev || 'dd-validate-1') !== PIN || !['dd-validate-1', 'dd-validate-2'].includes(PIN)) return [w + ': validator generation mismatch (review ' + (r.validatorRev || 'dd-validate-1') + ', attempt pins ' + PIN + ')'];
    const VR = r.validatorRev || 'dd-validate-1', body0 = { schema: VR === 'dd-validate-2' ? 'dd-response-2' : 'dd-response-1', target: r.target, jobId: j.id, tryId: r.tryId, packetDigest: bd.packetDigest, criteria: (r.criteria || []).map(c => { const o = { id: c.id, status: c.status, score: c.score, rationale: c.rationale, evidence: (c.evidence || []).map(({ resolved, ...q }) => q), topClaims: c.topClaims, confidence: c.confidence }; if (c.anchorJustification != null) o.anchorJustification = c.anchorJustification; if (c.reason != null) o.reason = c.reason; return o; }), violations: r.violations, strengths: r.strengths, weaknesses: r.weaknesses };
    const body = receive(JSON.stringify(body0)); validate({ item: inp.item, criteria: inp.rubric.criteria, sections: P.sections, prefix: P.prefix, checks: inp.final.checks, dispatch: { jobId: j.id, tryId: r.tryId, packetDigest: bd.packetDigest }, target: bd.target, validatorRev: VR }, body); if (VR === 'dd-validate-2' && reviewSize(r) > REVIEW_CEIL) e.push(w + ': the stored review exceeds the 30,000 character ceiling');
    need(typeof sha === 'function', 'hash function'); const rd = await sha(canon(body)); if (r.responseDigest !== rd || (!residue && t.responseDigest !== rd)) e.push(w + ': the stored review content differs from the grading response digest committed with the review' + (residue ? '' : ' and the job'));
    const ex = makeReview({ body, rubric: inp.rubric, job: { ...j, activeTryId: r.tryId }, final: inp.final, attempt: inp.attempt, now: Date.parse(r.finalizedAt), opportunities: present(inp.item, P.prefix), synthetic: r.synthetic === true, ...(VR === 'dd-validate-2' ? { validatorRev: VR } : {}) });
    const drop = o => { const c = { ...o }; for (const k of ['id', 'k', 'position', 'supersedes', 'commitRev', 'responseDigest']) delete c[k]; return canon(c); };
    if (drop(ex) !== drop(r)) { const keys = Object.keys(ex).filter(k => !['id', 'k', 'position', 'supersedes', 'commitRev', 'responseDigest'].includes(k) && canon(ex[k]) !== canon(r[k])); e.push(w + ': differs from the review recomputed from the committed submission (' + keys.join(', ') + ')'); }
    return e; } catch (er) { return [w + ': re-verification failed (' + er.message + ')']; } }
  /* backup validation (S10 / S13): every grading job and review of a backup is checked, before the first restoration write, against canonical identity (from the document id, never from editable profile fields), the lifecycle rules, each other, and the committed inputs. x = {inputs(job), sha256hex, getAttempt(id), getSub(id)}. */
  const JID = /^(.+-sfinal)-g-(.+)-v(\d+)(?:-rg([12]))?$/, RID = /^(.+-sfinal)-r-(.+)-v(\d+)-([012])$/;
  const isDJob = j => !!j && (JID.test(String(j.id)) || j.finalId !== undefined || j.kind !== undefined || j.rubricId !== undefined), isDRev = r => !!r && (RID.test(String(r.id)) || r.profile === 'dd-review-1' || r.finalId !== undefined || /-sfinal-g-/.test(String(r.jobId)));
  /* S11-1: bind.priorStatus is immutable and authoritative. all = every attempt known (backup plus destination); check = the attempts being restored. unseen requires that no earlier attempt of the same itemId (any version, mode, status) exists. */
  const itemOf = a => (a && a.bind && a.bind.itemId) || (a && a.questionRef && a.questionRef.itemId);
  function exposureErrors(all, check) { const e = []; for (const a of check) { if (!a || !a.bind) continue; const ps = a.bind.priorStatus; if (!['unseen', 'seen', 'unknown'].includes(ps)) { e.push(`attempts/${a.id}: bind.priorStatus must be unseen, seen or unknown`); continue; }
      if (ps === 'unseen' && all.some(b => b && b.id !== a.id && itemOf(b) === itemOf(a) && String(b.id) < String(a.id))) e.push(`attempts/${a.id}: priorStatus says unseen but an earlier attempt of ${itemOf(a)} exists (conflicting exposure history)`); } return e; }
  async function backupErrors(R, x) { const e = [], jobs = (R.grading || []).filter(isDJob), revs = (R.reviews || []).filter(isDRev); for (const k of (R.weaknesses || [])) if (k && (/^wk-design-/.test(String(k.id)) || k.kind === 'design')) e.push('weaknesses/' + k.id + ': design weaknesses are derived from the verified heads and are never restored from a backup'); if (!jobs.length && !revs.length) return e;
    const dup = (a, w) => { const s = new Set(); for (const r of a) { if (s.has(r.id)) e.push(`${w}/${r.id}: duplicate id`); s.add(r.id); } }; dup(jobs, 'grading'); dup(revs, 'reviews');
    const seen = new Set(); for (const r of revs) { const q = r.jobId + '#' + r.k; if (seen.has(q)) e.push(`reviews/${r.id}: a second review for the same job and slot`); seen.add(q); } if (e.length) return e;
    const J = new Map(jobs.map(j => [j.id, j])), RV = new Map(revs.map(r => [r.id, r])), JS = ['pending', 'final', 'failed', 'cancelled'], TS = ['pending', 'failed', 'invalid', 'timeout', 'cancelled', 'retired', 'final'], parts = j => JID.exec(String(j.id)), baseOf = m => m[1] + '-g-' + m[2] + '-v' + m[3], ridOf = (m, k) => m[1] + '-r-' + m[2] + '-v' + m[3] + '-' + k;
    const slotJob = (j, n) => J.get(n ? baseOf(parts(j)) + '-rg' + n : baseOf(parts(j)));
    for (const j of jobs) { const w = 'grading/' + j.id, m = parts(j); if (!m) { e.push(w + ': not a canonical grading job id'); continue; }
      const n = m[4] ? +m[4] : 0;
      if (j.finalId !== m[1] || j.rubricId !== m[2] || String(j.rubricVersion) !== m[3] || typeof j.attemptId !== 'string' || !j.attemptId) { e.push(w + ': finalId, rubric identifier or version missing or differs from the canonical id'); continue; }
      if (j.kind !== (n ? 'correction' : 'base') || (n ? j.n !== n : (j.n !== 0 && j.n !== undefined))) { e.push(w + ': kind or correction number differs from the id'); continue; }
      if (!JS.includes(j.status) || !Array.isArray(j.tries) || j.tries.length > 3 || !Number.isSafeInteger(j.rev) || j.rev < 0) { e.push(w + ': status, tries or rev'); continue; }
      if (!j.integrity || !['ok', 'reconciled', 'conflict'].includes(j.integrity.state) || !Array.isArray(j.integrity.discarded)) e.push(w + ': integrity record'); if (j.integrity && j.integrity.state === 'reconciled' && !j.integrity.discarded.length) e.push(w + ': reconciled without a recorded exclusion');
      j.tries.forEach((t, i) => { if (!t || t.tryId !== j.id + '-t' + (i + 1) || !TS.includes(t.status)) e.push(w + ': try ' + (i + 1) + ' id or status'); });
      j.tries.forEach((t, i) => { if (t && !['synthetic', 'live'].includes(t.provenance)) e.push(w + ': try ' + (i + 1) + ' lacks application-owned dispatch provenance (synthetic or live)'); });
      const pend = j.tries.filter(t => t && t.status === 'pending'), fin = j.tries.filter(t => t && t.status === 'final');
      if (j.activeTryId ? !(j.status === 'pending' && pend.length === 1 && pend[0].tryId === j.activeTryId) : pend.length) e.push(w + ': active try inconsistent with the tries');
      if (j.status === 'final') { if (fin.length !== 1 || pend.length) e.push(w + ': a final job needs exactly one final try and no pending try'); if (j.reviewId !== ridOf(m, n)) e.push(w + ': reviewId is not canonical'); else if (!RV.get(j.reviewId)) e.push(w + ': final job without its review'); }
      else { if (j.reviewId) e.push(w + ': non-final job names a review'); if (fin.length) e.push(w + ': a non-final job has a final try'); }
      if (j.status === 'pending' && j.tries.length === 3 && !pend.length) e.push(w + ': three spent tries but the job is not terminal');
      if (j.status === 'failed' && (j.activeTryId || pend.length || fin.length || !(j.tries.length === 3 || (j.integrity && j.integrity.state === 'reconciled')))) e.push(w + ': failed job with a pending or final try, or without exhausted tries or a recorded reconciliation');
      if (j.status === 'cancelled' && (j.activeTryId || pend.length || fin.length)) e.push(w + ': cancelled job with a pending or final try');
      if (n) { const b = slotJob(j, 0); if (!b || b.status !== 'final') e.push(w + ': base job missing or not final'); else if (b.attemptId !== j.attemptId) e.push(w + ': correction belongs to another attempt than its base');
        if (typeof j.reason !== 'string' || j.reason.trim().length < 4) e.push(w + ': correction reason missing');
        const p1 = n === 2 ? slotJob(j, 1) : null; if (n === 2 && (!p1 || !['final', 'failed', 'cancelled'].includes(p1.status))) e.push(w + ': the previous correction slot is missing or not terminal');
        const prev = p1 && p1.status === 'final' ? ridOf(m, 1) : ridOf(m, 0); if (j.supersedes !== prev) e.push(w + ': supersedes link is ' + j.supersedes + ', expected ' + prev); } else if (j.supersedes) e.push(w + ': a base job supersedes nothing');
      if (j.integrity && j.integrity.discarded.length && !(j.status === 'failed' && j.integrity.state === 'reconciled' && !j.reviewId)) e.push(w + ': exclusions recorded on a job that is not a reconciled failed job');
      for (const d of j.integrity && Array.isArray(j.integrity.discarded) ? j.integrity.discarded : []) { const r = RV.get(d && d.id); if (r && (r.jobId !== j.id || jobs.some(q => q.reviewId === d.id))) { e.push(w + ': exclusion references a committed or foreign review ' + d.id); continue; } if (!r) e.push(w + ': excluded review ' + (d && d.id) + ' missing'); else if (d.digest !== await x.sha256hex(canon(r))) e.push(w + ': excluded review ' + d.id + ' changed'); } }
    for (const j of jobs) { const w = 'grading/' + j.id, inp = await x.inputs(j); if (!inp) { e.push(w + ': owning attempt, final submission, rubric pin or item is not available (orphaned job)'); continue; } const a = inp.attempt, f = inp.final;
      if (!(a && f && a.id === j.attemptId && a.finalId === j.finalId && f.id === j.finalId && f.attemptId === a.id && f.commitRev <= a.rev && ['submitted', 'graded'].includes(a.status) && !(a.integrity && a.integrity.state === 'conflict') && f.payload && canon(f.payload.bind) === canon(a.bind) && a.bind.rubricId === j.rubricId && a.bind.rubricVersion === j.rubricVersion && inp.rubric && inp.rubric.rubricId === j.rubricId && inp.rubric.rubricVersion === j.rubricVersion && inp.item)) e.push(w + ': not bound to a committed attempt, final submission and pinned rubric and item'); }
    if (e.length) return e;
    for (const r of revs) { const w = 'reviews/' + r.id, m = RID.exec(String(r.id)), j = J.get(r.jobId);
      if (!m) { e.push(w + ': not a canonical review id'); continue; } if (r.profile !== 'dd-review-1') { e.push(w + ': profile marker missing or altered (identity comes from the id; the marker must still be present)'); continue; }
      if (!j) { e.push(w + ': review without its job'); continue; } const jm = parts(j), n = jm[4] ? +jm[4] : 0, ex = j.status !== 'final' && (j.integrity.discarded || []).some(d => d.id === r.id);
      if (r.id !== ridOf(jm, n) || r.k !== n || r.finalId !== j.finalId || r.attemptId !== j.attemptId || !r.rubricRef || r.rubricRef.id !== j.rubricId || r.rubricRef.version !== j.rubricVersion) { e.push(w + ': id, k or pins differ from its job'); continue; }
      if (!ex && (j.status !== 'final' || j.reviewId !== r.id)) { e.push(w + ': orphan review (the job does not commit it and no exclusion is recorded)'); continue; }
      if (ex) continue; /* an excluded review is preserved byte-for-byte (digest checked above) and carries no credit */
      if (r.credit !== false || r.provisional !== true || r.calibration !== 'none') e.push(w + ': credit, provisional or calibration flag altered');
      if (!Number.isSafeInteger(r.commitRev) || r.commitRev !== j.rev) e.push(w + ': commitRev does not match the committing job revision');
      const t = j.tries.find(q => q.tryId === r.tryId); if (!t || t.status !== 'final' || t.dispatchRev !== r.dispatchRev) e.push(w + ': try or dispatch revision differs from the job'); else if (r.synthetic !== (t.provenance !== 'live')) e.push(w + ': synthetic flag differs from the application-owned dispatch provenance of its try (' + t.provenance + ')');
      if (r.needsDispute !== (r.criteria || []).some(q => q && q.status === 'abstained')) e.push(w + ': needsDispute differs from the criterion abstentions');
      const sup = n ? (slotJob(j, n - 1) && n === 2 && slotJob(j, 1).status === 'final' ? ridOf(jm, 1) : ridOf(jm, 0)) : null; if ((r.supersedes || null) !== sup) e.push(w + ': supersedes chain differs (expected ' + sup + ')');
      const src = sup ? RV.get(sup) : null; if (sup && !src) e.push(w + ': superseded review missing'); else if (src) { if (!r.position || !src.position || r.position.id !== src.position.id || r.position.at !== src.position.at) e.push(w + ': position differs from the superseded review'); if (r.finalizedAt < src.finalizedAt) e.push(w + ': correction chronology (finalizedAt before the review it supersedes)'); } else if (!r.position || r.position.id !== r.id || r.position.at !== r.finalizedAt) e.push(w + ': position of an original review');
      const inp = await x.inputs(j); if (!inp) { e.push(w + ': committed attempt, final, rubric pin or item not available'); continue; }
      const a = inp.attempt, f = inp.final; if (!(a && f && a.id === j.attemptId && a.finalId === j.finalId && f.attemptId === a.id && f.commitRev <= a.rev && ['submitted', 'graded'].includes(a.status) && f.payload && canon(f.payload.bind) === canon(a.bind) && a.bind.rubricId === j.rubricId && a.bind.rubricVersion === j.rubricVersion && inp.rubric.rubricId === j.rubricId && inp.rubric.rubricVersion === j.rubricVersion)) { e.push(w + ': not bound to a committed attempt, final and rubric pin'); continue; }
      try { reproduceVerdict(inp.rubric, r); } catch (er) { e.push(w + ': ' + er.message); }
      e.push(...await verifyReview(r, j, inp, w, x.sha256hex)); }
    const ids = new Set(revs.map(r => r.id)); for (const k of (R.weaknesses || [])) if (k && (ids.has(k.reviewId) || /^wk-design-/.test(String(k.id)) || k.kind === 'design')) e.push('weaknesses/' + k.id + ': design weaknesses are derived from the verified heads and are never restored from a backup');
    return e; }
  /* ---- S11: design weaknesses and progression. A dedicated pure function (the coding updateQueue is never called for design and never sees a design review); the state is recomputed from scratch from the ordered heads, so it is idempotent under recovery and restoration and nothing derived is ever stored. ---- */
  /* evidence class of one review: independent | guided | synthetic | disputed | conflicting | failed | pending | none. Only `independent` can award progression; `independent` and `guided` may queue weaknesses. */
  function designEvidence(o) { const { review, job, headId, attempt, prefix } = o; const c = (cls, reason) => ({ cls, reason, queue: cls === 'independent' || cls === 'guided' || cls === 'retry', credit: cls === 'independent' });
    if (job && job.integrity && job.integrity.state === 'conflict' || (attempt && attempt.integrity && attempt.integrity.state === 'conflict')) return c('conflicting', 'integrity conflict');
    if (!job) return c('none', 'no job'); if (['failed', 'cancelled'].includes(job.status)) return c('failed', 'job ' + job.status); if (job.status !== 'final') return c('pending', 'job not final');
    if (!review) return c('conflicting', 'final job without a review'); if (job.reviewId !== review.id || headId !== review.id) return c('conflicting', 'superseded, unverified or not the head');
    const ft = (job.tries || []).find(t => t.tryId === review.tryId); if (!ft || ft.status !== 'final') return c('conflicting', 'no final try for this review');
    if (review.disputed || review.needsDispute || (review.criteria || []).some(r => r && r.status === 'abstained')) return c('disputed', 'an abstention (also of an optional criterion) or a dispute needs resolution');
    if (review.synthetic || ft.provenance !== 'live') return c('synthetic', 'synthetic or not provably live (application-owned dispatch provenance)');
    if (review.evidenceClass !== 'independent' || review.mode === 'guided' || (Array.isArray(prefix) && prefix.some(e => e && e.k === 'hint'))) return c('guided', 'guided or aided');
    const fam = o.jobs && o.jobs.length ? o.jobs : [job]; if (fam.some(q => q && (q.tries || []).some(t => t.status !== 'final'))) return c('retry', 'a grading retry (a timed-out, retired, invalid or failed try) never earns independent credit');
    if (attempt && attempt.bind && (review.validatorRev || 'dd-validate-1') !== pinnedValidator(attempt)) return c('conflicting', 'validator generation mismatch'); const ind = c('independent', 'verified independent head'); if (!substantive(review)) ind.credit = false, ind.reason = 'independent for recurrence only: no substantive behavioral evidence for credit'; return ind; }
  /* rev 4.5 G45-4: a required criterion whose opportunity was never presented cannot be assessed; resolved before dispatch with no AI call and no grading try */
  function preflight(item, rubric, prefix) { const off = present(item, prefix), missing = rubric.criteria.filter(c => c.required && !off[c.id]).map(c => c.id); return missing.length ? { resolved: true, verdict: 'INSUFFICIENT_EVIDENCE', unavailable: missing, aiCalls: 0, triesConsumed: 0 } : { resolved: false, aiCalls: 1 }; }
  const dayOf = at => new Date(Date.parse(at)).toISOString().slice(0, 10), addDays = (at, n) => new Date(Date.parse(at) + n * 86400000).toISOString().slice(0, 10);
  /* related criteria R(w): every rubric criterion whose pinned row holds the (skill, cause) pair and whose skill is in the item's weaknessSkills, from the pinned rubric and table, never from the model */
  const relatedOf = (rubric, item, skill, cause) => (item.weaknessSkills || []).includes(skill) ? rubric.criteria.filter((c, i) => c.skills.includes(skill) && (CAUSES[i] || '').split(' ').includes(cause)).map(c => c.id) : [];
  /* entries: [{review, cls, rubric, item, offered (present() map), priorStatus}]; returns weakness records sorted by id */
  function designProgress(entries) {
    const E = (entries || []).filter(e => e && e.review && e.review.position && Number.isFinite(Date.parse(e.review.position.at))).map(e => ({ ...e })).sort((a, b) => (Date.parse(a.review.position.at) - Date.parse(b.review.position.at)) || (a.review.position.id < b.review.position.id ? -1 : a.review.position.id > b.review.position.id ? 1 : 0));
    const W = new Map(), id = (sk, ca) => 'wk-design-' + sk + '-' + ca;
    for (const e of E) if (['independent', 'guided'].includes(e.cls)) for (const z of e.review.weaknesses || []) { const w = id(z.skill, z.cause); if (!W.has(w)) W.set(w, { id: w, kind: 'design', skill: z.skill, cause: z.cause, related: new Set(), groups: new Map(), evidence: [] }); }
    for (const e of E) { const lvl = e.review.target && e.review.target.level, rb = e.review.rubricRef; const queued = new Set((e.review.weaknesses || []).map(z => id(z.skill, z.cause)));
      for (const w of W.values()) { const R = e.rubric && e.item ? relatedOf(e.rubric, e.item, w.skill, w.cause) : []; R.forEach(x => w.related.add(x)); let role = 'neutral';
        const row = c => (e.review.criteria || []).find(r => r.id === c), off = R.filter(c => e.offered && e.offered[c] === true);
        if (e.cls === 'independent') {
          const key = [w.id, lvl, rb.id, rb.version].join('|'); let g = w.groups.get(key); if (!g) w.groups.set(key, g = { level: lvl, rubricId: rb.id, rubricVersion: rb.version, items: new Set(), due: null });
          if (off.some(c => { const r = row(c); return r && ((r.status === 'assessed' && r.score <= 2) || r.status === 'not_demonstrated'); })) { g.items.clear(); g.due = null; role = 'recurrence'; }
          else if (off.length && off.every(c => { const r = row(c); return r && r.status === 'assessed' && r.score >= 3 && (e.review.validatorRev !== 'dd-validate-2' || rowSubst(r)); }) && e.priorStatus === 'unseen' && ['HIRE', 'STRONG_HIRE'].includes(e.review.verdict) && !(e.review.capsTriggered || []).length && !e.review.insufficient && !(e.requiredMissing) ) { if (!g.items.has(e.review.target.itemId)) { g.items.add(e.review.target.itemId); g.due = addDays(e.review.position.at, g.items.size >= 2 ? 7 : 3); } role = 'qualified'; } }
        if (role !== 'neutral' || queued.has(w.id)) w.evidence.push({ reviewId: e.review.id, position: e.review.position, cls: e.cls, role: role === 'neutral' ? 'queued' : role }); } }
    return [...W.values()].sort((a, b) => a.id < b.id ? -1 : 1).map(w => ({ id: w.id, kind: 'design', skill: w.skill, cause: w.cause, relatedCriteria: [...w.related].sort(), status: 'open', evidence: w.evidence,
      groups: [...w.groups.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1).map(([, g]) => { const n = g.items.size; return { level: g.level, rubricId: g.rubricId, rubricVersion: g.rubricVersion, qualifyingItems: [...g.items].sort(), qualifyingCount: n, improvement: n >= 2 ? 'provisional' : 'none', verifiedClearance: n >= 2 ? 'pending' : 'none', rehearsalPriority: n >= 2 ? 'reduced' : 'normal', dueDate: g.due }; }) })); }
  /* packet block budgets (S9): characters / UTF-8 bytes per block and for the whole packet; no silent truncation */

  /* integration (S9 to S11): the application builds the review from the validated response; the verdict, caps and evidence classes are application-computed, never model-supplied */
  function resolveRows(rows, sections, checks) { const CK = ckFacts(checks), ff = Object.assign(Object.create(null), CK, CK.relations || {}), sec = Object.fromEntries(sections.filter(r => r.disposition === 'locked').map(r => [r.stageId, r]));
    return rows.map(e => { const r = { ...e };
      if (e.kind === 'quote') r.resolved = { text: e.text };
      else if (e.kind === 'field') r.resolved = { value: (sec[e.stageId].fields.find(f => f.id === e.fieldId) || {}).value };
      else if (e.kind === 'section-lines' || e.kind === 'code-lines') r.resolved = { excerpt: sec[e.stageId].text.split('\n').slice(e.from - 1, e.to).join('\n') };
      else if (e.kind === 'check') { const v = ff[e.checkId]; r.resolved = { status: typeof v === 'string' ? v : JSON.stringify(v) }; }
      return r; }); }
  function makeReview(o) { const { body, rubric, job, final, attempt, now } = o; const mode = attempt.bind.mode, rows = rubric.criteria, fin = new Date(now).toISOString();
    const entries = body.criteria.map(c => ({ id: c.id, status: c.status, score: c.score })), CK = ckFacts(final.checks);
    const v = verdict(rubric, entries, { 'estimate-consistency': CK['estimate-consistency'] }, o.opportunities || null);
    const t = job.tries.find(x => x.tryId === job.activeTryId); need(t, 'no active try');
    const crit = body.criteria.map((c, i) => ({ id: c.id, name: rows[i].name, weight: rows[i].weight, status: c.status, score: c.score, confidence: c.confidence, rationale: c.rationale, anchorJustification: c.anchorJustification || null, reason: c.reason || null, evidence: resolveRows(c.evidence, final.payload.sections, final.checks), topClaims: c.topClaims }));
    return { schemaVersion: 1, profile: 'dd-review-1', attemptId: attempt.id, finalId: final.id, jobId: job.id, tryId: t.tryId, packetDigest: t.packetDigest, dispatchRev: t.dispatchRev, finalizedAt: fin, createdAt: fin,
      position: o.supersededPosition || { at: fin, id: null }, rubricRef: { id: rubric.rubricId, version: rubric.rubricVersion }, target: body.target, mode, evidenceClass: mode === 'guided' ? 'guided' : 'independent', reason: job.reason || null,
      ...(o.validatorRev ? { validatorRev: o.validatorRev } : {}), provisional: true, calibration: 'none', credit: false, synthetic: t.provenance !== 'live', needsDispute: crit.some(c => c.status === 'abstained'), verdict: v.verdict, mean: v.mean === undefined ? null : v.mean, insufficient: !!v.insufficient, capsTriggered: v.capsTriggered, includedWeightMilli: v.includedWeightMilli, weightedSumMilli: v.weightedSumMilli, preCapVerdict: v.preCapVerdict === undefined ? null : v.preCapVerdict, method: v.method,
      criteria: crit, strengths: body.strengths, weaknesses: body.weaknesses, violations: body.violations, integrity: { state: 'ok' } }; }
  /* progression credit gate: only the verified head of a final, conflict-free job; never guided, synthetic, disputed, superseded, invalid or failed work */
  function creditGate(o) { const { review, job, headId, attempt } = o; const no = r => ({ eligible: false, reason: r });
    if (!review || !job) return no('no review'); if (review.disputed) return no('disputed'); if (job.status !== 'final' || job.reviewId !== review.id) return no('job not final for this review');
    if ((job.integrity && job.integrity.state === 'conflict') || (attempt && attempt.integrity && attempt.integrity.state === 'conflict')) return no('integrity conflict'); if (headId !== review.id) return no('superseded or head not verified');
    if (attempt && attempt.bind && (review.validatorRev || 'dd-validate-1') !== pinnedValidator(attempt)) return no('validator generation mismatch'); if (!substantive(review)) return no('no substantive behavioral evidence'); /* rev 4.5: prospective gate shared with designEvidence */
    if (review.evidenceClass !== 'independent') return no('guided evidence never clears a weakness'); if (review.synthetic) return no('synthetic'); if (review.needsDispute || (review.criteria || []).some(r => r && r.status === 'abstained')) return no('an abstention needs resolution'); if (job.tries) { const ft = job.tries.find(t => t.tryId === review.tryId); if (!ft || ft.provenance !== 'live') return no('synthetic or unproven provenance'); if (job.tries.some(t => t.status !== 'final')) return no('retry after a non-final try'); } return { eligible: true, reason: 'verified head of a final job (S11 applies the weakness rules)' }; }
  /* I4: the exact prompt text sent: the raw blocks joined as measured by the QA oracle, then the correlation line the model must echo. Limits apply to this text (S9 measurement basis). */
  /* T1/T3: application-owned trailer lines after the unchanged block text. TARGET is the exact application-generated target (key order as the validator compares it). GRADING-CONTEXT lists, per criterion, whether it was offered, the revealed opportunity references usable in absence rows (offered criteria only, never an unrevealed one) and the (skill, cause) values a weakness may use (the item's skills crossed with the pinned rubric row, causes from the S11 table). */
  function gradingContext(item, rubric, prefix) { const off = present(item, prefix); return rubric.criteria.map((c, i) => off[c.id] ? { id: c.id, offered: true, absenceRefs: item.opportunities[i].allOf, weaknessSkills: c.skills.filter(k => item.weaknessSkills.includes(k)), weaknessCauses: CAUSES[i].split(' ') } : { id: c.id, offered: false }); }
  const transmit = (packet, d) => Object.values(packet.blocks).join('\n') + (d.target ? '\nTARGET ' + JSON.stringify(d.target) : '') + (d.context ? '\nGRADING-CONTEXT ' + JSON.stringify(d.context) : '') + '\nDISPATCH ' + JSON.stringify({ jobId: d.jobId, tryId: d.tryId, packetDigest: d.packetDigest });
  const measureText = s => { need(typeof s === 'string', 'prompt'); const c = cp(s), b = by(s); need(c <= 80000 && b <= 120000, 'oversize:prompt'); return [c, b]; };
  const LIMITS = [['instructions', 5000, 6000], ['rubric', 20000, 30000], ['case', 15800, 24000], ['transcript', 26000, 36000], ['check facts', 3000, 4000], ['reveal summary', 1500, 2000], ['private', 6000, 9000]];
  function measure(blocks) { need(same(Object.keys(blocks), LIMITS.map(l => l[0])), 'blocks'); const sz = Object.values(blocks).map(x => [cp(x), by(x)]); const all = Object.values(blocks).join('\n'); sz.push([cp(all), by(all)]);
    sz.forEach((a, i) => { const L = i < 7 ? [LIMITS[i][1], LIMITS[i][2]] : [80000, 120000]; need(a[0] <= L[0] && a[1] <= L[1], 'oversize:' + (i < 7 ? LIMITS[i][0] : 'packet')); }); return sz; }
  /* Q1: packet construction from a pinned, committed final submission (S9). Never called by navigation, start, lock, submit or restore; the caller passes an explicit confirmed request. deps = {chash, sha256hex} (async). `instructions` is the approved fixed template (supplied by the caller; the production wording is not set in the frozen contract). Returns {blocked, reason} on any failure: nothing is truncated, sent or consumed. */
  async function buildPacket(o) {
    const { final, attempt, item, rubric, deps } = o; const fail = r => ({ blocked: true, reason: r });
    try {
      need(o.confirmed === true, 'explicit confirmed final-only request required');
      need(attempt && ['submitted', 'graded'].includes(attempt.status) && !(attempt.integrity && attempt.integrity.state === 'conflict'), 'attempt not eligible');
      need(final && typeof final.id === 'string' && final.id.endsWith('-sfinal') && attempt.finalId === final.id && final.attemptId === attempt.id && final.commitRev <= attempt.rev, 'final not committed by the attempt');
      const P = final.payload || final.preimage; need(P && P.profile === 'dd-1' && Array.isArray(P.sections) && Array.isArray(P.prefix) && P.bind, 'final payload shape');
      const key = final.key || final.submissionKey; need(key === 'sha256:' + await deps.sha256hex(final.attemptId + await deps.chash(P)), 'final key mismatch');
      need(attempt.bind && canon(P.bind) === canon(attempt.bind), 'final binding differs from the committed attempt binding');
      const log = JSON.stringify((Array.isArray(attempt.reveals) ? attempt.reveals : [null]).map(e => e && [e.n, e.k, e.r]));
      need(Array.isArray(attempt.reveals) && log === JSON.stringify(P.prefix.map(e => [e.n, e.k, e.r])), 'reveal history differs from the committed reveal log');
      const locked = P.sections.filter(x => x.disposition === 'locked').map(x => x.stageId);
      need(Array.isArray(attempt.locks) && JSON.stringify(attempt.locks.map(l => l.stageId)) === JSON.stringify(locked), 'locked sections differ from the committed locks');
      const bd = P.bind; need(bd.itemId === item.id && bd.itemVersion === item.itemVersion && bd.rubricId === rubric.rubricId && bd.rubricVersion === rubric.rubricVersion, 'pin mismatch');
      need(bd.contentHash === await deps.chash(item) || bd.contentHash === rubric.contentHash, 'content hash mismatch');
      need(P.sections.length === 7 && P.sections.every(x => x.disposition === 'locked') || P.prefix.some(e => e.k === 'early-submit'), 'final incomplete');
      const lvl = bd.targetLevel, off = present(item, P.prefix), seen = k => P.prefix.filter(e => e.k === k).map(e => e.r);
      need(typeof o.instructions === 'string' && o.instructions.length > 0, 'instructions template missing');
      const rubricRows = rubric.criteria.map(c => ({ id: c.id, name: c.name, weight: c.weight, required: c.required, stageIds: c.stageIds, checks: c.checks, evidenceKinds: c.evidenceKinds, anchors: c.anchorsByLevel[lvl], opportunity: off[c.id] ? 'offered' : 'not-offered' }));
      const stagesShown = seen('stage-presented'), injShown = seen('injection'), dive = seen('dive')[0], asked = seen('clarification');
      const diveOpt = dive ? item.stages.flatMap(s => s.diveOptions || []).find(d => d.id === dive) : null;
      const cas = { prompt: item.prompt, stages: item.stages.filter(s => stagesShown.includes(s.id)).map(s => ({ id: s.id, prompt: s.prompt })), injections: item.injections.filter(e => injShown.includes(e.id)), dive: diveOpt ? { id: diveOpt.id, label: diveOpt.label, prompt: diveOpt.prompt } : null, asked: asked.map(id => { const q = item.clarifications.find(x => x.id === id); return { id: q.id, question: q.question, answer: q.answer }; }) };
      const transcript = P.sections.filter(x => x.disposition === 'locked').map(x => '<<<STAGE ' + x.stageId + '\n' + x.text + '\n' + x.fields.map(f => f.id + ': ' + f.value + '\n').join('') + 'STAGE>>>\n').join('');
      need(final.checks && typeof final.checks === 'object', 'stored checks missing'); const CKF = normChecks(final.checks);
      const blocks = { instructions: o.instructions, rubric: JSON.stringify(rubricRows), case: JSON.stringify(cas), transcript, 'check facts': JSON.stringify(CKF), 'reveal summary': JSON.stringify(P.prefix.map(e => ({ n: e.n, k: e.k, r: e.r }))), private: (rubric.needsPrivate && o.privateApproved === true && item.private) ? JSON.stringify(o.privateBlock || '') : '' };
      const sizes = measure(blocks); const packet = { schema: 'dd-packet-1', target: { itemId: item.id, itemVersion: item.itemVersion, rubricId: rubric.rubricId, rubricVersion: rubric.rubricVersion, level: lvl }, blocks };
      const preimage = canonSorted(packet), digest = await deps.chash(packet);
      const hidden = [...item.clarifications.filter(q => !asked.includes(q.id)).map(q => q.answer), ...item.injections.filter(e => !injShown.includes(e.id)).map(e => e.text), ...item.stages.filter(s => !stagesShown.includes(s.id)).map(s => s.prompt), ...(item.hints || []).map(h => h.text), ...(((item.private || {}).solutionFamilies) || [])].filter(x => typeof x === 'string' && x.length > 12);
      need(hidden.every(h => !preimage.includes(JSON.stringify(h).slice(1, -1))), 'disclosure violation: unrevealed or private text in packet');
      return { packet, digestPreimage: preimage, packetDigest: digest, sizes, target: packet.target };
    } catch (e) { return fail(e.message); }
  }
  const canonSorted = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(x => [x, v[x]])) : v).replace(/[\u0080-\uffff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  return { preflight, reviewSize, canonJ, substantive, pinnedValidator, gradingContext, exposureErrors, designEvidence, designProgress, relatedOf, backupErrors, verifyReview, isDJob, isDRev, reproduceVerdict, normChecks, resolveRows, transmit, measureText, makeReview, creditGate, buildPacket, measure, Jobs, receive, strictParse, validate, verdict, classify, present, bounded };
})();
if (typeof module !== 'undefined') module.exports = DG;
