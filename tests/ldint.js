// Regression cases for the two proposed integrity clauses. Node only; tests the reference module, not the app.
const { codingExposure: X, solutionAccess: Y } = require('../src/integrity.js'), CORE = require('../src/core.js'), fs = require('fs'), path = require('path');
let pass = 0, n = 0; const out = [], T = (name, ok, d) => { n++; if (ok) pass++; const l = (ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' ' + JSON.stringify(d)); out.push(l); console.log(l); };
const id = c => 'att-' + c.repeat(26), t = m => new Date(Date.UTC(2027, 0, 5, 10, m)).toISOString();
const A = (c, item, start, o = {}) => ({ id: id(c), questionRef: { itemId: item, itemVersion: 1, contentHash: 'sha256:' + item + '1' }, mode: 'timed', status: 'graded', startedAt: start, ...o }), sub = (a, when, k = 1) => ({ id: a.id + '-s' + k, attemptId: a.id, submittedAt: when });
const H = (attempts, o = {}) => ({ attempts, submissions: [], reviews: [], weaknesses: [], drafts: [], gaps: [], ...o }), me = A('a', 'ex', t(10)), s = sub(me, t(30)), st = (h, a = me, x = s) => X(a, x, h).status;
// exposure
T('E01 first attempt is unseen', st(H([me])) === 'unseen');
for (const status of ['abandoned', 'in_progress', 'submitted', 'graded']) for (const mode of ['learn', 'guided', 'timed', 'mock']) if (st(H([me, A('b', 'ex', t(1), { status, mode })])) !== 'seen') T('E02 ' + status + ' ' + mode, false);
T('E02 an earlier attempt of any status and mode is exposure (16 combinations)', true);
T('E03 another version of the same exercise is exposure', st(H([me, A('b', 'ex', t(1), { questionRef: { itemId: 'ex', itemVersion: 7, contentHash: 'sha256:z' } })])) === 'seen');
T('E04 A opened, B opened and submitted, then A submitted: A is seen', st(H([me, A('b', 'ex', t(20), { status: 'submitted', mode: 'guided' })])) === 'seen');
T('E05 equal timestamps: another start at the exact submission time is exposure', st(H([me, A('b', 'ex', t(30))])) === 'seen');
T('E06 equal timestamps: both attempts started at the same time are exposure', st(H([me, A('b', 'ex', t(10))])) === 'seen');
T('E07 the same instant written with an offset is still equal', st(H([me, A('b', 'ex', '2027-01-05T02:30:00.000-08:00')])) === 'seen');
T('E08 one millisecond after the submission is not exposure', st(H([me, A('b', 'ex', new Date(Date.parse(t(30)) + 1).toISOString())])) === 'unseen');
T('E09 other exercises and design sessions do not count', st(H([me, A('b', 'other', t(1)), { id: 'sd-1', bind: { itemId: 'ex' }, reveals: [], startedAt: t(1) }])) === 'unseen');
for (const k of ['attempts', 'submissions', 'reviews', 'weaknesses', 'drafts', 'gaps']) if (st(H([me], { [k]: null })) !== 'unknown') T('E10 ' + k, false);
T('E10 any unreadable list gives unknown, never unseen (6 lists)', true);
T('E11 this attempt missing from, or doubled in, the history: unknown', st(H([])) === 'unknown' && st(H([me, me])) === 'unknown');
T('E12 a review for this exercise whose attempt is missing: unknown', st(H([me], { reviews: [{ attemptId: id('c'), questionRef: { itemId: 'ex' } }] })) === 'unknown');
T('E13 the same trace for another exercise does not matter', st(H([me], { reviews: [{ attemptId: id('c'), questionRef: { itemId: 'other' } }], submissions: [sub({ id: id('c') }, t(1))] })) === 'unseen');
T('E14 weakness history that names a missing attempt: unknown', st(H([me], { weaknesses: [{ history: [{ itemId: 'ex', submissionId: id('c') + '-s1' }] }] })) === 'unknown');
T('E15 an orphan submission or draft with no known exercise: unknown', st(H([me], { submissions: [sub({ id: id('c') }, t(1))] })) === 'unknown' && st(H([me], { drafts: [{ id: id('c') }] })) === 'unknown' && st(H([me], { drafts: [{ id: 'chkp-x' }, { id: 'mixp-' + id('c') }, { id: me.id }] })) === 'unseen');
T('E16 invalid or missing times are ambiguous: unknown', st(H([me, A('b', 'ex', null)])) === 'unknown' && st(H([me, A('b', 'ex', 'yesterday')])) === 'unknown' && st(H([me, A('b', 'ex', '2027-01-05T10:00:00')])) === 'unknown' && st(H([me]), me, sub(me, null)) === 'unknown' && st(H([me]), me, sub(me, t(5))) === 'unknown');
T('E17 an attempt that does not name its exercise: unknown', st(H([me, { id: id('d'), startedAt: t(1) }])) === 'unknown');
const gap = l => ({ gaps: [{ at: '2026-12-25T11:34:00.000Z', introducedAfter: l }] });
T('E18 known deletion: an existing exercise is unknown, a distinct one introduced afterwards is unseen, a malformed entry is unknown', st(H([me], gap([]))) === 'unknown' && st(H([me], gap(['ex']))) === 'unseen' && st(H([me], gap(['zz']))) === 'unknown' && st(H([me], gap(null))) === 'unknown');
T('E18b a new exercise still needs complete history, and real exposure still counts', st(H([me], { ...gap(['ex']), reviews: null })) === 'unknown' && st(H([me, A('b', 'ex', t(1))], gap(['ex']))) === 'seen');
T('E18c impossible dates and times are unknown', ['2027-02-30T00:00:00Z', '2027-02-29T00:00:00Z', '2027-04-31T00:00:00Z', '2027-13-01T00:00:00Z', '2027-01-01T24:00:00Z', '2027-01-01T10:60:00Z', '2027-01-01T10:00:00+15:00'].every(z => st(H([me, A('b', 'ex', z)])) === 'unknown' && st(H([me]), me, sub(me, z)) === 'unknown') && st(H([me, A('b', 'ex', '2028-02-29T00:00:00Z')])) === 'unseen');
T('E18d an orphan review or history entry that names no exercise is unknown', [null, undefined, '', 7].every(z => st(H([me], { reviews: [{ attemptId: id('c'), questionRef: { itemId: z } }] })) === 'unknown' && st(H([me], { weaknesses: [{ history: [{ itemId: z, submissionId: id('c') + '-s1' }] }] })) === 'unknown') && st(H([me], { reviews: [{ attemptId: id('c') }] })) === 'unknown');
T('E18e definite exposure still wins over each of these', st(H([me, A('b', 'ex', t(1)), A('c', 'ex', '2027-02-30T00:00:00Z')], { ...gap([]), reviews: [{ attemptId: id('d'), questionRef: { itemId: null } }] })) === 'seen');
T('E19 definite exposure wins over unknown', st(H([me, A('b', 'ex', t(1))], { reviews: null })) === 'seen');
// interrupted recovery: same inputs plus whatever happened since
const later = A('b', 'ex', t(45)), atGrade = X(me, s, H([me])), atRecovery = X(me, s, H([me, later]));
T('E20 recovery later gives the same answer, although the exercise was opened again after submitting', atGrade.status === 'unseen' && atRecovery.status === 'unseen');
T('E21 recovery finds exposure that a restored backup added', st(H([me, A('b', 'ex', t(2), { status: 'abandoned' })])) === 'seen');
T('E22 recovery with unreadable history does not grant unseen', st(H(null)) === 'unknown');
{ const w = { id: 'wk-k-c', skill: 'k', cause: 'c', status: 'active', severity: 2, consecutivePasses: 0, selfReportedPasses: 0, maintenanceStep: 0, history: [] };
  const inp = (rev, r) => ({ reviewId: rev, submissionId: s.id, itemId: 'ex', questionSkills: ['k'], isCoding: true, verdict: 'HIRE', criteria: [], weaknesses: [], execution: 'self-reported', executionResult: 'passed', unaided: true, unseen: r.status === 'unseen', today: '2027-01-05', at: t(50), activeCap: 10 });
  const go = (st0, r, rev = 'r1') => CORE.updateQueue(st0, inp(rev, r)), good = go([w], { status: 'unseen' }).changed[0], bad = go([w], { status: 'unknown' }).changed[0], old = go([w], { status: 'seen' }).changed[0];
  T('E23 existing queue logic, unchanged: unseen counts, unknown and seen do not', good.selfReportedPasses === 1 && !bad.selfReportedPasses && !old.selfReportedPasses && bad.learningPasses === 1, [good, bad]);
  T('E24 finalized evidence is not recalculated: the same review is applied once, whatever the rule now says', go([good], { status: 'seen' }).changed.length === 0 && good.selfReportedPasses === 1); }
