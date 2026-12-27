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
  const openAtt = async id => { await p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, id); await wait(700); };
  const draftOf = id => p.evaluate(async id => { const d = await __t.get('drafts', id); return d ? (d.text || '') : null; }, id);
  const typeB = txt => p.evaluate(txt => { const ta = document.querySelector('#view textarea:not(#f-code)') || document.getElementById('f-text'); ta.value = txt; ta.dispatchEvent(new Event('input')); }, txt);
  const content = { answer: 'A answer ' + 'a'.repeat(60), code: '', execution: { provenance: 'absent' } };
  // 1) reproduction: A retires (submitted, refresh fails) before B's autosave fires
  const [A, B, C, D] = await mk(4); await openAtt(B); await typeB('B-ANSWER-1 ' + 'b'.repeat(40));
  await p.evaluate(() => { window.__mq = window.__mq || { gets: 0, log: [] }; window.__mq.failAt = window.__mq.gets + 1; });
  const rA = await p.evaluate(async a => { try { return await __t.submit(a, { answer: 'A answer ' + 'a'.repeat(60), code: '', execution: { provenance: 'absent' } }); } catch (e) { return 'threw:' + e.message; } }, A);
  await wait(1800); await settle(); const dB = await draftOf(B); await go('today'); await openAtt(B); const reB = await p.evaluate(() => (document.getElementById('f-text') || {}).value);
  T('B2-5 A retires (submitted, refresh fails) before B\'s autosave fires: B\'s pending autosave still runs; its answer survives reopening', /B-ANSWER-1/.test(dB || '') && /B-ANSWER-1/.test(reB || '') && (await kk('submissions')).some(k => k.includes(A)), JSON.stringify([rA, dB, reB]));
  // 2) control: autosave completes before A's retirement
  await openAtt(C); await typeB('C-ANSWER ' + 'c'.repeat(40)); await wait(1500); const dC = await draftOf(C);
  T('B2-6 control: autosave completing before another attempt retires persists as before', /C-ANSWER/.test(dC || ''), dC);
  // 3) the retiring attempt's own pending autosave is cancelled and writes nothing after retirement
  await openAtt(D); await typeB('D-LATE ' + 'd'.repeat(40)); const wD0 = await p.evaluate(() => (window.__sets || []).filter(s => /drafts\/.*/.test(s)).length);
  await p.evaluate(async d => { await __t.submit(d, { answer: 'D answer ' + 'd'.repeat(60), code: '', execution: { provenance: 'absent' } }).catch(() => { }); }, D); await wait(1500);
  const wD1 = await p.evaluate(() => (window.__sets || []).filter(s => /drafts\/.*/.test(s)).length), dD = await draftOf(D);
  T('B2-7 the retiring attempt\'s own pending autosave is cancelled (no draft write after commitment)', wD1 === wD0 && !/D-LATE/.test(dD || ''), JSON.stringify([wD0, wD1, dD]));
  T('Z no network request, no page error', net.length === 0 && errs.length === 0, JSON.stringify([net, errs]));
  fs.writeFileSync(__dirname + '/p4r1i.log', out.join('\n') + '\n' + pass + '/' + (pass + fail) + '\n'); console.log(pass + '/' + (pass + fail)); await b.close();
})().catch(e => { console.log('HARNESS ERROR', e.stack || e); process.exit(1); });
