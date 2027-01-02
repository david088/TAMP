import hashlib, json, pathlib, re, sys
HERE = pathlib.Path(__file__).resolve().parent; C = HERE/'content'
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else HERE/'build-out'
d = HERE/'src'; IN = C/'p1in'; IN2 = C/'p2in'; IN3 = C/'p3in'; IN4 = C/'p32c'; IN5 = C/'p32d'; IN6 = C/'p33ad'; IN7 = C/'p33bd'; IN8 = C/'p33cd'; IN9 = C/'p33dd'; IN10 = C/'p33ed'; IN11 = C/'p34ad'; IN12 = C/'p34bd'; IN13 = C/'p34cd'; IN14 = C/'p34dd'; IN15 = C/'p4a0ad'; IN16 = C/'p4a0bd'; IN17 = C/'p4a0cd'; IN18 = C/'p4a0dd'; IN19 = C/'p4a0ed'; IN20 = C/'p4a1ad'; IN21 = C/'p4a1bd'; IN22 = C/'p4a1cd'; IN23 = C/'p4b1d'; IN24 = C/'p4b2d'; IN25 = C/'p4b3d'; IN26 = C/'p4b4d'; IN27 = C/'p4b5d'; IN28 = C/'p4b6d'; IN29 = C/'p4b7d'; IN30 = C/'p4b8d'; IN31 = C/'p4b9d'; IN32 = C/'p4b10d'; IN33 = C/'p4b11d'; IN34 = C/'ld1d'; IN35 = C/'ldr7a'
DG = C/'g1_x_import'  # 4DL-G pilot 1.0.0 release inputs (sha256 verified)
t = (d/'template.html').read_text()
# ENG-1: approved files are embedded as compact JSON. Only the whitespace between JSON elements is removed; texts, numbers, escapes and key order stay as written. The files themselves are not changed.
WARN_BYTES, MAX_BYTES = 13_000_000, 16_777_216
def canon(o): return json.dumps(o, sort_keys=True, separators=(',', ':'), ensure_ascii=True).replace('\x7f', '\\u007f')
def strict(s, why):  # the exact value: key order kept, numbers as written, a repeated key refused
    def once(kv):
        if len({k for k, _ in kv}) != len(kv): sys.exit(f'compact JSON: {why} has a repeated key')
        return {'{}': [[k, v] for k, v in kv]}
    return json.dumps(json.loads(s, object_pairs_hook=once, parse_int=lambda x: {'n': x}, parse_float=lambda x: {'n': x}))
def compact(s): return re.sub(r'("(?:[^"\\]|\\.)*")|[ \t\r\n]+', lambda m: m[1] or '', s)
def same_json(was, now, why):  # refuses any difference in meaning or canonical hash
    if strict(was, why) != strict(now, why) or canon(json.loads(was)) != canon(json.loads(now)): sys.exit(f'compact JSON: {why} changed')
SOURCES = []  # (file, approved text) in the order of embedding, compared again with the finished page
def lit(p, base=None):  # file text as a JS string literal, safe inside <script>
    f = (base or IN)/p; s = f.read_text(); c = compact(s); same_json(s, c, str(f.relative_to(HERE))); SOURCES.append((str(f.relative_to(HERE)), s))
    return json.dumps(c).replace('<', '\\u003c').replace('\u2028','\\u2028').replace('\u2029','\\u2029')
man = json.loads((IN35/'CHANGE-MANIFEST.json').read_text())  # LD-R7A: the approved files are bundled only if their bytes match the manifest
for f, x in man['files'].items():
    p = IN35/f if f in ('tree.json', 'navmap.json') else IN35/'packs'/f; b = p.read_bytes()
    if len(b) != x['bytes'] or hashlib.sha256(b).hexdigest() != x['sha256']: sys.exit('LD-R7A checksum mismatch: ' + f)
def prior(p):  # approved hash and ordered item list of the version before 1.33.0, so a stored version list can be checked
    p = json.loads(p.read_text()); canon = json.dumps(p, sort_keys=True, separators=(',', ':'), ensure_ascii=True).replace('\x7f', '\\u007f')
    return {'packId': p['packId'], 'version': p['packVersion'], 'hash': 'sha256:' + hashlib.sha256(canon.encode()).hexdigest(), 'refs': ' '.join(f"{i['id']}@v{i['itemVersion']}" for i in p['items'])}
change = json.dumps(json.dumps({**{k: man[k] for k in ('contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges')}, 'items': [[f"{i['id']}@v{i['itemVersion']}", i['finalHash']] for i in man['items']], 'priorPacks': [prior(IN34/'foundations-pack.json'), prior(IN33/'knowledge-checks-pack.json'), prior(IN22/'guided-drills-pack.json')]}, separators=(',', ':'), ensure_ascii=False)).replace('<', '\\u003c')
# SD release 1 (caching). The manifest is pinned here, apart from the package it describes; everything else is checked against it before it is used.
SD1 = C/'sdr1'; MAN34_SHA256 = '843712bc88fc58ba1fda07a802fbe1c5f6007ddcc607f1016fd7a3f64664678f'
def chash(o): return 'sha256:' + hashlib.sha256(canon(o).encode()).hexdigest()
def need(ok, why):
    if not ok: sys.exit('SD release 1: ' + why)
