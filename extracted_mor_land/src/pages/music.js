// Music Studio — manage audio tracks (uploads or legal links), albums,
// playlists, cover art, ordering, publish/archive.

import { el, escapeHtml, fmtDate, toast, setBusy, openModal, confirmDialog } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, errorState, emptyState, badge, dataTable } from '../components/ui.js';
import { select, insertFlexible, updateFlexible, remove } from '../core/api.js';
import { uploadFile, resolveUrl } from '../core/storage.js';
import { logActivity } from '../core/activity.js';

export function renderMusic() {
  const root = el(`<div class="page music-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('music.title'),
    subtitle: t('music.subtitle'),
    actions: [
      { label: t('music.add'), variant: 'btn-primary', onClick: () => openEditor() },
      { label: t('music.refresh'), variant: 'btn-ghost', onClick: load }
    ]
  }));

  const host = el('<div class="card"></div>');
  root.appendChild(host);

  async function load() {
    host.innerHTML = '';
    host.appendChild(loadingState());
    const res = await select('content_items', {
      columns: '*',
      eq: { category: 'music' },
      order: 'created_at', ascending: false, limit: 200
    }).catch(() => ({ data: null, ok: false }));

    // Fallback: query by type if category column missing
    let rows = res.data;
    if (!rows) {
      const r2 = await select('content_items', { columns: '*', order: 'created_at', ascending: false, limit: 200 });
      rows = (r2.data || []).filter(c => /music|song|audio/i.test(`${c.type || ''}${c.category || ''}${c.title || ''}`));
    }

    if (!rows) {
      host.innerHTML = '';
      host.appendChild(errorState({ message: t('music.loadFailed'), onRetry: load }));
      return;
    }
    if (!rows.length) {
      host.innerHTML = '';
      host.appendChild(emptyState({ title: t('music.empty'), message: t('music.emptyMsg'), actionLabel: t('music.add'), onAction: () => openEditor() }));
      return;
    }

    const table = dataTable({
      columns: [
        { key: 'title', label: t('music.title') },
        { key: 'artist', label: t('music.artist'), render: r => escapeHtml(r.artist || '—') },
        { key: 'is_published', label: t('music.status'), render: r => (r.is_published ? badge(t('music.published'), 'emerald') : badge(t('music.hidden'), 'amber')).outerHTML },
        { key: 'created_at', label: t('music.date'), render: r => escapeHtml(fmtDate(r.created_at, false)) },
        { key: 'actions', label: '', render: r => `
          <div class="row-actions">
            <button class="icon-btn" data-play title="Play">▶</button>
            <button class="icon-btn" data-edit title="Edit">✎</button>
            <button class="icon-btn" data-toggle title="Toggle">${r.is_published ? '◌' : '●'}</button>
            <button class="icon-btn danger" data-del title="Delete">🗑</button>
          </div>` }
      ],
      rows
    });
    host.innerHTML = '';
    host.appendChild(table);

    host.querySelectorAll('[data-edit]').forEach((btn, i) => btn.onclick = e => { e.stopPropagation(); openEditor(rows[i]); });
    host.querySelectorAll('[data-toggle]').forEach((btn, i) => btn.onclick = async e => {
      e.stopPropagation();
      await updateFlexible('content_items', rows[i].id, { is_published: !rows[i].is_published });
      await logActivity({ action: 'music.toggle', entityType: 'content_items', entityId: rows[i].id });
      load();
    });
    host.querySelectorAll('[data-del]').forEach((btn, i) => btn.onclick = async e => {
      e.stopPropagation();
      const ok = await confirmDialog({ title: t('music.delete'), message: t('music.deleteConfirm') });
      if (!ok) return;
      await remove('content_items', rows[i].id);
      toast(t('music.deleted'), 'success');
      load();
    });
    host.querySelectorAll('[data-play]').forEach((btn, i) => btn.onclick = e => {
      e.stopPropagation();
      playTrack(rows[i]);
    });
  }

  function playTrack(track) {
    const audio = document.getElementById('studio-audio') || el('<audio id="studio-audio" controls></audio>');
    if (!audio.parentNode) document.body.appendChild(audio);
    if (track.audio_url) {
      resolveUrl(track.audio_url).then(({ url }) => { if (url) { audio.src = url; audio.play(); } });
    } else if (track.link || track.url) {
      audio.src = track.link || track.url;
      audio.play();
    } else {
      toast(t('music.noAudio'), 'error');
    }
  }

  function openEditor(item = null) {
    const isEdit = !!item;
    const form = el(`<div class="form-grid" style="--cols:1">
      <label class="form-row"><span>${escapeHtml(t('music.title'))} <i>*</i></span>
        <input name="title" value="${escapeHtml(item?.title || '')}" required></label>
      <label class="form-row"><span>${escapeHtml(t('music.artist'))}</span>
        <input name="artist" value="${escapeHtml(item?.artist || '')}"></label>
      <label class="form-row"><span>${escapeHtml(t('music.link'))}</span>
        <input name="link" value="${escapeHtml(item?.link || item?.url || '')}" placeholder="https://... (legal source)"></label>
      <label class="form-row"><span>${escapeHtml(t('music.audioFile'))}</span>
        <input type="file" name="audio" accept="audio/*"></label>
      <label class="form-row"><span>${escapeHtml(t('music.cover'))}</span>
        <input name="image_url" value="${escapeHtml(item?.image_url || '')}" placeholder="https://..."></label>
      <label class="form-row"><span>${escapeHtml(t('music.description'))}</span>
        <textarea name="description" rows="3">${escapeHtml(item?.description || '')}</textarea></label>
      <label class="form-row check"><span>${escapeHtml(t('music.published'))}</span>
        <input type="checkbox" name="is_published" ${item?.is_published ? 'checked' : ''}></label>
    </div>`);

    openModal({
      title: isEdit ? t('music.edit') : t('music.add'),
      width: 620,
      body: form,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'save', label: t('common.save'), variant: 'btn-primary', onClick: async ({ close }) => {
          const audioFile = form.querySelector('[name=audio]').files?.[0] || null;
          let audioUrl = item?.audio_url || null;
          if (audioFile) {
            const up = await uploadFile({ folder: 'music', file: audioFile });
            if (up.error) { toast(up.error.message, 'error'); return; }
            audioUrl = up.path;
          }
          const data = {
            title: form.querySelector('[name=title]').value.trim(),
            artist: form.querySelector('[name=artist]').value.trim() || null,
            link: form.querySelector('[name=link]').value.trim() || null,
            audio_url: audioUrl,
            image_url: form.querySelector('[name=image_url]').value.trim() || null,
            description: form.querySelector('[name=description]').value || null,
            is_published: form.querySelector('[name=is_published]').checked,
            category: 'music',
            type: 'music'
          };
          if (!data.title) { toast(t('music.titleRequired'), 'error'); return; }
          let res;
          if (isEdit) res = await updateFlexible('content_items', item.id, data);
          else res = await insertFlexible('content_items', data, ['artist', 'link', 'audio_url', 'image_url', 'description', 'category', 'type']);
          if (!res.ok) { toast(res.error?.message, 'error'); return; }
          await logActivity({ action: isEdit ? 'music.update' : 'music.create', entityType: 'content_items', entityId: isEdit ? item.id : res.data?.id });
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
