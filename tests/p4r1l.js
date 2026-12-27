// R1 targeted: pending indicators, delayed mocked storage/transport. Synthetic only.
const { chromium } = require('playwright'), fs = require('fs');
const S0 = fs.readFileSync(__dirname + '/p4b7b.js', 'utf8'), i0 = S0.indexOf('const MOCK = `'), j0 = S0.indexOf('`;', i0) + 2, MOCK0 = (0, eval)('(' + S0.slice(i0 + 13, j0 - 1) + ')'), MOCK = MOCK0.replace("set:async o=>{", "set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));").replace("get:async()=>{const T=", "get:async()=>{await new Promise(r=>setTimeout(r,window.__dly||0));const T=").replace("set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));","set:async o=>{await new Promise(r=>setTimeout(r,window.__dly||0));if(window.__failSet!==undefined){if(window.__failSet--<=0){window.__failSet=undefined;throw new Error('disk full')}}if(window.__failMatch){const m=window.__failMatch;if(new RegExp(m.re).test(p)){if(--m.n<=0){window.__failMatch=null;throw new Error('disk full')}}}(window.__sets=window.__sets||[]).push(p);").replace("get:async()=>snap(p,L()[p])","get:async()=>{await new Promise(r=>setTimeout(r,window.__dly||0));if(window.__dlyM&&new RegExp(window.__dlyM.re).test(p)){if(window.__dlyM.skip>0){window.__dlyM.skip--}else if(window.__dlyM.n>0){window.__dlyM.n--;await new Promise(r=>setTimeout(r,window.__dlyM.ms))}}if(window.__cacheMap&&window.__cacheMap[p]!==undefined){return {metadata:{fromCache:true},exists:true,data:()=>JSON.parse(JSON.stringify(window.__cacheMap[p]))}}if(window.__swapMap&&window.__swapMap[p]){const e=window.__swapMap[p];if(e.skip>0){e.skip--}else{return snap(p,L()[e.to])}}if(window.__failGet&&new RegExp(window.__failGet.re).test(p)){if(--window.__failGet.n<=0){window.__failGet=null;}throw new Error('transient read failure')}return snap(p,L()[p])}").replace("save:async({filename,data})=>{", "save:async({filename,data})=>{await new Promise(r=>setTimeout(r,window.__dly||0));");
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
  const here = () => p.evaluate(() => ({ rec: document.getElementById('view').dataset.rec || null, eds: document.querySelectorAll('#view #f-text').length, subBtn: !!document.getElementById('bSubmit') && !document.getElementById('bSubmit').disabled, ro: !!document.getElementById('roNote'), txt: document.getElementById('view').textContent }));
  const keyOf = (kind, id) => p.evaluate(([k, id]) => Object.keys(JSON.parse(window.__rawget())).find(x => x.endsWith('/k/' + k + '/' + id)), [kind, id]);
  const nsets = () => p.evaluate(() => (window.__sets || []).length);
  const [A, B, C] = await mk(3);
  // ===== QA reproduction: A is submitted in storage; every attempt read is served from cache with the stale in_progress record
  await p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, A); await wait(800); const base = await here();
  const kA = await keyOf('attempts', A), staleA = await p.evaluate(async a => JSON.parse(JSON.stringify(await __t.get('attempts', a))), A);
  await p.evaluate(async a => { const r = await __t.get('attempts', a); r.status = 'submitted'; await __t.put('attempts', r); }, A);
  await p.evaluate(([k, v]) => { window.__cacheMap = { [k]: v }; }, [kA, staleA]);
  const w0 = await nsets();
  await p.evaluate(() => { const ta = document.getElementById('f-text'); ta.value = 'EDIT-AFTER-SUBMITTED ' + 'e'.repeat(30); ta.dispatchEvent(new Event('input')); }); await wait(1600);
  const w1 = await nsets(); const dr = await p.evaluate(async a => { const d = await __t.get('drafts', a); return d ? d.text : null; }, A);
  T('R1-C2a draft saving with every attempt read cache-served (stale in_progress) writes nothing (strict read fails closed)', base.eds === 1 && w1 === w0 && !/EDIT-AFTER/.test(dr || ''), JSON.stringify([base.eds, w0, w1, dr]));
  let allRO = true, anyEd = false; const probes = [];
  for (let i = 0; i < 6; i++) { await p.evaluate(a => { __t.S.active = a; __t.setPage('attempt'); }, A); await wait(2300); const h = await here(); probes.push([h.ro, h.eds, h.subBtn]); if (!h.ro) allRO = false; if (h.eds || h.subBtn) anyEd = true; }
  T('R1-C2b six consecutive opens of A while reads stay cached: always read-only note, never an editor or enabled Submit', allRO && !anyEd, JSON.stringify(probes));
  const subKey = await p.evaluate(async a => { try { const r = await __t.submit(a, { answer: 'late ' + 'x'.repeat(60), code: '', execution: { provenance: 'absent' } }); return JSON.stringify(r); } catch (e) { return 'threw:' + e.message; } }, A); const w2 = await nsets();
  T('R1-C2c submit() under cache-served status refuses and writes nothing', /threw:.*not authoritative/.test(subKey) && w2 === w1, JSON.stringify([subKey, w1, w2]));
  // uncached but persisted submitted: handler rejects independently
  await p.evaluate(() => { window.__cacheMap = null; }); await wait(100);
  const after = await p.evaluate(async a => { __t.S.active = a; __t.setPage('attempt'); await new Promise(r => setTimeout(r, 900)); return { eds: document.querySelectorAll('#view #f-text').length, sa: !!document.querySelector('#subAnswer') || /submitted/i.test(document.getElementById('view').textContent) }; }, A);
  T('R1-C2d once reads are authoritative again the persisted submitted lifecycle is shown read-only', after.eds === 0, JSON.stringify(after));
  // ===== wrong-record reread: final lifecycle reread returns B's record while opening C
  const kC = await keyOf('attempts', C), kB = await keyOf('attempts', B);
  await p.evaluate(([kC, kB]) => { window.__swapMap = { [kC]: { to: kB, skip: 1 } }; }, [kC, kB]);
  await p.evaluate(c => { __t.S.active = c; __t.setPage('attempt'); }, C); await wait(1200); const sw = await here();
  T('R1-C2e the final lifecycle reread returning another attempt\'s record is rejected: read-only, no editor, identity named', sw.ro && sw.eds === 0 && /different attempt/.test(sw.txt), JSON.stringify([sw.ro, sw.eds, sw.txt.slice(0, 180)]));
  await p.evaluate(([kC, kB]) => { window.__swapMap = { [kC]: { to: kB, skip: 0 } }; }, [kC, kB]);
  await p.evaluate(c => { __t.S.active = c; __t.setPage('attempt'); }, C); await wait(1000); const sw0 = await here();
  T('R1-C2f the first lifecycle read returning another attempt\'s record is rejected too', sw0.ro && sw0.eds === 0, JSON.stringify([sw0.ro, sw0.eds]));
  await p.evaluate(() => { window.__swapMap = null; });
  await p.evaluate(c => { __t.S.active = c; __t.setPage('attempt'); }, C); await wait(900); const ok = await here();
  T('R1-C2g control: with authoritative, correctly-identified reads the attempt is editable', ok.eds === 1 && !ok.ro, JSON.stringify([ok.eds, ok.ro]));
  T('Z no network request, no page error', net.length === 0 && errs.length === 0, JSON.stringify([net, errs]));
  fs.writeFileSync(__dirname + '/p4r1l.log', out.join('\n') + '\n' + pass + '/' + (pass + fail) + '\n'); console.log(pass + '/' + (pass + fail)); await b.close();
})().catch(e => { console.log('HARNESS ERROR', e.stack || e); process.exit(1); });
