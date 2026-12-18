// Reads prisma/schema.prisma and writes lib/server/schemaMap.json: each table's columns
// (type, optional, Date/Time columns) and primary key. The API needs this to convert
// values and to change exactly one row at a time. Run after editing the schema:
//   node scripts/gen-schema-map.mjs
import fs from 'node:fs';

const SCALARS = new Set(['String', 'Int', 'BigInt', 'Float', 'Decimal', 'Boolean', 'DateTime', 'Json', 'Bytes']);
const src = fs.readFileSync(new URL('../prisma/schema.prisma', import.meta.url), 'utf8');
const out = {};
for (const [, name, body] of src.matchAll(/model\s+(\w+)\s*\{([\s\S]*?)\n\}/g)) {
  const fields = {};
  let pk = [];
  for (const raw of body.split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('//')) continue;
    const block = line.match(/^@@id\(\[([^\]]+)\]/);
    if (block) pk = block[1].split(',').map((s) => s.trim());
    const m = line.match(/^(\w+)\s+(\w+)(\[\])?(\?)?(.*)$/);
    if (!m || line.startsWith('@@') || !SCALARS.has(m[2])) continue;
    const [, col, type, , opt, rest] = m;
    const native = rest.match(/@db\.(\w+)/)?.[1] || null;
    fields[col] = { type, optional: !!opt, native };
    if (/(^|\s)@id(\s|$|\()/.test(rest)) pk = [col];
  }
  if (!pk.length) throw new Error(`model ${name} has no primary key`);
  out[name] = { fields, pk };
}
fs.writeFileSync(new URL('../lib/server/schemaMap.json', import.meta.url), JSON.stringify(out, null, 1) + '\n');
console.log(`schemaMap.json: ${Object.keys(out).length} tables`);
