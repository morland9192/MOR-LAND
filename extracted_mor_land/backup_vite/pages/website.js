// Website Manager — manage the official site: sections, texts, images,
// colors/fonts (site_settings), and the app download page.

import { el, escapeHtml, toast, openModal, confirmDialog } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, errorState, emptyState, badge, dataTable } from '../components/ui.js';
import { select, insertFlexible, updateFlexible, remove } from '../core/api.js';
import { logActivity } from '../core/activity.js';

export function renderWebsite() {
  const root = el(`<div class="page website-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('website.title'),
    subtitle: t('website.subtitle'),
    actions: [
      { label: t('website.newSection'), variant: 'btn-primary', onClick: () => openSectionEditor() },
      { label: t('website.settings'), variant: 'btn-ghost', onClick: () => openSettings() },
      { label: t('website.refresh'), variant: 'btn-ghost', onClick: load }
    ]
  }));

  const tabs = el(`<div class="tabs">
    <button data-tab="sections" class="active">${escapeHtml(t('website.sections'))}</button>
    <button data-tab="content">${escapeHtml(t('website.content'))}</button>
    <button data-tab="download">${escapeHtml(t('website.download'))}</button>
  </div>`);
  root.appendChild(tabs);

  const host = el('<div class="card"></div>');
  root.appendChild(host);

  let activeTab = 'sections';

  async function load() {
    host.innerHTML = '';
    host.appendChild(loadingState());
    if (activeTab === 'sections') {
      const res = await select('content_sections', { columns: '*', order: 'sort_order', ascending: true, limit: 100 });
      if (!res.ok) { host.innerHTML = ''; host.appendChild(errorState({ message: res.error?.message, onRetry: load })); return; }
      const rows = res.data || [];
      if (!rows.length) {
        host.innerHTML = '';
        host.appendChild(emptyState({ title: t('website.noSections'), message: t('website.noSectionsMsg'), actionLabel: t('website.newSection'), onAction: () => openSectionEditor() }));
        return;
      }
      host.innerHTML = '';
      host.appendChild(dataTable({
        columns: [
          { key: 'title', label: t('website.sectionTitle') },
          { key: 'sort_order', label: t('website.order') },
          { key: 'is_published', label: t('website.status'), render: r => (r.is_published ? badge(t('website.visible'), 'emerald') : badge(t('website.hidden'), 'amber')).outerHTML },
          { key: 'actions', label: '', render: r => `
            <div class="row-actions">
              <button class="icon-btn" data-edit title="Edit">✎</button>
              <button class="icon-btn" data-toggle title="Toggle">${r.is_published ? '◌' : '●'}</button>
              <button class="icon-btn danger" data-del title="Delete">🗑</button>
            </div>` }
        ],
        rows
      }));
      host.querySelectorAll('[data-edit]').forEach((btn, i) => btn.onclick = e => { e.stopPropagation(); openSectionEditor(rows[i]); });
      host.querySelectorAll('[data-toggle]').forEach((btn, i) => btn.onclick = async e => {
        e.stopPropagation();
        await updateFlexible('content_sections', rows[i].id, { is_published: !rows[i].is_published });
        await logActivity({ action: 'website.sectionToggle', entityType: 'content_sections', entityId: rows[i].id });
        load();
      });
      host.querySelectorAll('[data-del]').forEach((btn, i) => btn.onclick = async e => {
        e.stopPropagation();
        const ok = await confirmDialog({ title: t('website.deleteSection'), message: t('website.deleteConfirm') });
        if (!ok) return;
        await remove('content_sections', rows[i].id);
        toast(t('website.deleted'), 'success');
        load();
      });
    } else if (activeTab === 'content') {
      const res = await select('content_items', {
        columns: '*', or: 'destination.eq.website,destination.eq.both,destination.eq.app_website',
        order: 'created_at', ascending: false, limit: 100
      }).catch(() => ({ data: null }));
      const rows = res.data || [];
      if (!rows.length) {
        host.innerHTML = '';
        host.appendChild(emptyState({ title: t('website.noContent'), message: t('website.noContentMsg') }));
        return;
      }
      host.innerHTML = '';
      host.appendChild(dataTable({
        columns: [
          { key: 'title', label: t('content.title') },
          { key: 'destination', label: t('content.destination'), render: r => badge(r.destination || 'website', 'neutral').outerHTML },
          { key: 'is_published', label: t('website.status'), render: r => (r.is_published ? badge(t('website.visible'), 'emerald') : badge(t('website.hidden'), 'amber')).outerHTML },
          { key: 'actions', label: '', render: r => `<button class="icon-btn" data-toggle>${r.is_published ? '◌' : '●'}</button>` }
        ],
        rows
      }));
      host.querySelectorAll('[data-toggle]').forEach((btn, i) => btn.onclick = async e => {
        e.stopPropagation();
        await updateFlexible('content_items', rows[i].id, { is_published: !rows[i].is_published });
        load();
      });
    } else {
      // Download page settings
      const res = await select('site_settings', { columns: '*' });
      const settings = {};
      (res.data || []).forEach(s => { settings[s.setting_key] = s.setting_value; });
      host.innerHTML = '';
      const form = el(`<div class="form-grid" style="--cols:1">
        <label class="form-row"><span>${escapeHtml(t('website.appName'))}</span>
          <input name="app_name" value="${escapeHtml(settings.app_name || 'DMOR LAND')}"></label>
        <label class="form-row"><span>${escapeHtml(t('website.androidLink'))}</span>
          <input name="android_url" value="${escapeHtml(settings.android_url || '')}" placeholder="https://..."></label>
        <label class="form-row"><span>${escapeHtml(t('website.iosLink'))}</span>
          <input name="ios_url" value="${escapeHtml(settings.ios_url || '')}" placeholder="https://..."></label>
        <label class="form-row"><span>${escapeHtml(t('website.version'))}</span>
          <input name="app_version" value="${escapeHtml(settings.app_version || '1.0.0')}"></label>
        <button type="button" class="btn btn-primary" data-save>${escapeHtml(t('common.save'))}</button>
      </div>`);
      host.appendChild(form);
      form.querySelector('[data-save]').onclick = async () => {
        const entries = Object.fromEntries([...form.querySelectorAll('[name]')].map(i => [i.name, i.value]));
        for (const [k, v] of Object.entries(entries)) {
          const existing = res.data?.find(s => s.setting_key === k);
          if (existing) await updateFlexible('site_settings', existing.id, { setting_value: v });
          else await insertFlexible('site_settings', { setting_key: k, setting_value: v });
        }
        await logActivity({ action: 'website.settingsSave' });
        toast(t('common.saved'), 'success');
      };
    }
  }

  function openSectionEditor(item = null) {
    const isEdit = !!item;
    const form = el(`<div class="form-grid" style="--cols:1">
      <label class="form-row"><span>${escapeHtml(t('website.sectionTitle'))} <i>*</i></span>
        <input name="title" value="${escapeHtml(item?.title || '')}" required></label>
      <label class="form-row"><span>${escapeHtml(t('website.description'))}</span>
        <textarea name="description" rows="3">${escapeHtml(item?.description || '')}</textarea></label>
      <label class="form-row"><span>${escapeHtml(t('website.order'))}</span>
        <input type="number" name="sort_order" value="${item?.sort_order ?? 0}"></label>
      <label class="form-row"><span>${escapeHtml(t('website.icon'))}</span>
        <input name="icon" value="${escapeHtml(item?.icon || '')}"></label>
      <label class="form-row check"><span>${escapeHtml(t('website.visible'))}</span>
        <input type="checkbox" name="is_published" ${item?.is_published ? 'checked' : ''}></label>
    </div>`);
    openModal({
      title: isEdit ? t('website.editSection') : t('website.newSection'),
      width: 560,
      body: form,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'save', label: t('common.save'), variant: 'btn-primary', onClick: async ({ close }) => {
          const data = {
            title: form.querySelector('[name=title]').value.trim(),
            description: form.querySelector('[name=description]').value || null,
            sort_order: Number(form.querySelector('[name=sort_order]').value) || 0,
            icon: form.querySelector('[name=icon]').value.trim() || null,
            is_published: form.querySelector('[name=is_published]').checked
          };
          if (!data.title) { toast(t('website.titleRequired'), 'error'); return; }
          let res;
          if (isEdit) res = await updateFlexible('content_sections', item.id, data);
          else res = await insertFlexible('content_sections', data, ['description', 'icon']);
          if (!res.ok) { toast(res.error?.message, 'error'); return; }
          await logActivity({ action: isEdit ? 'website.sectionUpdate' : 'website.sectionCreate', entityType: 'content_sections', entityId: isEdit ? item.id : res.data?.id });
          toast(t('common.saved'), 'success');
          close();
          load();
        } }
      ]
    });
  }

  function openSettings() {
    openModal({
      title: t('website.settings'),
      width: 560,
      body: `<div class="form-grid" style="--cols:1">
        <label class="form-row"><span>${escapeHtml(t('website.primaryColor'))}</span><input type="color" name="primary" value="#0f9d6e"></label>
        <label class="form-row"><span>${escapeHtml(t('website.font'))}</span><input name="font" placeholder="Alexandria"></label>
        <label class="form-row"><span>${escapeHtml(t('website.heroText'))}</span><textarea name="hero" rows="3"></textarea></label>
      </div>`,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'save', label: t('common.save'), variant: 'btn-primary', onClick: async ({ close }) => {
          const kvs = {
            site_primary_color: document.querySelector('[name=primary]')?.value,
            site_font: document.querySelector('[name=font]')?.value,
            site_hero: document.querySelector('[name=hero]')?.value
          };
          for (const [k, v] of Object.entries(kvs)) {
            if (!v) continue;
            const existing = (await select('site_settings', { eq: { setting_key: k }, maybeSingle: true })).data;
            if (existing) await updateFlexible('site_settings', existing.id, { setting_value: v });
            else await insertFlexible('site_settings', { setting_key: k, setting_value: v });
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
