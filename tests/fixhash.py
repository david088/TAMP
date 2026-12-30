"""usage: python3 -I fixhash.py <old fixtures> <new empty dir>
The synthetic stores made by c23a.js gave invented versions (0.0.0 ...) the hash of a real version. A pack hash covers its version, so that cannot happen in real data and C27-R1 rejects it.
This copies the fixtures and gives each invented version its own hash. Nothing else changes."""
import sys, json, glob, os, shutil, hashlib
src, dst = sys.argv[1:3]; os.makedirs(dst)
for f in sorted(glob.glob(src + '/*')):
    n = os.path.basename(f)
    if not os.path.isfile(f): continue
    if n not in ('s22.json', 's23.json', 's26.json', 'bk22.json', 'bk26.json'): shutil.copy(f, dst); continue
    d = json.load(open(f)); c = 0
    recs = d['records']['packs'] if isinstance(d.get('records'), dict) else [v for k, v in d.items() if '/k/packs/' in k]
    for r in recs:
        for v in r['installed']:
            if v['packVersion'].startswith('0.') and sum(x['hash'] == v['hash'] for x in r['installed']) > 1:
                v['hash'] = 'sha256:' + hashlib.sha256(f"synthetic {r['id']} {v['packVersion']}".encode()).hexdigest(); c += 1
        assert len({v['hash'] for v in r['installed']}) == len(r['installed'])
    json.dump(d, open(dst + '/' + n, 'w'), ensure_ascii=False, separators=(',', ':')); print(n, c, 'hashes replaced')
