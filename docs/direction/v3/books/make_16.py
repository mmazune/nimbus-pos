"""Writes 16_API_AND_ACTIONS.md from books/actions.json. Run it after every change of the list."""
import json,re,collections,os
B=os.path.dirname(os.path.abspath(__file__)); D=os.path.dirname(B)
A=json.load(open(B+'/actions.json')); N=json.load(open(B+'/pages.json'))
L=[a for a in A if not a.get('sameAs')]
by=collections.defaultdict(list)
for a in L: by[a['page']].append(a)
st=collections.Counter(a['exists'].split(':')[0].split(' ')[0] if isinstance(a['exists'],str) else str(a['exists']) for a in L)
W={'yes':'yes','part':'part','no':'new'}
esc=lambda s:re.sub(r'\s+',' ',str(s or '')).replace('|','/').strip()
def ex(a):
    v=esc(a['exists']).lower(); return 'yes' if v.startswith('yes') else 'part' if v.startswith('part') else 'new'
c=collections.Counter(ex(a) for a in L); r=collections.Counter(a['run'] for a in L)
o=['# Every act, its button and its endpoint','',f"Made by `books/make_16.py` from `books/actions.json` (28 Dec 2026). **{len(L)} acts** on {len(by)} pages: {c['yes']} have their endpoint in the code today, {c['part']} have part of it, {c['new']} are new. {len(A)-len(L)} more rows repeat an act of another role and point to it.",'',
'## The rules','',
'1. **No act without all of these:** a page, a button, a role, an endpoint, a right, the tables it writes, who is told and where, the report it lands in, what it posts, what it does with no internet, and what undoes it. The list is the contract: a run that adds an act adds its row, and `books/check_actions.py` fails when a field is empty, a role or a page does not exist, two rows share an address, or a posting names a rule that is not in `posting_rules.json`.',
'2. **Addresses:** `/v1/` and a plural noun; an id; an act that is not a plain change is `POST …/{id}/void`. `/v1/orders/{id}` is the guest\'s bill, `/v1/supplier-invoices/{id}` the supplier\'s. No address says "bills".',
'3. **Every write** carries a key that makes a second press harmless, the version it was read at, the machine and the person. It answers with the new state, never "ok".',
'4. **Every read of a figure** answers value, comparison, "as at" and whether it is whole ("38 of 41 tills"), and the address of its own rows.',
'5. **An answer that needs a second person** is one record, a question: who asks, of whom, about what, until when. It stands in that person\'s Needs you, and the answer in the asker\'s.',
'6. **Pay is never in a shared answer.** An endpoint that a manager may read has no field for one person\'s pay; it is absent, not empty.','',
'## Counted by run','','| Run | Acts |','|---|---|']+[f'| {k} | {v} |' for k,v in sorted(r.items(),key=lambda z:-z[1])]+['','## Page by page','','"In code": yes, part, or new. "Posts" names the rule in `posting_rules.json`.']
order=['F','K','T','O','M','A','P','U','D','G','N']
for p in sorted(by,key=lambda x:(order.index(x[0]) if x[0] in order else 99,int(re.sub(r'\D','',x) or 0))):
    o+=['',f"### {p} {N.get(p,'')}",'','| Id | Act | Button | Who | Endpoint | In code | Posts | Undone by | Run |','|---|---|---|---|---|---|---|---|---|']
    for a in sorted(by[p],key=lambda a:(a['level'],a['id'])):
        post=', '.join(dict.fromkeys(re.findall(r'P-\d+[a-z]?',esc(a['posts'])))) or ('none' if esc(a['posts']).lower().startswith('none') else esc(a['posts'])[:60])
        o.append(f"| {a['id']} | {esc(a['action'])} | {esc(a['control'])[:70]} | {', '.join(a['role'])} | `{a['method']} {a['path']}` | {ex(a)} | {post} | {esc(a['undo'])[:60]} | {a['run']} |")
open(D+'/16_API_AND_ACTIONS.md','w').write('\n'.join(o)+'\n'); print(len(L),'acts',dict(c),len(by),'pages',os.path.getsize(D+'/16_API_AND_ACTIONS.md')//1024,'KB')
