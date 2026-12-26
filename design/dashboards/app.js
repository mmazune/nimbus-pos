/* ---------- the shell ---------- */
const SCREENS = [['home', 'Owner home'], ['sales', 'Sales'], ['group', 'Command centre'], ['console', 'Nimbus console'], ['states', 'Ten situations']];
const DRAW = { home: homeScreen, sales: salesScreen, group: groupScreen, console: consoleScreen, states: statesScreen, sections: sectionsScreen, alerts: alertsScreen, more: moreScreen };
const product = () => S.screen === 'group' ? { n: 'Tapas Group', who: 'AN', nav: [['Today', 'today', act('gnav', 'today'), S.gr === 'today'], ['Branches', 'branches', act('gnav', 'week'), S.gr !== 'today'], ['Reports', 'reports', act('open', 'greports')], ['Alerts', 'bell', act('open', 'galerts'), false, 3], ['More', 'more', act('open', 'gmore')]], bell: act('open', 'galerts'), bn: 3 }
  : S.screen === 'console' ? { n: 'Nimbus Console', fixed: true, who: 'BK', nav: [['Home', 'home', act('jump', ''), true], ['Venues', 'branches', act('jump', 'c-venues')], ['Money', 'money', act('jump', 'c-money')], ['Health', 'health', act('jump', 'c-health')], ['More', 'more', act('open', 'cmore')]] }
  : (() => { const n = alerts().filter(a => !S.done[a.id]).length; return { n: 'Tapas Downtown', who: 'DK', search: true, bn: n, bell: act('screen', 'alerts'), nav: [['Today', 'today', act('screen', 'home'), S.screen === 'home' || S.screen === 'states'], ['Sections', 'sections', act('screen', 'sections'), S.screen === 'sections'], ['Reports', 'reports', act('screen', 'sales'), S.screen === 'sales'], ['Alerts', 'bell', act('screen', 'alerts'), S.screen === 'alerts', n], ['More', 'more', act('screen', 'more'), S.screen === 'more']] }; })();
