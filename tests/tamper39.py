# Damaged P4 inputs: the build must refuse every one. usage: python3 tests/tamper39.py <empty work folder> [pages|builds|pairs]
# pages: makes the altered pages that c39.js needs (sub, prior, omit). builds: single damaged inputs, whole builds. pairs: each of the 74 retirements damaged in seven ways.
import json, hashlib, shutil, subprocess, os, sys, pathlib, re
from concurrent.futures import ThreadPoolExecutor
H = pathlib.Path(__file__).resolve().parent.parent; R = pathlib.Path(sys.argv[1]); R.mkdir(parents=True, exist_ok=True); CP = 'content/p4r/'; WHAT = sys.argv[2:] or ['pages', 'builds', 'pairs']
canon = lambda o: json.dumps(o, sort_keys=True, separators=(',', ':'), ensure_ascii=True).replace('\x7f', '\\u007f')
ch = lambda o: 'sha256:' + hashlib.sha256(canon(o).encode()).hexdigest()
F, C, T, N, X, MF, OF = 'java-foundations-1.43.0.json', 'java-recall-1.41.0.json', 'tree-1.43.0.json', 'navmap-1.43.0.json', 'change-1.43.0.json', 'CHANGE-MANIFEST.json', 'RETIREMENT-ORACLE.json'; Z = 'sha256:' + '1' * 64
def text(f, a, b, n=1):
    def g(w): p = w/f; d = p.read_text(); assert a in d, (f, a); p.write_text(d.replace(a, b, n))
    return g
def pinned(f, edit):  # edit one pinned file and correct its pin in build.py
    def g(w):
        p = w/CP/f; was = p.read_bytes(); m = json.loads(was); edit(m); now = json.dumps(m, ensure_ascii=False).encode(); p.write_bytes(now); q = w/'build.py'; b = q.read_text(); x = hashlib.sha256(was).hexdigest(); assert x in b; q.write_text(b.replace(x, hashlib.sha256(now).hexdigest()))
    return g
def man(edit): return pinned(MF, edit)
def deep(f, edit, more=None):  # edit one file and correct every hash in the manifest and the pin
    def g(w):
        p = w/CP/f; o = json.loads(p.read_text()); edit(o); b = json.dumps(o, ensure_ascii=False).encode(); p.write_bytes(b)
        def e(m):
            m['files'][f] = {'bytes': len(b), 'sha256': hashlib.sha256(b).hexdigest(), 'canonicalHash': ch(o)}
            if 'items' in o:
                at = {(i['id'], i['itemVersion']): i for i in o['items']}
                for i in m['items']:
                    if i['pack'] == o['packId'] and (i['id'], i['itemVersion']) in at: i['finalHash'] = ch(at[(i['id'], i['itemVersion'])])
            if f == X: m.update({k: o[k] for k in ('treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges')})
            if more: more(m)
        man(e)(w)
    return g
def sw(a, b):
    def e(o): i = o['items']; i[a], i[b] = i[b], i[a]
    return e
def ttl(k):
    def e(o): o['items'][k]['title'] += '.'
    return e
def refs(k, f):
    def e(m): x = m['priorPacksToAppend'][k]; x['refs'] = ' '.join(f(x['refs'].split()))
    return e
def back(o):  # a revised sheet takes the earlier text but keeps its place
    was = {i['id']: i for i in json.loads((H/'content/p3r/java-foundations-1.42.0.json').read_text())['items']}
    for k, i in enumerate(o['items']):
        if i['id'] == 'sheet-sds-link-guide': o['items'][k] = was[i['id']]
def skip(o):
    for i in o['items']:
        if i['id'] == 'sheet-sds-link-guide': i['itemVersion'] = 4
