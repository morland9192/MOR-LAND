# AGENTS.md — DMOR CONTROL

## Project
DMOR CONTROL — admin control center for DMOR LAND (Vite + JS + Supabase, no framework).

## Commands
- Dev: `npm run dev` (in sandboxed envs without esbuild: add `--configLoader native`).
- Build: `npm run build`.
- Env: copy `.env.example` → `.env` (VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY). Never commit `.env`.

## Supabase
- Project: https://mduojcfwovuzytouyrfp.supabase.co (ref `mduojcfwovuzytouyrfp`).
- Publishable key only in frontend; never service_role.
- Migrations: `supabase/migrations/001_dmor_control_setup.sql` — run in Supabase Dashboard → SQL Editor (no CLI/token available).
- The `dmor-media` storage bucket does NOT exist yet; the migration creates it (private, 200 MB limit, MIME-restricted).

## Architecture notes
- `src/core/`: i18n (ar/tr, dict must stay in parity), dom primitives, api data layer (select/insert/update/remove + flexible fallbacks for missing columns), auth (signIn/signUp/signOut/resetPassword), storage helpers (upload/delete/list/validate), activity logging, realtime subscribe helper.
- `src/components/`: layout (sidebar nav from NAV_GROUPS, topbar, theme/lang toggles) and ui (card, statCard, dataTable, emptyState, loadingState, errorState, badge, sectionHeader, progressBar, modal helpers).
- `src/pages/`: one file per section (dashboard, live, messages, notifications, content, media, music, video, romantic, surprise, memories, website, appmanager, calendar, design, analytics, storage, activitylogs, security, settings).
- Admin gate: `isAdmin()` mirrors profiles.role='admin' + is_approved; RLS is the real enforcement.

## Gotchas
- `messages` was originally a flat Q&A table; the migration adds conversation_id/sender/body/is_read/admin_note/archived. Code detects support via columnExists.
- Several sections (music/video/memories/calendar) reuse `content_items` with category/type filters because no dedicated tables exist.
- `count('memories')` etc. will error (no such table) — code treats null counts gracefully.
- esbuild crashes (SIGBUS) in this sandbox; use `--configLoader native` for dev.
- i18n: every `t('key')` used in src must exist in both ar and tr dicts (parity check: tmp/checkparity.mjs pattern).
