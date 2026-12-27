/* G3 staged design sessions (contract 1.4.0 S2, S4, S5, S6). Pure logic over an injected store; no network, AI, clock or randomness of its own.
   deps = { store:{get(path),set(path,doc)}, canonJSON, sha256hex, DC, now(), sleep(ms), deviceId, writerId } */
const DS = (() => {
  const LEASE_MS = 600000, MAXLOG = 80, GCP = 24000, GB = 34000;
  const cp = s => [...s].length, u8 = s => new TextEncoder().encode(s).length;
  const normText = s => String(s == null ? '' : s).normalize('NFC').replace(/\r\n?/g, '\n').trim();
  const badText = t => /[\u0000-\u0008\u000b-\u001f\u007f]/.test(t) || /(^|\n)(<<<|>>>)/.test(t);
  const clone = o => JSON.parse(JSON.stringify(o));
  class Conflict extends Error { constructor(why) { super('conflict: ' + why); this.why = why; } }

  /* ---- reveal-log replay (S4.2a state machine) ---- */
  function replay(log, item) {
    const st = item.stages, N = st.length, S = { presented: new Set(), locked: new Set(), inj: {}, clar: new Set(), hints: {}, dive: null, terminal: null, shown: [] };
    const byOrd = k => st[k - 1];
    const fail = m => ({ ok: false, error: m });
    let cur = 0;
    for (let i = 0; i < log.length; i++) {
      const e = log[i];
      if (e.n !== i + 1) return fail('n gap at ' + (i + 1));
      if (S.terminal) return fail('entry after terminal');
      if (i === 0 && !(e.k === 'stage-presented' && e.r === st[0].id)) return fail('first entry');
      if (e.k === 'stage-presented') {
        const k = st.findIndex(x => x.id === e.r) + 1; if (!k || S.presented.has(k)) return fail('present ' + e.r);
        if (k !== 1 && !(S.locked.has(k - 1) && log[i - 1].k === 'lock')) return fail('present out of order ' + e.r);
        S.presented.add(k); cur = k;
      } else if (e.k === 'lock') {
        const k = st.findIndex(x => x.id === e.r) + 1;
        if (!k || !S.presented.has(k) || S.locked.has(k) || k !== cur) return fail('lock ' + e.r);
        for (let j = 1; j < k; j++) if (!S.locked.has(j)) return fail('lock gap');
        S.locked.add(k);
        const nx = log[i + 1];
        if (k < N && nx && nx.k !== 'early-submit' && !(nx.k === 'stage-presented' && nx.r === byOrd(k + 1).id)) return fail('lock not followed by next stage');
        if (k < N && !nx) return fail('lock tail');
      } else if (e.k === 'injection') {
        const inj = item.injections.filter(x => x.stageId === byOrd(cur).id).sort((a, b) => a.order - b.order);
        const done = S.inj[byOrd(cur).id] = S.inj[byOrd(cur).id] || [];
        if (S.locked.has(cur) || !inj[done.length] || inj[done.length].id !== e.r) return fail('injection ' + e.r);
        done.push(e.r);
      } else if (e.k === 'clarification') {
        if (cur !== 1 || S.locked.has(1) || S.clar.has(e.r) || S.clar.size >= (item.maxAsk || 8)) return fail('clarification ' + e.r);
        if (!item.clarifications.some(c => c.id === e.r)) return fail('unknown clarification');
        S.clar.add(e.r);
      } else if (e.k === 'hint') {
        const [sid, lv] = String(e.r).split(':'), l = +lv;
        if (sid !== byOrd(cur).id || S.locked.has(cur) || !(l >= 1 && l <= 3)) return fail('hint ' + e.r);
        if ((S.hints[sid] || 0) !== l - 1) return fail('hint order ' + e.r);
        S.hints[sid] = l;
      } else if (e.k === 'dive') {
        const s5 = st.find(s => s.diveOptions); if (!s5 || byOrd(cur).id !== s5.id || S.locked.has(cur) || S.dive || !s5.diveOptions.some(d => d.id === e.r)) return fail('dive ' + e.r);
        S.dive = e.r;
      } else if (e.k === 'submit' || e.k === 'early-submit') {
        if (e.r !== 'final') return fail('terminal ref');
        const nl = S.locked.size;
        if (e.k === 'submit' && nl !== N) return fail('submit before all locked');
        if (e.k === 'early-submit' && !(nl >= 1 && nl < N)) return fail('early-submit lock count');
        S.terminal = e.k;
      } else return fail('kind ' + e.k);
    }
    S.current = cur; return { ok: true, state: S };
  }

  /* ---- limits (S5.0 subset used by lock): returns errors for a stage's text + fields ---- */
  function gen2(bind) { return !!(bind && bind.engines && bind.engines.checks === 'dd-checks-2'); } /* rev 4.5: engines pinned in the immutable bind; attempts without it keep rev 4.4 semantics */
  function validateStage(item, k, text, fields, DC, used, G2) {
    const s = item.stages[k - 1], errs = [], t = normText(text), vals = [];
    if (badText(t)) errs.push('forbidden characters');
    if (!G2 && cp(t) < s.minChars) errs.push('text below minChars'); if (cp(t) > s.maxChars) errs.push('text above maxChars');
    let content = cp(t), bytes = u8(t);
    for (const f of s.fields) {
      let v = String((fields || {})[f.id] == null ? '' : (fields || {})[f.id]).normalize('NFC').trim();
      if (v !== '' && f.kind === 'number') { try { v = DC.decimal(v); } catch (_) { errs.push('field ' + f.id + ' lexical'); } }
      const minLen = f.minLen == null ? (f.required ? 1 : 0) : f.minLen;
      if (G2 ? (v !== '' && cp(v) > f.maxLen) : (v === '' ? f.required : (cp(v) < minLen || cp(v) > f.maxLen))) errs.push('field ' + f.id + ' length');
      vals.push({ id: f.id, value: v }); content += cp(v); bytes += u8(v);
    }
    for (const x of Object.keys(fields || {})) if (!s.fields.some(f => f.id === x)) errs.push('undeclared field ' + x);
    if (G2 && s.ordinal === 4 && DC.diagram(splitDiagram(t)[0]) === 'size-limits') errs.push('diagram size-limits'); /* rev 4.5 G45-3 */
    const later = G2 ? 0 : item.stages.slice(k).reduce((a, x) => a + x.minChars + x.fields.filter(f => f.required).reduce((b, f) => b + (f.minLen == null ? 1 : f.minLen), 0), 0);
    if (used.cp + content > GCP - later || used.b + bytes > GB - later) errs.push('global budget');
    return { errs, text: t, fields: vals, content, bytes };
  }

  /* ---- mode-aware reader boundary: what a learner may see ---- */
  function view(item, att, draft) {
    const R = replay(att.reveals, item); if (!R.ok) return { error: 'log does not replay' };
    const S = R.state, guided = att.bind.mode === 'guided', out = { title: item.title, prompt: item.prompt, mode: att.bind.mode, status: att.status, stages: [] };
    item.stages.forEach((s, i) => {
      const k = i + 1; if (!S.presented.has(k)) return;
      const v = { id: s.id, ordinal: k, title: s.title, prompt: s.prompt, locked: S.locked.has(k), fields: s.fields.map(f => ({ id: f.id, label: f.label, kind: f.kind, unit: f.unit, basis: f.basis, required: f.required })) };
      if (s.diveOptions) v.diveOptions = s.diveOptions.map(d => ({ id: d.id, label: d.label, prompt: d.prompt })), v.dive = S.dive;
      v.injections = (S.inj[s.id] || []).map(id => { const j = item.injections.find(x => x.id === id); return { id, kind: j.kind, text: j.text }; });
      if (k === 1) v.clarifications = item.clarifications.map(c => ({ id: c.id, question: c.question, answer: S.clar.has(c.id) ? c.answer : undefined, asked: S.clar.has(c.id) }));
      if (guided) v.hints = (item.hints || []).filter(h => h.stageId === s.id && h.level <= (S.hints[s.id] || 0)).map(h => ({ level: h.level, text: h.text }));
      out.stages.push(v);
    });
    if (draft) out.draft = draft;
    return out;
  }

  /* ---- mode-based feedback (guided: live diagram and relation feedback; independent: syntax only) ---- */
  function feedback(item, mode, fields, diagramText, DC) {
    const d = diagramText == null ? null : DC.diagram(diagramText);
    if (mode !== 'guided') return { diagram: d === 'size-limits' ? { error: 'size-limits' } : d ? { malformed: d[2] } : null };
    return { diagram: d === 'size-limits' ? { error: 'size-limits' } : d ? { components: d[0], edges: d[1], malformed: d[2], duplicate: d[3], dangling: d[4], isolated: d[5] } : null };
  }

  /* diagram binding (item prompt, stage 4): the diagram is the first paragraph of the stage-4 text (text before the first blank line); the explanation follows. Same rule as the QA oracle. */
  const splitDiagram = t => { const i = t.indexOf('\n\n'); return i < 0 ? [t, ''] : [t.slice(0, i), t.slice(i + 2)]; };
  /* rev 4.5 G45-3: authoritative limits over locked sections (characters, bytes, diagram), shared by lock, final/early submission and restoration */
  function limitErrors(item, sections, DC) { const e = []; let c = 0, b = 0;
    for (const sc of sections || []) { if (!sc || sc.disposition !== 'locked') continue; const st = item.stages.find(x => x.id === sc.stageId); if (!st) { e.push('unknown stage ' + sc.stageId); continue; }
      const t = String(sc.text == null ? '' : sc.text); if (cp(t) > st.maxChars) e.push(st.id + ': text above maxChars'); c += cp(t); b += u8(t);
      for (const f of sc.fields || []) { const d = st.fields.find(z => z.id === f.id), v = String(f.value == null ? '' : f.value); if (!d) e.push(st.id + ': undeclared field ' + f.id); else if (cp(v) > d.maxLen) e.push(st.id + ': field ' + f.id + ' length'); c += cp(v); b += u8(v); }
      if (st.ordinal === 4 && DC.diagram(splitDiagram(t)[0]) === 'size-limits') e.push(st.id + ': diagram size-limits'); }
    if (c > GCP) e.push('global character budget'); if (b > GB) e.push('global byte budget'); return e; }
  function computeChecks(item, sections, reveals, DC, bind) { // deterministic, recomputable from the sections and the log
    const fields = {}, texts = {}, rev = {}; let dia;
    for (const s of sections) { if (s.disposition !== 'locked') continue; s.fields.forEach(f => fields[f.id] = f.value); const st = item.stages.find(x => x.id === s.stageId); let body = s.text; if (st.ordinal === 4) { const [dg, ex] = splitDiagram(s.text); dia = dg; body = ex; } texts[s.stageId] = body; rev[s.stageId] = [st.prompt, ...reveals.filter(e => e.k === 'injection').map(e => (item.injections.find(j => j.id === e.r) || {}).text).filter(Boolean)]; }
    const out = DC.runChecks(item, fields, texts, rev, dia), has = id => out.some(r => r.id === id);
    /* production fact records (frozen S7 semantics, QA oracle facts()): size-limits passed unless the diagram check already recorded failed; completeness passed iff every stage is locked (an omitted early-submit suffix is not complete); essentials-asked {asked, essentialAsked, essentialTotal} from the clarification log */
    if (!has('size-limits')) out.push({ id: 'size-limits', status: 'passed', detail: 'diagram and payload within limits' });
    const nLocked = sections.filter(s => s.disposition === 'locked').length;
    if (gen2(bind)) { /* dd-checks-2: required stage text and each required field counted independently (rev 4.5 A2.2) */ let x = 0, y = 0; for (const st of item.stages) { const sec = sections.find(r => r.stageId === st.id && r.disposition === 'locked'); y++; if (sec && String(sec.text || '').trim() !== '') x++; for (const f of st.fields.filter(f => f.required)) { y++; const fv = sec && (sec.fields || []).find(q => q.id === f.id); if (fv && String(fv.value == null ? '' : fv.value).trim() !== '') x++; } } out.push({ id: 'completeness', status: x === y ? 'passed' : 'incomplete', detail: x + ' of ' + y + ' required components answered' }); }
    else out.push({ id: 'completeness', status: nLocked === item.stages.length ? 'passed' : 'incomplete', detail: nLocked + ' of ' + item.stages.length + ' stages locked' });
    const asked = new Set(reveals.filter(e => e.k === 'clarification').map(e => e.r)), ess = (item.clarifications || []).filter(q => q.role === 'essential').map(q => q.id);
    out.push({ id: 'essentials-asked', status: 'recorded', detail: JSON.stringify({ asked: asked.size, essentialAsked: ess.filter(i => asked.has(i)).length, essentialTotal: ess.length }) });
    return out;
  }
  /* older committed finals lack the three records above. The stored document is never rewritten: for grading, packet construction, verification and restore the missing records are recomputed from the committed payload by the same function (frozen recomputation rule); stored records always win. */
  const NEW_FACTS = ['size-limits', 'completeness', 'essentials-asked'];
  function withChecks(item, final, DCm) { if (!final || !Array.isArray(final.checks) || !final.payload || !Array.isArray(final.payload.sections)) return final; const miss = NEW_FACTS.filter(id => !final.checks.some(r => r && r.id === id)); if (!miss.length) return final;
    const re = computeChecks(item, final.payload.sections, (final.payload.prefix || []).map(e => ({ ...e, at: 1 })), DCm, final.payload.bind); return { ...final, checks: [...final.checks, ...re.filter(r => miss.includes(r.id))] }; }
  const renderAnswer = secs => secs.filter(s => s.disposition === 'locked').map(s => '## ' + s.stageId + '\n' + s.text + s.fields.map(f => '\n' + f.id + ': ' + f.value).join('')).join('\n');

  /* ---- the session: one page / one writer ---- */
  class Page {
    constructor(deps, item) { this.D = deps; this.item = item; this.confirmed = null; this.readOnly = null; this.expected = null; }
    p(id) { return 'attempts/' + id; }
    async chash(o) { return 'sha256:' + await this.D.sha256hex(this.D.canonJSON(o)); }
    fenced(a) { // lease rules (S2.1)
      if (!a.lease) return false; const foreign = a.writerId !== this.D.writerId || a.lease.deviceId !== this.D.deviceId;
      return foreign && this.D.now() - a.lease.at < LEASE_MS;
    }
    async scan(a) { // S2.4 detection over the committed document
      const D = this.D, id = a.id;
      if (a.integrity && a.integrity.state === 'conflict') return 'integrity flag';
      const dis = (a.integrity && a.integrity.discarded) || [];
      const fin = await D.store.get('submissions/' + id + '-sfinal');
      if (fin && a.finalId !== id + '-sfinal') { const known = dis.find(x => x.id === id + '-sfinal'); if (!known) return 'unreferenced final'; if (known.digest !== await this.chash(fin)) return 'discarded orphan changed'; }
      for (const l of a.locks) {
        const s = await D.store.get('submissions/' + id + '-s' + l.ordinal);
        if (!s) return 'missing lock doc s' + l.ordinal; if (await this.chash(s.payload) !== l.digest) return 'lock digest differs s' + l.ordinal;
      }
      for (let k = 1; k <= this.item.stages.length; k++) if (!a.locks.some(l => l.ordinal === k)) {
        const s = await D.store.get('submissions/' + id + '-s' + k);
        if (s && s.commitRev <= a.rev) { const known = dis.find(x => x.id === id + '-s' + k); if (!known) return 'committed-class orphan s' + k; if (known.digest !== await this.chash(s)) return 'discarded orphan changed'; }
      }
      if (this.confirmed) { const c = this.confirmed; if (a.rev < c.rev || !c.locks.every((d, i) => a.locks[i] && a.locks[i].digest === d) || (c.finalId && a.finalId !== c.finalId)) return 'confirmed record not extended'; }
      return null;
    }
    fail(why) { this.readOnly = why; throw new Conflict(why); }
    /* generic S2.2 action: plan(attempt) -> {attempt:newDoc, deps:[{path,doc}], result} */
    async action(attemptId, plan, opts = {}) {
      const D = this.D; if (this.readOnly) throw new Conflict(this.readOnly);
      const a = await D.store.get(this.p(attemptId)); if (!a) throw new Error('no attempt');
      const why = await this.scan(a); if (why && !opts.reconcile) this.fail(why);
      const done = ['submitted', 'graded'].includes(a.status), leaseOnly = opts.terminalLease && done; /* C17: a submitted attempt accepts lease-only actions (nothing else in the record changes) */
      if (['submitted', 'graded', 'abandoned'].includes(a.status) && !opts.reconcile && !leaseOnly) throw new Error('terminal');
      if (this.expected != null && a.rev !== this.expected) this.fail('rev changed ' + this.expected + '->' + a.rev);
      if (this.fenced(a) && !opts.takeover) { if (leaseOnly) throw Object.assign(new Error('foreign lease'), { until: a.lease.at + LEASE_MS }); this.fail('foreign lease'); }
      const P = await plan(clone(a)); const n = P.attempt;
      for (const d of P.deps || []) { // idempotent dependent writes
        const ex = await D.store.get(d.path);
        if (ex) { if (D.canonJSON(ex) !== D.canonJSON(d.doc)) this.fail('dependent differs ' + d.path); } else await D.store.set(d.path, d.doc);
      }
      n.rev = a.rev + 1; n.writerId = D.writerId; n.lease = opts.release ? null : { deviceId: D.deviceId, writerId: D.writerId, at: D.now() }; /* C17: a release really clears the lease (it was overwritten with a fresh one) */ n.lastActionAt = D.now();
      if (opts.lease || leaseOnly) n.lastActionAt = a.lastActionAt;
      await D.store.set(this.p(attemptId), n);
      for (let i = 0; i < 2; i++) { // read-back twice
        const b = await D.store.get(this.p(attemptId));
        if (!b || b.rev !== n.rev || b.writerId !== D.writerId) this.fail('read-back mismatch');
        if (i === 0) await D.sleep(500);
      }
      this.expected = n.rev; this.confirmed = { rev: n.rev, locks: n.locks.map(l => l.digest), finalId: n.finalId || null };
      return P.result;
    }
    log(a, k, r) { if (a.reveals.length >= MAXLOG) throw new Error('log full'); a.reveals.push({ n: a.reveals.length + 1, k, r, at: this.D.now() }); }

    async start(attemptId, mode, targetLevel, priorStatus, rubric) {
      const D = this.D, it = this.item; if (!it.modes.includes(mode)) throw new Error('mode not offered');
      if (await D.store.get(this.p(attemptId))) throw new Error('exists');
      const a = { id: attemptId, rev: 1, writerId: D.writerId, lease: { deviceId: D.deviceId, writerId: D.writerId, at: D.now() }, status: 'in_progress', reveals: [], locks: [], finalId: null, lastActionAt: D.now(), integrity: { state: 'ok', discarded: [] },
        bind: { targetLevel, itemId: it.id, itemVersion: it.itemVersion, contentHash: rubric.contentHash, rubricId: it.rubricId, rubricVersion: rubric.version, mode, engines: { checks: 'dd-checks-2', validate: 'dd-validate-2', parser: 'dd-diagram-1', arith: 'dd-rational-1', opp: 'dd-opp-1', key: 'dd-key-1' }, priorStatus } };
      this.log(a, 'stage-presented', it.stages[0].id);
      await D.store.set(this.p(attemptId), a);
      for (let i = 0; i < 2; i++) { const b = await D.store.get(this.p(attemptId)); if (b.rev !== 1 || b.writerId !== D.writerId) this.fail('read-back mismatch'); if (!i) await D.sleep(500); }
      this.expected = 1; this.confirmed = { rev: 1, locks: [], finalId: null }; return a;
    }
    async open(attemptId) { const a = await this.D.store.get(this.p(attemptId)); const why = await this.scan(a); if (why) this.fail(why); this.expected = a.rev; this.confirmed = { rev: a.rev, locks: a.locks.map(l => l.digest), finalId: a.finalId || null }; return a; }
    clarify(id, attemptId) { return this.action(attemptId, async a => { const c = this.item.clarifications.find(x => x.id === id); const t = clone(a); this.log(t, 'clarification', id); if (!replay(t.reveals, this.item).ok) throw new Error('clarification not allowed'); return { attempt: t, result: c.answer }; }); }
    hint(level, attemptId) { return this.action(attemptId, async a => { if (a.bind.mode !== 'guided') throw new Error('no hints in this mode'); const R = replay(a.reveals, this.item).state, sid = this.item.stages[R.current - 1].id; const h = (this.item.hints || []).find(x => x.stageId === sid && x.level === level); if (!h) throw new Error('no hint'); this.log(a, 'hint', sid + ':' + level); if (!replay(a.reveals, this.item).ok) throw new Error('hint not allowed'); return { attempt: a, result: h.text }; }); }
    inject(attemptId) { return this.action(attemptId, async a => { const R = replay(a.reveals, this.item).state, sid = this.item.stages[R.current - 1].id; const list = this.item.injections.filter(x => x.stageId === sid).sort((x, y) => x.order - y.order); const nx = list[(R.inj[sid] || []).length]; if (!nx) throw new Error('no injection'); this.log(a, 'injection', nx.id); return { attempt: a, result: nx.text }; }); }
    dive(id, attemptId) { return this.action(attemptId, async a => { this.log(a, 'dive', id); if (!replay(a.reveals, this.item).ok) throw new Error('dive not allowed'); return { attempt: a, result: id }; }); }
    usedOf(subs) { return subs.reduce((u, s) => ({ cp: u.cp + s.content, b: u.b + s.bytes }), { cp: 0, b: 0 }); }
    async lockDeps(a, k, text, fields, early) { // validate and build the stage submission document
      const D = this.D, R = replay(a.reveals, this.item).state; if (R.current !== k || R.locked.has(k)) throw new Error('stage not lockable');
      const subs = []; for (const l of a.locks) subs.push((await D.store.get('submissions/' + a.id + '-s' + l.ordinal)).meta);
      const v = validateStage(this.item, k, text, fields, D.DC, this.usedOf(subs), gen2(a.bind));
      if (v.errs.length) { const e = new Error('lock refused: ' + v.errs.join('; ')); e.errs = v.errs; throw e; }
      const sec = { stageId: this.item.stages[k - 1].id, disposition: 'locked', text: v.text, fields: v.fields };
      this.log(a, 'lock', sec.stageId);
      if (k < this.item.stages.length && !early) this.log(a, 'stage-presented', this.item.stages[k].id);
      const payload = { answer: '', code: '', execution: { provenance: 'absent', result: 'unknown' }, profile: 'dd-1', sections: [sec], bind: a.bind, prefix: a.reveals.slice(0, early ? a.reveals.length : a.reveals.findIndex(e => e.k === 'lock' && e.r === sec.stageId) + 1).map(({ n, k, r }) => ({ n, k, r })) };
      if (!early) payload.prefix = a.reveals.slice(0, a.reveals.findIndex(e => e.k === 'lock' && e.r === sec.stageId) + 1).map(({ n, k, r }) => ({ n, k, r }));
      const key = 'sha256:' + await D.sha256hex(a.id + await this.chash(payload));
      a.locks.push({ ordinal: k, stageId: sec.stageId, subId: a.id + '-s' + k, digest: await this.chash(payload) });
      return { path: 'submissions/' + a.id + '-s' + k, doc: { id: a.id + '-s' + k, attemptId: a.id, commitRev: a.rev + 1, writerId: D.writerId, key, payload, meta: { content: v.content, bytes: v.bytes } } };
    }
    lock(attemptId, text, fields) { return this.action(attemptId, async a => { const k = replay(a.reveals, this.item).state.current; const d = await this.lockDeps(a, k, text, fields, false); return { attempt: a, deps: [d], result: { ordinal: k } }; }); }
    async buildFinal(a, kind, pending = []) { // rebuilt from stored lock submissions, never from client state
      const D = this.D, N = this.item.stages.length, secs = [];
      for (let k = 1; k <= N; k++) { const l = a.locks.find(x => x.ordinal === k); if (l) { const pd = pending.find(x => x.path === 'submissions/' + a.id + '-s' + k), s = pd ? pd.doc : await D.store.get('submissions/' + a.id + '-s' + k); secs.push(s.payload.sections[0]); } else secs.push({ stageId: this.item.stages[k - 1].id, disposition: 'omitted-early-submit', text: '', fields: [] }); }
      if (gen2(a.bind)) { const le = limitErrors(this.item, secs, D.DC); if (le.length) throw new Error('submission refused: ' + le.join('; ')); }
      const answer = renderAnswer(secs);
      this.log(a, kind, 'final');
      const payload = { answer, code: '', execution: { provenance: 'absent', result: 'unknown' }, profile: 'dd-1', sections: secs, bind: a.bind, prefix: a.reveals.map(({ n, k, r }) => ({ n, k, r })) };
      const key = 'sha256:' + await D.sha256hex(a.id + await this.chash(payload));
      a.finalId = a.id + '-sfinal'; a.status = 'submitted';
      return { path: 'submissions/' + a.finalId, doc: { id: a.finalId, attemptId: a.id, commitRev: a.rev + 1, writerId: D.writerId, key, payload, checks: computeChecks(this.item, secs, a.reveals, D.DC, a.bind) } };
    }
    submit(attemptId) { return this.action(attemptId, async a => { if (a.locks.length !== this.item.stages.length) throw new Error('not all stages locked'); const d = await this.buildFinal(a, 'submit'); if (!replay(a.reveals, this.item).ok) throw new Error('log invalid'); return { attempt: a, deps: [d], result: d.doc.key }; }); }
    earlySubmit(attemptId, draft /* {text,fields} to include, or null to discard */) {
      return this.action(attemptId, async a => {
        const N = this.item.stages.length, deps = [];
        if (draft) { const k = replay(a.reveals, this.item).state.current; if (k >= N) throw new Error('unavailable at last stage'); deps.push(await this.lockDeps(a, k, draft.text, draft.fields, true)); }
        if (a.locks.length < 1 || a.locks.length >= N) throw new Error('early submission needs 1..N-1 locked stages');
        deps.push(await this.buildFinal(a, 'early-submit', deps)); if (!replay(a.reveals, this.item).ok) throw new Error('log invalid');
        return { attempt: a, deps, result: deps[deps.length - 1].doc.key };
      });
    }
    expire(attemptId) { return this.action(attemptId, async a => { a.status = 'abandoned'; a.abandonReason = 'expired'; return { attempt: a, result: 'expired' }; }); }
    /* S2.4 reconciliation (keep committed state / discard unreferenced branch); adopting a verified branch is NOT implemented */
    async reconcile(attemptId, why, adopt) {
      this.readOnly = null; this.expected = null; const D = this.D, N = this.item.stages.length;
      return this.action(attemptId, async a => {
        for (const l of a.locks) { const s = await D.store.get('submissions/' + attemptId + '-s' + l.ordinal); if (!s || await this.chash(s.payload) !== l.digest) throw new Error('cannot reconcile: committed lock missing or altered (attempt stays blocked and readable)'); }
        const dis = (a.integrity && a.integrity.discarded) || [], found = [];
        const fin = await D.store.get('submissions/' + attemptId + '-sfinal'); if (fin && a.finalId !== attemptId + '-sfinal') found.push({ id: fin.id, doc: fin, reason: 'unreferenced-final' });
        for (let k = 1; k <= N; k++) if (!a.locks.some(l => l.ordinal === k)) { const s = await D.store.get('submissions/' + attemptId + '-s' + k); if (s && s.commitRev <= a.rev) found.push({ id: s.id, doc: s, reason: 'orphan-stage' }); }
        if (adopt) { // adopt a verified branch: every document exists and recomputes; locks = committed + contiguous continuation
          if (a.status !== 'in_progress') throw new Error('cannot adopt: only available while the committed state is in progress');
          if (!fin || a.finalId === fin.id) throw new Error('cannot adopt: there is no unreferenced final submission');
          const P = fin.payload, secs = P.sections; if (!Array.isArray(secs) || secs.length !== N) throw new Error('cannot adopt: final does not cover every stage');
          if (fin.key !== 'sha256:' + await D.sha256hex(attemptId + await this.chash(P))) throw new Error('cannot adopt: final key does not recompute');
          if (P.answer !== renderAnswer(secs) || D.canonJSON(P.bind) !== D.canonJSON(a.bind)) throw new Error('cannot adopt: final answer or binding does not recompute');
          const m = secs.filter(s => s.disposition === 'locked').length; if (!secs.slice(0, m).every(s => s.disposition === 'locked') || !secs.slice(m).every(s => s.disposition === 'omitted-early-submit' && s.text === '' && s.fields.length === 0)) throw new Error('cannot adopt: locked stages are not a contiguous prefix');
          if (m < a.locks.length) throw new Error('cannot adopt: branch has fewer locks than the committed state');
          const cm = a.reveals.map(({ n, k, r }) => ({ n, k, r })); if (D.canonJSON(P.prefix.slice(0, cm.length)) !== D.canonJSON(cm)) throw new Error('cannot adopt: branch log does not extend the committed log');
          const log = P.prefix.map(e => ({ ...e, at: D.now() })), rp = replay(log, this.item); if (!rp.ok || rp.state.terminal !== (m === N ? 'submit' : 'early-submit') || log.length > MAXLOG) throw new Error('cannot adopt: branch log does not replay (' + (rp.error || 'terminal') + ')');
          const nl = a.locks.slice();
          for (let k = 1; k <= m; k++) { const s = await D.store.get('submissions/' + attemptId + '-s' + k), have = a.locks.find(l => l.ordinal === k);
            if (!s || D.canonJSON(s.payload.sections[0]) !== D.canonJSON(secs[k - 1]) || s.key !== 'sha256:' + await D.sha256hex(attemptId + await this.chash(s.payload)) || D.canonJSON(s.payload.bind) !== D.canonJSON(a.bind)) throw new Error('cannot adopt: stage ' + k + ' submission missing or does not recompute');
            if (have) { if (have.digest !== await this.chash(s.payload)) throw new Error('cannot adopt: committed lock differs'); } else nl.push({ ordinal: k, stageId: secs[k - 1].stageId, subId: s.id, digest: await this.chash(s.payload) }); }
          if (D.canonJSON(fin.checks) !== D.canonJSON(computeChecks(this.item, secs, log, D.DC, fin.payload && fin.payload.bind))) throw new Error('cannot adopt: checks do not recompute');
          a.reveals = log; a.locks = nl; a.finalId = fin.id; a.status = 'submitted'; a.integrity = { state: 'reconciled', discarded: (a.integrity && a.integrity.discarded) || [], adopted: [...nl.map(l => l.subId).filter(x => !(a.locks || []).length || true), fin.id], why: why || 'adopted verified branch' };
          return { attempt: a, result: 'adopted' };
        }
        for (const f of found) if (!dis.some(x => x.id === f.id)) dis.push({ id: f.id, commitRev: f.doc.commitRev, digest: await this.chash(f.doc), at: D.now(), reason: f.reason });
        if (found.some(f => f.reason === 'unreferenced-final') && a.status === 'in_progress') { a.status = 'abandoned'; a.abandonReason = 'reconciled-discard'; }
        a.integrity = { state: 'reconciled', discarded: dis, why: why || 'keep committed state' }; return { attempt: a, result: found.length + ' discarded' };
      }, { reconcile: true });
    }
    abandon(attemptId) { return this.action(attemptId, async a => { a.status = 'abandoned'; a.abandonReason = 'user'; return { attempt: a, result: 'abandoned' }; }); }
    release(attemptId) { return this.action(attemptId, async a => { if (a.status !== 'in_progress' && !(a.lease && a.lease.writerId === this.D.writerId)) throw new Error('no lease to release'); a.lease = null; return { attempt: a, result: 'released' }; }, { terminalLease: true, release: true }); }
    /* C17: grading needs this page to hold a live lease (S10.1). A submitted attempt could never renew it, so grading was refused after a reload or 10 minutes. The lease is taken only when it is ours, released or expired; a live foreign lease is refused with its expiry (no forced takeover), and the attempt content is never changed. */
    async gradingLease(attemptId, needMs = 300000) { const a = await this.D.store.get(this.p(attemptId)); if (!a || !['submitted', 'graded'].includes(a.status)) throw new Error('only a submitted attempt can be graded');
      if (a.lease && a.lease.writerId === this.D.writerId && this.D.now() - a.lease.at < LEASE_MS - needMs) return 'held';
      return this.action(attemptId, async x => ({ attempt: x, result: 'renewed' }), { terminalLease: true }); }
    leaseRenew(attemptId) { return this.action(attemptId, async a => ({ attempt: a, result: 'renewed' }), { lease: true }); }
    takeOver(attemptId) { return this.action(attemptId, async a => { if (a.lease && this.D.now() - a.lease.at < LEASE_MS) throw new Error('lease still active'); return { attempt: a, result: 'took over' }; }, { takeover: true }); }
    /* drafts (S5): current stage only, revision strictly increasing, rejected for locked stages */
    async saveDraft(attemptId, d) {
      const D = this.D, a = await D.store.get(this.p(attemptId)); if (!a || this.readOnly || ['submitted', 'graded', 'abandoned'].includes(a.status)) throw new Error('draft refused');
      const R = replay(a.reveals, this.item).state, sid = this.item.stages[R.current - 1].id;
      if (d.stageId !== sid || R.locked.has(R.current)) throw new Error('draft for non-current stage');
      const ex = await D.store.get('drafts/' + attemptId); if (ex && d.revision <= ex.revision) throw new Error('stale draft revision');
      await D.store.set('drafts/' + attemptId, { stageId: sid, revision: d.revision, text: d.text, fields: d.fields || {}, savedAt: D.now() });
    }
  }
  return { limits: { GCP, GB }, gen2, limitErrors, Page, Conflict, computeChecks, withChecks, renderAnswer, splitDiagram, replay, validateStage, view, feedback, normText, LEASE_MS };
})();
if (typeof module !== 'undefined') module.exports = DS;