b34 = (SD1/'CHANGE-MANIFEST.json').read_bytes(); need(hashlib.sha256(b34).hexdigest() == MAN34_SHA256, 'the manifest is not the approved one'); m34 = json.loads(b34); ap34 = m34['approved']; in34 = {}
for f, x in ap34['files'].items(): b = (SD1/f).read_bytes(); need(len(b) == x['bytes'] and hashlib.sha256(b).hexdigest() == x['sha256'], 'file differs from the approved one: ' + f); in34[f] = json.loads(b)
F34, C34, T34, N34, X34 = (in34[f] for f in ('java-foundations-1.34.0.json', 'java-recall-1.33.0.json', 'tree-1.34.0.json', 'navmap-1.34.0.json', 'change-1.34.0.json'))
for k, o in (('foundations', F34), ('checks', C34), ('tree', T34), ('navmap', N34), ('change', X34)): need(chash(o) == ap34['contentHashes'][k], 'content hash differs: ' + k)
old34 = {k: json.loads((IN35/p).read_text()) for k, p in (('foundations', 'packs/foundations.json'), ('checks', 'packs/checks.json'), ('drills', 'packs/drills.json'), ('tree', 'tree.json'), ('navmap', 'navmap.json'))}
for k, v in m34['baseline']['contentHashes'].items(): need(chash(old34[k]) == v, 'baseline differs: ' + k)
need(chash(old34['drills']) == ap34['retainedDrillsHash'], 'the guided drills differ')
need([prior(IN35/'packs/foundations.json'), prior(IN35/'packs/checks.json')] == m34['priorPacksToAppend'], 'the earlier pack lists differ')
need({k: m34[k] for k in ('contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges')} == X34, 'the change file and the manifest differ')
new34 = {f"{i['id']}@v{i['itemVersion']}": (p['packId'], i) for p in (F34, C34) for i in p['items']}
was34 = {f"{i['id']}@v{i['itemVersion']}": (p, i) for p in (old34['foundations'], old34['checks']) for i in p['items']}
list34 = [[f"{i['id']}@v{i['itemVersion']}", i['finalHash']] for i in m34['items']]
need({r for r, _ in list34} == set(new34) - set(was34) and all(chash(new34[r][1]) == h for r, h in list34) and all(new34[f"{i['id']}@v{i['itemVersion']}"][0] == i['pack'] for i in m34['items']), 'the changed items differ from the manifest')
need(all(canon(new34[r][1]) == canon(was34[r][1]) for r in set(new34) & set(was34)), 'an unchanged item differs')
gone34 = {r: {'packId': was34[r][0]['packId'], 'packVersion': was34[r][0]['packVersion'], 'item': was34[r][1]} for r in m34['historicalItemHashes']}
need(set(gone34) == set(was34) - set(new34) and all(chash(x['item']) == m34['historicalItemHashes'][r] for r, x in gone34.items()), 'the replaced items differ from the manifest')
def jstr(o): return json.dumps(json.dumps(o, separators=(',', ':'), ensure_ascii=False)).replace('<', '\\u003c').replace('\u2028', '\\u2028').replace('\u2029', '\\u2029')
change34 = jstr({'change': X34, 'items': list34, 'packs': [[p['packId'], p['packVersion'], ap34['contentHashes'][k]] for k, p in (('foundations', F34), ('checks', C34))] + [['java-structures-guided', old34['drills']['packVersion'], ap34['retainedDrillsHash']]], 'priorPacks': m34['priorPacksToAppend'], 'replaced': gone34})
# SD release 2 (A1). Same rule: the manifest is pinned here. The knowledge-check pack is the release 1 file, compared with the hash in this manifest.
SD2 = C/'sdr2'; MAN35_SHA256 = '4eeb6a6d7d071957d272c630b03eb58a123c19899b402682aea50c523ed08ca9'
def need2(ok, why):
    if not ok: sys.exit('SD release 2 (A1): ' + why)
b35 = (SD2/'CHANGE-MANIFEST.json').read_bytes(); need2(hashlib.sha256(b35).hexdigest() == MAN35_SHA256, 'the manifest is not the approved one'); m35 = json.loads(b35); in35 = {}
for f, x in m35['files'].items(): b = ((SD1 if f == 'java-recall-1.33.0.json' else SD2)/f).read_bytes(); need2(len(b) == x['bytes'] and hashlib.sha256(b).hexdigest() == x['sha256'], 'file differs from the approved one: ' + f); in35[f] = json.loads(b); need2(chash(in35[f]) == x['canonicalHash'], 'content hash differs: ' + f)
F35, T35, N35, X35 = (in35[f] for f in ('java-foundations-1.35.0.json', 'tree-1.35.0.json', 'navmap-1.35.0.json', 'change-1.35.0.json'))
for k, o in (('foundations', F34), ('checks', C34), ('tree', T34), ('navmap', N34), ('change', X34)): need2(chash(o) == m35['baseline']['contentHashes'][k], 'baseline differs: ' + k)
need2({k: m35[k] for k in ('contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges')} == X35, 'the change file and the manifest differ')
list35 = [[f"{i['id']}@v{i['itemVersion']}", i['finalHash']] for i in m35['items']]; k35 = len(F34['items'])
need2([canon(i) for i in F35['items'][:k35]] == [canon(i) for i in F34['items']], 'an earlier item differs or moved')
need2([[f"{i['id']}@v{i['itemVersion']}", chash(i)] for i in F35['items'][k35:]] == list35, 'the added items differ from the manifest')
change35 = jstr({'change': X35, 'items': list35, 'packs': [['java-foundations', F35['packVersion'], m35['files']['java-foundations-1.35.0.json']['canonicalHash']], ['java-recall', C34['packVersion'], m35['files']['java-recall-1.33.0.json']['canonicalHash']], ['java-structures-guided', old34['drills']['packVersion'], ap34['retainedDrillsHash']]], 'priorPacks': [prior(SD1/'java-foundations-1.34.0.json')]})
# CP4 (stacks and queues). Same rule: the manifest is pinned here. Three packs change together; every earlier item must stay equal and in its place.
CP4 = C/'cp4'; MAN36_SHA256 = 'bab4a6d3cdb2f4c79051ffa6d658c7b132c7d901e89ee6131b173fe25becf326'
def need3(ok, why):
    if not ok: sys.exit('CP4: ' + why)
def ref(i): return f"{i['id']}@v{i['itemVersion']}"
b36 = (CP4/'CHANGE-MANIFEST.json').read_bytes(); need3(hashlib.sha256(b36).hexdigest() == MAN36_SHA256, 'the manifest is not the approved one'); m36 = json.loads(b36); in36 = {}
for f, x in m36['files'].items(): b = (CP4/f).read_bytes(); need3(len(b) == x['bytes'] and hashlib.sha256(b).hexdigest() == x['sha256'], 'file differs from the approved one: ' + f); in36[f] = json.loads(b); need3(chash(in36[f]) == x['canonicalHash'], 'content hash differs: ' + f)
F36, C36, D36, T36, N36, X36 = (in36[f] for f in ('java-foundations-1.36.0.json', 'java-recall-1.34.0.json', 'java-structures-guided-1.21.0.json', 'tree-1.36.0.json', 'navmap-1.36.0.json', 'change-1.36.0.json'))
D35 = old34['drills']; base36 = {'foundations': F35, 'checks': C34, 'drills': D35, 'tree': T35, 'navmap': N35, 'change': X35}
need3(set(m36['baseline']['contentHashes']) == set(base36) and all(chash(o) == m36['baseline']['contentHashes'][k] for k, o in base36.items()), 'the C29 baseline differs')
need3({k: m36[k] for k in ('contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges')} == X36, 'the change file and the manifest differ')
need3([prior(SD2/'java-foundations-1.35.0.json'), prior(SD1/'java-recall-1.33.0.json'), prior(IN35/'packs/drills.json')] == m36['priorPacksToAppend'], 'the earlier pack lists differ')
kept36, added36 = 0, []
for was, now in ((F35, F36), (C34, C36), (D35, D36)):
    k = len(was['items']); need3(now['packId'] == was['packId'] and [canon(i) for i in now['items'][:k]] == [canon(i) for i in was['items']], 'an earlier item differs or moved in ' + was['packId']); kept36 += k; added36 += [(ref(i), chash(i), now['packId'], now['packVersion']) for i in now['items'][k:]]
