// Romantic Studio — digital letters (morning/evening/missing/occasions/private)
// with templates, scheduling, publishing, archiving. Backed by digital_letters.

import { el, escapeHtml, fmtDate, toast, setBusy, openModal, confirmDialog } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, errorState, emptyState, badge, dataTable } from '../components/ui.js';
import { select, insertFlexible, updateFlexible, remove } from '../core/api.js';
import { logActivity } from '../core/activity.js';
import { getUserId } from '../core/auth.js';

const LETTER_TYPES = [
  { value: 'morning', label: 'Morning' },
  { value: 'evening', label: 'Evening' },
  { value: 'missing', label: 'Missing you' },
  { value: 'occasion', label: 'Occasion' },
  { value: 'private', label: 'Private' }
];

export function renderRomantic() {
  const root = el(`<div class="page romantic-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('romantic.title'),
    subtitle: t('romantic.subtitle'),
    actions: [
      { label: t('romantic.new'), variant: 'btn-primary', onClick: () => openEditor() },
      { label: t('romantic.refresh'), variant: 'btn-ghost', onClick: load }
    ]
  }));

  const host = el('<div class="card"></div>');
  root.appendChild(host);

  async function load() {
    host.innerHTML = '';
    host.appendChild(loadingState());
    const res = await select('digital_letters', {
      columns: '*', order: 'created_at', ascending: false, limit: 200
    });
    if (!res.ok) {
      host.innerHTML = '';
      host.appendChild(errorState({ message: res.error?.message, onRetry: load }));
      return;
    }
    const rows = res.data || [];
    if (!rows.length) {
      host.innerHTML = '';
      host.appendChild(emptyState({ title: t('romantic.empty'), message: t('romantic.emptyMsg'), actionLabel: t('romantic.new'), onAction: () => openEditor() }));
      return;
    }
    host.innerHTML = '';
    host.appendChild(dataTable({
      columns: [
        { key: 'title', label: t('romantic.title') },
        { key: 'type', label: t('romantic.type'), render: r => badge(typeLabel(r.type), 'neutral').outerHTML },
        { key: 'is_published', label: t('romantic.status'), render: r => (r.is_published ? badge(t('romantic.published'), 'emerald') : badge(t('romantic.draft'), 'amber')).outerHTML },
        { key: 'publish_at', label: t('romantic.scheduled'), render: r => escapeHtml(r.publish_at ? fmtDate(r.publish_at) : '—') },
        { key: 'actions', label: '', render: r => `
          <div class="row-actions">
            <button class="icon-btn" data-view title="View">👁</button>
            <button class="icon-btn" data-edit title="Edit">✎</button>
            <button class="icon-btn" data-toggle title="Toggle">${r.is_published ? '◌' : '●'}</button>
            <button class="icon-btn danger" data-del title="Delete">🗑</button>
          </div>` }
      ],
      rows
    }));

    host.querySelectorAll('[data-view]').forEach((btn, i) => btn.onclick = e => {
      e.stopPropagation();
      openModal({ title: rows[i].title, width: 560, body: `<div class="letter-view">${escapeHtml(rows[i].content || '')}</div>`, actions: [{ id: 'c', label: t('common.close'), variant: 'btn-ghost', onClick: ({ close }) => close() }] });
    });
    host.querySelectorAll('[data-edit]').forEach((btn, i) => btn.onclick = e => { e.stopPropagation(); openEditor(rows[i]); });
    host.querySelectorAll('[data-toggle]').forEach((btn, i) => btn.onclick = async e => {
      e.stopPropagation();
      await updateFlexible('digital_letters', rows[i].id, { is_published: !rows[i].is_published });
      await logActivity({ action: 'letter.toggle', entityType: 'digital_letters', entityId: rows[i].id });
      load();
    });
    host.querySelectorAll('[data-del]').forEach((btn, i) => btn.onclick = async e => {
      e.stopPropagation();
      const ok = await confirmDialog({ title: t('romantic.delete'), message: t('romantic.deleteConfirm') });
      if (!ok) return;
      await remove('digital_letters', rows[i].id);
      toast(t('romantic.deleted'), 'success');
      load();
    });
  }

  function typeLabel(v) {
    const f = LETTER_TYPES.find(x => x.value === v);
    return f ? f.label : (v || '—');
  }

  function openEditor(item = null) {
    const isEdit = !!item;
    const form = el(`<div class="form-grid" style="--cols:1">
      <label class="form-row"><span>${escapeHtml(t('romantic.title'))} <i>*</i></span>
        <input name="title" value="${escapeHtml(item?.title || '')}" required></label>
      <label class="form-row"><span>${escapeHtml(t('romantic.type'))}</span>
        <select name="type">
          ${LETTER_TYPES.map(x => `<option value="${x.value}" ${item?.type === x.value ? 'selected' : ''}>${x.label}</option>`).join('')}
        </select></label>
      <label class="form-row"><span>${escapeHtml(t('romantic.content'))}</span>
        <textarea name="content" rows="8">${escapeHtml(item?.content || '')}</textarea></label>
      <label class="form-row"><span>${escapeHtml(t('romantic.scheduled'))}</span>
        <input type="datetime-local" name="publish_at" value="${item?.publish_at ? new Date(item.publish_at).toISOString().slice(0, 16) : ''}"></label>
      <label class="form-row check"><span>${escapeHtml(t('romantic.published'))}</span>
        <input type="checkbox" name="is_published" ${item?.is_published ? 'checked' : ''}></label>
    </div>`);

    openModal({
      title: isEdit ? t('romantic.edit') : t('romantic.new'),
      width: 640,
      body: form,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'save', label: t('common.save'), variant: 'btn-primary', onClick: async ({ close }) => {
          const data = {
            title: form.querySelector('[name=title]').value.trim(),
            type: form.querySelector('[name=type]').value,
            content: form.querySelector('[name=content]').value,
            publish_at: form.querySelector('[name=publish_at]').value ? new Date(form.querySelector('[name=publish_at]').value).toISOString() : null,
            is_published: form.querySelector('[name=is_published]').checked,
            user_id: getUserId()
          };
          if (!data.title) { toast(t('romantic.titleRequired'), 'error'); return; }
          let res;
          if (isEdit) { delete data.user_id; res = await updateFlexible('digital_letters', item.id, data); }
          else res = await insertFlexible('digital_letters', data, ['type', 'publish_at']);
          if (!res.ok) { toast(res.error?.message, 'error'); return; }
          await logActivity({ action: isEdit ? 'letter.update' : 'letter.create', entityType: 'digital_letters', entityId: isEdit ? item.id : res.data?.id });
          toast(t('common.saved'), 'success');
          close();
          load();
        } }
      ]
    });
  }

  load();
  return root;
}