def lost(o): return lambda m: m['historicalItemHashes'].pop('sheet-sds-link-guide@v2')
B = ', pin corrected'; Q = ', hashes corrected'
cases = [('lessons pack: one character', text(CP+F, 'card-sds-link-start', 'card-sds-link-stars')), ('checks pack: one character', text(CP+C, 'check-sd-270', 'check-sd-27x')), ('change list', text(CP+X, 'check-sd-270', 'check-sd-271')), ('tree', text(CP+T, 'sheet-sds-link-tasks', 'sheet-sds-link-taskz')), ('navigation map version', text(CP+N, '1.43.0', '1.42.0')), ('manifest', text(CP+MF, '1.43.0', '1.43.1')), ('the list of QA: one character', text(CP+OF, 'check-sd-270', 'check-sd-279')), ('the list of QA missing', lambda w: (w/CP/OF).unlink()),
  ('draft hashes in place of the final hashes' + B, man(lambda m: [i.update(finalHash=i['draftHash']) for i in m['items']])), ('the lessons list omitted' + B, man(lambda m: m['priorPacksToAppend'].pop(0))), ('the checks list omitted' + B, man(lambda m: m['priorPacksToAppend'].pop())), ('the lessons list twice' + B, man(lambda m: m['priorPacksToAppend'].append(m['priorPacksToAppend'][0]))), ('the lessons list with 1,490 references' + B, man(refs(0, lambda r: r[:-1]))), ('the checks list with one reference twice' + B, man(refs(1, lambda r: r[:-1] + [r[0]]))), ('the checks list reordered' + B, man(refs(1, lambda r: r[::-1]))), ('another baseline' + B, man(lambda m: m['baseline']['contentHashes'].update(tree=Z))), ('another vocabulary' + B, man(lambda m: m['baseline']['contentHashes'].update(vocabulary=Z))), ('another retained guided pack' + B, man(lambda m: m['retainedPacks'][0].update(version='1.24.0'))), ('no retained guided pack' + B, man(lambda m: m['retainedPacks'].clear())), ('a moved link declared' + B, man(lambda m: m['movedLinks'].append({'id': 'card-heap'}))),
  ('an earlier sheet version with another hash' + B, man(lambda m: m['historicalItemHashes'].update({'sheet-sds-link-guide@v2': Z}))), ('an earlier sheet version not listed' + B, man(lambda m: m['historicalItemHashes'].pop('sheet-sds-link-guide@v2'))), ('a revised sheet not declared' + B, man(lambda m: m['changedItems'].pop())), ('an addition not declared' + B, man(lambda m: m['items'].pop())), ('a changed topic left out' + B, man(lambda m: m['nodeChanges'].pop())), ('a topic left out of manifest and change list' + Q, deep(X, lambda o: o['nodeChanges'].pop())),
  ('a revised sheet with its earlier version' + Q, deep(F, back)), ('a revised sheet that skips a version' + Q, deep(F, skip)), ('an earlier lesson altered' + Q, deep(F, ttl(5))), ('two earlier lessons swapped' + Q, deep(F, sw(5, 6))), ('an earlier question removed' + Q, deep(C, lambda o: o['items'].pop(5))), ('two added questions swapped' + Q, deep(C, sw(-1, -2))), ('an added lesson twice' + Q, deep(F, lambda o: o['items'].append(o['items'][-1]))), ('wrong pack version' + Q, deep(F, lambda o: o.update(packVersion='1.44.0'))), ('wrong pack owner' + Q, deep(C, lambda o: o.update(packId='java-foundations'))),
  ('C38 lessons pack', text('content/p3r/java-foundations-1.42.0.json', 'card-arrays', 'card-arrayz')), ('C38 tree', text('content/p3r/tree-1.42.0.json', 'check-graphs-05', 'check-graphs-04')), ('an extra file', lambda w: (w/CP/'draft.json').write_text('{}')),
  ('program: the refusal does not use the 74 questions', text('src/app.js', ': RET43().includes(id) ? [CH43()] : null', ': null')), ('program: the history does not use them', text('src/app.js', ', ...(inUse(CH43()) ? of(CH43()) : [])]; return ids;', ']; return ids;')), ('program: the check of saved references does not use them', text('src/app.js', '...RET40(), ...RET43(), ...[', '...RET40(), ...[')), ('program: the list itself is empty', text('src/app.js', 'RET43 = () => CH43().change.nodeChanges.flatMap(c => c.retiredFromTopic.checkIds);', 'RET43 = () => [];'))]
def copy(n):
    w = R/n; w.mkdir(); shutil.copy(H/'build.py', w); shutil.copytree(H/'src', w/'src'); (w/'content').mkdir()
    for d in (H/'content').iterdir():
        if d.name in ('p4r', 'p3r'): shutil.copytree(d, w/'content'/d.name)
        else: (w/'content'/d.name).symlink_to(d)
    return w
def build(w): return subprocess.run([sys.executable, str(w/'build.py'), str(w/'out')], capture_output=True, text=True)
def last(r): return (r.stderr or r.stdout).strip().split('\n')[-1]
def run(t):
    n, (name, f) = t; w = copy(f'b{n}'); f(w); r = build(w); ok = r.returncode != 0 and 'Traceback' not in r.stderr and not (w/'out'/'index.html').exists(); return ('PASS ' if ok else 'FAIL ') + name + ': ' + last(r)
