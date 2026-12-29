// Surprise Studio — create surprises (title, description, message, media,
// reveal time) that appear in the app without an APK update.

import { el, escapeHtml, fmtDate, toast, setBusy, openModal, confirmDialog } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, errorState, emptyState, badge, dataTable } from '../components/ui.js';
import { select, insertFlexible, updateFlexible, remove } from '../core/api.js';
import { uploadFile, resolveUrl } from '../core/storage.js';
import { logActivity } from '../core/activity.js';

export function renderSurprise() {
  const root = el(`<div class="page surprise-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('surprise.title'),
    subtitle: t('surprise.subtitle'),
    actions: [
      { label: t('surprise.new'), variant: 'btn-primary', onClick: () => openEditor() },
      { label: t('surprise.refresh'), variant: 'btn-ghost', onClick: load }
    ]
  }));

  const host = el('<div class="card"></div>');
  root.appendChild(host);

  async function load() {
    host.innerHTML = '';
    host.appendChild(loadingState());
    const res = await select('surprises', {
      columns: '*', order: 'created_at', ascending: false, limit: 200
    });
    if (!res.ok) {
      host.innerHTML = '';
      host.appendChild(errorState({ message: res.error?.message, onRetry: load }));
      return;
    }
    const rows = res.data || [];
    if (!rows.length) {
      host.innerHTML = '';
      host.appendChild(emptyState({ title: t('surprise.empty'), message: t('surprise.emptyMsg'), actionLabel: t('surprise.new'), onAction: () => openEditor() }));
      return;
    }
    host.innerHTML = '';
    host.appendChild(dataTable({
      columns: [
        { key: 'title', label: t('surprise.title') },
        { key: 'scheduled_at', label: t('surprise.reveal'), render: r => escapeHtml(r.scheduled_at ? fmtDate(r.scheduled_at) : '—') },
        { key: 'is_published', label: t('surprise.status'), render: r => (r.is_published ? badge(t('surprise.published'), 'emerald') : badge(t('surprise.hidden'), 'amber')).outerHTML },
        { key: 'actions', label: '', render: r => `
          <div class="row-actions">
            <button class="icon-btn" data-view title="Preview">👁</button>
            <button class="icon-btn" data-edit title="Edit">✎</button>
            <button class="icon-btn" data-toggle title="Toggle">${r.is_published ? '◌' : '●'}</button>
            <button class="icon-btn danger" data-del title="Delete">🗑</button>
          </div>` }
      ],
      rows
    }));

    host.querySelectorAll('[data-view]').forEach((btn, i) => btn.onclick = e => {
      e.stopPropagation();
      preview(rows[i]);
    });
    host.querySelectorAll('[data-edit]').forEach((btn, i) => btn.onclick = e => { e.stopPropagation(); openEditor(rows[i]); });
    host.querySelectorAll('[data-toggle]').forEach((btn, i) => btn.onclick = async e => {
      e.stopPropagation();
      await updateFlexible('surprises', rows[i].id, { is_published: !rows[i].is_published });
      await logActivity({ action: 'surprise.toggle', entityType: 'surprises', entityId: rows[i].id });
      load();
    });
    host.querySelectorAll('[data-del]').forEach((btn, i) => btn.onclick = async e => {
      e.stopPropagation();
      const ok = await confirmDialog({ title: t('surprise.delete'), message: t('surprise.deleteConfirm') });
      if (!ok) return;
      await remove('surprises', rows[i].id);
      toast(t('surprise.deleted'), 'success');
      load();
    });
  }

  function preview(item) {
    const m = openModal({
      title: item.title,
      width: 620,
      body: `<div class="surprise-preview">
        ${item.image_url ? `<div class="surprise-img"><img src="" data-src="${escapeHtml(item.image_url)}"></div>` : ''}
        <p>${escapeHtml(item.description || '')}</p>
        ${item.message ? `<blockquote>${escapeHtml(item.message)}</blockquote>` : ''}
        ${item.scheduled_at ? `<p class="surprise-time">${escapeHtml(t('surprise.reveal'))}: ${escapeHtml(fmtDate(item.scheduled_at))}</p>` : ''}
      </div>`,
      actions: [{ id: 'close', label: t('common.close'), variant: 'btn-ghost', onClick: ({ close }) => close() }],
      onMount: ({ body }) => {
        const img = body.querySelector('img');
        if (img) resolveUrl(item.image_url).then(({ url }) => { if (url) img.src = url; });
      }
    });
  }

  function openEditor(item = null) {
    const isEdit = !!item;
    const form = el(`<div class="form-grid" style="--cols:1">
      <label class="form-row"><span>${escapeHtml(t('surprise.title'))} <i>*</i></span>
        <input name="title" value="${escapeHtml(item?.title || '')}" required></label>
      <label class="form-row"><span>${escapeHtml(t('surprise.description'))}</span>
        <textarea name="description" rows="3">${escapeHtml(item?.description || '')}</textarea></label>
      <label class="form-row"><span>${escapeHtml(t('surprise.message'))}</span>
        <textarea name="message" rows="4">${escapeHtml(item?.message || '')}</textarea></label>
      <label class="form-row"><span>${escapeHtml(t('surprise.imageUrl'))}</span>
        <input name="image_url" value="${escapeHtml(item?.image_url || '')}" placeholder="https://..."></label>
      <label class="form-row"><span>${escapeHtml(t('surprise.reveal'))}</span>
        <input type="datetime-local" name="scheduled_at" value="${item?.scheduled_at ? new Date(item.scheduled_at).toISOString().slice(0, 16) : ''}"></label>
      <label class="form-row check"><span>${escapeHtml(t('surprise.published'))}</span>
        <input type="checkbox" name="is_published" ${item?.is_published ? 'checked' : ''}></label>
    </div>`);

    openModal({
      title: isEdit ? t('surprise.edit') : t('surprise.new'),
      width: 620,
      body: form,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'save', label: t('common.save'), variant: 'btn-primary', onClick: async ({ close }) => {
          const data = {
            title: form.querySelector('[name=title]').value.trim(),
            description: form.querySelector('[name=description]').value || null,
            message: form.querySelector('[name=message]').value || null,
            image_url: form.querySelector('[name=image_url]').value.trim() || null,
            scheduled_at: form.querySelector('[name=scheduled_at]').value ? new Date(form.querySelector('[name=scheduled_at]').value).toISOString() : null,
            is_published: form.querySelector('[name=is_published]').checked
          };
          if (!data.title) { toast(t('surprise.titleRequired'), 'error'); return; }
          let res;
          if (isEdit) res = await updateFlexible('surprises', item.id, data);
          else res = await insertFlexible('surprises', data, ['message', 'image_url', 'scheduled_at']);
          if (!res.ok) { toast(res.error?.message, 'error'); return; }
          await logActivity({ action: isEdit ? 'surprise.update' : 'surprise.create', entityType: 'surprises', entityId: isEdit ? item.id : res.data?.id });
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
