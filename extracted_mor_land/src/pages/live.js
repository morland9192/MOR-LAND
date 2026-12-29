// Live Control — live status of content, scheduled posts, new messages,
// recent edits, notifications, and service connectivity.

import { el, escapeHtml, fmtDate, relTime } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, badge } from '../components/ui.js';
import { select, count, ping } from '../core/api.js';
import { subscribeTo } from '../core/realtime.js';

export function renderLive({ navigate } = {}) {
  const root = el(`<div class="page live-page"></div>`);
  root.appendChild(sectionHeader({ title: t('live.title'), subtitle: t('live.subtitle') }));

  const grid = el('<div class="live-grid"></div>');
  root.appendChild(grid);

  const cards = {
    services: card({ title: t('live.services'), body: loadingState() }),
    newMessages: card({ title: t('live.newMessages'), body: loadingState() }),
    scheduled: card({ title: t('live.scheduled'), body: loadingState() }),
    notifications: card({ title: t('live.notifications'), body: loadingState() })
  };
  Object.values(cards).forEach(c => grid.appendChild(c));

  async function load() {
    // Services
    const pong = await ping();
    const storageRes = await import('../core/storage.js').then(m => m.listFiles('', { limit: 1 }));
    cards.services.querySelector('.card-body').innerHTML = `
      <ul class="service-list">
        <li><span class="status-dot ${pong.ok ? 'ok' : 'bad'}"></span><span>Supabase API</span><span class="svc-state">${pong.ok ? 'OK' : 'DOWN'}</span></li>
        <li><span class="status-dot ${storageRes.error ? 'bad' : 'ok'}"></span><span>Storage</span><span class="svc-state">${storageRes.error ? 'MISSING' : 'OK'}</span></li>
        <li><span class="status-dot ok"></span><span>Realtime</span><span class="svc-state">SUBSCRIBED</span></li>
      </ul>`;

    // New messages
    const newMsgs = await count('messages', { eq: { status: 'new' } });
    const msgs = await select('messages', { columns: 'id,question,body,created_at', eq: { status: 'new' }, order: 'created_at', ascending: false, limit: 5 });
    cards.newMessages.querySelector('.card-body').innerHTML = msgs.data?.length
      ? `<ul class="mini-list">${msgs.data.map(m => `
          <li><span class="activity-time">${relTime(m.created_at)}</span><span>${escapeHtml((m.question || m.body || '').slice(0, 60))}</span></li>`).join('')}</ul>
          <button class="btn btn-ghost btn-sm" data-go-msg>${escapeHtml(t('live.openMessages'))}</button>`
      : `<div class="empty-mini">${escapeHtml(t('live.noNew'))}</div>`;
    cards.newMessages.querySelector('[data-go-msg]')?.addEventListener('click', () => navigate('messages'));

    // Scheduled content
    const now = new Date().toISOString();
    const scheduled = await select('content_items', {
      columns: 'id,title,publish_at,destination',
      gte: { publish_at: now },
      order: 'publish_at', ascending: true, limit: 6
    }).catch(() => ({ data: null }));
    cards.scheduled.querySelector('.card-body').innerHTML = scheduled.data?.length
      ? `<ul class="mini-list">${scheduled.data.map(c => `
          <li><span class="activity-time">${fmtDate(c.publish_at)}</span><span>${escapeHtml(c.title)}</span> ${badge(c.destination || 'app').outerHTML}</li>`).join('')}</ul>`
      : `<div class="empty-mini">${escapeHtml(t('live.noScheduled'))}</div>`;

    // Notifications
    const notif = await select('notifications', { columns: 'id,title,body,created_at,status', order: 'created_at', ascending: false, limit: 5 });
    cards.notifications.querySelector('.card-body').innerHTML = notif.data?.length
      ? `<ul class="mini-list">${notif.data.map(n => `
          <li><span class="activity-time">${relTime(n.created_at)}</span><span>${escapeHtml(n.title)}</span> ${badge(n.status || 'sent', n.status === 'failed' ? 'rose' : 'emerald').outerHTML}</li>`).join('')}</ul>`
      : `<div class="empty-mini">${escapeHtml(t('live.noNotifications'))}</div>`;
  }

  // Live refresh on new messages
  const unsub = subscribeTo('messages', { event: 'INSERT', callback: () => load() });
  root.__unsub = unsub;

  load();
  return root;
}
