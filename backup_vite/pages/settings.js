// Settings — language, theme, account, and app/website/notification/storage/system.

import { el, escapeHtml, toast, setBusy } from '../core/dom.js';
import { t, getLang, setLang } from '../core/i18n.js';
import { sectionHeader, card, loadingState } from '../components/ui.js';
import { getProfile } from '../core/auth.js';
import { updatePassword } from '../core/auth.js';
import { select, insertFlexible, updateFlexible } from '../core/api.js';
import { logActivity } from '../core/activity.js';

export function renderSettings() {
  const root = el(`<div class="page settings-page"></div>`);
  root.appendChild(sectionHeader({ title: t('settings.title'), subtitle: t('settings.subtitle') }));

  const tabs = el(`<div class="tabs">
    <button data-tab="general" class="active">${escapeHtml(t('settings.general'))}</button>
    <button data-tab="account">${escapeHtml(t('settings.account'))}</button>
    <button data-tab="system">${escapeHtml(t('settings.system'))}</button>
  </div>`);
  root.appendChild(tabs);

  const host = el('<div class="card"></div>');
  root.appendChild(host);

  function renderGeneral() {
    const lang = getLang();
    host.innerHTML = '';
    const form = el(`<div class="form-grid" style="--cols:1">
      <label class="form-row"><span>${escapeHtml(t('settings.language'))}</span>
        <select name="lang">
          <option value="ar" ${lang === 'ar' ? 'selected' : ''}>العربية</option>
          <option value="tr" ${lang === 'tr' ? 'selected' : ''}>Türkçe</option>
          <option value="en" ${lang === 'en' ? 'selected' : ''}>English</option>
        </select></label>
      <label class="form-row"><span>${escapeHtml(t('settings.theme'))}</span>
        <select name="theme">
          <option value="dark">Dark</option>
          <option value="light">Light</option>
        </select></label>
      <button type="button" class="btn btn-primary" data-save>${escapeHtml(t('common.save'))}</button>
    </div>`);
    host.appendChild(form);
    form.querySelector('[data-save]').onclick = () => {
      const langVal = form.querySelector('[name=lang]').value;
      const themeVal = form.querySelector('[name=theme]').value;
      setLang(langVal);
      document.documentElement.setAttribute('data-theme', themeVal);
      localStorage.setItem('dmor-theme', themeVal);
      toast(t('common.saved'), 'success');
      setTimeout(() => window.location.reload(), 400);
    };
  }

  function renderAccount() {
    const profile = getProfile();
    host.innerHTML = '';
    const form = el(`<div class="form-grid" style="--cols:1">
      <label class="form-row"><span>${escapeHtml(t('settings.name'))}</span>
        <input name="display_name" value="${escapeHtml(profile?.display_name || '')}" disabled></label>
      <label class="form-row"><span>${escapeHtml(t('settings.role'))}</span>
        <input name="role" value="${escapeHtml(profile?.role || '')}" disabled></label>
      <label class="form-row"><span>${escapeHtml(t('settings.newPassword'))}</span>
        <input type="password" name="password" placeholder="••••••••"></label>
      <label class="form-row"><span>${escapeHtml(t('settings.confirmPassword'))}</span>
        <input type="password" name="confirm" placeholder="••••••••"></label>
      <button type="button" class="btn btn-primary" data-save>${escapeHtml(t('settings.updatePassword'))}</button>
    </div>`);
    host.appendChild(form);
    form.querySelector('[data-save]').onclick = async () => {
      const pwd = form.querySelector('[name=password]').value;
      const confirm = form.querySelector('[name=confirm]').value;
      if (!pwd) { toast(t('settings.passwordRequired'), 'error'); return; }
      if (pwd.length < 8) { toast(t('settings.passwordShort'), 'error'); return; }
      if (pwd !== confirm) { toast(t('settings.passwordMismatch'), 'error'); return; }
      const btn = form.querySelector('[data-save]');
      setBusy(btn, true, '…');
      const res = await updatePassword(pwd);
      setBusy(btn, false);
      if (!res.ok) { toast(res.error, 'error'); return; }
      await logActivity({ action: 'settings.passwordChange' });
      toast(t('settings.passwordUpdated'), 'success');
      form.querySelector('[name=password]').value = '';
      form.querySelector('[name=confirm]').value = '';
    };
  }

  async function renderSystem() {
    host.innerHTML = '';
    host.appendChild(loadingState());
    const [appRes, siteRes] = await Promise.all([
      select('app_settings', { columns: '*' }),
      select('site_settings', { columns: '*' })
    ]);
    const app = {}; (appRes.data || []).forEach(s => { app[s.setting_key] = s.setting_value; });
    const site = {}; (siteRes.data || []).forEach(s => { site[s.setting_key] = s.setting_value; });

    host.innerHTML = '';
    const form = el(`<div class="form-grid" style="--cols:2">
      <div class="form-divider"><span>${escapeHtml(t('settings.appSection'))}</span></div>
      <label class="form-row"><span>${escapeHtml(t('settings.appName'))}</span><input name="app_name" value="${escapeHtml(app.app_name || 'DMOR LAND')}"></label>
      <label class="form-row"><span>${escapeHtml(t('settings.maintenance'))}</span>
        <select name="maintenance"><option value="false">Off</option><option value="true" ${app.maintenance === 'true' ? 'selected' : ''}>On</option></select></label>
      <div class="form-divider"><span>${escapeHtml(t('settings.siteSection'))}</span></div>
      <label class="form-row"><span>${escapeHtml(t('settings.primaryColor'))}</span><input type="color" name="site_primary_color" value="${escapeHtml(site.site_primary_color || '#0f9d6e')}"></label>
      <label class="form-row"><span>${escapeHtml(t('settings.font'))}</span><input name="site_font" value="${escapeHtml(site.site_font || 'Alexandria')}"></label>
      <div class="form-divider"><span>${escapeHtml(t('settings.notifSection'))}</span></div>
      <label class="form-row"><span>${escapeHtml(t('settings.pushEnabled'))}</span>
        <select name="push_enabled"><option value="true">Yes</option><option value="false">No</option></select></label>
      <div class="form-divider"><span>${escapeHtml(t('settings.storageSection'))}</span></div>
      <label class="form-row"><span>${escapeHtml(t('settings.maxUpload'))}</span>
        <input type="number" name="max_upload_mb" value="100"></label>
      <button type="button" class="btn btn-primary" data-save>${escapeHtml(t('common.save'))}</button>
    </div>`);
    host.appendChild(form);
    form.querySelector('[data-save]').onclick = async () => {
      const entries = Object.fromEntries([...form.querySelectorAll('[name]')].map(i => [i.name, i.value]));
      for (const [k, v] of Object.entries(entries)) {
        const table = k.startsWith('site_') ? 'site_settings' : 'app_settings';
        const existing = (await select(table, { eq: { setting_key: k }, maybeSingle: true })).data;
        if (existing) await updateFlexible(table, existing.id, { setting_value: v });
        else await insertFlexible(table, { setting_key: k, setting_value: v });
      }
      await logActivity({ action: 'settings.systemSave' });
      toast(t('common.saved'), 'success');
    };
  }

  tabs.forEach(tab => {
    tab.onclick = () => {
      tabs.forEach(x => x.classList.remove('active'));
      tab.classList.add('active');
      if (tab.dataset.tab === 'account') renderAccount();
      else if (tab.dataset.tab === 'system') renderSystem();
      else renderGeneral();
    };
  });

  renderGeneral();
  return root;
}