need3(kept36 == 2166 and added36 == [(ref(i), i['finalHash'], i['pack'], i['packVersion']) for i in m36['items']] and len(added36) == 16, 'the added items differ from the manifest')
change36 = jstr({'change': X36, 'items': [[r, h] for r, h, _, _ in added36], 'packs': [[p['packId'], p['packVersion'], m36['files'][f"{p['packId']}-{p['packVersion']}.json"]['canonicalHash']] for p in (F36, C36, D36)], 'priorPacks': m36['priorPacksToAppend']})
# SD release 3 (interview start). Same rule: the manifest is pinned here. Two packs change; the guided pack is the CP4 file. One earlier item is replaced and ships as history.
SD3 = C/'sdr3'; MAN37_SHA256 = '846821990ff2411546bc63cd4c053bebc6c376a2d360bbd4db81f38558436caf'
def need4(ok, why):
    if not ok: sys.exit('SD release 3: ' + why)
b37 = (SD3/'CHANGE-MANIFEST.json').read_bytes(); need4(hashlib.sha256(b37).hexdigest() == MAN37_SHA256, 'the manifest is not the approved one'); m37 = json.loads(b37); in37 = {}
for f, x in m37['files'].items(): b = (SD3/f).read_bytes(); need4(len(b) == x['bytes'] and hashlib.sha256(b).hexdigest() == x['sha256'], 'file differs from the approved one: ' + f); in37[f] = json.loads(b); need4(chash(in37[f]) == x['canonicalHash'], 'content hash differs: ' + f)
F37, C37, T37, N37, X37 = (in37[f] for f in ('java-foundations-1.37.0.json', 'java-recall-1.35.0.json', 'tree-1.37.0.json', 'navmap-1.37.0.json', 'change-1.37.0.json'))
base37 = {'foundations': F36, 'checks': C36, 'drills': D36, 'tree': T36, 'navmap': N36, 'change': X36}
need4(set(m37['baseline']['contentHashes']) == set(base37) and all(chash(o) == m37['baseline']['contentHashes'][k] for k, o in base37.items()), 'the C30-R2 baseline differs')
need4({k: m37[k] for k in ('contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges')} == X37, 'the change file and the manifest differ')
need4([prior(CP4/'java-foundations-1.36.0.json'), prior(CP4/'java-recall-1.34.0.json')] == m37['priorPacksToAppend'], 'the earlier pack lists differ')
need4(m37['retainedPacks'] == [{'packId': D36['packId'], 'version': D36['packVersion'], 'canonicalHash': chash(D36), 'records': len(D36['items'])}], 'the retained guided pack differs')
new37, gone37, kept37 = [], {}, 0
for was, now in ((F36, F37), (C36, C37)):
    k = len(was['items']); need4(now['packId'] == was['packId'] and [i['id'] for i in now['items'][:k]] == [i['id'] for i in was['items']], 'an earlier item moved in ' + was['packId'])
    for o, i in zip(was['items'], now['items']):
        if canon(o) == canon(i): kept37 += 1
        else: gone37[ref(o)] = {'packId': was['packId'], 'packVersion': was['packVersion'], 'item': o}; new37.append((ref(i), chash(i), now['packId'], now['packVersion']))
    new37 += [(ref(i), chash(i), now['packId'], now['packVersion']) for i in now['items'][k:]]
need4(kept37 == 1358 + 710 and len(new37) == 23 and sorted(new37) == sorted((ref(i), i['finalHash'], i['pack'], i['packVersion']) for i in m37['items']), 'the added and changed items differ from the manifest')
for P in (F37, C37): need4([r for r, _, k, _ in new37 if k == P['packId'] and r != 'sheet-sdf-guide@v3'] == [ref(i) for i in m37['items'] if i['pack'] == P['packId'] and i['id'] != 'sheet-sdf-guide'], 'the additions are in another order in ' + P['packId'])
need4({r: chash(x['item']) for r, x in gone37.items()} == m37['historicalItemHashes'] and list(gone37) == ['sheet-sdf-guide@v2'], 'the replaced item differs from the manifest')
by37 = {i['id']: i for i in C37['items']}; need4(all(chash(by37[x['id']]) == x['hash'] and by37[x['id']]['itemVersion'] == x['itemVersion'] for x in m37['retiredFromTopic']), 'a retired check differs from the manifest')
change37 = jstr({'change': X37, 'items': [[ref(i), i['finalHash']] for i in m37['items']], 'packs': [[p['packId'], p['packVersion'], chash(p)] for p in (F37, C37, D36)], 'priorPacks': m37['priorPacksToAppend'], 'replaced': gone37})
# CP5 (trees). Same rule: the manifest is pinned here. Three packs change together; every earlier item must stay equal and in its place, and nothing is replaced or retired.
CP5 = C/'cp5'; MAN38_SHA256 = 'f743d46c082487e5c55418f4c3239d976138fb0805196f8f07281e986139d476'
def need5(ok, why):
    if not ok: sys.exit('CP5: ' + why)
b38 = (CP5/'CHANGE-MANIFEST.json').read_bytes(); need5(hashlib.sha256(b38).hexdigest() == MAN38_SHA256, 'the manifest is not the approved one'); m38 = json.loads(b38); in38 = {}
for f, x in m38['files'].items(): b = (CP5/f).read_bytes(); need5(len(b) == x['bytes'] and hashlib.sha256(b).hexdigest() == x['sha256'], 'file differs from the approved one: ' + f); in38[f] = json.loads(b); need5(chash(in38[f]) == x['canonicalHash'], 'content hash differs: ' + f)
need5(set(p.name for p in CP5.iterdir()) == set(in38) | {'CHANGE-MANIFEST.json'}, 'the folder holds other files')
F38, C38, D38, T38, N38, X38 = (in38[f] for f in ('java-foundations-1.38.0.json', 'java-recall-1.36.0.json', 'java-structures-guided-1.22.0.json', 'tree-1.38.0.json', 'navmap-1.38.0.json', 'change-1.38.0.json'))
base38 = {'foundations': F37, 'checks': C37, 'drills': D36, 'tree': T37, 'navmap': N37, 'change': X37}
need5(set(m38['baseline']['contentHashes']) == set(base38) and all(chash(o) == m38['baseline']['contentHashes'][k] for k, o in base38.items()), 'the C32 baseline differs')
need5({k: m38[k] for k in ('contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges')} == X38, 'the change file and the manifest differ')
need5([prior(SD3/'java-foundations-1.37.0.json'), prior(SD3/'java-recall-1.35.0.json'), prior(CP4/'java-structures-guided-1.21.0.json')] == m38['priorPacksToAppend'], 'the earlier pack lists differ')
need5(m38['changedItems'] == m38['retiredFromTopic'] == m38['retainedPacks'] == [], 'an item or pack is replaced, retired or retained')
kept38, added38 = 0, []
for was, now in ((F37, F38), (C37, C38), (D36, D38)):
    k = len(was['items']); need5(now['packId'] == was['packId'] and [canon(i) for i in now['items'][:k]] == [canon(i) for i in was['items']], 'an earlier item differs or moved in ' + was['packId']); kept38 += k; added38 += [(ref(i), chash(i), now['packId'], now['packVersion']) for i in now['items'][k:]]
