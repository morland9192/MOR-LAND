// Realtime helpers — Supabase Realtime subscriptions for live updates.
// Used by Message Center, Live Control, Notifications, etc.

import { supabase } from '../supabase.js';

const channels = new Map();

/**
 * Subscribe to changes on a table.
 * @param {string} table
 * @param {object} [opts]
 * @param {string} [opts.event] 'INSERT' | 'UPDATE' | 'DELETE' | '*'
 * @param {object} [opts.filter] e.g. { column: 'user_id', value: '...' }
 * @param {(payload: object) => void} opts.callback
 * @returns {() => void} unsubscribe function
 */
export function subscribeTo(table, { event = '*', filter, callback } = {}) {
  if (!supabase || !callback) return () => {};

  const key = `${table}:${event}:${filter ? `${filter.column}=${filter.value}` : '*'}`;
  if (channels.has(key)) {
    const existing = channels.get(key);
    existing.callbacks.add(callback);
    return () => {
      existing.callbacks.delete(callback);
      if (!existing.callbacks.size) {
        existing.channel.unsubscribe();
        channels.delete(key);
      }
    };
  }

  let channel = supabase.channel(`db-${key}`);
  let cb = channel.on('postgres_changes', {
    event,
    schema: 'public',
    table
  }, payload => {
    const entry = channels.get(key);
    if (!entry) return;
    if (filter && payload.new && filter.value !== undefined) {
      if (String(payload.new[filter.column]) !== String(filter.value)) return;
    }
    entry.callbacks.forEach(fn => {
      try { fn(payload); } catch (err) { console.error('realtime callback failed', err); }
    });
  });

  channel.subscribe();

  const entry = { channel, callbacks: new Set([callback]) };
  channels.set(key, entry);

  return () => {
    entry.callbacks.delete(callback);
    if (!entry.callbacks.size) {
      entry.channel.unsubscribe();
      channels.delete(key);
    }
  };
}

/** Subscribe to presence on a channel (for live status). */
export function subscribePresence(channelName, { onJoin, onLeave } = {}) {
  if (!supabase) return () => {};
  const channel = supabase.channel(channelName);
  channel
    .on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState();
      onJoin?.(state);
    })
    .on('presence', { event: 'leave' }, ({ key }) => onLeave?.(key))
    .subscribe();
  return () => channel.unsubscribe();
}

/** Unsubscribe everything (used on logout). */
export function unsubscribeAll() {
  channels.forEach(entry => entry.channel.unsubscribe());
  channels.clear();
}
