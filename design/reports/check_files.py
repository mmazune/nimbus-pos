# opens every saved file with other programs: poppler and qpdf for PDF, openpyxl for Excel, csv for CSV
import sys, os, json, csv, subprocess, glob, re
import openpyxl
d = sys.argv[1]; bad = []; n = {'pdf': 0, 'xlsx': 0, 'csv': 0}
def say(f, m): bad.append(f'! {os.path.basename(f)}: {m}')
for f in sorted(glob.glob(d + '/*')):
    if f.endswith('.json'): continue
    o = json.load(open(f + '.json')); ext = f.rsplit('.', 1)[1]; n[ext] += 1
    if ext == 'pdf':
        r = subprocess.run(['qpdf', '--check', f], capture_output=True, text=True)
        if r.returncode: say(f, 'qpdf: ' + (r.stderr or r.stdout)[-160:])
        t = subprocess.run(['pdftotext', '-layout', f, '-'], capture_output=True, text=True).stdout
        if o[0]['n'].split()[0] not in t: say(f, 'its own name is not in the text')
        if re.search(r'undefined|NaN|\bnull\b', t): say(f, 'broken words')
        if '\u2026' in t: say(f, 'words are cut')
        for p in t.split('\f')[:-1]:
            if len(p.split()) < 8: say(f, 'a page with almost nothing on it')
        if os.path.getsize(f) > 900000: say(f, f'{os.path.getsize(f)//1024} KB')
    elif ext == 'xlsx':
        w = openpyxl.load_workbook(f); names = w.sheetnames; pack = len(o) > 1; k = 1 if pack else 0
        if pack and (names[0] != 'Inside' or not w['Inside']['A6'].hyperlink): say(f, 'the pack does not open on a list of what is inside')
        for r in o:
            blocks = list(zip(r['parts'], r['rows'])) if r['parts'] else [(r['n'], r['rows'])]
            for i, (h, m) in enumerate(blocks):
                s = w[names[k]]; k += 1
                if not s._images: say(f, f'no logo on {s.title}')
                if s.freeze_panes != 'A7': say(f, f'headings do not stay in sight on {s.title}: {s.freeze_panes}')
                if m and not s.auto_filter.ref: say(f, f'no filter on {s.title}')
                heads = [c.value for c in s[6] if c.value]
                if len(set(heads)) != len(heads): say(f, f'two columns with one name on {s.title}: {heads}')
                body = [row for row in s.iter_rows(min_row=7, values_only=True)]
                last = body[-1] if body else None; tot = bool(last and last[0] == 'Total'); rows = body[:-1] if tot else body
                rows = [x for x in rows if any(v is not None for v in x)]
                if len(rows) != m: say(f, f'{s.title}: {len(rows)} lines, the screen has {m}')
                if r['sum'] and tot:
                    for name, v in r['sum']:
                        if name in heads:
                            j = heads.index(name); a = sum(x[j] or 0 for x in rows if isinstance(x[j], (int, float)))
                            if abs(a - v) > max(2, len(rows)): say(f, f'{name} adds up to {a}, the screen says {v}')
                            if not str(last[j]).startswith('=SUBTOTAL(109,'): say(f, f'the total of {name} is not a formula')
            if not pack: k += 1
    else:
        L = list(csv.reader(open(f, encoding='utf-8-sig')))
        m = o[0]['rows'][0] if o[0]['parts'] else o[0]['rows']
        if len(L) - 1 != m: say(f, f'{len(L)-1} lines, the screen has {m}')
        if any(len(x) != len(L[0]) for x in L): say(f, 'lines of different length')
print(f"{n['pdf']} PDF, {n['xlsx']} Excel and {n['csv']} CSV files opened with other programs"); print('\n'.join(bad))