bad = 0
if 'pages' in WHAT:
    w = copy('sub'); deep(F, ttl(-1))(w); r = build(w); print('INFO an addition altered, manifest, hashes and pin all recomputed: build exit', r.returncode, '(the page must refuse it: tests/c39.js PART=sub)')
    for n, k in (('lessons', '[1:]'), ('questions', '[:1]')):
        w = copy('prior-' + n); text('build.py', "'priorPacks': m43['priorPacksToAppend']", "'priorPacks': m43['priorPacksToAppend']" + k)(w); r = build(w); print(f'INFO control page whose embedded change list lacks the earlier {n} list (made by altering build.py itself): build exit', r.returncode, f'(what happens then: tests/c39.js PART=prior TAG=-{n})')
    # a copy of the finished page in which single questions can be left out of one use of the list; the build refuses such a program, so the page itself is altered
    p = subprocess.run([sys.executable, str(H/'build.py'), str(R/'omit')], capture_output=True, text=True); f = R/'omit'/'index.html'; h = f.read_text(); skipf = lambda k: f".filter(i => !((window.__omit || {{}}).{k} || []).includes(i))"
    for a, b in ((': RET43().includes(id) ? [CH43()] : null', f": RET43(){skipf('why')}.includes(id) ? [CH43()] : null"), ('...(inUse(CH43()) ? of(CH43()) : [])]; return ids;', f"...(inUse(CH43()) ? of(CH43()){skipf('past')} : [])]; return ids;"), ('...RET43(), ...[', f"...RET43(){skipf('hist')}, ...["), ('const histIds = () => _hist || (_hist =', 'const histIds = () => (_hist =')): assert h.count(a) == 1, a; h = h.replace(a, b)
    f.write_text(h); print('INFO copy of the page for the omission tests: build exit', p.returncode)
if 'builds' in WHAT:
    with ThreadPoolExecutor(4) as x: o = list(x.map(run, enumerate(cases)))
    print('\n'.join(o)); k = sum(l.startswith('PASS') for l in o); bad += len(o) - k; print(k, 'of', len(o))
