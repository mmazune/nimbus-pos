#!/usr/bin/env node
/**
 * T16A part 11: the build fails when a record type has no owner (prisma/record-owners.mjs).
 * Reads every `model` in prisma/schema.prisma; prints how many it checked.
 * Usage: node prisma/check-owners.mjs [schema path]
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { OWNERS, OWNER_KINDS } from './record-owners.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const schemaPath = process.argv[2] ?? path.join(here, 'schema.prisma');
const schema = fs.readFileSync(schemaPath, 'utf8');
const models = [...schema.matchAll(/^model\s+(\w+)\s*\{/gm)].map((m) => m[1]);

const problems = [];
const owned = new Map();
for (const [model, owner, why] of OWNERS) {
  if (owned.has(model)) problems.push(`${model}: two lines in the register`);
  if (!OWNER_KINDS.includes(owner)) problems.push(`${model}: owner "${owner}" is not one of ${OWNER_KINDS.join(', ')}`);
  if (!why) problems.push(`${model}: no reason given`);
  owned.set(model, owner);
}
for (const m of models) if (!owned.has(m)) problems.push(`${m}: no owner in prisma/record-owners.mjs`);
for (const m of owned.keys()) if (!models.includes(m)) problems.push(`${m}: in the register but not in the schema`);

if (models.length === 0) problems.push('no models read from the schema');
const counts = OWNER_KINDS.map((k) => `${k} ${[...owned.values()].filter((o) => o === k).length}`).join(', ');
if (problems.length) {
  console.error(`check-owners: ${problems.length} problem(s) over ${models.length} record types`);
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`check-owners: ${models.length} record types, each with an owner (${counts})`);
