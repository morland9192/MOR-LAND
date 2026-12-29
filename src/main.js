// DMOR CONTROL — entry point.
// Boots Supabase auth, gates on admin role, then mounts the shell + router.

import './style.css';
import { supabase, isSupabaseConfigured } from './supabase.js';
import { initAuth, isAdmin, getSession } from './core/auth.js';
import { renderShell } from './components/layout.js';
import { renderLogin } from './pages/auth.js';
import { renderDashboard } from './pages/dashboard.js';
import { renderLive } from './pages/live.js';
import { renderMessages } from './pages/messages.js';
import { renderNotifications } from './pages/notifications.js';
import { renderContent } from './pages/content.js';
import { renderMedia } from './pages/media.js';
import { renderMusic } from './pages/music.js';
import { renderVideo } from './pages/video.js';
import { renderRomantic } from './pages/romantic.js';
import { renderSurprise } from './pages/surprise.js';
import { renderMemories } from './pages/memories.js';
import { renderWebsite } from './pages/website.js';
import { renderAppManager } from './pages/appmanager.js';
import { renderCalendar } from './pages/calendar.js';
import { renderDesign } from './pages/design.js';
import { renderAnalytics } from './pages/analytics.js';
import { renderStorage } from './pages/storage.js';
import { renderActivityLogs } from './pages/activitylogs.js';
import { renderSecurity } from './pages/security.js';
import { renderSettings } from './pages/settings.js';

const PAGES = {
  dashboard: renderDashboard,
  live: renderLive,
  messages: renderMessages,
  notifications: renderNotifications,
  content: renderContent,
  media: renderMedia,
  music: renderMusic,
  video: renderVideo,
  romantic: renderRomantic,
  surprise: renderSurprise,
  memories: renderMemories,
  website: renderWebsite,
  appmanager: renderAppManager,
  calendar: renderCalendar,
  design: renderDesign,
  analytics: renderAnalytics,
  storage: renderStorage,
  activitylogs: renderActivityLogs,
  security: renderSecurity,
  settings: renderSettings
};

const app = document.getElementById('app');
let currentPage = 'dashboard';
let currentRoot = null;

function navigate(id) {
  currentPage = PAGES[id] ? id : 'dashboard';
  window.location.hash = `/${currentPage}`;
  render();
}

function render() {
  if (!isSupabaseConfigured) {
    app.innerHTML = `<div class="boot-error">
      <h1>DMOR CONTROL</h1>
      <p>Supabase is not configured. Add <code>VITE_SUPABASE_URL</code> and
      <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to your <code>.env</code> file.</p>
    </div>`;
    return;
  }

  const session = getSession();
  if (!session) {
    app.innerHTML = '';
    app.appendChild(renderLogin({ onSuccess: () => render() }));
    return;
  }

  if (!isAdmin()) {
    app.innerHTML = `<div class="boot-error">
      <h1>Access denied</h1>
      <p>This control center is restricted to administrators. Your account does not
      have admin privileges.</p>
    </div>`;
    return;
  }

  const pageFn = PAGES[currentPage];
  const contentHtml = pageFn ? pageFn({ navigate }) : PAGES.dashboard({ navigate });

  if (currentRoot) {
    currentRoot.remove();
  }
  currentRoot = renderShell(currentPage, contentHtml, {
    onNavigate: navigate,
    onLogout: () => render()
  });
  app.appendChild(currentRoot);

  // Re-run page mount hooks (realtime subscriptions, etc.)
  const page = app.querySelector('.page-content');
  if (page?.__mount) page.__mount();
}

function readHash() {
  const h = window.location.hash.replace(/^#\//, '');
  if (h && PAGES[h]) currentPage = h;
}

window.addEventListener('hashchange', () => {
  readHash();
  render();
});

async function boot() {
  await initAuth();
  readHash();
  render();
}

boot();
