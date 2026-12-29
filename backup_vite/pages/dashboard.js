// Dashboard — real KPIs from the database, connection/storage status,
// recent activity, and upcoming calendar events.

import { el, escapeHtml, fmtNumber, fmtDate, relTime } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, statCard, sectionHeader, loadingState, errorState, badge } from '../components/ui.js';
import { select, count, ping } from '../core/api.js';
import { fetchActivity } from '../core/activity.js';
import { listFiles } from '../core/storage.js';

export function renderDashboard({ navigate } = {}) {
  const root = el(`<div class="page dashboard-page"></div>`);

  const header = sectionHeader({
    title: t('dashboard.title'),
    subtitle: t('dashboard.subtitle'),
    actions: [
      { label: t('dashboard.newMessage'), variant: 'btn-primary', onClick: () => navigate('messages') },
      { label: t('dashboard.newContent'), variant: 'btn-ghost', onClick: () => navigate('content') }
    ]
  });
  root.appendChild(header);

  // Stats grid
  const statsGrid = el('<div class="stats-grid"></div>');
  root.appendChild(statsGrid);

  const statDefs = [
    { key: 'messages', label: t('dashboard.stats.messages'), icon: '✉', tone: 'emerald', action: () => navigate('messages') },
    { key: 'newMessages', label: t('dashboard.stats.newMessages'), icon: '●', tone: 'amber', action: () => navigate('messages') },
    { key: 'content', label: t('dashboard.stats.content'), icon: '▤', tone: 'primary', action: () => navigate('content') },
    { key: 'media', label: t('dashboard.stats.media'), icon: '🖼', tone: 'violet', action: () => navigate('media') },
    { key: 'surprises', label: t('dashboard.stats.surprises'), icon: '✦', tone: 'rose', action: () => navigate('surprise') },
    { key: 'memories', label: t('dashboard.stats.memories'), icon: '☆', tone: 'cyan', action: () => navigate('memories') }
  ];

  statDefs.forEach(def => {
    statsGrid.appendChild(statCard({ label: def.label, value: '', icon: def.icon, tone: def.tone, loading: true, onClick: def.action }));
  });

  // Status row
  const statusRow = el('<div class="status-row"></div>');
  root.appendChild(statusRow);

  const dbCard = card({
    title: t('dashboard.status.db'),
    body: loadingState()
  });
  const storageCard = card({
    title: t('dashboard.status.storage'),
    body: loadingState()
  });
  statusRow.appendChild(dbCard);
  statusRow.appendChild(storageCard);

  // Bottom grid: activity + calendar
  const bottomGrid = el('<div class="dashboard-bottom"></div>');
  root.appendChild(bottomGrid);

  const activityCard = card({
    title: t('dashboard.recentActivity'),
    actions: [{ label: t('dashboard.viewAll'), variant: 'btn-ghost btn-sm', onClick: () => navigate('activitylogs') }],
    body: loadingState()
  });
  const calendarCard = card({
    title: t('dashboard.upcoming'),
    actions: [{ label: t('dashboard.viewCalendar'), variant: 'btn-ghost btn-sm', onClick: () => navigate('calendar') }],
    body: loadingState()
  });
  bottomGrid.appendChild(activityCard);
  bottomGrid.appendChild(calendarCard);

  // ---- data loading ----
  (async () => {
    // Stats
    const [mRes, cRes, medRes, sRes, memRes] = await Promise.all([
      count('messages'),
      count('content_items', { eq: { is_published: true } }),
      count('media_assets'),
      count('surprises'),
      count('memories').catch(() => ({ count: null }))
    ]);

    const setStat = (idx, value) => {
      const node = statsGrid.children[idx]?.querySelector('.stat-value');
      if (node) node.textContent = fmtNumber(value ?? 0);
      statsGrid.children[idx]?.classList.remove('loading');
      const cardEl = statsGrid.children[idx];
      if (cardEl) cardEl.querySelector('.stat-value').classList.remove('placeholder');
    };
    setStat(0, mRes.count);
    setStat(1, null);
    setStat(2, cRes.count);
    setStat(3, medRes.count);
    setStat(4, sRes.count);
    setStat(5, memRes.count);

    // New messages (status = 'new' / unread)
    const newMsgs = await count('messages', { eq: { status: 'new' } }).catch(() => ({ count: null }));
    setStat(1, newMsgs.count);

    // DB status
    const pong = await ping();
    dbCard.querySelector('.card-body').innerHTML = pong.ok
      ? `<div class="status-item ok"><span class="status-dot"></span><span>${escapeHtml(t('dashboard.status.online'))}</span></div>`
      : `<div class="status-item bad"><span class="status-dot"></span><span>${escapeHtml(pong.error?.message || t('dashboard.status.offline'))}</span></div>`;

    // Storage status
    const files = await listFiles('', { limit: 500 });
    let totalBytes = 0;
    if (files.data) {
      totalBytes = files.data.reduce((a, f) => a + (f.size || 0), 0);
    }
    const storageOk = !files.error;
    storageCard.querySelector('.card-body').innerHTML = `
      <div class="status-item ${storageOk ? 'ok' : 'bad'}"><span class="status-dot"></span><span>${storageOk ? escapeHtml(t('dashboard.status.storageOk')) : escapeHtml(files.error?.message || t('dashboard.status.storageOff'))}</span></div>
      ${storageOk ? `<div class="storage-meta">${fmtNumber(files.data.length)} files · ${(totalBytes / 1048576).toFixed(1)} MB</div>` : ''}`;

    // Activity
    const act = await fetchActivity({ limit: 8 });
    if (act.data?.length) {
      activityCard.querySelector('.card-body').innerHTML = `
        <ul class="activity-list">
          ${act.data.map(a => `
            <li>
              <span class="activity-dot"></span>
              <div class="activity-text">
                <strong>${escapeHtml(a.action)}</strong>
                <span>${escapeHtml(a.entity_type || '')} ${a.entity_id ? `#${escapeHtml(a.entity_id)}` : ''}</span>
              </div>
              <span class="activity-time">${relTime(a.created_at)}</span>
            </li>`).join('')}
        </ul>`;
    } else {
      activityCard.querySelector('.card-body').innerHTML = `<div class="empty-mini">${escapeHtml(t('dashboard.noActivity'))}</div>`;
    }

    // Calendar upcoming (events are content_items with category='event')
    const today = new Date().toISOString();
    const cal = await select('content_items', {
      columns: 'id,title,event_date,content',
      eq: { category: 'event' },
      gte: { event_date: today },
      order: 'event_date',
      ascending: true,
      limit: 6
    }).catch(() => ({ data: null }));
    if (cal.data?.length) {
      calendarCard.querySelector('.card-body').innerHTML = `
        <ul class="event-list">
          ${cal.data.map(e => `
            <li>
              <div class="event-date"><strong>${escapeHtml(fmtDate(e.event_date, false))}</strong></div>
              <div class="event-info"><strong>${escapeHtml(e.title)}</strong><span>${escapeHtml(e.description || '')}</span></div>
            </li>`).join('')}
        </ul>`;
    } else {
      calendarCard.querySelector('.card-body').innerHTML = `<div class="empty-mini">${escapeHtml(t('dashboard.noEvents'))}</div>`;
    }
  })();

  return root;
}
