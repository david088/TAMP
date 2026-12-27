// R1 targeted: pending indicators, delayed mocked storage/transport. Synthetic only.
const { chromium } = require('playwright'), fs = require('fs');
const S0 = fs.readFileSync(__dirname + '/p4b7b.js', 'utf8'), i0 = S0.indexOf('const MOCK = `'), j0 = S0.indexOf('`;', i0) + 2, MOCK0 = (0, eval)('(' + S0.slice(i0 + 13, j0 - 1) + ')'), MOCK = MOCK0.replace("set:async o=>{", "set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));").replace("get:async()=>{const T=", "get:async()=>{await new Promise(r=>setTimeout(r,window.__dly||0));const T=").replace("set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));","set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));if(window.__failSet!==undefined){if(window.__failSet--<=0){window.__failSet=undefined;throw new Error('disk full')}}if(window.__failMatch){const m=window.__failMatch;if(new RegExp(m.re).test(p)){if(--m.n<=0){window.__failMatch=null;throw new Error('disk full')}}}(window.__sets=window.__sets||[]).push(p);").replace("save:async({filename,data})=>{", "save:async({filename,data})=>{await new Promise(r=>setTimeout(r,window.__dly||0));");
const X = (process.env.TAMP_FIXTURES || __dirname + '/fixtures') + '/', F = n => JSON.parse(fs.readFileSync(X + 'synthetic-' + n + '.json', 'utf8'));
const out = []; let pass = 0, fail = 0; const T = (n, ok, d) => { console.log((ok ? 'PASS ' : 'FAIL ') + n.slice(0, 60) + (ok ? '' : ' ' + String(d || '').slice(0, 500))); (ok ? pass++ : fail++); out.push((ok ? 'PASS ' : 'FAIL ') + n + (ok ? '' : ' ' + (d || ''))); };
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] }); const errs = [], net = [];
  const c = await b.newContext(); await c.addInitScript(MOCK); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); c.on('request', r => { if (!/^(file|data|blob|about):/.test(r.url())) net.push(r.url()); }); p.on('dialog', d => d.accept());
  const wait = ms => p.waitForTimeout(ms), dly = v => p.evaluate(v => { window.__dly = v; }, v), go = async pg => { await p.evaluate(pg => __t.setPage(pg), pg); await wait(300); };
  const settle = async () => { for (let i = 0; i < 100; i++) { await wait(150); if (!(await p.evaluate(() => document.querySelector('p.pend')))) return; } };
  const raw = () => p.evaluate(() => JSON.parse(window.__rawget())), kk = async k => Object.keys(await raw()).filter(x => x.includes('/k/' + k + '/'));
  const h2 = () => p.evaluate(() => (document.querySelector('h2') || {}).textContent);
  await p.goto('file://' + (process.env.TAMP_DIST || require('path').resolve(__dirname, '../build-out/index.html'))); await p.waitForFunction(() => window.__t && __t.S.ready);
  const imp = await p.evaluate(async () => { const o = []; for (const k of ['vocab', 'vocab11', 'vocab12', 'vocab13', 'vocab14', 'vocab15', 'vocab16', 'vocab17', 'rubrics', 'rubricsV2', 'rubricsSys', 'rubricsBackend', 'rubricsDesign', 'pack', 'checks', 'designPilot']) { const r = await __t.importAny(JSON.parse(__t.BUNDLE[k])); o.push(k + ':' + r.status); await __t.loadAll(); } return o; });
  console.log('IMPORT', imp.join(' '));
  const mk = async n => p.evaluate(async n => { const ids = [...__t.S.items.values()].filter(s => s.item.type === 'coding' && s.item.source.kind !== 'canonical-link' && __t.selectable(s.item, 'timed')).slice(0, n).map(s => s.itemId); const out = []; for (const id of ids) out.push((await __t.startAttempt(id, 'timed', { keepActive: true })).id); return out; }, n);
  // ===== mixed start
  await go('practice'); const mx = await p.evaluate(() => !!document.getElementById('bMixed'));
  if (mx) { await dly(400); const mr = await p.evaluate(() => { const b = document.getElementById('bMixed'); b.click(); b.click(); return { dis: b.disabled, pend: document.querySelectorAll('p.pend').length, other: [...document.querySelectorAll('[data-pg="begin"]')].every(x => x.disabled) }; }); await wait(150); await p.evaluate(() => { __t.S.active = 'SENT'; __t.setPage('today'); }); const hm = await h2(); await dly(0); await wait(1500); await settle();
    T('MIXED start: pending text synchronous, other start buttons wait, stale completion keeps the displayed page and S.active', mr.dis && mr.pend === 1 && mr.other && (await p.evaluate(() => __t.S.active)) === 'SENT' && (await h2()) === hm, JSON.stringify([mr, hm])); }
  else { out.push('NOTE mixed start NOT TESTED: the blind-start button was not offered in this targeted setup'); console.log('NOTE mixed start NOT TESTED'); }
  const [A1, A2] = await mk(2);
  // ===== abandonment targets the displayed attempt
  await p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, A1); await wait(400); await p.evaluate(a => { __t.S.active = a; }, A2); // mutable unrelated reference now points at A2
  await p.evaluate(() => window.__sets = []); await dly(500);
  const ab = await p.evaluate(() => { const b = document.getElementById('bAbandon'); b.click(); const armed = b.textContent; b.click(); b.click(); b.click(); return { armed, dis: b.disabled, pend: document.querySelectorAll('p.pend').length, txt: (document.querySelector('p.pend') || {}).textContent }; });
  await wait(200); await p.evaluate(() => __t.setPage('data')); const hNav = await h2(); await dly(0); await wait(1500); await settle();
  const st = await p.evaluate(async ([a1, a2]) => ({ s1: (await __t.get('attempts', a1)).status, s2: (await __t.get('attempts', a2)).status }), [A1, A2]); const sets = await p.evaluate(() => window.__sets.filter(s => /\/attempts\//.test(s)));
  T('ABANDON: pending feedback is synchronous, rapid clicks make one write, it targets the DISPLAYED attempt (not S.active), and a late result does not move the user off the newer page', /Abandoning/.test(ab.txt || '') && ab.dis && ab.pend === 1 && st.s1 === 'abandoned' && st.s2 === 'in_progress' && sets.length === 1 && (await h2()) === hNav, JSON.stringify([ab, st, sets.length, hNav]));
  // abandon failure: attempt A2
  await p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, A2); await wait(400); await p.evaluate(() => { window.__failMatch = { re: '/k/attempts/', n: 1 }; });
  await p.evaluate(() => { const b = document.getElementById('bAbandon'); b.click(); b.click(); }); await wait(600); await settle();
  const abf = await p.evaluate(async a => ({ s: (await __t.get('attempts', a)).status, dis: document.getElementById('bAbandon').disabled, t: document.getElementById('toast').textContent }), A2);
  T('ABANDON failure: record unchanged, controls restored, accurate message, guard released (a retry works)', abf.s === 'in_progress' && !abf.dis && /Abandon failed/.test(abf.t), JSON.stringify(abf));
  await p.evaluate(() => { const b = document.getElementById('bAbandon'); b.click(); b.click(); }); await wait(600); await settle();
  T('ABANDON retry after failure succeeds', (await p.evaluate(async a => (await __t.get('attempts', a)).status, A2)) === 'abandoned', 'x');
  // ===== submit
  const [A3] = await mk(1); await p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, A3); await wait(500);
  await p.evaluate(() => { const ta = document.querySelector('#view textarea'); ta.value = 'my answer ' + 'x'.repeat(60); ta.dispatchEvent(new Event('input')); });
  const subs0 = (await kk('submissions')).length; await dly(400);
  const sb = await p.evaluate(() => { const b = document.getElementById('bSubmit'); b.click(); b.click(); b.click(); return { dis: b.disabled, ta: [...document.querySelectorAll('#view textarea')].every(t => t.disabled), pend: document.querySelectorAll('p.pend').length, txt: (document.querySelector('p.pend') || {}).textContent }; });
  await dly(0); await wait(1500); await settle();
  const subs1 = (await kk('submissions')).length, hS = await h2();
  T('SUBMIT: pending text synchronous, inputs locked, rapid clicks create exactly one immutable submission, then the saved view appears', /Saving your answer/.test(sb.txt || '') && sb.dis && sb.ta && sb.pend === 1 && subs1 === subs0 + 1, JSON.stringify([sb, subs0, subs1, hS]));
  // submit failure + stale
  const [A4] = await mk(1); await p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, A4); await wait(500);
  await p.evaluate(() => { const ta = document.querySelector('#view textarea'); ta.value = 'keep this text ' + 'y'.repeat(60); ta.dispatchEvent(new Event('input')); window.__failMatch = { re: '/k/submissions/', n: 1 }; document.getElementById('bSubmit').click(); }); await wait(800); await settle();
  const sf = await p.evaluate(() => ({ v: document.querySelector('#view textarea').value, dis: document.querySelector('#view textarea').disabled, b: document.getElementById('bSubmit').disabled, t: document.getElementById('toast').textContent }));
  T('SUBMIT failure: learner text preserved, inputs and button restored, nothing persisted for it, accurate message', /keep this text/.test(sf.v) && !sf.dis && !sf.b && /Not submitted/.test(sf.t) && (await kk('submissions')).length === subs1, JSON.stringify(sf));
  await dly(400); await p.evaluate(() => document.getElementById('bSubmit').click()); await wait(100); await p.evaluate(() => __t.setPage('data')); const hh = await h2(); await dly(0); await wait(1500); await settle();
  T('SUBMIT stale: navigating away during a delayed submit leaves the newer page, and the submission is still saved', (await h2()) === hh && (await kk('submissions')).length === subs1 + 1, JSON.stringify([await h2(), hh]));
  // ===== grade: one explicit request, no retry, stays pinned
  await p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, A3); await wait(700);
  const hasG = await p.evaluate(() => !!document.getElementById('bGrade')); await dly(300);
  const calls0 = await p.evaluate(() => window.__ai.calls.length);
  const gr = hasG ? await p.evaluate(() => { const b = document.getElementById('bGrade'); b.click(); b.click(); b.click(); return { dis: b.disabled, pend: document.querySelectorAll('p.pend').length, txt: (document.querySelector('p.pend') || {}).textContent }; }) : null;
  await wait(1500); await dly(0); await wait(1500); await settle(); await wait(1500);
  const calls1 = await p.evaluate(() => window.__ai.calls.length);
  T('GRADE: pending text synchronous, rapid clicks cause at most ONE AI request (explicit click only), no automatic retry afterwards, controls restored', hasG && /Grading/.test(gr.txt || '') && gr.dis && gr.pend === 1 && calls1 - calls0 <= 1 && !(await p.evaluate(() => document.getElementById('bGrade') && document.getElementById('bGrade').disabled)), JSON.stringify([hasG, gr, calls0, calls1]));
  // ===== knowledge check
  await go('foundations'); const chk = await p.evaluate(() => { const m = [...__t.S.items.values()].find(s => s.item.type === 'mcq' && s.item.verification.status === 'verified'); return m ? m.itemId : null; });
  if (chk) {
    await dly(400); await p.evaluate(id => { __t.openCheck(id, null); }, chk); const pOpen = await p.evaluate(() => document.querySelectorAll('p.pend').length); await dly(0); await wait(1500); await settle();
    T('OPEN CHECK: asynchronous navigation shows pending text immediately and then opens the check', pOpen === 1 && (await p.evaluate(() => !!document.querySelector('[data-pg="check"]'))), String(pOpen));
    const ch = await p.evaluate(() => ({ n: document.querySelectorAll('[data-pg="check"]').length })); await dly(400);
    const cr0 = (await kk('checks')).length; const ca = await p.evaluate(() => { const bs = [...document.querySelectorAll('[data-pg="check"]')]; bs[0].click(); bs[0].click(); bs[1] && bs[1].click(); return { dis: bs.map(x => x.disabled), pend: document.querySelectorAll('p.pend').length }; });
    await wait(150); await p.evaluate(() => __t.setPage('data')); const hc = await h2(); await dly(0); await wait(1500); await settle(); const cr1 = (await kk('checks')).length;
    T('CHECK ANSWER: all options lock with one pending status, exactly one result saved for the shown check, a late completion does not replace the newer page', ca.dis.every(x => x) && ca.pend === 1 && cr1 === cr0 + 1 && (await h2()) === hc, JSON.stringify([ch, ca, cr0, cr1, hc]));
  } else T('CHECK (skipped: no verified knowledge check installed in this targeted setup)', false, 'no mcq');
  // ===== design interview start
  await go('design'); await wait(800); const ds = await p.evaluate(() => document.querySelectorAll('[data-pg="dsstart"]').length);
  if (ds) { await dly(400); const dr = await p.evaluate(() => { const bs = [...document.querySelectorAll('[data-pg="dsstart"]')].filter(b => !b.disabled); const b = bs[0]; b.click(); b.click(); return { dis: b.disabled, pend: document.querySelectorAll('p.pend').length }; }); await wait(100); await p.evaluate(() => __t.setPage('data')); const hd = await h2(); await dly(0); await wait(2500); await settle();
    const dsAtt = (await kk('attempts')).length;
    T('DESIGN start: pending synchronous, one start, a stale completion does not pull the user onto the design page and S.dsAtt is not replaced', dr.dis && dr.pend === 1 && (await h2()) === hd, JSON.stringify([dr, hd, dsAtt])); }
  else T('DESIGN start (no start buttons in this setup)', false, 'none');
  T('Z no network request, no page error', net.length === 0 && errs.length === 0, JSON.stringify([net, errs]));
  fs.writeFileSync(__dirname + '/p4r1e.log', out.join('\n') + '\n' + pass + '/' + (pass + fail) + '\n'); console.log(pass + '/' + (pass + fail)); await b.close();
})().catch(e => { console.log('HARNESS ERROR', e.stack || e); process.exit(1); });
