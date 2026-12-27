# python3 fonts.py: makes fonts/fonts.json once. The page and the PDF use the same outlines and the same widths, so what is previewed is what is saved.
import json, base64, io
from fontTools import subset
from fontTools.ttLib import TTFont, newTable
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
SRC = '/usr/share/fonts/opentype/inter/Inter-%s.otf'
CH = ''.join(chr(c) for c in range(32, 127)) + '\u00a0\u00b7\u00d7\u00e9\u00e8\u00e1\u00fc\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u2212\u2039\u203a\u2191\u2193\u2192\u2190\u25b2\u25bc\u2713\u00b0\u00bd\u00f7\u2265\u2264'
out = {}
for w, name in (('400', 'Regular'), ('600', 'SemiBold'), ('800', 'ExtraBold')):
    f = TTFont(SRC % name); o = subset.Options(); o.layout_features = ['tnum', 'kern', 'calt', 'ccmp']; o.name_IDs = [1, 2, 4, 6]; o.notdef_outline = True; o.glyph_names = True; o.hinting = False
    s = subset.Subsetter(o); s.populate(text=CH); s.subset(f)
    gs, order = f.getGlyphSet(), f.getGlyphOrder(); glyf = newTable('glyf'); glyf.glyphs = {}; glyf.glyphOrder = order
    for g in order:
        p = TTGlyphPen(None); gs[g].draw(Cu2QuPen(p, 1.0, reverse_direction=True)); glyf.glyphs[g] = p.glyph()
    f['loca'] = newTable('loca'); f['glyf'] = glyf; del f['CFF ']
    if 'VORG' in f: del f['VORG']
    m = f['maxp']; m.tableVersion = 0x00010000
    for k in 'maxZones maxTwilightPoints maxStorage maxFunctionDefs maxInstructionDefs maxStackElements maxSizeOfInstructions'.split(): setattr(m, k, 0)
    m.maxZones = 1; m.maxComponentElements = m.maxComponentDepth = 0
    f['post'].formatType = 3.0; f.sfntVersion = '\x00\x01\x00\x00'; f['head'].glyphDataFormat = 0; f['head'].indexToLocFormat = 0
    for g in order:
        x = glyf.glyphs[g]; x.recalcBounds(glyf); f['hmtx'][g] = (f['hmtx'][g][0], getattr(x, 'xMin', 0) if x.numberOfContours else 0)
    tn = {}
    for lk in f['GSUB'].table.LookupList.Lookup:
        for st in lk.SubTable:
            st = getattr(st, 'ExtSubTable', st)
            if hasattr(st, 'mapping'): tn.update({a: b for a, b in st.mapping.items() if b.endswith('.tf')})
    for t in f['cmap'].tables:
        if t.isUnicode(): t.cmap.update({0xE030 + i: d + '.tf' for i, d in enumerate('zero one two three four five six seven eight nine'.split())})  # even-width figures, by address: the preview asks for these
    b = io.BytesIO(); f.save(b); b.seek(0); g = TTFont(b); order = g.getGlyphOrder() if g['post'].formatType == 2 else order; upm = g['head'].unitsPerEm; cm = f.getBestCmap(); ids = {n: i for i, n in enumerate(f.getGlyphOrder())}; hm = f['hmtx']
    mp = {}
    for c in CH:
        n = cm.get(ord(c)); 
        if not n: print('missing', w, repr(c)); continue
        if c.isdigit(): n = tn.get(n, n)
        mp[c] = [ids[n], round(hm[n][0] * 1000 / upm)]
    os2, hh = f['OS/2'], f['hhea']; k = 1000 / upm; hd = f['head']
    out[w] = {'ttf': base64.b64encode(b.getvalue()).decode(), 'map': mp, 'n': len(ids), 'w': [round(hm[n][0] * 1000 / upm) for n in f.getGlyphOrder()], 'asc': round(hh.ascent * k), 'desc': round(hh.descent * k), 'cap': round(os2.sCapHeight * k), 'box': [round(v * k) for v in (hd.xMin, hd.yMin, hd.xMax, hd.yMax)]}
    print(w, len(b.getvalue()), len(ids))
json.dump(out, open('fonts/fonts.json', 'w'), separators=(',', ':'), ensure_ascii=False)
