/* ===== DESIGN: contract 1.4.0 (staged-design profile), G1 import and compatibility layer. Pure functions: no I/O, no network, no AI, no clock.
   Shipped beside core.js; core.js is untouched so the 1.3.0 reader and the legacy submission keys stay byte-identical. ===== */
const DD = (() => {
  const C = typeof module !== 'undefined' ? require('./core.js') : CORE;
  const MARK = '1.4.0', LEVELS = ['swe2', 'swe3', 'senior'], BANDS = ['NO_HIRE', 'LEAN_NO_HIRE', 'LEAN_HIRE', 'HIRE', 'STRONG_HIRE'];
  const CHECK_IDS = ['completeness', 'size-limits', 'essentials-asked', 'estimate-consistency', 'estimate-range', 'diagram-valid', 'prompt-echo', 'padding'];
  const EVIDENCE_KINDS = ['quote', 'field', 'section-lines', 'check', 'absence'];
  const cp = s => [...String(s)].length, u8 = s => new TextEncoder().encode(String(s)).length;
  const keysOf = o => Object.keys(o || {});
  const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
  const sameSet = (a, b) => a.length === b.length && new Set(a).size === a.length && a.every(x => b.includes(x));
  const SID_RE = /^[a-z0-9._-]{1,32}$/, FID_RE = /^[a-z0-9._-]{1,24}$/;

  /* ---------- S12 vocabulary 1.7.0 ---------- */
  const NEW_SKILLS = ['sd-requirements', 'sd-estimation', 'sd-data-modeling', 'sd-storage-partitioning-replication', 'sd-messaging-async', 'sd-reliability-failure', 'sd-scaling-bottlenecks', 'lld-object-design'];
  const NEW_CAUSES = ['unclear-requirements', 'estimate-error', 'weak-data-model', 'missing-failure-handling', 'scaling-bottleneck-missed', 'inconsistent-design'];
  function vVocab14(v, prev) {
    if (!isObj(v)) return ['vocab is not an object'];
    if (v.requiresContract !== MARK) return ['vocabulary 1.7.0 must carry requiresContract "1.4.0" (S13)'];
    const { requiresContract, ...rest } = v, e = C.vVocab(rest);
    if (v.vocabVersion !== '1.7.0') e.push('only vocabulary 1.7.0 carries the 1.4.0 marker in this build');
    else {
      if (v.skills.length !== 63 || v.causes.length !== 25) e.push(`vocabulary 1.7.0 must have 63 skills and 25 causes (has ${v.skills.length} and ${v.causes.length})`);
      for (const s of NEW_SKILLS) if (!v.skills.includes(s)) e.push('missing new skill ' + s);
      for (const s of NEW_CAUSES) if (!v.causes.includes(s)) e.push('missing new cause ' + s);
    }
    if (prev) { for (const k of ['skills', 'causes']) for (const x of prev[k] || []) if (!v[k].includes(x)) e.push(`${k} dropped ${x} (additive only)`); }
    return e;
  }

  /* ---------- S5.0 stage limits and the cumulative capacity walk ---------- */
  function stageLimits(s) {
    const fs = s.fields || []; let minCP = s.minChars, maxCP = s.maxChars, over = 20 + String(s.id).length;
    const fl = fs.map(f => ({ id: f.id, kind: f.kind, required: !!f.required, minLen: f.minLen === undefined ? (f.required ? 1 : 0) : f.minLen, maxLen: f.maxLen }));
    for (const f of fl) { if (f.required) minCP += f.minLen; maxCP += f.maxLen; over += f.id.length + 3; }
    return { minCP, maxCP, over, fields: fl };
  }
  function vBudget(stages) { // returns { errors, over, rows } ; unit and ordinal named on failure
    const e = [], rows = []; let over = 0; const L = [];
    for (const s of stages) {
      const l = stageLimits(s); L.push(l); over += l.over;
      if (!(Number.isInteger(s.minChars) && Number.isInteger(s.maxChars) && s.minChars >= 0 && s.minChars <= s.maxChars && s.maxChars <= 6000)) e.push(`${s.id}: need 0 <= minChars <= maxChars <= 6000`);
      for (const f of l.fields) {
        if (!(Number.isInteger(f.minLen) && Number.isInteger(f.maxLen) && f.maxLen >= 1 && f.minLen >= 0 && f.minLen <= f.maxLen)) e.push(`${f.id}: need integers 0 <= minLen <= maxLen and maxLen >= 1`);
        else if (f.required && f.minLen < 1) e.push(`${f.id}: required field needs minLen >= 1`);
        if (f.kind === 'number' && !(f.minLen <= 23 && f.maxLen <= 24)) e.push(`${f.id}: number field needs minLen <= 23 and maxLen <= 24`);
      }
      if (l.maxCP > 6000) e.push(`${s.id}: maxCP ${l.maxCP} exceeds 6,000`);
      if (l.maxCP < l.minCP) e.push(`${s.id}: maxCP below minCP`);
    }
    if (e.length) return { errors: e, over, rows };
    if (over > 2000) e.push(`serialization overhead ${over} exceeds 2,000`);
    const sumMin = L.reduce((a, l) => a + l.minCP, 0);
    if (sumMin > 22000) e.push(`sum of minimum code points ${sumMin} exceeds 22,000`);
    let uCP = 0, uB = 0;
    L.forEach((l, i) => {
      const later = L.slice(i + 1).reduce((a, x) => a + x.minCP, 0);
      const allowedB = Math.min(4 * l.maxCP, 34000 - uB - later), allowedCP = Math.min(l.maxCP, 24000 - uCP - later, allowedB);
      rows.push({ stageId: stages[i].id, minCP: l.minCP, maxCP: l.maxCP, allowedCP, allowedB });
      if (allowedCP < l.minCP) e.push(`stage ${i + 1}: characters ${allowedCP} allowed, ${l.minCP} needed`);
      if (allowedB < l.minCP) e.push(`stage ${i + 1}: bytes ${allowedB} allowed, ${l.minCP} needed`);
      uCP += allowedCP; uB += Math.min(allowedB, 4 * allowedCP);
    });
    return { errors: e, over, rows };
  }

  /* ---------- S8 rubric: pinned table, 108 anchors, 19 caps, verdict function ---------- */
  const CRIT = [
    ['requirements', 10, true, ['s1', 's6'], ['sd-requirements']], ['estimation', 8, true, ['s2', 's6'], ['sd-estimation']], ['api-data', 14, true, ['s3', 's5', 's6'], ['api-design', 'sd-data-modeling']],
    ['architecture', 16, true, ['s4', 's5', 's6', 's7'], ['sd-data-modeling', 'sd-storage-partitioning-replication', 'sd-messaging-async', 'system-design-caching', 'sd-scaling-bottlenecks']],
    ['tradeoffs', 14, true, ['s4', 's5', 's6', 's7'], null], ['scale', 12, true, ['s5', 's6'], ['sd-scaling-bottlenecks']], ['reliability', 14, true, ['s4', 's5', 's6', 's7'], ['sd-reliability-failure', 'sd-messaging-async', 'sd-storage-partitioning-replication']],
    ['ops-security', 6, false, ['s3', 's4', 's5', 's6', 's7'], ['sd-reliability-failure']], ['communication', 6, false, ['s6', 's7'], ['communication']]];
  const CAPS = [['cap-requirements-score', 'criterion:requirements<=1', 'LEAN_NO_HIRE'], ['cap-requirements-absent', 'criterion:requirements=not_demonstrated', 'LEAN_NO_HIRE'], ['cap-estimation-score', 'criterion:estimation<=2', 'LEAN_HIRE'], ['cap-estimation-absent', 'criterion:estimation=not_demonstrated', 'LEAN_HIRE'],
    ['cap-api-data-score', 'criterion:api-data<=1', 'LEAN_NO_HIRE'], ['cap-api-data-absent', 'criterion:api-data=not_demonstrated', 'LEAN_NO_HIRE'], ['cap-architecture-score', 'criterion:architecture<=1', 'NO_HIRE'], ['cap-architecture-absent', 'criterion:architecture=not_demonstrated', 'NO_HIRE'],
    ['cap-tradeoffs-score', 'criterion:tradeoffs<=1', 'LEAN_NO_HIRE'], ['cap-tradeoffs-absent', 'criterion:tradeoffs=not_demonstrated', 'LEAN_NO_HIRE'], ['cap-scale-score', 'criterion:scale<=1', 'LEAN_NO_HIRE'], ['cap-scale-absent', 'criterion:scale=not_demonstrated', 'LEAN_NO_HIRE'],
    ['cap-reliability-score', 'criterion:reliability<=1', 'LEAN_NO_HIRE'], ['cap-reliability-absent', 'criterion:reliability=not_demonstrated', 'LEAN_NO_HIRE'], ['cap-ops-security-score', 'criterion:ops-security<=1', 'LEAN_NO_HIRE'], ['cap-ops-security-absent', 'criterion:ops-security=not_demonstrated', 'LEAN_NO_HIRE'],
    ['cap-architecture-two', 'criterion:architecture<=2', 'LEAN_HIRE'], ['cap-reliability-two', 'criterion:reliability<=2', 'LEAN_HIRE'], ['cap-estimate-failure', 'check:estimate-consistency=failed', 'LEAN_HIRE']];
  const THRESH = [[3.5, 'STRONG_HIRE'], [3, 'HIRE'], [2.5, 'LEAN_HIRE'], [2, 'LEAN_NO_HIRE'], [0, 'NO_HIRE']];
  const RUBRIC_KEYS = ['requiresContract', 'schemaVersion', 'rubricId', 'rubricVersion', 'round', 'roles', 'levels', 'needsPrivate', 'criteria', 'caps', 'verdictMapping', 'fixtures'];
  const CRIT_KEYS = ['id', 'name', 'weight', 'required', 'applicability', 'skills', 'stageIds', 'checks', 'evidenceKinds', 'anchors', 'anchorsByLevel'];

  /* verdict: weights as integer percent, exact integer sums before the comparison, renormalised over the included weight. rows[i] = {status, score}; checks = { 'estimate-consistency': status } */
  function verdict(rubric, rows, checks) {
    const cs = rubric.criteria; let n = 0, d = 0, missing = null;
    cs.forEach((c, i) => {
      const r = rows[i], w = Math.round(c.weight * 100);
      if (r.status === 'assessed') { n += r.score * w; d += w; }
      else if (r.status === 'not_demonstrated') { n += w; d += w; } // effective 1 (S8)
      else if (c.required && !missing) missing = c.id; // not_assessed, abstained: excluded; a required one cannot be excluded
    });
    const minW = Math.round(rubric.verdictMapping.minAssessedWeight * 100);
    if (missing) return { verdict: 'INSUFFICIENT_EVIDENCE', why: 'required criterion ' + missing + ' has no included score', n, d, caps: [] };
    if (d < minW) return { verdict: 'INSUFFICIENT_EVIDENCE', why: 'included weight below minimum', n, d, caps: [] };
    const th = rubric.verdictMapping.thresholds; let band = BANDS.indexOf(th.find(t => n >= d * t.min).verdict); const hit = [];
    for (const cap of rubric.caps) {
      const m = /^criterion:([a-z0-9-]+)(<=([1-4])|=not_demonstrated)$/.exec(cap.when);
      let fire = false;
      if (m) { const i = cs.findIndex(c => c.id === m[1]), r = rows[i]; fire = m[3] ? (r.status === 'assessed' && r.score <= Number(m[3])) : r.status === 'not_demonstrated'; }
      else if (cap.when === 'check:estimate-consistency=failed') fire = !!checks && checks['estimate-consistency'] === 'failed';
      if (fire) { hit.push(cap.id); band = Math.min(band, BANDS.indexOf(cap.maxVerdict)); }
    }
    return { verdict: BANDS[band], n, d, caps: hit };
  }
  function checkFixtureShape(rubric, f, v) { // throws on a structurally invalid fixture (the expectError cases)
    if (!LEVELS.includes(f.level)) throw new Error('bad level');
    if (!Array.isArray(f.criteria) || f.criteria.length !== rubric.criteria.length) throw new Error('criteria rows');
    return f.criteria.map((x, i) => {
      const c = rubric.criteria[i];
      if (x.id !== c.id) throw new Error('unknown or out-of-order criterion ' + x.id);
      if (!isObj(f.opportunities) || f.opportunities[x.id] !== (x.status !== 'not_assessed')) throw new Error('opportunity does not match status for ' + x.id);
      if (x.status === 'assessed') { if (!Number.isInteger(x.score) || x.score < 1 || x.score > 4 || !c.anchorsByLevel[f.level][x.score]) throw new Error('assessed score out of range ' + x.score); }
      else { if (x.score !== null) throw new Error('score must be null unless assessed'); if (!['not_demonstrated', 'not_assessed', 'abstained'].includes(x.status)) throw new Error('status not allowed in HLD v1: ' + x.status); }
      return { status: x.status, score: x.score };
    });
  }
  function runFixtures(rubric) {
    return (rubric.fixtures || []).map(f => {
      if (f.expectError) { let threw = false; try { checkFixtureShape(rubric, f); } catch (x) { threw = true; } return { id: f.id, ok: threw, expected: 'rejection', got: threw ? 'rejection' : 'accepted' }; }
      try { const rows = checkFixtureShape(rubric, f), got = verdict(rubric, rows, f.checkResults).verdict; return { id: f.id, ok: got === f.expectVerdict, expected: f.expectVerdict, got }; }
      catch (x) { return { id: f.id, ok: false, expected: f.expectVerdict, got: 'error: ' + x.message }; }
    });
  }
  function vRubric14(r, vocab) {
    const e = [];
    if (!isObj(r)) return ['rubric is not an object'];
    if (r.requiresContract !== MARK) return ['the design rubric must carry requiresContract "1.4.0" (S13)'];
    for (const k of keysOf(r)) if (!RUBRIC_KEYS.includes(k)) e.push('unknown rubric field ' + k);
    if (r.schemaVersion !== 1) e.push('unsupported schemaVersion');
    if (r.rubricId !== 'design-system') e.push('this build installs only the design-system rubric under the 1.4.0 marker');
    if (!Number.isInteger(r.rubricVersion) || r.rubricVersion < 1) e.push('rubricVersion must be integer >= 1');
    if (r.round !== 'system-design' || !sameSet(r.roles || [], ['backend']) || !sameSet(r.levels || [], LEVELS) || typeof r.needsPrivate !== 'boolean') e.push('round, roles, levels or needsPrivate differ from the pinned design rubric');
    const vm = r.verdictMapping || {};
    if (vm.method !== 'weighted-mean-v1' || vm.minAssessedWeight !== 0.88 || JSON.stringify((vm.thresholds || []).map(t => [t.min, t.verdict])) !== JSON.stringify(THRESH)) e.push('verdictMapping differs from the frozen weighted-mean-v1 table (S8)');
    const cs = r.criteria || [];
    if (cs.length !== CRIT.length) e.push('criteria must be the nine pinned criteria');
    else CRIT.forEach(([id, w, req, st, sk], i) => {
      const c = cs[i], at = id + ': ';
      if (!isObj(c)) { e.push(at + 'not an object'); return; }
      for (const k of keysOf(c)) if (!CRIT_KEYS.includes(k)) e.push(at + 'unknown field ' + k);
      if (c.id !== id) { e.push(`criterion ${i + 1} must be ${id}`); return; }
      if (Math.round(c.weight * 100) !== w || Math.abs(c.weight * 100 - w) > 1e-6) e.push(at + 'weight must be ' + w + ' percent');
      if (c.required !== req || c.applicability !== 'always') e.push(at + 'required or applicability differs from the pinned table');
      if (!sameSet(c.stageIds || [], st)) e.push(at + 'stageIds must be ' + st.join(','));
      if (!Array.isArray(c.skills) || !c.skills.length || c.skills.some(s => !vocab.skills.includes(s))) e.push(at + 'skills outside vocabulary');
      else if (sk && !sameSet(c.skills, sk)) e.push(at + 'skills differ from the S11 table');
      if (!Array.isArray(c.checks) || c.checks.some(k => !CHECK_IDS.includes(k))) e.push(at + 'checks must be allowed check ids');
      if (!Array.isArray(c.evidenceKinds) || !c.evidenceKinds.length || c.evidenceKinds.some(k => !EVIDENCE_KINDS.includes(k)) || new Set(c.evidenceKinds).size !== c.evidenceKinds.length) e.push(at + 'evidenceKinds must be a non-empty subset of ' + EVIDENCE_KINDS.join(','));
      if (!isObj(c.anchors) || JSON.stringify(Object.keys(c.anchors).sort()) !== '["1","2","3","4"]') e.push(at + 'neutral anchors 1-4 required');
      if (!isObj(c.anchorsByLevel) || !sameSet(Object.keys(c.anchorsByLevel), LEVELS)) e.push(at + 'anchorsByLevel needs swe2, swe3 and senior');
      else for (const L of LEVELS) {
        const a = c.anchorsByLevel[L];
        if (!isObj(a) || JSON.stringify(Object.keys(a).sort()) !== '["1","2","3","4"]') { e.push(`${at}${L}: anchors 1-4 required`); continue; }
        for (const k of ['1', '2', '3', '4']) { const t = a[k]; if (typeof t !== 'string' || !t.trim() || cp(t) > 400 || u8(t) > 800) e.push(`${at}${L}/${k}: anchor must be 1-400 characters and at most 800 bytes`); }
      }
    });
    const seen = new Set(); let n = 0;
    for (const c of cs) if (isObj(c.anchorsByLevel)) for (const L of LEVELS) for (const k of ['1', '2', '3', '4']) { const t = (c.anchorsByLevel[L] || {})[k]; if (typeof t === 'string') { n++; if (seen.has(t)) e.push(`duplicate level anchor text at ${c.id}/${L}/${k}`); seen.add(t); } }
    if (!e.length && n !== 108) e.push('the rubric must contain 108 level anchors, found ' + n);
    if (!Array.isArray(r.caps) || r.caps.length !== CAPS.length || CAPS.some(([id, when, max], i) => !r.caps[i] || r.caps[i].id !== id || r.caps[i].when !== when || r.caps[i].maxVerdict !== max || keysOf(r.caps[i]).length !== 3)) e.push('caps must be exactly the 19 frozen caps with their own ids (S8)');
    if (!Array.isArray(r.fixtures) || !r.fixtures.length) e.push('rubric must include fixtures');
    if (!e.length) {
      const fx = runFixtures(r), bad = fx.filter(x => !x.ok);
      bad.forEach(b => e.push(`fixture ${b.id}: expected ${b.expected}, got ${b.got}`));
      const hit = new Set(); for (const f of r.fixtures) if (!f.expectError) { try { verdict(r, checkFixtureShape(r, f), f.checkResults).caps.forEach(x => hit.add(x)); } catch (x) { } }
      if (!bad.length && hit.size !== 19) e.push(`the fixtures must trigger all 19 caps (found ${hit.size})`);
    }
    return e;
  }

  /* ---------- S3/S4.3 staged-design item and pack ---------- */
  const OPP = [['requirements', ['s:1'], [1, 6]], ['estimation', ['s:2'], [2, 6]], ['api-data', ['s:3'], [3, 5, 6]], ['architecture', ['s:4'], [4, 5, 6, 7]], ['tradeoffs', ['s:4'], [4, 5, 6, 7]], ['scale', ['s:6', 'i:scale'], [5, 6]], ['reliability', ['s:7', 'i:failure'], [4, 5, 6, 7]], ['ops-security', ['s:3'], [3, 4, 5, 6, 7]], ['communication', ['s:6', 'i:requirement-change'], [6, 7]]];
  const ITEM_KEYS = ['requiresContract', 'schemaVersion', 'id', 'itemVersion', 'type', 'profile', 'title', 'skills', 'weaknessSkills', 'difficulty', 'modes', 'targetLevels', 'prompt', 'rubricId', 'followUps', 'maxAsk', 'stages', 'clarifications', 'opportunities', 'injections', 'hints', 'private', 'source', 'verification', 'timeLimitSec'];
  const STAGE_KEYS = ['id', 'ordinal', 'title', 'prompt', 'required', 'minChars', 'maxChars', 'fields', 'diveOptions'];
  const FIELD_KEYS = ['id', 'label', 'kind', 'unit', 'basis', 'required', 'minLen', 'maxLen'];
  const strOk = (s, max) => typeof s === 'string' && s.trim().length > 0 && cp(s) <= max;
  function vItem14(it, vocab, rubric) {
    const e = [];
    if (!isObj(it)) return ['item is not an object'];
    if (it.requiresContract !== MARK) return ['a staged item must carry requiresContract "1.4.0" (S13)'];
    if (it.profile !== 'staged-design') return ['profile must be staged-design'];
    for (const k of keysOf(it)) if (!ITEM_KEYS.includes(k)) e.push('unknown item field ' + k);
    const { requiresContract, profile, maxAsk, stages, clarifications, opportunities, injections, hints, targetLevels, weaknessSkills, timeLimitSec, ...base } = it;
    C.vItem({ ...base, followUps: [], modes: it.modes }, 'private', vocab).forEach(x => e.push(x));
    if (it.type !== 'design') e.push('type must be design (LLD routing is activated with G6b)');
    if (it.schemaVersion !== 1) e.push('unsupported schemaVersion');
    if (!Array.isArray(it.followUps) || it.followUps.length) e.push('followUps must be an empty array');
    const guided = Array.isArray(it.modes) && it.modes.length === 1 && it.modes[0] === 'guided', indep = Array.isArray(it.modes) && it.modes.length > 0 && it.modes.every(m => m === 'timed' || m === 'mock') && new Set(it.modes).size === it.modes.length;
    if (!guided && !indep) e.push('modes must be exactly ["guided"] or a non-empty subset of ["timed","mock"] (no mixed modes)');
    if (!Array.isArray(targetLevels) || !targetLevels.length || targetLevels.some(l => !LEVELS.includes(l)) || new Set(targetLevels).size !== targetLevels.length) e.push('targetLevels must be a non-empty subset of swe2, swe3, senior');
    if (!Array.isArray(weaknessSkills) || weaknessSkills.length > 6 || weaknessSkills.some(s => !vocab.skills.includes(s)) || new Set(weaknessSkills).size !== weaknessSkills.length) e.push('weaknessSkills must be at most 6 distinct vocabulary skills');
    if (guided) { if (timeLimitSec !== undefined) e.push('a guided item has no timer'); } else if (!Number.isInteger(timeLimitSec) || timeLimitSec < 60) e.push('an independent item needs an advisory timeLimitSec');
    if (guided === false && hints !== undefined) e.push('an independent item has no hints');
    if (maxAsk !== 8) e.push('maxAsk must be 8');
    if (rubric) {
      if (it.rubricId !== rubric.rubricId) e.push('rubricId does not match the installed design rubric');
      if (Array.isArray(targetLevels) && targetLevels.some(l => !(rubric.levels || []).includes(l))) e.push('targetLevels outside the rubric levels');
    }
    /* stages */
    const st = Array.isArray(stages) ? stages : [];
    if (st.length !== 7) e.push('an HLD item has exactly seven stages');
    const sids = new Set(), fids = new Set();
    st.forEach((s, i) => {
      const at = `stage ${i + 1}: `;
      if (!isObj(s)) { e.push(at + 'not an object'); return; }
      for (const k of keysOf(s)) if (!STAGE_KEYS.includes(k)) e.push(at + 'unknown field ' + k);
      if (!SID_RE.test(String(s.id))) e.push(at + 'bad stage id'); else if (sids.has(s.id)) e.push(at + 'duplicate stage id ' + s.id); sids.add(s.id);
      if (s.ordinal !== i + 1) e.push(at + 'ordinal must be ' + (i + 1));
      if (!strOk(s.title, 80)) e.push(at + 'title required'); if (!strOk(s.prompt, 600)) e.push(at + 'prompt required, at most 600 characters');
      if (typeof s.required !== 'boolean') e.push(at + 'required must be boolean');
      const fs = Array.isArray(s.fields) ? s.fields : null;
      if (!fs || fs.length > 12) e.push(at + 'fields must be an array of at most 12');
      else for (const f of fs) {
        if (!isObj(f)) { e.push(at + 'field not an object'); continue; }
        for (const k of keysOf(f)) if (!FIELD_KEYS.includes(k)) e.push(`${f.id}: unknown field key ${k}`);
        if (!FID_RE.test(String(f.id)) || !String(f.id).startsWith(s.id + '.')) e.push(`${at}field id ${f.id} must be stage-scoped (${s.id}.…)`);
        if (fids.has(f.id)) e.push('duplicate field id ' + f.id); fids.add(f.id);
        if (!strOk(f.label, 120)) e.push(f.id + ': label required');
        if (!['number', 'text'].includes(f.kind)) e.push(f.id + ': kind must be number or text');
        if (typeof f.required !== 'boolean') e.push(f.id + ': required must be boolean');
        if (f.kind === 'number' && (!strOk(f.unit, 40) || !['avg', 'peak'].includes(f.basis))) e.push(f.id + ': a number field declares a unit and a basis (avg or peak)');
        if (f.kind === 'text' && (f.unit !== undefined || f.basis !== undefined)) e.push(f.id + ': a text field has no unit or basis');
      }
      if (s.ordinal === 5) { const d = s.diveOptions; if (!Array.isArray(d) || d.length !== 3 || d.some(x => !isObj(x) || !SID_RE.test(String(x.id)) || !strOk(x.label, 120) || !strOk(x.prompt, 300)) || new Set((d || []).map(x => x.id)).size !== 3) e.push(at + 'exactly three diveOptions {id, label, prompt <= 300}'); }
      else if (s.diveOptions !== undefined) e.push(at + 'only stage 5 has diveOptions');
    });
    if (st.length === 7 && st.every(isObj) && !e.some(x => /^stage \d+: (fields|bad)/.test(x))) vBudget(st).errors.forEach(x => e.push('capacity: ' + x));
    const diveIds = new Set((st[4] && st[4].diveOptions || []).map(x => x.id));
    /* injections */
    const inj = Array.isArray(injections) ? injections : [], injIds = new Set();
    const wantInj = [['requirement-change', 1, 6], ['scale', 2, 6], ['failure', 1, 7]];
    if (inj.length !== 3) e.push('exactly three injections (requirement-change, scale, failure)');
    inj.forEach(x => {
      if (!isObj(x) || !SID_RE.test(String(x.id)) || !strOk(x.text, 700)) { e.push('bad injection'); return; }
      if (injIds.has(x.id)) e.push('duplicate injection id ' + x.id); injIds.add(x.id);
      const w = wantInj.find(y => y[0] === x.kind); if (!w || x.order !== w[1] || st[w[2] - 1] === undefined || x.stageId !== st[w[2] - 1].id) e.push(`injection ${x.id}: kind, order or stage differs from S3`);
    });
    if (new Set(inj.map(x => x.kind)).size !== inj.length) e.push('each injection kind appears once');
    /* clarifications */
    const cl = Array.isArray(clarifications) ? clarifications : [], qids = new Set();
    if (cl.length < 10 || cl.length > 12) e.push('10 to 12 clarifications');
    let ess = 0, dis = 0;
    cl.forEach(q => {
      if (!isObj(q) || !SID_RE.test(String(q.id)) || !strOk(q.question, 200) || !strOk(q.answer, 300) || !['essential', 'distractor', 'neutral'].includes(q.role)) { e.push('bad clarification'); return; }
      if (qids.has(q.id)) e.push('duplicate clarification id ' + q.id); qids.add(q.id); if (q.role === 'essential') ess++; if (q.role === 'distractor') dis++;
    });
    if (cl.length && (ess < 4 || ess > 5 || dis !== 2)) e.push(`clarifications need 4 to 5 essential and exactly 2 distractor (have ${ess} and ${dis})`);
    /* hints */
    if (guided) {
      const hs = Array.isArray(hints) ? hints : null;
      if (!hs || !hs.length) e.push('a guided item needs hints');
      else { const seen = new Set(); for (const x of hs) { if (!isObj(x) || !sids.has(x.stageId) || ![1, 2, 3].includes(x.level) || !strOk(x.text, 400)) { e.push('bad hint'); continue; } const k = x.stageId + ':' + x.level; if (seen.has(k)) e.push('duplicate hint ' + k); seen.add(k); } for (const k of seen) { const [s, l] = k.split(':'); if (Number(l) > 1 && !seen.has(s + ':' + (Number(l) - 1))) e.push('hint levels must ascend without gaps at ' + s); } }
    }
    /* opportunity table S4.3 instantiated for this item (exact) */
    const op = Array.isArray(opportunities) ? opportunities : [];
    if (op.length !== OPP.length) e.push('opportunities must be the nine rows of the S4.3 table');
    else OPP.forEach(([id, allOf, ev], i) => {
      const row = op[i], at = 'opportunity ' + id + ': ';
      if (!isObj(row) || row.criterionId !== id) { e.push(`opportunity row ${i + 1} must be ${id}`); return; }
      const rc = rubric && rubric.criteria.find(c => c.id === id);
      if (row.required !== (rc ? rc.required : CRIT[i][2])) e.push(at + 'required does not equal the rubric');
      const want = allOf.map(k => { const [t, a] = k.split(':'); if (t === 's') return `stage:${st[Number(a) - 1] && st[Number(a) - 1].id}`; const x = inj.find(y => y.kind === a); return `injection:${x && x.id}`; });
      const got = (row.allOf || []).map(r => isObj(r) ? `${r.t}:${r.id}` : '?');
      if (!sameSet(got, want)) e.push(at + 'allOf differs from the S4.3 table');
      if (row.anyOf !== undefined) e.push(at + 'anyOf is not used by this profile');
      if (!sameSet((row.stageIds || []).map(String), ev.map(n => st[n - 1] && st[n - 1].id))) e.push(at + 'evidence stages differ from the S4.3 table');
      if (rc && !sameSet(rc.stageIds, ev.map(n => 's' + n)) && st.length === 7 && !st.every((s, k) => s.id === 's' + (k + 1))) e.push(at + 'rubric stageIds cannot be matched to this item');
      for (const k of keysOf(row)) if (!['criterionId', 'required', 'allOf', 'stageIds'].includes(k)) e.push(at + 'unknown field ' + k);
      for (const r of row.allOf || []) if (r && r.t === 'clarification') e.push(at + 'a clarification can never be a prerequisite');
    });
    /* private design checks */
    const pc = (it.private || {});
    for (const k of ['solutionFamilies', 'pitfalls', 'levelNotes', 'strongAnswerOutline']) if (pc[k] == null || pc[k] === '' || (Array.isArray(pc[k]) && !pc[k].length)) e.push('private.' + k + ' required');
    if (!Array.isArray(pc.solutionFamilies) || pc.solutionFamilies.length < 3) e.push('private.solutionFamilies needs at least three');
    const rels = ((pc.designChecks || {}).relations) || null;
    if (!Array.isArray(rels)) e.push('private.designChecks.relations required');
    else {
      const fmap = new Map(); st.forEach(s => (s.fields || []).forEach(f => fmap.set(f.id, f))); const rid = new Set();
      for (const r of rels) {
        if (!isObj(r) || !SID_RE.test(String(r.id)) || rid.has(r.id)) { e.push('bad or duplicate relation'); continue; } rid.add(r.id);
        const out = fmap.get(r.out);
        if (!out || out.kind !== 'number') e.push(`relation ${r.id}: out must be a declared number field`);
        if (!['avg', 'peak'].includes(r.basis) || (out && out.basis !== r.basis)) e.push(`relation ${r.id}: basis must equal the out field basis`);
        if (!Array.isArray(r.requires) || r.requires.some(x => !fmap.has(x) || fmap.get(x).kind !== 'number' || fmap.get(x).basis !== r.basis)) e.push(`relation ${r.id}: every requires field is a declared number field with the same basis`);
        const x = exprVars(r.expr); if (x.error) e.push(`relation ${r.id}: ${x.error}`); else if (!sameSet(x.vars, r.requires || [])) e.push(`relation ${r.id}: requires must list exactly the fields used`);
        if (!(Number.isInteger(r.refMin) && Number.isInteger(r.refMax) && r.refMin >= 0 && r.refMax >= r.refMin)) e.push(`relation ${r.id}: refMin and refMax must be integers with 0 <= refMin <= refMax`);
        if (r.tolerance !== 0.25) e.push(`relation ${r.id}: tolerance is fixed at 0.25`);
      }
    }
    return e;
  }
  /* S7 expression grammar: constants, declared field ids, + - * /, parentheses; at most 64 tokens, depth at most 8. Returns the variable set or an error. */
  function exprVars(s) {
    if (typeof s !== 'string') return { error: 'expr must be a string' };
    const re = /\s*(s\d+\.[A-Za-z_][\w.-]*|\d+(?:\.\d+)?|[()+\-*/])/y; let i = 0, n = 0, depth = 0, prev = null; const vars = [];
    while (i < s.length) {
      re.lastIndex = i; const m = re.exec(s); if (!m) { if (!s.slice(i).trim()) break; return { error: 'unsupported token near ' + JSON.stringify(s.slice(i, i + 8)) }; }
      i = re.lastIndex; const t = m[1]; if (++n > 64) return { error: 'more than 64 tokens' };
      if (t === '(') { depth++; if (depth > 8) return { error: 'depth above 8' }; } else if (t === ')') { depth--; if (depth < 0) return { error: 'unbalanced parentheses' }; }
      else if (/^s\d+\./.test(t)) vars.push(t);
      prev = t;
    }
    if (depth !== 0) return { error: 'unbalanced parentheses' };
    return { vars: [...new Set(vars)], tokens: n };
  }
  async function vPack14(p, vocab, installed, rubrics) {
    const e = [];
    if (!isObj(p)) return ['pack is not an object'];
    if (p.requiresContract !== MARK) return ['a pack with staged items must carry requiresContract "1.4.0" (S13)'];
    for (const k of keysOf(p)) if (!['requiresContract', 'schemaVersion', 'packId', 'packVersion', 'title', 'createdAt', 'author', 'visibility', 'items'].includes(k)) e.push('unknown pack field ' + k);
    if (p.schemaVersion !== 1) e.push('unsupported schemaVersion');
    if (!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(String(p.packId || ''))) e.push('bad packId');
    if (!/^\d+\.\d+\.\d+$/.test(String(p.packVersion || ''))) e.push('packVersion not semver');
    if (!['shareable', 'private'].includes(p.visibility)) e.push('visibility must be shareable or private');
    if (vocab.requiresContract !== MARK) e.push('install vocabulary 1.7.0 first (orphaned vocabulary pin)');
    if (!Array.isArray(p.items) || !p.items.length) return e.concat('items must be a non-empty array');
    const seen = new Set();
    for (const it of p.items) {
      const id = it && it.id, key = id + '@' + (it && it.itemVersion);
      if (seen.has(key)) e.push('duplicate item ' + key); seen.add(key);
      const rub = rubrics && it && rubrics.get(it.rubricId);
      if (!rub) e.push(`${id}: rubric ${it && it.rubricId} is not installed (orphaned rubric pin)`);
      else if (!rub.rubric || rub.rubric.requiresContract !== MARK) e.push(`${id}: the pinned rubric is not a 1.4.0 rubric`);
      vItem14(it, vocab, rub && rub.rubric).forEach(x => e.push(`${id}: ${x}`));
      if (installed && it && Number.isInteger(it.itemVersion)) { const old = installed.get(id + '@v' + it.itemVersion); if (old !== undefined && old !== await C.chash(it)) e.push(`${id} v${it.itemVersion} already installed with different content; bump itemVersion (C2)`); }
    }
    return e;
  }

  /* ---------- S12 tree 1.32.0: skills-only appends to an earlier validated tree ---------- */
  function vTree14(t, prev, ids, vocab) {
    if (!isObj(t)) return ['tree is not an object'];
    if (t.requiresContract !== MARK) return ['tree 1.32.0 must carry requiresContract "1.4.0"'];
    const { requiresContract, ...rest } = t, e = C.vTree(rest, ids, vocab);
    if (t.treeVersion !== '1.32.0') e.push('only tree 1.32.0 carries the marker in this build');
    if (prev) {
      if (prev.nodes.length !== t.nodes.length) e.push('node count changed');
      const byId = new Map(prev.nodes.map(n => [n.id, n]));
      for (const n of t.nodes) {
        const o = byId.get(n.id); if (!o) { e.push('new node ' + n.id); continue; }
        const { skills: a, ...ra } = n, { skills: b, ...rb } = o;
        if (JSON.stringify(ra) !== JSON.stringify(rb)) e.push(n.id + ': a field other than skills changed');
        if (!b.every((x, i) => a[i] === x)) e.push(n.id + ': existing skills must keep their order');
        for (const x of a.slice(b.length)) if (!NEW_SKILLS.includes(x)) e.push(`${n.id}: appended skill ${x} is not one of the eight new skills`);
      }
    }
    return e;
  }
  /* marker helpers for the importer and restore */
  const isMarked = o => isObj(o) && o.requiresContract !== undefined;
  const hasStaged = o => isObj(o) && (o.profile === 'staged-design' || (Array.isArray(o.items) && o.items.some(i => isObj(i) && i.profile === 'staged-design')));

  return { MARK, LEVELS, BANDS, CHECK_IDS, NEW_SKILLS, NEW_CAUSES, CRIT, CAPS, vVocab14, vBudget, stageLimits, verdict, runFixtures, checkFixtureShape, vRubric14, vItem14, vPack14, vTree14, exprVars, isMarked, hasStaged, cp, u8 };
})();
if (typeof module !== 'undefined') module.exports = DD;
