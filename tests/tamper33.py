# Damaged CP5 inputs: the build must refuse every one. usage: python3 tests/tamper33.py <empty work folder>
import json, hashlib, shutil, subprocess, os, sys, pathlib
from concurrent.futures import ThreadPoolExecutor
H = pathlib.Path(__file__).resolve().parent.parent; R = pathlib.Path(sys.argv[1]); R.mkdir(parents=True, exist_ok=True); CP = 'content/cp5/'
canon = lambda o: json.dumps(o, sort_keys=True, separators=(',', ':'), ensure_ascii=True).replace('\x7f', '\\u007f')
ch = lambda o: 'sha256:' + hashlib.sha256(canon(o).encode()).hexdigest()
F, C, D, T, N, X, MF = 'java-foundations-1.38.0.json', 'java-recall-1.36.0.json', 'java-structures-guided-1.22.0.json', 'tree-1.38.0.json', 'navmap-1.38.0.json', 'change-1.38.0.json', 'CHANGE-MANIFEST.json'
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
def draft(m):
    for i in m['items']: i['finalHash'] = i['draftHash']
cases = [('lessons pack: one character', text(CP+F, 'card-tree-up', 'card-tree-uq')), ('checks pack: one character', text(CP+C, 'check-trees-05', 'check-trees-0x')), ('exercises pack: one character', text(CP+D, 'java-37a-cable', 'java-37a-cablf')), ('change list', text(CP+X, 'check-trees-05', 'check-trees-04')), ('tree: wrong primary sheet', text(CP+T, '"sheet-tree-choose"', '"sheet-tree-orders"')), ('navigation map version', text(CP+N, '1.38.0', '1.37.0')), ('manifest', text(CP+MF, '"0.2"', '"0.3"')),
  ('a draft hash in place of the final hash, pin corrected', man(draft)), ('an earlier version list reordered, pin corrected', man(prev)), ('an earlier version list dropped, pin corrected', man(lambda m: m['priorPacksToAppend'].pop())), ('a retired question claimed, pin corrected', man(lambda m: m['retiredFromTopic'].append({'id': 'check-trees-01'}))), ('another baseline, pin corrected', man(lambda m: m['baseline']['contentHashes'].update(tree='sha256:' + '1' * 64))),
  ('an earlier lesson altered, all hashes corrected', deep(F, ttl(5))), ('two earlier lessons swapped, hashes corrected', deep(F, sw(5, 6))), ('an earlier check removed, hashes corrected', deep(C, lambda o: o['items'].pop(5))), ('an earlier exercise altered, hashes corrected', deep(D, ttl(5))), ('two additions swapped, hashes corrected', deep(C, sw(-1, -2))), ('an addition twice, hashes corrected', deep(D, lambda o: o['items'].append(o['items'][-1]))), ('wrong pack version, hashes corrected', deep(D, lambda o: o.update(packVersion='1.23.0'))), ('wrong pack owner, hashes corrected', deep(D, lambda o: o.update(packId='java-recall'))),
  ('C32 lessons pack', text('content/sdr3/java-foundations-1.37.0.json', 'card-arrays', 'card-arrayz')), ('C32 exercises pack', text('content/cp4/java-structures-guided-1.21.0.json', 'java-36a-peak', 'java-36a-peek')), ('C32 tree', text('content/sdr3/tree-1.37.0.json', 'check-sd-206', 'check-sd-05')), ('CP4 change list', text('content/cp4/change-1.36.0.json', 'check-stack-05', 'check-stack-04')), ('an extra file', lambda w: (w/CP/'draft.json').write_text('{}'))]
def copy(n):
    w = R/n; w.mkdir(); shutil.copy(H/'build.py', w)
    for d in ('src', 'content'): shutil.copytree(H/d, w/d)
    return w
def build(w): return subprocess.run([sys.executable, str(w/'build.py'), str(w/'out')], capture_output=True, text=True)
def run(t):
    n, (name, f) = t; w = copy(str(n)); f(w); r = build(w); ok = r.returncode != 0 and not (w/'out'/'index.html').exists(); shutil.rmtree(w); return ('PASS ' if ok else 'FAIL ') + name + ': ' + (r.stderr or r.stdout).strip().split('\n')[-1]
w = copy('sub'); deep(F, ttl(-1))(w); r = build(w); print('INFO an addition altered, manifest, hashes and pin all recomputed: build exit', r.returncode, '(the page must refuse it: tests/c33.js PART=sub)')
with ThreadPoolExecutor(4) as x: o = list(x.map(run, enumerate(cases)))
print('\n'.join(o)); print(sum(l.startswith('PASS') for l in o), 'of', len(o))
