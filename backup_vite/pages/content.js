// Content Manager — unified content CRUD with publish targets
// (Admin Only / App / Website / App+Website), scheduling, and archiving.

import { el, escapeHtml, fmtDate, toast, setBusy, openModal, confirmDialog } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, errorState, emptyState, badge, dataTable } from '../components/ui.js';
import { select, insertFlexible, updateFlexible, remove } from '../core/api.js';
import { logActivity } from '../core/activity.js';

const DESTINATIONS = [
  { value: 'admin', label: 'Admin Only' },
  { value: 'app', label: 'App' },
  { value: 'website', label: 'Website' },
  { value: 'both', label: 'App + Website' },
  { value: 'app_website', label: 'App + Website' }
];

export function renderContent() {
  const root = el(`<div class="page content-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('content.title'),
    subtitle: t('content.subtitle'),
    actions: [
      { label: t('content.new'), variant: 'btn-primary', onClick: () => openEditor() },
      { label: t('content.refresh'), variant: 'btn-ghost', onClick: load }
    ]
  }));

  const host = el('<div class="card"></div>');
  root.appendChild(host);

  async function load() {
    host.innerHTML = '';
    host.appendChild(loadingState());
    const res = await select('content_items', {
      columns: '*',
      order: 'created_at', ascending: false, limit: 200
    });
    if (!res.ok) {
      host.innerHTML = '';
      host.appendChild(errorState({ message: res.error?.message, onRetry: load }));
      return;
    }
    const rows = res.data || [];
    if (!rows.length) {
      host.innerHTML = '';
      host.appendChild(emptyState({ title: t('content.empty'), message: t('content.emptyMsg'), actionLabel: t('content.new'), onAction: () => openEditor() }));
      return;
    }
    const table = dataTable({
      columns: [
        { key: 'title', label: t('content.title') },
        { key: 'destination', label: t('content.destination'), render: r => badge(destLabel(r.destination), 'neutral').outerHTML },
        { key: 'is_published', label: t('content.status'), render: r => (r.is_published ? badge(t('content.published'), 'emerald') : badge(t('content.draft'), 'amber')).outerHTML },
        { key: 'created_at', label: t('content.date'), render: r => escapeHtml(fmtDate(r.created_at, false)) },
        { key: 'actions', label: '', render: r => `
          <div class="row-actions">
            <button class="icon-btn" data-edit title="Edit">✎</button>
            <button class="icon-btn" data-toggle title="Toggle">${r.is_published ? '◌' : '●'}</button>
            <button class="icon-btn danger" data-del title="Delete">🗑</button>
          </div>` }
      ],
      rows,
      empty: { title: t('content.empty') }
    });
    host.innerHTML = '';
    host.appendChild(table);

    host.querySelectorAll('[data-edit]').forEach((btn, i) => {
      btn.onclick = e => { e.stopPropagation(); openEditor(rows[i]); };
    });
    host.querySelectorAll('[data-toggle]').forEach((btn, i) => {
      btn.onclick = async e => {
        e.stopPropagation();
        await updateFlexible('content_items', rows[i].id, { is_published: !rows[i].is_published });
        await logActivity({ action: 'content.toggle', entityType: 'content_items', entityId: rows[i].id });
        load();
      };
    });
    host.querySelectorAll('[data-del]').forEach((btn, i) => {
      btn.onclick = async e => {
        e.stopPropagation();
        const ok = await confirmDialog({ title: t('content.delete'), message: t('content.deleteConfirm') });
        if (!ok) return;
        await remove('content_items', rows[i].id);
        await logActivity({ action: 'content.delete', entityType: 'content_items', entityId: rows[i].id });
        toast(t('content.deleted'), 'success');
        load();
      };
    });
  }

  function destLabel(d) {
    const found = DESTINATIONS.find(x => x.value === d);
    return found ? found.label : (d || t('content.destination'));
  }

  function openEditor(item = null) {
    const isEdit = !!item;
    const form = el(`<div class="form-grid" style="--cols:1">
      <label class="form-row"><span>${escapeHtml(t('content.title'))} <i>*</i></span>
        <input name="title" value="${escapeHtml(item?.title || '')}" required></label>
      <label class="form-row"><span>${escapeHtml(t('content.body'))}</span>
        <textarea name="content" rows="6">${escapeHtml(item?.content || '')}</textarea></label>
      <label class="form-row"><span>${escapeHtml(t('content.imageUrl'))}</span>
        <input name="image_url" value="${escapeHtml(item?.image_url || '')}" placeholder="https://..."></label>
      <label class="form-row"><span>${escapeHtml(t('content.destination'))}</span>
        <select name="destination">
          ${DESTINATIONS.map(d => `<option value="${d.value}" ${item?.destination === d.value ? 'selected' : ''}>${d.label}</option>`).join('')}
        </select></label>
      <label class="form-row check"><span>${escapeHtml(t('content.published'))}</span>
        <input type="checkbox" name="is_published" ${item?.is_published ? 'checked' : ''}></label>
    </div>`);

    openModal({
      title: isEdit ? t('content.edit') : t('content.new'),
      width: 620,
      body: form,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'save', label: t('common.save'), variant: 'btn-primary', onClick: async ({ close }) => {
          const data = {
            title: form.querySelector('[name=title]').value.trim(),
            content: form.querySelector('[name=content]').value,
            image_url: form.querySelector('[name=image_url]').value.trim() || null,
            destination: form.querySelector('[name=destination]').value,
            is_published: form.querySelector('[name=is_published]').checked
          };
          if (!data.title) { toast(t('content.titleRequired'), 'error'); return; }
          let res;
          if (isEdit) res = await updateFlexible('content_items', item.id, data);
          else res = await insertFlexible('content_items', data, ['image_url']);
          if (!res.ok) { toast(res.error?.message, 'error'); return; }
          await logActivity({ action: isEdit ? 'content.update' : 'content.create', entityType: 'content_items', entityId: isEdit ? item.id : res.data?.id, details: { title: data.title } });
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