need5(kept38 == 2204 and added38 == [(ref(i), i['finalHash'], i['pack'], i['packVersion']) for i in m38['items']] and len(added38) == 16, 'the added items differ from the manifest')
change38 = jstr({'change': X38, 'items': [[r, h] for r, h, _, _ in added38], 'packs': [[p['packId'], p['packVersion'], chash(p)] for p in (F38, C38, D38)], 'priorPacks': m38['priorPacksToAppend']})
# SD release 4 (placing data). Same rule: the manifest is pinned here. Two packs change; the guided pack is the CP5 file. Six earlier items are revised; their earlier versions ship as history.
SD4 = C/'sdr4'; MAN39_SHA256 = '6e58f62683fdd18b826f16c2d8a74fe2f36af77704d047d028313b8127f70afd'
def need6(ok, why):
    if not ok: sys.exit('SD release 4: ' + why)
b39 = (SD4/'CHANGE-MANIFEST.json').read_bytes(); need6(hashlib.sha256(b39).hexdigest() == MAN39_SHA256, 'the manifest is not the approved one'); m39 = json.loads(b39); in39 = {}
for f, x in m39['files'].items(): b = (SD4/f).read_bytes(); need6(len(b) == x['bytes'] and hashlib.sha256(b).hexdigest() == x['sha256'], 'file differs from the approved one: ' + f); in39[f] = json.loads(b); need6(chash(in39[f]) == x['canonicalHash'], 'content hash differs: ' + f)
need6(set(p.name for p in SD4.iterdir()) == set(in39) | {'CHANGE-MANIFEST.json'}, 'the folder holds other files')
F39, C39, T39, N39, X39 = (in39[f] for f in ('java-foundations-1.39.0.json', 'java-recall-1.37.0.json', 'tree-1.39.0.json', 'navmap-1.39.0.json', 'change-1.39.0.json'))
base39 = {'foundations': F38, 'checks': C38, 'drills': D38, 'tree': T38, 'navmap': N38, 'change': X38}
need6(set(m39['baseline']['contentHashes']) == set(base39) and all(chash(o) == m39['baseline']['contentHashes'][k] for k, o in base39.items()), 'the C33 baseline differs')
need6({k: m39[k] for k in ('contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges')} == X39, 'the change file and the manifest differ')
need6([prior(CP5/'java-foundations-1.38.0.json'), prior(CP5/'java-recall-1.36.0.json')] == m39['priorPacksToAppend'], 'the earlier pack lists differ')
need6(m39['retainedPacks'] == [{'packId': D38['packId'], 'version': D38['packVersion'], 'canonicalHash': chash(D38), 'records': len(D38['items'])}], 'the retained guided pack differs')
new39, gone39, more39, kept39 = [], {}, [], 0
for was, now in ((F38, F39), (C38, C39)):
    k = len(was['items']); need6(now['packId'] == was['packId'] and [i['id'] for i in now['items'][:k]] == [i['id'] for i in was['items']], 'an earlier item moved in ' + was['packId'])
    for o, i in zip(was['items'], now['items']):
        if canon(o) == canon(i): kept39 += 1
        else: gone39[ref(o)] = {'packId': was['packId'], 'packVersion': was['packVersion'], 'item': o}; new39.append((ref(i), chash(i), now['packId'], now['packVersion'])); need6(i['itemVersion'] == o['itemVersion'] + 1, 'a revised item skips a version: ' + ref(i))
    more39 += [(ref(i), chash(i), now['packId'], now['packVersion']) for i in now['items'][k:]]
chg39 = {f"{x['id']}@v{x['toVersion']}" for x in m39['changedItems']}
need6(kept39 == 1374 + 724 and len(new39) == 6 and len(more39) == 35 and sorted(new39 + more39) == sorted((ref(i), i['finalHash'], i['pack'], i['packVersion']) for i in m39['items']), 'the added and revised items differ from the manifest')
need6([r for r, *_ in more39] == [ref(i) for p in (F39, C39) for i in m39['items'] if i['pack'] == p['packId'] and ref(i) not in chg39], 'the additions are in another order')
need6({r: chash(x['item']) for r, x in gone39.items()} == m39['historicalItemHashes'] and {r for r, *_ in new39} == chg39, 'the revised items differ from the manifest')
by39 = {i['id']: i for i in C39['items']}; need6(len(m39['retiredFromTopic']) == 18 and all(chash(by39[x['id']]) == x['hash'] and by39[x['id']]['itemVersion'] == x['itemVersion'] for x in m39['retiredFromTopic']), 'a retired check differs from the manifest')
change39 = jstr({'change': X39, 'items': [[ref(i), i['finalHash']] for i in m39['items']], 'packs': [[p['packId'], p['packVersion'], chash(p)] for p in (F39, C39, D38)], 'priorPacks': m39['priorPacksToAppend'], 'replaced': gone39})
# P1 (backend and distributed systems): curriculum 1.40.0. Same rule: the manifest is pinned here. Two packs change; the guided pack is the CP5 file. Thirteen earlier items from two packs are revised; their earlier versions ship as history.
P1R = C/'p1r'; MAN40_SHA256 = 'c0df3fc725f8195f556123e565aa9131583b6a9add09fcef75201c5d727ff405'
def need7(ok, why):
    if not ok: sys.exit('P1: ' + why)
