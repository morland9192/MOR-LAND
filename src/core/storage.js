// Storage helpers — uploads, signed URLs, folder listing, deletion.
// Works against the `dmor-media` bucket (private). If the bucket does not
// exist yet (migration not applied), every call returns a clear error.

import { supabase, BUCKET } from '../supabase.js';
import { ApiError } from './api.js';

export const MAX_SIZES = {
  image: 15 * 1024 * 1024,      // 15 MB
  video: 200 * 1024 * 1024,     // 200 MB
  audio: 40 * 1024 * 1024,      // 40 MB
  document: 15 * 1024 * 1024,   // 15 MB
  other: 15 * 1024 * 1024
};

const MIME_MAP = {
  image: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml', 'image/avif'],
  video: ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-matroska'],
  audio: ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/aac', 'audio/flac', 'audio/mp4'],
  document: ['application/pdf', 'text/plain', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
};

export function classifyMime(mime) {
  const m = String(mime || '').toLowerCase();
  if (MIME_MAP.image.includes(m)) return 'image';
  if (MIME_MAP.video.includes(m)) return 'video';
  if (MIME_MAP.audio.includes(m)) return 'audio';
  if (MIME_MAP.document.includes(m)) return 'document';
  return 'other';
}

export function allowedMime(mime) {
  const m = String(mime || '').toLowerCase();
  return Object.values(MIME_MAP).flat().includes(m);
}

export function maxSizeFor(mime) {
  return MAX_SIZES[classifyMime(mime)] || MAX_SIZES.other;
}

export function validateFile(file) {
  const mime = file.type;
  if (!allowedMime(mime)) {
    return { ok: false, error: `Unsupported file type: ${mime || 'unknown'}` };
  }
  const max = maxSizeFor(mime);
  if (file.size > max) {
    return { ok: false, error: `File too large (${(file.size / 1048576).toFixed(1)} MB). Max ${(max / 1048576).toFixed(0)} MB.` };
  }
  return { ok: true };
}

/** Build a storage path like "folder/sub/name" from user-friendly parts. */
export function buildPath(folder, fileName) {
  const safeFolder = String(folder || '').replace(/^\/+|\/+$/g, '').replace(/\/{2,}/g, '/');
  const safeName = String(fileName || '').replace(/^\/+/, '').trim();
  return safeFolder ? `${safeFolder}/${safeName}` : safeName;
}

/** Upload a file. Returns { path, error }. */
export async function uploadFile({ folder, file, onProgress }) {
  if (!supabase) return { path: null, error: new ApiError('Supabase not configured') };
  const check = validateFile(file);
  if (!check.ok) return { path: null, error: new ApiError(check.error) };

  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const base = file.name.replace(/\.[^.]+$/, '').replace(/[^a-z0-9-_]+/gi, '-').toLowerCase();
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 7);
  const name = `${base}-${stamp}${rand}.${ext}`;
  const path = buildPath(folder, name);

  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || 'application/octet-stream',
    ...(onProgress ? {} : {})
  });
  if (error) return { path: null, error: normalizeStorageError(error) };
  return { path, error: null };
}

/** Delete one or more objects. */
export async function deleteFiles(paths) {
  if (!supabase) return { error: new ApiError('Supabase not configured') };
  const list = Array.isArray(paths) ? paths : [paths];
  if (!list.length) return { error: null };
  const { error } = await supabase.storage.from(BUCKET).remove(list);
  return { error: error ? normalizeStorageError(error) : null };
}

/** Public URL (works only if the bucket is public — it is not). */
export function publicUrl(path) {
  if (!supabase || !path) return null;
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Signed URL for private buckets (admin viewing). */
export async function signedUrl(path, expiresIn = 3600) {
  if (!supabase || !path) return { url: null, error: null };
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, expiresIn);
  if (error) return { url: null, error: normalizeStorageError(error) };
  return { url: data.signedUrl, error: null };
}

/** Resolve a displayable URL: signed URL preferred, public fallback. */
export async function resolveUrl(path, expiresIn = 3600) {
  if (!path) return { url: null, error: null };
  const pub = publicUrl(path);
  if (pub) return { url: pub, error: null };
  return signedUrl(path, expiresIn);
}

/** List objects under a prefix (folder). */
export async function listFiles(folder = '', { limit = 200, offset = 0 } = {}) {
  if (!supabase) return { data: null, error: new ApiError('Supabase not configured') };
  const prefix = folder ? `${folder.replace(/^\/+|\/+$/g, '')}/` : '';
  const { data, error } = await supabase.storage.from(BUCKET).list(prefix, {
    limit,
    offset,
    sortBy: { column: 'name', order: 'asc' }
  });
  if (error) return { data: null, error: normalizeStorageError(error) };
  const rows = (data || []).map(f => ({
    name: f.name,
    id: f.id,
    size: f.metadata?.size || 0,
    mimeType: f.metadata?.mimetype || '',
    createdAt: f.created_at,
    updatedAt: f.updated_at,
    isFolder: f.id === null,
    path: prefix + f.name
  }));
  return { data: rows, error: null };
}

function normalizeStorageError(error) {
  if (!error) return null;
  const msg = error.message || 'Storage error';
  if (/not found|NoSuchBucket/i.test(msg)) {
    return new ApiError('Media bucket not set up yet. Run the setup migration in Supabase.', { code: 'NO_BUCKET' });
  }
  return new ApiError(msg, { code: error.statusCode || error.code });
}

/** Create a "folder" by uploading a zero-byte marker (optional; folders are prefixes). */
export async function ensureFolder(folder) {
  if (!supabase || !folder) return { error: null };
  const path = buildPath(folder, '.keep');
  const { error } = await supabase.storage.from(BUCKET).upload(path, new Blob([]), {
    contentType: 'text/plain',
    upsert: true
  });
  return { error: error ? normalizeStorageError(error) : null };
}
