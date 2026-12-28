// Reads apps/api controllers (read only) and writes METHOD /api/<path> -> rights, as JSON on stdout.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';
const ts = createRequire('/Users/mosesmazune/Code/nimbus-k3/package.json')('typescript');
const ROOT = '/Users/mosesmazune/Code/nimbus-k3/apps/api/src';
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(ROOT).filter((f) => f.endsWith('.controller.ts'));
const lit = (n) => (n && (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) ? n.text : null);
const decos = (node) => (ts.canHaveDecorators(node) ? ts.getDecorators(node) ?? [] : []);
const out = {};
const VERBS = { Get: 'GET', Post: 'POST', Patch: 'PATCH', Put: 'PUT', Delete: 'DELETE' };
for (const f of files) {
  const sf = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.Latest, true);
  sf.forEachChild(function visit(node) {
    if (ts.isClassDeclaration(node)) {
      let prefix = '';
      let classRights = [];
      for (const d of decos(node)) {
        const e = d.expression;
        if (!ts.isCallExpression(e)) continue;
        const name = e.expression.getText(sf);
        if (name === 'Controller') prefix = lit(e.arguments[0]) ?? (e.arguments[0] && ts.isObjectLiteralExpression(e.arguments[0]) ? '' : '');
        if (name === 'Permissions') classRights = e.arguments.map(lit).filter(Boolean);
      }
      for (const m of node.members) {
        let verb = null, path = '', rights = [];
        for (const d of decos(m)) {
          const e = d.expression;
          if (!ts.isCallExpression(e)) continue;
          const name = e.expression.getText(sf);
          if (VERBS[name]) { verb = VERBS[name]; path = lit(e.arguments[0]) ?? ''; }
          if (name === 'Permissions') rights = e.arguments.map(lit).filter(Boolean);
        }
        if (!verb) continue;
        const full = ('/api/' + [prefix, path].filter(Boolean).join('/')).replace(/\/+/g, '/').replace(/\/$/, '').replace(/:[A-Za-z]+/g, ':');
        const key = `${verb} ${full}`;
        out[key] = [...new Set([...(rights.length ? rights : classRights)])];
      }
    }
    node.forEachChild(visit);
  });
}
process.stdout.write(JSON.stringify(out, null, 1));
