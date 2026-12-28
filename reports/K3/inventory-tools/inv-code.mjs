// K3 part 4, from the code: every control (button, link, tab, tile, row with a handler) in every file a page
// reaches, with its words, what pressing it does, the API calls behind it, the UI right that shows it and the
// API right the call needs. Reads only. Writes JSON to stdout.
//   node inv-code.mjs <per-page.json> <api-rights.json>
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { createRequire } from 'node:module';
const ts = createRequire('/Users/mosesmazune/Code/nimbus-k3/package.json')('typescript');
const WEB = '/Users/mosesmazune/Code/nimbus-k3/apps/web';
const perPage = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const apiRights = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const files = [...new Set(Object.values(perPage).flat())].filter((f) => /\.(tsx?|jsx?)$/.test(f) && !f.endsWith('.d.ts'));

const SF = new Map();
const sf = (f) => {
  if (!SF.has(f)) SF.set(f, ts.createSourceFile(f, readFileSync(join(WEB, f), 'utf8'), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
  return SF.get(f);
};
const resolveSpec = (from, spec) => {
  let base;
  if (spec.startsWith('@/')) base = join(WEB, 'src', spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(join(WEB, dirname(from)), spec);
  else return null;
  for (const c of [base, base + '.ts', base + '.tsx', base + '/index.ts', base + '/index.tsx']) if (existsSync(c) && statSync(c).isFile()) return relative(WEB, c);
  return null;
};

// ── Index: per file, named functions (body node) and imported names (name -> [file, exported name]).
const FN = new Map(); // file -> Map(name -> node)
const IMPORTS = new Map(); // file -> Map(local -> {file, name})
const EXPORTS_FROM = new Map(); // barrel file -> Map(name -> {file, name})
for (const f of files) {
  const s = sf(f);
  const fns = new Map();
  const imps = new Map();
  const reex = new Map();
  const visit = (n) => {
    if (ts.isFunctionDeclaration(n) && n.name) fns.set(n.name.text, n);
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer) fns.set(n.name.text, n.initializer);
    if (ts.isMethodDeclaration(n) && n.name && ts.isIdentifier(n.name)) fns.set(n.name.text, n);
    if (ts.isPropertyAssignment(n) && ts.isIdentifier(n.name) && n.initializer && (ts.isArrowFunction(n.initializer) || ts.isFunctionExpression(n.initializer))) fns.set(n.name.text, n.initializer);
    n.forEachChild(visit);
  };
  visit(s);
  for (const st of s.statements) {
    if (ts.isImportDeclaration(st) && st.importClause?.namedBindings && ts.isNamedImports(st.importClause.namedBindings)) {
      const t = resolveSpec(f, st.moduleSpecifier.text);
      if (t) for (const e of st.importClause.namedBindings.elements) imps.set(e.name.text, { file: t, name: (e.propertyName ?? e.name).text });
    }
    if (ts.isImportDeclaration(st) && st.importClause?.name) {
      const t = resolveSpec(f, st.moduleSpecifier.text);
      if (t) imps.set(st.importClause.name.text, { file: t, name: 'default' });
    }
    if (ts.isExportDeclaration(st) && st.moduleSpecifier) {
      const t = resolveSpec(f, st.moduleSpecifier.text);
      if (t && st.exportClause && ts.isNamedExports(st.exportClause)) for (const e of st.exportClause.elements) reex.set(e.name.text, { file: t, name: (e.propertyName ?? e.name).text });
      if (t && !st.exportClause) reex.set('*' + t, { file: t, name: '*' });
    }
  }
  FN.set(f, fns);
  IMPORTS.set(f, imps);
  EXPORTS_FROM.set(f, reex);
}
const findFn = (file, name, depth = 0) => {
  if (depth > 4 || !file) return null;
  const own = FN.get(file)?.get(name);
  if (own) return { file, node: own };
  const re = EXPORTS_FROM.get(file);
  if (re?.has(name)) return findFn(re.get(name).file, re.get(name).name, depth + 1);
  if (re) for (const [k, v] of re) if (k.startsWith('*')) { const hit = findFn(v.file, name, depth + 1); if (hit) return hit; }
  return null;
};
const lookup = (file, name) => {
  const own = FN.get(file)?.get(name);
  if (own) return { file, node: own };
  const imp = IMPORTS.get(file)?.get(name);
  if (imp) return findFn(imp.file, imp.name);
  return null;
};

// ── API calls reached from a node, following named functions across files (depth-limited, memoised).
const normPath = (s) => s.replace(/\$\{[^}]*\}/g, ':').replace(/\?.*$/, '').replace(/\/+$/, '');
const pathOf = (n, s) => {
  if (!n) return null;
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text;
  if (ts.isTemplateExpression(n)) return n.getText(s).slice(1, -1);
  return null;
};
const methodOf = (opts, s) => {
  if (!opts || !ts.isObjectLiteralExpression(opts)) return 'GET';
  for (const p of opts.properties) if (ts.isPropertyAssignment(p) && p.name.getText(s) === 'method') { const v = pathOf(p.initializer, s); if (v) return v.toUpperCase(); }
  return 'GET';
};
const CALLS = new Map();
function callsIn(file, node, depth = 0, seen = new Set()) {
  const key = `${file}:${node.pos}`;
  if (CALLS.has(key)) return CALLS.get(key);
  if (seen.has(key) || depth > 6) return [];
  seen.add(key);
  const s = sf(file);
  const out = new Set();
  const visit = (n) => {
    if (ts.isCallExpression(n)) {
      const callee = n.expression;
      const name = ts.isIdentifier(callee) ? callee.text : ts.isPropertyAccessExpression(callee) ? callee.name.text : null;
      if (name && /^(apiRequest|apiRaw|apiFetch|fetchJson|request|api)$/.test(name)) {
        const p = pathOf(n.arguments[0], s);
        if (p && p.includes('/api/')) out.add(`${methodOf(n.arguments[1], s)} ${normPath(p.slice(p.indexOf('/api/')))}`);
      }
      if (ts.isIdentifier(callee)) {
        const hit = lookup(file, callee.text);
        if (hit) for (const c of callsIn(hit.file, hit.node, depth + 1, seen)) out.add(c);
      }
      // x.mutate() / x.mutateAsync(): x is a useMutation({ mutationFn }) in this file
      if (ts.isPropertyAccessExpression(callee) && /^mutate(Async)?$/.test(callee.name.text) && ts.isIdentifier(callee.expression)) {
        const hit = lookup(file, callee.expression.text);
        if (hit) for (const c of callsIn(hit.file, hit.node, depth + 1, seen)) out.add(c);
      }
      // obj.fn() where obj is an imported namespace or local object of functions: try the method name in the file
      if (ts.isPropertyAccessExpression(callee) && !/^mutate(Async)?$/.test(callee.name.text)) {
        const hit = FN.get(file)?.get(callee.name.text);
        if (hit && hit !== node) for (const c of callsIn(file, hit, depth + 1, seen)) out.add(c);
        // session.send(): `session` came from a hook (const session = useOrderSession(…)); the method lives in the hook's file
        if (ts.isIdentifier(callee.expression)) {
          const decl = FN.get(file)?.get(callee.expression.text);
          if (decl && ts.isCallExpression(decl) && ts.isIdentifier(decl.expression)) {
            const hook = lookup(file, decl.expression.text);
            const m = hook && FN.get(hook.file)?.get(callee.name.text);
            if (m) for (const c of callsIn(hook.file, m, depth + 1, seen)) out.add(c);
          }
        }
      }
    }
    if (ts.isIdentifier(n) && n.parent && (ts.isJsxExpression(n.parent) || ts.isPropertyAssignment(n.parent)) && depth < 6) {
      const hit = lookup(file, n.text);
      if (hit && hit.node !== node && (ts.isArrowFunction(hit.node) || ts.isFunctionExpression(hit.node) || ts.isFunctionDeclaration(hit.node))) for (const c of callsIn(hit.file, hit.node, depth + 1, seen)) out.add(c);
    }
    n.forEachChild(visit);
  };
  visit(node);
  const arr = [...out];
  CALLS.set(key, arr);
  return arr;
}

// ── UI rights: canX -> permission strings, from object literals anywhere (canX: has("pos:…")).
const UI_RIGHT = new Map();
for (const f of files) {
  const s = sf(f);
  const visit = (n) => {
    if (ts.isPropertyAssignment(n) && /^(can|may|show)[A-Z]/.test(n.name.getText(s))) {
      const perms = [...n.initializer.getText(s).matchAll(/["'`]([a-z]+(?::[a-z0-9\-_.]+)+)["'`]/g)].map((m) => m[1]);
      const prev = UI_RIGHT.get(n.name.getText(s)) ?? new Set();
      for (const p of perms) prev.add(p);
      UI_RIGHT.set(n.name.getText(s), prev);
    }
    n.forEachChild(visit);
  };
  visit(s);
}

// ── Controls.
const CONTROL_TAGS = /^(button|a|Link|Button|RoundAction|Chip|ActionTile|Tile|Row|MenuItem|IconButton|Switch|Toggle|Segmented|SegmentedControl|OptionGrid|Tab|Tabs|NavItem|NavLink|BarItem|ListRow|Card)$/;
const HANDLERS = ['onClick', 'onPress', 'onSelect', 'onChange', 'onValueChange', 'onSubmit', 'onOpen', 'href'];
const textOf = (n, s) => {
  // words a person reads on the control: JSX text, string literals and template parts; {expr} becomes "…"
  const parts = [];
  const visit = (x) => {
    if (ts.isJsxText(x)) parts.push(x.text);
    else if (ts.isJsxExpression(x)) {
      const e = x.expression;
      if (!e) return;
      if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) parts.push(e.text);
      else if (ts.isTemplateExpression(e)) parts.push(e.getText(s).slice(1, -1).replace(/\$\{[^}]*\}/g, '…'));
      else if (ts.isConditionalExpression(e)) {
        const words = (t) => (ts.isStringLiteral(t) || ts.isNoSubstitutionTemplateLiteral(t) ? t.text : ts.isTemplateExpression(t) ? t.getText(s).slice(1, -1).replace(/\$\{[^}]*\}/g, '…') : null);
        const both = [words(e.whenTrue), words(e.whenFalse)].filter(Boolean);
        parts.push(both.length ? both.join(' / ') : '…');
      }
      else if (ts.isJsxElement(e) || ts.isJsxFragment(e)) visit(e);
      else parts.push('…');
    } else if (ts.isJsxElement(x) || ts.isJsxFragment(x)) x.forEachChild(visit);
    else if (ts.isJsxSelfClosingElement(x)) { /* icon */ }
    else x.forEachChild?.(visit);
  };
  if (ts.isJsxElement(n)) n.children.forEach(visit);
  return parts.join(' ').replace(/\s+/g, ' ').replace(/(… ?)+/g, '… ').trim();
};
const attr = (opening, name) => opening.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === name);
const attrText = (a, s) => {
  if (!a || !a.initializer) return a ? 'true' : null;
  if (ts.isStringLiteral(a.initializer)) return a.initializer.text;
  const e = a.initializer.expression;
  if (!e) return null;
  if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text;
  if (ts.isTemplateExpression(e)) return e.getText(s).slice(1, -1).replace(/\$\{[^}]*\}/g, '…');
  if (ts.isConditionalExpression(e)) return [e.whenTrue, e.whenFalse].filter((t) => ts.isStringLiteral(t)).map((t) => t.text).join(' / ') || '…';
  return '…';
};
const conditionsAbove = (n, s) => {
  const conds = [];
  let x = n;
  while (x.parent && !ts.isSourceFile(x.parent)) {
    const p = x.parent;
    if (ts.isConditionalExpression(p) && (p.whenTrue === x || p.whenFalse === x)) conds.push((p.whenFalse === x ? '!' : '') + p.condition.getText(s));
    if (ts.isBinaryExpression(p) && p.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && p.right === x) conds.push(p.left.getText(s));
    if (ts.isFunctionDeclaration(p) || (ts.isArrowFunction(p) && ts.isVariableDeclaration(p.parent))) break;
    x = p;
  }
  return conds;
};
const doesOf = (h, s) => {
  if (!h) return [];
  const out = [];
  const visit = (n) => {
    if (ts.isCallExpression(n)) {
      const c = n.expression.getText(s);
      const a0 = n.arguments[0];
      if (/^set(Sheet|Step|Open|Dialog|Panel|Mode|View|Tab|Show|Paying|Pane|Active|Selected)\w*$/.test(c)) out.push(`${c}(${a0 ? a0.getText(s).replace(/\s+/g, ' ').slice(0, 70) : ''})`);
      if (/router\.(push|replace)$/.test(c) && a0) out.push(`goes to ${a0.getText(s).replace(/\s+/g, ' ').slice(0, 80)}`);
      if (/^(onClose|close|onBack|back)$/.test(c)) out.push('closes');
    }
    n.forEachChild(visit);
  };
  visit(h);
  return [...new Set(out)].slice(0, 3);
};

