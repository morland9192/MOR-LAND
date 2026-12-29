// Notifications — send immediate or scheduled in-app notifications to users,
// track delivery status, and manage device tokens. Push delivery to real
// devices requires an Edge Function (service_role); in-app delivery works
// immediately via the notifications table.

import { el, escapeHtml, fmtDate, toast, openModal, setBusy } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, errorState, emptyState, badge, dataTable } from '../components/ui.js';
import { select, insertFlexible } from '../core/api.js';
import { logActivity } from '../core/activity.js';

export function renderNotifications() {
  const root = el(`<div class="page notifications-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('notifications.title'),
    subtitle: t('notifications.subtitle'),
    actions: [
      { label: t('notifications.new'), variant: 'btn-primary', onClick: () => openComposer() },
      { label: t('notifications.tokens'), variant: 'btn-ghost', onClick: () => openTokens() },
      { label: t('notifications.refresh'), variant: 'btn-ghost', onClick: load }
    ]
  }));

  const host = el('<div class="card"></div>');
  root.appendChild(host);

  async function load() {
    host.innerHTML = '';
    host.appendChild(loadingState());
    const res = await select('notifications', { columns: '*', order: 'created_at', ascending: false, limit: 200 });
    if (!res.ok) {
      host.innerHTML = '';
      host.appendChild(errorState({ message: res.error?.message, onRetry: load }));
      return;
    }
    const rows = res.data || [];
    if (!rows.length) {
      host.innerHTML = '';
      host.appendChild(emptyState({ title: t('notifications.empty'), message: t('notifications.emptyMsg'), actionLabel: t('notifications.new'), onAction: () => openComposer() }));
      return;
    }
    host.innerHTML = '';
    host.appendChild(dataTable({
      columns: [
        { key: 'title', label: t('notifications.title') },
        { key: 'body', label: t('notifications.body'), render: r => escapeHtml((r.body || '').slice(0, 50)) },
        { key: 'status', label: t('notifications.status'), render: r => badge(r.status || 'sent', r.status === 'failed' ? 'rose' : 'emerald').outerHTML },
        { key: 'created_at', label: t('notifications.date'), render: r => escapeHtml(fmtDate(r.created_at)) },
        { key: 'actions', label: '', render: r => `<button class="icon-btn" data-view>👁</button>` }
      ],
      rows
    }));
    host.querySelectorAll('[data-view]').forEach((btn, i) => btn.onclick = e => {
      e.stopPropagation();
      openModal({ title: rows[i].title, width: 520, body: `<div class="letter-view">${escapeHtml(rows[i].body || '')}</div>`, actions: [{ id: 'c', label: t('common.close'), variant: 'btn-ghost', onClick: ({ close }) => close() }] });
    });
  }

  function openComposer() {
    const form = el(`<div class="form-grid" style="--cols:1">
      <label class="form-row"><span>${escapeHtml(t('notifications.title'))} <i>*</i></span>
        <input name="title" required></label>
      <label class="form-row"><span>${escapeHtml(t('notifications.body'))}</span>
        <textarea name="body" rows="4"></textarea></label>
      <label class="form-row"><span>${escapeHtml(t('notifications.schedule'))}</span>
        <input type="datetime-local" name="scheduled_at"></label>
      <label class="form-row"><span>${escapeHtml(t('notifications.recipient'))}</span>
        <input name="user_id" placeholder="user id (empty = all)"></label>
    </div>`);
    openModal({
      title: t('notifications.new'),
      width: 560,
      body: form,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'send', label: t('notifications.send'), variant: 'btn-primary', onClick: async ({ close }) => {
          const title = form.querySelector('[name=title]').value.trim();
          const body = form.querySelector('[name=body]').value;
          const scheduled = form.querySelector('[name=scheduled_at]').value;
          const userId = form.querySelector('[name=user_id]').value.trim() || null;
          if (!title) { toast(t('notifications.titleRequired'), 'error'); return; }
          const btn = document.querySelector('.modal-foot [data-act="send"]');
          setBusy(btn, true, '…');

          // 1. Save to notifications table (in-app delivery).
          const res = await insertFlexible('notifications', {
            title,
            body,
            user_id: userId,
            status: scheduled ? 'scheduled' : 'sent',
            scheduled_at: scheduled ? new Date(scheduled).toISOString() : null
          }, ['scheduled_at', 'status']);

          // 2. Attempt real push via Edge Function if it exists.
          let pushResult = null;
          try {
            const { supabase } = await import('../supabase.js');
            const fnRes = await supabase.functions.invoke('send-notification', {
              body: { title, body, user_id: userId }
            });
            if (!fnRes.error) pushResult = { ok: true };
            else pushResult = { ok: false, error: fnRes.error.message };
          } catch (err) {
            pushResult = { ok: false, error: 'No Edge Function deployed' };
          }

          setBusy(btn, false);
          if (!res.ok && !pushResult?.ok) { toast(res.error?.message || t('notifications.sendFailed'), 'error'); return; }

          // Honest status: report exactly what happened.
          if (res.ok && pushResult?.ok) {
            toast(t('notifications.sent'), 'success');
          } else if (res.ok) {
            toast(t('notifications.sentInApp'), 'success');
          } else {
            toast(t('notifications.sentPushOnly'), 'success');
          }
          await logActivity({ action: 'notification.send', entityType: 'notifications', details: { title, push: pushResult?.ok ? 'ok' : 'in-app' } });
          close();
          load();
        } }
      ]
    });
  }

  function openTokens() {
    openModal({
      title: t('notifications.tokens'),
      width: 620,
      body: `<div class="tokens-host">${escapeHtml(t('notifications.loading'))}</div>`,
      actions: [{ id: 'c', label: t('common.close'), variant: 'btn-ghost', onClick: ({ close }) => close() }],
      onMount: async ({ body }) => {
        const res = await select('device_tokens', { columns: '*', limit: 200 });
        const rows = res.data || [];
        body.querySelector('.tokens-host').innerHTML = rows.length
          ? `<table class="data-table"><thead><tr><th>Platform</th><th>Token</th><th>User</th></tr></thead><tbody>
              ${rows.map(r => `<tr><td>${escapeHtml(r.platform || '—')}</td><td class="mono">${escapeHtml((r.token || '').slice(0, 24))}…</td><td>${escapeHtml(r.user_id || '—')}</td></tr>`).join('')}
            </tbody></table>`
          : `<div class="empty-mini">${escapeHtml(t('notifications.noTokens'))}</div>`;
      }
    });
  }

  load();
  return root;
}
