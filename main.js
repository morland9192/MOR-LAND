import './style.css';
import { supabase, isSupabaseConfigured } from './supabase.js';

const app = document.querySelector('#app');
let currentLang = localStorage.getItem('dmor-lang') || 'ar';
let currentUser = null;
let currentProfile = null;

const copy = {
  ar: {
    tagline: 'عالم صغير… صُمّم ليكون مميزاً.',
    enter: 'دخول الإدارة', welcome: 'أهلاً بك في DMOR LAND',
    subtitle: 'Your Own Little Universe.', email: 'البريد الإلكتروني',
    password: 'كلمة المرور', login: 'تسجيل الدخول', logout: 'تسجيل الخروج',
    forgot: 'نسيت كلمة المرور؟', setup: 'إعداد الاتصال',
    setupText: 'أضف بيانات Supabase في ملف .env لتفعيل تسجيل الدخول.',
    dashboard: 'لوحة التحكم', overview: 'نظرة عامة',
    site: 'إدارة الموقع', app: 'إدارة التطبيق', messages: 'الأسئلة والرسائل',
    surprises: 'المفاجآت', media: 'الوسائط', releases: 'إصدارات التطبيق',
    settings: 'الإعدادات', status: 'حالة النظام', connected: 'متصل بقاعدة البيانات',
    notConnected: 'بانتظار إعداد Supabase', adminOnly: 'هذا الحساب لا يملك صلاحية المدير.',
    loading: 'جارٍ التحميل…', loginError: 'تعذر تسجيل الدخول. تحقق من البريد وكلمة المرور.',
    resetSent: 'إذا كان البريد مسجلاً، ستصلك رسالة استعادة كلمة المرور.',
    noData: 'لا توجد عناصر لعرضها حالياً.', countUsers: 'حساب الإدارة',
    profile: 'الملف الشخصي', role: 'الصلاحية', admin: 'مدير',
    pending: 'بانتظار المراجعة', answered: 'تم الرد', refresh: 'تحديث',
    home: 'الرئيسية', private: 'منطقة الإدارة الخاصة'
  },
  tr: {
    tagline: 'Küçük bir evren… özel olmak için tasarlandı.',
    enter: 'Yönetici girişi', welcome: 'DMOR LAND’e hoş geldiniz',
    subtitle: 'Your Own Little Universe.', email: 'E-posta',
    password: 'Şifre', login: 'Giriş yap', logout: 'Çıkış yap',
    forgot: 'Şifrenizi mi unuttunuz?', setup: 'Bağlantı ayarı',
    setupText: 'Girişi etkinleştirmek için Supabase bilgilerini .env dosyasına ekleyin.',
    dashboard: 'Kontrol Paneli', overview: 'Genel bakış',
    site: 'Site yönetimi', app: 'Uygulama yönetimi', messages: 'Sorular ve mesajlar',
    surprises: 'Sürprizler', media: 'Medya', releases: 'Uygulama sürümleri',
    settings: 'Ayarlar', status: 'Sistem durumu', connected: 'Veritabanına bağlı',
    notConnected: 'Supabase ayarı bekleniyor', adminOnly: 'Bu hesap yönetici yetkisine sahip değil.',
    loading: 'Yükleniyor…', loginError: 'Giriş başarısız. E-posta ve şifreyi kontrol edin.',
    resetSent: 'E-posta kayıtlıysa şifre sıfırlama bağlantısı gönderilir.',
    noData: 'Şu anda gösterilecek öğe yok.', countUsers: 'Yönetici hesabı',
    profile: 'Profil', role: 'Yetki', admin: 'Yönetici',
    pending: 'Bekliyor', answered: 'Yanıtlandı', refresh: 'Yenile',
    home: 'Ana sayfa', private: 'Özel yönetim alanı'
  }
};
const t = key => copy[currentLang][key] || key;