// ── Where each component is used, with the expressions given to its on* props.
const USES = new Map(); // component name -> [{file, props: Map(name -> expr)}]
for (const f of files) {
  if (!f.endsWith('x')) continue;
  const s = sf(f);
  const visit = (n) => {
    if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
      const tag = n.tagName.getText(s);
      if (/^[A-Z]/.test(tag)) {
        const props = new Map();
        for (const p of n.attributes.properties) if (ts.isJsxAttribute(p) && /^on[A-Z]/.test(p.name.getText(s)) && p.initializer && ts.isJsxExpression(p.initializer) && p.initializer.expression) props.set(p.name.getText(s), p.initializer.expression);
        if (props.size) (USES.get(tag) ?? USES.set(tag, []).get(tag)).push({ file: f, props });
      }
    }
    n.forEachChild(visit);
  };
  visit(s);
}
const componentOf = (n, s) => {
  let x = n;
  while (x) {
    if (ts.isFunctionDeclaration(x) && x.name && /^[A-Z]/.test(x.name.text)) return x.name.text;
    if ((ts.isArrowFunction(x) || ts.isFunctionExpression(x)) && ts.isVariableDeclaration(x.parent) && ts.isIdentifier(x.parent.name) && /^[A-Z]/.test(x.parent.name.text)) return x.parent.name.text;
    x = x.parent;
  }
  return null;
};
/** A handler that is a prop (onSend, props.onSend): follow it to what each holder passes, up to 3 levels. */
function throughProps(file, handler, s, depth = 0) {
  if (depth > 3 || !handler) return { calls: [], does: [], via: [] };
  const text = handler.getText(s);
  const m = text.match(/^(?:props\.)?(on[A-Z]\w*)$/) || (ts.isArrowFunction(handler) || ts.isFunctionExpression(handler) ? handler.body.getText(s).match(/\b(?:props\.)?(on[A-Z]\w*)\??\.?\(/) : null);
  if (!m) return { calls: [], does: [], via: [] };
  const comp = componentOf(handler, s);
  const out = { calls: new Set(), does: new Set(), via: new Set() };
  for (const u of USES.get(comp) ?? []) {
    const e = u.props.get(m[1]);
    if (!e) continue;
    const us = sf(u.file);
    out.via.add(`${comp} in ${u.file.replace(/^src\//, '')}`);
    for (const c of callsIn(u.file, e)) out.calls.add(c);
    for (const d of doesOf(e, us)) out.does.add(d);
    if (!out.calls.size) {
      const deeper = throughProps(u.file, e, us, depth + 1);
      for (const c of deeper.calls) out.calls.add(c);
      for (const d of deeper.does) out.does.add(d);
    }
  }
  return { calls: [...out.calls], does: [...out.does].slice(0, 3), via: [...out.via].slice(0, 3) };
}

const controls = new Map(); // file -> [control]
for (const f of files) {
  if (!f.endsWith('x')) continue;
  const s = sf(f);
  const list = [];
  const visit = (n) => {
    if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) {
      const opening = ts.isJsxElement(n) ? n.openingElement : n;
      const tag = opening.tagName.getText(s);
      const hs = HANDLERS.map((h) => [h, attr(opening, h)]).filter(([, a]) => a);
      const isControl = CONTROL_TAGS.test(tag) ? hs.length > 0 || /^(button|Button|a|Link)$/.test(tag) : hs.some(([h]) => h === 'onClick' || h === 'href' || h === 'onSelect');
      if (isControl && !/^(input|textarea|select|form|svg|path|div|span)$/.test(tag) || (isControl && /^(div|span|li|tr|td|section|article)$/.test(tag) && hs.some(([h]) => h === 'onClick'))) {
        const label =
          attrText(attr(opening, 'aria-label'), s) || attrText(attr(opening, 'label'), s) || attrText(attr(opening, 'title'), s) || (ts.isJsxElement(n) ? textOf(n, s) : '') || attrText(attr(opening, 'name'), s) || '';
        const href = attrText(attr(opening, 'href'), s);
        const dataAction = attrText(attr(opening, 'data-action'), s);
        const handler = hs.find(([h]) => h !== 'href')?.[1]?.initializer?.expression ?? null;
        let calls = handler ? callsIn(f, handler) : [];
        const does0 = doesOf(handler, s);
        if (handler && !calls.length) {
          const tp = throughProps(f, handler, s);
          if (tp.calls.length || tp.does.length) {
            calls = tp.calls;
            for (const d of tp.does) does0.push(d);
          }
        }
        if (handler && !calls.length && !does0.length && (ts.isIdentifier(handler) || ts.isPropertyAccessExpression(handler))) does0.push(`runs ${handler.getText(s)} (given by the screen that holds it)`);
        if (handler && !calls.length && !does0.length && (ts.isArrowFunction(handler) || ts.isFunctionExpression(handler))) {
          const inner = [];
          handler.body.forEachChild?.((x) => {});
          const t = handler.body.getText(s).replace(/\s+/g, ' ');
          const m = t.match(/\b(on[A-Z]\w*|props\.on[A-Z]\w*)\(/);
          if (m) does0.push(`runs ${m[1]} (given by the screen that holds it)`);
          else if (inner.length === 0) does0.push(`runs: ${t.slice(0, 70)}`);
        }
        const conds = conditionsAbove(n, s);
        const uiRights = new Set();
        for (const c of conds.concat(attrText(attr(opening, 'disabled'), s) ? [attr(opening, 'disabled').getText(s)] : [])) {
          for (const m of c.matchAll(/\b(can|may|show)[A-Z]\w*/g)) for (const p of UI_RIGHT.get(m[0]) ?? []) uiRights.add(p);
          for (const m of c.matchAll(/["'`]([a-z]+(?::[a-z0-9\-_.]+)+)["'`]/g)) uiRights.add(m[1]);
        }
        const apiNeeds = new Set();
        for (const c of calls) for (const r of apiRights[c] ?? []) apiNeeds.add(r);
        list.push({
          file: f,
          line: s.getLineAndCharacterOfPosition(opening.getStart(s)).line + 1,
          tag,
          label: label.slice(0, 120),
          href,
          dataAction,
          does: does0,
          calls,
          shownIf: conds.map((c) => c.replace(/\s+/g, ' ').slice(0, 90)).slice(0, 3),
          uiRights: [...uiRights],
          apiRights: [...apiNeeds],
        });
      }
    }
    n.forEachChild(visit);
  };
  visit(s);
  if (list.length) controls.set(f, list);
}
const pages = {};
for (const [p, reached] of Object.entries(perPage)) pages[p] = reached.filter((f) => controls.has(f));
process.stdout.write(JSON.stringify({ pages, controls: Object.fromEntries(controls) }, null, 1));
