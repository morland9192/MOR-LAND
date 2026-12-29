// Security Center — admin session verification, RLS health check,
// sensitive operations, and permission overview.

import { el, escapeHtml, fmtDate } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, badge } from '../components/ui.js';
import { getProfile, isAdmin, getSession } from '../core/auth.js';
import { select } from '../core/api.js';
import { fetchActivity } from '../core/activity.js';

export function renderSecurity() {
  const root = el(`<div class="page security-page"></div>`);
  root.appendChild(sectionHeader({ title: t('security.title'), subtitle: t('security.subtitle') }));

  const grid = el('<div class="security-grid"></div>');
  root.appendChild(grid);

  // Session & role
  const sessionCard = card({ title: t('security.session'), body: loadingState() });
  // RLS status
  const rlsCard = card({ title: t('security.rls'), body: loadingState() });
  // Sensitive operations
  const opsCard = card({ title: t('security.sensitiveOps'), body: loadingState() });

  grid.appendChild(sessionCard);
  grid.appendChild(rlsCard);
  grid.appendChild(opsCard);

  const profile = getProfile();
  const session = getSession();
  sessionCard.querySelector('.card-body').innerHTML = `
    <ul class="security-list">
      <li><span>${escapeHtml(t('security.signedIn'))}</span><span>${session ? badge(t('security.yes'), 'emerald').outerHTML : badge(t('security.no'), 'rose').outerHTML}</span></li>
      <li><span>${escapeHtml(t('security.role'))}</span><span>${escapeHtml(profile?.role || '—')}</span></li>
      <li><span>${escapeHtml(t('security.approved'))}</span><span>${profile?.is_approved === false ? badge(t('security.no'), 'rose').outerHTML : badge(t('security.yes'), 'emerald').outerHTML}</span></li>
      <li><span>${escapeHtml(t('security.adminAccess'))}</span><span>${isAdmin() ? badge(t('security.granted'), 'emerald').outerHTML : badge(t('security.denied'), 'rose').outerHTML}</span></li>
      <li><span>${escapeHtml(t('security.userId'))}</span><span class="mono small">${escapeHtml(session?.user?.id || '—')}</span></li>
    </ul>`;

  // RLS check: try to read protected admin tables (should fail for non-admin)
  (async () => {
    const tests = [
      { label: 'profiles', table: 'profiles' },
      { label: 'messages', table: 'messages' },
      { label: 'media_assets', table: 'media_assets' },
      { label: 'activity_logs', table: 'activity_logs' },
      { label: 'notifications', table: 'notifications' },
      { label: 'surprises', table: 'surprises' },
      { label: 'digital_letters', table: 'digital_letters' },
      { label: 'app_settings', table: 'app_settings' },
      { label: 'site_settings', table: 'site_settings' },
      { label: 'device_tokens', table: 'device_tokens' }
    ];
    const results = [];
    for (const test of tests) {
      const res = await select(test.table, { columns: 'id', limit: 1 });
      results.push({ ...test, protected: !res.ok });
    }
    const protectedCount = results.filter(r => r.protected).length;
    rlsCard.querySelector('.card-body').innerHTML = `
      <p class="security-summary">${protectedCount}/${results.length} ${escapeHtml(t('security.protectedTables'))}</p>
      <ul class="security-list compact">
        ${results.map(r => `<li><span>${escapeHtml(r.label)}</span><span>${r.protected ? badge(t('security.protected'), 'emerald').outerHTML : badge(t('security.exposed'), 'rose').outerHTML}</span></li>`).join('')}
      </ul>`;
  })();

  // Sensitive operations (recent activity)
  (async () => {
    const act = await fetchActivity({ limit: 20 });
    const sensitive = (act.data || []).filter(a => /delete|security|role|admin|grant|revoke|password/i.test(a.action || ''));
    opsCard.querySelector('.card-body').innerHTML = sensitive.length
      ? `<ul class="activity-list">${sensitive.slice(0, 10).map(a => `
          <li><span class="activity-dot"></span>
            <div class="activity-text"><strong>${escapeHtml(a.action)}</strong><span>${escapeHtml(a.entity_type || '')}</span></div>
            <span class="activity-time">${escapeHtml(fmtDate(a.created_at))}</span>
          </li>`).join('')}</ul>`
      : `<div class="empty-mini">${escapeHtml(t('security.noSensitive'))}</div>`;
  })();

  return root;
}
