// C32: the collapsible sidebar. Simulated storage only. Usage: TAMP_DIST=<build> [SHOT=<dir>] node tests/c32.js
require('./c17head')('c32', async ({ p, T }) => {
  const st = () => p.evaluate(() => { const r = e => { const b = document.querySelector(e).getBoundingClientRect(); return b.width ? [b.left, b.right, b.top, b.bottom].map(Math.round) : null; }; return { rail: r('.rail'), hide: r('#railHide'), show: r('#railShow'), brand: r('.mark'), ctx: r('#context'), main: r('.main'), menu: r('#menu'), over: document.documentElement.scrollWidth > innerWidth, foc: document.activeElement.id || document.activeElement.className }; });
  const go = x => p.evaluate(x => __t.setPage(...x), x), shot = n => process.env.SHOT ? p.screenshot({ path: process.env.SHOT + '/' + n + '.png' }) : 0, mid = r => (r[2] + r[3]) / 2;
  await p.setViewportSize({ width: 1280, height: 800 }); await go(['roadmap']); let a = await st(); await shot('open');
  T('1 open: the button is on the title line, at the right edge of the sidebar', a.hide && !a.show && Math.abs(mid(a.hide) - mid(a.brand)) <= 1 && a.rail[1] - a.hide[1] <= 20 && a.hide[0] > a.brand[1], a);
  const before = await p.evaluate(() => window.__rawget()); await p.click('#railHide'); a = await st(); await shot('closed');
  T('2 collapsed: sidebar gone, page uses the full width, no sideways scroll', !a.rail && a.main[0] === 0 && a.main[1] >= 1260 && !a.over, a);
  T('3 collapsed: the button is leftmost, with a small space before the title, same line', a.show && a.show[0] <= 16 && a.ctx[0] - a.show[1] > 0 && a.ctx[0] - a.show[1] <= 12 && Math.abs(mid(a.show) - mid(a.ctx)) <= 1, a);
  T('4 the button keeps the keyboard focus', a.foc === 'railShow', a.foc);
  for (const x of [['today'], ['cat', 'Algorithms'], ['connections'], ['practice'], ['data']]) await go(x); await p.keyboard.press('Escape'); await p.mouse.move(2, 400); await p.mouse.click(700, 790); await p.setViewportSize({ width: 1000, height: 700 }); a = await st();
  T('5 moving between pages, Escape, hovering, clicking and resizing do not open it', !a.rail && !!a.show && !a.over, a);
  await p.setViewportSize({ width: 390, height: 844 }); a = await st(); T('6 phone: the usual Menu button, no collapse button', !!a.menu && !a.show && !a.rail, a);
  await p.click('#menu'); a = await st(); T('7 phone: the menu still opens and takes focus, without a collapse button', !!a.rail && !a.hide && /navrow/.test(a.foc), a); await p.keyboard.press('Escape');
  await p.setViewportSize({ width: 1280, height: 800 }); a = await st(); T('8 back at desktop width it is still collapsed', !a.rail && !!a.show, a);
  T('9 no learning record was written', before === await p.evaluate(() => window.__rawget()));
  await p.reload(); await p.waitForFunction(() => window.__t && __t.S.ready); a = await st(); T('10 it stays collapsed after a reload', !a.rail && !!a.show, a);
  await p.focus('#railShow'); await p.keyboard.press('Enter'); a = await st(); T('11 pressing the button opens it again', !!a.rail && !!a.hide && !a.show && a.foc === 'railHide', a);
  await p.reload(); await p.waitForFunction(() => window.__t && __t.S.ready); a = await st(); T('12 and it stays open after a reload', !!a.rail, a);
  await p.evaluate(() => { document.documentElement.dataset.uiTheme = 'dark'; }); await p.click('#railHide'); await shot('dark');
});
