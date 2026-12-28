#!/bin/sh
# Puts one fault in at a time and shows that check.js sees it. Each line must say "seen".
cd "$(dirname "$0")" && cp index.html /tmp/plant-good.html && k=0; n=0; m=0
try() { [ -n "$P" ] && ! echo "$1" | grep -q "$P" && return; k=$((k+1)); [ -n "$H" ] && [ $((k%2)) != "$H" ] && return; n=$((n+1)); python3 - "$2" "$3" "$H" <<'P'
import sys
s=open('/tmp/plant-good.html').read(); a,b=sys.argv[1],sys.argv[2]
if a not in s: print('  the place to spoil was not found:',a[:60]); sys.exit()
open('/tmp/plant-bad%s.html'%sys.argv[3],'w').write(s.replace(a,b,1))
P
if ROLE=${W:-waiter,cashier} STILL=${M-1} MAX=99 node check.js ${5:---quick} /tmp/plant-bad$H.html | grep -q "$4"; then echo "seen    $1"; m=$((m+1)); else echo "MISSED  $1"; fi; }
try "a word cut on a table" ".bn b{letter-spacing:-.02em}" ".bn b{letter-spacing:.3em}" "cut on a table"
try "grey on grey" "--mute:#596073" "--mute:#A9AFC0" "hard to read"
try "two filled buttons" "i === dev.first ? 'p sm' : 't sm'" "'p sm'" "two filled buttons"
try "a dead button" "ACT.hi = (d, x) => {" "ACT.hi = (d, x) => { return;" "does nothing"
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
try "the network starts the evening again" "['empty', 'train', 'full'].includes(v) ||" "1 ||" "starts again" --money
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
try "a lane that is not in order" "L: T_.filter(t => G.includes(t.g)), c: 1 })).filter(z => z.L.length); LN.forEach" "L: T_.filter(t => G.includes(t.g)).reverse(), c: 1 })).filter(z => z.L.length); LN.forEach" "not the oldest first" --money
try "a choice that is forgotten" "...l.ch.filter(z => z !== wh), ...l.ex, ...(l.lo || []).map(z => \`No \${z.toLowerCase()}\`)" "...l.ch.filter(z => z !== wh), ...l.ex" "forgets No\|says nothing" --money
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
W=waiter,cashier try "a table that is squeezed" ".tbl{min-width:0;height:108px" ".tbl{min-width:0;height:64px" "squeezed" --look
try "a discount that grows" "Math.round(onSum(o, o.disc.on) * o.disc.pct / 100)" "Math.round(gross(o) * o.disc.pct / 100)" "grows with what is ordered later" --money
try "tickets that do not scroll" ".tkbody.scr{overflow:auto;overscroll" ".tkbody.scr{overflow:hidden;overscroll" "do not scroll" --money
try "a wrong number that calls a ticket" "if (!L.length) { u.kbad = k_; return wlater(d); }" "if (!L.length) return wdone(d, T_[0]);" "calls another one ready" --money
try "a plate without its allergy" "const allB = (o, L) => {" "const allB = (o, L) => { return '';" "not told of the allergy" --money
try "a question that reaches nobody" "H.askQ({ k: 'time', o: o.id, by: d.who, p })" "0" "reaches nobody" --money
try "a shelf that is empty in silence" "return c != null && c <= 5 ? c : null;" "return null;" "does not say so" --money
try "told by mouth, made twice" "if (l.kept) l.told = l.sent;" "" "as if it were new" --money
try "a paid plate that vanishes" "S().paid.filter(o => !o.cancelled && !o.walk)).forEach(o => o.lines.filter(l => l.sent && !l.kept" "[]).forEach(o => o.lines.filter(l => l.sent && !l.kept" "vanishes" --money
try "change counted by the one who brings it" "h.back = S().now; h.says" "S().safe.in_.push({ at: S().now, amt: h.amt - sp, by: d.who }); h.back = S().now; h.says" "by himself" --money
try "shares that forget the discount" "q[s] = (q[s] || 0) + qAmt(o, l, l.q); });" "q[s] = (q[s] || 0) + N.amt(l); });" "split by guest" --money
try "a guess for the host" "(t.k === 'bill' && !N.live(t.o).some(l => N.lst(l) !== 'served'))" "t.k === 'bill' || (t.o && t.o.bill)" "is not served" --money
try "a printer nobody hears of" "pr0.forEach(p => put(" "[].forEach(p => put(" "printer has no paper" --money
try "tables that move with the news" "F = T_.filter(t => u.fs.includes(t.n) && !my(t.o))" "F = T_.filter(t => t.k === 'free')" "makes the others jump" --money
try "a wall that looks alive" "blind_ = VIEW.sit === 'load' || VIEW.sit === 'fail'," "blind_ = 0," "looks alive" --money
try "limits nobody obeys" "if (kind === 'void' && v > lim('vo', 100000)) return 'esther';" "" "more than her limit" --money
try "cash for the one who keeps the books" "d.role === 'accountant' ? \`<section class=\"card list\"><h3 class=\"sec in\">In and out" "0 ? \`<section class=\"card list\"><h3 class=\"sec in\">In and out" "takes cash out" --money
try "a till with money from nowhere, again" "S().safe.out.push({ at: S().now, amt: s.fl, k: 'chg'" "[].push({ at: S().now, amt: s.fl, k: 'chg'" "comes from nowhere" --money
try "moved, and called paid" "if (to) return { w: \`Moved to \${to}\`, moved: to };" "" "whose guests moved" --money
try "cheese for the one who may not" "...(f ? f.ex.map(z => EXAL[z]).filter(Boolean) : [])" "" "extra cheese goes" --money
try "goods at the price of the order" "const cameV = o => N.sum(o.L.map(l => (l.got || 0) * l.p))" "const cameV = o => H.ordSum(o)" "not at what came" --money
try "tables of somebody who left" "M_.forEach(o => { o.by = 'ruth'; });" "" "somebody who has left" --money
try "a finished dish that is still sold" "off.forEach(l => { l.void =" "off.forEach(l => { l.zz =" "stays on the bill" --money
W=kwall,bwall try "a ticket under the foot line" "const top = 28 + 11 + 7" "const top = 4" "under the bar" --look
try "orders that are only a number" "for (let w = T.length; w >= 0; w--)" "for (let w = T.length; w >= T.length; w--)" "only a number\|is late and hidden" --money
try "a long order nobody sees" "> z.h * .4 && m > 1" "> 1e9 && m > 1" "because it is long" --money
try "the colour of somebody else" "const mine = SERVES[R] ? o.by === dev.who" "const mine = SERVES[R] ? o.by !== dev.who" "has the colour of somebody else" --money
try "a free table that looks taken" "c = 'free'; l1" "c = 'oth'; l1" "does not say whose\|does not look it" --money
try "the late ones of others" "pass[v] = t => my(t.o) && f(t);" "" "the waiter reads" --money
try "a menu in the wrong place" "const TOPN = { manager: 1," "const TOPN = {" "the menu is" --money
try "a full house that is not full" "i < 50; i++) { const m = many" "i < 48; i++) { const m = many" "the full house has" --money
try "a ticket that never stops flashing" "d.at.seenT = { ...old, ...now_ };" "d.at.seenT ||= now_;" "tickets flash\|flashes again" --money
try "an allergy that small letters forget" "if (al.length) W.push(" "if (0) W.push(" "leave the allergy" --money
try "a line of the store that leads nowhere" "b: ['sgo', 'Give', { v: 'reqs', i: q.id }]" "b: ['sgo', 'Give', { v: 'sday' }]" "leads nowhere" --money
try "a sum that is never reached" "N.total(o) >= o.min ? 'Reached'" "0 ? 'Reached'" "sum is reached" --money
try "a slow kitchen nobody hears of" ">= 6 ? t : 0; };" ">= 600 ? t : 0; };" "nobody tells the waiter" --money
try "money for the one who carries" "\${R === 'runner' ? '' : \`, \${ugx(N.sum(tabs" "\${0 ? '' : \`, \${ugx(N.sum(tabs" "sees money" --money
try "a question the next cook answers" "if (u.kc && !(+u.k0 >= 1 && +u.k0 <= u.kc.length)) u.kc = null;" "if (u.kc && u.k0.length > 1) u.k0 = u.k0[0];" "answers the question instead\|wrong table" --money
M= try "a question that waits for ever" "}, WAITP); };" "}, 1e8); };" "waits for ever" --money
try "a chosen order nobody can read" "front = any ? M_.filter(small) : [];" "front = [];" "nobody can read it" --money
try "a board that jumps" ".wall .tkt.dimd{opacity:.4}" ".wall .tkt.dimd{opacity:.4;margin-top:10px}" "jumps when a number" --money
try "a sum that was agreed, let go" "under(o) ? ['note'," "0 ? ['note'," "says nothing at the till" --money
try "beer that was drunk long ago" "a.kind === 'void' && l.served ?" "0 ?" "without a word about it" --money
try "an opened ticket with no allergy" "body: \`\${al.length ? \`<div class=\"warn alg\">" "body: \`\${0 ? \`<div class=\"warn alg\">" "forgets the allergy" --money
try "a count that opens itself" "shw = r.shw || null," "shw = r.shw ||= all ? { ...r.x } : null," "while the last number\|changed count" --money
try "a tab nobody can find" "\${o.kind === 'tab' && o.note ? \`<small class=\"ink whom\">" "\${0 ? \`<small class=\"ink whom\">" "does not know who it is" --money
try "one table for two parties" ".find(z => !used.has(z.n));" "[0];" "two parties\|fewer tables" --money
M= try "a first press that does nothing" "ACT.jump = (d, x) => { d.at.sec = x.v;" "ACT.jump = (d, x) => { if (d.at.sec !== x.v) { d.at.sec = x.v; return; }" "does not go there" --money
M= try "a point that is lost" "e.key === ',' ? '.' : e.key" "e.key === '.' ? 'x' : e.key" "written as something else" --money
M= try "a search with no cursor" "if (d.sheet?.s === 'find' && !d.sheet.shown)" "if (0)" "goes nowhere" --money
try "late counted twice" "late = all.filter(t => t.late || t.g === 'first')" "late = all.filter(t => t.late)" "in the title" --money
echo "$m of $n"