b40 = (P1R/'CHANGE-MANIFEST.json').read_bytes(); need7(hashlib.sha256(b40).hexdigest() == MAN40_SHA256, 'the manifest is not the approved one'); m40 = json.loads(b40); in40 = {}
for f, x in m40['files'].items(): b = (P1R/f).read_bytes(); need7(len(b) == x['bytes'] and hashlib.sha256(b).hexdigest() == x['sha256'], 'file differs from the approved one: ' + f); in40[f] = json.loads(b); need7(chash(in40[f]) == x['canonicalHash'], 'content hash differs: ' + f)
need7(set(p.name for p in P1R.iterdir()) == set(in40) | {'CHANGE-MANIFEST.json'}, 'the folder holds other files')
F40, C40, T40, N40, X40 = (in40[f] for f in ('java-foundations-1.40.0.json', 'java-recall-1.38.0.json', 'tree-1.40.0.json', 'navmap-1.40.0.json', 'change-1.40.0.json'))
base40 = {'foundations': F39, 'checks': C39, 'drills': D38, 'tree': T39, 'navmap': N39, 'change': X39}
need7(set(m40['baseline']['contentHashes']) == set(base40) and all(chash(o) == m40['baseline']['contentHashes'][k] for k, o in base40.items()), 'the 1.39.0 baseline differs')
need7({k: m40[k] for k in ('contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges')} == X40, 'the change file and the manifest differ')
need7([prior(SD4/'java-foundations-1.39.0.json'), prior(SD4/'java-recall-1.37.0.json')] == m40['priorPacksToAppend'], 'the earlier pack lists differ')
need7(m40['retainedPacks'] == [{'packId': D38['packId'], 'version': D38['packVersion'], 'canonicalHash': chash(D38), 'records': len(D38['items'])}], 'the retained guided pack differs')
new40, gone40, more40, kept40 = [], {}, [], 0
for was, now in ((F39, F40), (C39, C40)):
    k = len(was['items']); need7(now['packId'] == was['packId'] and [i['id'] for i in now['items'][:k]] == [i['id'] for i in was['items']], 'an earlier item moved in ' + was['packId'])
    for o, i in zip(was['items'], now['items']):
        if canon(o) == canon(i): kept40 += 1
        else: gone40[ref(o)] = {'packId': was['packId'], 'packVersion': was['packVersion'], 'item': o}; new40.append((ref(i), chash(i), now['packId'], now['packVersion'])); need7(i['itemVersion'] == o['itemVersion'] + 1, 'a revised item skips a version: ' + ref(i))
    more40 += [(ref(i), chash(i), now['packId'], now['packVersion']) for i in now['items'][k:]]
chg40 = {f"{x['id']}@v{x['toVersion']}" for x in m40['changedItems']}
need7(kept40 == 2126 and len(new40) == 13 and len(more40) == 86 and sorted(new40 + more40) == sorted((ref(i), i['finalHash'], i['pack'], i['packVersion']) for i in m40['items']), 'the added and revised items differ from the manifest')
need7([r for r, *_ in more40] == [ref(i) for p in (F40, C40) for i in m40['items'] if i['pack'] == p['packId'] and ref(i) not in chg40], 'the additions are in another order')
need7({r: chash(x['item']) for r, x in gone40.items()} == m40['historicalItemHashes'] and {r for r, *_ in new40} == chg40, 'the revised items differ from the manifest')
by40 = {i['id']: i for i in C40['items']}; need7(len(m40['retiredFromTopic']) == 40 and all(chash(by40[x['id']]) == x['hash'] and by40[x['id']]['itemVersion'] == x['itemVersion'] for x in m40['retiredFromTopic']), 'a retired check differs from the manifest')
change40 = jstr({'change': X40, 'items': [[ref(i), i['finalHash']] for i in m40['items']], 'packs': [[p['packId'], p['packVersion'], chash(p)] for p in (F40, C40, D38)], 'priorPacks': m40['priorPacksToAppend'], 'replaced': gone40})
# P2 (coding foundations): curriculum 1.41.0. Same rule: the manifest is pinned here. All three packs grow at the end; nothing is revised or retired, so no earlier item ships again. The version lists of all three packs of 1.40.0 ship as history.
P2R = C/'p2r'; MAN41_SHA256 = '2b2104a341e2258188853e778af1d12f3c4b3df38527972e70594ee88af2420b'
def need8(ok, why):
    if not ok: sys.exit('P2: ' + why)
b41 = (P2R/'CHANGE-MANIFEST.json').read_bytes(); need8(hashlib.sha256(b41).hexdigest() == MAN41_SHA256, 'the manifest is not the approved one'); m41 = json.loads(b41); in41 = {}
for f, x in m41['files'].items(): b = (P2R/f).read_bytes(); need8(len(b) == x['bytes'] and hashlib.sha256(b).hexdigest() == x['sha256'], 'file differs from the approved one: ' + f); in41[f] = json.loads(b); need8(chash(in41[f]) == x['canonicalHash'], 'content hash differs: ' + f)
need8(set(p.name for p in P2R.iterdir()) == set(in41) | {'CHANGE-MANIFEST.json'}, 'the folder holds other files')
F41, C41, D41, T41, N41, X41 = (in41[f] for f in ('java-foundations-1.41.0.json', 'java-recall-1.39.0.json', 'java-structures-guided-1.23.0.json', 'tree-1.41.0.json', 'navmap-1.41.0.json', 'change-1.41.0.json'))
base41 = {'foundations': F40, 'checks': C40, 'drills': D38, 'tree': T40, 'navmap': N40, 'change': X40}
need8(set(m41['baseline']['contentHashes']) == set(base41) and all(chash(o) == m41['baseline']['contentHashes'][k] for k, o in base41.items()), 'the 1.40.0 baseline differs')
need8({k: m41[k] for k in ('contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges')} == X41, 'the change file and the manifest differ')
prior41 = [prior(P1R/'java-foundations-1.40.0.json'), prior(P1R/'java-recall-1.38.0.json'), prior(CP5/'java-structures-guided-1.22.0.json')]
need8(prior41 == m41['priorPacksToAppend'], 'the earlier pack lists differ')
need8([len(set(p['refs'].split())) for p in prior41] == [len(p['refs'].split()) for p in prior41] == [1443, 782, 116], 'an earlier pack list is incomplete or names an item twice')
need8(not any(m41[k] for k in ('changedItems', 'historicalItemHashes', 'retiredFromTopic', 'movedLinks', 'retainedPacks')), 'the manifest replaces, retires, moves or retains something')
more41, kept41 = [], 0
for was, now in ((F40, F41), (C40, C41), (D38, D41)):
    k = len(was['items']); need8(now['packId'] == was['packId'] and canon(now['items'][:k]) == canon(was['items']), 'an earlier item changed or moved in ' + was['packId']); kept41 += k
    more41 += [(ref(i), chash(i), now['packId'], now['packVersion']) for i in now['items'][k:]]
