"""LD increment 1, content corrections (requirements 5.2). Reads the released pack, writes the next pack version. Three edits only:
1. delete one outdated sentence, 2. move the existing self-test paragraph to the top, 3. add the BadLot explanation to one lesson."""
import json, pathlib
H = pathlib.Path(__file__).resolve().parent; src = json.loads((H.parent/'p4b11d/foundations-pack.json').read_text())
OLD, LEAD = ' Graded design practice is not available yet.', 'Self-test before '
BAD = '''What goes wrong without the lock \u2022 BadLot
Suppose BadLot is the same class without synchronized. One bay is free. Gate A picks it, then pauses. Gate B picks the same bay, stores its ticket and returns. Then A stores its own ticket under the same bay number.
Both drivers hold a ticket, but the map has one entry for that bay. B\u2019s record was replaced, yet B\u2019s ticket was never canceled. Choosing the bay and storing the ticket must happen under the same lock.'''
changed = {'sentence': [], 'moved': [], 'lesson': []}
for it in src['items']:
    b0 = b = it['body'] if 'body' in it else None
    if b is None: continue
    if it['id'].startswith('sheet-'):
        if OLD in b: b = b.replace(OLD, ''); changed['sentence'].append(it['id'])
        L = b.split('\n'); at = [n for n, l in enumerate(L) if l.startswith(LEAD)]
        if len(at) == 1 and b.index(L[at[0]]) > len(b) / 2:
            p = L.pop(at[0]); rest = '\n'.join(L).strip('\n')
            while '\n\n\n' in rest: rest = rest.replace('\n\n\n', '\n\n')
            b = p + '\n\n' + rest; changed['moved'].append(it['id'])
    if it['id'] in ('sheet-jvm-guide', 'sheet-jcol-guide'):  # the same paragraph in its older form: 'Diagnose \u2014 self-test before reading. ...' to the end
        k = '\n\nDiagnose \u2014 self-test before reading.'; assert b.count(k) == 1; head, p = b.split(k); p = k.strip() + p; assert '\n\n' not in p.strip()
        b = p.strip() + '\n\n' + head.strip('\n'); changed['moved'].append(it['id'])
    if it['id'] == 'card-lld-parking-4':
        k = '\nPolicy choice \u2022'; assert b.count(k) == 1; b = b.replace(k, '\n' + BAD + k); changed['lesson'].append(it['id'])
    if b != b0: it['body'] = b; it['itemVersion'] += 1
src['packVersion'] = '1.32.0'; src['createdAt'] = '2026-12-27T00:00:00Z'
(H/'foundations-pack.json').write_text(json.dumps(src, indent=2, ensure_ascii=False) + '\n')
print({k: len(v) for k, v in changed.items()}, 'items changed', len(set(sum(changed.values(), []))))
