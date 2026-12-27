/* ===== LEARN: deterministic study planning (Phase 4DL-1). Pure functions only: no I/O, no network, no AI, no clock reads, no records. ===== */
const LEARN_INTERVALS = [1, 1, 3, 7, 14, 30, 60]; // streak index -> days until the next review; streak saturates at 6
const LEARN_REVIEW_CAP = 6; // scheduled due checks per day, including those already reviewed today
const LEARN_DEFAULT_HOURS = 5; // used only when availability is unset (null), never when it is 0

function lnAddDays(ds, n) { const [y, m, d] = ds.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.getUTCFullYear() + '-' + String(t.getUTCMonth() + 1).padStart(2, '0') + '-' + String(t.getUTCDate()).padStart(2, '0'); } // calendar addition, immune to DST
function lnWeekday(ds) { const [y, m, d] = ds.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); } // 0 Sunday
function lnLocalDate(ts, tz) {
  if (tz) { const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ts)); return p; }
  const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

/* Spaced review for ONE item. history: [{id, submittedAt, correct, itemId}]. Returns [streak, ISO due date | null].
   Group by local date; a day with any miss resets to 0 and schedules tomorrow even if corrected the same day;
   an all-correct day advances once, and only if the item is due (or first seen); early successes keep the old date. */
