// Memories Manager — chronological memories with media, categories, favorites.
// Reuses content_items (category='memory') to avoid duplicate tables.

import { el, escapeHtml, fmtDate, toast, setBusy, openModal, confirmDialog } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, errorState, emptyState, badge, dataTable } from '../components/ui.js';
import { select, insertFlexible, updateFlexible, remove } from '../core/api.js';
import { uploadFile, resolveUrl } from '../core/storage.js';
import { logActivity } from '../core/activity.js';

export function renderMemories() {
  const root = el(`<div class="page memories-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('memories.title'),
    subtitle: t('memories.subtitle'),
    actions: [
      { label: t('memories.new'), variant: 'btn-primary', onClick: () => openEditor() },
      { label: t('memories.refresh'), variant: 'btn-ghost', onClick: load }
    ]
  }));

  const host = el('<div class="card"></div>');
  root.appendChild(host);

  async function load() {
    host.innerHTML = '';
    host.appendChild(loadingState());
    let res = await select('content_items', {
      columns: '*', eq: { category: 'memory' }, order: 'created_at', ascending: false, limit: 300
    }).catch(() => ({ data: null }));
    let rows = res.data;
    if (!rows) {
      const r2 = await select('content_items', { columns: '*', order: 'created_at', ascending: false, limit: 300 });
      rows = (r2.data || []).filter(c => /memor|memory|ذكرى/i.test(`${c.type || ''}${c.category || ''}${c.title || ''}`));
    }
    if (!rows.length) {
      host.innerHTML = '';
      host.appendChild(emptyState({ title: t('memories.empty'), message: t('memories.emptyMsg'), actionLabel: t('memories.new'), onAction: () => openEditor() }));
      return;
    }
    host.innerHTML = '';
    host.appendChild(dataTable({
      columns: [
        { key: 'title', label: t('memories.title') },
        { key: 'memory_date', label: t('memories.date'), render: r => escapeHtml(r.memory_date ? fmtDate(r.memory_date, false) : '—') },
        { key: 'is_favorite', label: t('memories.favorite'), render: r => (r.is_favorite ? '★' : '☆') },
        { key: 'is_published', label: t('memories.status'), render: r => (r.is_published ? badge(t('memories.published'), 'emerald') : badge(t('memories.hidden'), 'amber')).outerHTML },
        { key: 'actions', label: '', render: r => `
          <div class="row-actions">
            <button class="icon-btn" data-view title="View">👁</button>
            <button class="icon-btn" data-edit title="Edit">✎</button>
            <button class="icon-btn" data-fav title="Favorite">${r.is_favorite ? '★' : '☆'}</button>
            <button class="icon-btn" data-toggle title="Toggle">${r.is_published ? '◌' : '●'}</button>
            <button class="icon-btn danger" data-del title="Delete">🗑</button>
          </div>` }
      ],
      rows
    }));

    host.querySelectorAll('[data-view]').forEach((btn, i) => btn.onclick = e => {
      e.stopPropagation();
      openModal({ title: rows[i].title, width: 560, body: `<div class="letter-view">${escapeHtml(rows[i].content || '')}</div>`, actions: [{ id: 'c', label: t('common.close'), variant: 'btn-ghost', onClick: ({ close }) => close() }] });
    });
    host.querySelectorAll('[data-edit]').forEach((btn, i) => btn.onclick = e => { e.stopPropagation(); openEditor(rows[i]); });
    host.querySelectorAll('[data-fav]').forEach((btn, i) => btn.onclick = async e => {
      e.stopPropagation();
      await updateFlexible('content_items', rows[i].id, { is_favorite: !rows[i].is_favorite });
      load();
    });
    host.querySelectorAll('[data-toggle]').forEach((btn, i) => btn.onclick = async e => {
      e.stopPropagation();
      await updateFlexible('content_items', rows[i].id, { is_published: !rows[i].is_published });
      await logActivity({ action: 'memory.toggle', entityType: 'content_items', entityId: rows[i].id });
      load();
    });
    host.querySelectorAll('[data-del]').forEach((btn, i) => btn.onclick = async e => {
      e.stopPropagation();
      const ok = await confirmDialog({ title: t('memories.delete'), message: t('memories.deleteConfirm') });
      if (!ok) return;
      await remove('content_items', rows[i].id);
      toast(t('memories.deleted'), 'success');
      load();
    });
  }

  function openEditor(item = null) {
    const isEdit = !!item;
    const form = el(`<div class="form-grid" style="--cols:1">
      <label class="form-row"><span>${escapeHtml(t('memories.title'))} <i>*</i></span>
        <input name="title" value="${escapeHtml(item?.title || '')}" required></label>
      <label class="form-row"><span>${escapeHtml(t('memories.date'))}</span>
        <input type="date" name="memory_date" value="${item?.memory_date ? String(item.memory_date).slice(0, 10) : ''}"></label>
      <label class="form-row"><span>${escapeHtml(t('memories.description'))}</span>
        <textarea name="content" rows="5">${escapeHtml(item?.content || '')}</textarea></label>
      <label class="form-row"><span>${escapeHtml(t('memories.imageUrl'))}</span>
        <input name="image_url" value="${escapeHtml(item?.image_url || '')}" placeholder="https://..."></label>
      <label class="form-row"><span>${escapeHtml(t('memories.category'))}</span>
        <input name="category" value="${escapeHtml(item?.category || 'memory')}" placeholder="memory, trip, anniversary"></label>
      <label class="form-row check"><span>${escapeHtml(t('memories.favorite'))}</span>
        <input type="checkbox" name="is_favorite" ${item?.is_favorite ? 'checked' : ''}></label>
      <label class="form-row check"><span>${escapeHtml(t('memories.published'))}</span>
        <input type="checkbox" name="is_published" ${item?.is_published ? 'checked' : ''}></label>
    </div>`);

    openModal({
      title: isEdit ? t('memories.edit') : t('memories.new'),
      width: 620,
      body: form,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'save', label: t('common.save'), variant: 'btn-primary', onClick: async ({ close }) => {
          const data = {
            title: form.querySelector('[name=title]').value.trim(),
            memory_date: form.querySelector('[name=memory_date]').value || null,
            content: form.querySelector('[name=content]').value || null,
            image_url: form.querySelector('[name=image_url]').value.trim() || null,
            category: form.querySelector('[name=category]').value.trim() || 'memory',
            is_favorite: form.querySelector('[name=is_favorite]').checked,
            is_published: form.querySelector('[name=is_published]').checked,
            type: 'memory'
          };
          if (!data.title) { toast(t('memories.titleRequired'), 'error'); return; }
          let res;
          if (isEdit) res = await updateFlexible('content_items', item.id, data);
          else res = await insertFlexible('content_items', data, ['memory_date', 'content', 'image_url', 'category', 'is_favorite', 'type']);
          if (!res.ok) { toast(res.error?.message, 'error'); return; }
          await logActivity({ action: isEdit ? 'memory.update' : 'memory.create', entityType: 'content_items', entityId: isEdit ? item.id : res.data?.id });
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
