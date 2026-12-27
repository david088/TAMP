// R1 targeted: pending indicators, delayed mocked storage/transport. Synthetic only.
const { chromium } = require('playwright'), fs = require('fs');
const S0 = fs.readFileSync(__dirname + '/p4b7b.js', 'utf8'), i0 = S0.indexOf('const MOCK = `'), j0 = S0.indexOf('`;', i0) + 2, MOCK0 = (0, eval)('(' + S0.slice(i0 + 13, j0 - 1) + ')'), MOCK = MOCK0.replace("set:async o=>{", "set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));").replace("get:async()=>{const T=", "get:async()=>{await new Promise(r=>setTimeout(r,window.__dly||0));const T=").replace("set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));","set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));if(window.__failSet!==undefined){if(window.__failSet--<=0){window.__failSet=undefined;throw new Error('disk full')}}if(window.__failMatch){const m=window.__failMatch;if(new RegExp(m.re).test(p)){if(--m.n<=0){window.__failMatch=null;throw new Error('disk full')}}}(window.__sets=window.__sets||[]).push(p);").replace("get:async()=>snap(p,L()[p])","get:async()=>{await new Promise(r=>setTimeout(r,window.__dly||0));if(window.__failGet&&new RegExp(window.__failGet.re).test(p)){if(--window.__failGet.n<=0){window.__failGet=null;}throw new Error('transient read failure')}return snap(p,L()[p])}").replace("save:async({filename,data})=>{", "save:async({filename,data})=>{await new Promise(r=>setTimeout(r,window.__dly||0));");
const X = (process.env.TAMP_FIXTURES || __dirname + '/fixtures') + '/', F = n => JSON.parse(fs.readFileSync(X + 'synthetic-' + n + '.json', 'utf8'));
const out = []; let pass = 0, fail = 0; const T = (n, ok, d) => { console.log((ok ? 'PASS ' : 'FAIL ') + n.slice(0, 60) + (ok ? '' : ' ' + String(d || '').slice(0, 500))); (ok ? pass++ : fail++); out.push((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : ' ' + (d || ''))); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] }); const errs = [], net = [];
  const c = await b.newContext(); await c.addInitScript(MOCK); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message + ' @' + (e.stack||'').split('\n').slice(1,4).join('|'))); c.on('request', r => { if (!/^(file|data|blob|about):/.test(r.url())) net.push(r.url()); }); p.on('dialog', d => d.accept());
  const wait = ms => p.waitForTimeout(ms), dly = v => p.evaluate(v => { window.__dly = v; }, v), go = async pg => { await p.evaluate(pg => __t.setPage(pg), pg); await wait(300); };
  const settle = async () => { for (let i = 0; i < 100; i++) { await wait(150); if (!(await p.evaluate(() => document.querySelector('p.pend')))) return; } };
  const raw = () => p.evaluate(() => JSON.parse(window.__rawget())), kk = async k => Object.keys(await raw()).filter(x => x.includes('/k/' + k + '/'));
  const h2 = () => p.evaluate(() => (document.querySelector('h2') || {}).textContent);
  await p.goto('file://' + (process.env.TAMP_DIST || require('path').resolve(__dirname, '../build-out/index.html'))); await p.waitForFunction(() => window.__t && __t.S.ready);
  const imp = await p.evaluate(async () => { const o = []; for (const k of ['vocab', 'vocab11', 'vocab12', 'vocab13', 'vocab14', 'vocab15', 'vocab16', 'vocab17', 'rubrics', 'rubricsV2', 'rubricsSys', 'rubricsBackend', 'rubricsDesign', 'pack', 'checks', 'designPilot']) { const r = await __t.importAny(JSON.parse(__t.BUNDLE[k])); o.push(k + ':' + r.status); await __t.loadAll(); } return o; });
  console.log('IMPORT', imp.join(' '));
  const mk = async n => p.evaluate(async n => { const ids = [...__t.S.items.values()].filter(s => s.item.type === 'coding' && s.item.source.kind !== 'canonical-link' && __t.selectable(s.item, 'timed')).slice(0, n).map(s => s.itemId); const out = []; for (const id of ids) out.push((await __t.startAttempt(id, 'timed', { keepActive: true })).id); return out; }, n);
  const toastT = () => p.evaluate(() => document.getElementById('toast').textContent);
  const sub = (id, tag) => p.evaluate(async ([a, tag]) => __t.submit(a, { answer: 'ANSWER-' + tag + ' ' + 'x'.repeat(60), code: 'CODE-' + tag, execution: { provenance: 'absent' } }), [id, tag]);
  const draft = (id, txt) => p.evaluate(async ([a, t]) => { const d = (await __t.get('drafts', a)) || { id: a, schemaVersion: 1, limitSec: null }; await __t.put('drafts', { ...d, text: t, code: '', exec: { provenance: 'absent', result: 'unknown' }, savedAt: new Date().toISOString() }); await __t.loadAll(); }, [id, txt]);
  const btn = sel => p.evaluate(sel => { const b = document.querySelector(sel); return b ? { dis: b.disabled, txt: b.textContent } : null; }, sel);
  const here = () => p.evaluate(() => ({ rec: document.getElementById('view').dataset.rec || null, h2: (document.querySelector('h2') || {}).textContent, tas: document.querySelectorAll('#view textarea').length, pend: document.querySelectorAll('p.pend').length }));
  const [R, Sx, Ab, X] = await mk(4);
  await draft(R, 'DRAFT-R-TEXT ' + 'r'.repeat(30)); await sub(Sx, 'S1'); await p.evaluate(async a => { const r = await __t.get('attempts', a); r.status = 'abandoned'; await __t.put('attempts', r); await __t.loadAll(); }, Ab);
  // today shows the first in-progress attempt (Resume) and the first submitted (Open)
  const sel = { res: '[data-pg="openatt"]' };
  await p.evaluate(() => __t.setPage('today')); await wait(500);
  const bt = await p.evaluate(() => [...document.querySelectorAll('[data-pg="openatt"]')].map(b => b.textContent));
  const ids = await p.evaluate(() => __t.S.attempts.filter(a => a.status === 'in_progress').map(a => a.id)); const firstOpen = ids[0];
  // A1/D: successful resume with delayed loading; origin content preserved; draft restored
  await dly(700); await p.evaluate(() => { const b = [...document.querySelectorAll('[data-pg="openatt"]')].find(x => /Resume/.test(x.textContent)); window.__rb = b; b.click(); }); await wait(200);
  const mid = await p.evaluate(() => ({ dis: window.__rb.disabled, st: !!document.querySelector('p.pend'), todayStill: /Today/i.test((document.querySelector('h2') || {}).textContent || '') || document.querySelectorAll('#view section').length > 0, rec: document.getElementById('view').dataset.rec || null }));
  await dly(0); await wait(1500); await settle(); const H1 = await here(); const ta = await p.evaluate(() => (document.getElementById('f-text') || {}).value);
  T('A1 resume: immediate contextual loading state (button disabled, status shown, origin content preserved); then the correct attempt opens', mid.dis && mid.st && mid.todayStill && mid.rec === null && H1.rec === firstOpen && H1.tas > 0, JSON.stringify([bt, mid, H1, firstOpen]));
  // draft restoration for the attempt that actually has the draft
  await p.evaluate(a => { __t.S.active = a; }, R); await p.evaluate(() => __t.setPage('today')); await wait(400);
  await p.evaluate(r => __t.openAttempt(r, null), R); await wait(1200); const tR = await p.evaluate(() => (document.getElementById('f-text') || {}).value), hR = await here();
  T('D1 the correct saved draft is restored for the resumed attempt', hR.rec === R && /DRAFT-R-TEXT/.test(tR || ''), JSON.stringify([hR, tR]));
  // A2: failed resume
  await p.evaluate(() => __t.setPage('today')); await wait(400); await p.evaluate(() => { window.__failGet = { re: '/k/attempts/', n: 1 }; const b = [...document.querySelectorAll('[data-pg="openatt"]')].find(x => /Resume/.test(x.textContent)); window.__rb = b; b.click(); }); await wait(1000); await settle();
  const F1 = await here(), fb = await p.evaluate(() => ({ dis: window.__rb.disabled, still: document.body.contains(window.__rb) })); const tF = await toastT();
  T('A2 failed resume: accurate error, no navigation, control restored, nothing changed', /Opening the attempt failed/.test(tF) && /Nothing was retried/.test(tF) && F1.rec === null && !fb.dis && F1.pend === 0, JSON.stringify([tF, F1, fb]));
  // B: rapid repeated activation
  await dly(700); const B1 = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-pg="openatt"]')].find(x => /Resume/.test(x.textContent)); window.__tc = []; b.onclick({ currentTarget: b }); b.onclick({ currentTarget: b }); b.onclick({ currentTarget: b }); return document.querySelectorAll('p.pend').length; });
  const tDup = await toastT(); await dly(0); await wait(1500); await settle(); const H2 = await here();
  T('B rapid repeated activation: one request, duplicates rejected, one navigation, one status line', B1 === 1 && /Already in progress/.test(tDup) && H2.rec === firstOpen, JSON.stringify([B1, tDup, H2]));
  // C: delayed A, then navigate to B
  await p.evaluate(() => __t.setPage('today')); await wait(400); await dly(900); await p.evaluate(() => { const b = [...document.querySelectorAll('[data-pg="openatt"]')].find(x => /Resume/.test(x.textContent)); b.click(); }); await wait(150);
  await p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, X); await wait(300); const C1 = await here(); await dly(0); await wait(2500); await settle(); const C2 = await here();
  T('C delayed load of A then navigation to B: A\'s completion is discarded; B stays displayed; no stray status from A', C1.rec === X && C2.rec === X && C2.pend === 0, JSON.stringify([C1, C2]));
  // D2: abandoned and submitted attempts stay non-editable through the same path
  await p.evaluate(() => __t.setPage('today')); await wait(300); await p.evaluate(a => __t.openAttempt(a, null), Ab); await wait(1200); const Dab = await here();
  await p.evaluate(() => __t.setPage('today')); await wait(300); await p.evaluate(a => __t.openAttempt(a, null), Sx); await wait(1500); const Dsb = await here();
  T('D2 abandoned and submitted attempts opened through the pending path are non-editable', Dab.tas === 0 && Dab.rec === Ab && Dsb.tas === 0 && Dsb.rec === Sx, JSON.stringify([Dab, Dsb]));
  // A3/A4/E: submitted-answer loading
  await p.evaluate(() => __t.setPage('today')); await wait(300); await dly(600); await p.evaluate(() => { const b = [...document.querySelectorAll('[data-pg="openatt"]')].find(x => /^Open/.test(x.textContent)); window.__ob = b; b && b.click(); }); await wait(150);
  const m2 = await p.evaluate(() => ({ dis: window.__ob && window.__ob.disabled, st: !!document.querySelector('p.pend') })); await dly(0); await wait(2200); await settle();
  const E1 = await p.evaluate(() => ({ rec: document.getElementById('view').dataset.rec, pres: [...document.querySelectorAll('#subAnswer pre')].map(x => x.textContent), subs: [...document.querySelectorAll('#subAnswer pre')].map(x => x.dataset.sub), tas: document.querySelectorAll('#view textarea').length, ld: !!document.getElementById('subLoading') }));
  T('A3 submitted-answer loading: loading state shown, then exactly the requested submission appears, read-only', m2.dis && m2.st && /ANSWER-S1/.test(E1.pres.join('|')) && E1.tas === 0 && !E1.ld && E1.subs.every(s => s === E1.rec + '-s1'), JSON.stringify([m2, E1]));
  await p.evaluate(() => __t.setPage('today')); await wait(300); await p.evaluate(() => { window.__failGet = { re: '/k/submissions/', n: 1 }; const b = [...document.querySelectorAll('[data-pg="openatt"]')].find(x => /^Open/.test(x.textContent)); window.__ob = b; b.click(); }); await wait(1000); await settle();
  const F2 = await here(), tF2 = await toastT(), ob = await p.evaluate(() => !window.__ob.disabled);
  T('A4 failed submitted-answer loading: error shown, no navigation, control restored', /Opening the attempt failed/.test(tF2) && F2.rec === null && ob, JSON.stringify([tF2, F2, ob]));
  await p.evaluate(a => { window.__failGet = { re: '/k/submissions/', n: 1 }; __t.S.active = a; __t.setPage('attempt'); }, Sx); await wait(1200);
  const E2 = await p.evaluate(() => ({ err: /could not be read/.test(document.getElementById('view').textContent), retry: !!([...document.querySelectorAll('button')].find(b => /Try reading again/.test(b.textContent))), ans: !!document.querySelector('#subAnswer') }));
  await p.evaluate(() => [...document.querySelectorAll('button')].find(b => /Try reading again/.test(b.textContent)).click()); await wait(1200); const E3 = await p.evaluate(() => !!document.querySelector('#subAnswer pre'));
  T('A5 in-page read failure shows an accurate error without an answer; "Try reading again" then loads it', E2.err && E2.retry && !E2.ans && E3, JSON.stringify([E2, E3]));
  // E: identity: latest of two submissions, never the other; foreign submission refused
  await p.evaluate(async a => { const s1 = await __t.get('submissions', a + '-s1'); await __t.put('submissions', { ...s1, id: a + '-s2', submissionKey: 'k2-' + a, answer: 'ANSWER-S2 ' + 'y'.repeat(60), code: 'CODE-S2', submittedAt: new Date().toISOString() }); }, Sx);
  await p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, Sx); await wait(1200); const E4 = await p.evaluate(() => ({ txt: [...document.querySelectorAll('#subAnswer pre')].map(x => x.textContent).join('|'), subs: [...new Set([...document.querySelectorAll('#subAnswer pre')].map(x => x.dataset.sub))], msg: (document.getElementById('gradeMsg') || {}).dataset.sub }));
  await p.evaluate(async a => { const s2 = await __t.get('submissions', a + '-s2'); await __t.put('submissions', { ...s2, attemptId: 'someone-else' }); }, Sx);
  await p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, Sx); await wait(1200); const E5 = await p.evaluate(() => ({ txt: document.getElementById('view').textContent, ans: !!document.querySelector('#subAnswer') }));
  T('E identity: only the displayed submission\'s answer and feedback binding appear; a submission that does not belong to the attempt is refused and not displayed', /ANSWER-S2/.test(E4.txt) && !/ANSWER-S1/.test(E4.txt) && E4.subs.length === 1 && E4.msg === E4.subs[0] && /does not belong/.test(E5.txt) && !E5.ans, JSON.stringify([E4, E5.ans, E5.txt.slice(-200)]));
  T('Z no network request, no page error', net.length === 0 && errs.length === 0, JSON.stringify([net, errs]));
  fs.writeFileSync(__dirname + '/p4r1j.log', out.join('\n') + '\n' + pass + '/' + (pass + fail) + '\n'); console.log(pass + '/' + (pass + fail)); await b.close();
})().catch(e => { console.log('HARNESS ERROR', e.stack || e); process.exit(1); });