function reviewState(history, tz) {
  const seen = new Map();
  for (const r of history) {
    const k = r.id, prev = seen.get(k);
    if (prev) { if (prev.submittedAt !== r.submittedAt || prev.correct !== r.correct || prev.itemId !== r.itemId) throw new Error('conflicting check record id ' + k); continue; }
    seen.set(k, r);
  }
  const rows = [...seen.values()].sort((a, b) => a.submittedAt < b.submittedAt ? -1 : a.submittedAt > b.submittedAt ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  const days = new Map(); // date -> all correct?
  for (const r of rows) { const d = lnLocalDate(r.submittedAt, tz); days.set(d, (days.has(d) ? days.get(d) : true) && r.correct === true); }
  let streak = 0, due = null;
  for (const [d, ok] of [...days.entries()].sort((a, b) => a[0] < b[0] ? -1 : 1)) {
    if (!ok) { streak = 0; due = lnAddDays(d, 1); continue; }
    if (due !== null && d < due) continue; // early success: no advancement
    streak = Math.min(streak + 1, 6); due = lnAddDays(d, LEARN_INTERVALS[streak]);
  }
  return [streak, due];
}

/* Daily capacity in minutes = floor(60 * weekly hours / 5). null alone means "unset" (5 hours); 0 is honored; malformed is rejected (null). */
function dailyCapacity(hoursPerWeek) {
  if (hoursPerWeek === null || hoursPerWeek === undefined) return Math.floor(60 * LEARN_DEFAULT_HOURS / 5);
  if (typeof hoursPerWeek !== 'number' || !Number.isFinite(hoursPerWeek) || hoursPerWeek < 0 || hoursPerWeek > 80) return null;
  return Math.floor(60 * hoursPerWeek / 5);
}
function hoursFromSettings(st) { // settings.availability: null | {hoursPerWeek}. Returns {ok, hours}
  const a = st && st.availability; if (a === null || a === undefined) return { ok: true, hours: null };
  if (typeof a !== 'object' || Array.isArray(a)) return { ok: false, hours: null };
  const v = a.hoursPerWeek; if (dailyCapacity(v) === null || v === null || v === undefined) return { ok: false, hours: null };
  return { ok: true, hours: v };
}

/* Daily plan. in: {hoursPerWeek, spent, reviewed, dueWeakness[], dueChecks[], missed[], nextTargets[], mixed[], costs{}}.
   Order: due weakness, due checks, missed-topic guidance, recommendation targets, mixed slot. First fit within the remaining budget;
   oversized steps are skipped but reported as deferred; due checks beyond the six-review limit are never reinserted through a lower tier. */
function buildPlan(inp) {
  const capacity = dailyCapacity(inp.hoursPerWeek);
  if (capacity === null) return { capacity: 0, actions: [], deferred: [], error: 'availability setting is not valid' };
  let remaining = capacity - (inp.spent || 0), reviewSlots = LEARN_REVIEW_CAP - (inp.reviewed || 0);
  const dueSet = new Set(inp.dueChecks || []), seen = new Set(), actions = [], deferred = [], blocked = new Set();
  const costs = inp.costs || {};
  const tiers = [[inp.dueWeakness || [], 'W'], [inp.dueChecks || [], 'Q'], [inp.missed || [], 'M'], [inp.nextTargets || [], 'N'], [inp.mixed || [], 'T']];
  for (const [list, tier] of tiers) {
    for (const id of list) {
      if (seen.has(id)) continue; seen.add(id);
      if (tier !== 'Q' && dueSet.has(id)) { continue; } // a due check is only ever scheduled through the due-check tier
      const cost = costs[id];
      if (typeof cost !== 'number' || !(cost > 0)) { deferred.push({ id, why: 'no-cost' }); continue; }
      if (tier === 'Q') {
        if (reviewSlots <= 0) { deferred.push({ id, why: 'review-limit' }); continue; }
        if (cost > remaining) { deferred.push({ id, why: 'budget' }); continue; }
        reviewSlots--;
      } else if (cost > remaining) { deferred.push({ id, why: 'budget' }); continue; }
      actions.push(id); remaining -= cost;
    }
  }
  return { capacity, actions, deferred };
}

/* Weekly forecast (never stored). Shows the five assumed study days Monday to Friday; on a weekend it shows next week.
   queue: ordered [{id, cost}] (recommendations first, then curriculum in tree order). spentThisWeek in minutes.
   catchUp lifts the per-day limit only as far as the remaining weekly capacity allows; the weekly total is always capped. */
function weeklyForecast(today, hoursPerWeek, spentThisWeek, queue, catchUp) {
  const daily = dailyCapacity(hoursPerWeek); if (daily === null) return { days: [], error: 'availability setting is not valid' };
  const dow = lnWeekday(today); let start = dow === 0 ? lnAddDays(today, 1) : dow === 6 ? lnAddDays(today, 2) : today;
  const weekCap = daily * 5; let left = Math.max(0, weekCap - (spentThisWeek || 0));
  const n = dow >= 1 && dow <= 5 ? 6 - dow : 5, days = [], q = queue.slice();
  const perDay = catchUp ? Math.max(daily, Math.ceil(left / n)) : daily;
  for (let i = 0; i < n; i++) {
    let lim = Math.min(perDay, left); const acts = [];
    for (let j = 0; j < q.length;) { if (q[j].cost <= lim) { acts.push(q[j].id); lim -= q[j].cost; left -= q[j].cost; q.splice(j, 1); } else j++; }
    days.push({ date: lnAddDays(start, i), actions: acts });
  }
  return { days, weeklyCapacity: weekCap, remaining: left };
}

/* Seven-stage labels for one topic. Only stages with recorded evidence are described as recorded.
   ev: {checksTotal, checksAnswered, checksCorrect, drillsTotal, drillsAttempted, timedAttempted, nextDue}. */
function stageLabels(ev) {
  const rec = (c, t) => t > 0 ? `${c}/${t} recorded` : null;
  return [
    { stage: 'Diagnose', recorded: ev.checksAnswered > 0, note: ev.checksTotal ? `knowledge checks ${rec(ev.checksAnswered, ev.checksTotal)}` : 'no checks for this topic' },
    { stage: 'Understand', recorded: false, note: 'reading is never recorded or counted as complete' },
    { stage: 'Apply', recorded: ev.drillsAttempted > 0, note: ev.drillsTotal ? (ev.drillsAttempted ? `guided drills ${rec(ev.drillsAttempted, ev.drillsTotal)} (aided)` : 'guided drill available, not yet attempted') : 'practise it yourself; ungraded unless you record a drill' },
    { stage: 'Compare', recorded: false, note: 'self-directed comparison; not recorded' },
    { stage: 'Transfer', recorded: ev.timedAttempted > 0, note: ev.timedAttempted ? `${ev.timedAttempted} timed attempt${ev.timedAttempted > 1 ? 's' : ''} recorded` : 'an independent timed question; not yet attempted' },
    { stage: 'Defend', recorded: false, note: 'explain your reasoning aloud or in writing; ungraded, no record' },
    { stage: 'Retain', recorded: !!ev.nextDue, note: ev.nextDue ? `next scheduled check ${ev.nextDue}` : 'spaced checks begin after your first answered check' }
  ];
}

/* Navigation map (QA-approved). Invalid, duplicate, missing or unknown entries make the whole map unusable; callers fall back to the original topic list. */
function validateNavMap(map, tree) {
  const errs = [];
  if (!map || typeof map !== 'object' || !map.categories || typeof map.categories !== 'object') return { ok: false, errors: ['navigation map is missing'] };
  if (!tree || !tree.nodes) return { ok: false, errors: ['tree not installed'] };
  if (map.treeVersion !== tree.treeVersion) errs.push(`map is for tree ${map.treeVersion}, installed ${tree.treeVersion}`);
  const ids = new Set(tree.nodes.map(n => n.id)), seen = new Map();
  for (const [cat, list] of Object.entries(map.categories)) {
    if (!Array.isArray(list)) { errs.push(cat + ': not a list'); continue; }
    for (const id of list) { if (typeof id !== 'string' || !ids.has(id)) errs.push(`${cat}: unknown node ${id}`); else if (seen.has(id)) errs.push(`${id} appears in ${seen.get(id)} and ${cat}`); else seen.set(id, cat); }
  }
  for (const id of ids) if (!seen.has(id)) errs.push('node not in any category: ' + id);
  return { ok: !errs.length, errors: errs, byNode: seen };
}


/* ---- 4DL-2: roadmap state and layout (derived views; nothing stored) ---- */
/* Primary state precedence: unavailable, active weakness, latest miss or due review, all checks correct (total > 0), partial checks, drill evidence, then study material / resources only / no evidence.
   i: {total, latest:[bool] (answered checks only), due, activeWeakness, aided, unaided, unavailable, hasStudy}. Badges are independent of this state. */
function nodeState(i) {
  const out = (primary) => ({ primary, aided: i.aided || 0, unaided: i.unaided || 0 });
  if (i.unavailable) return out('unavailable');
  if (i.activeWeakness) return out('weakness active');
  if (i.due || (i.latest || []).some(x => x === false)) return out('needs review');
  if (i.total > 0 && i.latest.length === i.total && i.latest.every(x => x === true)) return out('checks passed');
  if ((i.latest || []).length > 0) return out('checks in progress');
  if ((i.aided || 0) + (i.unaided || 0) > 0) return out('drill evidence');
  if (i.total === 0) return out(i.hasStudy ? 'study material' : 'resources only');
  return out('no evidence');
}
/* Depth = longest prerequisite chain from a root; unknown prerequisites are ignored; cycles cannot recurse forever. Tree order is not assumed topological. */
function nodeDepths(nodes) {
  const by = new Map(nodes.map(n => [n.id, n])), memo = new Map(), busy = new Set();
  const d = id => { if (memo.has(id)) return memo.get(id); if (busy.has(id)) return 0; busy.add(id); let m = 0; for (const p of by.get(id).prereqs || []) if (by.has(p) && p !== id) m = Math.max(m, 1 + d(p)); busy.delete(id); memo.set(id, m); return m; };
  for (const n of nodes) d(n.id); return memo;
}
/* Deterministic columns by depth; rows by tree order then id. */
function roadmapColumns(nodes) {
  const dep = nodeDepths(nodes), cols = [];
  for (const n of nodes) { const k = dep.get(n.id); (cols[k] = cols[k] || []).push(n); }
  for (let k = 0; k < cols.length; k++) { cols[k] = (cols[k] || []).sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1)); }
  return { cols, depth: dep };
}

