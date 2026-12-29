// Storage Manager — files, used space, folders, types, large files,
// orphaned files, and deletion management.

import { el, escapeHtml, fmtBytes, fmtNumber, toast, confirmDialog } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, errorState, emptyState, badge, dataTable } from '../components/ui.js';
import { select } from '../core/api.js';
import { listFiles, deleteFiles, classifyMime } from '../core/storage.js';
import { logActivity } from '../core/activity.js';

export function renderStorage() {
  const root = el(`<div class="page storage-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('storage.title'),
    subtitle: t('storage.subtitle'),
    actions: [
      { label: t('storage.refresh'), variant: 'btn-ghost', onClick: load },
      { label: t('storage.cleanup'), variant: 'btn-ghost', onClick: cleanup }
    ]
  }));

  const summary = el('<div class="stats-grid"></div>');
  root.appendChild(summary);
  const host = el('<div class="card"></div>');
  root.appendChild(host);

  let allFiles = [];
  let assets = [];

  async function load() {
    host.innerHTML = '';
    host.appendChild(loadingState());
    const [fsRes, dbRes] = await Promise.all([
      listFiles('', { limit: 1000 }),
      select('media_assets', { columns: '*', limit: 500 })
    ]);
    allFiles = fsRes.data || [];
    assets = dbRes.data || [];

    if (fsRes.error && !fsRes.error.message?.includes('bucket')) {
      host.innerHTML = '';
      host.appendChild(errorState({ message: fsRes.error.message, onRetry: load }));
      return;
    }

    const totalBytes = allFiles.reduce((a, f) => a + (f.size || 0), 0);
    const byType = {};
    allFiles.forEach(f => {
      const type = f.isFolder ? 'folder' : classifyMime(f.mimeType);
      byType[type] = (byType[type] || 0) + 1;
    });
    const large = allFiles.filter(f => !f.isFolder && f.size > 20 * 1024 * 1024);
    const orphaned = allFiles.filter(f => !f.isFolder && !assets.some(a => a.file_url === f.path || a.file_name === f.name));

    summary.innerHTML = '';
    const cards = [
      { label: t('storage.totalFiles'), value: fmtNumber(allFiles.length), icon: '▧' },
      { label: t('storage.used'), value: fmtBytes(totalBytes), icon: '▦' },
      { label: t('storage.large'), value: fmtNumber(large.length), icon: '▥' },
      { label: t('storage.orphaned'), value: fmtNumber(orphaned.length), icon: '▤' }
    ];
    cards.forEach(c => {
      summary.appendChild(el(`<div class="stat-card tone-default"><div class="stat-icon">${c.icon}</div><div class="stat-body"><div class="stat-value">${c.value}</div><div class="stat-label">${c.label}</div></div></div>`));
    });

    host.innerHTML = '';
    if (!allFiles.length) {
      host.appendChild(emptyState({ title: t('storage.empty'), message: t('storage.emptyMsg') }));
      return;
    }

    const tabs = el(`<div class="tabs">
      <button data-tab="all" class="active">${escapeHtml(t('storage.all'))}</button>
      <button data-tab="large">${escapeHtml(t('storage.large'))}</button>
      <button data-tab="orphan">${escapeHtml(t('storage.orphaned'))}</button>
    </div>`);
    host.appendChild(tabs);

    const tableHost = el('<div></div>');
    host.appendChild(tableHost);

    const renderTable = (rows) => {
      tableHost.innerHTML = '';
      if (!rows.length) { tableHost.appendChild(emptyState({ title: t('storage.empty') })); return; }
      tableHost.appendChild(dataTable({
        columns: [
          { key: 'name', label: t('storage.file'), render: r => `<strong>${escapeHtml(r.name)}</strong>` },
          { key: 'mimeType', label: t('storage.type'), render: r => badge(r.isFolder ? t('storage.folder') : (classifyMime(r.mimeType) || 'other'), 'neutral').outerHTML },
          { key: 'size', label: t('storage.size'), render: r => escapeHtml(r.isFolder ? '—' : fmtBytes(r.size)) },
          { key: 'path', label: t('storage.path'), render: r => `<span class="mono">${escapeHtml(r.path)}</span>` },
          { key: 'actions', label: '', render: r => `<button class="icon-btn danger" data-del>🗑</button>` }
        ],
        rows
      }));
      tableHost.querySelectorAll('[data-del]').forEach((btn, i) => btn.onclick = async e => {
        e.stopPropagation();
        const ok = await confirmDialog({ title: t('storage.delete'), message: t('storage.deleteConfirm') });
        if (!ok) return;
        await deleteFiles([rows[i].path]);
        await logActivity({ action: 'storage.delete', details: { path: rows[i].path } });
        toast(t('storage.deleted'), 'success');
        load();
      });
    };

    tabs.forEach(tab => {
      tab.onclick = () => {
        tabs.forEach(x => x.classList.remove('active'));
        tab.classList.add('active');
        if (tab.dataset.tab === 'large') renderTable(large);
        else if (tab.dataset.tab === 'orphan') renderTable(orphaned);
        else renderTable(allFiles);
      };
    });
    renderTable(allFiles);
  }

  async function cleanup() {
    const ok = await confirmDialog({ title: t('storage.cleanup'), message: t('storage.cleanupConfirm') });
    if (!ok) return;
    const orphaned = allFiles.filter(f => !f.isFolder && !assets.some(a => a.file_url === f.path || a.file_name === f.name));
    if (!orphaned.length) { toast(t('storage.nothingToClean'), 'success'); return; }
    await deleteFiles(orphaned.map(f => f.path));
    await logActivity({ action: 'storage.cleanup', details: { count: orphaned.length } });
    toast(t('storage.cleaned'), 'success');
    load();
  }

  load();
  return root;
}
