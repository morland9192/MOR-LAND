// Small DOM + UI primitives shared by every page.

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

export function el(html) {
  const tpl = document.createElement('template');
  tpl.innerHTML = html.trim();
  return tpl.content.firstElementChild;
}

export function fmtDate(value, withTime = true) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: '2-digit',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {})
  });
}

export function fmtBytes(bytes) {
  const n = Number(bytes) || 0;
  if (!n) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  return `${(n / 1024 ** i).toFixed(i ? 1 : 0)} ${units[i]}`;
}

export function fmtNumber(n) {
  return new Intl.NumberFormat().format(Number(n) || 0);
}

export function relTime(value) {
  if (!value) return '—';
  const diff = Date.now() - new Date(value).getTime();
  const mins = Math.round(diff / 60000);
  if (Number.isNaN(mins)) return '—';
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days}d`;
  return fmtDate(value, false);
}

/* ---------------------------------------------------------------- toasts */
let toastRoot = null;

export function toast(message, kind = 'info', ms = 3200) {
  if (!toastRoot) {
    toastRoot = el('<div class="toast-root" role="status" aria-live="polite"></div>');
    document.body.appendChild(toastRoot);
  }
  const node = el(`<div class="toast toast-${kind}"><span class="toast-dot"></span><span class="toast-msg">${escapeHtml(message)}</span></div>`);
  toastRoot.appendChild(node);
  requestAnimationFrame(() => node.classList.add('in'));
  setTimeout(() => {
    node.classList.remove('in');
    setTimeout(() => node.remove(), 260);
  }, ms);
}

/* ---------------------------------------------------------------- modal */
export function openModal({ title, body, actions = [], width = 560, onMount }) {
  const overlay = el(`
    <div class="modal-overlay" role="dialog" aria-modal="true">
      <div class="modal" style="max-width:${width}px">
        <header class="modal-head">
          <h3>${escapeHtml(title)}</h3>
          <button class="icon-btn" data-close aria-label="close">✕</button>
        </header>
        <div class="modal-body"></div>
        <footer class="modal-foot"></footer>
      </div>
    </div>`);

  const bodyHost = overlay.querySelector('.modal-body');
  if (typeof body === 'string') bodyHost.innerHTML = body;
  else if (body) bodyHost.appendChild(body);

  const foot = overlay.querySelector('.modal-foot');
  actions.forEach(a => {
    const b = el(`<button class="btn ${a.variant || 'btn-ghost'}" data-act="${escapeHtml(a.id)}">${escapeHtml(a.label)}</button>`);
    b.onclick = () => a.onClick?.({ close, overlay });
    foot.appendChild(b);
  });

  const close = () => {
    overlay.classList.remove('in');
    setTimeout(() => overlay.remove(), 200);
    document.removeEventListener('keydown', onKey);
  };
  const onKey = e => { if (e.key === 'Escape') close(); };

  overlay.addEventListener('mousedown', e => { if (e.target === overlay) close(); });
  overlay.querySelector('[data-close]').onclick = close;
  document.addEventListener('keydown', onKey);
  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('in'));
  onMount?.({ root: overlay, body: bodyHost, close });
  return { close, root: overlay, body: bodyHost };
}

export function confirmDialog({ title, message, confirmLabel = 'Confirm', danger = true }) {
  return new Promise(resolve => {
    let done = false;
    const m = openModal({
      title,
      body: `<p class="modal-text">${escapeHtml(message)}</p>`,
      width: 440,
      actions: [
        { id: 'cancel', label: 'Cancel', variant: 'btn-ghost', onClick: ({ close }) => { done = true; close(); resolve(false); } },
        { id: 'ok', label: confirmLabel, variant: danger ? 'btn-danger' : 'btn-primary', onClick: ({ close }) => { done = true; close(); resolve(true); } }
      ]
    });
    m.root.addEventListener('transitionend', () => { if (!done) resolve(false); }, { once: true });
  });
}

/* ------------------------------------------------------- form builder */
/**
 * fields: [{ name, label, type, value, options, required, placeholder, hint, rows, min, max, step, accept }]
 */
export function buildForm(fields, { columns = 2 } = {}) {
  const form = el('<form class="form-grid" novalidate></form>');
  if (columns === 1) form.style.setProperty('--cols', '1');
  form.style.setProperty('--cols', String(columns));

  fields.forEach(f => {
    if (f.type === 'divider') {
      form.appendChild(el(`<div class="form-divider"><span>${escapeHtml(f.label)}</span></div>`));
      return;
    }
    const id = `f_${f.name}_${Math.random().toString(36).slice(2, 7)}`;
    let control;
    if (f.type === 'textarea') {
      control = el(`<textarea id="${id}" name="${f.name}" rows="${f.rows || 4}" placeholder="${escapeHtml(f.placeholder || '')}">${escapeHtml(f.value ?? '')}</textarea>`);
    } else if (f.type === 'select') {
      const opts = (f.options || []).map(o =>
        `<option value="${escapeHtml(o.value)}" ${String(o.value) === String(f.value ?? '') ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('');
      control = el(`<select id="${id}" name="${f.name}">${opts}</select>`);
    } else if (f.type === 'checkbox') {
      control = el(`<input id="${id}" type="checkbox" name="${f.name}" ${f.value ? 'checked' : ''}>`);
    } else if (f.type === 'file') {
      control = el(`<input id="${id}" type="file" name="${f.name}" accept="${escapeHtml(f.accept || '*/*')}">`);
    } else {
      control = el(`<input id="${id}" type="${f.type || 'text'}" name="${f.name}" value="${escapeHtml(f.value ?? '')}" placeholder="${escapeHtml(f.placeholder || '')}" ${f.min !== undefined ? `min="${f.min}"` : ''} ${f.max !== undefined ? `max="${f.max}"` : ''} ${f.step !== undefined ? `step="${f.step}"` : ''} ${f.required ? 'required' : ''}>`);
    }
    if (f.type === 'checkbox') {
      form.appendChild(el(`<label class="form-row check" for="${id}"><span>${escapeHtml(f.label)}</span><input id="${id}" type="checkbox" name="${f.name}" ${f.value ? 'checked' : ''}></label>`));
    } else {
      const wrap = el(`<label class="form-row" for="${id}"><span>${escapeHtml(f.label)}${f.required ? ' <i>*</i>' : ''}</span></label>`);
      wrap.appendChild(control);
      if (f.hint) wrap.appendChild(el(`<small class="form-hint">${escapeHtml(f.hint)}</small>`));
      form.appendChild(wrap);
    }
  });
  return form;
}

