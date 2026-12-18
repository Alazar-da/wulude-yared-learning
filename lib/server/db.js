// A small query endpoint with the same shape as the Supabase/PostgREST calls the
// app already makes (from().select().eq().order()...), run through Prisma and the
// permission rules in policies.js. Only tables listed in POLICIES can be reached.
import SCHEMA from './schemaMap.json';
import { prisma } from './prisma';
import { POLICIES, andWhere } from './policies';
import { ApiError } from './errors';
import { afterUpdateHooks, sendPush } from './push';

// ---------- schema info (generated from prisma/schema.prisma) ----------
const MODELS = {};
for (const [name, m] of Object.entries(SCHEMA)) {
  const fields = {};
  for (const [col, f] of Object.entries(m.fields)) fields[col] = { name: col, ...f };
  MODELS[name] = { fields, pk: m.pk };
}

const rlsError = (table) =>
  new ApiError(`new row violates row-level security policy for table "${table}"`, 403, '42501');

function fieldOf(model, col) {
  const f = MODELS[model].fields[col];
  if (!f) throw new ApiError(`column ${col} does not exist`, 400, '42703');
  return f;
}

// ---------- value conversion (JSON ⇄ Prisma) ----------
function toDb(f, v) {
  if (v === null || v === undefined) return v;
  switch (f.type) {
    case 'BigInt':
      return BigInt(Math.trunc(Number(v)));
    case 'Int':
      return Math.trunc(Number(v));
    case 'Float':
      return Number(v);
    case 'Boolean':
      return v === true || v === 'true';
    case 'DateTime': {
      if (v instanceof Date) return v;
      const native = f.native;
      const s = String(v);
      if (native === 'Date') return new Date(s.length <= 10 ? `${s}T00:00:00Z` : s);
      if (native === 'Time' || native === 'Timetz') return new Date(`1970-01-01T${s.length === 5 ? s + ':00' : s}Z`);
      const d = new Date(s);
      if (Number.isNaN(d.getTime())) throw new ApiError(`invalid date for ${f.name}`, 400, '22007');
      return d;
    }
    default:
      return v;
  }
}

function fromDb(f, v) {
  if (v === null || v === undefined) return v ?? null;
  if (typeof v === 'bigint') return Number(v);
  if (v instanceof Date) {
    const native = f?.native;
    if (native === 'Date') return v.toISOString().slice(0, 10);
    if (native === 'Time' || native === 'Timetz') return v.toISOString().slice(11, 19);
    return v.toISOString();
  }
  return v;
}

function serialize(model, row) {
  if (!row) return row;
  const out = {};
  for (const [k, v] of Object.entries(row)) out[k] = fromDb(MODELS[model].fields[k], v);
  return out;
}

function cleanValues(model, values) {
  const out = {};
  for (const [k, v] of Object.entries(values || {})) {
    if (v === undefined) continue;
    out[k] = toDb(fieldOf(model, k), v);
  }
  return out;
}

// ---------- filters ----------
function buildWhere(model, filters = []) {
  const parts = [];
  for (const [op, col, val] of filters) {
    const f = fieldOf(model, col);
    const v = (x) => toDb(f, x);
    switch (op) {
      case 'eq':
        parts.push({ [col]: val === null ? null : v(val) });
        break;
      case 'neq':
        parts.push({ [col]: { not: v(val) } });
        break;
      case 'gt':
      case 'gte':
      case 'lt':
      case 'lte':
        parts.push({ [col]: { [op]: v(val) } });
        break;
      case 'in':
        parts.push({ [col]: { in: (val || []).map(v) } });
        break;
      case 'is':
        parts.push({ [col]: val === null ? null : v(val) });
        break;
      case 'not_is':
      case 'not_eq':
        parts.push({ NOT: { [col]: val === null ? null : v(val) } });
        break;
      case 'ilike':
      case 'like': {
        const s = String(val ?? '');
        const inner = s.replace(/^%/, '').replace(/%$/, '');
        const cond = s.startsWith('%') && s.endsWith('%') ? { contains: inner } : s.endsWith('%') ? { startsWith: inner } : s.startsWith('%') ? { endsWith: inner } : { equals: inner };
        if (op === 'ilike') cond.mode = 'insensitive';
        parts.push({ [col]: cond });
        break;
      }
      default:
        throw new ApiError(`filter ${op} is not supported`, 400);
    }
  }
  return parts.length ? { AND: parts } : {};
}

function buildSelect(model, columns, allowed) {
  const all = allowed || Object.keys(MODELS[model].fields);
  if (!columns || columns.trim() === '*') return Object.fromEntries(all.map((c) => [c, true]));
  const sel = {};
  for (const raw of columns.split(',')) {
    const c = raw.trim();
    if (!c) continue;
    if (!all.includes(c)) throw new ApiError(`column ${c} does not exist`, 400, '42703');
    sel[c] = true;
  }
  return sel;
}

function buildOrder(model, order = []) {
  return order.map(([col, opts = {}]) => {
    const f = fieldOf(model, col);
    const sort = opts.ascending === false ? 'desc' : 'asc';
    if (f.optional && opts.nullsFirst !== undefined) return { [col]: { sort, nulls: opts.nullsFirst ? 'first' : 'last' } };
    return { [col]: sort };
  });
}

