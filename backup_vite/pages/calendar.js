// Calendar — occasions, dates, reminders, linked to messages/surprises.
// Reuses content_items (category='event') for immediate compatibility.

import { el, escapeHtml, fmtDate, toast, openModal, confirmDialog } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, errorState, emptyState, badge, dataTable } from '../components/ui.js';
import { select, insertFlexible, updateFlexible, remove } from '../core/api.js';
import { logActivity } from '../core/activity.js';

export function renderCalendar() {
  const root = el(`<div class="page calendar-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('calendar.title'),
    subtitle: t('calendar.subtitle'),
    actions: [
      { label: t('calendar.new'), variant: 'btn-primary', onClick: () => openEditor() },
      { label: t('calendar.refresh'), variant: 'btn-ghost', onClick: load }
    ]
  }));

  const host = el('<div class="card"></div>');
  root.appendChild(host);

  async function load() {
    host.innerHTML = '';
    host.appendChild(loadingState());
    let res = await select('content_items', {
      columns: '*', eq: { category: 'event' }, order: 'event_date', ascending: true, limit: 300
    }).catch(() => ({ data: null }));
    let rows = res.data;
    if (!rows) {
      const r2 = await select('content_items', { columns: '*', order: 'created_at', ascending: false, limit: 300 });
      rows = (r2.data || []).filter(c => /event|occasion|calendar|مناسبة/i.test(`${c.type || ''}${c.category || ''}${c.title || ''}`));
    }
    if (!rows.length) {
      host.innerHTML = '';
      host.appendChild(emptyState({ title: t('calendar.empty'), message: t('calendar.emptyMsg'), actionLabel: t('calendar.new'), onAction: () => openEditor() }));
      return;
    }
    host.innerHTML = '';
    host.appendChild(dataTable({
      columns: [
        { key: 'title', label: t('calendar.title') },
        { key: 'event_date', label: t('calendar.date'), render: r => escapeHtml(r.event_date ? fmtDate(r.event_date) : '—') },
        { key: 'is_published', label: t('calendar.status'), render: r => (r.is_published ? badge(t('calendar.active'), 'emerald') : badge(t('calendar.inactive'), 'amber')).outerHTML },
        { key: 'actions', label: '', render: r => `
          <div class="row-actions">
            <button class="icon-btn" data-edit title="Edit">✎</button>
            <button class="icon-btn" data-toggle title="Toggle">${r.is_published ? '◌' : '●'}</button>
            <button class="icon-btn danger" data-del title="Delete">🗑</button>
          </div>` }
      ],
      rows
    }));
    host.querySelectorAll('[data-edit]').forEach((btn, i) => btn.onclick = e => { e.stopPropagation(); openEditor(rows[i]); });
    host.querySelectorAll('[data-toggle]').forEach((btn, i) => btn.onclick = async e => {
      e.stopPropagation();
      await updateFlexible('content_items', rows[i].id, { is_published: !rows[i].is_published });
      load();
    });
    host.querySelectorAll('[data-del]').forEach((btn, i) => btn.onclick = async e => {
      e.stopPropagation();
      const ok = await confirmDialog({ title: t('calendar.delete'), message: t('calendar.deleteConfirm') });
      if (!ok) return;
      await remove('content_items', rows[i].id);
      toast(t('calendar.deleted'), 'success');
      load();
    });
  }

  function openEditor(item = null) {
    const isEdit = !!item;
    const form = el(`<div class="form-grid" style="--cols:1">
      <label class="form-row"><span>${escapeHtml(t('calendar.title'))} <i>*</i></span>
        <input name="title" value="${escapeHtml(item?.title || '')}" required></label>
      <label class="form-row"><span>${escapeHtml(t('calendar.date'))}</span>
        <input type="datetime-local" name="event_date" value="${item?.event_date ? new Date(item.event_date).toISOString().slice(0, 16) : ''}"></label>
      <label class="form-row"><span>${escapeHtml(t('calendar.description'))}</span>
        <textarea name="content" rows="3">${escapeHtml(item?.content || '')}</textarea></label>
      <label class="form-row"><span>${escapeHtml(t('calendar.reminder'))}</span>
        <select name="reminder"><option value="">None</option><option value="1d">1 day before</option><option value="3d">3 days before</option><option value="1w">1 week before</option></select></label>
      <label class="form-row check"><span>${escapeHtml(t('calendar.active'))}</span>
        <input type="checkbox" name="is_published" ${item?.is_published ? 'checked' : ''}></label>
    </div>`);
    openModal({
      title: isEdit ? t('calendar.edit') : t('calendar.new'),
      width: 560,
      body: form,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'save', label: t('common.save'), variant: 'btn-primary', onClick: async ({ close }) => {
          const data = {
            title: form.querySelector('[name=title]').value.trim(),
            event_date: form.querySelector('[name=event_date]').value ? new Date(form.querySelector('[name=event_date]').value).toISOString() : null,
            content: form.querySelector('[name=content]').value || null,
            reminder: form.querySelector('[name=reminder]').value || null,
            is_published: form.querySelector('[name=is_published]').checked,
            category: 'event',
            type: 'event'
          };
          if (!data.title) { toast(t('calendar.titleRequired'), 'error'); return; }
          let res;
          if (isEdit) res = await updateFlexible('content_items', item.id, data);
          else res = await insertFlexible('content_items', data, ['event_date', 'content', 'reminder', 'type']);
          if (!res.ok) { toast(res.error?.message, 'error'); return; }
          await logActivity({ action: isEdit ? 'calendar.update' : 'calendar.create', entityType: 'content_items', entityId: isEdit ? item.id : res.data?.id });
          toast(t('common.saved'), 'success');
          close();
          load();
        } }
      ]
    });
  }

  load();
  return root;
}
