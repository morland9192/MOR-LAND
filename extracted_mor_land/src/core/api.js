// Data access layer — thin, defensive wrapper around supabase-js.
// Every call returns { data, error, ok } and never throws.

import { supabase } from '../supabase.js';

export class ApiError extends Error {
  constructor(message, { code, details, status } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.details = details;
    this.status = status;
  }
}

function normalize(error) {
  if (!error) return null;
  return new ApiError(error.message || 'Request failed', {
    code: error.code,
    details: error.details,
    status: error.status
  });
}

export const isMissingColumn = err =>
  !!err && /column .* does not exist/i.test(err.message || '');

export const isMissingRelation = err =>
  !!err && /does not exist|foreign key|schema cache/i.test(err.message || '');

export async function select(table, { columns = '*', order, ascending = false, limit, offset, eq, inList, gte, lte, ilike, or, single = false, maybeSingle = false, count } = {}) {
  if (!supabase) return { data: null, error: new ApiError('Supabase not configured'), ok: false };
  let q = supabase.from(table).select(columns, { count: count ? 'exact' : undefined });
  if (eq) for (const [k, v] of Object.entries(eq)) q = q.eq(k, v);
  if (inList) for (const [k, v] of Object.entries(inList)) q = q.in(k, v);
  if (gte) for (const [k, v] of Object.entries(gte)) q = q.gte(k, v);
  if (lte) for (const [k, v] of Object.entries(lte)) q = q.lte(k, v);
  if (ilike) for (const [k, v] of Object.entries(ilike)) q = q.ilike(k, v);
  if (or) q = q.or(or);
  if (order) q = q.order(order, { ascending });
  if (limit !== undefined) q = q.limit(limit);
  if (offset !== undefined) q = q.offset(offset);
  if (single) q = q.single();
  if (maybeSingle) q = q.maybeSingle();

  const { data, error } = await q;
  return { data: error ? null : data, error: normalize(error), ok: !error };
}

export async function insert(table, payload) {
  if (!supabase) return { data: null, error: new ApiError('Supabase not configured'), ok: false };
  const { data, error } = await supabase.from(table).insert(payload).select().single();
  return { data: error ? null : data, error: normalize(error), ok: !error };
}

export async function update(table, id, payload) {
  if (!supabase) return { data: null, error: new ApiError('Supabase not configured'), ok: false };
  const { data, error } = await supabase.from(table).update(payload).eq('id', id).select().single();
  return { data: error ? null : data, error: normalize(error), ok: !error };
}

export async function remove(table, id) {
  if (!supabase) return { data: null, error: new ApiError('Supabase not configured'), ok: false };
  const { data, error } = await supabase.from(table).delete().eq('id', id).select();
  return { data: error ? null : data, error: normalize(error), ok: !error };
}

export async function count(table, filters = {}) {
  const { count: c, error } = await select(table, { columns: 'id', count: 'exact', ...filters });
  return { count: error ? null : c, error };
}

/** Attempts an insert, and if a column is missing, retries with a reduced payload. */
export async function insertFlexible(table, payload, fallbackKeys = []) {
  let last = null;
  let attempt = { ...payload };
  for (let i = 0; i <= fallbackKeys.length; i++) {
    const res = await insert(table, attempt);
    if (res.ok) return res;
    last = res.error;
    if (!isMissingColumn(res.error)) break;
    const missing = (res.error.message.match(/column "([^"]+)" does not exist/i) || [])[1];
    const drop = missing || fallbackKeys[i];
    if (!drop || !(drop in attempt)) break;
    delete attempt[drop];
  }
  return { data: null, error: last, ok: false };
}

/** Attempts an update, retrying without columns the DB does not know. */
export async function updateFlexible(table, id, payload) {
  let attempt = { ...payload };
  for (let i = 0; i < 8; i++) {
    const res = await update(table, id, attempt);
    if (res.ok) return res;
    if (!isMissingColumn(res.error)) return res;
    const missing = (res.error.message.match(/column "([^"]+)" does not exist/i) || [])[1];
    if (!missing || !(missing in attempt)) return res;
    delete attempt[missing];
  }
  return { data: null, error: new ApiError('Update failed'), ok: false };
}

/** Check DB reachability. */
export async function ping() {
  if (!supabase) return { ok: false, error: new ApiError('Supabase not configured') };
  const { error } = await supabase.from('app_releases').select('id', { count: 'exact', head: true }).limit(1);
  return { ok: !error, error: normalize(error) };
}

/** Detect whether a column exists by attempting a select on it. */
export async function columnExists(table, column) {
  const res = await select(table, { columns: column, limit: 1 });
  if (res.ok) return true;
  if (isMissingColumn(res.error)) return false;
  // RLS blocks rows but column resolution still happened -> column exists.
  return true;
}
