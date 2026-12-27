// R1 targeted: pending indicators, delayed mocked storage/transport. Synthetic only.
const { chromium } = require('playwright'), fs = require('fs');
const S0 = fs.readFileSync(__dirname + '/p4b7b.js', 'utf8'), i0 = S0.indexOf('const MOCK = `'), j0 = S0.indexOf('`;', i0) + 2, MOCK0 = (0, eval)('(' + S0.slice(i0 + 13, j0 - 1) + ')'), MOCK = MOCK0.replace("set:async o=>{", "set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));").replace("get:async()=>{const T=", "get:async()=>{await new Promise(r=>setTimeout(r,window.__dly||0));const T=").replace("set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));","set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));if(window.__failSet!==undefined){if(window.__failSet--<=0){window.__failSet=undefined;throw new Error('disk full')}}if(window.__failMatch){const m=window.__failMatch;if(new RegExp(m.re).test(p)){if(--m.n<=0){window.__failMatch=null;throw new Error('disk full')}}}(window.__sets=window.__sets||[]).push(p);").replace("save:async({filename,data})=>{", "save:async({filename,data})=>{await new Promise(r=>setTimeout(r,window.__dly||0));");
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
  const toastT = () => p.evaluate(() => document.getElementById('toast').textContent), pendN = () => p.evaluate(() => document.querySelectorAll('p.pend').length);
  const openAtt = async id => { await p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, id); await wait(500); };
  const [A1, A2, A3, A4, A5] = await mk(5);
  // ===== B1 abandon confirmation bound to attempt id
  await openAtt(A1); await p.evaluate(() => document.getElementById('bAbandon').click()); const armed1 = await p.evaluate(() => document.getElementById('bAbandon').textContent);
  await openAtt(A2); const lbl2 = await p.evaluate(() => document.getElementById('bAbandon').textContent); await p.evaluate(() => document.getElementById('bAbandon').click()); await wait(500); await settle();
  const st1 = await p.evaluate(async ([a, b]) => [(await __t.get('attempts', a)).status, (await __t.get('attempts', b)).status], [A1, A2]); const lbl2b = await p.evaluate(() => document.getElementById('bAbandon') && document.getElementById('bAbandon').textContent);
  T('B1 confirmation armed on one attempt never transfers: opening another attempt resets it and a single click only arms; nothing is abandoned', /Press again/.test(armed1) && lbl2 === 'Abandon attempt' && /Press again/.test(lbl2b || '') && st1[0] === 'in_progress' && st1[1] === 'in_progress', JSON.stringify([armed1, lbl2, lbl2b, st1]));
  await p.evaluate(() => __t.setPage('today')); await openAtt(A2); const lbl2c = await p.evaluate(() => document.getElementById('bAbandon').textContent);
  await p.evaluate(() => document.getElementById('bAbandon').click()); await wait(400); const st2 = await p.evaluate(async a => (await __t.get('attempts', a)).status, A2);
  T('B1b navigating away clears the confirmation: returning needs a fresh first click', lbl2c === 'Abandon attempt' && st2 === 'in_progress', JSON.stringify([lbl2c, st2]));
  // ===== B2 submit guard survives reopening; abandon revalidates status
  await openAtt(A3); await p.evaluate(() => { const ta = document.querySelector('#view textarea'); ta.value = 'answer three ' + 'z'.repeat(60); ta.dispatchEvent(new Event('input')); }); await dly(600);
  await p.evaluate(() => document.getElementById('bSubmit').click()); await wait(100);
  await openAtt(A3); const re = await p.evaluate(() => ({ ta: [...document.querySelectorAll('#view textarea')].every(t => t.disabled), sub: document.getElementById('bSubmit').disabled, ab: document.getElementById('bAbandon').disabled, pend: document.querySelectorAll('p.pend').length }));
  await openAtt(A4); const other = await p.evaluate(() => ({ ta: [...document.querySelectorAll('#view textarea')].some(t => t.disabled), sub: document.getElementById('bSubmit').disabled, pend: document.querySelectorAll('p.pend').length }));
  await dly(0); await wait(2500); await settle();
  const s3 = await p.evaluate(async a => (await __t.get('attempts', a)).status, A3);
  T('B2 a reopened/re-rendered attempt reflects its pending submit (editing and lifecycle controls disabled, status shown) while a different attempt is untouched; submit completes once', re.ta && re.sub && re.ab && re.pend === 1 && !other.ta && !other.sub && other.pend === 0 && s3 === 'submitted', JSON.stringify([re, other, s3]));
  await openAtt(A5); await p.evaluate(() => document.getElementById('bAbandon').click()); await p.evaluate(async a => { const r = await __t.get('attempts', a); r.status = 'submitted'; await __t.put('attempts', r); }, A5);
  await p.evaluate(() => document.getElementById('bAbandon').click()); await wait(600); await settle();
  const s5 = await p.evaluate(async a => (await __t.get('attempts', a)).status, A5), t5 = await toastT();
  T('B2b abandonment revalidates authoritative status: a submitted attempt is refused, unchanged, with an accurate message', s5 === 'submitted' && /Not abandoned: that attempt is submitted/.test(t5), JSON.stringify([s5, t5]));
  // ===== B3 grading feedback isolation
  await openAtt(A4); await p.evaluate(() => { const ta = document.querySelector('#view textarea'); ta.value = 'answer four ' + 'q'.repeat(60); ta.dispatchEvent(new Event('input')); document.getElementById('bSubmit').click(); }); await wait(1200); await settle();
  await openAtt(A3); await wait(700); await dly(500); await p.evaluate(() => document.getElementById('bGrade').click()); await wait(150); await openAtt(A4); await wait(500); await dly(0); await wait(2500); await settle();
  const g4 = await p.evaluate(() => (document.getElementById('gradeMsg') || {}).textContent || ''); const flash = await p.evaluate(() => JSON.stringify(__t.S.flash));
  await openAtt(A3); await wait(800); const g3 = await p.evaluate(() => (document.getElementById('gradeMsg') || {}).textContent || '');
  T('B3 grading error belongs to its attempt: opening another attempt never shows it; the originating attempt shows it', g4 === '' && /AI request failed/.test(g3) && new RegExp(A3).test(flash || A3), JSON.stringify([g4, g3, flash]));
  // ===== B4 design navigation token
  await go('design'); await wait(800);
  const startD = async () => p.evaluate(() => { const b = [...document.querySelectorAll('[data-pg="dsstart"]')].find(x => !x.disabled); b.click(); return !!b; });
  await startD(); await wait(3000); await settle(); const D1 = await p.evaluate(() => __t.S.dsAtt);
  await p.evaluate(() => { __t.S.dsAtt = null; }); await go('design'); await wait(800); const dn0 = (await kk('attempts')).length; await p.evaluate(() => { window.__p0 = __t.dsSt.p; });
  await dly(500); await startD(); await wait(150); await p.evaluate(d => { __t.S.dsAtt = d; }, D1); /* selection change without any page change */ await dly(0); await wait(3000); await settle();
  const r4 = await p.evaluate(() => ({ sel: __t.S.dsAtt, same: __t.dsSt.p === window.__p0 })), dn1 = (await kk('attempts')).length;
  T('B4 a selection change during a pending design start invalidates it: the new attempt is saved, the user\'s selection and current page object are not displaced', D1 && r4.sel === D1 && r4.same && dn1 === dn0 + 1, JSON.stringify([D1, r4, dn0, dn1]));
  await p.evaluate(() => { __t.S.dsAtt = null; }); await go('design'); await wait(800); await dly(500); await startD(); await wait(150); await p.evaluate(() => __t.setPage('design')); await dly(0); await wait(3000); await settle(); const r4b = await p.evaluate(() => __t.S.dsAtt);
  T('B4b same-page navigation (design -> design) also invalidates a pending start', r4b === null, String(r4b));
  // ===== B5 blind identification
  const itemId = await p.evaluate(() => [...__t.S.items.values()].find(s => s.item.type === 'coding' && s.item.source.kind !== 'canonical-link' && __t.selectable(s.item, 'timed')).itemId);
  const attN = (await kk('attempts')).length; await p.evaluate(() => { window.__failMatch = { re: '/k/drafts/mixp-', n: 1 }; }); await p.evaluate(i => { window.__bm = __t.beginMixed(i, null); }, itemId); await wait(800); await settle();
  T('B5a if the blind marker cannot be saved nothing is created (fail closed, no title revealed)', (await kk('attempts')).length === attN && /hidden-title marker could not be saved/.test(await toastT()), await toastT());
  await go('practice'); await p.evaluate(() => { window.__mq = window.__mq || { gets: 0, log: [] }; });
  const mk0 = (await kk('drafts')).filter(k => /mixp-/.test(k)).length;
  await p.evaluate(i => { window.__mq.failAt = window.__mq.gets + 1; __t.beginMixed(i, null); }, itemId); await wait(1000); await settle();
  const mkK = (await kk('drafts')).filter(k => /mixp-/.test(k)), newAtt = (await kk('attempts')).length;
  const idB = mkK.map(k => k.split('mixp-')[1]).filter(Boolean).pop() || (await p.evaluate(() => Object.keys(JSON.parse(window.__rawget())).filter(k => /mixp-/.test(k)).pop().split('mixp-')[1]));
  await p.evaluate(async () => { await __t.loadAll(); });
  const afterReload = await p.evaluate(async ([id, iid]) => { __t.S.active = id; __t.setPage('attempt'); await new Promise(r => setTimeout(r, 500)); const title = __t.S.items.get(iid).item.title; return { blind: __t.S.blind.has(id), shows: document.getElementById('view').textContent.includes(title) }; }, [idB, itemId]);
  T('B5b marker persisted before the attempt; persistence success followed by refresh failure and a later reload keep the question concealed (title not shown)', mkK.length === mk0 + 1 && afterReload.blind && !afterReload.shows && /hidden|saved/i.test(await toastT()), JSON.stringify([mk0, mkK.length, afterReload, await toastT(), newAtt]));
  // ===== B6 truthful outcomes
  const [A6] = await mk(1); await openAtt(A6); await p.evaluate(() => { const ta = document.querySelector('#view textarea'); ta.value = 'answer six ' + 'w'.repeat(60); ta.dispatchEvent(new Event('input')); window.__mq = window.__mq || { gets: 0, log: [] }; });
  const sb0 = (await kk('submissions')).length; await p.evaluate(() => { window.__mq.failAt = window.__mq.gets + 3; document.getElementById('bSubmit').click(); }); await wait(1200); await settle();
  const subm = await p.evaluate(async a => (await __t.get('attempts', a)).status, A6), sb1 = (await kk('submissions')).length, tS = await toastT();
  T('B6a submit saved but refresh failed: reported as submitted-and-saved with a refresh failure, never as unsaved', subm === 'submitted' && sb1 === sb0 + 1 && /WAS submitted and saved, but refreshing the page failed/.test(tS) && !/^Not submitted/.test(tS), JSON.stringify([subm, sb0, sb1, tS]));
  await go('foundations'); const chk = await p.evaluate(() => [...__t.S.items.values()].find(s => s.item.type === 'mcq' && s.item.verification.status === 'verified').itemId);
  await p.evaluate(id => __t.openCheck(id, null), chk); await wait(900); await settle();
  const ds = await p.evaluate(() => [...document.querySelectorAll('[data-pg="check"]')].map(b => b.dataset.d)); const ck0 = (await kk('checks')).length;
  await p.evaluate(() => { window.__mq.failAt = window.__mq.gets + 2; }); await p.evaluate(d => __t.answerCheck(d[0], null), ds); await wait(1200); await settle();
  const ck1 = (await kk('checks')).length, tC = await toastT();
  T('B6b check answer saved but refresh failed: reported as saved with a refresh failure, never as unsaved', ck1 === ck0 + 1 && /WAS saved, but/.test(tC), JSON.stringify([ck0, ck1, tC]));
  await p.evaluate(async () => { await __t.loadAll(); });
  await dly(300); await p.evaluate(d => { __t.answerCheck(d[1], null); }, ds); await wait(100); await p.evaluate(() => __t.setPage('data')); await dly(0); await wait(1500); await settle();
  const ck2 = (await kk('checks')).length, tR = await toastT();
  T('B6c an explicit refusal is reported as "Not saved" with the reason and is never followed by a success message (also when the user navigated away)', ck2 === ck1 && /^Not saved/.test(tR) && !/was saved/i.test(tR), JSON.stringify([ck1, ck2, tR]));
  console.log('ERRS', JSON.stringify(errs).slice(0,900)); T('Z no network request, no page error', net.length === 0 && errs.length === 0, JSON.stringify([net, errs]));
  fs.writeFileSync(__dirname + '/p4r1f.log', out.join('\n') + '\n' + pass + '/' + (pass + fail) + '\n'); console.log(pass + '/' + (pass + fail)); await b.close();
})().catch(e => { console.log('HARNESS ERROR', e.stack || e); process.exit(1); });