const pkWhere = (model, row) => Object.fromEntries(MODELS[model].pk.map((k) => [k, row[k]]));
// Where-clause for exactly one row. Refuses to build an empty or partial key, so a
// bug can never turn a one-row change into a whole-table change.
function pkAnd(model, row) {
  const pk = MODELS[model].pk;
  if (!pk.length || pk.some((k) => row[k] === undefined || row[k] === null)) throw new ApiError('Row key missing', 500);
  return { AND: pk.map((k) => ({ [k]: row[k] })) };
}

function shape(rows, q) {
  if (q.single === 'single') {
    if (rows.length !== 1)
      throw new ApiError('JSON object requested, multiple (or no) rows returned', 406, 'PGRST116');
    return rows[0];
  }
  if (q.single === 'maybe') {
    if (rows.length > 1) throw new ApiError('JSON object requested, multiple rows returned', 406, 'PGRST116');
    return rows[0] ?? null;
  }
  return rows;
}

function pick(rows, select) {
  return rows.map((r) => Object.fromEntries(Object.keys(select).map((k) => [k, r[k]])));
}

// ---------- main entry ----------
export async function runQuery(ctx, q) {
  const policy = POLICIES[q.table];
  if (!policy) throw new ApiError(`relation "${q.table}" does not exist`, 404, '42P01');
  const model = policy.model || q.table;
  const action = q.action || 'select';

  if (action === 'select') {
    const vis = policy.select?.(ctx) ?? false;
    const where = andWhere(buildWhere(model, q.filters), vis);
    const select = buildSelect(model, q.columns, policy.columns);
    if (where === false) return { data: q.head ? null : shape([], q), count: q.count ? 0 : null };
    const count = q.count ? await prisma[model].count({ where }) : null;
    if (q.head) return { data: null, count };
    const args = { where, select, orderBy: buildOrder(model, q.order) };
    if (q.range) {
      args.skip = q.range[0];
      args.take = q.range[1] - q.range[0] + 1;
    }
    if (q.limit != null) args.take = q.limit;
    const rows = (await prisma[model].findMany(args)).map((r) => serialize(model, r));
    return { data: shape(rows, q), count };
  }

  if (policy.model) throw new ApiError(`cannot change ${q.table}`, 403, '42501');
  const select = buildSelect(model, q.columns);
  const toPush = [];

  const result = await prisma.$transaction(async (tx) => {
    const out = [];

    async function insertRow(values) {
      if (!policy.insert) throw rlsError(q.table);
      const created = await tx[model].create({ data: cleanValues(model, values) });
      if (!(await policy.insert(ctx, created))) throw rlsError(q.table);
      if (model === 'notifications') toPush.push(created);
      return created;
    }

    async function updateRows(where, values) {
      const using = policy.update?.using(ctx) ?? false;
      if (using === false) return [];
      const olds = await tx[model].findMany({ where: andWhere(where, using) });
      const data = cleanValues(model, values);
      const rows = [];
      for (const old of olds) {
        await tx[model].updateMany({ where: pkAnd(model, old), data });
        const merged = { ...old, ...data };
        const fresh = await tx[model].findFirst({ where: pkAnd(model, merged) });
        if (!(await policy.update.check(ctx, fresh, old))) throw rlsError(q.table);
        toPush.push(...(await afterUpdateHooks(tx, model, fresh, old)));
        rows.push(fresh);
      }
      return rows;
    }

    if (action === 'insert') {
      const list = Array.isArray(q.values) ? q.values : [q.values];
      for (const v of list) out.push(await insertRow(v));
    } else if (action === 'update') {
      if (!q.filters?.length) throw new ApiError('UPDATE requires a WHERE clause', 400, '21000');
      out.push(...(await updateRows(buildWhere(model, q.filters), q.values)));
    } else if (action === 'delete') {
      if (!q.filters?.length) throw new ApiError('DELETE requires a WHERE clause', 400, '21000');
      const allowed = policy.remove?.(ctx) ?? false;
      if (allowed !== false) {
        const where = andWhere(buildWhere(model, q.filters), allowed);
        const rows = await tx[model].findMany({ where });
        for (const r of rows) await tx[model].deleteMany({ where: pkAnd(model, r) });
        out.push(...rows);
      }
    } else if (action === 'upsert') {
      const list = Array.isArray(q.values) ? q.values : [q.values];
      const conflict = q.onConflict ? q.onConflict.split(',').map((s) => s.trim()) : MODELS[model].pk;
      for (const v of list) {
        const key = cleanValues(model, Object.fromEntries(conflict.map((c) => [c, v[c]])));
        const existing = conflict.every((c) => key[c] !== undefined && key[c] !== null)
          ? await tx[model].findFirst({ where: { AND: conflict.map((c) => ({ [c]: key[c] })) } })
          : null;
        if (!existing) out.push(await insertRow(v));
        else if (q.ignoreDuplicates) continue;
        else {
          const rows = await updateRows(pkAnd(model, existing), v);
          if (!rows.length) throw rlsError(q.table);
          out.push(...rows);
        }
      }
    } else {
      throw new ApiError(`unknown action ${action}`, 400);
    }
    return out;
  });

  for (const n of toPush) await sendPush(n);
  if (!q.returning) return { data: null, count: null };
  const rows = pick(result.map((r) => serialize(model, r)), select);
  return { data: shape(rows, q), count: null };
}

export { serialize, MODELS, pkWhere };
