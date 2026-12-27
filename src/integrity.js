/* ===== LD increment 1: the two integrity rules approved by QA (docs/LD1-CONTRACT-NOTES.md, LD-INT-1 and LD-INT-2). Pure functions, no reads or writes.
   The caller supplies strict, complete reads; null means "could not be read". ===== */
const LDI = (() => {
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
/* a real calendar instant or null: Date.parse alone rolls 30 February over to March */
const at = t => {
  const m = typeof t === 'string' && ISO.test(t) && /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-](\d{2}):(\d{2}))$/.exec(t); if (!m) return null;
  const [y, mo, d, hh, mi, ss, oh, om] = m.slice(1).map(x => x === undefined ? 0 : Number(x)), feb = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28;
  if (mo < 1 || mo > 12 || d < 1 || d > [31, feb, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1] || hh > 23 || mi > 59 || ss > 59 || oh > 14 || om > 59) return null;
  const v = Date.parse(t); return Number.isFinite(v) ? v : null;
};
const isDesign = a => !!(a && a.bind && Array.isArray(a.reveals) && !a.questionRef);
const attOf = subId => { const m = /^(att-[0-9a-z]{26})-s\d+$/.exec(String(subId || '')); return m ? m[1] : null; };

/* LD-INT-1. Returns {status: 'unseen' | 'seen' | 'unknown', why: []}. Only 'unseen' may be passed on as unseen: true.
   h: {attempts, submissions, reviews, weaknesses, drafts, gaps}; every list is a strict complete read or null.
   gaps: known deletions, [{at, introducedAfter: [canonical ids]}]. The list names distinct exercises first released after the deletion.
   An exercise that is not listed is treated as affected, so a forgotten entry can only withhold credit. */
function codingExposure(attempt, submission, h) {
  const seen = [], unknown = [], id = attempt && attempt.questionRef && attempt.questionRef.itemId, T = at(submission && submission.submittedAt), own0 = at(attempt && attempt.startedAt);
  for (const k of ['attempts', 'submissions', 'reviews', 'weaknesses', 'drafts', 'gaps']) if (!Array.isArray(h && h[k])) unknown.push(k + ' could not be read completely');
  if (!id) unknown.push('this attempt does not name its exercise');
  if (!submission || !attempt || submission.attemptId !== attempt.id) unknown.push('the submission does not belong to this attempt');
  if (T === null) unknown.push('the submission time is missing or invalid');
  if (own0 === null || (T !== null && own0 > T)) unknown.push('this attempt has no valid start time');
  if (!id) return { status: 'unknown', why: unknown };
  if (Array.isArray(h.attempts)) {
    if (h.attempts.filter(a => a && a.id === attempt.id).length !== 1) unknown.push('this attempt is not in the history exactly once');
    const have = new Set(h.attempts.map(a => a && a.id));
    for (const a of h.attempts) {
      if (isDesign(a) || (a && a.id === attempt.id)) continue;
      const other = a && a.questionRef && a.questionRef.itemId;
      if (typeof other !== 'string' || !other) { unknown.push('an attempt does not name its exercise'); continue; }
      if (other !== id) continue;                                        /* any version, mode or status of the same canonical id */
      const s = at(a.startedAt); if (s === null) unknown.push('an attempt at this exercise has no valid start time'); else if (T !== null && s <= T) seen.push(a.id);
    }
    /* records that point to an attempt that is no longer there. item: the canonical id the record names, or null when it names none */
    const nameOf = x => typeof x === 'string' && x ? x : null, named = new Set(), traces = [];
    for (const r of h.reviews || []) if (!(r && r.profile === 'dd-review-1')) traces.push([r && r.attemptId, nameOf(r && r.questionRef && r.questionRef.itemId)]); /* design reviews have their own rule */
    for (const w of h.weaknesses || []) for (const x of (w && w.history) || []) traces.push([attOf(x && x.submissionId), nameOf(x && x.itemId)]);
    for (const [attId, item] of traces) if (attId && item) named.add(attId);
    for (const x of h.submissions || []) if (!(x && named.has(x.attemptId))) traces.push([x && x.attemptId, null]);
    for (const x of h.drafts || []) if (x && /^att-[0-9a-z]{26}$/.test(x.id) && !named.has(x.id)) traces.push([x.id, null]);
    for (const [attId, item] of traces) { if (attId && have.has(attId)) continue; if (item === null) unknown.push('a record belongs to a missing attempt at an unknown exercise'); else if (item === id) unknown.push('an attempt at this exercise is missing'); }
  }
  /* a known deletion makes only the exercises that already existed uncertain; a distinct exercise introduced afterwards is listed and unaffected */
  for (const g of Array.isArray(h.gaps) ? h.gaps : []) if (!g || !Array.isArray(g.introducedAfter) || !g.introducedAfter.includes(id)) unknown.push('earlier attempts were deleted, possibly at this exercise');
  return seen.length ? { status: 'seen', why: seen } : unknown.length ? { status: 'unknown', why: [...new Set(unknown)] } : { status: 'unseen', why: [] };
}

/* LD-INT-2. Returns {show: true, solution} or {show: false, code}. codes: not-submitted | mode | kept | unconfirmed | missing.
   versions: every installed version of every item, [{itemId, itemVersion, contentHash, item}], or null when that read is not complete. */
function solutionAccess(attempt, submission, versions, reserved) {
  const no = code => ({ show: false, code }), q = attempt && attempt.questionRef;
  if (!q || !['submitted', 'graded'].includes(attempt.status) || !submission || submission.attemptId !== attempt.id) return no('not-submitted');
  if (!['learn', 'guided'].includes(attempt.mode)) return no('mode');
  if (!Array.isArray(reserved) || !Array.isArray(versions)) return no('unconfirmed');
  const all = versions.filter(v => v && v.itemId === q.itemId);
  if (reserved.includes(q.itemId) || all.some(v => ((v.item && v.item.modes) || []).some(m => m === 'timed' || m === 'mock'))) return no('kept');
  if (all.some(v => !v.item || !Array.isArray(v.item.modes))) return no('unconfirmed');
  const own = all.filter(v => v.itemVersion === q.itemVersion && v.contentHash === q.contentHash), text = own.length === 1 && own[0].item.private && own[0].item.private.referenceSolution;
  return typeof text === 'string' && text.trim() ? { show: true, solution: text } : no('missing');
}
/* reserved for timed practice later (LD increment 1, 3.2), the substitutes, and the known deletion of test records on 25 December 2026.
   introducedAfter: distinct exercises first released after that deletion; QA confirms each entry. A forgotten entry can only withhold credit. */
const RESERVED = ['java-33e-battery', 'java-33a-quiet-bands', 'java-33b-rest-window', 'java-34b-handoff', 'java-33b-elbow', 'java-33c-boost', 'java-33d-frames', 'java-34c-channels', 'java-34d-overlay'];
const SUBSTITUTES = ['java-34b-watts', 'java-34c-recovery', 'java-33d-beacon', 'java-34b-drift', 'java-34c-seal'];
const GAPS = [{ at: '2026-12-25T11:34:00.000Z', introducedAfter: [] }];
return { codingExposure, solutionAccess, RESERVED, SUBSTITUTES, GAPS };
})();
if (typeof module !== 'undefined') module.exports = LDI;