function chrome() {
  const p = product(), nav = i => p.nav.map(([t, c, a, on, n]) => `<button ${a}${on ? ' aria-current="page"' : ''}>${i ? ic(c) : ''}${t}${i && n ? `<span class="n">${n}</span>` : ''}</button>`).join('');
  $('#top').innerHTML = `<${p.fixed ? 'div' : 'button'} class="brand" ${p.fixed ? '' : act('open', 'place')}>${LOGO}<span>${p.n}</span>${p.fixed ? '' : ic('down', 's')}</${p.fixed ? 'div' : 'button'}><nav aria-label="Sections">${nav(0)}</nav><span class="gap"></span>${p.search ? `<button class="find" ${act('open', 'search')}>${ic('search', 's')}Search bills, items</button><button class="rb f" ${act('open', 'search')} aria-label="Search">${ic('search')}</button>` : ''}${p.bell ? `<button class="rb" ${p.bell} aria-label="${p.bn} alerts">${ic('bell')}${p.bn ? `<span class="n">${p.bn}</span>` : ''}</button>` : ''}<span class="who" aria-hidden="true">${p.who}</span>`;
  $('#tabbar').innerHTML = nav(1);
  $('#tabs').innerHTML = SCREENS.map(([k, t]) => `<button role="tab" ${act('screen', k)} aria-selected="${k === S.screen || (k === 'home' && ['sections', 'alerts', 'more'].includes(S.screen))}">${t}</button>`).join('');
  $('#pick').innerHTML = SCREENS.map(([k, t]) => `<option value="${k}"${k === S.screen ? ' selected' : ''}>${t}</option>`).join('');
  $('#size').innerHTML = [['fit', 'Fit'], ['laptop', 'Laptop'], ['phone', 'Phone']].map(([k, t]) => `<button ${act('size', k)} aria-pressed="${k === S.size}">${t}</button>`).join('');
}
function render({ top = false } = {}) {
  const sc = $('#scroll'), y = sc.scrollTop, f = document.activeElement, k = f && f.dataset && f.dataset.act && [f.dataset.act, f.dataset.arg];
  chrome(); $('#page').innerHTML = DRAW[S.screen](); sc.scrollTop = top ? 0 : y; mountCharts($('#page'));
  if (k) { const m = [...document.querySelectorAll('[data-act]')].find(e => e.dataset.act === k[0] && e.dataset.arg === k[1] && e.offsetParent); if (m && m !== document.activeElement) m.focus({ preventScroll: true }); }
  document.title = `${(SCREENS.find(x => x[0] === S.screen) || ['', 'Nimbus POS'])[1]} · Nimbus POS`; try { history.replaceState(null, '', '#' + S.screen + (S.size === 'fit' ? '' : '/' + S.size)); } catch (e) { /* the page still works without its address */ }
}
let back = null;
function openPanel(k, ...a) { if (!S.stack.length) back = document.activeElement; S.stack.push([k, a]); drawPanel(S.stack.length === 1); }
function closePanel() { S.stack = []; drawPanel(); if (back && back.isConnected) back.focus({ preventScroll: true }); }
function drawPanel(fresh) {
  const r = $('#side'); if (!S.stack.length) { r.innerHTML = ''; return; }
  const [k, a] = S.stack.at(-1), p = PN[k](...a), was = $('.pn-b', r), same = r.dataset.k === JSON.stringify([k, a]), y = was && same ? was.scrollTop : 0, deep = S.stack.length > 1, still = fresh ? '' : ' still'; r.dataset.k = JSON.stringify([k, a]);
  const crumb = S.stack.slice(0, -1).map(([q, b]) => PN[q](...b).t).join(' \u203A ');
  r.innerHTML = `<div class="scrim${still}" ${act('close')}></div><aside class="panel${still}" role="dialog" aria-label="${esc(p.t)}"><div class="pn-h">${deep ? `<button class="rb" ${act('back')} aria-label="Back">${ic('left')}</button>` : ''}<span class="cr">${crumb || p.c || ''}</span><button class="rb" ${act('close')} aria-label="Close">${ic('x')}</button></div><div class="pn-b"><h2 class="big2" tabindex="-1">${p.t}</h2>${p.v ? `<p class="big" style="font-size:30px;margin:2px 0 6px">${String(p.v).replace(/^(\u2212?)UGX\u00A0/, '<small style="font-size:14px">UGX</small>$1')}</p>` : ''}${p.h}</div>${p.f ? `<div class="pn-f">${p.f}</div>` : ''}</aside>`;
  $('.pn-b', r).scrollTop = y; mountCharts(r); if (k === 'search') { const q = $('#q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); } else if (!same) $('h2', r).focus({ preventScroll: true });
}
let tt; const toast = m => { clearTimeout(tt); $('#toast').innerHTML = `<div class="toast" role="status">${m}</div>`; tt = setTimeout(() => { $('#toast').innerHTML = ''; }, 4200); };
const ACT = {
  screen(k) { S.stack = []; drawPanel(); S.screen = k; render({ top: true }); }, size(k) { S.size = k; layout(); render(); }, set(k, v) { S[k] = v; if (k === 'sales') { S.cell = null; S.more = {}; } render(); }, twin(k) { S.twin[k] = !S.twin[k]; if (k === 'gside') G.branches.forEach(b => { S.twin['g' + b.id] = S.twin.gside; }); render(); },
  open: openPanel, close: closePanel, back() { S.stack.pop(); drawPanel(); }, cell(d, h) { S.cell = [d, h]; S.more.cell = 0; render(); }, morein(k, n) { S.more[k] = n; k === 'cell' ? render() : drawPanel(); },
  done(id, m) { S.done[id] = m; closePanel(); render(); toast(m); }, pay(id) { const v = C.venues[id]; S.paid[id] = 1; closePanel(); render(); toast(`${fmt.ugx(v.owes[0])} from ${v.biz} is recorded`); }, toast(m) { closePanel(); toast(m); }, retry() { toast('Loaded. The figures are from 21:42'); },
  branch(id) { const on = S.on.includes(id); if (on && S.on.length === 1) return toast('Keep at least one branch'); S.on = on ? S.on.filter(x => x !== id) : [...S.on, id].sort(); render(); }, gnav(r) { S.gr = r; render({ top: true }); }, jump(id) { const e = id && document.getElementById(id), s = $('#scroll'); s.scrollTo({ top: e ? e.offsetTop - s.offsetTop - 12 : 0, behavior: still.matches ? 'auto' : 'smooth' }); },
};
document.addEventListener('click', e => { const t = e.target.closest('[data-act]'); if (t && !t.disabled) ACT[t.dataset.act](...(t.dataset.arg ? JSON.parse(t.dataset.arg) : [])); });
document.addEventListener('change', e => { const k = e.target.dataset.chg; if (!k) return; if (k === 'screen') ACT.screen(e.target.value); else if (k === 'payer') { S.stack[S.stack.length - 1][1] = [+e.target.value]; drawPanel(); } else ACT.set(k, e.target.value); });
document.addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value; $('#qr').innerHTML = /id="qr"[^>]*>([\s\S]*)<\/div>$/.exec(PN.search().h)[1]; } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.stack.length) (S.stack.length > 1 ? ACT.back : closePanel)(); if (e.key === '/' && !/INPUT|SELECT/.test(e.target.tagName) && ['home', 'sales', 'sections', 'alerts'].includes(S.screen)) { e.preventDefault(); openPanel('search'); } });
const hint = e => { const t = e.target.closest && e.target.closest('[data-say]'); if (t) { const o = $('[data-sayout]'); if (o) o.innerHTML = t.dataset.say; } }; document.addEventListener('pointerover', hint); document.addEventListener('focusin', hint);
function layout() { // Fit fills the space. Laptop and Phone show the real size, scaled down only as far as needed
  const st = $('#stage'), fr = $('#frame'), fi = $('#fit'); st.dataset.size = S.size; if (S.size === 'fit') { fr.style.cssText = ''; fi.style.cssText = ''; return; }
  const W = S.size === 'phone' ? 390 : 1440, sw = st.clientWidth, sh = st.clientHeight; let k, H; if (S.size === 'phone') { H = 844; k = Math.min(1, (sw - 40) / W, Math.max(.8, (sh - 44) / H)); } else { k = Math.min(1, (sw - 40) / W); H = Math.max(900, Math.min(1300, (sh - 44) / k)); }
  fr.style.cssText = `width:${W}px;height:${Math.round(H)}px;transform:scale(${k})`; fi.style.cssText = `width:${Math.round(W * k)}px;height:${Math.round(H * k)}px`;
}
addEventListener('resize', layout);
{ const [a, b] = location.hash.slice(1).split('/'); if (DRAW[a]) S.screen = a; if (['laptop', 'phone'].includes(b)) S.size = b; }
layout(); render(); if (document.fonts && document.fonts.ready) Promise.all([400, 600, 700, 800].map(w => document.fonts.load(`${w} 14px Inter`))).then(() => { for (const [, c] of CH.live) if (c.w) c.draw(1); });
