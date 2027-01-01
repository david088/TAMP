# Damaged P2 inputs: the build must refuse every one. usage: python3 tests/tamper37.py <empty work folder>
import json, hashlib, shutil, subprocess, os, sys, pathlib
from concurrent.futures import ThreadPoolExecutor
H = pathlib.Path(__file__).resolve().parent.parent; R = pathlib.Path(sys.argv[1]); R.mkdir(parents=True, exist_ok=True); CP = 'content/p2r/'
canon = lambda o: json.dumps(o, sort_keys=True, separators=(',', ':'), ensure_ascii=True).replace('\x7f', '\\u007f')
ch = lambda o: 'sha256:' + hashlib.sha256(canon(o).encode()).hexdigest()
F, C, G, T, N, X, MF = 'java-foundations-1.41.0.json', 'java-recall-1.39.0.json', 'java-structures-guided-1.23.0.json', 'tree-1.41.0.json', 'navmap-1.41.0.json', 'change-1.41.0.json', 'CHANGE-MANIFEST.json'
def text(f, a, b):
    def g(w): p = w/f; d = p.read_text(); assert a in d, (f, a); p.write_text(d.replace(a, b, 1))
    return g
def man(edit):  # edit the manifest and correct the pin in build.py
    def g(w):
        p = w/CP/MF; was = p.read_bytes(); m = json.loads(was); edit(m); now = json.dumps(m, ensure_ascii=False).encode(); p.write_bytes(now); q = w/'build.py'; b = q.read_text(); x = hashlib.sha256(was).hexdigest(); assert x in b; q.write_text(b.replace(x, hashlib.sha256(now).hexdigest()))
    return g
def deep(f, edit):  # edit one file and correct every hash in the manifest and the pin
    def g(w):
        p = w/CP/f; o = json.loads(p.read_text()); edit(o); b = json.dumps(o, ensure_ascii=False).encode(); p.write_bytes(b)
        def e(m):
            m['files'][f] = {'bytes': len(b), 'sha256': hashlib.sha256(b).hexdigest(), 'canonicalHash': ch(o)}
            if 'items' in o:
                at = {(i['id'], i['itemVersion']): i for i in o['items']}
                for i in m['items']:
                    if i['pack'] == o['packId'] and (i['id'], i['itemVersion']) in at: i['finalHash'] = ch(at[(i['id'], i['itemVersion'])])
        man(e)(w)
    return g
def sw(a, b):
    def e(o): i = o['items']; i[a], i[b] = i[b], i[a]
    return e
def ttl(k):
    def e(o): o['items'][k]['title'] += '.'
    return e
def prev(m): m['priorPacksToAppend'][0]['refs'] = ' '.join(reversed(m['priorPacksToAppend'][0]['refs'].split()))
Z = 'sha256:' + '1' * 64
def g116(f):  # the mandatory list of the guided pack 1.22.0
    def e(m): x = next(p for p in m['priorPacksToAppend'] if p['packId'] == 'java-structures-guided'); f(m['priorPacksToAppend'], x)
    return e
