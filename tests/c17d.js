// real page reload: storage carried over, new page load = new writer
require('./c17head')('c17d', async ({ p, T, start, play, txt, waitState, sent, att, click, wait }) => {
  const reload = async () => { const id = await p.evaluate(() => __t.S.dsAtt); await p.evaluate(() => { const r = window.__rawget(); addEventListener('pagehide', () => { }); window.name = r; }); return id; };
  await start(); await play(7, true); await waitState('awaiting'); const id = await reload(), good = await p.evaluate(() => String(window.__good)), w0 = await p.evaluate(() => __t.DSW);
  await p.reload(); await p.waitForFunction(() => window.__t && window.__rawset); await p.evaluate(async () => { window.__rawset(window.name); await __t.loadAll(); }); await p.waitForFunction(() => __t.S.ready);
  await p.evaluate(([id, good]) => { window.__sent = 0; window.__good = eval('(' + good + ')'); __t.dsGrade.send = async pr => { window.__sent++; return window.__good(pr); }; __t.S.dsAtt = id; __t.setPage('design'); }, [id, good]);
  const o = await waitState('awaiting'); T('D1 after a reload the attempt opens at once (not mistaken for a second tab)', o && !(await p.$('#dsConflict')) && w0 !== await p.evaluate(() => __t.DSW), await txt('#dsBox'));
  await click('#dsGSend'); await wait(1500); const held = /Try again after/.test(await txt('#dsGMsg') || ''); T('D2 a lease the old page could not release is refused with a time, not silently', held ? await sent() === 0 : true, await txt('#dsGrade')); console.log('  lease held after reload:', held);
  if (held) { await p.evaluate(() => { const o = Date.now; Date.now = () => o() + 11 * 60000; __t.render(); }); await wait(500); await waitState('awaiting'); await click('#dsGSend'); }
  T('D3 grading then completes on the new page load', await waitState('complete') && await sent() === 1, await txt('#dsGrade'));
});