function setLang(lang) {
  currentLang = lang;
  localStorage.setItem('dmor-lang', lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  render();
}

function shell(content) {
  return `
    <header class="topbar">
      <a class="brand" href="#" aria-label="DMOR LAND home">
        <span class="brand-mark">D</span><span>DMOR <b>LAND</b></span>
      </a>
      <div class="top-actions">
        <button class="lang-btn" id="lang">${currentLang === 'ar' ? 'TR' : 'عربي'}</button>
        ${currentUser ? `<button class="ghost-btn" id="logout">${t('logout')}</button>` : ''}
      </div>
    </header>
    ${content}
    <footer>DMOR LAND <span>·</span> Your Own Little Universe.</footer>`;
}

function renderLanding() {
  app.innerHTML = shell(`
    <main class="hero">
      <div class="orb orb-one"></div><div class="orb orb-two"></div>
      <div class="hero-content">
        <div class="eyebrow"><span class="pulse"></span> PRIVATE DIGITAL WORLD</div>
        <div class="hero-logo">DMOR<span>LAND</span></div>
        <h1>${t('welcome')}</h1>
        <p>${t('tagline')}</p>
        <button class="primary-btn" id="enter">${t('enter')} <span>↗</span></button>
        <div class="hero-caption">${t('subtitle')}</div>
      </div>
    </main>`);
  document.querySelector('#enter').onclick = () => renderLogin();
  bindLang();
}

function renderLogin(message = '') {
  app.innerHTML = shell(`
    <main class="login-wrap">
      <section class="login-card">
        <div class="mini-mark">D</div>
        <div class="eyebrow">DMOR CONTROL</div>
        <h1>${t('private')}</h1>
        <p class="muted">${t('welcome')}</p>
        ${!isSupabaseConfigured ? `<div class="notice">${t('setup')}<br>${t('setupText')}</div>` : ''}
        <form id="login-form">
          <label>${t('email')}<input id="email" type="email" autocomplete="username" required placeholder="name@example.com"></label>
          <label>${t('password')}<input id="password" type="password" autocomplete="current-password" required minlength="6"></label>
          <button class="primary-btn full" type="submit" ${!isSupabaseConfigured ? 'disabled' : ''}>${t('login')} <span>↗</span></button>
        </form>
        <button class="text-btn" id="forgot" ${!isSupabaseConfigured ? 'disabled' : ''}>${t('forgot')}</button>
        <p class="form-message" id="form-message">${message}</p>
      </section>
    </main>`);
  bindLang();
  document.querySelector('#login-form').onsubmit = async e => {
    e.preventDefault();
    if (!supabase) return;
    const button = e.currentTarget.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = t('loading');
    const { error } = await supabase.auth.signInWithPassword({
      email: document.querySelector('#email').value.trim(),
      password: document.querySelector('#password').value
    });
    if (error) {
      document.querySelector('#form-message').textContent = t('loginError');
      button.disabled = false;
      button.innerHTML = `${t('login')} <span>↗</span>`;
    } else {
      await loadSession();
    }
  };
  document.querySelector('#forgot').onclick = async () => {
    const email = document.querySelector('#email').value.trim();
    if (!email) {
      document.querySelector('#form-message').textContent = currentLang === 'ar'
        ? 'اكتب بريدك الإلكتروني أولاً.' : 'Önce e-posta adresinizi yazın.';
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin
    });
    document.querySelector('#form-message').textContent = error ? error.message : t('resetSent');
  };
}

async function loadSession() {
  if (!supabase) return renderLanding();
  const { data: { session } } = await supabase.auth.getSession();
  currentUser = session?.user || null;
  if (!currentUser) return renderLanding();
  const { data, error } = await supabase
    .from('profiles')
    .select('id, role')
    .eq('id', currentUser.id)
    .maybeSingle();
  if (error || !data || data.role !== 'admin') {
    currentProfile = data;
    app.innerHTML = shell(`<main class="login-wrap"><section class="login-card">
      <div class="mini-mark">D</div><h1>${t('adminOnly')}</h1>
      <p class="muted">${currentUser.email || ''}</p>
      <button class="primary-btn full" id="logout-now">${t('logout')}</button>
    </section></main>`);
    document.querySelector('#logout-now').onclick = logout;
    bindLang();
    return;
  }
  currentProfile = data;
  renderDashboard();
}

async function logout() {
  if (supabase) await supabase.auth.signOut();
  currentUser = null;
  currentProfile = null;
  renderLanding();
}

