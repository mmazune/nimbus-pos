#!/bin/sh
# Puts one fault in at a time and shows that check.js sees it. Each line must say "seen".
cd "$(dirname "$0")" && cp index.html /tmp/plant-good.html && n=0; m=0
try() { [ -n "$P" ] && ! echo "$1" | grep -q "$P" && return; n=$((n+1)); python3 - "$2" "$3" <<'P'
import sys
s=open('/tmp/plant-good.html').read(); a,b=sys.argv[1],sys.argv[2]
if a not in s: print('  the place to spoil was not found:',a[:60]); sys.exit()
open('/tmp/plant-bad.html','w').write(s.replace(a,b,1))
P
if ROLE=${W:-waiter,cashier} MAX=99 node check.js ${5:---quick} /tmp/plant-bad.html | grep -q "$4"; then echo "seen    $1"; m=$((m+1)); else echo "MISSED  $1"; fi; }
try "a word cut on a table" "s = Math.max(12.1, Math.min(two ? 16 : 15, av / 4.15," "s = Math.max(12.1, Math.min(two ? 26 : 25, av / 2.15," "text cut\|cut on a table"
try "grey on grey" "--mute:#596073" "--mute:#A9AFC0" "hard to read"
try "two filled buttons" "i === dev.first ? 'p sm' : 't sm'" "'p sm'" "two filled buttons"
try "a dead button" "ACT.other = (d, x) => {" "ACT.other = (d, x) => { return;" "does nothing"
try "a small target" ".btn.sm{min-height:44px" ".btn.sm{min-height:30px" "too small"
try "a total that is not its lines" "gross = o => sum(sentL(o).map(amt))" "gross = o => sum(sentL(o).map(amt)) + 500" "do not make its total"
try "a drawer that forgets" "+ held(T, 'cash');" "+ held(T, 'cash') - S.paid.length;" "drawer does not hold"
try "one tap more" "ACT.again = d => {" "ACT.again = d => { if (!d.zz) { d.zz = 1; return; }" "too many taps\|does nothing"
try "a till that is not told" "devs.forEach(draw); strip();" "draw(devs[0]); strip();" "not on the till"
try "URA on the screen" "The receipt is printing." "The receipt is sent to URA." "must not be there"
M="money or a table"
try "the safe with one name" "x.st = 2; x.pin = ''; return; }" "}" "one name" --money
try "a bill with dishes nobody sent" "nw = NW.length, ask0 = moneyAsk(o)" "nw = 0, ask0 = moneyAsk(o)" "nobody sent" --money
try "a discount that waits" "ask0 = moneyAsk(o), ask =" "ask0 = null, ask =" "discount waits" --money
try "one message, two bills" "const old = usedW(p.how, p.ref); if (old)" "const old = usedW(p.how, p.ref); if (0)" "pays two bills" --money
try "a taken table that is offered" "const open2 = n => table(n).k === 'free' && !book(n, 105);" "const open2 = n => table(n).k !== 'booked';" "is offered" --money
try "a double press" "< 400 && Math.hypot" "< 0 && Math.hypot" "double press" --money
try "the day closed without the phones" "[S().phones ? 0 : 1, " "[0, " "never read" --money
try "the whole bill goes to one debtor" "amt: amount(d, o), why: \`\${p.name.trim()}, by" "amt: N.due(o), why: \`\${p.name.trim()}, by" "pays later" --money
try "the network starts the evening again" "['empty', 'train'].includes(v) ||" "1 ||" "starts again" --money
try "a refund with no end" "z.back = (z.back || 0) + q;" "" "given back twice" --money
try "a payment lost when a bill is opened" "o.done = null; o.reopened" "o.done = null; o.pays = []; o.reopened" "loses its money" --money
try "digits that only one network knows" "if (p.how === how && p.ref === ref)" "if (p.how === how && p.ref === ref && p.net === 'MTN' && !1)" "used digits pass" --money
try "a short till, accepted" "wr = [['Cash', df]].filter(z => Math.abs(z[1]) > OFF)" "wr = []" "50,000 short" --money
try "a supervisor with no limit" "N.own(d.who) + amt > N.lim('dis', 50000)" "0 > N.lim('dis', 50000)" "gives a whole bill away" --money
try "an answer nobody hears" "answers(dev).forEach(a => {" "[].forEach(a => {" "never come back" --money
try "a question to nobody" "a.to ||= whoAnswers(x.by, a.kind, a.amt || 0);" "a.to = a.val || a.to; a.to ||= whoAnswers(x.by, a.kind, a.amt || 0);" "goes to nobody" --money
try "an allergy lost on the way back" "if (!o || !(o.lines.length || o.touchd)) return;" "if (!o || !o.lines.length) return;" "allergy is thrown" --money
try "a count sheet that leaves refunds out" "\${B.map(z => kv(\`Money given back" "\${[].map(z => kv(\`Money given back" "does not add up" --money
W="behind the floor"
try "an offer joins the full price" "(l.price ?? null) === pr &&" "" "full price" --money
try "same again says another sum" "nowP(N.item(l), l) * l.q" "N.one(l) * l.q + 7000" "same again says" --money
try "a discount worked out once" "Math.round(onSum(O(a.o), a.on) * a.pct / 100) : a.fix" "Math.round(gross(O(a.o)) * 1.5 * a.pct / 100) : a.fix" "is shown as" --money
try "the store gives what it has not" "Math.min(got[l.i] ?? l.q, lvl('main', l.i))" "(got[l.i] ?? l.q)" "more than its shelf" --money
try "a shelf below nothing" "S().st[p][i] = Math.max(0, v);" "S().st[p][i] = v;" "less than nothing" --money
try "a wall that is not in order" "const B = T_.map(box), flow" "T_ = T_.slice().reverse(); const B = T_.map(box), flow" "order of the cooking" --money
try "a dish torn from its choices" "L.push({ px: K.dish + (ch ? Math.ceil((ch.length + (now_ ? 5 : 0)) / cpl) * K.sub : 0), h: " "L.push({ px: K.dish, h: '<p class=\"tk1\">x</p>' }, { px: 300, h: '<p class=\"tkm\">y</p>' }, { px: 0, h: " "begins with choices" --money
try "the finished side still sells" "|| !!sideOut(l) ||" "||" "chips are finished" --money
try "six of the last four" "&& l.q > S.left[l.m]" "&& 0" "when four are left" --money
try "food to a closed kitchen" "(!!S.kshut && item(l).made === 'kitchen')" "(0)" "closed kitchen" --money
try "a send taken back keeps the beer" "E.use(l, -1); l.sent = null" "l.sent = null" "keeps the beer" --money
try "asked, and called on its way" "asked \${hm(w.at)}\`" "on its way\`" "nobody gave" --money
try "coming without a yes" "onOrd(i, ['sent', 'part'])" "onOrd(i, ['sent', 'part', 'ask'])" "counts as coming" --money
try "calm while something waits" "calm = L.length ?" "calm = 0 ?" "calm" --money
try "going home with work open" "lv.length ? lv.map" "0 ? lv.map" "goes home" --money
try "a till with money from nowhere" "KEEP, base: 0, bar: 1" "KEEP, base: 380000, bar: 1" "no bill brought" --money
try "a list that stops in silence" "L.length > n ? \`<div class=\"off\">\${b('atv', \`And \${L.length - n} more\`, 't', { k: 'n', v: n + 50 })}</div>\` : ''" "''" "stops in silence\|stop in silence" --money
try "250,000 with one tap" "off: !!no })}\` }; }; ACT.doheldb" "off: 0 })}\` }; }; ACT.doheldb" "one tap" --money
try "nuts without a word" "if (a && !d.at.f.has.includes(a)) d.at.f.has.push(a); }" "f0(a); }" "about nuts\|allergy with the thing" --money
try "hours that leave the morning out" "hr0(h => h < Math.max(17, hN - HB))" "0" "bars of the day" --money
try "a floor that does not fit" "minmax(\${P.h * lt < 44 ? 45 / lt : 0}px,1fr)" "minmax(96px,1fr)" "cut off" --money
try "a discount that grows" "Math.round(onSum(o, o.disc.on) * o.disc.pct / 100)" "Math.round(gross(o) * o.disc.pct / 100)" "grows with what is ordered later" --money
try "a page that is the last one too soon" "for (let i = 0; i < pg; i++) {" "for (let i = 0; i < Math.min(pg, 1); i++) {" "however long one looks" --money
try "a wrong number that calls a ticket" "if (!L.length) { u.kbad = k_; return; }" "if (!L.length) return wdone(d, T_[0]);" "calls another one ready" --money
try "a plate without its allergy" "const allB = (o, L) => {" "const allB = (o, L) => { return '';" "not told of the allergy" --money
try "a question that reaches nobody" "H.askQ({ k: 'time', o: o.id, by: d.who, p })" "0" "reaches nobody" --money
try "a shelf that is empty in silence" "return c != null && c <= 5 ? c : null;" "return null;" "does not say so" --money
try "told by mouth, made twice" "if (l.kept) l.told = l.sent;" "" "as if it were new" --money
try "a paid plate that vanishes" "S().paid.filter(o => !o.cancelled && !o.walk)).forEach(o => o.lines.filter(l => l.sent && !l.kept" "[]).forEach(o => o.lines.filter(l => l.sent && !l.kept" "vanishes" --money
try "change counted by the one who brings it" "h.back = S().now; h.says" "S().safe.in_.push({ at: S().now, amt: h.amt - sp, by: d.who }); h.back = S().now; h.says" "by himself" --money
try "shares that forget the discount" "q[s] = (q[s] || 0) + qAmt(o, l, l.q); });" "q[s] = (q[s] || 0) + N.amt(l); });" "split by guest" --money
try "a guess for the host" "(t.k === 'bill' && !N.live(t.o).some(l => N.lst(l) !== 'served'))" "t.k === 'bill' || (t.o && t.o.bill)" "is not served" --money
try "a printer nobody hears of" "pr0.forEach(p => put(" "[].forEach(p => put(" "printer has no paper" --money
try "tables that move with the news" "return { g, p: ok(q) ? q : plan(g.W, g.H, T3, g.gap, lt) }; };" "return { g, p: plan(g.W - (net ? 260 : 0), g.H, T3, g.gap, lt) }; };" "tables move\|cut off" --money
try "a wall that looks alive" "blind_ = VIEW.sit === 'load' || VIEW.sit === 'fail'," "blind_ = 0," "looks alive" --money
try "limits nobody obeys" "if (kind === 'void' && v > lim('vo', 100000)) return 'esther';" "" "more than her limit" --money
try "cash for the one who keeps the books" "d.role === 'accountant' ? \`<section class=\"card list\"><h3 class=\"sec in\">In and out" "0 ? \`<section class=\"card list\"><h3 class=\"sec in\">In and out" "takes cash out" --money
try "a till with money from nowhere, again" "S().safe.out.push({ at: S().now, amt: s.fl, k: 'chg'" "[].push({ at: S().now, amt: s.fl, k: 'chg'" "comes from nowhere" --money
try "moved, and called paid" "if (to) return { w: \`Moved to \${to}\`, moved: to };" "" "whose guests moved" --money
try "cheese for the one who may not" "...(f ? f.ex.map(z => EXAL[z]).filter(Boolean) : [])" "" "extra cheese goes" --money
try "goods at the price of the order" "const cameV = o => N.sum(o.L.map(l => (l.got || 0) * l.p))" "const cameV = o => H.ordSum(o)" "not at what came" --money
try "tables of somebody who left" "M_.forEach(o => { o.by = 'ruth'; });" "" "somebody who has left" --money
try "a finished dish that is still sold" "off.forEach(l => { l.void =" "off.forEach(l => { l.zz =" "stays on the bill" --money
W=chef try "a ticket under the bar" "(low_ ? 228 : 238)" "(low_ ? 190 : 200)" "under the bar" --look
try "a page that never ends" "X = columns(d, T1, Z_, X.sk); }" "X = columns(d, T1, Z_); }" "pages never end\|dishes of one table are shown\|the pages show" --money
try "a long order nobody sees" "if (gap_(R_)) { const Q = flow(z.rest(1), 1);" "if (0) { const Q = flow(z.rest(1), 1);" "because it is long" --money
echo "$m of $n"
