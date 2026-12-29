// Authentication & authorization — Supabase Auth backed.
// Admin access is enforced by RLS (is_admin()); this layer only mirrors it.

import { supabase } from '../supabase.js';
import { select } from './api.js';

let session = null;
let profile = null;
const listeners = new Set();

export function getSession() { return session; }
export function getProfile() { return profile; }
export function getUserId() { return session?.user?.id || null; }

export function onAuthChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function emit() {
  listeners.forEach(fn => {
    try { fn(session, profile); } catch (err) { console.error('auth listener failed', err); }
  });
}

/** Load the signed-in user's profile row (role / is_approved). */
export async function loadProfile(userId) {
  if (!userId) { profile = null; return null; }
  const res = await select('profiles', {
    columns: 'id,display_name,avatar_url,role,is_approved,created_at',
    eq: { id: userId },
    maybeSingle: true
  });
  profile = res.ok ? res.data : null;
  return profile;
}

/**
 * Admin check. Mirrors the is_admin() SQL function:
 *   profiles.role = 'admin' AND is_approved IS NOT false
 * RLS remains the real enforcement — this only drives the UI.
 */
export function isAdmin() {
  if (!profile) return false;
  const role = String(profile.role || '').toLowerCase();
  const approved = profile.is_approved === null || profile.is_approved === undefined
    ? true
    : !!profile.is_approved;
  return role === 'admin' && approved;
}

/** Initialise the auth listener once at app start. */
export async function initAuth() {
  if (!supabase) return { session: null, profile: null };

  const { data } = await supabase.auth.getSession();
  session = data?.session ?? null;
  if (session?.user) await loadProfile(session.user.id);
  emit();

  supabase.auth.onAuthStateChange(async (event, nextSession) => {
    session = nextSession ?? null;
    if (event === 'SIGNED_OUT') {
      profile = null;
    } else if (session?.user) {
      await loadProfile(session.user.id);
    }
    emit();
  });

  return { session, profile };
}

export async function signIn(email, password) {
  if (!supabase) return { ok: false, error: 'Supabase not configured' };
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(email || '').trim(),
    password: String(password || '')
  });
  if (error) return { ok: false, error: error.message };
  session = data?.session ?? null;
  if (session?.user) await loadProfile(session.user.id);
  emit();
  return { ok: true, session };
}

export async function signUp({ email, password, displayName }) {
  if (!supabase) return { ok: false, error: 'Supabase not configured' };
  const { data, error } = await supabase.auth.signUp({
    email: String(email || '').trim(),
    password: String(password || ''),
    options: { data: { display_name: displayName || '' } }
  });
  if (error) return { ok: false, error: error.message };
  const needsConfirm = !data?.session;
  return { ok: true, needsConfirm, user: data?.user ?? null };
}

export async function signOut() {
  if (!supabase) return { ok: false };
  const { error } = await supabase.auth.signOut();
  session = null;
  profile = null;
  emit();
  return { ok: !error, error: error?.message };
}

export async function requestPasswordReset(email) {
  if (!supabase) return { ok: false, error: 'Supabase not configured' };
  const redirectTo = `${window.location.origin}/?reset=1`;
  const { error } = await supabase.auth.resetPasswordForEmail(String(email || '').trim(), { redirectTo });
  return { ok: !error, error: error?.message };
}

export async function updatePassword(password) {
  if (!supabase) return { ok: false, error: 'Supabase not configured' };
  const { error } = await supabase.auth.updateUser({ password: String(password || '') });
  return { ok: !error, error: error?.message };
}

/** Wait for a recovery session then set a new password (used by the reset link). */
export async function consumeRecoverySession() {
  if (!supabase) return false;
  const { data } = await supabase.auth.getSession();
  return Boolean(data?.session);
}
