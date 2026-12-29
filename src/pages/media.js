// Media Studio — upload, preview, organize into folders/albums, and
// manage media assets. Backed by the private dmor-media bucket + media_assets.

import { el, escapeHtml, fmtBytes, fmtDate, toast, setBusy, openModal, confirmDialog, buildForm, readForm } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, errorState, emptyState, badge } from '../components/ui.js';
import { select, insertFlexible, updateFlexible, remove } from '../core/api.js';
import { uploadFile, deleteFiles, listFiles, resolveUrl, buildPath } from '../core/storage.js';
import { logActivity } from '../core/activity.js';
import { getUserId } from '../core/auth.js';

export function renderMedia() {
  const root = el(`<div class="page media-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('media.title'),
    subtitle: t('media.subtitle'),
    actions: [
      { label: t('media.upload'), variant: 'btn-primary', onClick: () => openUpload() },
      { label: t('media.newFolder'), variant: 'btn-ghost', onClick: () => openFolder() },
      { label: t('media.refresh'), variant: 'btn-ghost', onClick: load }
    ]
  }));

  const host = el('<div class="card"></div>');
  root.appendChild(host);

  let currentFolder = '';
  let assets = [];
  let storageFiles = [];

  async function load() {
    host.innerHTML = '';
    host.appendChild(loadingState());

    const [dbRes, fsRes] = await Promise.all([
      select('media_assets', { columns: '*', order: 'created_at', ascending: false, limit: 500 }),
      listFiles(currentFolder, { limit: 500 })
    ]);

    assets = dbRes.data || [];
    storageFiles = fsRes.data || [];

    if (!dbRes.ok && fsRes.error) {
      host.innerHTML = '';
      host.appendChild(errorState({ message: t('media.loadFailed'), onRetry: load }));
      return;
    }

    host.innerHTML = '';
    host.appendChild(renderToolbar());
    host.appendChild(renderGrid());
  }

  function renderToolbar() {
    const bar = el(`<div class="media-toolbar">
      <div class="breadcrumb">
        <button class="btn btn-ghost btn-sm" data-home>${escapeHtml(t('media.root'))}</button>
        ${currentFolder ? `<span class="crumb-sep">/</span><span>${escapeHtml(currentFolder)}</span>` : ''}
      </div>
      <div class="media-search"><input type="search" placeholder="${escapeHtml(t('media.search'))}"></div>
    </div>`);
    bar.querySelector('[data-home]').onclick = () => { currentFolder = ''; load(); };
    bar.querySelector('input').oninput = e => {
      const q = e.target.value.toLowerCase();
      const rows = storageFiles.filter(f => f.name.toLowerCase().includes(q));
      const grid = host.querySelector('.media-grid');
      if (grid) renderGridInto(grid, rows);
    };
    return bar;
  }

  function renderGrid() {
    const grid = el('<div class="media-grid"></div>');
    renderGridInto(grid, storageFiles);
    return grid;
  }

  function renderGridInto(grid, files) {
    grid.innerHTML = '';
    if (!files.length) {
      grid.appendChild(emptyState({ title: t('media.empty'), message: t('media.emptyMsg'), actionLabel: t('media.upload'), onAction: () => openUpload() }));
      return;
    }
    files.forEach(f => {
      const isDir = f.isFolder;
      const tile = el(`<div class="media-tile" data-path="${escapeHtml(f.path)}">
        <div class="media-thumb">
          ${isDir ? '<span class="media-dir">📁</span>' : `<img src="" alt="" data-src="${escapeHtml(f.path)}">`}
        </div>
        <div class="media-meta">
          <strong title="${escapeHtml(f.name)}">${escapeHtml(f.name)}</strong>
          <span>${isDir ? t('media.folder') : fmtBytes(f.size)}</span>
        </div>
        <div class="media-actions">
          <button class="icon-btn" data-rename title="Rename">✎</button>
          <button class="icon-btn danger" data-del title="Delete">🗑</button>
        </div>
      </div>`);
      if (isDir) {
        tile.onclick = () => { currentFolder = f.path; load(); };
      } else {
        const img = tile.querySelector('img');
        if (img) {
          resolveUrl(f.path).then(({ url }) => { if (url) img.src = url; });
          tile.onclick = () => openPreview(f);
        }
      }
      tile.querySelector('[data-rename]').onclick = e => { e.stopPropagation(); renameFile(f); };
      tile.querySelector('[data-del]').onclick = e => { e.stopPropagation(); deleteFile(f); };
      grid.appendChild(tile);
    });
  }

  async function openUpload() {
    const form = buildForm([
      { name: 'folder', label: t('media.folder'), type: 'text', value: currentFolder, placeholder: 'folder/subfolder' },
      { name: 'file', label: t('media.file'), type: 'file', required: true },
      { name: 'description', label: t('media.description'), type: 'textarea' },
      { name: 'tags', label: t('media.tags'), type: 'text', placeholder: 'tag1, tag2' }
    ], { columns: 1 });

    openModal({
      title: t('media.upload'),
      width: 560,
      body: form,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'up', label: t('media.upload'), variant: 'btn-primary', onClick: async ({ close }) => {
          const data = readForm(form);
          const file = data.file;
          if (!file) { toast(t('media.fileRequired'), 'error'); return; }
          const btn = document.querySelector('.modal-foot [data-act="up"]');
          setBusy(btn, true, '…');
          const folder = data.folder || currentFolder;
          const up = await uploadFile({ folder, file });
          setBusy(btn, false);
          if (up.error) { toast(up.error.message, 'error'); return; }
          const tagList = (data.tags || '').split(',').map(s => s.trim()).filter(Boolean);
          const ins = await insertFlexible('media_assets', {
            file_name: file.name,
            file_url: up.path,
            media_type: file.type,
            size_bytes: file.size,
            folder: folder || null,
            description: data.description || null,
            tags: tagList.length ? JSON.stringify(tagList) : null,
            uploaded_by: getUserId()
          }, ['tags', 'description', 'folder', 'size_bytes', 'media_type']);
          if (!ins.ok && !/RLS|permission|policy/i.test(ins.error?.message || '')) {
            // Non-fatal if DB insert blocked; the file is still uploaded.
            console.warn('media_assets insert skipped', ins.error?.message);
          }
          await logActivity({ action: 'media.upload', entityType: 'media_assets', details: { path: up.path } });
          toast(t('media.uploaded'), 'success');
          close();
          load();
        } }
      ]
    });
  }

  function openFolder() {
    openModal({
      title: t('media.newFolder'),
      width: 420,
      body: `<div class="form-grid" style="--cols:1">
        <label class="form-row"><span>${escapeHtml(t('media.folderName'))}</span>
          <input name="folder" placeholder="e.g. memories/2024"></label>
      </div>`,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'create', label: t('common.create'), variant: 'btn-primary', onClick: async ({ close }) => {
          const name = document.querySelector('[name=folder]')?.value.trim();
          if (!name) { toast(t('media.folderRequired'), 'error'); return; }
          const path = buildPath(currentFolder, name + '/.keep');
          const { error } = await import('../core/storage.js').then(m => m.ensureFolder(path));
          if (error) { toast(error.message, 'error'); return; }
          toast(t('media.folderCreated'), 'success');
          close();
          load();
        } }
      ]
    });
  }

  function renameFile(f) {
    openModal({
      title: t('media.rename'),
      width: 420,
      body: `<div class="form-grid" style="--cols:1">
        <label class="form-row"><span>${escapeHtml(t('media.fileName'))}</span>
          <input name="name" value="${escapeHtml(f.name)}"></label>
      </div>`,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'save', label: t('common.save'), variant: 'btn-primary', onClick: async ({ close }) => {
          const name = document.querySelector('[name=name]')?.value.trim();
          if (!name) { close(); return; }
          const oldPath = f.path;
          const newPath = buildPath(currentFolder, name);
          const { supabase } = await import('../supabase.js');
          const { error } = await supabase.storage.from('dmor-media').move(oldPath, newPath);
          if (error) { toast(error.message, 'error'); return; }
          await updateFlexible('media_assets', f.id, { file_name: name, file_url: newPath });
          toast(t('common.saved'), 'success');
          close();
          load();
        } }
      ]
    });
  }

  async function deleteFile(f) {
    const ok = await confirmDialog({ title: t('media.delete'), message: t('media.deleteConfirm') });
    if (!ok) return;
    await deleteFiles([f.path]);
    const asset = assets.find(a => a.file_url === f.path || a.file_name === f.name);
    if (asset) await remove('media_assets', asset.id);
    await logActivity({ action: 'media.delete', entityType: 'media_assets', details: { path: f.path } });
    toast(t('media.deleted'), 'success');
    load();
  }

  function openPreview(f) {
    openModal({
      title: f.name,
      width: 720,
      body: `<div class="media-preview"><img src="" alt="" data-src="${escapeHtml(f.path)}"></div>
        <div class="media-preview-meta">
          <p>${fmtBytes(f.size)} · ${fmtDate(f.createdAt)}</p>
          <p class="media-preview-path">${escapeHtml(f.path)}</p>
        </div>`,
      actions: [
        { id: 'close', label: t('common.close'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'copy', label: t('media.copyUrl'), variant: 'btn-ghost', onClick: async ({ close }) => {
          const { url } = await resolveUrl(f.path, 3600);
          if (url) { navigator.clipboard?.writeText(url); toast(t('media.copied'), 'success'); }
        } }
      ],
      onMount: ({ body }) => {
        const img = body.querySelector('img');
        if (img) resolveUrl(f.path).then(({ url }) => { if (url) img.src = url; });
      }
    });
  }

  load();
  return root;
}