need8(kept41 == 2341 and len(more41) == 81 and sorted(more41) == sorted((ref(i), i['finalHash'], i['pack'], i['packVersion']) for i in m41['items']), 'the added items differ from the manifest')
need8([r for r, *_ in more41] == [ref(i) for p in (F41, C41, D41) for i in m41['items'] if i['pack'] == p['packId']], 'the additions are in another order')
change41 = jstr({'change': X41, 'items': [[ref(i), i['finalHash']] for i in m41['items']], 'packs': [[p['packId'], p['packVersion'], chash(p)] for p in (F41, C41, D41)], 'priorPacks': m41['priorPacksToAppend'], 'replaced': {}})
# P3 (Redis, Kafka, key-value and wide-column databases): curriculum 1.42.0. Same rule: the manifest is pinned here. Lessons and questions grow at the end; the guided exercises stay at 1.23.0. Nothing is revised or retired. The version lists of the two packs that change ship as history.
P3R = C/'p3r'; MAN42_SHA256 = '1dda8eb23f0faa5c775ff05ea7365f9c12732359b14d44d539ed651a2c5e6041'
def need9(ok, why):
    if not ok: sys.exit('P3: ' + why)
b42 = (P3R/'CHANGE-MANIFEST.json').read_bytes(); need9(hashlib.sha256(b42).hexdigest() == MAN42_SHA256, 'the manifest is not the approved one'); m42 = json.loads(b42); in42 = {}
for f, x in m42['files'].items(): b = (P3R/f).read_bytes(); need9(len(b) == x['bytes'] and hashlib.sha256(b).hexdigest() == x['sha256'], 'file differs from the approved one: ' + f); in42[f] = json.loads(b); need9(chash(in42[f]) == x['canonicalHash'], 'content hash differs: ' + f)
need9(set(p.name for p in P3R.iterdir()) == set(in42) | {'CHANGE-MANIFEST.json'}, 'the folder holds other files')
F42, C42, T42, N42, X42 = (in42[f] for f in ('java-foundations-1.42.0.json', 'java-recall-1.40.0.json', 'tree-1.42.0.json', 'navmap-1.42.0.json', 'change-1.42.0.json'))
base42 = {'foundations': F41, 'checks': C41, 'drills': D41, 'tree': T41, 'navmap': N41, 'change': X41, 'vocabulary': json.loads((C/'g1_x_import'/'vocab-1.7.0.json').read_text())}
need9(set(m42['baseline']['contentHashes']) == set(base42) and all(chash(o) == m42['baseline']['contentHashes'][k] for k, o in base42.items()), 'the 1.41.0 baseline differs')
need9({k: m42[k] for k in ('contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges')} == X42, 'the change file and the manifest differ')
prior42 = [prior(P2R/'java-foundations-1.41.0.json'), prior(P2R/'java-recall-1.39.0.json')]
need9(prior42 == m42['priorPacksToAppend'], 'the earlier pack lists differ')
need9([len(set(p['refs'].split())) for p in prior42] == [len(p['refs'].split()) for p in prior42] == [1468, 824], 'an earlier pack list is incomplete or names an item twice')
need9([(p['packId'], p['version'], p['canonicalHash'], p['records']) for p in m42['retainedPacks']] == [(D41['packId'], D41['packVersion'], chash(D41), len(D41['items']))], 'the retained guided pack differs')
need9(not any(m42[k] for k in ('changedItems', 'historicalItemHashes', 'retiredFromTopic', 'movedLinks')), 'the manifest replaces, retires or moves something')
more42, kept42 = [], len(D41['items'])
for was, now in ((F41, F42), (C41, C42)):
    k = len(was['items']); need9(now['packId'] == was['packId'] and canon(now['items'][:k]) == canon(was['items']), 'an earlier item changed or moved in ' + was['packId']); kept42 += k
    more42 += [(ref(i), chash(i), now['packId'], now['packVersion']) for i in now['items'][k:]]
need9(kept42 == 2422 and len(more42) == 41 and sorted(more42) == sorted((ref(i), i['finalHash'], i['pack'], i['packVersion']) for i in m42['items']), 'the added items differ from the manifest')
need9([r for r, *_ in more42] == [ref(i) for p in (F42, C42) for i in m42['items'] if i['pack'] == p['packId']], 'the additions are in another order')
change42 = jstr({'change': X42, 'items': [[ref(i), i['finalHash']] for i in m42['items']], 'packs': [[p['packId'], p['packVersion'], chash(p)] for p in (F42, C42, D41)], 'priorPacks': m42['priorPacksToAppend'], 'replaced': {}})
# P4 (common design cases, low-level design questions): curriculum 1.43.0. Same rule: the manifest is pinned here. Two packs change; the guided exercises stay at 1.23.0. Ten sheets are revised and their earlier versions ship as history. 74 questions retire.
P4R = C/'p4r'; MAN43_SHA256 = '62726bc62def495871727e2ce9128fd8fbeda81cdffbbf7a601a19f0b815afe6'; ORACLE43_SHA256 = '1e790c7081a3515c50b7d70b475e91396c64511a2593ba4218404e665a2e5f59'
def need10(ok, why):
    if not ok: sys.exit('P4: ' + why)
b43 = (P4R/'CHANGE-MANIFEST.json').read_bytes(); need10(hashlib.sha256(b43).hexdigest() == MAN43_SHA256, 'the manifest is not the approved one'); m43 = json.loads(b43); in43 = {}
for f, x in m43['files'].items(): b = (P4R/f).read_bytes(); need10(len(b) == x['bytes'] and hashlib.sha256(b).hexdigest() == x['sha256'], 'file differs from the approved one: ' + f); in43[f] = json.loads(b); need10(chash(in43[f]) == x['canonicalHash'], 'content hash differs: ' + f)
need10(set(p.name for p in P4R.iterdir()) == set(in43) | {'CHANGE-MANIFEST.json', 'RETIREMENT-ORACLE.json'}, 'the folder holds other files')
F43, C43, T43, N43, X43 = (in43[f] for f in ('java-foundations-1.43.0.json', 'java-recall-1.41.0.json', 'tree-1.43.0.json', 'navmap-1.43.0.json', 'change-1.43.0.json'))
base43 = {'foundations': F42, 'checks': C42, 'drills': D41, 'tree': T42, 'navmap': N42, 'change': X42, 'vocabulary': base42['vocabulary']}
need10(set(m43['baseline']['contentHashes']) == set(base43) and all(chash(o) == m43['baseline']['contentHashes'][k] for k, o in base43.items()), 'the 1.42.0 baseline differs')
need10({k: m43[k] for k in ('contract', 'treeFrom', 'treeTo', 'navigationAppend', 'nodeChanges')} == X43, 'the change file and the manifest differ')
prior43 = [prior(P3R/'java-foundations-1.42.0.json'), prior(P3R/'java-recall-1.40.0.json')]
need10(prior43 == m43['priorPacksToAppend'], 'the earlier pack lists differ')
need10([len(set(p['refs'].split())) for p in prior43] == [len(p['refs'].split()) for p in prior43] == [1491, 842], 'an earlier pack list is incomplete or names an item twice')
need10(m43['retainedPacks'] == [{'packId': D41['packId'], 'version': D41['packVersion'], 'canonicalHash': chash(D41), 'records': len(D41['items'])}], 'the retained guided pack differs')
need10(m43['movedLinks'] == [], 'the manifest moves a link')
gone43, new43, more43, kept43 = {}, [], [], len(D41['items'])
for was, now in ((F42, F43), (C42, C43)):
    k = len(was['items']); need10(now['packId'] == was['packId'] and [i['id'] for i in now['items'][:k]] == [i['id'] for i in was['items']], 'an earlier item moved in ' + was['packId'])
    for o, i in zip(was['items'], now['items']):
        if canon(o) == canon(i): kept43 += 1
        else: gone43[ref(o)] = {'packId': was['packId'], 'packVersion': was['packVersion'], 'item': o}; new43.append((ref(i), chash(i), now['packId'], now['packVersion'])); need10(i['itemVersion'] == o['itemVersion'] + 1, 'a revised item skips a version: ' + ref(i))
    more43 += [(ref(i), chash(i), now['packId'], now['packVersion']) for i in now['items'][k:]]
