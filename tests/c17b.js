// lease and failure paths
require('./c17head')('c17b', async ({ p, T, start, play, txt, waitState, sent, jobs, att, click, idle, wait }) => {
  const lease = f => p.evaluate(async f => { const a = await __t.dsStore.get('attempts/' + __t.S.dsAtt); if (f === 'expire') a.lease.at -= 11 * 60000; if (f === 'foreign') { a.writerId = 'wother'; a.lease = { deviceId: 'dother', writerId: 'wother', at: Date.now() }; } if (f === 'foreign-old') { a.writerId = 'wother'; a.lease = { deviceId: 'dother', writerId: 'wother', at: Date.now() - 11 * 60000 }; } if (f === 'none') a.lease = null; await __t.dsStore.set('attempts/' + a.id, a); __t.render(); }, f);
  await start(); await play(7, true); await waitState('awaiting'); const a0 = await att();
  await lease('foreign'); await wait(600); await waitState('awaiting'); await click('#dsGSend'); await idle(); await wait(200);
  T('B1 a live foreign lease is refused with a retry time; nothing written, nothing sent', /another tab, device.*Try again after/.test(await txt('#dsGMsg') || '') && await sent() === 0 && (await jobs()).length === 0 && (await att()).writerId === 'wother', await txt('#dsBox'));
  await lease('foreign-old'); await wait(600); await waitState('awaiting'); await p.evaluate(() => { window.__mode = 'timeout'; }); await click('#dsGSend'); const f1 = await waitState('failed'), a1 = await att();
  T('B2 an expired foreign lease (reload case) is taken over and the request is sent', await sent() === 1 && a1.lease.writerId === a1.writerId && a1.writerId !== 'wother', a1);
  T('B3 only lease bookkeeping changed on the attempt', JSON.stringify({ ...a1, rev: 0, lease: 0, writerId: 0 }) === JSON.stringify({ ...a0, rev: 0, lease: 0, writerId: 0 }), [a0, a1]);
  T('B4 timeout: failed state with reason, one try used, next request needs confirmation', f1 && /timed out/.test(await txt('#dsGState')) && /number 2 of at most 3/.test(await txt('#dsGConfirm')) && (await jobs())[0].tries.length === 1, await txt('#dsGrade'));
  await wait(1500); T('B5 no automatic retry', await sent() === 1);
  await lease('expire'); await wait(600); await waitState('failed'); await p.evaluate(() => { window.__mode = 'bad'; }); await click('#dsGSend'); await p.waitForFunction(() => window.__sent === 2, null, { timeout: 15000 }); await idle(); await waitState('failed');
  T('B6 own expired lease renewed; invalid response explained in plain words', (await jobs())[0].tries.length === 2 && !/invalid:/.test(await txt('#dsGState')) && /structural|format|validation/.test(await txt('#dsGState')), await txt('#dsGrade'));
  await lease('none'); await wait(600); await waitState('failed'); await click('#dsGSend'); await p.waitForFunction(() => window.__sent === 3, null, { timeout: 15000 }); await idle(); await waitState('failed'); await wait(200);
  T('B7 released lease works; after three tries no further request is offered', (await jobs())[0].status === 'failed' && /All 3 tries/.test(await txt('#dsGState')) && !(await p.$('#dsGSend')), await txt('#dsGrade'));
  // in-progress attempts: renew and release
  await start(); await wait(300); const id = await p.evaluate(() => __t.S.dsAtt), r0 = await att(); await p.evaluate(id => __t.dsSt.p.leaseRenew(id), id); const r1 = await att(); T('B8 in-progress renewal still works and keeps lastActionAt', r1.rev === r0.rev + 1 && r1.lastActionAt === r0.lastActionAt && !!r1.lease, [r0, r1]);
  await click('#dsRelease'); await p.waitForFunction(() => !__t.S.dsAtt, null, { timeout: 15000 }); await wait(500); const r2 = await p.evaluate(async id => [await __t.dsStore.get('attempts/' + id), localStorage.getItem('tamp.ds.' + id)], id);
  T('B9 Release really releases the lease and the browser claim', r2[0].lease === null && r2[0].status === 'in_progress' && r2[1] === null, r2);
  await click(`.dsOpen[data-id="${id}"]`); await p.waitForSelector('#dsText:not([disabled])', { timeout: 10000 }); await p.fill('#dsText', 'Draft after release'); await wait(1500); T('B10 a released attempt can be reopened and edited', /Saved/.test(await txt('#dsSaved')) && !(await p.$('#dsConflict')), await txt('#dsBox'));
});
