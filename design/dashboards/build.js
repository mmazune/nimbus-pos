// node build.js: one self-contained page. Everything it shows is inside it, so nothing can be missing when it is published.
const fs = require('fs'), path = require('path'), R = f => fs.readFileSync(path.join(__dirname, f), 'utf8'), { icons, logo } = JSON.parse(R('brand.json'));
const js = [`const ICONS=${JSON.stringify(icons)},LOGO=${JSON.stringify(logo)};`, ...['charts.js', 'ui.js', 'home.js', 'screens.js', 'panels.js', 'app.js'].map(R)].join('\n');
const html = `<!DOCTYPE html>
<html lang="en-UG"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Nimbus POS dashboards</title>
<meta name="claude:search" content="A working prototype of the Nimbus POS dashboards for a restaurant and bar: the owner's home, sales, the command centre for several branches and Nimbus's own console. Every figure opens the bills behind it. Names and figures are invented.">
<style>${R('fonts/inter.css')}${R('app.css')}</style></head>
<body><div id="viewer"><div class="tabs" id="tabs" role="tablist" aria-label="Screens"></div><label class="pick"><span class="sr">Screen</span><select id="pick" data-chg="screen"></select><svg class="ic s" viewBox="0 0 24 24" aria-hidden="true">${icons.down}</svg></label><div class="seg size" id="size" role="group" aria-label="Size"></div></div>
<div id="stage" data-size="fit"><div id="fit"><div id="frame"><div class="app"><header class="top" id="top"></header><div class="scroll" id="scroll"><main class="page" id="page"></main></div><nav class="tabbar" id="tabbar" aria-label="Sections"></nav><div id="side"></div><div id="toast"></div></div></div></div></div>
<script>${R('sim.js')}</script><script>${R('data.js')}</script><script>${js}</script></body></html>`;
if (/src="(?!data:)|url\((?!data:|#)|href="(?!#)/.test(html)) throw new Error('the page points at something outside itself');
fs.writeFileSync(path.join(__dirname, 'index.html'), html); console.log('index.html', Math.round(html.length / 1024), 'KB');
