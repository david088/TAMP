# ENG-1 (C35): compact JSON, its checks and the size limits of build.py. usage: python3 tests/c35.py <C34-R3 page> <empty work folder>
import hashlib, json, pathlib, re, shutil, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
H = pathlib.Path(__file__).resolve().parent.parent; OLD = pathlib.Path(sys.argv[1]).read_bytes(); R = pathlib.Path(sys.argv[2]); R.mkdir(parents=True, exist_ok=True); res = []
def T(name, ok, more=''): res.append(bool(ok)); print(('PASS ' if ok else 'FAIL ') + name + (f': {more}' if more != '' else ''))
sha = lambda b: hashlib.sha256(b).hexdigest(); canon = lambda o: json.dumps(o, sort_keys=True, separators=(',', ':'), ensure_ascii=True); ch = lambda o: sha(canon(o).encode())
def copy(n):
    w = R/n; w.mkdir(); [shutil.copytree(H/d, w/d) for d in ('src', 'content')]; shutil.copy(H/'build.py', w); return w
def edit(w, f, a, b): p = w/f; t = p.read_text(); assert t.count(a) == 1, (f, t.count(a), a); p.write_text(t.replace(a, b))
def build(w): r = subprocess.run([sys.executable, str(w/'build.py'), str(w/'out')], capture_output=True, text=True); p = w/'out'/'index.html'; return r, p.read_bytes() if p.exists() else None
def docs(t):  # independent reader of the embedded documents: name -> text; and the page with them taken out
    i = t.index('const BUNDLE = {') + 16; p = i; o = {}
    while t[p] != '}': m = re.compile(r',?\s*(\w+):').match(t, p); o[m[1]], p = json.JSONDecoder().raw_decode(t, m.end())
    return o, t[:i] + t[p:]