export function readForm(form) {
  const out = {};
  form.querySelectorAll('[name]').forEach(input => {
    if (input.type === 'checkbox') out[input.name] = input.checked;
    else if (input.type === 'file') out[input.name] = input.files?.[0] || null;
    else out[input.name] = input.value;
  });
  return out;
}

export function markInvalid(form, names) {
  form.querySelectorAll('.invalid').forEach(n => n.classList.remove('invalid'));
  names.forEach(n => {
    const input = form.querySelector(`[name="${n}"]`);
    if (input) {
      input.classList.add('invalid');
      input.closest('.form-row')?.classList.add('invalid');
    }
  });
  const first = form.querySelector('.invalid');
  if (first) { first.focus(); first.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
}

/* --------------------------------------------------------------- misc */
export function setBusy(button, busy, busyLabel) {
  if (!button) return;
  if (busy) {
    button.dataset.prev = button.innerHTML;
    button.disabled = true;
    button.innerHTML = `<span class="spin"></span>${escapeHtml(busyLabel || '…')}`;
  } else {
    button.disabled = false;
    if (button.dataset.prev) button.innerHTML = button.dataset.prev;
  }
}

export function debounce(fn, ms = 280) {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), ms); };
}

export function copyText(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const ta = document.createElement('textarea');
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  ta.remove();
  return Promise.resolve();
}
