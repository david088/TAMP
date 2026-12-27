/* ===== DCHECKS: contract 1.4.0 S7 deterministic checks. Engines dd-checks-1, dd-diagram-1, dd-rational-1. Pure functions: no I/O, no network, no AI, no clock.
   Architecture-neutral by construction: nothing here inspects which design the candidate chose; only arithmetic consistency of the candidate's own stated numbers,
   text and diagram well-formedness. Ported from the QA reference oracle (qa/oracle.py). ===== */
const DC = (() => {
  const ENGINE = 'dd-checks-1', DIAGRAM = 'dd-diagram-1', RATIONAL = 'dd-rational-1', TEN15 = 10n ** 15n;
  class VE extends Error { } // value error: the candidate's value, not the item, is at fault -> status invalid
  const norm = s => s.replace(/\r\n/g, '\n').replace(/\r/g, '\n').normalize('NFC').trim();
  /* canonical decimal (S7): accepted input ^-?[0-9]+(\.[0-9]{1,6})?$ after trimming; magnitude <= 10^15; -0 is 0 */
  function decimal(s) {
    s = String(s).trim(); const m = /^(-?)([0-9]+)(?:\.([0-9]{1,6}))?$/.exec(s); if (!m) throw new VE('decimal');
    const ip = m[2].replace(/^0+(?=.)/, ''), fp = (m[3] || '').replace(/0+$/, '');
    const big = BigInt(m[2]) * 1000000n + BigInt((m[3] || '').padEnd(6, '0')); if (big > TEN15 * 1000000n) throw new VE('magnitude');
    const zero = big === 0n; return (m[1] && !zero ? '-' : '') + ip + (fp ? '.' + fp : '');
  }
  /* exact rationals {n, d>0} */
  const R = (n, d = 1n) => d < 0n ? { n: -n, d: -d } : { n, d };
  const ratOf = c => { const neg = c[0] === '-', [i, f = ''] = c.replace('-', '').split('.'); const r = R(BigInt(i + f), 10n ** BigInt(f.length)); return neg ? R(-r.n, r.d) : r; };
  const add = (x, y) => R(x.n * y.d + y.n * x.d, x.d * y.d), sub = (x, y) => R(x.n * y.d - y.n * x.d, x.d * y.d), mul = (x, y) => R(x.n * y.n, x.d * y.d), div = (x, y) => R(x.n * y.d, x.d * y.n);
  const babs = x => x < 0n ? -x : x, rabs = x => R(babs(x.n), x.d), cmp = (x, y) => { const a = x.n * y.d, b = y.n * x.d; return a < b ? -1 : a > b ? 1 : 0; };
  const over = z => babs(z.n) > TEN15 * z.d;
  const SYN = /s\d+\.[A-Za-z_]\w*|\d+(?:\.\d+)?|[^\s]/g;
  /* relation status, precedence invalid > incomplete > failed > passed; passed iff |actual - expected| <= 1/4 |expected| (inclusive) */
  function relation(rel, data, bases) {
    const expr = rel.expr, allow = new Set(rel.requires), names = new Set(expr.match(/s\d+\.[A-Za-z_]\w*/g) || []);
    if (names.size !== allow.size || [...names].some(x => !allow.has(x)) || names.has(rel.out)) throw new Error('unbound expression');
    const toks = expr.match(SYN) || []; if (toks.length > 64) throw new Error('tokens');
    let depth = 0; for (const c of expr) { depth += (c === '(') - (c === ')'); if (depth < 0 || depth > 8) throw new Error('depth'); }
    const keys = new Set([...names, rel.out]); for (const k of keys) if (!(k in bases)) throw new Error('unknown field');
    for (const k of keys) if (bases[k] !== rel.basis) return 'invalid';
    try {
      const v = {}; for (const k of keys) { const t = data[k]; if (typeof t === 'string' && t.trim()) v[k] = ratOf(decimal(t)); }
      let p = 0; const peek = () => toks[p], next = () => toks[p++];
      const prim = () => { const t = next(); if (t === undefined) throw new Error('syntax');
        if (t === '(') { const x = sum(); if (next() !== ')') throw new Error('syntax'); return x; }
        if (/^s\d+\./.test(t)) return v[t] === undefined ? null : v[t];
        if (/^\d/.test(t)) return ratOf(decimal(t)); throw new Error('syntax'); };
      const un = () => { if (peek() === '-') { next(); const t = un(); return t === null ? null : R(-t.n, t.d); } return prim(); };
      const prod = () => { let x = un(); while (peek() === '*' || peek() === '/') { const op = next(), y = un(); if (op === '/' && y !== null && y.n === 0n) throw new VE('div0'); if (x === null || y === null) { x = null; continue; } x = op === '*' ? mul(x, y) : div(x, y); if (over(x)) throw new VE('overflow'); } return x; };
      const sum = () => { let x = prod(); while (peek() === '+' || peek() === '-') { const op = next(), y = prod(); if (x === null || y === null) { x = null; continue; } x = op === '+' ? add(x, y) : sub(x, y); if (over(x)) throw new VE('overflow'); } return x; };
      const target = sum(); if (p !== toks.length) throw new Error('syntax');
      if (target === null || v[rel.out] === undefined) return 'incomplete';
      return cmp(mul(R(4n), rabs(sub(target, v[rel.out]))), rabs(target)) <= 0 ? 'passed' : 'failed';
    } catch (e) { if (e instanceof VE) return 'invalid'; throw e; }
  }
  const aggregate = rs => rs.includes('failed') ? 'failed' : rs.some(x => x === 'invalid' || x === 'incomplete') ? 'incomplete' : 'passed';
  /* estimate-range flag: outside [refMin/20, refMax*20], exact arithmetic */
  const estimateRangeFlag = (value, refMin, refMax) => { const x = ratOf(decimal(value)); return cmp(mul(R(20n), x), R(BigInt(refMin))) < 0 || cmp(x, R(20n * BigInt(refMax))) > 0; };
  /* tokenizer: NFC after LF normalization, locale-independent lowercase, maximal runs of letters, marks and decimal digits */
  const tokens = s => { const out = []; let buf = ''; for (const c of norm(s).toLowerCase() + ' ') { if (/[\p{L}\p{M}\p{Nd}]/u.test(c)) buf += c; else if (buf) { out.push(buf); buf = ''; } } return out; };
  const wins = t => { const o = []; for (let i = 0; i + 8 <= t.length; i++) o.push(t.slice(i, i + 8).join('\u0001')); return o; };
  /* [prompt-echo, padding] for one stage text against each individually revealed source */
  function flags(s, sources) {
    const t = tokens(s), n = t.length, lines = norm(s).split(/\r\n|[\n\r\v\f\x1c-\x1e\x85\u2028\u2029]/).map(l => l.trim()).filter(Boolean), w = wins(t);
    const match = new Set(); for (const b of sources) for (const a of wins(tokens(b))) match.add(a);
    const hits = w.filter(x => match.has(x)).length, cnt = {}; for (const l of lines) cnt[l] = (cnt[l] || 0) + 1;
    return [w.length > 0 && 5 * hits >= 2 * w.length, n >= 200 && (new Set(t).size * 4 < n || Object.values(cnt).some(c => c >= 5))];
  }
  /* dd-diagram-1: returns 'size-limits' or [components, edges, malformed, duplicate, dangling, isolated] */
  function diagram(s) {
    const lines = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    if (lines.length > 60 || Math.max(...lines.map(l => Array.from(l).length)) > 66) return 'size-limits';
    const ns = new Set(), es = []; let bad = 0, dup = 0;
    for (const l of lines) {
      if (!l.trim() || l.trimStart().startsWith('#')) continue;
      if (/[\x00-\x08\x0a-\x1f\x7f-\x9f]/.test(l)) { bad++; continue; }
      const m = /^\[([^\[\]\n]{1,40})\] +(client|service|store|cache|queue|external|other)( +- [^\n]{0,80})?$/u.exec(l), e = /^([^\n]{1,40}?) +(->|<->) +([^\n]{1,40}?)( *: [^\n]{0,80})?$/u.exec(l);
      if (m && m[1].trim()) { const name = m[1].trim(); if (ns.has(name)) dup++; ns.add(name); } else if (e) es.push([e[1].trim(), e[3].trim()]); else bad++;
    }
    const valid = es.filter(p => ns.has(p[0]) && ns.has(p[1])), used = new Set(valid.flat());
    return [ns.size, es.length, bad, dup, es.length - valid.length, [...ns].filter(x => !used.has(x)).length];
  }
  /* dd-opp-1: which criteria had their opportunity presented given the attempt's reveal prefix */
  function present(item, prefix) {
    const refs = new Set(prefix.map(e => (e.k === 'stage-presented' ? 'stage' : e.k) + ':' + e.r)), has = f => refs.has(f.t + ':' + f.id);
    return Object.fromEntries(item.opportunities.map(r => [r.criterionId, r.allOf.every(has) && (!r.anyOf || !r.anyOf.length || r.anyOf.some(has))]));
  }
  /* dd-checks-1 over a locked attempt: fields = {fieldId: raw text}, stageTexts = {stageId: text}, revealed = {stageId: [prompt and injection texts]}, diagramText = text of the diagram block.
     Result records {id, status, detail}; only estimate-consistency may feed a cap (S7). */
  function runChecks(item, fields, stageTexts, revealed, diagramText) {
    const out = [], bases = {}, refs = {}; for (const s of item.stages) for (const f of s.fields) bases[f.id] = f.basis;
    const rels = (item.private && item.private.designChecks && item.private.designChecks.relations) || [], st = [];
    for (const r of rels) { const x = relation(r, fields, bases); st.push(x); out.push({ id: 'estimate-consistency:' + r.id, status: x, detail: r.expr }); refs[r.out] = r; }
    out.push({ id: 'estimate-consistency', status: rels.length ? aggregate(st) : 'passed', detail: rels.length + ' relations' });
    for (const [id, r] of Object.entries(refs)) { const t = fields[id]; if (typeof t === 'string' && t.trim()) { let fl = null; try { fl = estimateRangeFlag(t, r.refMin, r.refMax); } catch (e) { if (!(e instanceof VE)) throw e; } if (fl !== null) out.push({ id: 'estimate-range:' + id, status: fl ? 'flagged' : 'clear', detail: 'flag only' }); } }
    for (const [sid, txt] of Object.entries(stageTexts)) { const [echo, pad] = flags(txt, revealed[sid] || []); out.push({ id: 'prompt-echo:' + sid, status: echo ? 'flagged' : 'clear', detail: 'never evidence of misconduct' }, { id: 'padding:' + sid, status: pad ? 'flagged' : 'clear', detail: 'flag only' }); }
    if (diagramText !== undefined) { const d = diagram(diagramText); out.push(d === 'size-limits' ? { id: 'size-limits', status: 'failed', detail: 'diagram' } : { id: 'diagram-valid', status: d[2] || d[3] || d[4] ? 'flagged' : 'clear', detail: JSON.stringify({ components: d[0], edges: d[1], malformed: d[2], duplicate: d[3], dangling: d[4], isolated: d[5] }) }); }
    return out;
  }
  return { ENGINE, DIAGRAM, RATIONAL, decimal, relation, aggregate, estimateRangeFlag, tokens, flags, diagram, present, runChecks, norm };
})();
if (typeof module !== 'undefined') module.exports = DC;
