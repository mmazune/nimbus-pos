// node build.js: one self-contained page. Nothing in it comes from outside.
const fs = require('fs'), path = require('path'), R = f => fs.readFileSync(path.join(__dirname, f), 'utf8'), { icons, logo } = JSON.parse(R('brand.json'));
const js = [`const ICONS=${JSON.stringify(icons)},LOGO=${JSON.stringify(logo)};`, ...['ui.js', 'floor.js', 'tables.js', 'order.js', 'pay.js', 'money.js', 'people.js', 'kitchen.js', 'board.js', 'bar.js', 'store.js', 'office.js', 'setup.js', 'night.js', 'app.js'].map(R)].join('\n');
const html = `<!DOCTYPE html>
<html lang="en-UG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Nimbus POS, the whole venue</title>
<meta name="claude:search" content="A working drawing of Nimbus POS for a whole restaurant and bar: floor, kitchen, bar, store, buying, office and set-up, every role on a till, a tablet, a phone or a wall screen, all on one shared evening. Names and figures are invented.">
<style>${R('fonts/inter.css')}${R('app.css')}</style></head>
<body><div id="viewer"><div id="roles"></div><span class="gap"></span><div id="sit"></div><button type="button" id="clock" aria-label="Ten minutes later"></button><button type="button" id="over">Start again</button><div class="seg" id="size" role="group" aria-label="Size"></div></div><div id="stage"></div>
<script>${R('data.js')}</script><script>${R('engine.js')}</script><script>${R('house.js')}</script><script>${js}</script></body></html>`;
/* a page's class must never be a small part's class: twice such a clash broke a page that nobody was looking at */
const names = q => new Set([...js.matchAll(q)].flatMap(m => m[1].replace(/\$\{[^}]*\}/g, ' ').split(/\s+/)).filter(Boolean)), pages = names(/cls: [`']([^`']+)/g), parts = names(/class="([^"]+)"/g), KNOWN = ['rc', 'wc', 'tx'], clash = [...pages].filter(x => parts.has(x) && !KNOWN.includes(x)); if (clash.length) throw new Error('a page and a part share a class: ' + clash.join(', '));
if (/src="(?!data:)|url\((?!data:|#)|href="(?!#)/.test(html)) throw new Error('the page points at something outside itself');
fs.writeFileSync(path.join(__dirname, 'index.html'), html); console.log('index.html', Math.round(html.length / 1024), 'KB');