function renderDashboard(active = 'overview') {
  const nav = [
    ['overview','▦'], ['site','⌂'], ['app','▣'], ['messages','✉'],
    ['surprises','✧'], ['media','▧'], ['releases','⇧'], ['settings','⚙']
  ];
  app.innerHTML = shell(`
    <main class="admin-layout">
      <aside class="sidebar">
        <div class="side-label">${t('dashboard')}</div>
        ${nav.map(([key,icon]) => `<button class="nav-item ${active===key?'active':''}" data-page="${key}"><span>${icon}</span>${t(key)}</button>`).join('')}
        <div class="side-bottom"><span class="online-dot"></span> ${t('connected')}</div>
      </aside>
      <section class="admin-main">
        <div class="page-heading">
          <div><div class="eyebrow">DMOR CONTROL / ${t(active).toUpperCase()}</div><h1>${t(active)}</h1><p>${t('private')}</p></div>
          <button class="ghost-btn" id="refresh">${t('refresh')} ↻</button>
        </div>
        <div id="page-content">${t('loading')}</div>
      </section>
    </main>`);
  bindLang();
  document.querySelector('#logout').onclick = logout;
  document.querySelectorAll('[data-page]').forEach(btn => btn.onclick = () => renderDashboard(btn.dataset.page));
  document.querySelector('#refresh').onclick = () => renderDashboard(active);
  loadPage(active);
}

async function loadPage(page) {
  const target = document.querySelector('#page-content');
  if (page === 'overview') {
    const tables = ['messages','surprises','digital_letters','media_assets','app_releases'];
    const results = await Promise.all(tables.map(name => supabase.from(name).select('*', {count:'exact', head:true})));
    const cards = tables.map((name,i) => `
      <article class="stat-card"><span class="stat-icon">${['✉','✧','▤','▧','⇧'][i]}</span>
      <div class="stat-number">${results[i].count ?? '—'}</div><div class="stat-label">${name.replaceAll('_',' ')}</div></article>`).join('');
    target.innerHTML = `<div class="stats-grid">${cards}</div>
      <div class="welcome-panel"><div><div class="eyebrow">SYSTEM READY</div><h2>Welcome to your control room.</h2>
      <p>${currentUser.email || ''}</p></div><div class="big-orb">D</div></div>
      <div class="section-title">${t('status')}</div><div class="status-row"><span class="online-dot"></span>${t('connected')}<span class="status-tag">AUTH + DATABASE</span></div>`;
  } else if (page === 'messages') {
    const { data, error } = await supabase.from('messages')
      .select('id, question, answer, status, created_at')
      .order('created_at', {ascending:false}).limit(30);
    if (error) return target.innerHTML = `<div class="notice">${escapeHtml(error.message)}</div>`;
    target.innerHTML = data?.length ? `<div class="message-list">${data.map(item => `
      <article class="message-card"><div class="message-meta"><span>${new Date(item.created_at).toLocaleString()}</span>
      <span class="status-tag">${escapeHtml(item.status || 'pending')}</span></div>
      <h3>${escapeHtml(item.question || '—')}</h3>
      <p>${escapeHtml(item.answer || t('pending'))}</p></article>`).join('')}</div>` : `<div class="empty">${t('noData')}</div>`;
  } else {
    const tableMap = {site:'content_sections', app:'app_settings', surprises:'surprises', media:'media_assets', releases:'app_releases', settings:'site_settings'};
    const table = tableMap[page];
    const { data, error } = await supabase.from(table).select('*').limit(20);
    if (error) {
      target.innerHTML = `<div class="notice">${escapeHtml(error.message)}<br><small>قد تحتاج هذه الصفحة إلى إعداد سياسات القراءة أو إضافة بيانات.</small></div>`;
      return;
    }
    target.innerHTML = `<div class="data-panel"><div class="panel-head"><h2>${t(page)}</h2><span class="status-tag">${data?.length || 0} records</span></div>
      ${data?.length ? `<pre class="data-preview">${escapeHtml(JSON.stringify(data, null, 2))}</pre>` : `<div class="empty">${t('noData')}</div>`}
      <p class="muted small">عرض أولي للبيانات. أدوات الإضافة والتعديل والحذف ستُبنى في المرحلة التالية.</p></div>`;
  }
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function bindLang() {
  const btn = document.querySelector('#lang');
  if (btn) btn.onclick = () => setLang(currentLang === 'ar' ? 'tr' : 'ar');
}

async function render() {
  if (currentUser && currentProfile?.role === 'admin') return renderDashboard();
  if (currentUser) return loadSession();
  renderLanding();
}

bindLang();
if (supabase) {
  supabase.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;
    if (session) setTimeout(loadSession, 0);
    else renderLanding();
  });
  loadSession();
} else {
  renderLanding();
}
