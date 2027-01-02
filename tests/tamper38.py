# Damaged P3 inputs: the build must refuse every one. usage: python3 tests/tamper38.py <empty work folder>
import json, hashlib, shutil, subprocess, os, sys, pathlib
from concurrent.futures import ThreadPoolExecutor
H = pathlib.Path(__file__).resolve().parent.parent; R = pathlib.Path(sys.argv[1]); R.mkdir(parents=True, exist_ok=True); CP = 'content/p3r/'
canon = lambda o: json.dumps(o, sort_keys=True, separators=(',', ':'), ensure_ascii=True).replace('\x7f', '\\u007f')
ch = lambda o: 'sha256:' + hashlib.sha256(canon(o).encode()).hexdigest()
F, C, T, N, X, MF = 'java-foundations-1.42.0.json', 'java-recall-1.40.0.json', 'tree-1.42.0.json', 'navmap-1.42.0.json', 'change-1.42.0.json', 'CHANGE-MANIFEST.json'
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
def lst(k, f):  # one of the two earlier lists
    def e(m): x = m['priorPacksToAppend'][k]; f(m['priorPacksToAppend'], x)
    return e
def node(m, i): return next(n for n in m['nodeChanges'] if n['id'] == i)
def cutref(l, x): x['refs'] = ' '.join(x['refs'].split()[:-1])
def dupref(l, x): r = x['refs'].split(); x['refs'] = ' '.join(r[:-1] + [r[0]])
B = ', pin corrected'; Q = ', hashes corrected'
cases = [('lessons pack: one character', text(CP+F, 'card-redis-start', 'card-redis-stars')), ('checks pack: one character', text(CP+C, 'check-sd-324', 'check-sd-32x')), ('change list', text(CP+X, 'check-sd-321', 'check-sd-320')), ('tree', text(CP+T, 'sheet-redis-choose', 'sheet-redis-choosf')), ('navigation map version', text(CP+N, '1.42.0', '1.41.0')), ('manifest', text(CP+MF, '1.42.0', '1.42.1')),
  ('the lessons list omitted' + B, man(lst(0, lambda l, x: l.remove(x)))), ('the checks list omitted' + B, man(lst(1, lambda l, x: l.remove(x)))), ('the lessons list twice' + B, man(lst(0, lambda l, x: l.append(x)))), ('the lessons list with 1,467 references' + B, man(lst(0, cutref))), ('the checks list with one reference twice' + B, man(lst(1, dupref))), ('the checks list with another hash' + B, man(lst(1, lambda l, x: x.update(hash=Z)))), ('the lessons list reordered' + B, man(prev)), ('a history entry for guided 1.23.0' + B, man(lst(0, lambda l, x: l.append({**x, 'packId': 'java-structures-guided', 'version': '1.23.0'})))),
  ('another baseline' + B, man(lambda m: m['baseline']['contentHashes'].update(tree=Z))), ('another vocabulary' + B, man(lambda m: m['baseline']['contentHashes'].update(vocabulary=Z))), ('another retained guided pack' + B, man(lambda m: m['retainedPacks'][0].update(version='1.24.0'))), ('no retained guided pack' + B, man(lambda m: m['retainedPacks'].clear())), ('an addition with another hash' + B, man(lambda m: m['items'][0].update(finalHash=Z))), ('an addition not declared' + B, man(lambda m: m['items'].pop())), ('a revised item declared' + B, man(lambda m: m['changedItems'].append({'id': 'card-arrays'}))), ('a retired question declared' + B, man(lambda m: m['retiredFromTopic'].append({'id': 'check-sd-201'}))), ('a moved link declared' + B, man(lambda m: m['movedLinks'].append({'id': 'resource-ka'}))),
  ('a new topic left out' + B, man(lambda m: m['nodeChanges'].pop())), ('a new topic with another number' + B, man(lambda m: node(m, 'sd-redis')['created'].update(order=104))), ('the map change left out' + B, man(lambda m: m['navigationAppend'].clear())),
  ('an earlier lesson altered' + Q, deep(F, ttl(5))), ('two earlier lessons swapped' + Q, deep(F, sw(5, 6))), ('an earlier question removed' + Q, deep(C, lambda o: o['items'].pop(5))), ('two added questions swapped' + Q, deep(C, sw(-1, -2))), ('an added lesson twice' + Q, deep(F, lambda o: o['items'].append(o['items'][-1]))), ('wrong pack version' + Q, deep(F, lambda o: o.update(packVersion='1.43.0'))), ('wrong pack owner' + Q, deep(C, lambda o: o.update(packId='java-foundations'))),
  ('C37 lessons pack', text('content/p2r/java-foundations-1.41.0.json', 'card-arrays', 'card-arrayz')), ('C37 exercises pack', text('content/p2r/java-structures-guided-1.23.0.json', 'java-39a-pages', 'java-39a-pagez')), ('C37 tree', text('content/p2r/tree-1.41.0.json', 'check-graphs-05', 'check-graphs-04')), ('C37 change list', text('content/p2r/change-1.41.0.json', 'check-heap-05', 'check-heap-04')), ('an extra file', lambda w: (w/CP/'draft.json').write_text('{}'))]
def copy(n):
    w = R/n; w.mkdir(); shutil.copy(H/'build.py', w)
    for d in ('src', 'content'): shutil.copytree(H/d, w/d)
    return w
def build(w): return subprocess.run([sys.executable, str(w/'build.py'), str(w/'out')], capture_output=True, text=True)
def run(t):
    n, (name, f) = t; w = copy(str(n)); f(w); r = build(w); ok = r.returncode != 0 and not (w/'out'/'index.html').exists(); shutil.rmtree(w); return ('PASS ' if ok else 'FAIL ') + name + ': ' + (r.stderr or r.stdout).strip().split('\n')[-1]
w = copy('sub'); deep(F, ttl(-1))(w); r = build(w); print('INFO an addition altered, manifest, hashes and pin all recomputed: build exit', r.returncode, '(the page must refuse it: tests/c38.js PART=sub)')
for n, k in (('lessons', '[1:]'), ('questions', '[:1]')):
    w = copy('prior-' + n); text('build.py', "'priorPacks': m42['priorPacksToAppend']", "'priorPacks': m42['priorPacksToAppend']" + k)(w); r = build(w); print(f'INFO control page whose embedded change list lacks the earlier {n} list (made by altering build.py itself): build exit', r.returncode, f'(what happens then: tests/c38.js PART=prior TAG=-{n})')
with ThreadPoolExecutor(4) as x: o = list(x.map(run, enumerate(cases)))
print('\n'.join(o)); print(sum(l.startswith('PASS') for l in o), 'of', len(o))