def cutref(l, x): x['refs'] = ' '.join(x['refs'].split()[:-1])
def dupref(l, x): r = x['refs'].split(); x['refs'] = ' '.join(r[:-1] + [r[0]])
B = ', pin corrected'; Q = ', hashes corrected'
cases = [('lessons pack: one character', text(CP+F, 'card-matrix-turn', 'card-matrix-turm')), ('checks pack: one character', text(CP+C, 'check-matrix-01', 'check-matrix-0x')), ('exercises pack: one character', text(CP+G, 'java-39a-pages', 'java-39a-pagez')), ('change list', text(CP+X, 'check-graphs-05', 'check-graphs-04')), ('tree', text(CP+T, 'sheet-graph-choose', 'sheet-graph-choosf')), ('navigation map version', text(CP+N, '1.41.0', '1.40.0')), ('manifest', text(CP+MF, '1.41.0', '1.41.1')),
  ('the guided 1.22.0 list omitted' + B, man(g116(lambda l, x: l.remove(x)))), ('the guided 1.22.0 list twice' + B, man(g116(lambda l, x: l.append(x)))), ('the guided 1.22.0 list with 115 references' + B, man(g116(cutref))), ('the guided 1.22.0 list with one reference twice' + B, man(g116(dupref))), ('the guided 1.22.0 list with another hash' + B, man(g116(lambda l, x: x.update(hash=Z)))),
  ('the lessons list reordered' + B, man(prev)), ('the checks list omitted' + B, man(lambda m: m['priorPacksToAppend'].pop(1))), ('another baseline' + B, man(lambda m: m['baseline']['contentHashes'].update(tree=Z))), ('an addition with another hash' + B, man(lambda m: m['items'][0].update(finalHash=Z))), ('an addition not declared' + B, man(lambda m: m['items'].pop())), ('a revised item declared' + B, man(lambda m: m['changedItems'].append({'id': 'card-arrays'}))), ('a retired question declared' + B, man(lambda m: m['retiredFromTopic'].append({'id': 'check-heap-01'}))), ('a topic title left out' + B, man(lambda m: m['nodeChanges'][4]['after'].pop('title'))),
  ('an earlier lesson altered' + Q, deep(F, ttl(5))), ('two earlier lessons swapped' + Q, deep(F, sw(5, 6))), ('an earlier question removed' + Q, deep(C, lambda o: o['items'].pop(5))), ('an earlier exercise altered' + Q, deep(G, ttl(5))), ('two added questions swapped' + Q, deep(C, sw(-1, -2))), ('two added exercises swapped' + Q, deep(G, sw(-1, -2))), ('an added lesson twice' + Q, deep(F, lambda o: o['items'].append(o['items'][-1]))), ('wrong pack version' + Q, deep(G, lambda o: o.update(packVersion='1.24.0'))), ('wrong pack owner' + Q, deep(C, lambda o: o.update(packId='java-foundations'))),
  ('C36 lessons pack', text('content/p1r/java-foundations-1.40.0.json', 'card-arrays', 'card-arrayz')), ('C36 exercises pack', text('content/cp5/java-structures-guided-1.22.0.json', 'java-37a-cable', 'java-37a-cablf')), ('C36 tree', text('content/p1r/tree-1.40.0.json', 'check-trees-05', 'check-trees-04')), ('C36 change list', text('content/p1r/change-1.40.0.json', 'check-sd-230', 'check-sd-050')), ('an extra file', lambda w: (w/CP/'draft.json').write_text('{}'))]
def copy(n):
    w = R/n; w.mkdir(); shutil.copy(H/'build.py', w)
    for d in ('src', 'content'): shutil.copytree(H/d, w/d)
    return w
def build(w): return subprocess.run([sys.executable, str(w/'build.py'), str(w/'out')], capture_output=True, text=True)
def run(t):
    n, (name, f) = t; w = copy(str(n)); f(w); r = build(w); ok = r.returncode != 0 and not (w/'out'/'index.html').exists(); shutil.rmtree(w); return ('PASS ' if ok else 'FAIL ') + name + ': ' + (r.stderr or r.stdout).strip().split('\n')[-1]
w = copy('sub'); deep(F, ttl(-1))(w); r = build(w); print('INFO an addition altered, manifest, hashes and pin all recomputed: build exit', r.returncode, '(the page must refuse it: tests/c37.js PART=sub)')
w = copy('prior'); text('build.py', "'priorPacks': m41['priorPacksToAppend']", "'priorPacks': m41['priorPacksToAppend'][:2]")(w); r = build(w); print('INFO control page whose embedded change list lacks guided 1.22.0 (made by altering build.py itself): build exit', r.returncode, '(what happens then: tests/c37.js PART=prior)')
with ThreadPoolExecutor(4) as x: o = list(x.map(run, enumerate(cases)))
print('\n'.join(o)); print(sum(l.startswith('PASS') for l in o), 'of', len(o))