/* ---- 4DL-3: deterministic mixed-assessment selection and the evidence ladder ---- */
function lnIsoWeek(ds) { const [y, m, d] = ds.split('-').map(Number), t = new Date(Date.UTC(y, m - 1, d)), day = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - day + 3); const y0 = t.getUTCFullYear(), j = new Date(Date.UTC(y0, 0, 4)); const wk = 1 + Math.round(((t - j) / 86400000 - 3 + ((j.getUTCDay() + 6) % 7)) / 7); return y0 + '-W' + String(wk).padStart(2, '0'); }
const lnUtf8Sum = str => { let s = 0; for (const b of new TextEncoder().encode(str)) s += b; return s; };
/* in: {account, week, passedPrimary[], seen[], weeklySlotUsed, pool{id: primarySkill}}. Returns an ordered list of item ids, or [].
   Eligible = not seen, primary topic ready. Sort by full id, rotate left by UTF-8 byte sum of account|week modulo pool size, take the first per primary skill; fewer than two skills returns []. */
function mixedSelect(i) {
  if (i.weeklySlotUsed) return [];
  const seen = new Set(i.seen || []), ready = new Set(i.passedPrimary || []);
  const el = Object.keys(i.pool || {}).filter(id => !seen.has(id) && ready.has(i.pool[id])).sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  if (!el.length) return [];
  const r = lnUtf8Sum(i.account + '|' + i.week) % el.length, rot = el.slice(r).concat(el.slice(0, r)), used = new Set(), out = [];
  for (const id of rot) { const k = i.pool[id]; if (!used.has(k)) { used.add(k); out.push(id); } }
  return out.length >= 2 ? out : [];
}
/* Prompts that name their own solution pattern are never used in a blind assessment (they stay available as labelled practice). */
function revealsPattern(item, skillWords) {
  const t = ((item.title || '') + ' ' + (item.prompt || '')).toLowerCase().replace(/[-_]/g, ' ');
  return (skillWords || []).some(w => t.includes(w.toLowerCase().replace(/[-_]/g, ' ')));
}
/* Evidence badges for one skill. attempts: [{itemId, mode, status, aids{hints,externalDocs,aiAssist}, review: 'current'|other, execution}], weakness: {status, improvement, verifiedClearance}|null.
   E2 reviewed guided or any aided work; E3 graded timed/mock with every aid explicitly false (graded exposure, never a pass by itself); unknown flags or missing review linkage are unclassified.
   E4 only mirrors an existing active weakness's provisional improvement with pending clearance, and only when E3 evidence exists. E1 (all latest checks correct) is supplied by the caller. */
