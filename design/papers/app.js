const $ = s => document.querySelector(s), GROUPS = ['Guest', 'Kitchen and bar', 'Money', 'Stock'];
const seg = (k, name, opts) => `<div class="ctl"><span id="l-${k}">${name}</span><div class="seg" role="group" aria-labelledby="l-${k}">${opts.map(([v, t]) => `<button data-k="${k}" data-v="${v}" aria-pressed="${String(S[k]) === String(v)}">${t}</button>`).join('')}</div></div>`;
const uses = p => { const s = P[p][2].toString() + (p === 'copy' ? P.receipt[2].toString() : ''); return { vat: /S\.vat|tax\(/.test(s), pay: /paid\(/.test(s) && !S.full, full: /sums\(/.test(s) }; };
function draw() {
  const [name, , body, info] = P[S.p], u = uses(S.p);
  $('#list').innerHTML = GROUPS.map(g => `<h2>${g}</h2>` + Object.entries(P).filter(([, x]) => x[1] === g).map(([k, x]) => `<button data-p="${k}" ${k === S.p ? 'aria-current="page"' : ''}>${x[0]}</button>`).join('')).join('');
  $('#pick').innerHTML = GROUPS.map(g => `<optgroup label="${g}">${Object.entries(P).filter(([, x]) => x[1] === g).map(([k, x]) => `<option value="${k}" ${k === S.p ? 'selected' : ''}>${x[0]}</option>`).join('')}</optgroup>`).join('');
  $('#ctls').innerHTML = seg('w', 'Paper', [[80, '80 mm'], [58, '58 mm']]) + seg('train', 'Training mode', [['false', 'Off'], ['true', 'On']]) + (u.vat ? seg('vat', 'Registered for VAT', [['true', 'Yes'], ['false', 'No']]) : '') + (u.full ? seg('full', 'The bill', [['false', 'Simple'], ['true', 'Everything on it']]) : '') + (u.pay ? seg('pay', 'Paid by', [['cash', 'Cash'], ['momo', 'Mobile money']]) : '');
  $('#title').textContent = name; const pp = $('#paper'); pp.className = 'paper w' + S.w; pp.innerHTML = (S.train ? `<div class="inv">Training. Do not ${P[S.p][1] === 'Kitchen and bar' || S.p === 'takeaway' ? 'make' : 'pay'}</div>` : '') + body();
  $('#info').innerHTML = `<dl>${[['Who gets it', info.Gets], ['When it prints', info.Prints], ['The rule', info.Rule]].map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>`;
}
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.p) { S.p = b.dataset.p; draw(); $('#stage').scrollTop = 0; $(`[data-p="${S.p}"]`).focus(); } else if (b.dataset.k) { const v = b.dataset.v; S[b.dataset.k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v; draw(); const f = document.querySelector(`[data-k="${b.dataset.k}"][data-v="${v}"]`); f && f.focus(); } });
$('#pick').addEventListener('change', e => { S.p = e.target.value; draw(); });
draw();
const wide = matchMedia('(min-width:1080px)'), place = () => { const c = $('#ctls'); wide.matches ? $('#info').after(c) : $('#stage').prepend(c); }; wide.addEventListener('change', place); place();
