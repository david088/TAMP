# Damaged SD release 4 inputs: the build must refuse every one. usage: python3 tests/tamper34.py <empty work folder>
import json, hashlib, shutil, subprocess, os, sys, pathlib
from concurrent.futures import ThreadPoolExecutor
H = pathlib.Path(__file__).resolve().parent.parent; R = pathlib.Path(sys.argv[1]); R.mkdir(parents=True, exist_ok=True); CP = 'content/sdr4/'
canon = lambda o: json.dumps(o, sort_keys=True, separators=(',', ':'), ensure_ascii=True).replace('\x7f', '\\u007f')
ch = lambda o: 'sha256:' + hashlib.sha256(canon(o).encode()).hexdigest()
F, C, T, N, X, MF = 'java-foundations-1.39.0.json', 'java-recall-1.37.0.json', 'tree-1.39.0.json', 'navmap-1.39.0.json', 'change-1.39.0.json', 'CHANGE-MANIFEST.json'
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
def back(o):  # the revised sheet takes the earlier text but keeps its new number
    was = {i['id']: i for i in json.loads((H/'content/cp5/java-foundations-1.38.0.json').read_text())['items']}
    for k, i in enumerate(o['items']):
        if i['id'] == 'sheet-sdf-engine-guide': o['items'][k] = was[i['id']]
def hist(m): k = 'sheet-sdf-engine-guide@v2'; m['historicalItemHashes'][k] = 'sha256:' + '1' * 64
def lost(m): m['historicalItemHashes'].pop('card-sdf-move@v1')
def chg(m): m['changedItems'].pop()
cases = [('lessons pack: one character', text(CP+F, 'card-sdf-part-start', 'card-sdf-part-stars')), ('checks pack: one character', text(CP+C, 'check-sd-212', 'check-sd-21x')), ('change list', text(CP+X, 'check-sd-212', 'check-sd-050')), ('tree', text(CP+T, 'resource-sdf-ring', 'resource-sdf-rinx')), ('navigation map version', text(CP+N, '1.39.0', '1.38.0')), ('manifest', text(CP+MF, '1.39.0', '1.39.1')),
  ('draft hashes in place of the final hashes, pin corrected', man(draft)), ('an earlier version list reordered, pin corrected', man(prev)), ('an earlier version list dropped, pin corrected', man(lambda m: m['priorPacksToAppend'].pop())), ('another baseline, pin corrected', man(lambda m: m['baseline']['contentHashes'].update(tree='sha256:' + '1' * 64))), ('another retained guided pack, pin corrected', man(lambda m: m['retainedPacks'][0].update(version='1.21.0'))), ('no retained guided pack, pin corrected', man(lambda m: m['retainedPacks'].clear())),
  ('an earlier version with another hash, pin corrected', man(hist)), ('an earlier version not listed, pin corrected', man(lost)), ('a revised item not declared, pin corrected', man(chg)), ('a retired question not declared, pin corrected', man(lambda m: m['retiredFromTopic'].pop())), ('a retired question with another hash, pin corrected', man(lambda m: m['retiredFromTopic'][0].update(hash='sha256:' + '1' * 64))),
  ('a revised sheet with its earlier version, hashes corrected', deep(F, back)), ('an unchanged lesson altered, hashes corrected', deep(F, ttl(5))), ('two earlier lessons swapped, hashes corrected', deep(F, sw(5, 6))), ('an earlier check removed, hashes corrected', deep(C, lambda o: o['items'].pop(5))), ('two additions swapped, hashes corrected', deep(C, sw(-1, -2))), ('an addition twice, hashes corrected', deep(F, lambda o: o['items'].append(o['items'][-1]))), ('wrong pack version, hashes corrected', deep(C, lambda o: o.update(packVersion='1.38.0'))), ('wrong pack owner, hashes corrected', deep(C, lambda o: o.update(packId='java-foundations'))),
  ('C33 lessons pack', text('content/cp5/java-foundations-1.38.0.json', 'card-arrays', 'card-arrayz')), ('C33 exercises pack', text('content/cp5/java-structures-guided-1.22.0.json', 'java-37a-cable', 'java-37a-cablf')), ('C33 tree', text('content/cp5/tree-1.38.0.json', 'check-trees-05', 'check-trees-04')), ('release 3 change list', text('content/sdr3/change-1.37.0.json', 'check-sd-206', 'check-sd-005')), ('an extra file', lambda w: (w/CP/'draft.json').write_text('{}'))]
def copy(n):
    w = R/n; w.mkdir(); shutil.copy(H/'build.py', w)
    for d in ('src', 'content'): shutil.copytree(H/d, w/d)
    return w
def build(w): return subprocess.run([sys.executable, str(w/'build.py'), str(w/'out')], capture_output=True, text=True)
def run(t):
    n, (name, f) = t; w = copy(str(n)); f(w); r = build(w); ok = r.returncode != 0 and not (w/'out'/'index.html').exists(); shutil.rmtree(w); return ('PASS ' if ok else 'FAIL ') + name + ': ' + (r.stderr or r.stdout).strip().split('\n')[-1]
w = copy('sub'); deep(F, ttl(-1))(w); r = build(w); print('INFO an addition altered, manifest, hashes and pin all recomputed: build exit', r.returncode, '(the page must refuse it: tests/c34.js PART=sub)')
with ThreadPoolExecutor(4) as x: o = list(x.map(run, enumerate(cases)))
print('\n'.join(o)); print(sum(l.startswith('PASS') for l in o), 'of', len(o))
