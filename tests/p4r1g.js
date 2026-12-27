// R1 targeted: pending indicators, delayed mocked storage/transport. Synthetic only.
const { chromium } = require('playwright'), fs = require('fs');
const S0 = fs.readFileSync(__dirname + '/p4b7b.js', 'utf8'), i0 = S0.indexOf('const MOCK = `'), j0 = S0.indexOf('`;', i0) + 2, MOCK0 = (0, eval)('(' + S0.slice(i0 + 13, j0 - 1) + ')'), MOCK = MOCK0.replace("set:async o=>{", "set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));").replace("get:async()=>{const T=", "get:async()=>{await new Promise(r=>setTimeout(r,window.__dly||0));const T=").replace("set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));","set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));if(window.__failSet!==undefined){if(window.__failSet--<=0){window.__failSet=undefined;throw new Error('disk full')}}if(window.__failMatch){const m=window.__failMatch;if(new RegExp(m.re).test(p)){if(--m.n<=0){window.__failMatch=null;throw new Error('disk full')}}}(window.__sets=window.__sets||[]).push(p);").replace("get:async()=>snap(p,L()[p])","get:async()=>{if(window.__failGet&&new RegExp(window.__failGet.re).test(p)){if(--window.__failGet.n<=0){window.__failGet=null;}throw new Error('transient read failure')}return snap(p,L()[p])}").replace("save:async({filename,data})=>{", "save:async({filename,data})=>{await new Promise(r=>setTimeout(r,window.__dly||0));");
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
  const openAtt = async id => { await p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, id); await wait(600); };
  const cnt = async (k, pre) => (await kk(k)).filter(x => x.includes(pre)).length;
  const [A, B] = await mk(2);
  // ===== B2: reopen A during a delayed submission, let it commit, then submit again through the stale form
  await openAtt(A); await p.evaluate(() => { const ta = document.querySelector('#view textarea'); ta.value = 'answer A ' + 'z'.repeat(60); ta.dispatchEvent(new Event('input')); window.__stale = { sub: document.getElementById('bSubmit'), ta }; });
  await dly(600); await p.evaluate(() => document.getElementById('bSubmit').click()); await wait(100);
  await openAtt(A); const during = await p.evaluate(() => ({ ta: [...document.querySelectorAll('#view textarea')].every(t => t.disabled), pend: document.querySelectorAll('p.pend').length }));
  await dly(0); await wait(3500); await settle(); await wait(500);
  const after = await p.evaluate(() => ({ grade: !!document.getElementById('bGrade'), tas: document.querySelectorAll('#view textarea').length, sub: document.getElementById('bSubmit') ? !document.getElementById('bSubmit').disabled : false, stale: [window.__stale.sub.disabled, window.__stale.ta.disabled] }));
  await p.evaluate(() => { try { window.__stale.sub.onclick && window.__stale.sub.onclick({ currentTarget: window.__stale.sub }); window.__stale.sub.disabled = false; window.__stale.sub.click(); } catch (e) { } });
  await wait(800); await settle();
  const w0 = await p.evaluate(() => (window.__sets || []).length); const r2 = await p.evaluate(async a => { const r = await __t.submit(a, { answer: 'a different second answer ' + 'y'.repeat(50), code: '', execution: { provenance: 'absent' } }); return r; }, A); const w1 = await p.evaluate(() => (window.__sets || []).length);
  const nsub = await cnt('submissions', A), stA = await p.evaluate(async a => (await __t.get('attempts', a)).status, A);
  T('B2 reopened during a delayed submission: after commitment the displayed attempt becomes its submitted read-only view (no editable form)', during.ta && during.pend === 1 && after.grade && after.tas === 0 && !after.sub, JSON.stringify([during, after]));
  T('B2b a second submission through the stale form or the authoritative function writes nothing: exactly one submission persists, status unchanged', nsub === 1 && stA === 'submitted' && r2.refused === true && w1 === w0, JSON.stringify([nsub, stA, r2, w0, w1]));
  // refresh failure after commitment keeps the stale form non-editable
  await openAtt(B); await p.evaluate(() => { const ta = document.querySelector('#view textarea'); ta.value = 'answer B ' + 'w'.repeat(60); ta.dispatchEvent(new Event('input')); window.__mq = window.__mq || { gets: 0, log: [] }; });
  await p.evaluate(() => { window.__mq.failAt = window.__mq.gets + 3; document.getElementById('bSubmit').click(); }); await wait(1500); await settle();
  const lk = await p.evaluate(() => ({ ta: [...document.querySelectorAll('#view textarea')].every(t => t.disabled), sub: (document.getElementById('bSubmit') || { disabled: true }).disabled, ab: (document.getElementById('bAbandon') || { disabled: true }).disabled }));
  T('B2c committed but refresh failed: state preserved and the stale form stays non-editable after the pending guard ends', (await cnt('submissions', B)) === 1 && lk.ta && lk.sub && lk.ab && /WAS submitted and saved/.test(await toastT()), JSON.stringify([lk, await toastT()]));
  // ===== B3: submission-specific feedback
  await openAtt(A); await p.evaluate(() => { __t.S.flash = null; });
  await p.evaluate(async a => { const s1 = await __t.get('submissions', a + '-s1'); await __t.put('submissions', { ...s1, id: a + '-s2', submissionKey: 'k2-' + a, submittedAt: new Date().toISOString() }); }, A);
  const tr = n => p.evaluate(async ([a, n]) => { await __t.loadAll(); __t.S.flash = n; __t.S.active = a; __t.setPage('attempt'); await new Promise(r => setTimeout(r, 900)); return (document.getElementById('gradeMsg') || {}).textContent || ''; }, [A, n]);
  const e1 = await tr({ attId: A, subId: A + '-s1', tries: 1, text: 'ERROR-FROM-S1' }), keep = await p.evaluate(() => __t.S.flash);
  const e2 = await tr({ attId: A, subId: A + '-s2', tries: 99, text: 'ERROR-WRONG-TRY' });
  const e3 = await tr({ attId: A, subId: A + '-s2', tries: 0, text: 'ERROR-FROM-S2' });
  T('B3 an error from A-s1 never appears while A-s2 is displayed; a different grading try never matches; the exact submission+try does', e1 === '' && keep === null && e2 === '' && e3 === 'ERROR-FROM-S2', JSON.stringify([e1, keep, e2, e3]));
  // ===== B6: recovered knowledge-check records
  await go('foundations'); const chk = await p.evaluate(() => [...__t.S.items.values()].find(s => s.item.type === 'mcq' && s.item.verification.status === 'verified').itemId);
  await p.evaluate(id => __t.openCheck(id, null), chk); await wait(900); await settle();
  const ds = await p.evaluate(() => [...document.querySelectorAll('[data-pg="check"]')].map(b => b.dataset.d)); const cid = await p.evaluate(() => __t.S.chk.checkId);
  await p.evaluate(d => __t.answerCheck(d[0], null), ds); await wait(1200); await settle();
  const ck0 = (await kk('checks')).length, set0 = await p.evaluate(() => (window.__sets || []).length);
  await p.evaluate(id => { window.__failGet = { re: '/k/checks/', n: 1 }; }, cid); await p.evaluate(d => __t.answerCheck(d[1], null), ds); await wait(1200); await settle(); const tc = await toastT();
  const set1 = await p.evaluate(() => (window.__sets || []).length), ck1 = (await kk('checks')).length;
  T('B6 transient read failure then recovery of a DIFFERENT existing answer: zero writes, reported as a conflict, no success claim', set1 === set0 && ck1 === ck0 && /Not saved: a different answer is already recorded/.test(tc) && !/WAS saved|already saved/.test(tc), JSON.stringify([set0, set1, tc]));
  await p.evaluate(() => { __t.S.chk && 0; }); await p.evaluate(id => { window.__failGet = { re: '/k/checks/', n: 1 }; }, cid); await p.evaluate(d => __t.answerCheck(d[0], null), ds); await wait(1200); await settle(); const tc2 = await toastT(), set2 = await p.evaluate(() => (window.__sets || []).length);
  T('B6b recovery of an IDENTICAL existing answer is reported as already saved, still zero writes', set2 === set1 && /already saved/.test(tc2), JSON.stringify([set1, set2, tc2]));
  T('Z no network request, no page error', net.length === 0 && errs.length === 0, JSON.stringify([net, errs]));
  fs.writeFileSync(__dirname + '/p4r1g.log', out.join('\n') + '\n' + pass + '/' + (pass + fail) + '\n'); console.log(pass + '/' + (pass + fail)); await b.close();
})().catch(e => { console.log('HARNESS ERROR', e.stack || e); process.exit(1); });
