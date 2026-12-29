// Video Studio — manage videos (uploads or legal links), covers, categories,
// ordering, publish/archive.

import { el, escapeHtml, fmtDate, toast, setBusy, openModal, confirmDialog } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, errorState, emptyState, badge, dataTable } from '../components/ui.js';
import { select, insertFlexible, updateFlexible, remove } from '../core/api.js';
import { uploadFile, resolveUrl } from '../core/storage.js';
import { logActivity } from '../core/activity.js';

export function renderVideo() {
  const root = el(`<div class="page video-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('video.title'),
    subtitle: t('video.subtitle'),
    actions: [
      { label: t('video.add'), variant: 'btn-primary', onClick: () => openEditor() },
      { label: t('video.refresh'), variant: 'btn-ghost', onClick: load }
    ]
  }));

  const host = el('<div class="card"></div>');
  root.appendChild(host);

  async function load() {
    host.innerHTML = '';
    host.appendChild(loadingState());
    let res = await select('content_items', {
      columns: '*', eq: { category: 'video' }, order: 'created_at', ascending: false, limit: 200
    }).catch(() => ({ data: null }));
    let rows = res.data;
    if (!rows) {
      const r2 = await select('content_items', { columns: '*', order: 'created_at', ascending: false, limit: 200 });
      rows = (r2.data || []).filter(c => /video|movie|film/i.test(`${c.type || ''}${c.category || ''}${c.title || ''}`));
    }
    if (!rows.length) {
      host.innerHTML = '';
      host.appendChild(emptyState({ title: t('video.empty'), message: t('video.emptyMsg'), actionLabel: t('video.add'), onAction: () => openEditor() }));
      return;
    }
    host.innerHTML = '';
    host.appendChild(dataTable({
      columns: [
        { key: 'title', label: t('video.title') },
        { key: 'category', label: t('video.category'), render: r => escapeHtml(r.category || '—') },
        { key: 'is_published', label: t('video.status'), render: r => (r.is_published ? badge(t('video.published'), 'emerald') : badge(t('video.hidden'), 'amber')).outerHTML },
        { key: 'created_at', label: t('video.date'), render: r => escapeHtml(fmtDate(r.created_at, false)) },
        { key: 'actions', label: '', render: r => `
          <div class="row-actions">
            <button class="icon-btn" data-play title="Play">▶</button>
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
      await logActivity({ action: 'video.toggle', entityType: 'content_items', entityId: rows[i].id });
      load();
    });
    host.querySelectorAll('[data-del]').forEach((btn, i) => btn.onclick = async e => {
      e.stopPropagation();
      const ok = await confirmDialog({ title: t('video.delete'), message: t('video.deleteConfirm') });
      if (!ok) return;
      await remove('content_items', rows[i].id);
      toast(t('video.deleted'), 'success');
      load();
    });
    host.querySelectorAll('[data-play]').forEach((btn, i) => btn.onclick = e => {
      e.stopPropagation();
      const v = rows[i];
      const video = document.getElementById('studio-video') || el('<video id="studio-video" controls style="position:fixed;inset:auto;bottom:16px;right:16px;width:320px;z-index:999;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.5)"></video>');
      if (!video.parentNode) document.body.appendChild(video);
      if (v.video_url) resolveUrl(v.video_url).then(({ url }) => { if (url) { video.src = url; video.play(); } });
      else if (v.link || v.url) { video.src = v.link || v.url; video.play(); }
      else toast(t('video.noVideo'), 'error');
    });
  }

  function openEditor(item = null) {
    const isEdit = !!item;
    const form = el(`<div class="form-grid" style="--cols:1">
      <label class="form-row"><span>${escapeHtml(t('video.title'))} <i>*</i></span>
        <input name="title" value="${escapeHtml(item?.title || '')}" required></label>
      <label class="form-row"><span>${escapeHtml(t('video.link'))}</span>
        <input name="link" value="${escapeHtml(item?.link || item?.url || '')}" placeholder="https://... (legal source)"></label>
      <label class="form-row"><span>${escapeHtml(t('video.file'))}</span>
        <input type="file" name="video" accept="video/*"></label>
      <label class="form-row"><span>${escapeHtml(t('video.cover'))}</span>
        <input name="image_url" value="${escapeHtml(item?.image_url || '')}" placeholder="https://..."></label>
      <label class="form-row"><span>${escapeHtml(t('video.category'))}</span>
        <input name="category" value="${escapeHtml(item?.category || '')}" placeholder="e.g. memories, promo"></label>
      <label class="form-row"><span>${escapeHtml(t('video.description'))}</span>
        <textarea name="description" rows="3">${escapeHtml(item?.description || '')}</textarea></label>
      <label class="form-row check"><span>${escapeHtml(t('video.published'))}</span>
        <input type="checkbox" name="is_published" ${item?.is_published ? 'checked' : ''}></label>
    </div>`);

    openModal({
      title: isEdit ? t('video.edit') : t('video.add'),
      width: 620,
      body: form,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'save', label: t('common.save'), variant: 'btn-primary', onClick: async ({ close }) => {
          const videoFile = form.querySelector('[name=video]').files?.[0] || null;
          let videoUrl = item?.video_url || null;
          if (videoFile) {
            const up = await uploadFile({ folder: 'video', file: videoFile });
            if (up.error) { toast(up.error.message, 'error'); return; }
            videoUrl = up.path;
          }
          const data = {
            title: form.querySelector('[name=title]').value.trim(),
            link: form.querySelector('[name=link]').value.trim() || null,
            video_url: videoUrl,
            image_url: form.querySelector('[name=image_url]').value.trim() || null,
            category: form.querySelector('[name=category]').value.trim() || 'video',
            description: form.querySelector('[name=description]').value || null,
            is_published: form.querySelector('[name=is_published]').checked,
            type: 'video'
          };
          if (!data.title) { toast(t('video.titleRequired'), 'error'); return; }
          let res;
          if (isEdit) res = await updateFlexible('content_items', item.id, data);
          else res = await insertFlexible('content_items', data, ['link', 'video_url', 'image_url', 'category', 'description', 'type']);
          if (!res.ok) { toast(res.error?.message, 'error'); return; }
          await logActivity({ action: isEdit ? 'video.update' : 'video.create', entityType: 'content_items', entityId: isEdit ? item.id : res.data?.id });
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
