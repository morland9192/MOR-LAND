// Reusable UI building blocks: cards, stats, tables, empty states, badges.

import { el, escapeHtml, fmtNumber } from '../core/dom.js';

export function card({ title, subtitle, actions = [], body, className = '' }) {
  const root = el(`<section class="card ${className}"></section>`);
  if (title || actions.length) {
    const head = el(`<header class="card-head">
      <div>
        <h3>${escapeHtml(title || '')}</h3>
        ${subtitle ? `<p class="card-sub">${escapeHtml(subtitle)}</p>` : ''}
      </div>
      <div class="card-actions"></div>
    </header>`);
    actions.forEach(a => {
      const b = el(`<button class="btn ${a.variant || 'btn-ghost'} btn-sm">${escapeHtml(a.label)}</button>`);
      b.onclick = () => a.onClick?.();
      head.querySelector('.card-actions').appendChild(b);
    });
    root.appendChild(head);
  }
  if (typeof body === 'string') root.insertAdjacentHTML('beforeend', `<div class="card-body">${body}</div>`);
  else if (body) { const wrap = el('<div class="card-body"></div>'); wrap.appendChild(body); root.appendChild(wrap); }
  return root;
}

export function statCard({ label, value, icon, hint, tone = 'default', onClick, loading = false }) {
  const root = el(`<button class="stat-card tone-${tone}" ${onClick ? '' : 'disabled'}>
    <div class="stat-icon">${escapeHtml(icon || '')}</div>
    <div class="stat-body">
      <div class="stat-value">${loading ? '…' : escapeHtml(value ?? '0')}</div>
      <div class="stat-label">${escapeHtml(label)}</div>
      ${hint ? `<div class="stat-hint">${escapeHtml(hint)}</div>` : ''}
    </div>
  </button>`);
  if (onClick) root.onclick = () => onClick();
  return root;
}

export function emptyState({ title, message, actionLabel, onAction, icon = '▢' }) {
  const root = el(`<div class="empty-state">
    <div class="empty-icon">${escapeHtml(icon)}</div>
    <h4>${escapeHtml(title)}</h4>
    ${message ? `<p>${escapeHtml(message)}</p>` : ''}
    ${actionLabel ? `<button class="btn btn-primary">${escapeHtml(actionLabel)}</button>` : ''}
  </div>`);
  if (actionLabel) root.querySelector('button').onclick = () => onAction?.();
  return root;
}

export function badge(text, kind = 'neutral') {
  return el(`<span class="badge badge-${kind}">${escapeHtml(text)}</span>`);
}

export function dataTable({ columns, rows, empty, onRowClick }) {
  if (!rows || !rows.length) {
    return emptyState({
      title: empty?.title || 'No data',
      message: empty?.message || 'Nothing to show yet.',
      icon: empty?.icon || '▢'
    });
  }
  const table = el(`<div class="table-wrap"><table class="data-table">
    <thead><tr>${columns.map(c => `<th>${escapeHtml(c.label)}</th>`).join('')}</tr></thead>
    <tbody></tbody>
  </table></div>`);
  const tbody = table.querySelector('tbody');
  rows.forEach((row, i) => {
    const tr = el(`<tr>${columns.map(c => `<td>${c.render ? '' : escapeHtml(row[c.key] ?? '—')}</td>`).join('')}</tr>`);
    columns.forEach((c, j) => {
      const td = tr.children[j];
      if (c.render) {
        const cell = c.render(row, i);
        if (typeof cell === 'string') td.innerHTML = cell;
        else if (cell) td.appendChild(cell);
      }
    });
    if (onRowClick) tr.onclick = () => onRowClick(row, i);
    tbody.appendChild(tr);
  });
  return table;
}

export function sectionHeader({ title, subtitle, actions = [] }) {
  const root = el(`<div class="section-header">
    <div>
      <h2>${escapeHtml(title)}</h2>
      ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
    </div>
    <div class="section-actions"></div>
  </div>`);
  actions.forEach(a => {
    const b = el(`<button class="btn ${a.variant || 'btn-primary'}">${escapeHtml(a.label)}</button>`);
    b.onclick = () => a.onClick?.();
    root.querySelector('.section-actions').appendChild(b);
  });
  return root;
}

export function loadingState(text = 'Loading…') {
  return el(`<div class="loading-state"><span class="spinner"></span><span>${escapeHtml(text)}</span></div>`);
}

export function errorState({ message, onRetry }) {
  const root = el(`<div class="error-state">
    <div class="error-icon">⚠</div>
    <p>${escapeHtml(message || 'Something went wrong.')}</p>
    ${onRetry ? '<button class="btn btn-primary">Retry</button>' : ''}
  </div>`);
  if (onRetry) root.querySelector('button').onclick = () => onRetry();
  return root;
}

export function progressBar(pct, { tone = 'primary' } = {}) {
  const p = Math.max(0, Math.min(100, Number(pct) || 0));
  return el(`<div class="progress"><div class="progress-fill tone-${tone}" style="width:${p}%"></div></div>`);
}
