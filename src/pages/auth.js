// Auth page — sign in, create account, password reset.
// After sign-in the router checks admin role; non-admins see the denied screen.

import { el, escapeHtml, toast, setBusy, markInvalid } from '../core/dom.js';
import { t } from '../core/i18n.js';
import { signIn, signUp, requestPasswordReset } from '../core/auth.js';

export function renderLogin({ onSuccess } = {}) {
  const root = el(`<div class="auth-screen">
    <div class="auth-brand">
      <div class="brand-mark large">DM</div>
      <h1>DMOR CONTROL</h1>
      <p class="auth-tagline">${escapeHtml(t('brand.tagline'))}</p>
      <p class="auth-sub">${escapeHtml(t('brand.sub'))}</p>
    </div>
    <div class="auth-card">
      <div class="auth-tabs">
        <button data-tab="login" class="active">${escapeHtml(t('auth.signin'))}</button>
        <button data-tab="signup">${escapeHtml(t('auth.signup'))}</button>
      </div>
      <div class="auth-body"></div>
    </div>
  </div>`);

  const body = root.querySelector('.auth-body');
  const tabs = root.querySelectorAll('[data-tab]');

  function renderLoginForm() {
    const form = el(`<form class="auth-form" novalidate>
      <label class="form-row"><span>${escapeHtml(t('auth.email'))}</span>
        <input type="email" name="email" autocomplete="email" required placeholder="you@example.com">
      </label>
      <label class="form-row"><span>${escapeHtml(t('auth.password'))}</span>
        <input type="password" name="password" autocomplete="current-password" required placeholder="••••••••">
      </label>
      <button type="submit" class="btn btn-primary btn-block">${escapeHtml(t('auth.signin'))}</button>
      <button type="button" class="btn btn-link" data-forgot>${escapeHtml(t('auth.forgot'))}</button>
    </form>`);

    form.querySelector('[data-forgot]').onclick = async () => {
      const email = form.email.value.trim();
      if (!email) { toast(t('auth.emailRequired'), 'error'); return; }
      const res = await requestPasswordReset(email);
      if (res.ok) toast(t('auth.resetSent'), 'success');
      else toast(res.error, 'error');
    };

    form.onsubmit = async e => {
      e.preventDefault();
      const btn = form.querySelector('button[type=submit]');
      const email = form.email.value.trim();
      const password = form.password.value;
      if (!email || !password) { markInvalid(form, ['email', 'password']); return; }
      setBusy(btn, true, '…');
      const res = await signIn(email, password);
      setBusy(btn, false);
      if (!res.ok) {
        toast(res.error, 'error');
        markInvalid(form, res.error && /password/i.test(res.error) ? ['password'] : ['email']);
        return;
      }
      onSuccess?.();
    };

    body.innerHTML = '';
    body.appendChild(form);
  }

  function renderSignupForm() {
    const form = el(`<form class="auth-form" novalidate>
      <label class="form-row"><span>${escapeHtml(t('auth.name'))}</span>
        <input type="text" name="display_name" autocomplete="name" placeholder="Your name">
      </label>
      <label class="form-row"><span>${escapeHtml(t('auth.email'))}</span>
        <input type="email" name="email" autocomplete="email" required placeholder="you@example.com">
      </label>
      <label class="form-row"><span>${escapeHtml(t('auth.password'))}</span>
        <input type="password" name="password" autocomplete="new-password" required minlength="8" placeholder="Min 8 characters">
      </label>
      <button type="submit" class="btn btn-primary btn-block">${escapeHtml(t('auth.create'))}</button>
      <p class="auth-note">${escapeHtml(t('auth.signupNote'))}</p>
    </form>`);

    form.onsubmit = async e => {
      e.preventDefault();
      const btn = form.querySelector('button[type=submit]');
      const email = form.email.value.trim();
      const password = form.password.value;
      const displayName = form.display_name.value.trim();
      if (!email || password.length < 8) { markInvalid(form, ['email', 'password']); return; }
      setBusy(btn, true, '…');
      const res = await signUp({ email, password, displayName });
      setBusy(btn, false);
      if (!res.ok) { toast(res.error, 'error'); return; }
      if (res.needsConfirm) {
        body.innerHTML = `<div class="auth-confirm">
          <div class="empty-icon">✉</div>
          <h3>${escapeHtml(t('auth.checkEmail'))}</h3>
          <p>${escapeHtml(t('auth.confirmMsg'))}</p>
        </div>`;
      } else {
        toast(t('auth.created'), 'success');
        onSuccess?.();
      }
    };

    body.innerHTML = '';
    body.appendChild(form);
  }

  tabs.forEach(tab => {
    tab.onclick = () => {
      tabs.forEach(x => x.classList.remove('active'));
      tab.classList.add('active');
      if (tab.dataset.tab === 'signup') renderSignupForm();
      else renderLoginForm();
    };
  });

  renderLoginForm();
  return root;
}
