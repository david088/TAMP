// C18: unrevealed interviewer messages: count, in-page warning before locking, return, intentional skip
require('./c17head')('c18a', async ({ p, T, start, play, txt, waitState, att, click, jobs, sent }) => {
  const inj = n => p.waitForFunction(n => document.querySelectorAll('.dsInj').length === n && !document.querySelector('#dsWorking'), n, { timeout: 15000 });
  const locks = async n => { for (let i = 0; i < 100; i++) { if ((await att()).locks.length === n && !(await p.$('#dsWorking'))) return; await p.waitForTimeout(100); } throw new Error('stage ' + n + ' not locked'); };
  const shot = async n => process.env.SHOT && p.screenshot({ path: process.env.SHOT + '/' + n + '.png' }), revealed = async () => (await att()).reveals.filter(e => e.k === 'injection').length, evs = async () => (await att()).reveals.length;
  const A = s => 'Learner answer for stage ' + s + ' with sufficient words.';
  /* path 1: warned, goes back, reveals, graded */
  await start(); await play(4, true); await p.waitForSelector('#dsDive'); T('1 a stage without messages shows no count or warning', !(await p.$('#dsMsgCount')) && !(await p.$('#dsUnrevealed')));
  await click('.dsDiveBtn'); await p.waitForFunction(() => /chosen/.test(document.querySelector('#dsDive').textContent) && !document.querySelector('#dsWorking')); await p.fill('#dsText', A(5)); await click('#dsLock'); await locks(5); T('2 such a stage still locks in one click', (await att()).locks.length === 5);
  await p.waitForSelector('#dsMsgCount'); T('3 stage 6 shows the number remaining', /^2 interviewer messages remaining \(0 of 2 revealed/.test(await txt('#dsMsgCount')) && /2 left/.test(await txt('#dsNext')), await txt('#dsMsgCount'));
  await p.fill('#dsText', A(6)); await p.fill('#f-s6\\.surge', '10'); await p.waitForTimeout(900); const e0 = await evs(); await click('#dsLock'); const w = await txt('.dsConfirm'); await shot('warn');
  T('4 Lock opens the in-page warning and changes nothing', /2 interviewer messages not revealed/.test(w) && /cannot be AI graded/.test(w) && (await att()).locks.length === 5 && await evs() === e0, w);
  await click('.dsAskNo'); T('5 going back closes it, keeps the answer, reveals nothing, focuses the reveal button', !(await p.$('.dsConfirm')) && await p.inputValue('#dsText') === A(6) && await p.inputValue('#f-s6\\.surge') === '10' && await evs() === e0 && await p.evaluate(() => document.activeElement.id === 'dsNext'));
  await click('#dsNext'); await inj(1); const c1 = await txt('#dsMsgCount'); await click('#dsLock'); const w1 = await txt('.dsConfirm'); await click('.dsAskNo'); T('6 one left: the count updates and the warning still appears', /^1 interviewer message remaining \(1 of 2/.test(c1) && /with 1 interviewer message not revealed/.test(w1), [c1, w1]);
  await click('#dsNext'); await inj(2); T('7 all revealed: count says so, no warning', /^All interviewer messages revealed \(2 of 2/.test(await txt('#dsMsgCount')) && !(await p.$('#dsUnrevealed')) && !(await p.$('#dsNext')) && await p.inputValue('#dsText') === A(6) && await revealed() === 2, await revealed());
  await click('#dsLock'); await locks(6); T('8 it then locks in one click with the answer', !(await p.$('.dsConfirm')) && await p.evaluate(async a => (await __t.dsStore.get('submissions/' + __t.S.dsAtt + '-s6')).payload.sections[0].text === a, A(6)));
  await p.waitForSelector('#dsMsgCount'); const c7 = await txt('#dsMsgCount'); await click('#dsNext'); await inj(1); await p.fill('#dsText', A(7)); await click('#dsLock'); await locks(7); await click('#dsSubmit');
  T('9 stage 7 counts its one message; the finished attempt can be graded', /^1 interviewer message remaining \(0 of 1/.test(c7) && await waitState('awaiting') && !!(await p.$('#dsGSend')), c7);
  /* path 2: intentional skip */
  await start(); await play(5, true); await p.waitForSelector('#dsMsgCount'); await p.fill('#dsText', A(6)); await p.fill('#f-s6\\.surge', '10'); await click('#dsLock'); await p.fill('#dsText', A(6) + ' Edited while the warning was open.'); await click('#dsLockAnyway'); await locks(6);
  T('10 intentional skip locks the newest answer and reveals nothing', await revealed() === 0 && await p.evaluate(async () => /Edited while/.test((await __t.dsStore.get('submissions/' + __t.S.dsAtt + '-s6')).payload.sections[0].text)));
  await p.waitForSelector('#dsMsgCount'); T('11 stage 7 says the attempt already cannot be graded, and why', /already cannot be AI graded.*stage 6/.test(await txt('#dsMsgCount')) && !/Reveal all of them/.test(await txt('#dsMsgCount')), await txt('#dsMsgCount')); await shot('stage7');
  await p.fill('#dsText', A(7)); await click('#dsLock'); await click('#dsLockAnyway'); await locks(7); await click('#dsSubmit'); const st = await waitState('insufficient');
  T('12 incomplete work still submits; grading rule unchanged; nothing sent', st && (await att()).status === 'submitted' && !(await p.$('#dsGSend')) && (await jobs()).length === 0 && await sent() === 0);
});
