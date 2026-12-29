// Analytics — real statistics from the database. No estimated numbers.

import { el, escapeHtml, fmtNumber, fmtDate } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, statCard } from '../components/ui.js';
import { count, select } from '../core/api.js';

export function renderAnalytics() {
  const root = el(`<div class="page analytics-page"></div>`);
  root.appendChild(sectionHeader({ title: t('analytics.title'), subtitle: t('analytics.subtitle') }));

  const statsGrid = el('<div class="stats-grid"></div>');
  root.appendChild(statsGrid);

  const defs = [
    { key: 'messages', label: t('analytics.messages'), icon: '✉', tone: 'emerald' },
    { key: 'content', label: t('analytics.content'), icon: '▤', tone: 'primary' },
    { key: 'media', label: t('analytics.media'), icon: '🖼', tone: 'violet' },
    { key: 'surprises', label: t('analytics.surprises'), icon: '✦', tone: 'rose' },
    { key: 'letters', label: t('analytics.letters'), icon: '✍', tone: 'cyan' },
    { key: 'notifications', label: t('analytics.notifications'), icon: '🔔', tone: 'amber' },
    { key: 'sections', label: t('analytics.sections'), icon: '☰', tone: 'slate' },
    { key: 'releases', label: t('analytics.releases'), icon: '▣', tone: 'emerald' }
  ];
  defs.forEach(d => statsGrid.appendChild(statCard({ label: d.label, value: '', icon: d.icon, tone: d.tone, loading: true })));

  const charts = el('<div class="analytics-charts"></div>');
  root.appendChild(charts);

  const msgCard = card({ title: t('analytics.messageTrend'), body: loadingState() });
  const contentCard = card({ title: t('analytics.contentByDest'), body: loadingState() });
  charts.appendChild(msgCard);
  charts.appendChild(contentCard);

  (async () => {
    const [m, c, med, s, l, n, sec, rel] = await Promise.all([
      count('messages'),
      count('content_items'),
      count('media_assets'),
      count('surprises'),
      count('digital_letters'),
      count('notifications'),
      count('content_sections'),
      count('app_releases')
    ]);
    const vals = [m, c, med, s, l, n, sec, rel];
    defs.forEach((d, i) => {
      const node = statsGrid.children[i]?.querySelector('.stat-value');
      if (node) node.textContent = fmtNumber(vals[i].count ?? 0);
    });

    // Message trend: messages grouped by day (last 7 days)
    const msgs = await select('messages', { columns: 'created_at', order: 'created_at', ascending: false, limit: 500 });
    const days = new Map();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days.set(key, 0);
    }
    (msgs.data || []).forEach(m => {
      const key = String(m.created_at).slice(0, 10);
      if (days.has(key)) days.set(key, days.get(key) + 1);
    });
    const max = Math.max(1, ...days.values());
    msgCard.querySelector('.card-body').innerHTML = `
      <div class="bar-chart">
        ${[...days.entries()].map(([k, v]) => `
          <div class="bar-col">
            <div class="bar" style="height:${Math.round((v / max) * 100)}%"></div>
            <span class="bar-label">${k.slice(5)}</span>
            <span class="bar-value">${v}</span>
          </div>`).join('')}
      </div>`;

    // Content by destination
    const allContent = await select('content_items', { columns: 'destination', limit: 500 });
    const destCounts = {};
    (allContent.data || []).forEach(c => {
      const d = c.destination || 'app';
      destCounts[d] = (destCounts[d] || 0) + 1;
    });
    const destTotal = Math.max(1, Object.values(destCounts).reduce((a, b) => a + b, 0));
    contentCard.querySelector('.card-body').innerHTML = `
      <div class="dest-list">
        ${Object.entries(destCounts).map(([d, v]) => `
          <div class="dest-row">
            <span>${escapeHtml(d)}</span>
            <div class="progress"><div class="progress-fill tone-primary" style="width:${Math.round((v / destTotal) * 100)}%"></div></div>
            <span>${v}</span>
          </div>`).join('')}
      </div>`;
  })();

  return root;
}
