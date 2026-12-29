// Message Center — real conversations between the owner and Lamar.
// Works with the extended schema (conversation_id / sender / body) and
// falls back to the flat Q&A schema when migrations are not yet applied.

import { el, escapeHtml, fmtDate, relTime, toast, setBusy, openModal, confirmDialog } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { card, sectionHeader, loadingState, errorState, emptyState, badge } from '../components/ui.js';
import { select, insert, columnExists } from '../core/api.js';
import { logActivity } from '../core/activity.js';
import { subscribeTo } from '../core/realtime.js';
import { getUserId } from '../core/auth.js';

export function renderMessages() {
  const root = el(`<div class="page messages-page"></div>`);
  root.appendChild(sectionHeader({
    title: t('messages.title'),
    subtitle: t('messages.subtitle'),
    actions: [
      { label: t('messages.refresh'), variant: 'btn-ghost', onClick: () => load() },
      { label: t('messages.newMessage'), variant: 'btn-primary', onClick: () => openComposer() }
    ]
  }));

  const layout = el(`<div class="messages-layout">
    <div class="conv-list card"></div>
    <div class="conv-view card"></div>
  </div>`);
  root.appendChild(layout);

  const listHost = layout.querySelector('.conv-list');
  const viewHost = layout.querySelector('.conv-view');

  let conversations = [];
  let activeConv = null;
  let useThreads = false;
  let unsub = null;

  async function detectSchema() {
    const hasConv = await columnExists('messages', 'conversation_id');
    const hasSender = await columnExists('messages', 'sender');
    useThreads = hasConv && hasSender;
  }

  async function load() {
    listHost.innerHTML = '';
    listHost.appendChild(loadingState());
    await detectSchema();

    const res = await select('messages', {
      columns: '*',
      order: 'created_at',
      ascending: false,
      limit: useThreads ? 500 : 200
    });
    if (!res.ok) {
      listHost.innerHTML = '';
      listHost.appendChild(errorState({ message: res.error?.message, onRetry: load }));
      return;
    }

    const rows = res.data || [];
    if (!rows.length) {
      listHost.innerHTML = '';
      listHost.appendChild(emptyState({ title: t('messages.empty'), icon: '✉' }));
      viewHost.innerHTML = '';
      viewHost.appendChild(emptyState({ title: t('messages.select'), icon: '▢' }));
      return;
    }

    if (useThreads) {
      // Group by conversation_id (or user_id fallback)
      const groups = new Map();
      rows.forEach(r => {
        const key = r.conversation_id || r.user_id || 'unknown';
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(r);
      });
      conversations = [...groups.entries()].map(([key, msgs]) => {
        const sorted = msgs.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        const last = sorted[sorted.length - 1];
        const unread = sorted.filter(m => !m.is_read && m.sender !== 'admin').length;
        return {
          id: key,
          user_id: last.user_id,
          messages: sorted,
          last: last,
          unread,
          subject: last.question || last.body || (last.sender === 'admin' ? t('messages.adminReply') : t('messages.newQuestion'))
        };
      });
    } else {
      // Flat Q&A: each row is a thread
      conversations = rows.map(r => ({
        id: r.id,
        user_id: r.user_id,
        messages: [{ ...r, sender: 'user' }, ...(r.answer ? [{ id: `${r.id}-a`, sender: 'admin', body: r.answer, created_at: r.updated_at || r.created_at }] : [])],
        last: r,
        unread: r.status === 'new' ? 1 : 0,
        subject: r.question || t('messages.newQuestion')
      }));
    }

    renderList();
    if (!activeConv && conversations.length) selectConv(conversations[0].id);
    else if (activeConv) selectConv(activeConv);

    // Realtime: new incoming messages
    if (unsub) unsub();
    unsub = subscribeTo('messages', {
      event: 'INSERT',
      callback: () => load()
    });
  }

  function renderList() {
    listHost.innerHTML = '';
    const search = el(`<div class="conv-search"><input type="search" placeholder="${escapeHtml(t('messages.search'))}"></div>`);
    listHost.appendChild(search);
    const ul = el('<div class="conv-items"></div>');
    listHost.appendChild(ul);

    const renderItems = (filter) => {
      ul.innerHTML = '';
      const items = conversations.filter(c => {
        if (!filter) return true;
        const q = filter.toLowerCase();
        return (c.subject || '').toLowerCase().includes(q) || (c.user_id || '').toLowerCase().includes(q);
      });
      if (!items.length) {
        ul.appendChild(emptyState({ title: t('messages.noResults'), icon: '▢' }));
        return;
      }
      items.forEach(c => {
        const item = el(`<button class="conv-item ${c.id === activeConv ? 'active' : ''}">
          <div class="conv-avatar">${escapeHtml((c.subject || '?').charAt(0).toUpperCase())}</div>
          <div class="conv-meta">
            <strong>${escapeHtml(c.subject)}</strong>
            <span class="conv-preview">${escapeHtml(c.last?.body || c.last?.question || '')}</span>
          </div>
          <div class="conv-side">
            <span class="conv-time">${relTime(c.last?.created_at)}</span>
            ${c.unread ? `<span class="badge badge-rose">${c.unread}</span>` : ''}
          </div>
        </button>`);
        item.onclick = () => selectConv(c.id);
        ul.appendChild(item);
      });
    };

    search.querySelector('input').oninput = e => renderItems(e.target.value);
    renderItems('');
  }

  async function selectConv(id) {
    activeConv = id;
    const conv = conversations.find(c => c.id === id);
    if (!conv) return;
    renderList();

    // Mark as read
    if (useThreads) {
      const unreadIds = conv.messages.filter(m => !m.is_read && m.sender !== 'admin').map(m => m.id);
      if (unreadIds.length) {
        const { supabase } = await import('../supabase.js');
        await supabase.from('messages').update({ is_read: true, status: 'read' }).in('id', unreadIds);
      }
    } else if (conv.last?.status === 'new') {
      const { supabase } = await import('../supabase.js');
      await supabase.from('messages').update({ status: 'read' }).eq('id', conv.id);
    }

    viewHost.innerHTML = '';
    const thread = el(`<div class="thread">
      <header class="thread-head">
        <div>
          <h3>${escapeHtml(conv.subject)}</h3>
          <span class="thread-user">${escapeHtml(conv.user_id || '')}</span>
        </div>
        <div class="thread-actions">
          <button class="btn btn-ghost btn-sm" data-archive>${escapeHtml(t('messages.archive'))}</button>
          <button class="btn btn-ghost btn-sm" data-note>${escapeHtml(t('messages.note'))}</button>
        </div>
      </header>
      <div class="thread-body"></div>
      <form class="reply-box">
        <textarea name="reply" rows="2" placeholder="${escapeHtml(t('messages.replyPlaceholder'))}"></textarea>
        <button type="submit" class="btn btn-primary">${escapeHtml(t('messages.send'))}</button>
      </form>
    </div>`);
    viewHost.appendChild(thread);

    const body = thread.querySelector('.thread-body');
    const sorted = [...conv.messages].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    sorted.forEach(m => {
      const isAdmin = m.sender === 'admin';
      const bubble = el(`<div class="msg ${isAdmin ? 'msg-admin' : 'msg-user'}">
        <div class="msg-bubble">
          ${escapeHtml(m.body || m.question || m.answer || '')}
          ${m.admin_note ? `<div class="msg-note">📌 ${escapeHtml(m.admin_note)}</div>` : ''}
        </div>
        <span class="msg-time">${fmtDate(m.created_at)}</span>
      </div>`);
      body.appendChild(bubble);
    });
    body.scrollTop = body.scrollHeight;

    thread.querySelector('.reply-box').onsubmit = async e => {
      e.preventDefault();
      const textarea = thread.querySelector('[name=reply]');
      const text = textarea.value.trim();
      if (!text) return;
      const btn = thread.querySelector('.reply-box button[type=submit]');
      setBusy(btn, true, '…');

      let res;
      if (useThreads) {
        res = await insert('messages', {
          conversation_id: conv.id === 'unknown' ? null : conv.id,
          user_id: conv.user_id || getUserId(),
          sender: 'admin',
          body: text,
          is_read: true,
          status: 'answered'
        });
      } else {
        // Flat schema: append to answer
        const { supabase } = await import('../supabase.js');
        const existing = conv.last?.answer || '';
        const updated = existing ? `${existing}\n\n[Admin] ${text}` : text;
        res = await supabase.from('messages').update({ answer: updated, status: 'answered' }).eq('id', conv.id);
        res = { ok: !res.error, error: res.error };
      }

      setBusy(btn, false);
      if (!res.ok) { toast(res.error?.message || t('messages.sendFailed'), 'error'); return; }
      textarea.value = '';
      await logActivity({ action: 'message.reply', entityType: 'messages', entityId: conv.id });
      toast(t('messages.sent'), 'success');
      load();
    };

    thread.querySelector('[data-archive]').onclick = async () => {
      const ok = await confirmDialog({ title: t('messages.archive'), message: t('messages.archiveConfirm') });
      if (!ok) return;
      const { supabase } = await import('../supabase.js');
      if (useThreads) await supabase.from('messages').update({ archived: true }).eq('conversation_id', conv.id);
      else await supabase.from('messages').update({ archived: true }).eq('id', conv.id);
      toast(t('messages.archived'), 'success');
      load();
    };

    thread.querySelector('[data-note]').onclick = () => {
      openModal({
        title: t('messages.note'),
        width: 460,
        body: `<textarea class="note-input" rows="4" placeholder="${escapeHtml(t('messages.notePlaceholder'))}"></textarea>`,
        actions: [
          { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
          { id: 'save', label: t('common.save'), variant: 'btn-primary', onClick: async ({ close }) => {
            const note = document.querySelector('.note-input')?.value.trim();
            if (!note) { close(); return; }
            const { supabase } = await import('../supabase.js');
            if (useThreads) await supabase.from('messages').update({ admin_note: note }).eq('conversation_id', conv.id);
            else await supabase.from('messages').update({ admin_note: note }).eq('id', conv.id);
            toast(t('common.saved'), 'success');
            close();
            load();
          } }
        ]
      });
    };
  }

  function openComposer() {
    openModal({
      title: t('messages.newMessage'),
      width: 520,
      body: `<div class="form-grid" style="--cols:1">
        <label class="form-row"><span>${escapeHtml(t('messages.to'))}</span><input name="to" placeholder="user@example.com"></label>
        <label class="form-row"><span>${escapeHtml(t('messages.subject'))}</span><input name="subject"></label>
        <label class="form-row"><span>${escapeHtml(t('messages.body'))}</span><textarea name="body" rows="4"></textarea></label>
      </div>`,
      actions: [
        { id: 'cancel', label: t('common.cancel'), variant: 'btn-ghost', onClick: ({ close }) => close() },
        { id: 'send', label: t('messages.send'), variant: 'btn-primary', onClick: async ({ close }) => {
          const to = document.querySelector('[name=to]')?.value.trim();
          const subject = document.querySelector('[name=subject]')?.value.trim();
          const body = document.querySelector('[name=body]')?.value.trim();
          if (!body) { toast(t('messages.bodyRequired'), 'error'); return; }
          const res = await insert('messages', {
            user_id: to || null,
            question: subject || body.slice(0, 80),
            body,
            sender: 'admin',
            status: 'answered',
            is_read: true
          });
          if (!res.ok) { toast(res.error?.message, 'error'); return; }
          toast(t('messages.sent'), 'success');
          close();
          load();
        } }
      ]
    });
  }

  load();
  return root;
}