function evidenceBadges(i) {
  let e2 = false, e3 = false; const bool = v => v === true || v === false;
  for (const a of i.attempts || []) {
    if (a.status !== 'graded' || a.review !== 'current' || !a.aids || !bool(a.aids.hints) || !bool(a.aids.externalDocs) || !bool(a.aids.aiAssist)) continue;
    const aided = a.aids.hints || a.aids.externalDocs || a.aids.aiAssist;
    if (a.mode === 'guided' || aided) e2 = true; else if (a.mode === 'timed' || a.mode === 'mock') e3 = true;
  }
  const out = []; if (i.e1) out.push('E1'); if (e2) out.push('E2'); if (e3) out.push('E3');
  const w = i.weakness; if (e3 && w && w.status === 'active' && w.improvement === 'provisional' && w.verifiedClearance === 'pending') out.push('E4');
  return out;
}
const LEARN = { lnIsoWeek, mixedSelect, revealsPattern, evidenceBadges, nodeState, nodeDepths, roadmapColumns, LEARN_INTERVALS, LEARN_REVIEW_CAP, lnAddDays, lnWeekday, lnLocalDate, reviewState, dailyCapacity, hoursFromSettings, buildPlan, weeklyForecast, stageLabels, validateNavMap };
if (typeof module !== 'undefined') module.exports = LEARN;
