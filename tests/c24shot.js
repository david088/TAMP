// C24 screenshots in real Chromium. OUT = data folder with s23.json, SHOT = output folder. ARGS: W, THEME, PAGES
const fs = require('fs'), W = +(process.env.W || 1440), TH = process.env.THEME || 'light';
require('./c17head')('c24shot-' + W + TH, async ({ p, T }) => {
  await p.setViewportSize({ width: W, height: W < 800 ? 844 : 900 }); await p.emulateMedia({ colorScheme: TH });
  await p.evaluate(async x => { window.__rawset(x); await __t.loadAll(); __t.render(); }, fs.readFileSync(process.env.OUT + '/s23.json', 'utf8'));
  const go = (a, b) => p.evaluate(([a, b]) => __t.setPage(a, b), [a, b]), L = { today: ['today'], road: ['roadmap'], map: ['roadmap'], sd: ['cat', 'System Design'], sys: ['systems'], all: ['all'], topic: ['topic', 'monotonic-stack'], win: ['topic', 'sliding-window'], worked: ['topic', 'sd-scenario-url-shortener'], conn: ['connections', 'hash-map'], check: ['check'], done: ['check'], math: ['topic', 'math-matrix'], practice: ['practice'], interviews: ['interviews'], history: ['history'], queue: ['queue'], library: ['library'], data: ['data'], design: ['design'] };
  L.review = ['review', await p.evaluate(() => __t.S.reviews ? [...(__t.S.reviews.values ? __t.S.reviews.values() : __t.S.reviews)][0].id : '')]; L.attempt = L.practice;
  for (const k of (process.env.PAGES || Object.keys(L).join()).split(',')) {
    if (k === 'check' || k === 'done') { await p.evaluate(async () => { const n = __t.S.tree.nodes.find(n => n.id === 'sliding-window'); await __t.openCheck(n.checkIds[0], n.id); }); await p.waitForSelector('.opt'); if (k === 'done') { await p.click('.opt'); await p.waitForSelector('#chkResult'); } } else await go(...L[k]);
    if (k === 'attempt') { await p.locator('.actrow button').first().click(); await p.waitForSelector('#f-code'); }
    if (k === 'map') { await p.click('#bFullMap'); if (W > 720) await p.click('[data-map-node=hash-map]'); } await p.waitForTimeout(250);
    await p.screenshot({ path: `${process.env.SHOT}/${k}-${W}-${TH}.png`, fullPage: k !== 'map' });
    const o = await p.evaluate(() => { const d = document.documentElement, w = d.clientWidth; return { over: d.scrollWidth - w, bad: [...document.querySelectorAll('#view *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > w + 1 && !e.closest('.map-viewport,.table-wrap,.tscroll,pre,.area-overview-wrap,.sr'); }).slice(0, 3).map(e => e.className + '|' + e.tagName) }; }); T(k + ' fits ' + W, o.over <= 0 && !o.bad.length, o);
  }
});
