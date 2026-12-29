// Activity Logs — paginated administrative action history with filters.

import { el, escapeHtml, fmtDate, relTime } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { sectionHeader, loadingState, errorState, emptyState, badge, dataTable } from '../components/ui.js';
import { fetchActivity } from '../core/activity.js';

export function renderActivityLogs() {
  const root = el(`<div class="page activitylogs-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('activitylogs.title'),
    subtitle: t('activitylogs.subtitle'),
    actions: [{ label: t('activitylogs.refresh'), variant: 'btn-ghost', onClick: load }]
  }));

  const host = el('<div class="card"></div>');
  root.appendChild(host);

  let page = 0;
  const PAGE_SIZE = 50;

  async function load() {
    host.innerHTML = '';
    host.appendChild(loadingState());
    const res = await fetchActivity({ limit: PAGE_SIZE, offset: page * PAGE_SIZE });
    if (!res.data) {
      host.innerHTML = '';
      host.appendChild(errorState({ message: res.error?.message || t('activitylogs.loadFailed'), onRetry: load }));
      return;
    }
    const rows = res.data;
    if (!rows.length) {
      host.innerHTML = '';
      host.appendChild(emptyState({ title: t('activitylogs.empty'), message: t('activitylogs.emptyMsg') }));
      return;
    }
    host.innerHTML = '';
    host.appendChild(dataTable({
      columns: [
        { key: 'action', label: t('activitylogs.action'), render: r => `<strong>${escapeHtml(r.action)}</strong>` },
        { key: 'entity_type', label: t('activitylogs.entity'), render: r => escapeHtml(r.entity_type || '—') },
        { key: 'entity_id', label: t('activitylogs.entityId'), render: r => escapeHtml(r.entity_id || '—') },
        { key: 'details', label: t('activitylogs.details'), render: r => `<span class="mono small">${escapeHtml((r.details || '').slice(0, 60))}</span>` },
        { key: 'created_at', label: t('activitylogs.date'), render: r => escapeHtml(fmtDate(r.created_at)) }
      ],
      rows
    }));

    const pager = el(`<div class="pager">
      <button class="btn btn-ghost btn-sm" data-prev ${page === 0 ? 'disabled' : ''}>← ${escapeHtml(t('activitylogs.prev'))}</button>
      <span class="pager-page">${page + 1}</span>
      <button class="btn btn-ghost btn-sm" data-next ${rows.length < PAGE_SIZE ? 'disabled' : ''}>${escapeHtml(t('activitylogs.next'))} →</button>
    </div>`);
    host.appendChild(pager);
    pager.querySelector('[data-prev]').onclick = () => { if (page > 0) { page--; load(); } };
    pager.querySelector('[data-next]').onclick = () => { if (rows.length >= PAGE_SIZE) { page++; load(); } };
  }

  load();
  return root;
}