chg43 = {f"{x['id']}@v{x['toVersion']}" for x in m43['changedItems']}
need10(kept43 == 2453 and len(new43) == 10 and len(more43) == 100 and sorted(new43 + more43) == sorted((ref(i), i['finalHash'], i['pack'], i['packVersion']) for i in m43['items']), 'the added and revised items differ from the manifest')
need10([r for r, *_ in more43] == [ref(i) for p in (F43, C43) for i in m43['items'] if i['pack'] == p['packId'] and ref(i) not in chg43], 'the additions are in another order')
need10({r: chash(x['item']) for r, x in gone43.items()} == m43['historicalItemHashes'] and {r for r, *_ in new43} == chg43, 'the revised items differ from the manifest')
# The 74 retirements are compared with QA's own list, which was derived from the reviewed sources and not from the files above: in the manifest, in the change list, in both trees place by place, and in the program.
bo43 = (P4R/'RETIREMENT-ORACLE.json').read_bytes(); need10(hashlib.sha256(bo43).hexdigest() == ORACLE43_SHA256, 'the retirement list of QA is not the approved one'); or43 = json.loads(bo43)
by43, was43 = {i['id']: i for i in C43['items']}, {i['id']: i for i in C42['items']}; pair43 = {o: (x['topic'], x['replacedBy']) for o, x in or43.items()}
need10(len(or43) == 74 and len({x['replacedBy'] for x in or43.values()}) == 74 and not any(x['answersTransfer'] for x in or43.values()), 'the retirement list is incomplete, names a replacement twice or transfers answers')
need10(len(m43['retiredFromTopic']) == 74 and {r['id']: {k: r[k] for k in ('answersTransfer', 'hash', 'itemVersion', 'replacedBy', 'topic', 'unit')} for r in m43['retiredFromTopic']} == or43, 'the manifest retires other questions than the list of QA')
need10(all(chash(by43[o]) == chash(was43[o]) == x['hash'] and by43[o]['itemVersion'] == x['itemVersion'] and x['replacedBy'] in by43 and x['replacedBy'] not in was43 for o, x in or43.items()), 'a retired question was changed, or its replacement is not new')
need10(sorted((c['id'], o) for c in X43['nodeChanges'] for o in c['retiredFromTopic']['checkIds']) == sorted((t, o) for o, (t, _) in pair43.items()), 'the change list retires other questions than the list of QA')
for o, n in zip(T42['nodes'], T43['nodes']): need10(o['id'] == n['id'] and n['checkIds'] == [pair43[c][1] if pair43.get(c, ('',))[0] == n['id'] else c for c in o['checkIds']], 'a question of the topic does not stand where the list of QA puts it: ' + n['id'])
need10(not set(or43) & {c for n in T43['nodes'] for c in n['checkIds']}, 'a retired question is still in a topic')
r43 = (d/'successor.js').read_text().split('const R43 = {', 1)[1].split('hashes: {', 1)[0]; code43 = [(t, *p) for t, s in re.findall(r"\{ id: '([^']+)', sheet: .*?swap: \[(.*?)\] \}", r43, re.S) for p in re.findall(r"\['([^']+)', '([^']+)'\]", s)]
need10(len(code43) == 74 and sorted(code43) == sorted((t, o, n) for o, (t, n) in pair43.items()), 'the program retires other questions than the list of QA')
app43 = (d/'app.js').read_text()
for what, line in (('closing', "RET43().includes(id) ? [CH43()] : null"), ('showing earlier answers', "...(inUse(CH43()) ? of(CH43()) : [])]; return ids; }"), ('checking saved references', "...RET40(), ...RET43(), ...["), ('the list itself', "RET43 = () => CH43().change.nodeChanges.flatMap(c => c.retiredFromTopic.checkIds);")): need10(app43.count(line) == 1, 'the program does not use the retired questions for ' + what)
change43 = jstr({'change': X43, 'items': [[ref(i), i['finalHash']] for i in m43['items']], 'packs': [[p['packId'], p['packVersion'], chash(p)] for p in (F43, C43, D41)], 'priorPacks': m43['priorPacksToAppend'], 'replaced': gone43})
bundle = '{vocab:%s,vocab11:%s,vocab12:%s,vocab13:%s,vocab14:%s,vocab15:%s,vocab16:%s,rubrics:%s,rubricsV2:%s,rubricsSys:%s,rubricsBackend:%s,paths:%s,paths13:%s,paths12:%s,paths11:%s,paths10:%s,pack:%s,foundations:%s,checks:%s,drills:%s,tree:%s,tree142:%s,tree141:%s,tree140:%s,tree139:%s,tree138:%s,tree137:%s,tree136:%s,tree135:%s,tree134:%s,tree133:%s,tree132:%s,tree131:%s,tree130:%s,tree129:%s,tree128:%s,tree127:%s,tree126:%s,tree125:%s,tree124:%s,tree123:%s,tree122:%s,tree121:%s,tree120:%s,tree119:%s,tree118:%s,tree117:%s,tree116:%s,tree115:%s,tree114:%s,tree113:%s,tree112:%s,tree111:%s,tree110:%s,tree19:%s,tree18:%s,tree17:%s,tree16:%s,tree15:%s,tree14:%s,tree13:%s,tree12:%s,tree11:%s,tree10:%s,navmap:%s,navmap142:%s,navmap141:%s,navmap140:%s,navmap139:%s,navmap138:%s,navmap137:%s,navmap136:%s,navmap135:%s,navmap134:%s,navmap133:%s,navmap132:%s,navmap131:%s,vocab17:%s,rubricsDesign:%s,designPilot:%s,modelAnswers:%s,change133:%s,change134:%s,change135:%s,change136:%s,change137:%s,change138:%s,change139:%s,change140:%s,change141:%s,change142:%s,change143:%s}' % (lit('vocab.json'), lit('vocab-1.1.0.json',IN2), lit('vocab-1.2.0.json',IN3), lit('vocab-1.3.0.json',IN4), lit('vocab-1.4.0.json',IN5), lit('vocab-1.5.0.json',IN15), lit('vocab-1.6.0.json',IN20), lit('rubrics.json'), lit('rubrics-v2.json'), lit('rubrics-systems.json',IN15), lit('rubrics-backend-java.json',IN20), lit('learning-paths.json',IN19), lit('learning-paths.json',IN18), lit('learning-paths.json',IN17), lit('learning-paths.json',IN16), lit('learning-paths.json',IN15), lit('starter-java.json'), lit('java-foundations-1.43.0.json',P4R), lit('java-recall-1.41.0.json',P4R), lit('java-structures-guided-1.23.0.json',P2R), lit('tree-1.43.0.json',P4R), lit('tree-1.42.0.json',P3R), lit('tree-1.41.0.json',P2R), lit('tree-1.40.0.json',P1R), lit('tree-1.39.0.json',SD4), lit('tree-1.38.0.json',CP5), lit('tree-1.37.0.json',SD3), lit('tree-1.36.0.json',CP4), lit('tree-1.35.0.json',SD2), lit('tree-1.34.0.json',SD1), lit('tree.json',IN35), lit('foundations-tree.json',DG), lit('foundations-tree.json',IN33), lit('foundations-tree.json',IN32), lit('foundations-tree.json',IN31), lit('foundations-tree.json',IN30), lit('foundations-tree.json',IN29), lit('foundations-tree.json',IN28), lit('foundations-tree.json',IN27), lit('foundations-tree.json',IN26), lit('foundations-tree.json',IN25), lit('foundations-tree.json',IN24), lit('foundations-tree.json',IN23), lit('foundations-tree.json',IN22), lit('foundations-tree.json',IN21), lit('foundations-tree.json',IN20), lit('foundations-tree.json',IN19), lit('foundations-tree.json',IN18), lit('foundations-tree.json',IN17), lit('foundations-tree.json',IN16), lit('foundations-tree.json',IN15), lit('foundations-tree.json',IN14), lit('foundations-tree.json',IN13), lit('foundations-tree.json',IN12), lit('foundations-tree.json',IN11), lit('foundations-tree.json',IN10), lit('foundations-tree.json',IN9), lit('foundations-tree.json',IN8), lit('foundations-tree.json',IN7), lit('foundations-tree.json',IN6), lit('foundations-tree.json',IN5), lit('foundations-tree.json',IN4), lit('foundations-tree.json',IN3), lit('foundations-tree.json',IN2), lit('navmap-1.43.0.json',P4R), lit('navmap-1.42.0.json',P3R), lit('navmap-1.41.0.json',P2R), lit('navmap-1.40.0.json',P1R), lit('navmap-1.39.0.json',SD4), lit('navmap-1.38.0.json',CP5), lit('navmap-1.37.0.json',SD3), lit('navmap-1.36.0.json',CP4), lit('navmap-1.35.0.json',SD2), lit('navmap-1.34.0.json',SD1), lit('navmap.json',IN35), lit('navigation-map.json',DG), lit('navigation-map.json',IN33), lit('vocab-1.7.0.json',DG), lit('design-system-v1.json',DG), lit('hld-pilot.json',DG), lit('model-answers.json',IN34), change, change34, change35, change36, change37, change38, change39, change40, change41, change42, change43)
core = (d/'core.js').read_text().replace("if (typeof module !== 'undefined') module.exports = CORE;", '')
dsg = (d/'design.js').read_text().replace("if (typeof module !== 'undefined') module.exports = DD;", '')
dck = (d/'dchecks.js').read_text().replace("if (typeof module !== 'undefined') module.exports = DC;", '')
out = t.replace('/*BUNDLE*/', bundle).replace('/*CORE*/', core).replace('/*DESIGN*/', dsg).replace('/*DCHECKS*/', dck).replace('/*DSESSION*/', (d/'dsession.js').read_text().replace("if (typeof module !== 'undefined') module.exports = DS;", '')).replace('/*DGRADE*/', (d/'dgrade.js').read_text().replace("if (typeof module !== 'undefined') module.exports = DG;", '')).replace('/*LEARN*/', (d/'learn.js').read_text().replace("if (typeof module !== 'undefined') module.exports = LEARN;", '')).replace('/*APP*/', (d/'integrity.js').read_text().replace("if (typeof module !== 'undefined') module.exports = LDI;", '') + (d/'successor.js').read_text().replace("if (typeof module !== 'undefined') module.exports = SUCC;", '') + (d/'map.js').read_text().replace("if (typeof module !== 'undefined') module.exports = RMAP;", '') + (d/'ui.js').read_text() + (d/'work.js').read_text() + (d/'daily.js').read_text() + (d/'app.js').read_text()).replace('/*CSS*/', (d/'ui.css').read_text())
# ENG-1: read the embedded content back from the finished page and compare every document with its approved file or change list
at = out.index('const BUNDLE = {') + len('const BUNDLE = {'); docs = {}
while out[at] != '}':
    m = re.compile(r',?(\w+):').match(out, at); docs[m[1]], at = json.JSONDecoder().raw_decode(out, m.end())
