// App Manager — manage the DMOR LAND app's content, settings, releases,
// and download links. Content uses destination='app' for dynamic updates.

import { el, escapeHtml, fmtDate, toast, openModal, confirmDialog } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, errorState, emptyState, badge, dataTable } from '../components/ui.js';
import { select, insertFlexible, updateFlexible, remove } from '../core/api.js';
import { logActivity } from '../core/activity.js';

export function renderAppManager() {
  const root = el(`<div class="page appmanager-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('appmanager.title'),
    subtitle: t('appmanager.subtitle'),
    actions: [
      { label: t('appmanager.newRelease'), variant: 'btn-primary', onClick: () => openReleaseEditor() },
      { label: t('appmanager.settings'), variant: 'btn-ghost', onClick: () => openSettings() },
      { label: t('appmanager.refresh'), variant: 'btn-ghost', onClick: load }
    ]
  }));

  const tabs = el(`<div class="tabs">
    <button data-tab="releases" class="active">${escapeHtml(t('appmanager.releases'))}</button>
    <button data-tab="content">${escapeHtml(t('appmanager.content'))}</button>
    <button data-tab="settings">${escapeHtml(t('appmanager.settings'))}</button>
  </div>`);
  root.appendChild(tabs);

  const host = el('<div class="card"></div>');
  root.appendChild(host);

  let activeTab = 'releases';

  async function load() {
    host.innerHTML = '';
    host.appendChild(loadingState());
    if (activeTab === 'releases') {
      const res = await select('app_releases', { columns: '*', order: 'created_at', ascending: false, limit: 100 });
      if (!res.ok) { host.innerHTML = ''; host.appendChild(errorState({ message: res.error?.message, onRetry: load })); return; }
      const rows = res.data || [];
      if (!rows.length) {
        host.innerHTML = '';
        host.appendChild(emptyState({ title: t('appmanager.noReleases'), message: t('appmanager.noReleasesMsg'), actionLabel: t('appmanager.newRelease'), onAction: () => openReleaseEditor() }));
        return;
      }
      host.innerHTML = '';
      host.appendChild(dataTable({
        columns: [
          { key: 'version', label: t('appmanager.version') },
          { key: 'version_code', label: t('appmanager.versionCode'), render: r => escapeHtml(r.version_code ?? '—') },
          { key: 'release_notes', label: t('appmanager.notes'), render: r => escapeHtml((r.release_notes || '').slice(0, 50)) },
          { key: 'created_at', label: t('appmanager.date'), render: r => escapeHtml(fmtDate(r.created_at, false)) },
          { key: 'actions', label: '', render: r => `
            <div class="row-actions">
              <button class="icon-btn" data-edit title="Edit">✎</button>
              <button class="icon-btn danger" data-del title="Delete">🗑</button>
            </div>` }
        ],
        rows
      }));
      host.querySelectorAll('[data-edit]').forEach((btn, i) => btn.onclick = e => { e.stopPropagation(); openReleaseEditor(rows[i]); });
      host.querySelectorAll('[data-del]').forEach((btn, i) => btn.onclick = async e => {
        e.stopPropagation();
        const ok = await confirmDialog({ title: t('appmanager.deleteRelease'), message: t('appmanager.deleteConfirm') });
        if (!ok) return;
        await remove('app_releases', rows[i].id);
        toast(t('appmanager.deleted'), 'success');
        load();
      });
    } else if (activeTab === 'content') {
      const res = await select('content_items', {
        columns: '*', or: 'destination.eq.app,destination.eq.both,destination.eq.app_website',
        order: 'created_at', ascending: false, limit: 200
      }).catch(() => ({ data: null }));
      const rows = res.data || [];
      if (!rows.length) {
        host.innerHTML = '';
        host.appendChild(emptyState({ title: t('appmanager.noContent'), message: t('appmanager.noContentMsg') }));
        return;
      }
      host.innerHTML = '';
      host.appendChild(dataTable({
        columns: [
          { key: 'title', label: t('content.title') },
          { key: 'destination', label: t('content.destination'), render: r => badge(r.destination || 'app', 'neutral').outerHTML },
          { key: 'is_published', label: t('appmanager.status'), render: r => (r.is_published ? badge(t('appmanager.live'), 'emerald') : badge(t('appmanager.draft'), 'amber')).outerHTML },
          { key: 'actions', label: '', render: r => `<button class="icon-btn" data-toggle>${r.is_published ? '◌' : '●'}</button>` }
        ],
        rows
      }));
      host.querySelectorAll('[data-toggle]').forEach((btn, i) => btn.onclick = async e => {
        e.stopPropagation();
        await updateFlexible('content_items', rows[i].id, { is_published: !rows[i].is_published });
        await logActivity({ action: 'app.contentToggle', entityType: 'content_items', entityId: rows[i].id });
        load();
      });
    } else {
      const res = await select('app_settings', { columns: '*' });
      const settings = {};
      (res.data || []).forEach(s => { settings[s.setting_key] = s.setting_value; });
      host.innerHTML = '';
      const form = el(`<div class="form-grid" style="--cols:1">
        <label class="form-row"><span>${escapeHtml(t('appmanager.appName'))}</span>
          <input name="app_name" value="${escapeHtml(settings.app_name || 'DMOR LAND')}"></label>
        <label class="form-row"><span>${escapeHtml(t('appmanager.androidLink'))}</span>
          <input name="android_url" value="${escapeHtml(settings.android_url || '')}" placeholder="https://..."></label>
        <label class="form-row"><span>${escapeHtml(t('appmanager.iosLink'))}</span>
          <input name="ios_url" value="${escapeHtml(settings.ios_url || '')}" placeholder="https://..."></label>
        <label class="form-row"><span>${escapeHtml(t('appmanager.maintenance'))}</span>
          <select name="maintenance"><option value="false">Off</option><option value="true" ${settings.maintenance === 'true' ? 'selected' : ''}>On</option></select></label>
        <button type="button" class="btn btn-primary" data-save>${escapeHtml(t('common.save'))}</button>
      </div>`);
      host.appendChild(form);
      form.querySelector('[data-save]').onclick = async () => {
        const entries = Object.fromEntries([...form.querySelectorAll('[name]')].map(i => [i.name, i.value]));
        for (const [k, v] of Object.entries(entries)) {
          const existing = res.data?.find(s => s.setting_key === k);
          if (existing) await updateFlexible('app_settings', existing.id, { setting_value: v });
          else await insertFlexible('app_settings', { setting_key: k, setting_value: v });
        }
        await logActivity({ action: 'app.settingsSave' });
        toast(t('common.saved'), 'success');
      };
    }
  }

  function openReleaseEditor(item = null) {
    const isEdit = !!item;
    const form = el(`<div class="form-grid" style="--cols:1">
      <label class="form-row"><span>${escapeHtml(t('appmanager.version'))} <i>*</i></span>
        <input name="version" value="${escapeHtml(item?.version || '')}" placeholder="1.0.0" required></label>
      <label class="form-row"><span>${escapeHtml(t('appmanager.versionCode'))}</span>
        <input type="number" name="version_code" value="${item?.version_code ?? ''}"></label>
      <label class="form-row"><span>${escapeHtml(t('appmanager.downloadUrl'))}</span>
        <input name="download_url" value="${escapeHtml(item?.download_url || '')}" placeholder="https://..."></label>
      <label class="form-row"><span>${escapeHtml(t('appmanager.notes'))}</span>
        <textarea name="release_notes" rows="4">${escapeHtml(item?.release_notes || '')}</textarea></label>
    </div>`);
    openModal({
      title: isEdit ? t('appmanager.editRelease') : t('appmanager.newRelease'),
      width: 560,
      body: form,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'save', label: t('common.save'), variant: 'btn-primary', onClick: async ({ close }) => {
          const data = {
            version: form.querySelector('[name=version]').value.trim(),
            version_code: form.querySelector('[name=version_code]').value ? Number(form.querySelector('[name=version_code]').value) : null,
            download_url: form.querySelector('[name=download_url]').value.trim() || null,
            release_notes: form.querySelector('[name=release_notes]').value || null
          };
          if (!data.version) { toast(t('appmanager.versionRequired'), 'error'); return; }
          let res;
          if (isEdit) res = await updateFlexible('app_releases', item.id, data);
          else res = await insertFlexible('app_releases', data, ['version_code', 'download_url', 'release_notes']);
          if (!res.ok) { toast(res.error?.message, 'error'); return; }
          await logActivity({ action: isEdit ? 'app.releaseUpdate' : 'app.releaseCreate', entityType: 'app_releases', entityId: isEdit ? item.id : res.data?.id });
          toast(t('common.saved'), 'success');
          close();
          load();
        } }
      ]
    });
  }

  function openSettings() {
    openModal({
      title: t('appmanager.settings'),
      width: 560,
      body: `<div class="form-grid" style="--cols:1">
        <label class="form-row"><span>${escapeHtml(t('appmanager.defaultLang'))}</span>
          <select name="lang"><option value="ar">العربية</option><option value="tr">Türkçe</option><option value="en">English</option></select></label>
        <label class="form-row"><span>${escapeHtml(t('appmanager.theme'))}</span>
          <select name="theme"><option value="dark">Dark</option><option value="light">Light</option></select></label>
      </div>`,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'save', label: t('common.save'), variant: 'btn-primary', onClick: async ({ close }) => {
          const kvs = { default_lang: document.querySelector('[name=lang]')?.value, theme: document.querySelector('[name=theme]')?.value };
          for (const [k, v] of Object.entries(kvs)) {
            const existing = (await select('app_settings', { eq: { setting_key: k }, maybeSingle: true })).data;
            if (existing) await updateFlexible('app_settings', existing.id, { setting_value: v });
            else await insertFlexible('app_settings', { setting_key: k, setting_value: v });
          }
          toast(t('common.saved'), 'success');
          close();
        } }
      ]
    });
  }

  tabs.forEach(tab => {
    tab.onclick = () => {
      tabs.forEach(x => x.classList.remove('active'));
      tab.classList.add('active');
      activeTab = tab.dataset.tab;
      load();
    };
  });

  load();
  return root;
}