if 'pairs' in WHAT:  # build.py runs once up to the P4 section; then the unchanged P4 section runs in a separate process for each damaged copy of the P4 folder and of src
    src = (H/'build.py').read_text(); cut = src.index('# P4 (common design cases'); end = src.index("bundle = '{vocab:"); sys.argv = [str(H/'build.py'), str(R/'none')]; ns = {'__file__': str(H/'build.py'), '__name__': 'build'}; exec(compile(src[:cut], 'build.py', 'exec'), ns); sec = src[cut:end]
    O = json.loads((H/CP/OF).read_text()); ids = list(O); rel = json.loads((H/CP/MF).read_text()); own = {n: (H/CP/n).read_bytes() for n in os.listdir(H/CP)}; prog = {n: (H/'src'/n).read_text() for n in ('successor.js', 'app.js')}
    def nc(m, t): return next(n for n in m['nodeChanges'] if n['id'] == t)
    def rr(m, i): return next(r for r in m['retiredFromTopic'] if r['id'] == i)
    def drop(n, i, new): n['retiredFromTopic']['checkIds'] = [x for x in n['retiredFromTopic']['checkIds'] if x != i]; n['added']['checkIds'] = [x for x in n['added']['checkIds'] if x != new]; n['after']['checkIds'] = [i if x == new else x for x in n['after']['checkIds']]
    def forms(i, j):  # i: this question, j: the next one
        x, y = O[i], O[j]; a, b = x['replacedBy'], y['replacedBy']; t, u = x['topic'], y['topic']
        def mp(f): return {'m': f}
        def every(m, tr):  # left out everywhere: manifest, change list and tree agree with one another
            m['retiredFromTopic'].remove(rr(m, i)); drop(nc(m, t), i, a)
            for n in tr['nodes']: n['checkIds'] = [i if q == a else q for q in n['checkIds']]
        def swapall(m, tr):  # the replacements of two questions exchanged everywhere
            f = lambda q: b if q == a else a if q == b else q; rr(m, i)['replacedBy'] = b; rr(m, j)['replacedBy'] = a
            for n in m['nodeChanges']: n['added']['checkIds'] = [f(q) for q in n['added']['checkIds']]; n['after']['checkIds'] = [f(q) for q in n['after']['checkIds']]
            for n in tr['nodes']: n['checkIds'] = [f(q) for q in n['checkIds']]
        return {'omitted in the manifest': mp(lambda m, tr: m['retiredFromTopic'].remove(rr(m, i))), 'omitted everywhere, all hashes corrected': mp(every), 'another replacement': mp(lambda m, tr: rr(m, i).update(replacedBy=b)), 'two replacements exchanged everywhere, all hashes corrected': mp(swapall), 'another topic': mp(lambda m, tr: rr(m, i).update(topic='trees')), 'answers transfer': mp(lambda m, tr: rr(m, i).update(answersTransfer=True)), 'another hash': mp(lambda m, tr: rr(m, i).update(hash=Z)),
          'omitted in the program': {'s': lambda s: s.replace(f"['{i}', '{a}'], ", '', 1) if f"['{i}', '{a}'], " in s else s.replace(f", ['{i}', '{a}']", '', 1) if f", ['{i}', '{a}']" in s else s.replace(f"['{i}', '{a}']", '', 1)}, 'another replacement in the program': {'s': lambda s: s.replace(f"['{i}', '{a}']", f"['{i}', '{b}']", 1)}}
    def child(k, i, name, e):
        w = R/f'p{k}'; (w/'p4r').mkdir(parents=True); (w/'src').mkdir(); f = dict(own); s = dict(prog); code = sec
        if 's' in e: s['successor.js'] = e['s'](prog['successor.js']); assert s['successor.js'] != prog['successor.js']
        else:
            m = json.loads(own[MF]); tr = json.loads(own[T]); t0, x0 = canon(tr), canon(m['nodeChanges']); e['m'](m, tr)
            def put(n, o): d = json.dumps(o, ensure_ascii=False).encode(); f[n] = d; m['files'][n] = {'bytes': len(d), 'sha256': hashlib.sha256(d).hexdigest(), 'canonicalHash': ch(o)}
            if canon(tr) != t0: put(T, tr)
            if canon(m['nodeChanges']) != x0: put(X, {q: m[q] for q in ('contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges')})
            f[MF] = json.dumps(m, ensure_ascii=False).encode(); code = sec.replace(hashlib.sha256(own[MF]).hexdigest(), hashlib.sha256(f[MF]).hexdigest())
        for n, d in f.items():
            if n in (F, C): (w/'p4r'/n).symlink_to(H/CP/n)
            else: (w/'p4r'/n).write_bytes(d)
        for n, d in s.items(): (w/'src'/n).write_text(d)
        code = code.replace("P4R = C/'p4r'", f"P4R = pathlib.Path({str(w/'p4r')!r})"); ns['d'] = w/'src'
        try: exec(compile(code, 'P4 section', 'exec'), ns)
        except SystemExit as z: return str(z.code)
        return 'ACCEPTED'
    jobs = [(i, n, e) for k, i in enumerate(ids) for n, e in forms(i, ids[(k + 1) % 74]).items()]
    def part(q):
        out = []
        for k in range(q, len(jobs), 4):
            r, wr = os.pipe(); pid = os.fork()
            if not pid:
                try: m = child(k, *jobs[k])
                except BaseException as z: m = 'ERROR ' + repr(z)
                os.write(wr, m.encode()); os._exit(0)
            os.close(wr); m = os.read(r, 4000).decode(); os.close(r); os.waitpid(pid, 0); out.append((k, m))
        return out
    same = None; pid = os.fork()
    if not pid: ns['d'] = H/'src'; exec(compile(sec, 'P4 section', 'exec'), ns); os._exit(0)
    print('control: the unchanged section', 'accepted' if os.waitpid(pid, 0)[1] == 0 else 'REFUSED')
    import multiprocessing as mp; ctx = mp.get_context('fork')
    with ctx.Pool(4) as pool: res = dict(x for l in pool.map(part, range(4)) for x in l)
    by = {}
    for k, (i, n, e) in enumerate(jobs): ok = res[k].startswith('P4: '); by.setdefault(n, []).append((i, ok, res[k]))
    for n, a in by.items(): k = sum(x[1] for x in a); bad += 74 - k; print('PASS' if k == 74 else 'FAIL', f'{n}: {k} of 74 refused; for example {a[0][0]}: {a[0][2][:150]}', [x for x in a if not x[1]][:2] or '')
    names = {n: q for n, q in zip(by, ('omittedInManifest', 'omittedEverywhere', 'wrongReplacement', 'exchangedEverywhere', 'wrongTopic', 'transfer', 'wrongHash', 'omittedInProgram', 'wrongInProgram'))}
    (R/'res-build.json').write_text(json.dumps({'buildRefuses_' + names[n]: {x[0]: x[1] for x in a} for n, a in by.items()}))
    print(len(jobs), 'damaged mappings,', bad, 'accepted or not clearly refused')
sys.exit(1 if bad else 0)
