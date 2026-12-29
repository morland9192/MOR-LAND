// Layout — the application shell: sidebar navigation + topbar.
// Renders the chrome; page content is injected by the router.

import { el, escapeHtml, toast } from '../core/dom.js';
import { t, getLang, setLang } from '../core/i18n.js';
import { getProfile, isAdmin, signOut } from '../core/auth.js';

export const NAV_GROUPS = [
  {
    key: 'overview', icon: '◈', labelKey: 'nav.overview',
    children: [
      { id: 'dashboard', icon: '▦', labelKey: 'nav.dashboard' },
      { id: 'live', icon: '◉', labelKey: 'nav.live' }
    ]
  },
  {
    key: 'communication', icon: '✉', labelKey: 'nav.communication',
    children: [
      { id: 'messages', icon: '✉', labelKey: 'nav.messages' },
      { id: 'notifications', icon: '🔔', labelKey: 'nav.notifications' }
    ]
  },
  {
    key: 'content', icon: '▤', labelKey: 'nav.content',
    children: [
      { id: 'content', icon: '▤', labelKey: 'nav.contentManager' },
      { id: 'media', icon: '🖼', labelKey: 'nav.media' },
      { id: 'music', icon: '♪', labelKey: 'nav.music' },
      { id: 'video', icon: '▶', labelKey: 'nav.video' },
      { id: 'romantic', icon: '✍', labelKey: 'nav.romantic' },
      { id: 'surprise', icon: '✦', labelKey: 'nav.surprise' },
      { id: 'memories', icon: '☆', labelKey: 'nav.memories' }
    ]
  },
  {
    key: 'platform', icon: '☰', labelKey: 'nav.platform',
    children: [
      { id: 'website', icon: '🌐', labelKey: 'nav.website' },
      { id: 'appmanager', icon: '▣', labelKey: 'nav.appmanager' },
      { id: 'calendar', icon: '📅', labelKey: 'nav.calendar' },
      { id: 'design', icon: '◐', labelKey: 'nav.design' }
    ]
  },
  {
    key: 'system', icon: '⚙', labelKey: 'nav.system',
    children: [
      { id: 'analytics', icon: '▥', labelKey: 'nav.analytics' },
      { id: 'storage', icon: '▧', labelKey: 'nav.storage' },
      { id: 'activitylogs', icon: '▤', labelKey: 'nav.activitylogs' },
      { id: 'security', icon: '🔒', labelKey: 'nav.security' },
      { id: 'settings', icon: '⚙', labelKey: 'nav.settings' }
    ]
  }
];

export function flattenNav() {
  return NAV_GROUPS.flatMap(g => g.children);
}

/**
 * Render the shell around page content.
 * @param {string} active - active section id
 * @param {string} contentHtml - page content
 * @param {object} [opts]
 * @param {(id: string) => void} [opts.onNavigate]
 * @param {() => void} [opts.onLogout]
 */
export function renderShell(active, contentHtml, { onNavigate, onLogout } = {}) {
  const profile = getProfile();
  const lang = getLang();
  const isRtl = lang === 'ar' || lang === 'tr';

  const root = el(`<div class="app-shell" dir="${isRtl ? 'rtl' : 'ltr'}"></div>`);

  // Sidebar
  const sidebar = el(`<aside class="sidebar">
    <div class="sidebar-brand">
      <div class="brand-mark">DM</div>
      <div class="brand-text">
        <strong>DMOR CONTROL</strong>
        <span>${escapeHtml(t('brand.tagline'))}</span>
      </div>
    </div>
    <nav class="sidebar-nav"></nav>
    <div class="sidebar-foot">
      <button class="nav-item" data-logout>
        <span class="nav-icon">⏻</span>
        <span>${escapeHtml(t('nav.logout'))}</span>
      </button>
    </div>
  </aside>`);

  const navHost = sidebar.querySelector('.sidebar-nav');
  NAV_GROUPS.forEach(group => {
    const groupEl = el(`<div class="nav-group">
      <div class="nav-group-label">${escapeHtml(t(group.labelKey))}</div>
    </div>`);
    group.children.forEach(child => {
      const item = el(`<button class="nav-item ${child.id === active ? 'active' : ''}" data-nav="${child.id}">
        <span class="nav-icon">${child.icon}</span>
        <span>${escapeHtml(t(child.labelKey))}</span>
      </button>`);
      item.onclick = () => onNavigate?.(child.id);
      groupEl.appendChild(item);
    });
    navHost.appendChild(groupEl);
  });

  // Topbar
  const topbar = el(`<header class="topbar">
    <button class="icon-btn sidebar-toggle" aria-label="menu">☰</button>
    <div class="topbar-title">${escapeHtml(t(`nav.${active}`))}</div>
    <div class="topbar-spacer"></div>
    <button class="icon-btn" data-lang title="Language">
      <span class="lang-badge">${lang === 'ar' ? 'ع' : lang === 'tr' ? 'T' : 'EN'}</span>
    </button>
    <button class="icon-btn" data-theme title="Theme">◐</button>
    <div class="topbar-user">
      <div class="avatar">${escapeHtml((profile?.display_name || 'A').charAt(0).toUpperCase())}</div>
      <div class="topbar-user-info">
        <strong>${escapeHtml(profile?.display_name || 'Admin')}</strong>
        <span>${isAdmin() ? escapeHtml(t('role.admin')) : escapeHtml(t('role.user'))}</span>
      </div>
    </div>
  </header>`);

  topbar.querySelector('[data-lang]').onclick = () => {
    const next = lang === 'ar' ? 'tr' : lang === 'tr' ? 'en' : 'ar';
    setLang(next);
    window.location.reload();
  };
  topbar.querySelector('[data-theme]').onclick = () => {
    const html = document.documentElement;
    const next = html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    html.setAttribute('data-theme', next);
    localStorage.setItem('dmor-theme', next);
  };

  // Main
  const main = el(`<main class="main">
    <div class="page-content">${contentHtml}</div>
  </main>`);

  root.appendChild(sidebar);
  root.appendChild(el(`<div class="shell-body"></div>`));
  const shellBody = root.querySelector('.shell-body');
  shellBody.appendChild(topbar);
  shellBody.appendChild(main);

  sidebar.querySelector('[data-logout]').onclick = async () => {
    await signOut();
    onLogout?.();
  };

  // Mobile sidebar toggle
  topbar.querySelector('.sidebar-toggle').onclick = () => {
    root.classList.toggle('sidebar-open');
  };

  return root;
}
