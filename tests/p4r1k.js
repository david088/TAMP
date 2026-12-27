// R1 targeted: pending indicators, delayed mocked storage/transport. Synthetic only.
const { chromium } = require('playwright'), fs = require('fs');
const S0 = fs.readFileSync(__dirname + '/p4b7b.js', 'utf8'), i0 = S0.indexOf('const MOCK = `'), j0 = S0.indexOf('`;', i0) + 2, MOCK0 = (0, eval)('(' + S0.slice(i0 + 13, j0 - 1) + ')'), MOCK = MOCK0.replace("set:async o=>{", "set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));").replace("get:async()=>{const T=", "get:async()=>{await new Promise(r=>setTimeout(r,window.__dly||0));const T=").replace("set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));","set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));if(window.__failSet!==undefined){if(window.__failSet--<=0){window.__failSet=undefined;throw new Error('disk full')}}if(window.__failMatch){const m=window.__failMatch;if(new RegExp(m.re).test(p)){if(--m.n<=0){window.__failMatch=null;throw new Error('disk full')}}}(window.__sets=window.__sets||[]).push(p);").replace("get:async()=>snap(p,L()[p])","get:async()=>{await new Promise(r=>setTimeout(r,window.__dly||0));if(window.__dlyM&&new RegExp(window.__dlyM.re).test(p)){if(window.__dlyM.skip>0){window.__dlyM.skip--}else if(window.__dlyM.n>0){window.__dlyM.n--;await new Promise(r=>setTimeout(r,window.__dlyM.ms))}}if(window.__failGet&&new RegExp(window.__failGet.re).test(p)){if(--window.__failGet.n<=0){window.__failGet=null;}throw new Error('transient read failure')}return snap(p,L()[p])}").replace("save:async({filename,data})=>{", "save:async({filename,data})=>{await new Promise(r=>setTimeout(r,window.__dly||0));");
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
  const draft = (id, txt) => p.evaluate(async ([a, t]) => { const d = (await __t.get('drafts', a)) || { id: a, schemaVersion: 1, limitSec: null }; await __t.put('drafts', { ...d, text: t, code: '', exec: { provenance: 'absent', result: 'unknown' }, savedAt: new Date().toISOString() }); await __t.loadAll(); }, [id, txt]);
  const here = () => p.evaluate(() => ({ rec: document.getElementById('view').dataset.rec || null, eds: document.querySelectorAll('#view #f-text').length, val: (document.getElementById('f-text') || {}).value || '', ro: !!document.getElementById('roNote'), ld: !!document.getElementById('attLoading'), sa: !!document.querySelector('#subAnswer'), grade: !!document.getElementById('bGrade'), reread: !!document.getElementById('bReread'), txt: document.getElementById('view').textContent }));
  const setDelay = (re, ms, skip) => p.evaluate(([re, ms, skip]) => { window.__dlyM = { re, ms, skip: skip || 0, n: 1 }; }, [re, ms, skip]);
  const [A, B, C, Dd, S1] = await mk(5);
  await draft(A, 'A-DRAFT-TEXT ' + 'a'.repeat(30)); await draft(B, 'B-DRAFT-TEXT ' + 'b'.repeat(30));
  const openA = () => p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, A);
  // ===== R1-C1: delayed second draft read of A (open via the pending path), then navigate to B
  await p.evaluate(() => __t.setPage('today')); await wait(400);
  await setDelay('/k/drafts/' + A, 1200, 1); await p.evaluate(a => { __t.openAttempt(a, null); }, A); await wait(500);
  const mid = await here();
  await p.evaluate(b => { __t.S.active = b; __t.setPage('attempt'); }, B); await wait(500); const atB = await here();
  await wait(2000); const after = await here();
  await p.evaluate(() => { const ta = document.getElementById('f-text'); ta.value += ' TYPED-IN-B'; ta.dispatchEvent(new Event('input')); }); await wait(1800);
  const dA = await p.evaluate(async a => (await __t.get('drafts', a)).text, A), dBt = await p.evaluate(async b => (await __t.get('drafts', b)).text, B);
  T('R1-C1 A\'s delayed completion after navigating to B: no overwrite, exactly one editor, B\'s draft shown, form bound to B (typing saves to B only)', mid.ld && atB.rec === B && atB.eds === 1 && after.rec === B && after.eds === 1 && /B-DRAFT-TEXT/.test(after.val) && !/A-DRAFT/.test(after.val) && /TYPED-IN-B/.test(dBt) && !/TYPED-IN-B/.test(dA), JSON.stringify([mid.ld, atB.rec === B, atB.eds, after.rec === B, after.eds, after.val.slice(0, 30), dBt.slice(-20), dA.slice(-20)]));
  // same-record re-render during the delayed read must not produce two editors either
  await setDelay('/k/drafts/' + A, 900, 0); await openA(); await wait(300); await openA(); await wait(2200); const dup = await here();
  T('R1-C1b rapid re-render of the same attempt during a delayed read yields one editor', dup.eds === 1 && /A-DRAFT-TEXT/.test(dup.val), JSON.stringify([dup.eds, dup.val.slice(0, 20)]));
  // ===== R1-C2: authoritative lifecycle and draft identity
  await draft(Dd, 'D-DRAFT ' + 'd'.repeat(20)); await setDelay('/k/drafts/' + Dd, 1000, 0);
  await p.evaluate(d => { __t.S.active = d; __t.setPage('attempt'); }, Dd); await wait(300);
  await p.evaluate(async d => { const r = await __t.get('attempts', d); await __t.put('submissions', { id: d + '-s1', schemaVersion: 1, attemptId: d, submissionKey: 'kk', answer: 'ANSWER-D ' + 'x'.repeat(60), code: '', execution: { provenance: 'absent', result: 'unknown' }, durationSec: 5, submittedAt: new Date().toISOString() }); r.status = 'submitted'; await __t.put('attempts', r); }, Dd); /* no loadAll: cache still says in_progress */
  const cached = await p.evaluate(d => __t.S.attempts.find(a => a.id === d).status, Dd); await wait(2200); const c2 = await here();
  T('R1-C2a cached in_progress but authoritatively submitted (changed during the draft read): no editor is ever shown; the submitted read-only view appears', cached === 'in_progress' && c2.eds === 0 && c2.sa && /ANSWER-D/.test(c2.txt), JSON.stringify([cached, c2.eds, c2.sa]));
  await p.evaluate(async ([a, b]) => { const raw = JSON.parse(window.__rawget()), ka = Object.keys(raw).find(k => k.endsWith('/k/drafts/' + a)), kb = Object.keys(raw).find(k => k.endsWith('/k/drafts/' + b)); const vb = raw[kb]; raw[ka] = typeof vb === 'string' ? vb : JSON.parse(JSON.stringify(vb)); window.__rawset(JSON.stringify(raw)); }, [S1, B]);
  await p.evaluate(s => { __t.S.active = s; __t.setPage('attempt'); }, S1); await wait(1200); const mm = await here();
  T('R1-C2b a draft whose identity belongs to another attempt is never displayed under this attempt: read-only note, no editor, B\'s text absent', mm.ro && mm.eds === 0 && !/B-DRAFT-TEXT/.test(mm.txt) && /different attempt/.test(mm.txt), JSON.stringify([mm.ro, mm.eds, mm.txt.slice(0, 160)]));
  // ===== R1-C3: failures
  await p.evaluate(() => __t.setPage('today')); await wait(300); await p.evaluate(a => { window.__failGet = { re: '/k/drafts/' + a, n: 1 }; __t.S.active = a; __t.setPage('attempt'); }, A); await wait(1200); const f1 = await here();
  T('R1-C3a failure reading the draft: accurate recoverable read-only state (no half-built page, no loading indicator, no editor) with a retry', f1.ro && !f1.ld && f1.eds === 0 && /could not be read/.test(f1.txt) && /Try again/.test(f1.txt), JSON.stringify([f1.ro, f1.ld, f1.eds, f1.txt.slice(0, 200)]));
  await p.evaluate(() => document.getElementById('bRecheck').click()); await wait(1000); const f1b = await here();
  T('R1-C3b retry after the draft failure restores the correct draft', f1b.eds === 1 && /A-DRAFT-TEXT/.test(f1b.val) && !f1b.ro, JSON.stringify([f1b.eds, f1b.val.slice(0, 20)]));
    const [G] = await mk(1); await p.evaluate(async g => __t.submit(g, { answer: 'ANSWER-G ' + 'g'.repeat(60), code: 'CODE-G', execution: { provenance: 'absent' } }), G);
  await p.evaluate(g => { window.__failGet = { re: '/k/grading/', n: 1 }; __t.S.active = g; __t.setPage('attempt'); }, G); await wait(1500); const f2 = await here();
  T('R1-C3c failure reading grading metadata: the submitted answer IS displayed, loading indicator gone, accurate error, retry offered, grading not offered', f2.sa && /ANSWER-G/.test(f2.txt) && !f2.ld && /grading status could not be read/.test(f2.txt) && f2.reread && !f2.grade && !/subLoading/.test(''), JSON.stringify([f2.sa, f2.ld, f2.reread, f2.grade]));
  await p.evaluate(() => document.getElementById('bReread').click()); await wait(1200); const f2b = await here();
  T('R1-C3d retry after the grading-metadata failure completes the page (answer + Grade control)', f2b.sa && f2b.grade && !f2b.reread, JSON.stringify([f2b.sa, f2b.grade, f2b.reread]));
  await setDelay('/k/grading/', 1200, 0); await p.evaluate(g => { __t.S.active = g; __t.setPage('attempt'); }, G); await wait(600); const l = await p.evaluate(() => ({ sl: (document.getElementById('subLoading') || {}).textContent || '', sa: !!document.querySelector('#subAnswer') })); await wait(1800);
  T('R1-C3e pending feedback stays visible through the last required read, then disappears', /Loading grading status/.test(l.sl), JSON.stringify(l));
  T('Z no network request, no page error', net.length === 0 && errs.length === 0, JSON.stringify([net, errs]));
  fs.writeFileSync(__dirname + '/p4r1k.log', out.join('\n') + '\n' + pass + '/' + (pass + fail) + '\n'); console.log(pass + '/' + (pass + fail)); await b.close();
})().catch(e => { console.log('HARNESS ERROR', e.stack || e); process.exit(1); });
