# python3 build.py: one page that needs nothing outside itself.
import json, re, os, segno
os.chdir(os.path.dirname(os.path.abspath(__file__)))
R=lambda f:open(f,encoding='utf8').read()
def qr(t):
    q=segno.make(t,error='m',micro=False); m=[list(r) for r in q.matrix]; n=len(m); d=''.join(f'M{x} {y}h1v1h-1z' for y,r in enumerate(m) for x,v in enumerate(r) if v)
    return f'<svg viewBox="0 0 {n} {n}" shape-rendering="crispEdges" role="img" aria-label="Sample code for the till"><path d="{d}"/></svg>'
F=json.loads(R('fonts.json')); faces=''.join(f"@font-face{{font-family:Inter;font-weight:{w};src:url(data:font/ttf;base64,{f['ttf']})}}" for w,f in F.items())
js='const LOGOS='+R('logos.json')+',QR='+json.dumps({'bill':qr('SAMPLE BILL 10438')})+';\n'+R('papers.js')+R('app.js')
logo=json.loads(R('logos.json'))['pos']; mark='<svg viewBox="0 0 %s 100" role="img" aria-label="Nimbus POS"><path d="%s"/></svg>'%(logo['w'],''.join(p[0]+' '.join(map(str,p[1:])) for p in logo['p']))
html=f'''<!DOCTYPE html>
<html lang="en-UG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Nimbus POS papers</title><style>{faces}{R('app.css')}</style></head>
<body><header>{mark}<h1>Papers</h1><p>Sample venue, sample numbers</p></header>
<div class="pickl"><select id="pick" aria-label="Paper"></select></div>
<div class="wrap"><nav id="list" aria-label="Papers"></nav><main id="stage"><div id="ctls"></div><article id="paper"></article></main><aside><h2 id="title"></h2><div id="info" aria-live="polite"></div></aside></div>
<script>{js}</script></body></html>'''
assert not re.search(r'(src|href)="(?!data:|#)',html), 'points outside itself'
open('index.html','w',encoding='utf8').write(html); print('index.html',len(html)//1024,'KB')
