import * as fs from 'fs';
import * as path from 'path';

/**
 * T19 0d: the tables on the named list in packages/db/prisma/record-owners.mjs that leave no
 * change_log line. Read as text (jest does not load .mjs here); the list is one line a table.
 */
export function noChangeLineTables(): string[] {
  const src = fs.readFileSync(
    path.join(__dirname, '../../../../packages/db/prisma/record-owners.mjs'),
    'utf8',
  );
  const block = src.split('export const NO_CHANGE_LINE = [')[1]?.split('\n];')[0];
  if (!block) throw new Error('NO_CHANGE_LINE not found in record-owners.mjs');
  const names = [...block.matchAll(/^\s*\['([a-z_]+)',\s*['"](.+)['"]\],?$/gm)].map((m) => {
    if (m[2].length < 8) throw new Error(`${m[1]}: no reason on the list`);
    return m[1];
  });
  if (!names.length) throw new Error('NO_CHANGE_LINE is empty');
  return names;
}