// solution disclosure
const V = (item, v, modes, sol = 'code v' + v) => ({ itemId: item, itemVersion: v, contentHash: 'sha256:' + item + v, item: { modes, private: { referenceSolution: sol } } }), LG = ['learn', 'guided'], ALL = [...LG, 'timed', 'mock'];
const G = (o = {}, v = 1, item = 'ex') => ({ id: id('g'), questionRef: { itemId: item, itemVersion: v, contentHash: 'sha256:' + item + v }, mode: 'guided', status: 'submitted', ...o }), gs = { id: id('g') + '-s1', attemptId: id('g') }, y = (a, vs, res = [], x = gs) => { const r = Y(a, x, vs, res); return r.show ? r.solution : r.code; };
T('S01 submitted or graded, guided or learn: shown', y(G(), [V('ex', 1, LG)]) === 'code v1' && y(G({ mode: 'learn', status: 'graded' }), [V('ex', 1, LG)]) === 'code v1');
T('S02 in progress, abandoned, no submission, or a submission of another attempt: hidden', ['in_progress', 'abandoned'].every(z => y(G({ status: z }), [V('ex', 1, LG)]) === 'not-submitted') && y(G(), [V('ex', 1, LG)], [], null) === 'not-submitted' && y(G(), [V('ex', 1, LG)], [], { attemptId: 'x' }) === 'not-submitted');
T('S03 timed and mock attempts: hidden', y(G({ mode: 'timed' }), [V('ex', 1, ALL)]) === 'mode' && y(G({ mode: 'mock' }), [V('ex', 1, ALL)]) === 'mode');
T('S04 historical guided version of an exercise that a later version made timed: hidden', y(G(), [V('ex', 1, LG), V('ex', 2, ALL)]) === 'kept');
T('S05 later guided-only version of an exercise that was timed before: hidden', y(G({}, 2), [V('ex', 1, ALL), V('ex', 2, LG)]) === 'kept');
T('S06 mock-only in one version: hidden', y(G(), [V('ex', 1, LG), V('ex', 2, [...LG, 'mock'])]) === 'kept');
T('S07 reserved, any version: hidden', y(G(), [V('ex', 1, LG)], ['ex']) === 'kept' && y(G({}, 2), [V('ex', 1, LG), V('ex', 2, LG)], ['ex']) === 'kept');
T('S08 another exercise being timed changes nothing', y(G(), [V('ex', 1, LG), V('zz', 1, ALL)]) === 'code v1');
T('S09 the solution comes from the attempted version only', y(G(), [V('ex', 1, LG), V('ex', 2, LG)]) === 'code v1' && y(G({}, 2), [V('ex', 1, LG), V('ex', 2, LG)]) === 'code v2');
T('S10 attempted version missing, changed or without a solution: say so, never another version', y(G({}, 3), [V('ex', 1, LG), V('ex', 2, LG)]) === 'missing' && y(G({ questionRef: { itemId: 'ex', itemVersion: 1, contentHash: 'sha256:other' } }), [V('ex', 1, LG)]) === 'missing' && y(G(), [V('ex', 1, LG, '')]) === 'missing');
T('S11 incomplete item list or no reservation list: hidden', y(G(), null) === 'unconfirmed' && y(G(), [V('ex', 1, LG)], null) === 'unconfirmed' && y(G(), [V('ex', 1, LG), { itemId: 'ex', itemVersion: 2 }]) === 'unconfirmed');
{ const J = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../content', f), 'utf8')).items, items = [...J('p4a1cd/guided-drills-pack.json'), ...J('p1in/starter-java.json')], vs = items.map(i => ({ itemId: i.id, itemVersion: i.itemVersion, contentHash: 'sha256:' + i.id, item: i })), R = ['java-33e-battery', 'java-33a-quiet-bands', 'java-33b-rest-window', 'java-34b-handoff', 'java-33b-elbow', 'java-33c-boost', 'java-33d-frames', 'java-34c-channels', 'java-34d-overlay'];
  const res = items.map(i => Y({ ...G(), questionRef: { itemId: i.id, itemVersion: i.itemVersion, contentHash: 'sha256:' + i.id } }, gs, vs, R)); T('S12 real content: 93 of 107 eligible, 14 kept', res.filter(r => r.show).length === 93 && res.filter(r => r.code === 'kept').length === 14, res.filter(r => r.show).length); }
fs.writeFileSync(path.join(__dirname, 'ldint.log'), out.join('\n') + '\n' + pass + '/' + n + '\n'); console.log(pass + '/' + n); process.exit(pass === n ? 0 : 1);
