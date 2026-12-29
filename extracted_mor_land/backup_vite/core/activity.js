// Activity logging — records admin actions into activity_logs.
// The table is RLS-protected (admin inserts/reads), so this only works
// for authenticated admins. Failures are swallowed (non-critical).

import { supabase } from '../supabase.js';
import { getUserId } from './auth.js';

/**
 * Log an administrative action.
 * @param {object} opts
 * @param {string} opts.action   e.g. 'content.publish', 'message.reply'
 * @param {string} [opts.entityType] e.g. 'content_items'
 * @param {string} [opts.entityId]
 * @param {object} [opts.details]  JSON-serializable details
 */
export async function logActivity({ action, entityType, entityId, details } = {}) {
  if (!supabase) return;
  const actorId = getUserId();
  if (!actorId) return;
  try {
    await supabase.from('activity_logs').insert({
      action,
      actor_id: actorId,
      entity_type: entityType || null,
      entity_id: entityId != null ? String(entityId) : null,
      details: details ? JSON.stringify(details) : null
    });
  } catch (err) {
    // Non-critical: never break the UI because logging failed.
    console.warn('activity log failed', err);
  }
}

/** Fetch recent activity (admin only). */
export async function fetchActivity({ limit = 50, offset = 0 } = {}) {
  if (!supabase) return { data: null, error: null };
  const { data, error } = await supabase
    .from('activity_logs')
    .select('id,action,actor_id,entity_type,entity_id,details,created_at')
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) return { data: null, error };
  return { data: data || [], error: null };
}