files = [k for k in docs if not k.startswith('change')]; lists = {'change133': change, 'change134': change34, 'change135': change35, 'change136': change36, 'change137': change37, 'change138': change38, 'change139': change39, 'change140': change40, 'change141': change41, 'change142': change42, 'change143': change43}
if len(files) != len(SOURCES) or {k: docs[k] for k in docs if k not in files} != {k: json.loads(v) for k, v in lists.items()}: sys.exit('compact JSON: the finished page holds other documents')
for k, (f, s) in zip(files, SOURCES): same_json(s, docs[k], f'{k} ({f}) in the finished page')
page = out.encode('utf-8'); size = len(page); held = len(bundle.encode('utf-8'))
print(f'{size:,} bytes: {held:,} embedded content in {len(docs)} documents, {size - held:,} program and style. {size / MAX_BYTES:.1%} of the limit, {MAX_BYTES - size:,} bytes free')
if size > MAX_BYTES: sys.exit(f'PAGE TOO LARGE: {size:,} bytes, the limit is {MAX_BYTES:,}. No page was written')
if size > WARN_BYTES: print(f'WARNING: the page has {size:,} bytes, more than {WARN_BYTES:,}', file=sys.stderr)
OUT.mkdir(parents=True, exist_ok=True); (OUT/'index.html').write_bytes(page)
