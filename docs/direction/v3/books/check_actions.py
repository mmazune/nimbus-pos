"""Fails when an act has a hole: python3 books/check_actions.py"""
import json,re,sys,os,collections
B=os.path.dirname(os.path.abspath(__file__)); A=json.load(open(B+'/actions.json')); N=json.load(open(B+'/pages.json')); P=json.load(open(B+'/posting_rules.json'))
rules={m for x in P for m in re.findall(r'P-\d+',json.dumps(x.get('id'))+json.dumps(x.get('rule','')))}
KEYS=['id','page','level','control','area','action','role','method','path','exists','rightKey','writes','tells','report','posts','offline','undo','run']
ROLES=set('owner manager supervisor accountant cashier waiter runner host bartender headbar chef headchef keeper storeman buyer auditor system nimbus team guest eventmanager door eventcashier organiser area parking'.split())
bad=[]; ids=collections.Counter(a['id'] for a in A); ways=collections.Counter((a['method'],a['path']) for a in A if not a.get('sameAs') and a['method'] not in ('','NONE','JOB'))
for a in A:
    i=a['id']
    for k in KEYS:
        if a.get(k) in (None,'',[]): bad.append(f'{i}: no {k}')
        if isinstance(a.get(k),str) and a[k].strip().upper()=='MISSING': bad.append(f'{i}: {k} is missing')
    if a['page'] not in N: bad.append(f"{i}: page {a['page']} is not known")
    if a['run']=='new': bad.append(f'{i}: no run builds it')
    for r in a['role']:
        if r not in ROLES: bad.append(f'{i}: role {r}')
    for r in re.findall(r'P-\d+',str(a['posts'])):
        if r not in rules: bad.append(f'{i}: rule {r} does not exist')
bad+=[f'{i}: twice' for i,n in ids.items() if n>1]+[f'{m} {p}: {n} rows' for (m,p),n in ways.items() if n>1]
print('\n'.join(bad[:80])); print(len(A),'rows,',len(bad),'faults'); sys.exit(1 if bad else 0)