exact = lambda s: json.loads(s, object_pairs_hook=lambda kv: ('object', tuple(kv)), parse_int=lambda x: ('n', x), parse_float=lambda x: ('n', x))
base = copy('base'); r0, new = build(base); SIZE = len(new or b'')
T('the baseline page is the accepted C34-R3', sha(OLD) == '313f886af2d619db89249c15bd1f82cb280dca575ab918ae6a01fa39dc37b688')
T('the candidate builds without a warning and reports its size in bytes', r0.returncode == 0 and not r0.stderr and r0.stdout.startswith(f'{SIZE:,} bytes: '), r0.stdout.strip())
a, ra = docs(OLD.decode()); b, rb = docs(new.decode())
T('the same documents in the same order', list(a) == list(b), len(b)); T('every document: same values, same key order, same number format', all(exact(a[k]) == exact(b[k]) for k in a))
T('every document: same canonical hash', all(ch(json.loads(a[k])) == ch(json.loads(b[k])) for k in a)); recs = lambda d: [ch(i) for v in d.values() for i in (json.loads(v).get('items') or json.loads(v).get('nodes') or [])]
ca, cb = recs(a), recs(b); T('every item and topic: same canonical hash', ca == cb and len(ca) > 4000, len(cb)); T('no space is left between elements', all(re.sub(r'"(?:[^"\\]|\\.)*"', '', v).split() == [re.sub(r'"(?:[^"\\]|\\.)*"', '', v)] for v in b.values()))
T('outside the content only the build name differs', ra.replace('sim-sd4-c34r3', 'sim-eng1-c35') == rb and ra.count('sim-sd4-c34r3') == 1); T('no script end tag inside the content', '</script' not in new.decode().split('const BUNDLE = {')[1].split('\n')[0].lower())
# the same change, made wrong in different ways: each must stop the build. And the size limits, to the byte.
GOOD = "lambda m: m[1] or '', s)"; EMB = "return json.dumps(c).replace("; RD = "# ENG-1: read the embedded content back"; F = 'content/sdr4/java-foundations-1.39.0.json'
def pad(n): return lambda w: edit(w, 'src/app.js', "const APP = 'sim-eng1-c35'", '/*' + 'x' * (n - SIZE - 4) + "*/const APP = 'sim-eng1-c35'")
SPAN = """def span(k):
    i = out.index(k + ':"') + len(k) + 1; return i, json.JSONDecoder().raw_decode(out, i)[1]
(x1, x2), (y1, y2) = sorted([span(',tree137'), span(',tree138')])
"""
def first(w, f, x, y): p = w/f; t = p.read_text(); assert x in t; p.write_text(t.replace(x, y, 1))
W = 'WARNING: the page has'; L = 'PAGE TOO LARGE'
cases = [('a compaction that also removes spaces inside texts', lambda w: edit(w, 'build.py', GOOD, "lambda m: (m[1] or '').replace('  ', ' '), s)"), 'changed'),
 ('a compaction that changes escapes into other characters', lambda w: edit(w, 'build.py', GOOD, "lambda m: (m[1] or '').replace('\\\\n', ' '), s)"), 'changed'),
 ('a compaction that sorts the keys (same canonical hash, other order)', lambda w: edit(w, 'build.py', "c = compact(s);", "c = json.dumps(json.loads(s), sort_keys=True, separators=(',', ':'));"), 'changed'),
 ('a compaction that drops a list entry', lambda w: edit(w, 'build.py', "c = compact(s);", "o = json.loads(s); o.get('items', [0]).pop(); c = json.dumps(o);"), 'changed'),
 ('content damaged after the first check, on its way into the page', lambda w: edit(w, 'build.py', EMB, "return json.dumps(c.replace('the', 'teh', 1)).replace("), 'in the finished page changed'),
 ('two documents exchanged in the finished page', lambda w: edit(w, 'build.py', RD, SPAN + "out = out[:x1] + out[y1:y2] + out[x2:y1] + out[x1:x2] + out[y2:]\n" + RD), 'in the finished page changed'),
 ('a document missing from the finished page', lambda w: edit(w, 'build.py', RD, SPAN + "out = out[:out.rindex(',', 0, x1)] + out[x2:]\n" + RD), 'other documents'),
 ('a document twice in the finished page', lambda w: edit(w, 'build.py', RD, SPAN + "out = out[:x2] + ',extra:' + out[x1:x2] + out[x2:]\n" + RD), 'other documents'),
 ('a repeated key in a file that no byte hash protects', lambda w: first(w, 'content/p4b11d/navigation-map.json', '{', '{"zz":1,"zz":2,'), 'repeated key|differ|hash|map'),
 ('an approved lesson file changed by one letter', lambda w: first(w, F, 'the ', 'teh '), ''), ('an approved lesson file that was itself compacted (byte hash)', lambda w: (w/F).write_text(json.dumps(json.loads((w/F).read_text()), ensure_ascii=False, separators=(',', ':'))), ''),
 ('exactly 13,000,000 bytes: no warning', pad(13_000_000), None), ('13,000,001 bytes: warning, page written', pad(13_000_001), W), ('exactly 16,777,216 bytes: warning, page written', pad(16_777_216), W), ('16,777,217 bytes: refused, no page written', pad(16_777_217), L)]
def run(t):
    n, (name, f, want) = t; w = copy(f'x{n}')
    try: f(w)
    except AssertionError as e: return False, name, 'NOT SET UP ' + str(e)[:150]
    r, p = build(w); shutil.rmtree(w); last = (r.stderr.strip() or r.stdout.strip()).split('\n')[-1][:170]; size = name.split(' bytes')[0].split()[-1].replace(',', '')
    if want is None: return r.returncode == 0 and not r.stderr and len(p) == int(size), name, last
    if want == W: return r.returncode == 0 and r.stderr.startswith(W) and len(p) == int(size), name, last
    return r.returncode != 0 and p is None and 'Traceback' not in r.stderr.replace('AssertionError', '') * (want == L) and bool(re.search(want, r.stderr)), name, last
with ThreadPoolExecutor(4) as x: [T(n, ok, m) for ok, n, m in x.map(run, enumerate(cases))]
print(f'c35.py {sum(res)}/{len(res)}'); sys.exit(not all(res))
