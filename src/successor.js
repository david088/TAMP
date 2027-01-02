/* ===== LD-R7A: curriculum 1.33.0. The 1.32.0 validator (DD.vTree14) is unchanged; 1.33.0 is checked separately against the validated 1.32.0 pair and the authorized change list. Pure functions, no reads or writes. */
const SUCC = (() => {
  const isObj = o => !!o && typeof o === 'object' && !Array.isArray(o), LISTS = ['resources', 'checkIds', 'drillIds'];
  const same = (a, b, canon) => canon(a) === canon(b);
  /* deps: {canon, vTree}. prev = the 1.32.0 tree, already accepted by its own validator. Everything not on the change list must be identical. */
  function vTree33(t, prev, ch, ids, vocab, deps) {
    if (!isObj(t)) return ['tree is not an object'];
    if (t.requiresContract !== ch.contract) return [`tree ${ch.treeTo} must carry requiresContract "${ch.contract}"`];
    if (t.treeVersion !== ch.treeTo) return [`expected tree ${ch.treeTo}, got ${t.treeVersion}`];
    if (!isObj(prev) || prev.treeVersion !== ch.treeFrom || prev.requiresContract !== ch.contract) return [`tree ${ch.treeTo} needs the ${ch.treeFrom} baseline`];
    const { requiresContract, ...rest } = t, e = deps.vTree(rest, ids, vocab); if (e.length) return e;
    const by = new Map(ch.nodeChanges.map(c => [c.id, c])), want = prev.nodes.map(o => { const c = by.get(o.id); if (!c) return o; if (c.created) { e.push(o.id + ': listed as new but already exists'); return o; }
      const n = { ...o, cheatSheetId: c.sheetAfter }; if (o.cheatSheetId !== c.sheetBefore) e.push(o.id + ': primary sheet of the baseline differs');
      for (const k of Object.keys(c.append)) if (!LISTS.includes(k)) e.push(`${o.id}: ${k} may not be appended`); else n[k] = [...o[k], ...c.append[k]];
      return n; });
    for (const c of ch.nodeChanges) if (c.created) want.push(c.created); else if (!prev.nodes.some(o => o.id === c.id)) e.push(c.id + ': changed node is not in the baseline');
    if (want.map(n => n.id).join() !== t.nodes.map(n => n.id).join()) e.push('the topic list differs from the authorized list');
    const got = new Map(t.nodes.map(n => [n.id, n])); for (const n of want) if (got.has(n.id) && !same(n, got.get(n.id), deps.canon)) e.push(n.id + ': differs from the authorized change');
    for (const n of t.nodes) for (const k of LISTS) if (new Set(n[k]).size !== n[k].length) e.push(`${n.id}: duplicate entry in ${k}`);
    return e;
  }
  /* deps: {canon, validateNavMap} */
  function vNav33(m, prev, ch, tree, deps) {
    if (!isObj(m) || !isObj(m.categories)) return ['navigation map is missing'];
    if (m.requiresContract !== ch.contract) return [`navigation map ${ch.treeTo} lacks the ${ch.contract} marker`];
    if (m.treeVersion !== ch.treeTo || !isObj(prev) || prev.treeVersion !== ch.treeFrom) return ['navigation map version does not match its tree or baseline'];
    const e = [...deps.validateNavMap(m, tree).errors], want = {}; for (const [k, v] of Object.entries(prev.categories)) want[k] = [...v, ...(ch.navigationAppend[k] || [])];
    if (!same({ ...prev, treeVersion: ch.treeTo, categories: want }, m, deps.canon)) e.push('navigation map differs from the authorized change');
    return e;
  }
  /* ---------- SD release 1: curriculum 1.34.0. A separate validator; vTree33 and vNav33 are unchanged and still allow additions only. The one topic, the one retirement and the version step are written here, so a different change list is refused whatever it says. ---------- */
  const R34 = { contract: '1.4.0', from: '1.33.0', to: '1.34.0', node: 'sd-caching', sheet: 'sheet-sdf-cache-guide', retired: ['check-sd-23', 'check-sd-24', 'check-sd-25'] }, PARTS34 = ['resources', 'checkIds'];
  const only = (o, ks) => isObj(o) && Object.keys(o).sort().join() === [...ks].sort().join(), refs = a => Array.isArray(a) && a.every(x => typeof x === 'string' && x) && new Set(a).size === a.length;
  function change34Errors(ch, prev, canon) {
    if (!only(ch, ['contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges'])) return ['the change list has missing or unexpected fields'];
    if (ch.contract !== R34.contract || ch.treeFrom !== R34.from || ch.treeTo !== R34.to) return ['the change list is for another version'];
    if (!only(ch.navigationAppend, [])) return ['the change list may not change the navigation map'];
    if (!Array.isArray(ch.nodeChanges) || ch.nodeChanges.length !== 1) return ['the change list must change exactly one topic'];
    const c = ch.nodeChanges[0]; if (!only(c, ['id', 'before', 'after', 'added', 'retiredFromTopic', 'sheetBefore', 'sheetAfter'])) return ['the topic change has missing or unexpected fields'];
    if (c.id !== R34.node) return [`only ${R34.node} may change`];
    if (![c.before, c.after, c.added].every(o => only(o, PARTS34) && PARTS34.every(k => refs(o[k]))) || !only(c.retiredFromTopic, ['checkIds']) || !refs(c.retiredFromTopic.checkIds)) return ['the topic change is malformed'];
    const o = isObj(prev) && Array.isArray(prev.nodes) ? prev.nodes.find(n => n.id === c.id) : null; if (!o) return [c.id + ' is not in the baseline'];
    const e = []; if (c.sheetBefore !== R34.sheet || c.sheetAfter !== R34.sheet || o.cheatSheetId !== R34.sheet) e.push('the primary sheet may not change');
    for (const k of PARTS34) { if (!same(o[k], c.before[k], canon)) e.push(`${c.id}: ${k} of the baseline differ`);
      if (!same(c.after[k].filter(x => !c.before[k].includes(x)), c.added[k], canon)) e.push(`${c.id}: the added ${k} are not listed correctly`);
      if (!same(c.before[k].filter(x => !c.after[k].includes(x)), k === 'checkIds' ? R34.retired : [], canon)) e.push(`${c.id}: ${k} may retire only ${R34.retired.join(', ')}`); }
    if (!same(c.retiredFromTopic.checkIds, R34.retired, canon)) e.push('the retired checks differ'); return e;
  }
  /* prev = the 1.33.0 tree, already accepted by its own chain. The whole tree must equal the baseline with this one change. */
  function vTree34(t, prev, ch, ids, vocab, deps) {
    if (!isObj(t) || !Array.isArray(t.nodes)) return ['tree is not an object'];
    if (t.requiresContract !== R34.contract) return [`tree ${R34.to} must carry requiresContract "${R34.contract}"`];
    if (t.treeVersion !== R34.to) return [`expected tree ${R34.to}, got ${t.treeVersion}`];
    if (!isObj(prev) || prev.treeVersion !== R34.from || prev.requiresContract !== R34.contract) return [`tree ${R34.to} needs the ${R34.from} baseline`];
    const ce = change34Errors(ch, prev, deps.canon); if (ce.length) return ce;
    const { requiresContract, ...rest } = t, e = deps.vTree(rest, ids, vocab); if (e.length) return e;
    const c = ch.nodeChanges[0], want = { ...prev, treeVersion: R34.to, nodes: prev.nodes.map(n => n.id === c.id ? { ...n, resources: c.after.resources, checkIds: c.after.checkIds } : n) };
    if (same(want, t, deps.canon)) return [];
    if (want.nodes.map(n => n.id).join() !== t.nodes.map(n => n.id).join()) e.push('the topic list differs from the authorized list');
    const got = new Map(t.nodes.map(n => [n.id, n])); for (const n of want.nodes) if (got.has(n.id) && !same(n, got.get(n.id), deps.canon)) e.push(n.id + ': differs from the authorized change');
    return e.length ? e : ['the tree differs from the authorized change'];
  }
  function vNav34(m, prev, tree, deps) {
    if (!isObj(m) || !isObj(m.categories)) return ['navigation map is missing'];
    if (m.requiresContract !== R34.contract) return [`navigation map ${R34.to} lacks the ${R34.contract} marker`];
    if (m.treeVersion !== R34.to || !isObj(tree) || tree.treeVersion !== R34.to || !isObj(prev) || prev.treeVersion !== R34.from) return ['navigation map version does not match its tree or baseline'];
    const e = [...deps.validateNavMap(m, tree).errors]; if (!same({ ...prev, treeVersion: R34.to }, m, deps.canon)) e.push('navigation map differs from the authorized change');
    return e;
  }
  /* ---------- SD release 2 (A1): curriculum 1.35.0. Its own validator; the earlier ones are unchanged. It accepts exactly six additions, written here: each is the last resource of its topic, and the topic keeps its main sheet. ---------- */
  const EST = 'sheet-sdf-estimation-reference', RD = 'sheet-sdf-scaling-reads', WR = 'sheet-sdf-scaling-writes';
  const R35 = { contract: '1.4.0', from: '1.34.0', to: '1.35.0', add: [['sd-estimation', 'sheet-sdf-math', EST], ['sd-replication', 'sheet-sdf-replica-guide', RD], ['sd-caching', 'sheet-sdf-cache-guide', RD], ['sd-storage-indexing', 'sheet-sdf-engine-guide', RD], ['sd-partitioning', 'sheet-sdf-partition-guide', WR], ['sd-retries-backpressure', 'sheet-sdf-recovery-guide', WR]] };
  function change35Errors(ch, prev, canon) {
    if (!only(ch, ['contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges'])) return ['the change list has missing or unexpected fields'];
    if (ch.contract !== R35.contract || ch.treeFrom !== R35.from || ch.treeTo !== R35.to) return ['the change list is for another version'];
    if (!only(ch.navigationAppend, [])) return ['the change list may not change the navigation map'];
    if (!same(ch.nodeChanges, R35.add.map(([id, sheet, r]) => ({ id, sheetBefore: sheet, sheetAfter: sheet, append: { resources: [r] } })), canon)) return ['the change list differs from the six approved additions'];
    const e = [], at = new Map(isObj(prev) && Array.isArray(prev.nodes) ? prev.nodes.map(n => [n.id, n]) : []);
    for (const [id, sheet, r] of R35.add) { const o = at.get(id); if (!o) e.push(id + ' is not in the baseline'); else { if (o.cheatSheetId !== sheet) e.push(id + ': the main sheet of the baseline differs'); if (o.resources.includes(r)) e.push(`${id}: ${r} is already listed`); } }
    return e;
  }
  /* prev = the 1.34.0 tree, already accepted by its own chain. The whole tree must equal it with these six additions. */
  function vTree35(t, prev, ch, ids, vocab, deps) {
    if (!isObj(t) || !Array.isArray(t.nodes)) return ['tree is not an object'];
    if (t.requiresContract !== R35.contract) return [`tree ${R35.to} must carry requiresContract "${R35.contract}"`];
    if (t.treeVersion !== R35.to) return [`expected tree ${R35.to}, got ${t.treeVersion}`];
    if (!isObj(prev) || prev.treeVersion !== R35.from || prev.requiresContract !== R35.contract) return [`tree ${R35.to} needs the ${R35.from} baseline`];
    const ce = change35Errors(ch, prev, deps.canon); if (ce.length) return ce;
    const { requiresContract, ...rest } = t, e = deps.vTree(rest, ids, vocab); if (e.length) return e;
    const add = new Map(R35.add.map(([id, , r]) => [id, r])), want = { ...prev, treeVersion: R35.to, nodes: prev.nodes.map(n => add.has(n.id) ? { ...n, resources: [...n.resources, add.get(n.id)] } : n) };
    if (same(want, t, deps.canon)) return [];
    if (want.nodes.map(n => n.id).join() !== t.nodes.map(n => n.id).join()) e.push('the topic list differs from the authorized list');
    const got = new Map(t.nodes.map(n => [n.id, n])); for (const n of want.nodes) if (got.has(n.id) && !same(n, got.get(n.id), deps.canon)) e.push(n.id + ': differs from the authorized change');
    return e.length ? e : ['the tree differs from the authorized change'];
  }
  function vNav35(m, prev, tree, deps) {
    if (!isObj(m) || !isObj(m.categories)) return ['navigation map is missing'];
    if (m.requiresContract !== R35.contract) return [`navigation map ${R35.to} lacks the ${R35.contract} marker`];
    if (m.treeVersion !== R35.to || !isObj(tree) || tree.treeVersion !== R35.to || !isObj(prev) || prev.treeVersion !== R35.from) return ['navigation map version does not match its tree or baseline'];
    const e = [...deps.validateNavMap(m, tree).errors]; if (!same({ ...prev, treeVersion: R35.to }, m, deps.canon)) e.push('navigation map differs from the authorized change');
    return e;
  }
  /* ---------- CP4 (stacks and queues): curriculum 1.36.0. Its own validator; the earlier ones are unchanged. Exactly two topics change: the lists below are added at the end, in this order, and the main sheet of both becomes sheet-stack-choose while sheet-deque stays as an ordinary sheet. ---------- */
  const R36 = { contract: '1.4.0', from: '1.35.0', to: '1.36.0', sheetBefore: 'sheet-deque', sheetAfter: 'sheet-stack-choose', add: [
    ['stack', { resources: ['card-stack-state', 'card-stack-eval', 'card-stack-nested', 'sheet-deque'], checkIds: ['check-stack-05', 'check-stack-06', 'check-stack-07', 'check-stack-08', 'check-stack-09'], drillIds: ['java-36a-peak', 'java-36a-minutes'] }],
    ['queue', { resources: ['card-queue-ring', 'sheet-deque'], checkIds: ['check-queue-05', 'check-queue-06', 'check-queue-07'], drillIds: ['java-36b-line'] }]] };
  function change36Errors(ch, prev, canon) {
    if (!only(ch, ['contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges'])) return ['the change list has missing or unexpected fields'];
    if (ch.contract !== R36.contract || ch.treeFrom !== R36.from || ch.treeTo !== R36.to) return ['the change list is for another version'];
    if (!only(ch.navigationAppend, [])) return ['the change list may not change the navigation map'];
    if (!same(ch.nodeChanges, R36.add.map(([id, append]) => ({ id, append, sheetBefore: R36.sheetBefore, sheetAfter: R36.sheetAfter })), canon)) return ['the change list differs from the two approved topic changes'];
    const e = [], at = new Map(isObj(prev) && Array.isArray(prev.nodes) ? prev.nodes.map(n => [n.id, n]) : []);
    for (const [id, append] of R36.add) { const o = at.get(id); if (!o) { e.push(id + ' is not in the baseline'); continue; } if (o.cheatSheetId !== R36.sheetBefore) e.push(id + ': the main sheet of the baseline differs'); for (const k of Object.keys(append)) for (const r of append[k]) if (o[k].includes(r)) e.push(`${id}: ${r} is already listed`); }
    return e;
  }
  /* prev = the 1.35.0 tree, already accepted by its own chain. The whole tree must equal it with these two topic changes. */
  function vTree36(t, prev, ch, ids, vocab, deps) {
    if (!isObj(t) || !Array.isArray(t.nodes)) return ['tree is not an object'];
    if (t.requiresContract !== R36.contract) return [`tree ${R36.to} must carry requiresContract "${R36.contract}"`];
    if (t.treeVersion !== R36.to) return [`expected tree ${R36.to}, got ${t.treeVersion}`];
    if (!isObj(prev) || prev.treeVersion !== R36.from || prev.requiresContract !== R36.contract) return [`tree ${R36.to} needs the ${R36.from} baseline`];
    const ce = change36Errors(ch, prev, deps.canon); if (ce.length) return ce;
    const { requiresContract, ...rest } = t, e = deps.vTree(rest, ids, vocab); if (e.length) return e;
    const add = new Map(R36.add), grow = (n, a) => ({ ...n, cheatSheetId: R36.sheetAfter, ...Object.fromEntries(Object.keys(a).map(k => [k, [...n[k], ...a[k]]])) }), want = { ...prev, treeVersion: R36.to, nodes: prev.nodes.map(n => add.has(n.id) ? grow(n, add.get(n.id)) : n) };
    if (same(want, t, deps.canon)) return [];
    if (want.nodes.map(n => n.id).join() !== t.nodes.map(n => n.id).join()) e.push('the topic list differs from the authorized list');
    const got = new Map(t.nodes.map(n => [n.id, n])); for (const n of want.nodes) if (got.has(n.id) && !same(n, got.get(n.id), deps.canon)) e.push(n.id + ': differs from the authorized change');
    return e.length ? e : ['the tree differs from the authorized change'];
  }
  function vNav36(m, prev, tree, deps) {
    if (!isObj(m) || !isObj(m.categories)) return ['navigation map is missing'];
    if (m.requiresContract !== R36.contract) return [`navigation map ${R36.to} lacks the ${R36.contract} marker`];
    if (m.treeVersion !== R36.to || !isObj(tree) || tree.treeVersion !== R36.to || !isObj(prev) || prev.treeVersion !== R36.from) return ['navigation map version does not match its tree or baseline'];
    const e = [...deps.validateNavMap(m, tree).errors]; if (!same({ ...prev, treeVersion: R36.to }, m, deps.canon)) e.push('navigation map differs from the authorized change');
    return e;
  }
  /* ---------- SD release 3 (interview start): curriculum 1.37.0. Its own validator; the earlier ones are unchanged. Exactly three topics change. For each: what is put before the earlier resources, what is put after them, and the whole new list of checks where it changes. Main sheets stay. The approved hashes are written here too, so a change list, tree, map or pack that was altered together with its own hashes is still refused. ---------- */
  const R37 = { contract: '1.4.0', from: '1.36.0', to: '1.37.0', nodes: [
    { id: 'sd-framework', sheet: 'sheet-sdf-guide', lead: ['card-sdf-interview-start', 'card-sdf-interview-steps', 'card-sdf-interview-choose'], tail: ['sheet-sdf-interview-practice', 'resource-sdf-prep-amazon', 'resource-sdf-hi-delivery'] },
    { id: 'sd-request-path', sheet: 'sheet-sdf-path', lead: ['card-sdf-path-start', 'card-sdf-path-failures', 'card-sdf-path-data'], tail: ['sheet-sdf-path-practice', 'resource-sdf-hi-networking', 'resource-sdf-hi-modeling'] },
    { id: 'sd-estimation', sheet: 'sheet-sdf-math', lead: ['card-sdf-estimate-start', 'card-sdf-demand'], tail: ['sheet-sdf-estimate-practice', 'resource-sdf-hi-numbers'],
      was: ['check-sd-05', 'check-sd-06', 'check-sd-07', 'check-sd-08', 'check-sd-09', 'check-sd-10', 'check-sd-11'], now: ['check-sd-206', 'check-sd-207', 'check-sd-07', 'check-sd-208', 'check-sd-209', 'check-sd-210', 'check-sd-211'] }],
    hashes: { change: '08777114e09fa7df574a013e5bfb183eabe6e2190a40799ed7096fe1e3df61ea', tree: '6fd32bbf338affcf74a90f49d8c169724bfa26c110a495909c4c951411616c6b', navmap: '1127fe9239af7ae1195caf1a9a3a4c2b51a17fca8efde257c769cc5d90de5d5c' },
    packs: [['java-foundations', '1.37.0', 'd904cef85589b6a2316b6d71c15877bc41b6474310f84e9c561cc2b83a22d463'], ['java-recall', '1.35.0', '3286188c139f654183ab835436d1ecd8df825cd33f2678e10f6ef7d5e4af785b'], ['java-structures-guided', '1.21.0', '6605fe5874b196acdf5c4f62be78dccace0e8647e679dfd8de10204a454d00a0']] };
  const grow37 = (n, c) => ({ ...n, resources: [...c.lead, ...n.resources, ...c.tail], checkIds: c.now || n.checkIds });
  /* The approved change list, built from the baseline topic and the lists above. */
  function change37Errors(ch, prev, canon) {
    if (!only(ch, ['contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges'])) return ['the change list has missing or unexpected fields'];
    if (ch.contract !== R37.contract || ch.treeFrom !== R37.from || ch.treeTo !== R37.to) return ['the change list is for another version'];
    if (!only(ch.navigationAppend, [])) return ['the change list may not change the navigation map'];
    const e = [], at = new Map(isObj(prev) && Array.isArray(prev.nodes) ? prev.nodes.map(n => [n.id, n]) : []), want = [], parts = n => ({ resources: n.resources, checkIds: n.checkIds });
    for (const c of R37.nodes) { const o = at.get(c.id); if (!o) { e.push(c.id + ' is not in the baseline'); continue; } if (o.cheatSheetId !== c.sheet) e.push(c.id + ': the main sheet of the baseline differs'); if (c.was && !same(o.checkIds, c.was, canon)) e.push(c.id + ': the checks of the baseline differ');
      for (const r of [...c.lead, ...c.tail]) if (o.resources.includes(r)) e.push(`${c.id}: ${r} is already listed`);
      const a = grow37(o, c); want.push({ id: c.id, before: parts(o), after: parts(a), added: { resources: [...c.lead, ...c.tail], checkIds: a.checkIds.filter(x => !o.checkIds.includes(x)) }, retiredFromTopic: { checkIds: o.checkIds.filter(x => !a.checkIds.includes(x)) }, sheetBefore: c.sheet, sheetAfter: c.sheet }); }
    return e.length ? e : same(ch.nodeChanges, want, canon) ? [] : ['the change list differs from the three approved topic changes'];
  }
  /* prev = the 1.36.0 tree, already accepted by its own chain. The whole tree must equal it with these three topic changes. */
  function vTree37(t, prev, ch, ids, vocab, deps) {
    if (!isObj(t) || !Array.isArray(t.nodes)) return ['tree is not an object'];
    if (t.requiresContract !== R37.contract) return [`tree ${R37.to} must carry requiresContract "${R37.contract}"`];
    if (t.treeVersion !== R37.to) return [`expected tree ${R37.to}, got ${t.treeVersion}`];
    if (!isObj(prev) || prev.treeVersion !== R37.from || prev.requiresContract !== R37.contract) return [`tree ${R37.to} needs the ${R37.from} baseline`];
    const ce = change37Errors(ch, prev, deps.canon); if (ce.length) return ce;
    const { requiresContract, ...rest } = t, e = deps.vTree(rest, ids, vocab); if (e.length) return e;
    const by = new Map(R37.nodes.map(c => [c.id, c])), want = { ...prev, treeVersion: R37.to, nodes: prev.nodes.map(n => by.has(n.id) ? grow37(n, by.get(n.id)) : n) };
    if (same(want, t, deps.canon)) return [];
    if (want.nodes.map(n => n.id).join() !== t.nodes.map(n => n.id).join()) e.push('the topic list differs from the authorized list');
    const got = new Map(t.nodes.map(n => [n.id, n])); for (const n of want.nodes) if (got.has(n.id) && !same(n, got.get(n.id), deps.canon)) e.push(n.id + ': differs from the authorized change');
    return e.length ? e : ['the tree differs from the authorized change'];
  }
  function vNav37(m, prev, tree, deps) {
    if (!isObj(m) || !isObj(m.categories)) return ['navigation map is missing'];
    if (m.requiresContract !== R37.contract) return [`navigation map ${R37.to} lacks the ${R37.contract} marker`];
    if (m.treeVersion !== R37.to || !isObj(tree) || tree.treeVersion !== R37.to || !isObj(prev) || prev.treeVersion !== R37.from) return ['navigation map version does not match its tree or baseline'];
    const e = [...deps.validateNavMap(m, tree).errors]; if (!same({ ...prev, treeVersion: R37.to }, m, deps.canon)) e.push('navigation map differs from the authorized change');
    return e;
  }
  /* got: {change, tree, navmap: recomputed content hashes, packs: [[pack id, version, hash]]}. '' or what differs from the approved hashes. */
  function frozen37(got) {
    for (const [k, x] of Object.entries(R37.hashes)) if (got[k] !== 'sha256:' + x) return `the bundled ${k} of ${R37.to} is not the approved one`;
    return JSON.stringify(got.packs) === JSON.stringify(R37.packs.map(([i, v, x]) => [i, v, 'sha256:' + x])) ? '' : `the packs of ${R37.to} are not the approved ones`;
  }
  /* ---------- CP5 (trees): curriculum 1.38.0. Its own validator; the earlier ones are unchanged. Exactly one topic changes: the lists below are added at the end, in this order, and its main sheet becomes sheet-tree-choose while sheet-tree-orders stays as an ordinary sheet. All six approved hashes are written here too. ---------- */
  const R38 = { contract: '1.4.0', from: '1.37.0', to: '1.38.0', id: 'trees', sheetBefore: 'sheet-tree-orders', sheetAfter: 'sheet-tree-choose', append: { resources: ['card-tree-up', 'card-tree-down', 'card-tree-meet', 'card-tree-rebuild', 'sheet-tree-orders'],
    checkIds: ['check-trees-05', 'check-trees-06', 'check-trees-07', 'check-trees-08', 'check-trees-09', 'check-trees-10', 'check-trees-11', 'check-trees-12'], drillIds: ['java-37a-cable', 'java-37b-limits', 'java-37c-records'] },
    hashes: { change: 'cd33c96dd187b64fefe823205f3e852408e8539fed9ed74fee052a4f577c1590', tree: 'bab4db583ea07f267e87aac4e81bb01f181d7e9cc4cc557d97c5cda2ffc2f16b', navmap: '8228f119150c0f1c4227a00b35d3915c30b88bee2b83986bc44219e181bc4e62' },
    packs: [['java-foundations', '1.38.0', '975fbcf25f4c8ea991a623fdcab06fe25647f20d9dfea66feef471ee2158de70'], ['java-recall', '1.36.0', 'b2aa8ecd468246a5957406f8a10a8431eeac916a852a8b12d29a942d9cc93323'], ['java-structures-guided', '1.22.0', '1ab3e122eb199818650ba87c05c4deb077548abb345c2a1faab417ee77eff224']] };
  function change38Errors(ch, prev, canon) {
    if (!only(ch, ['contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges'])) return ['the change list has missing or unexpected fields'];
    if (ch.contract !== R38.contract || ch.treeFrom !== R38.from || ch.treeTo !== R38.to) return ['the change list is for another version'];
    if (!only(ch.navigationAppend, [])) return ['the change list may not change the navigation map'];
    if (!same(ch.nodeChanges, [{ id: R38.id, append: R38.append, sheetBefore: R38.sheetBefore, sheetAfter: R38.sheetAfter }], canon)) return ['the change list differs from the approved topic change'];
    const e = [], o = isObj(prev) && Array.isArray(prev.nodes) ? prev.nodes.find(n => n.id === R38.id) : null; if (!o) return [R38.id + ' is not in the baseline'];
    if (o.cheatSheetId !== R38.sheetBefore) e.push(R38.id + ': the main sheet of the baseline differs'); for (const k of LISTS) for (const r of R38.append[k]) if (o[k].includes(r)) e.push(`${R38.id}: ${r} is already listed`);
    return e;
  }
  /* prev = the 1.37.0 tree, already accepted by its own chain. The whole tree must equal it with this one topic change. */
  function vTree38(t, prev, ch, ids, vocab, deps) {
    if (!isObj(t) || !Array.isArray(t.nodes)) return ['tree is not an object'];
    if (t.requiresContract !== R38.contract) return [`tree ${R38.to} must carry requiresContract "${R38.contract}"`];
    if (t.treeVersion !== R38.to) return [`expected tree ${R38.to}, got ${t.treeVersion}`];
    if (!isObj(prev) || prev.treeVersion !== R38.from || prev.requiresContract !== R38.contract) return [`tree ${R38.to} needs the ${R38.from} baseline`];
    const ce = change38Errors(ch, prev, deps.canon); if (ce.length) return ce;
    const { requiresContract, ...rest } = t, e = deps.vTree(rest, ids, vocab); if (e.length) return e;
    const want = { ...prev, treeVersion: R38.to, nodes: prev.nodes.map(n => n.id === R38.id ? { ...n, cheatSheetId: R38.sheetAfter, ...Object.fromEntries(LISTS.map(k => [k, [...n[k], ...R38.append[k]]])) } : n) };
    if (same(want, t, deps.canon)) return [];
    if (want.nodes.map(n => n.id).join() !== t.nodes.map(n => n.id).join()) e.push('the topic list differs from the authorized list');
    const got = new Map(t.nodes.map(n => [n.id, n])); for (const n of want.nodes) if (got.has(n.id) && !same(n, got.get(n.id), deps.canon)) e.push(n.id + ': differs from the authorized change');
    return e.length ? e : ['the tree differs from the authorized change'];
  }
  function vNav38(m, prev, tree, deps) {
    if (!isObj(m) || !isObj(m.categories)) return ['navigation map is missing'];
    if (m.requiresContract !== R38.contract) return [`navigation map ${R38.to} lacks the ${R38.contract} marker`];
    if (m.treeVersion !== R38.to || !isObj(tree) || tree.treeVersion !== R38.to || !isObj(prev) || prev.treeVersion !== R38.from) return ['navigation map version does not match its tree or baseline'];
    const e = [...deps.validateNavMap(m, tree).errors]; if (!same({ ...prev, treeVersion: R38.to }, m, deps.canon)) e.push('navigation map differs from the authorized change');
    return e;
  }
  /* The same test as frozen37, for 1.38.0. */
  function frozen38(got) {
    for (const [k, x] of Object.entries(R38.hashes)) if (got[k] !== 'sha256:' + x) return `the bundled ${k} of ${R38.to} is not the approved one`;
    return JSON.stringify(got.packs) === JSON.stringify(R38.packs.map(([i, v, x]) => [i, v, 'sha256:' + x])) ? '' : `the packs of ${R38.to} are not the approved ones`;
  }
  /* ---------- SD release 4 (placing data): curriculum 1.39.0. Its own validator; the earlier ones are unchanged. Exactly five topics change. For each: what is put before the earlier resources, what leaves the topic, what is put after them, and the whole earlier and new list of checks. Main sheets stay. One link, resource-sdf-ring, moves from sd-caching to sd-partitioning and may stand in no other topic. The guided pack is that of 1.38.0. All six approved hashes are written here too. ---------- */
  const R39 = { contract: '1.4.0', from: '1.38.0', to: '1.39.0', moved: { id: 'resource-sdf-ring', from: 'sd-caching', to: 'sd-partitioning' }, nodes: [
    { id: 'sd-caching', sheet: 'sheet-sdf-cache-guide', lead: [], out: ['resource-sdf-ring'], tail: [],
      was: ['check-sd-201', 'check-sd-202', 'check-sd-203', 'check-sd-26', 'check-sd-27', 'check-sd-28', 'check-sd-204', 'check-sd-205'],
      now: ['check-sd-201', 'check-sd-202', 'check-sd-203', 'check-sd-27', 'check-sd-28', 'check-sd-204', 'check-sd-205'] },
    { id: 'sd-partitioning', sheet: 'sheet-sdf-partition-guide', lead: ['card-sdf-part-start', 'card-sdf-part-choose', 'card-sdf-placement'], out: [], tail: ['sheet-sdf-part-practice', 'resource-sdf-ring', 'resource-sdf-hi-sharding', 'resource-sdf-hi-hashing'],
      was: ['check-sd-49', 'check-sd-50', 'check-sd-51', 'check-sd-52', 'check-sd-53', 'check-sd-54'],
      now: ['check-sd-49', 'check-sd-212', 'check-sd-213', 'check-sd-214', 'check-sd-215', 'check-sd-53', 'check-sd-54'] },
    { id: 'sd-replication', sheet: 'sheet-sdf-replica-guide', lead: ['card-sdf-repl-start', 'card-sdf-repl-choose'], out: [], tail: ['sheet-sdf-repl-practice'],
      was: ['check-sd-55', 'check-sd-56', 'check-sd-57', 'check-sd-58', 'check-sd-59', 'check-sd-60'],
      now: ['check-sd-216', 'check-sd-217', 'check-sd-218', 'check-sd-58', 'check-sd-59', 'check-sd-219'] },
    { id: 'sd-consistency-models', sheet: 'sheet-sdf-visibility-guide', lead: ['card-sdf-consist-start', 'card-sdf-consist-choose'], out: [], tail: ['sheet-sdf-consist-practice', 'resource-sdf-hi-cap'],
      was: ['check-sd-87', 'check-sd-88', 'check-sd-89', 'check-sd-90', 'check-sd-91', 'check-sd-92'],
      now: ['check-sd-220', 'check-sd-221', 'check-sd-89', 'check-sd-222', 'check-sd-223', 'check-sd-92'] },
    { id: 'sd-storage-indexing', sheet: 'sheet-sdf-engine-guide', lead: ['card-sdf-index-start', 'card-sdf-index-choose'], out: [], tail: ['sheet-sdf-index-practice', 'resource-sdf-hi-indexing'],
      was: ['check-sd-41', 'check-sd-42', 'check-sd-43', 'check-sd-44', 'check-sd-45', 'check-sd-46', 'check-sd-47', 'check-sd-48'],
      now: ['check-sd-224', 'check-sd-225', 'check-sd-226', 'check-sd-227', 'check-sd-45', 'check-sd-46', 'check-sd-228', 'check-sd-229'] }],
    hashes: { change: 'e6c65a3178521430ea8ff2465293b689f520547483bddb5676fdc7f10678f538', tree: 'e2fdc67e100c7f42e2091c636585a96adf245f59971a6e2e2cd29e90e7f2d267', navmap: 'c748b4f27447b03b1e37cec5f83ec843592f77542ca6e38accc6f6d45ee56fde' },
    packs: [['java-foundations', '1.39.0', 'ae5fca985d54762ef42301d7117a5b4afffba34635696138ca7406252e972d54'], ['java-recall', '1.37.0', 'fe7be478be94676f1f8f99c5e816c71b2a0337b2b560f48b464b9333b669d24d'], ['java-structures-guided', '1.22.0', '1ab3e122eb199818650ba87c05c4deb077548abb345c2a1faab417ee77eff224']] };
  const grow39 = (n, c) => ({ ...n, resources: [...c.lead, ...n.resources.filter(r => !c.out.includes(r)), ...c.tail], checkIds: c.now }), at39 = nodes => nodes.filter(n => n.resources.includes(R39.moved.id)).map(n => n.id).join();
  function change39Errors(ch, prev, canon) {
    if (!only(ch, ['contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges'])) return ['the change list has missing or unexpected fields'];
    if (ch.contract !== R39.contract || ch.treeFrom !== R39.from || ch.treeTo !== R39.to) return ['the change list is for another version'];
    if (!only(ch.navigationAppend, [])) return ['the change list may not change the navigation map'];
    const e = [], nodes = isObj(prev) && Array.isArray(prev.nodes) ? prev.nodes : [], at = new Map(nodes.map(n => [n.id, n])), want = [], parts = n => ({ resources: n.resources, checkIds: n.checkIds });
    if (at39(nodes) !== R39.moved.from) e.push(`${R39.moved.id} is not in ${R39.moved.from} alone in the baseline`);
    for (const c of R39.nodes) { const o = at.get(c.id); if (!o) { e.push(c.id + ' is not in the baseline'); continue; } if (o.cheatSheetId !== c.sheet) e.push(c.id + ': the main sheet of the baseline differs'); if (!same(o.checkIds, c.was, canon)) e.push(c.id + ': the checks of the baseline differ');
      for (const r of [...c.lead, ...c.tail]) if (o.resources.includes(r)) e.push(`${c.id}: ${r} is already listed`);
      const a = grow39(o, c); want.push({ id: c.id, before: parts(o), after: parts(a), added: { resources: [...c.lead, ...c.tail], checkIds: c.now.filter(x => !c.was.includes(x)) }, retiredFromTopic: { resources: c.out, checkIds: c.was.filter(x => !c.now.includes(x)) }, sheetBefore: c.sheet, sheetAfter: c.sheet }); }
    return e.length ? e : same(ch.nodeChanges, want, canon) ? [] : ['the change list differs from the five approved topic changes'];
  }
  /* prev = the 1.38.0 tree, already accepted by its own chain. The whole tree must equal it with these five topic changes. */
  function vTree39(t, prev, ch, ids, vocab, deps) {
    if (!isObj(t) || !Array.isArray(t.nodes)) return ['tree is not an object'];
    if (t.requiresContract !== R39.contract) return [`tree ${R39.to} must carry requiresContract "${R39.contract}"`];
    if (t.treeVersion !== R39.to) return [`expected tree ${R39.to}, got ${t.treeVersion}`];
    if (!isObj(prev) || prev.treeVersion !== R39.from || prev.requiresContract !== R39.contract) return [`tree ${R39.to} needs the ${R39.from} baseline`];
    const ce = change39Errors(ch, prev, deps.canon); if (ce.length) return ce;
    const { requiresContract, ...rest } = t, e = deps.vTree(rest, ids, vocab); if (e.length) return e;
    if (at39(t.nodes) !== R39.moved.to) return [`${R39.moved.id} must be in ${R39.moved.to} alone`];
    const by = new Map(R39.nodes.map(c => [c.id, c])), want = { ...prev, treeVersion: R39.to, nodes: prev.nodes.map(n => by.has(n.id) ? grow39(n, by.get(n.id)) : n) };
    if (same(want, t, deps.canon)) return [];
    if (want.nodes.map(n => n.id).join() !== t.nodes.map(n => n.id).join()) e.push('the topic list differs from the authorized list');
    const got = new Map(t.nodes.map(n => [n.id, n])); for (const n of want.nodes) if (got.has(n.id) && !same(n, got.get(n.id), deps.canon)) e.push(n.id + ': differs from the authorized change');
    return e.length ? e : ['the tree differs from the authorized change'];
  }
  function vNav39(m, prev, tree, deps) {
    if (!isObj(m) || !isObj(m.categories)) return ['navigation map is missing'];
    if (m.requiresContract !== R39.contract) return [`navigation map ${R39.to} lacks the ${R39.contract} marker`];
    if (m.treeVersion !== R39.to || !isObj(tree) || tree.treeVersion !== R39.to || !isObj(prev) || prev.treeVersion !== R39.from) return ['navigation map version does not match its tree or baseline'];
    const e = [...deps.validateNavMap(m, tree).errors]; if (!same({ ...prev, treeVersion: R39.to }, m, deps.canon)) e.push('navigation map differs from the authorized change');
    return e;
  }
  /* The same test as frozen37, for 1.39.0. */
  function frozen39(got) {
    for (const [k, x] of Object.entries(R39.hashes)) if (got[k] !== 'sha256:' + x) return `the bundled ${k} of ${R39.to} is not the approved one`;
    return JSON.stringify(got.packs) === JSON.stringify(R39.packs.map(([i, v, x]) => [i, v, 'sha256:' + x])) ? '' : `the packs of ${R39.to} are not the approved ones`;
  }
  /* ---------- P1 (backend and distributed systems: SD releases 5, 6 and 7 with five guides): curriculum 1.40.0. Its own validator; the earlier ones are unchanged. Exactly sixteen topics change. For each: what is put before the earlier resources, what is put after them, and which check takes the place of which. Main sheets, prerequisites and the navigation map stay; no link moves and nothing else leaves a topic. Five guides stand in more than one topic, exactly where they are listed here. The guided pack is that of 1.38.0. All six approved hashes are written here too. ---------- */
  const R40 = { contract: '1.4.0', from: '1.39.0', to: '1.40.0', nodes: [
    { id: 'api-design', sheet: 'sheet-api-guide', lead: ['card-api-start', 'card-api-choose'], tail: ['sheet-api-practice', 'resource-api-hi-design'],
      swap: [] },
    { id: 'sd-rate-limiting', sheet: 'sheet-sdf-rate-guide', lead: ['card-sdf-rate-start', 'card-sdf-rate-choose'], tail: ['sheet-sdf-rate-practice', 'resource-sdf-hi-ratelimiter'],
      swap: [['check-sd-17', 'check-sd-230'], ['check-sd-18', 'check-sd-231'], ['check-sd-20', 'check-sd-232']] },
    { id: 'sd-load-balancing', sheet: 'sheet-sdf-balance-guide', lead: ['card-sdf-lb-start', 'card-sdf-gateway'], tail: ['sheet-sdf-lb-practice', 'resource-sdf-hi-gateway'],
      swap: [['check-sd-30', 'check-sd-233'], ['check-sd-32', 'check-sd-234'], ['check-sd-33', 'check-sd-235']] },
    { id: 'sd-data-store-selection', sheet: 'sheet-sdf-store-guide', lead: ['card-sdf-store-start', 'card-sdf-store-choose'], tail: ['sheet-sdf-store-practice'],
      swap: [] },
    { id: 'sd-storage-indexing', sheet: 'sheet-sdf-engine-guide', lead: [], tail: ['sheet-sdf-postgres-bridge'],
      swap: [] },
    { id: 'sd-messaging-models', sheet: 'sheet-sdf-channels-guide', lead: ['card-sdf-msg-start', 'card-sdf-msg-choose'], tail: ['sheet-sdf-msg-practice'],
      swap: [['check-sd-61', 'check-sd-236'], ['check-sd-62', 'check-sd-237'], ['check-sd-63', 'check-sd-238'], ['check-sd-64', 'check-sd-239']] },
    { id: 'sd-delivery-ordering', sheet: 'sheet-sdf-delivery-guide', lead: ['card-sdf-deliver-start', 'card-sdf-deliver-order'], tail: ['sheet-sdf-deliver-practice', 'sheet-sdf-cdc-bridge', 'sheet-sdf-flink-bridge'],
      swap: [['check-sd-67', 'check-sd-240'], ['check-sd-69', 'check-sd-241'], ['check-sd-71', 'check-sd-242'], ['check-sd-72', 'check-sd-243']] },
    { id: 'sd-outbox-events', sheet: 'sheet-sdf-publication-guide', lead: ['card-sdf-outbox-start', 'card-sdf-outbox-choose'], tail: ['sheet-sdf-outbox-practice', 'sheet-sdf-cdc-bridge'],
      swap: [['check-sd-75', 'check-sd-244'], ['check-sd-76', 'check-sd-245'], ['check-sd-77', 'check-sd-246'], ['check-sd-78', 'check-sd-247'], ['check-sd-79', 'check-sd-248']] },
    { id: 'sd-retries-backpressure', sheet: 'sheet-sdf-recovery-guide', lead: ['card-sdf-retry-start', 'card-sdf-backlog'], tail: ['sheet-sdf-retry-practice'],
      swap: [['check-sd-81', 'check-sd-249'], ['check-sd-84', 'check-sd-250'], ['check-sd-85', 'check-sd-251'], ['check-sd-86', 'check-sd-252']] },
    { id: 'sd-quorums-consensus', sheet: 'sheet-sdf-quorum-guide', lead: ['card-sdf-majority-start', 'card-sdf-one-worker'], tail: ['sheet-sdf-contention', 'sheet-sdf-quorum-practice', 'sheet-sdf-zookeeper-bridge'],
      swap: [['check-sd-93', 'check-sd-253'], ['check-sd-94', 'check-sd-254'], ['check-sd-97', 'check-sd-255'], ['check-sd-98', 'check-sd-256'], ['check-sd-99', 'check-sd-257']] },
    { id: 'sd-clocks-failures', sheet: 'sheet-sdf-time-guide', lead: ['card-sdf-clock-start', 'card-sdf-order-choose', 'card-sdf-no-answer'], tail: ['sheet-sdf-clock-practice', 'sheet-sdf-zookeeper-bridge'],
      swap: [['check-sd-100', 'check-sd-258'], ['check-sd-101', 'check-sd-259'], ['check-sd-102', 'check-sd-260'], ['check-sd-104', 'check-sd-261']] },
    { id: 'sd-reliability-patterns', sheet: 'sheet-sdf-resilience-guide', lead: ['card-sdf-slow-start', 'card-sdf-protect-choose', 'card-sdf-steps-start'], tail: ['sheet-sdf-resilience-practice'],
      swap: [['check-sd-107', 'check-sd-262'], ['check-sd-108', 'check-sd-263'], ['check-sd-111', 'check-sd-264'], ['check-sd-113', 'check-sd-265']] },
    { id: 'sd-multiregion-dr', sheet: 'sheet-sdf-regional-guide', lead: ['card-sdf-region-start', 'card-sdf-region-write'], tail: ['sheet-sdf-region-practice'],
      swap: [['check-sd-114', 'check-sd-266'], ['check-sd-116', 'check-sd-267'], ['check-sd-117', 'check-sd-268'], ['check-sd-118', 'check-sd-269']] },
    { id: 'sd-scenario-metrics-pipeline', sheet: 'sheet-sds-metrics-guide', lead: [], tail: ['sheet-sdf-flink-bridge'],
      swap: [] },
    { id: 'db-transactions-isolation', sheet: 'sheet-db-txn-guide', lead: [], tail: ['sheet-sdf-contention', 'sheet-sdf-postgres-bridge'],
      swap: [] },
    { id: 'db-indexing-query-plans', sheet: 'sheet-db-index-guide', lead: [], tail: ['sheet-sdf-postgres-bridge'],
      swap: [] }],
    hashes: { change: 'f454eb611798d5a1ef3e4d85145714cba797ad70d78e5eebc9b0d6745973660a', tree: '1cd0118e933f0e472e499071596ffca29a3ae99b287be4f1b677a55900a442de', navmap: '3f15d913ab01b935c6a7da6db0500518eb5b05b0f956fb13f6d9fa4e6a424289' },
    packs: [['java-foundations', '1.40.0', '91d6b38ab058063f611152232d7182ad089d760a6d43a3a4a2eea8ce9f3da442'], ['java-recall', '1.38.0', '3d3bc2e54d101d5363df7139435afe886310e62e596149101bd33559b195c3e2'], ['java-structures-guided', '1.22.0', '1ab3e122eb199818650ba87c05c4deb077548abb345c2a1faab417ee77eff224']] };
  const grow40 = (n, c) => { const m = new Map(c.swap); return { ...n, resources: [...c.lead, ...n.resources, ...c.tail], checkIds: n.checkIds.map(x => m.get(x) || x) }; };
  function change40Errors(ch, prev, canon) {
    if (!only(ch, ['contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges'])) return ['the change list has missing or unexpected fields'];
    if (ch.contract !== R40.contract || ch.treeFrom !== R40.from || ch.treeTo !== R40.to) return ['the change list is for another version'];
    if (!only(ch.navigationAppend, [])) return ['the change list may not change the navigation map'];
    const e = [], nodes = isObj(prev) && Array.isArray(prev.nodes) ? prev.nodes : [], at = new Map(nodes.map(n => [n.id, n])), want = [], parts = n => ({ resources: n.resources, checkIds: n.checkIds });
    for (const c of R40.nodes) { const o = at.get(c.id); if (!o) { e.push(c.id + ' is not in the baseline'); continue; } if (o.cheatSheetId !== c.sheet) e.push(c.id + ': the main sheet of the baseline differs');
      for (const [was, now] of c.swap) { if (!o.checkIds.includes(was)) e.push(`${c.id}: ${was} is not in the baseline`); if (nodes.some(n => n.checkIds.includes(now))) e.push(`${c.id}: ${now} is already listed`); }
      for (const r of [...c.lead, ...c.tail]) if (nodes.some(n => n.resources.includes(r) || n.cheatSheetId === r)) e.push(`${c.id}: ${r} is already listed`);
      want.push({ id: c.id, before: parts(o), after: parts(grow40(o, c)), added: { resources: [...c.lead, ...c.tail], checkIds: c.swap.map(x => x[1]) }, retiredFromTopic: { resources: [], checkIds: c.swap.map(x => x[0]) }, sheetBefore: c.sheet, sheetAfter: c.sheet }); }
    return e.length ? e : same(ch.nodeChanges, want, canon) ? [] : ['the change list differs from the sixteen approved topic changes'];
  }
  /* prev = the 1.39.0 tree, already accepted by its own chain. The whole tree must equal it with these sixteen topic changes. */
  function vTree40(t, prev, ch, ids, vocab, deps) {
    if (!isObj(t) || !Array.isArray(t.nodes)) return ['tree is not an object'];
    if (t.requiresContract !== R40.contract) return [`tree ${R40.to} must carry requiresContract "${R40.contract}"`];
    if (t.treeVersion !== R40.to) return [`expected tree ${R40.to}, got ${t.treeVersion}`];
    if (!isObj(prev) || prev.treeVersion !== R40.from || prev.requiresContract !== R40.contract) return [`tree ${R40.to} needs the ${R40.from} baseline`];
    const ce = change40Errors(ch, prev, deps.canon); if (ce.length) return ce;
    const { requiresContract, ...rest } = t, e = deps.vTree(rest, ids, vocab); if (e.length) return e;
    const by = new Map(R40.nodes.map(c => [c.id, c])), want = { ...prev, treeVersion: R40.to, nodes: prev.nodes.map(n => by.has(n.id) ? grow40(n, by.get(n.id)) : n) };
    if (same(want, t, deps.canon)) return [];
    if (want.nodes.map(n => n.id).join() !== t.nodes.map(n => n.id).join()) e.push('the topic list differs from the authorized list');
    const got = new Map(t.nodes.map(n => [n.id, n])); for (const n of want.nodes) if (got.has(n.id) && !same(n, got.get(n.id), deps.canon)) e.push(n.id + ': differs from the authorized change');
    return e.length ? e : ['the tree differs from the authorized change'];
  }
  function vNav40(m, prev, tree, deps) {
    if (!isObj(m) || !isObj(m.categories)) return ['navigation map is missing'];
    if (m.requiresContract !== R40.contract) return [`navigation map ${R40.to} lacks the ${R40.contract} marker`];
    if (m.treeVersion !== R40.to || !isObj(tree) || tree.treeVersion !== R40.to || !isObj(prev) || prev.treeVersion !== R40.from) return ['navigation map version does not match its tree or baseline'];
    const e = [...deps.validateNavMap(m, tree).errors]; if (!same({ ...prev, treeVersion: R40.to }, m, deps.canon)) e.push('navigation map differs from the authorized change');
    return e;
  }
  /* The same test as frozen37, for 1.40.0. */
  function frozen40(got) {
    for (const [k, x] of Object.entries(R40.hashes)) if (got[k] !== 'sha256:' + x) return `the bundled ${k} of ${R40.to} is not the approved one`;
    return JSON.stringify(got.packs) === JSON.stringify(R40.packs.map(([i, v, x]) => [i, v, 'sha256:' + x])) ? '' : `the packs of ${R40.to} are not the approved ones`;
  }
  /* ---------- P2 (coding foundations: CP6 to CP10): curriculum 1.41.0. Its own validator; the earlier ones are unchanged. Exactly five topics change, and they only grow: resources before or after the earlier ones, questions and guided exercises at the end. Each gets a new main sheet; the four earlier main sheets stay in their topics as ordinary sheets. One title changes. No item is replaced or retired, no link moves, and the navigation map keeps its content. All six approved hashes are written here too. ---------- */
  const R41 = { contract: '1.4.0', from: '1.40.0', to: '1.41.0', nodes: [
    { id: 'complexity', sheetBefore: 'sheet-cost', sheetAfter: 'sheet-cost-limits', lead: [], tail: ['card-cost-count', 'card-cost-spread', 'card-cost-calls', 'sheet-cost'],
      checkIds: ['check-complexity-05', 'check-complexity-06', 'check-complexity-07', 'check-complexity-08', 'check-complexity-09', 'check-complexity-10', 'check-complexity-11', 'check-complexity-12'], drillIds: ['java-42a-trucks', 'java-42b-calls'] },
    { id: 'linked-list', sheetBefore: 'sheet-list-links', sheetAfter: 'sheet-list-choose', lead: [], tail: ['card-list-dummy', 'card-list-cycle', 'card-list-rewire', 'card-list-double', 'sheet-list-links'],
      checkIds: ['check-linked-list-04', 'check-linked-list-05', 'check-linked-list-06', 'check-linked-list-07', 'check-linked-list-08', 'check-linked-list-09', 'check-linked-list-10', 'check-linked-list-11'], drillIds: ['java-40a-corrections', 'java-40b-route', 'java-40c-playlist'] },
    { id: 'heap', sheetBefore: 'sheet-heap-selection', sheetAfter: 'sheet-heap-choose', lead: [], tail: ['card-heap-inside', 'card-heap-median', 'card-heap-merge', 'card-heap-time', 'sheet-heap-selection'],
      checkIds: ['check-heap-05', 'check-heap-06', 'check-heap-07', 'check-heap-08', 'check-heap-09', 'check-heap-10', 'check-heap-11', 'check-heap-12'], drillIds: ['java-41a-origin', 'java-41b-line', 'java-41c-workbench'] },
    { id: 'graphs', sheetBefore: 'sheet-graph-walks', sheetAfter: 'sheet-graph-choose', lead: [], tail: ['card-graph-many-starts', 'card-graph-from-border', 'card-graph-two-sides', 'card-graph-copy', 'card-graph-states', 'sheet-graph-walks'],
      checkIds: ['check-graphs-05', 'check-graphs-06', 'check-graphs-07', 'check-graphs-08', 'check-graphs-09', 'check-graphs-10', 'check-graphs-11', 'check-graphs-12', 'check-graphs-13', 'check-graphs-14'], drillIds: ['java-38a-dry', 'java-38b-shifts', 'java-38c-dial'] },
    { id: 'math-matrix', sheetBefore: null, sheetAfter: 'sheet-matrix-choose', titleBefore: 'Matrix algorithms and integer mathematics \u00b7 external practice only', title: 'Matrix algorithms and integer mathematics', lead: ['card-matrix-turn', 'card-matrix-layers', 'card-matrix-marks', 'card-digits-carry'], tail: [],
      checkIds: ['check-matrix-01', 'check-matrix-02', 'check-matrix-03', 'check-matrix-04', 'check-matrix-05', 'check-matrix-06', 'check-matrix-07', 'check-matrix-08'], drillIds: ['java-39a-pages', 'java-39b-rings', 'java-39c-wheels'] }],
    hashes: { change: '25fd56fdb8811fcea1e5d458a8c1e6cae21f463505f7624bbe77504b2dc85650', tree: '7bd68b4ed83f7656d8d9d1007119a7a308094cfa35903cf63738c9e8739d745a', navmap: 'd6ba8205b539457f5301ebed5e90197a20acc5aac03d0d727581e42e4fb8e960' },
    packs: [['java-foundations', '1.41.0', '767b07cd1375e1b0a64ca6992e85398880ad83cc1f35196fcadd63759bd3ce1b'], ['java-recall', '1.39.0', 'ddd1e1f6dee5cbfbfb5689f5fac34209f6b6dc1c7a028a0b63040e1d65b1d830'], ['java-structures-guided', '1.23.0', '48e0ec9ce6851f181593a6575f4dab273dc530dcc6db7a1f58ded8d6dd90f623']] };
  const grow41 = (n, c) => ({ ...n, title: c.title || n.title, resources: [...c.lead, ...n.resources, ...c.tail], checkIds: [...n.checkIds, ...c.checkIds], drillIds: [...n.drillIds, ...c.drillIds], cheatSheetId: c.sheetAfter });
  function change41Errors(ch, prev, canon) {
    if (!only(ch, ['contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges'])) return ['the change list has missing or unexpected fields'];
    if (ch.contract !== R41.contract || ch.treeFrom !== R41.from || ch.treeTo !== R41.to) return ['the change list is for another version'];
    if (!only(ch.navigationAppend, [])) return ['the change list may not change the navigation map'];
    const e = [], nodes = isObj(prev) && Array.isArray(prev.nodes) ? prev.nodes : [], at = new Map(nodes.map(n => [n.id, n])), want = [], parts = n => ({ title: n.title, resources: n.resources, checkIds: n.checkIds, drillIds: n.drillIds });
    for (const c of R41.nodes) { const o = at.get(c.id); if (!o) { e.push(c.id + ' is not in the baseline'); continue; } if ((o.cheatSheetId || null) !== c.sheetBefore) e.push(c.id + ': the main sheet of the baseline differs'); if (c.titleBefore && o.title !== c.titleBefore) e.push(c.id + ': the title of the baseline differs');
      for (const r of [...c.lead, ...c.tail, c.sheetAfter]) if (r === c.sheetBefore ? o.resources.includes(r) : nodes.some(n => n.resources.includes(r) || n.cheatSheetId === r)) e.push(`${c.id}: ${r} is already listed`);
      for (const k of ['checkIds', 'drillIds']) for (const r of c[k]) if (nodes.some(n => n[k].includes(r))) e.push(`${c.id}: ${r} is already listed`);
      want.push({ id: c.id, before: parts(o), after: parts(grow41(o, c)), added: { resources: [...c.lead, ...c.tail], checkIds: c.checkIds, drillIds: c.drillIds }, retiredFromTopic: { resources: [], checkIds: [] }, sheetBefore: c.sheetBefore, sheetAfter: c.sheetAfter }); }
    return e.length ? e : same(ch.nodeChanges, want, canon) ? [] : ['the change list differs from the five approved topic changes'];
  }
  /* prev = the 1.40.0 tree, already accepted by its own chain. The whole tree must equal it with these five topic changes. */
  function vTree41(t, prev, ch, ids, vocab, deps) {
    if (!isObj(t) || !Array.isArray(t.nodes)) return ['tree is not an object'];
    if (t.requiresContract !== R41.contract) return [`tree ${R41.to} must carry requiresContract "${R41.contract}"`];
    if (t.treeVersion !== R41.to) return [`expected tree ${R41.to}, got ${t.treeVersion}`];
    if (!isObj(prev) || prev.treeVersion !== R41.from || prev.requiresContract !== R41.contract) return [`tree ${R41.to} needs the ${R41.from} baseline`];
    const ce = change41Errors(ch, prev, deps.canon); if (ce.length) return ce;
    const { requiresContract, ...rest } = t, e = deps.vTree(rest, ids, vocab); if (e.length) return e;
    const by = new Map(R41.nodes.map(c => [c.id, c])), want = { ...prev, treeVersion: R41.to, nodes: prev.nodes.map(n => by.has(n.id) ? grow41(n, by.get(n.id)) : n) };
    if (same(want, t, deps.canon)) return [];
    if (want.nodes.map(n => n.id).join() !== t.nodes.map(n => n.id).join()) e.push('the topic list differs from the authorized list');
    const got = new Map(t.nodes.map(n => [n.id, n])); for (const n of want.nodes) if (got.has(n.id) && !same(n, got.get(n.id), deps.canon)) e.push(n.id + ': differs from the authorized change');
    return e.length ? e : ['the tree differs from the authorized change'];
  }
  function vNav41(m, prev, tree, deps) {
    if (!isObj(m) || !isObj(m.categories)) return ['navigation map is missing'];
    if (m.requiresContract !== R41.contract) return [`navigation map ${R41.to} lacks the ${R41.contract} marker`];
    if (m.treeVersion !== R41.to || !isObj(tree) || tree.treeVersion !== R41.to || !isObj(prev) || prev.treeVersion !== R41.from) return ['navigation map version does not match its tree or baseline'];
    const e = [...deps.validateNavMap(m, tree).errors]; if (!same({ ...prev, treeVersion: R41.to }, m, deps.canon)) e.push('navigation map differs from the authorized change');
    return e;
  }
  /* The same test as frozen37, for 1.41.0. */
  function frozen41(got) {
    for (const [k, x] of Object.entries(R41.hashes)) if (got[k] !== 'sha256:' + x) return `the bundled ${k} of ${R41.to} is not the approved one`;
    return JSON.stringify(got.packs) === JSON.stringify(R41.packs.map(([i, v, x]) => [i, v, 'sha256:' + x])) ? '' : `the packs of ${R41.to} are not the approved ones`;
  }
  /* ---------- P3 (Redis, Kafka, key-value and wide-column databases): curriculum 1.42.0. Its own validator; the earlier ones are unchanged. Three topics grow and keep their titles; exactly two topics are new, written out here in full, and stand at the end of the topic list and of System Design in this order. shared: reading links that earlier topics already list. No item is replaced or retired and no link moves. All six approved hashes are written here too; the guided exercises stay at 1.23.0. ---------- */
  const R42 = { contract: '1.4.0', from: '1.41.0', to: '1.42.0', area: 'System Design', nodes: [
    { id: 'kafka', sheetBefore: null, sheetAfter: 'sheet-kafka-choose', lead: ['card-kafka-start', 'card-kafka-write', 'card-kafka-read', 'card-kafka-fail', 'card-kafka-choose', 'sheet-kafka-practice'], tail: [], checkIds: ['check-sd-321', 'check-sd-322', 'check-sd-323', 'check-sd-324', 'check-sd-325', 'check-sd-326'] },
    { id: 'sd-caching', sheetBefore: 'sheet-sdf-cache-guide', sheetAfter: 'sheet-sdf-cache-guide', lead: [], tail: ['sheet-sdf-cache-routing'], checkIds: [] },
    { id: 'sd-partitioning', sheetBefore: 'sheet-sdf-partition-guide', sheetAfter: 'sheet-sdf-partition-guide', lead: [], tail: ['sheet-sdf-cache-routing'], checkIds: [] }],
    created: [
    { shared: ['resource-sdf-eviction', 'resource-sdf-slots', 'resource-sdf-cache-persistence'], node: { id: 'sd-redis', title: 'Redis in practice', group: 'swe', order: 102, prereqs: ['sd-caching', 'sd-partitioning'], skills: ['system-design', 'system-design-caching'], cheatSheetId: 'sheet-redis-choose', drillIds: [],
      resources: ['card-redis-start', 'card-redis-survive', 'card-redis-atomic', 'card-redis-handover', 'card-redis-grow', 'sheet-redis-practice', 'resource-sdf-eviction', 'resource-sdf-slots', 'resource-sdf-cache-persistence', 'sheet-sdf-cache-routing'],
      checkIds: ['check-sd-315', 'check-sd-316', 'check-sd-317', 'check-sd-318', 'check-sd-319', 'check-sd-320'] } },
    { shared: [], node: { id: 'sd-key-value-wide-column', title: 'Key-value and wide-column databases', group: 'swe', order: 103, prereqs: ['sd-data-store-selection', 'sd-partitioning', 'sd-replication'], skills: ['system-design', 'sd-data-modeling'], cheatSheetId: 'sheet-sdf-kv-choose', drillIds: [],
      resources: ['card-sdf-kv-start', 'card-sdf-ddb-index', 'card-sdf-ddb-capacity', 'resource-sdf-ddb-model', 'card-sdf-cql-buckets', 'card-sdf-cql-repair', 'resource-sdf-cql-model'],
      checkIds: ['check-sd-kv-01', 'check-sd-kv-02', 'check-sd-kv-03', 'check-sd-kv-04', 'check-sd-kv-05', 'check-sd-kv-06'] } }],
    hashes: { change: '39d14faa8d359d3b0d0ba44c10b65c3b7dc45d5ea5eaf67e39e36563f4e752ef', tree: 'a50116a43b31fba0cb0e277609dde6f1cc4a9110c04e47ed9857b7b03d0d6980', navmap: 'a2fba377c3746f2b75022d828ea83e8fc42fb55ace2a251fd75f35715da538e8' },
    packs: [['java-foundations', '1.42.0', '762b710db1996c1672f92ce179fa524eb8a543a4fa083d3497455d297eb50585'], ['java-recall', '1.40.0', '7dd990f51ff017d7035a30ae93b7086a78b83d0c6b1ca1b7481d098a4c7a087e'], ['java-structures-guided', '1.23.0', '48e0ec9ce6851f181593a6575f4dab273dc530dcc6db7a1f58ded8d6dd90f623']] };
  const grow42 = (n, c) => ({ ...n, resources: [...c.lead, ...n.resources, ...c.tail], checkIds: [...n.checkIds, ...c.checkIds], cheatSheetId: c.sheetAfter });
  function change42Errors(ch, prev, canon) {
    if (!only(ch, ['contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges'])) return ['the change list has missing or unexpected fields'];
    if (ch.contract !== R42.contract || ch.treeFrom !== R42.from || ch.treeTo !== R42.to) return ['the change list is for another version'];
    if (!same(ch.navigationAppend, { [R42.area]: R42.created.map(c => c.node.id) }, canon)) return ['the change list may only add the two new topics at the end of System Design'];
    const e = [], nodes = isObj(prev) && Array.isArray(prev.nodes) ? prev.nodes : [], at = new Map(nodes.map(n => [n.id, n])), want = [], parts = n => ({ title: n.title, resources: n.resources, checkIds: n.checkIds, drillIds: n.drillIds }), none = { resources: [], checkIds: [] };
    const listed = r => nodes.some(n => n.resources.includes(r) || n.cheatSheetId === r), asked = r => nodes.some(n => n.checkIds.includes(r));
    for (const c of R42.nodes) { const o = at.get(c.id); if (!o) { e.push(c.id + ' is not in the baseline'); continue; } if ((o.cheatSheetId || null) !== c.sheetBefore) e.push(c.id + ': the main sheet of the baseline differs');
      for (const r of [...c.lead, ...c.tail, ...(c.sheetAfter === c.sheetBefore ? [] : [c.sheetAfter])]) if (listed(r)) e.push(`${c.id}: ${r} is already listed`);
      for (const r of c.checkIds) if (asked(r)) e.push(`${c.id}: ${r} is already listed`);
      want.push({ id: c.id, before: parts(o), after: parts(grow42(o, c)), added: { resources: [...c.lead, ...c.tail], checkIds: c.checkIds, drillIds: [] }, retiredFromTopic: none, sheetBefore: c.sheetBefore, sheetAfter: c.sheetAfter }); }
    for (const { node: n, shared } of R42.created) { if (at.has(n.id)) e.push(n.id + ': listed as new but already exists'); if (nodes.some(o => o.order === n.order)) e.push(`${n.id}: the number ${n.order} is already in use`);
      for (const p of n.prereqs) if (!at.has(p)) e.push(`${n.id}: ${p} is not in the baseline`);
      for (const r of [...n.resources, n.cheatSheetId]) if (listed(r) !== shared.includes(r)) e.push(`${n.id}: ${r} is ${shared.includes(r) ? 'not in the baseline' : 'already listed'}`);
      for (const r of n.checkIds) if (asked(r)) e.push(`${n.id}: ${r} is already listed`);
      want.push({ id: n.id, created: n, added: { resources: n.resources, checkIds: n.checkIds, drillIds: n.drillIds }, retiredFromTopic: none, sheetBefore: null, sheetAfter: n.cheatSheetId }); }
    return e.length ? e : same(ch.nodeChanges, want, canon) ? [] : ['the change list differs from the three approved topic changes and the two approved new topics'];
  }
  /* prev = the 1.41.0 tree, already accepted by its own chain. The whole tree must equal it with these three topic changes and the two new topics at the end. */
  function vTree42(t, prev, ch, ids, vocab, deps) {
    if (!isObj(t) || !Array.isArray(t.nodes)) return ['tree is not an object'];
    if (t.requiresContract !== R42.contract) return [`tree ${R42.to} must carry requiresContract "${R42.contract}"`];
    if (t.treeVersion !== R42.to) return [`expected tree ${R42.to}, got ${t.treeVersion}`];
    if (!isObj(prev) || prev.treeVersion !== R42.from || prev.requiresContract !== R42.contract) return [`tree ${R42.to} needs the ${R42.from} baseline`];
    const ce = change42Errors(ch, prev, deps.canon); if (ce.length) return ce;
    const { requiresContract, ...rest } = t, e = deps.vTree(rest, ids, vocab); if (e.length) return e;
    const by = new Map(R42.nodes.map(c => [c.id, c])), want = { ...prev, treeVersion: R42.to, nodes: [...prev.nodes.map(n => by.has(n.id) ? grow42(n, by.get(n.id)) : n), ...R42.created.map(c => c.node)] };
    if (same(want, t, deps.canon)) return [];
    if (want.nodes.map(n => n.id).join() !== t.nodes.map(n => n.id).join()) e.push('the topic list differs from the authorized list');
    const got = new Map(t.nodes.map(n => [n.id, n])); for (const n of want.nodes) if (got.has(n.id) && !same(n, got.get(n.id), deps.canon)) e.push(n.id + ': differs from the authorized change');
    return e.length ? e : ['the tree differs from the authorized change'];
  }
  function vNav42(m, prev, tree, deps) {
    if (!isObj(m) || !isObj(m.categories)) return ['navigation map is missing'];
    if (m.requiresContract !== R42.contract) return [`navigation map ${R42.to} lacks the ${R42.contract} marker`];
    if (m.treeVersion !== R42.to || !isObj(tree) || tree.treeVersion !== R42.to || !isObj(prev) || prev.treeVersion !== R42.from) return ['navigation map version does not match its tree or baseline'];
    const e = [...deps.validateNavMap(m, tree).errors]; const want = Object.fromEntries(Object.entries(prev.categories).map(([k, x]) => [k, k === R42.area ? [...x, ...R42.created.map(c => c.node.id)] : x])); if (!same({ ...prev, treeVersion: R42.to, categories: want }, m, deps.canon)) e.push('navigation map differs from the authorized change');
    return e;
  }
  /* The same test as frozen37, for 1.42.0. */
  function frozen42(got) {
    for (const [k, x] of Object.entries(R42.hashes)) if (got[k] !== 'sha256:' + x) return `the bundled ${k} of ${R42.to} is not the approved one`;
    return JSON.stringify(got.packs) === JSON.stringify(R42.packs.map(([i, v, x]) => [i, v, 'sha256:' + x])) ? '' : `the packs of ${R42.to} are not the approved ones`;
  }
  /* ---------- P4 (common design cases and low-level design questions: SD releases 8, 9 and 10 with five guides): curriculum 1.43.0. Its own validator; the earlier ones are unchanged. Exactly twenty topics change. For each: what is put before the earlier resources, what is put after them, and which check takes the place of which: 74 pairs, each in the same place. Main sheets, titles, prerequisites and the navigation map stay; no topic is new, no link moves and nothing else leaves a topic. Two guides stand in two topics each, exactly where they are listed here. The guided exercises stay at 1.23.0. All six approved hashes are written here too. ---------- */
  const R43 = { contract: '1.4.0', from: '1.42.0', to: '1.43.0', nodes: [
    { id: 'sd-scenario-url-shortener', sheet: 'sheet-sds-link-guide', lead: ['card-sds-link-start'], tail: ['sheet-sds-link-tasks'],
      swap: [['check-sd-121', 'check-sd-270'], ['check-sd-122', 'check-sd-271'], ['check-sd-124', 'check-sd-272'], ['check-sd-126', 'check-sd-273']] },
    { id: 'sd-scenario-rate-limiter', sheet: 'sheet-sds-limit-guide', lead: ['card-sds-limit-start'], tail: ['sheet-sds-limit-tasks'],
      swap: [['check-sd-129', 'check-sd-274'], ['check-sd-130', 'check-sd-275'], ['check-sd-131', 'check-sd-276'], ['check-sd-133', 'check-sd-277']] },
    { id: 'sd-scenario-news-feed', sheet: 'sheet-sds-feed-guide', lead: ['card-sds-feed-start'], tail: ['sheet-sds-feed-tasks', 'sheet-sds-feed-media'],
      swap: [['check-sd-137', 'check-sd-278'], ['check-sd-138', 'check-sd-279'], ['check-sd-139', 'check-sd-280'], ['check-sd-140', 'check-sd-281'], ['check-sd-141', 'check-sd-282'], ['check-sd-143', 'check-sd-283']] },
    { id: 'sd-scenario-chat', sheet: 'sheet-sds-chat-guide', lead: ['card-sds-chat-start'], tail: ['sheet-sds-chat-tasks'],
      swap: [['check-sd-145', 'check-sd-284'], ['check-sd-147', 'check-sd-285'], ['check-sd-148', 'check-sd-286']] },
    { id: 'sd-scenario-notifications', sheet: 'sheet-sds-notify-guide', lead: ['card-sds-notify-start'], tail: ['sheet-sds-notify-tasks'],
      swap: [['check-sd-153', 'check-sd-291'], ['check-sd-154', 'check-sd-292'], ['check-sd-155', 'check-sd-293'], ['check-sd-160', 'check-sd-294']] },
    { id: 'sd-scenario-file-sync', sheet: 'sheet-sds-sync-guide', lead: ['card-sds-sync-start'], tail: ['sheet-sds-sync-tasks', 'sheet-sds-sync-large-files', 'sheet-sds-sync-offline-ride'],
      swap: [['check-sd-161', 'check-sd-287'], ['check-sd-163', 'check-sd-288'], ['check-sd-164', 'check-sd-289'], ['check-sd-165', 'check-sd-290']] },
    { id: 'sd-scenario-search', sheet: 'sheet-sds-search-guide', lead: ['card-sds-search-start'], tail: ['sheet-sds-search-tasks', 'sheet-sds-spatial-distance', 'sheet-sds-directory-open'],
      swap: [['check-sd-170', 'check-sd-295'], ['check-sd-171', 'check-sd-296'], ['check-sd-172', 'check-sd-297'], ['check-sd-173', 'check-sd-298'], ['check-sd-175', 'check-sd-299']] },
    { id: 'sd-scenario-payments-ledger', sheet: 'sheet-sds-pay-guide', lead: ['card-sds-pay-start'], tail: ['sheet-sds-pay-tasks'],
      swap: [['check-sd-177', 'check-sd-300'], ['check-sd-178', 'check-sd-301'], ['check-sd-182', 'check-sd-302']] },
    { id: 'sd-scenario-ride-matching', sheet: 'sheet-sds-ride-guide', lead: ['card-sds-ride-start'], tail: ['sheet-sds-ride-tasks', 'sheet-sds-spatial-distance'],
      swap: [['check-sd-185', 'check-sd-303'], ['check-sd-186', 'check-sd-304'], ['check-sd-187', 'check-sd-305'], ['check-sd-189', 'check-sd-306'], ['check-sd-190', 'check-sd-307'], ['check-sd-192', 'check-sd-308']] },
    { id: 'sd-scenario-metrics-pipeline', sheet: 'sheet-sds-metrics-guide', lead: ['card-sds-metrics-start'], tail: ['sheet-sds-metrics-tasks', 'sheet-sds-sync-offline-ride', 'sheet-sds-count-structures'],
      swap: [['check-sd-193', 'check-sd-309'], ['check-sd-194', 'check-sd-310'], ['check-sd-195', 'check-sd-311'], ['check-sd-197', 'check-sd-312'], ['check-sd-198', 'check-sd-313'], ['check-sd-200', 'check-sd-314']] },
    { id: 'lld-composition-inheritance', sheet: 'sheet-lld-compose-guide', lead: [], tail: [],
      swap: [['check-lld-01', 'check-lld-89'], ['check-lld-02', 'check-lld-90'], ['check-lld-08', 'check-lld-91']] },
    { id: 'lld-solid-cohesion-coupling', sheet: 'sheet-lld-solid-guide', lead: [], tail: [],
      swap: [['check-lld-09', 'check-lld-92'], ['check-lld-11', 'check-lld-93'], ['check-lld-12', 'check-lld-94'], ['check-lld-15', 'check-lld-95']] },
    { id: 'lld-class-interface-design', sheet: 'sheet-lld-roles-guide', lead: [], tail: [],
      swap: [['check-lld-18', 'check-lld-96'], ['check-lld-19', 'check-lld-97'], ['check-lld-21', 'check-lld-98'], ['check-lld-22', 'check-lld-99'], ['check-lld-24', 'check-lld-100']] },
    { id: 'lld-design-patterns', sheet: 'sheet-lld-patterns-guide', lead: [], tail: [],
      swap: [['check-lld-29', 'check-lld-101'], ['check-lld-30', 'check-lld-102'], ['check-lld-31', 'check-lld-103'], ['check-lld-32', 'check-lld-104']] },
    { id: 'lld-contracts-invariants-errors', sheet: 'sheet-lld-contract-guide', lead: [], tail: [],
      swap: [['check-lld-35', 'check-lld-105'], ['check-lld-36', 'check-lld-106'], ['check-lld-37', 'check-lld-107']] },
    { id: 'lld-injection-testability-refactoring', sheet: 'sheet-lld-inject-guide', lead: [], tail: [],
      swap: [['check-lld-41', 'check-lld-108'], ['check-lld-43', 'check-lld-109']] },
    { id: 'lld-scenario-parking-lot', sheet: 'sheet-lld-parking-guide', lead: [], tail: [],
      swap: [['check-lld-49', 'check-lld-110'], ['check-lld-50', 'check-lld-111']] },
    { id: 'lld-scenario-vending-machine', sheet: 'sheet-lld-vend-guide', lead: [], tail: [],
      swap: [['check-lld-61', 'check-lld-112'], ['check-lld-62', 'check-lld-113']] },
    { id: 'lld-concurrency-design', sheet: 'sheet-lld-locks-guide', lead: [], tail: [],
      swap: [['check-lld-65', 'check-lld-114']] },
    { id: 'lld-scenario-inventory-reservation', sheet: 'sheet-lld-stock-guide', lead: [], tail: [],
      swap: [['check-lld-73', 'check-lld-115'], ['check-lld-78', 'check-lld-116'], ['check-lld-79', 'check-lld-117']] }],
    hashes: { change: '039286b431f577e2cb04007a837d5ec38c656cf76cfcad5c3f1762fd8d9d510f', tree: '9a3d1c9e7b59d31172be1bfeff2cefbd6c76035803e082e5051f9f9946940685', navmap: '3a4e2f6f74ec44cdd663e1d7016ae98b84b2ce95f4f75b4821c0a5900f86855a' },
    packs: [['java-foundations', '1.43.0', 'ab3a787c9c6aca3a039fddce021b7c26c9832dbd7e6a1202bda66d3fe12ff674'], ['java-recall', '1.41.0', '8e7e086218307e664c012f7d3189057717688cb299420f425dbec58b7be4152d'], ['java-structures-guided', '1.23.0', '48e0ec9ce6851f181593a6575f4dab273dc530dcc6db7a1f58ded8d6dd90f623']] };
  const grow43 = (n, c) => { const m = new Map(c.swap); return { ...n, resources: [...c.lead, ...n.resources, ...c.tail], checkIds: n.checkIds.map(x => m.get(x) || x) }; };
  function change43Errors(ch, prev, canon) {
    if (!only(ch, ['contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges'])) return ['the change list has missing or unexpected fields'];
    if (ch.contract !== R43.contract || ch.treeFrom !== R43.from || ch.treeTo !== R43.to) return ['the change list is for another version'];
    if (!only(ch.navigationAppend, [])) return ['the change list may not change the navigation map'];
    const pairs = R43.nodes.flatMap(c => c.swap); if (pairs.length !== 74 || new Set(pairs.flat()).size !== 148) return ['the list of retired questions is incomplete or names one twice'];
    const e = [], nodes = isObj(prev) && Array.isArray(prev.nodes) ? prev.nodes : [], at = new Map(nodes.map(n => [n.id, n])), want = [], parts = n => ({ resources: n.resources, checkIds: n.checkIds });
    for (const c of R43.nodes) { const o = at.get(c.id); if (!o) { e.push(c.id + ' is not in the baseline'); continue; } if (o.cheatSheetId !== c.sheet) e.push(c.id + ': the main sheet of the baseline differs');
      for (const [was, now] of c.swap) { if (!o.checkIds.includes(was)) e.push(`${c.id}: ${was} is not in the baseline`); if (nodes.some(n => n.checkIds.includes(now))) e.push(`${c.id}: ${now} is already listed`); }
      for (const r of [...c.lead, ...c.tail]) if (nodes.some(n => n.resources.includes(r) || n.cheatSheetId === r)) e.push(`${c.id}: ${r} is already listed`);
      want.push({ id: c.id, before: parts(o), after: parts(grow43(o, c)), added: { resources: [...c.lead, ...c.tail], checkIds: c.swap.map(x => x[1]) }, retiredFromTopic: { resources: [], checkIds: c.swap.map(x => x[0]) }, sheetBefore: c.sheet, sheetAfter: c.sheet }); }
    return e.length ? e : same(ch.nodeChanges, want, canon) ? [] : ['the change list differs from the twenty approved topic changes'];
  }
  /* prev = the 1.42.0 tree, already accepted by its own chain. The whole tree must equal it with these twenty topic changes. */
  function vTree43(t, prev, ch, ids, vocab, deps) {
    if (!isObj(t) || !Array.isArray(t.nodes)) return ['tree is not an object'];
    if (t.requiresContract !== R43.contract) return [`tree ${R43.to} must carry requiresContract "${R43.contract}"`];
    if (t.treeVersion !== R43.to) return [`expected tree ${R43.to}, got ${t.treeVersion}`];
    if (!isObj(prev) || prev.treeVersion !== R43.from || prev.requiresContract !== R43.contract) return [`tree ${R43.to} needs the ${R43.from} baseline`];
    const ce = change43Errors(ch, prev, deps.canon); if (ce.length) return ce;
    const { requiresContract, ...rest } = t, e = deps.vTree(rest, ids, vocab); if (e.length) return e;
    const by = new Map(R43.nodes.map(c => [c.id, c])), want = { ...prev, treeVersion: R43.to, nodes: prev.nodes.map(n => by.has(n.id) ? grow43(n, by.get(n.id)) : n) };
    if (same(want, t, deps.canon)) return [];
    if (want.nodes.map(n => n.id).join() !== t.nodes.map(n => n.id).join()) e.push('the topic list differs from the authorized list');
    const got = new Map(t.nodes.map(n => [n.id, n])); for (const n of want.nodes) if (got.has(n.id) && !same(n, got.get(n.id), deps.canon)) e.push(n.id + ': differs from the authorized change');
    return e.length ? e : ['the tree differs from the authorized change'];
  }
  function vNav43(m, prev, tree, deps) {
    if (!isObj(m) || !isObj(m.categories)) return ['navigation map is missing'];
    if (m.requiresContract !== R43.contract) return [`navigation map ${R43.to} lacks the ${R43.contract} marker`];
    if (m.treeVersion !== R43.to || !isObj(tree) || tree.treeVersion !== R43.to || !isObj(prev) || prev.treeVersion !== R43.from) return ['navigation map version does not match its tree or baseline'];
    const e = [...deps.validateNavMap(m, tree).errors]; if (!same({ ...prev, treeVersion: R43.to }, m, deps.canon)) e.push('navigation map differs from the authorized change');
    return e;
  }
  /* The same test as frozen37, for 1.43.0. */
  function frozen43(got) {
    for (const [k, x] of Object.entries(R43.hashes)) if (got[k] !== 'sha256:' + x) return `the bundled ${k} of ${R43.to} is not the approved one`;
    return JSON.stringify(got.packs) === JSON.stringify(R43.packs.map(([i, v, x]) => [i, v, 'sha256:' + x])) ? '' : `the packs of ${R43.to} are not the approved ones`;
  }
  /* What must be stored before 1.33.0 is used. need: [{packId, version, hash, items: [[ref, hash]]}]; recs: installed pack records; items: Map(ref -> stored item record); rehash: Map(ref -> hash recomputed from the stored content) for the added and changed items. */
  function installErrors(need, recs, items, rehash, rejected, badPacks) {
    const out = [], rej = rejected || new Map();
    for (const p of need) {
      const rec = recs.find(r => r.id === p.packId), v = rec && (rec.installed || []).find(x => x.packVersion === p.version);
      const miss = p.items.filter(([r]) => !items.has(r) && !rej.has(r)).length, bad = p.items.filter(([r, hh]) => rej.has(r) || items.has(r) && (items.get(r).contentHash !== hh || (rehash.has(r) && rehash.get(r) !== hh))).map(x => x[0]);
      if (badPacks && badPacks.has(p.packId)) out.push(`${p.packId}: the stored version list failed its check (${badPacks.get(p.packId)})`);
      if (v && v.hash !== p.hash) out.push(`${p.packId} ${p.version} is stored with different content`);
      if (bad.length) out.push(`${p.packId}: ${bad.length} stored item${bad.length === 1 ? ' does' : 's do'} not match the approved content (${bad.slice(0, 3).join(', ')})`);
      if (miss) out.push(`${p.packId} ${p.version}: ${miss} of ${p.items.length} items are not installed`); else if (!v) out.push(`${p.packId} ${p.version}: the install was not completed`);
    }
    return out;
  }
  /* C23-R1. One stored item record: its key, wrapper, embedded item, own hash and (when the version ships with the app) the approved hash and pack must all agree. key: the storage key; hash: recomputed from r.item; ok: {hash, packId} or undefined. Returns '' or the reason. */
  const whole = n => Number.isSafeInteger(n) && n > 0;
  function itemRecError(key, r, hash, ok) {
    if (!isObj(r) || !isObj(r.item)) return 'the record is malformed';
    if (typeof r.itemId !== 'string' || !whole(r.itemVersion) || typeof r.packId !== 'string' || typeof r.packVersion !== 'string') return 'the record is malformed';
    if (r.id !== key || r.id !== `${r.itemId}@v${r.itemVersion}`) return 'its stored identity does not match its key';
    if (r.item.id !== r.itemId || r.item.itemVersion !== r.itemVersion) return 'its stored identity does not match its content';
    if (r.contentHash !== hash) return 'its content does not match its recorded hash';
    if (ok && ok.hash !== hash) return 'its content does not match the approved content';
    if (ok && ok.packId !== r.packId) return 'it names a different pack than the approved one';
    return '';
  }
  /* C27: the key of a stored pack record. `<pack id>` is the record used up to C26, holding many versions; it is read as it is and never written again. `<pack id>@<version>` holds exactly one version, so no record grows with the number of versions. */
  function packKey(key) { const s = String(key), i = s.indexOf('@'), v = i < 0 ? null : s.slice(i + 1); return { id: i < 0 ? s : s.slice(0, i), version: v, ok: i < 0 || i > 0 && /^\d+\.\d+\.\d+$/.test(v) }; }
  /* C27: one logical record per pack from checked records of both forms. -> {packs, bad: Map(pack id -> reason)}. A version found in both forms counts once and must be the same version. */
  function mergePacks(recs) {
    const by = new Map(), bad = new Map(), two = recs.filter(r => packKey(r.id).version !== null).sort((a, b) => { const x = String(a.installed[0].importedAt), y = String(b.installed[0].importedAt); if (x !== y) return x < y ? -1 : 1; const p = a.installed[0].packVersion.split('.').map(Number), q = b.installed[0].packVersion.split('.').map(Number); return p[0] - q[0] || p[1] - q[1] || p[2] - q[2]; });
    for (const r of [...recs.filter(r => packKey(r.id).version === null), ...two]) { const id = packKey(r.id).id, m = by.get(id) || by.set(id, { id, schemaVersion: 1, installed: [] }).get(id);
      for (const v of r.installed) { const o = m.installed.find(x => x.packVersion === v.packVersion); if (!o) m.installed.push(v); else if (o.hash !== v.hash || o.itemRefs.join(' ') !== v.itemRefs.join(' ')) bad.set(id, `version ${v.packVersion} is recorded twice with different content`); } }
    return { packs: [...by.values()].filter(p => !bad.has(p.id)), bad };
  }
  /* One stored pack record. ok: Map(version -> {hash, refs}) of approved versions; refs is the ordered list joined by a space. hashOwner: Map(approved pack hash -> pack id); a pack hash covers the pack id, so an approved hash under another id is a renamed record. */
  function packRecError(key, r, ok, hashOwner) {
    if (!isObj(r) || !Array.isArray(r.installed)) return 'the record is malformed';
    const pk = packKey(key); if (r.id !== key || !pk.ok) return 'its stored identity does not match its key';
    if (pk.version !== null && (r.installed.length !== 1 || !isObj(r.installed[0]) || r.installed[0].packVersion !== pk.version)) return 'it must hold exactly the version named by its key';
    const seen = new Set();
    for (const v of r.installed) {
      if (!isObj(v) || typeof v.packVersion !== 'string' || typeof v.hash !== 'string' || !Array.isArray(v.itemRefs) || v.itemRefs.some(x => typeof x !== 'string' || !/^[^@\s]+@v[1-9]\d*$/.test(x)) || new Set(v.itemRefs).size !== v.itemRefs.length) return 'a version entry is malformed';
      if (!/^sha256:[0-9a-f]{64}$/.test(v.hash)) return `version ${v.packVersion} has no valid hash`; /* C27-R1 (Q2) */
      if (v.pack !== undefined && (!isObj(v.pack) || v.pack.items !== undefined || v.pack.packId !== pk.id || v.pack.packVersion !== v.packVersion || v.pack.title !== v.title || v.pack.visibility !== v.visibility)) return `the pack details of version ${v.packVersion} do not match it`;
      if (seen.has(v.packVersion)) return `version ${v.packVersion} is listed twice`; seen.add(v.packVersion);
      if (hashOwner && hashOwner.has(v.hash) && hashOwner.get(v.hash) !== pk.id) return `version ${v.packVersion} belongs to pack ${hashOwner.get(v.hash)}`;
      for (const [n, x] of ok || []) if (x.hash === v.hash && n !== v.packVersion) return `version ${v.packVersion} carries the hash of version ${n}`; /* a pack hash covers its version */
      const a = ok && ok.get(v.packVersion);
      if (a && v.hash !== a.hash) return `version ${v.packVersion} does not match the approved pack`;
      if (a && v.itemRefs.join(' ') !== a.refs) return `the item list of version ${v.packVersion} does not match the approved list`;
    }
    return '';
  }
  /* C23-R2. The relationship between a stored item and its owning pack. lists(records): Map(pack id -> Map(version -> Set(refs))) of checked pack records; known: the same for versions whose list is approved or being installed.
     Returns {state, why}: 'active' = the named pack version contains the item and a completed install of that pack lists it; 'pending' = the named version is known to contain it, but no completed install lists it yet (an interrupted install); 'invalid' = the named version is unknown or does not contain it. */
  const lists = recs => new Map(recs.map(r => [r.id, new Map(r.installed.map(v => [v.packVersion, new Set(v.itemRefs)]))]));
  function itemOwner(r, stored, known) {
    const own = stored.get(r.packId), k = known.get(r.packId), L = (own && own.get(r.packVersion)) || (k && k.get(r.packVersion));
    if (!L) return { state: 'invalid', why: `its pack version ${r.packId} ${r.packVersion} is not recorded` };
    if (!L.has(r.id)) return { state: 'invalid', why: `it does not belong to its pack version ${r.packId} ${r.packVersion}` };
    return own && [...own.values()].some(x => x.has(r.id)) ? { state: 'active', why: '' } : { state: 'pending', why: `the install of ${r.packId} was not completed` };
  }
  return { vTree33, vNav33, change34Errors, vTree34, vNav34, change35Errors, vTree35, vNav35, change36Errors, vTree36, vNav36, change37Errors, vTree37, vNav37, frozen37, change38Errors, vTree38, vNav38, frozen38, change39Errors, vTree39, vNav39, frozen39, change40Errors, vTree40, vNav40, frozen40, change41Errors, vTree41, vNav41, frozen41, change42Errors, vTree42, vNav42, frozen42, change43Errors, vTree43, vNav43, frozen43, installErrors, itemRecError, packRecError, packKey, mergePacks, lists, itemOwner };
})();
if (typeof module !== 'undefined') module.exports = SUCC;
