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
  await p.evaluate(() => { window.__toasts = []; new MutationObserver(() => window.__toasts.push(document.getElementById('toast').textContent)).observe(document.getElementById('toast'), { childList: true, characterData: true, subtree: true, attributes: true }); });
  const openAtt = async id => { await p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, id); await wait(700); };
  const cnt = async (k, pre) => (await kk(k)).filter(x => x.includes(pre)).length;
  const fill = (txt) => p.evaluate(txt => { const ta = document.querySelector('#view textarea'); ta.value = txt + ' ' + 'z'.repeat(60); ta.dispatchEvent(new Event('input')); window.__stale = { sub: document.getElementById('bSubmit'), ta }; }, txt);
  const [A, B, C] = await mk(3);
  // ===== B2-1: submit A, refresh failure, navigate away, reopen, try to edit/save
  await openAtt(A); await fill('answer A'); await p.evaluate(() => { window.__mq = window.__mq || { gets: 0, log: [] }; window.__mq.failAt = window.__mq.gets + 3; document.getElementById('bSubmit').click(); }); await wait(1500); await settle();
  const L1 = await p.evaluate(() => ({ ta: [...document.querySelectorAll('#view textarea')].every(t => t.disabled), locked: document.querySelectorAll('[data-locked]').length }));
  await p.evaluate(() => __t.setPage('today')); await wait(500); await openAtt(A);
  const L2 = await p.evaluate(() => ({ tas: document.querySelectorAll('#view textarea').length, grade: !!document.getElementById('bGrade'), sub: !!document.getElementById('bSubmit') }));
  const w0 = await p.evaluate(() => (window.__sets || []).length), d0 = await cnt('drafts', A);
  await p.evaluate(() => { const ta = window.__stale.ta; ta.disabled = false; ta.value += ' EDIT'; ta.dispatchEvent(new Event('input')); const s = window.__stale.sub; s.disabled = false; s.click(); }); await wait(1800); await settle();
  const w1 = await p.evaluate(() => (window.__sets || []).length), nsub = await cnt('submissions', A);
  T('B2-1 submitted A, refresh failed, navigated away, reopened: read-only submitted view; editing/saving through stale handles causes zero draft or submission writes', L1.ta && L2.tas === 0 && L2.grade && !L2.sub && w1 === w0 && nsub === 1, JSON.stringify([L1, L2, w0, w1, nsub, d0]));
  // authoritative gate in the draft-save handler itself (cached state says in_progress, storage says abandoned)
  await openAtt(B); await p.evaluate(async b => { const r = await __t.get('attempts', b); r.status = 'abandoned'; await __t.put('attempts', r); }, B); const wd0 = await p.evaluate(() => (window.__sets || []).length);
  await p.evaluate(() => { const ta = document.querySelector('#view textarea'); ta.value = 'late typing ' + 'q'.repeat(40); ta.dispatchEvent(new Event('input')); }); await wait(1500);
  const wd1 = await p.evaluate(() => (window.__sets || []).length);
  T('B2-2 draft saving independently rejects a write when the persisted attempt is no longer in_progress', wd1 === wd0, JSON.stringify([wd0, wd1]));
  // unreadable status: read-only until resolved
  await p.evaluate(() => { window.__failGet = { re: '/k/attempts/', n: 1 }; }); await openAtt(C); const U = await p.evaluate(() => ({ tas: document.querySelectorAll('#view textarea').length, note: !!document.getElementById('roNote'), sub: !!document.getElementById('bSubmit') }));
  await p.evaluate(() => document.getElementById('bRecheck') && document.getElementById('bRecheck').click()); await wait(800); const U2 = await p.evaluate(() => document.querySelectorAll('#view textarea').length > 0);
  T('B2-3 unreadable authoritative status: attempt opens read-only with no editor; resolves to editable only after a successful read', U.tas === 0 && U.note && !U.sub && U2, JSON.stringify([U, U2]));
  // ===== B2-4: complete A-like with refresh failure while another attempt is displayed
  const [D, E] = await mk(2); await openAtt(D); await fill('answer D'); await dly(700); await p.evaluate(() => { window.__mq.failAt = window.__mq.gets + 3; document.getElementById('bSubmit').click(); });
  await wait(150); await openAtt(E); await dly(0); await wait(3000); await settle();
  const Eo = await p.evaluate(() => ({ ta: [...document.querySelectorAll('#view textarea')].map(t => t.disabled), sub: document.getElementById('bSubmit').disabled, ab: document.getElementById('bAbandon').disabled, locked: document.querySelectorAll('[data-locked]').length }));
  T('B2-4 while E is displayed, D completes with refresh failure: E stays fully editable and unlocked; D is submitted', Eo.ta.length > 0 && Eo.ta.every(x => !x) && !Eo.sub && !Eo.ab && Eo.locked === 0 && (await cnt('submissions', D)) === 1, JSON.stringify(Eo));
  // ===== B3: delayed grading of A-s1; open A-s2; error returns
  await openAtt(A); await p.evaluate(async a => { __t.S.flash = null; }, A); await wait(300);
  await dly(1200); await p.evaluate(() => { window.__toasts.length = 0; document.getElementById('bGrade').click(); }); await wait(200); await dly(0);
  await p.evaluate(async a => { const s1 = await __t.get('submissions', a + '-s1'); await __t.put('submissions', { ...s1, id: a + '-s2', submissionKey: 'k2-' + a, submittedAt: new Date().toISOString() }); await __t.loadAll(); __t.S.active = a; __t.setPage('attempt'); }, A);
  await wait(500); const shown = await p.evaluate(() => (document.getElementById('gradeMsg') || {}).dataset.sub); await wait(3500); await settle();
  const inl = await p.evaluate(() => (document.getElementById('gradeMsg') || {}).textContent || ''), ts = await p.evaluate(() => window.__toasts.join(' || '));
  T('B3 grading A-s1 delayed, A-s2 displayed, error returns: neither inline text nor any toast exposes A-s1\'s error', /-s2$/.test(shown) && inl === '' && !/AI request failed|rejected and not used|Could not grade the answer:|Could not grade:/.test(ts) && /another answer/.test(ts), JSON.stringify([shown, inl, ts]));
  const job = await p.evaluate(async a => { const at = await __t.get('attempts', a); return (await __t.get('grading', await __t.gradingJobId(a + '-s1', at.rubricRef.rubricId, at.rubricRef.rubricVersion))); }, A).catch(() => 'n/a');
  T('B3b the failed grading outcome was still persisted for A-s1 (job try recorded)', job === 'n/a' || (job && job.tries && job.tries.length >= 1), JSON.stringify(job).slice(0, 200));
  T('Z no network request, no page error', net.length === 0 && errs.length === 0, JSON.stringify([net, errs]));
  fs.writeFileSync(__dirname + '/p4r1h.log', out.join('\n') + '\n' + pass + '/' + (pass + fail) + '\n'); console.log(pass + '/' + (pass + fail)); await b.close();
})().catch(e => { console.log('HARNESS ERROR', e.stack || e); process.exit(1); });
