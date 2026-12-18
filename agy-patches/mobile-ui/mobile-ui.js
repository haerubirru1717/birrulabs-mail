/* ==========================================================================
   outlookEmail — Apple Liquid Glass Mobile Shell & Guided Temp Mail UX
   100% Frontend-Only · Preserves all backend APIs, CSRF, and Desktop layout
   ========================================================================== */
(function () {
  'use strict';

  const THEME_KEY = 'agy_ios_theme';
  const mq = window.matchMedia('(max-width: 768px)');

  // Apply saved theme immediately (works on both /login and /)
  function getInitialTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  }

  const BIRRU_BRAND_TILE_SVG = `
    <span class="agy-brand-tile" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="5" width="18" height="14" rx="3.2"></rect>
        <path d="m4 7 8 6 8-6"></path>
      </svg>
    </span>
  `;

  function applyTheme(mode) {
    const m = mode === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-agy-theme', m);
    document.documentElement.setAttribute('data-theme', m);
    document.documentElement.style.colorScheme = m;
    localStorage.setItem(THEME_KEY, m);
    try { localStorage.setItem('theme', m); } catch (_) {}
    const nextLabel = m === 'dark' ? 'Daylight' : 'Midnight';
    ['agyThemeLabel', 'agyLoginThemeLabel', 'agyDesktopThemeLabel'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.textContent = nextLabel;
    });
    let themeMeta = document.querySelector('meta[name="theme-color"]');
    if (!themeMeta && document.head) {
      themeMeta = document.createElement('meta');
      themeMeta.name = 'theme-color';
      document.head.appendChild(themeMeta);
    }
    if (themeMeta) {
      themeMeta.content = m === 'dark' ? '#070b14' : '#eaf0fa';
    }
  }

  function registerBirrulabsPwa() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
      }, { once: true });
    }
  }
  registerBirrulabsPwa();

  function toggleThemeMode() {
    const cur = document.documentElement.getAttribute('data-agy-theme') || 'light';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  }

  applyTheme(getInitialTheme());

  function markAgyReady() {
    if (document.documentElement) {
      document.documentElement.lang = 'id';
    }
    if (window.__OUTLOOK_LANG_ID__ && typeof window.__OUTLOOK_LANG_ID__.translateSubtree === 'function') {
      try {
        window.__OUTLOOK_LANG_ID__.translateSubtree(document.body || document.documentElement);
      } catch (_) {}
    }
    document.documentElement?.setAttribute('data-agy-ready', '1');
  }

  function enhanceLoginPage() {
    const box = document.querySelector('.login-container');
    if (!box) return false;
    document.title = 'Masuk · Birrulabs Mail';

    const logo = box.querySelector('.login-logo');
    if (logo && !logo.dataset.agyBranded) {
      logo.dataset.agyBranded = '1';
      logo.innerHTML = BIRRU_BRAND_TILE_SVG;
    }
    const titleEl = box.querySelector('.login-title');
    if (titleEl) titleEl.textContent = 'Birrulabs Mail';

    // Top-right floating Daylight / Midnight pill on /login
    if (!document.getElementById('agyLoginThemeBtn')) {
      const nextText = document.documentElement.getAttribute('data-agy-theme') === 'dark' ? 'Daylight' : 'Midnight';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'agyLoginThemeBtn';
      btn.className = 'agy-login-theme-pill';
      btn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
        <span id="agyLoginThemeLabel">${nextText}</span>
      `;
      btn.addEventListener('click', toggleThemeMode);
      document.body.appendChild(btn);
    }

    // Show/Hide password eye toggle inside #password
    const pwInput = document.getElementById('password');
    if (pwInput && !pwInput.parentElement?.classList.contains('agy-login-pw-wrap')) {
      const wrap = document.createElement('div');
      wrap.className = 'agy-login-pw-wrap';
      pwInput.parentNode.insertBefore(wrap, pwInput);
      wrap.appendChild(pwInput);

      const eye = document.createElement('button');
      eye.type = 'button';
      eye.className = 'agy-login-pw-eye';
      eye.setAttribute('aria-label', 'Tampilkan atau sembunyikan sandi');
      const eyeOpenSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/></svg>';
      const eyeOffSvg = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"/><path d="M14.084 14.158a3 3 0 0 1-4.242-4.242"/><path d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"/><path d="m2 2 20 20"/></svg>';
      eye.innerHTML = eyeOpenSvg;
      eye.addEventListener('click', () => {
        const show = pwInput.type === 'password';
        pwInput.type = show ? 'text' : 'password';
        eye.innerHTML = show ? eyeOffSvg : eyeOpenSvg;
      });
      wrap.appendChild(eye);
    }
    markAgyReady();
    return true;
  }

  function enhanceSharePage() {
    if (!document.body || !document.body.hasAttribute('data-share-token')) return false;
    document.title = 'Birrulabs Mail · Berbagi';
    document.querySelectorAll('.github-link, a[href*="github.com/assast"]').forEach(el => el.remove());
    const logoBox = document.querySelector('.logo-container');
    if (logoBox && !logoBox.dataset.agyBranded) {
      logoBox.dataset.agyBranded = '1';
      logoBox.innerHTML = `${BIRRU_BRAND_TILE_SVG}<span class="logo-text">Birrulabs Mail <span class="badge share-badge">Berbagi</span></span>`;
    }
    const themeBtn = document.getElementById('themeToggleBtn');
    if (themeBtn && !themeBtn.dataset.agySynced) {
      themeBtn.dataset.agySynced = '1';
      themeBtn.addEventListener('click', () => {
        setTimeout(() => {
          const dt = document.documentElement.getAttribute('data-theme') || 'light';
          applyTheme(dt);
        }, 10);
      });
    }

    // 1-Tap Segarkan button + OTP badge extractor + gentle auto-refresh while waiting for incoming shared OTP
    const SHARE_OTP_RE = /\b(?:code|kode|otp|verifikasi|verification|pin|passcode|安全码|验证码)[^\d]{0,18}(\d{4,8})\b|\b(\d{6})\b/i;
    const headerRight = document.querySelector('.header-right');
    if (headerRight && !document.getElementById('agyShareRefreshBtn')) {
      const refBtn = document.createElement('button');
      refBtn.type = 'button';
      refBtn.id = 'agyShareRefreshBtn';
      refBtn.className = 'theme-toggle';
      refBtn.title = 'Segarkan kotak masuk';
      refBtn.setAttribute('aria-label', 'Segarkan kotak masuk');
      refBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/></svg>';
      refBtn.addEventListener('click', () => {
        document.querySelector('.folder-btn.active')?.click();
      });
      headerRight.insertBefore(refBtn, headerRight.firstChild);
    }

    const shareListEl = document.getElementById('shareEmailList');
    if (shareListEl && !shareListEl.dataset.agyShareObserved) {
      shareListEl.dataset.agyShareObserved = '1';
      const decorateShareRows = () => {
        shareListEl.querySelectorAll('.email-item-btn').forEach(row => {
          if (row.querySelector('.agy-otp-pill')) return;
          const txt = row.textContent || '';
          const m = SHARE_OTP_RE.exec(txt);
          const code = m ? (m[1] || m[2]) : '';
          if (!code || /^202\d$/.test(code)) return;
          const pill = document.createElement('span');
          pill.className = 'agy-otp-pill';
          pill.textContent = `OTP ${code}`;
          pill.title = 'Ketuk untuk menyalin OTP';
          pill.addEventListener('click', (ev) => {
            ev.stopPropagation();
            ev.preventDefault();
            navigator.clipboard?.writeText(code).catch(() => {});
            pill.textContent = `Disalin: ${code}`;
            setTimeout(() => { pill.textContent = `OTP ${code}`; }, 1800);
          });
          row.appendChild(pill);
        });
      };
      new MutationObserver(decorateShareRows).observe(shareListEl, { childList: true, subtree: true });
      decorateShareRows();

      if (document.body.dataset.shareStatus === 'active') {
        let shareAutoChecks = 0;
        const shareTimer = setInterval(() => {
          if (document.visibilityState !== 'visible') return;
          const hasRows = shareListEl.querySelectorAll('.email-item-btn').length > 0;
          const searchVal = (document.getElementById('emailSearchInput')?.value || '').trim();
          if (hasRows || searchVal || shareAutoChecks >= 18) {
            if (hasRows || shareAutoChecks >= 18) clearInterval(shareTimer);
            return;
          }
          shareAutoChecks += 1;
          document.querySelector('.folder-btn.active')?.click();
        }, 10000);
      }
    }
    markAgyReady();
    return true;
  }

  // Run immediately if login/share DOM is already above this script tag; otherwise on DOMContentLoaded
  if (enhanceLoginPage() || enhanceSharePage()) return;
  if (!document.querySelector('.main-container')) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        if (!enhanceLoginPage() && !enhanceSharePage()) markAgyReady();
      }, { once: true });
    } else {
      markAgyReady();
    }
    return;
  }

  let currentTab = 'accounts';
  let lastNormalGroupId = null;
  let activeTempFilter = 'all';
  let selectedTempDomain = 'all';
  let mailboxPickerScope = 'all';
  let allOutlookAccountsCache = [];
  let initialMobileBootDone = false;
  let creatorProvider = 'cloudflare';
  let cfNameMode = 'random';
  let tmOrgNameMode = 'random';
  let cfRandomCandidate = '';
  let tmOrgRandomCandidate = '';
  let cfChannelsCache = [];
  let tmOrgDomainsCache = [];
  let duckDomainsCache = [];
  let duckAutoPassword = '';

  const TEMPIK_FIRST = [
    'langit', 'senja', 'pagi', 'malam', 'kopi', 'hujan', 'bulan', 'bintang', 'angin', 'awan',
    'nusa', 'rasa', 'jalan', 'teman', 'cerita', 'warna', 'nadi', 'cahya', 'putra', 'putri',
    'bagas', 'adit', 'arya', 'dimas', 'fajar', 'rizky', 'galih', 'bayu', 'bima', 'nanda',
    'mega', 'surya', 'gunung', 'lembah', 'samudra', 'rimba', 'danau', 'pelangi', 'gemericik', 'embun',
    'pelita', 'akhasa', 'sahara', 'karang', 'rawa', 'gurun', 'pantai', 'matahari', 'rembulan', 'galaksi',
    'elang', 'macan', 'rajawali', 'garuda', 'merak', 'kancil', 'naga', 'kuda', 'cendrawasih', 'lumba',
    'harimau', 'cicak', 'jalak', 'tekukur', 'kenari', 'merpati', 'kumbang', 'lebah', 'kupu', 'belalang',
    'melati', 'mawar', 'anggrek', 'teratai', 'cemara', 'pinus', 'jati', 'rotan', 'randu', 'mangga',
    'durian', 'rambutan', 'nangka', 'pisang', 'nanas', 'salak', 'duku', 'pepaya', 'sirsak', 'manggis',
    'ananta', 'arjuna', 'bisma', 'dewa', 'dewi', 'galuh', 'kresna', 'sinta', 'wibawa', 'wisesa',
    'agung', 'abimanyu', 'cakra', 'dananjaya', 'prabu', 'ratna', 'sakti', 'satria', 'wira', 'widya'
  ];

  const TEMPIK_SECOND = [
    'biru', 'jingga', 'ungu', 'merah', 'kuning', 'hijau', 'putih', 'emas', 'perak', 'abuabu',
    'nila', 'merona', 'kelabu', 'keemasan', 'kebiruan', 'lembayung', 'merjan', 'dadumuda', 'coklat', 'krem',
    'manis', 'tenang', 'indah', 'muda', 'asri', 'jaya', 'lucu', 'syahdu', 'harum', 'utama',
    'cerdas', 'cepat', 'lembut', 'hangat', 'murni', 'setia', 'mulia', 'ramah', 'santun', 'gembira',
    'perkasa', 'ganas', 'kencang', 'sabar', 'ikhlas', 'tabah', 'cermat', 'cekatan', 'lapang', 'damai',
    'laut', 'hutan', 'cerah', 'pagi', 'malam', 'kecil', 'besar', 'dedaunan', 'samudra', 'rimbun',
    'gunung', 'lembah', 'sawah', 'kali', 'pulau', 'tebing', 'gua', 'padang', 'rawa', 'bukit',
    'aji', 'wira', 'ayu', 'sari', 'nugraha', 'permata', 'lestari', 'mahesa', 'karya', 'puspa',
    'rasa', 'bakti', 'citra', 'daya', 'dharma', 'gita', 'jiwa', 'karsa', 'kencana', 'loka',
    'mustika', 'nirmala', 'bentala', 'gerhana', 'kirana', 'mahkota', 'mentari', 'nusantara', 'purnama', 'sejati'
  ];

  function genTempikLocalPart(domain) {
    const existing = new Set(
      ((typeof accountsCache !== 'undefined' && Array.isArray(accountsCache?.temp)) ? accountsCache.temp : [])
        .map(t => String(t?.email || '').toLowerCase())
    );
    const cleanDom = String(domain || '').trim().replace(/^@/, '').toLowerCase();
    const makeOne = () => {
      const f = TEMPIK_FIRST[Math.floor(Math.random() * TEMPIK_FIRST.length)];
      let s = TEMPIK_SECOND[Math.floor(Math.random() * TEMPIK_SECOND.length)];
      while (s === f) s = TEMPIK_SECOND[Math.floor(Math.random() * TEMPIK_SECOND.length)];
      const num = Math.random() < 0.8 ? String(Math.floor(Math.random() * 90) + 10) : '';
      return f + s + num;
    };
    for (let i = 0; i < 50; i++) {
      const local = makeOne();
      if (!cleanDom || !existing.has(`${local}@${cleanDom}`)) return local;
    }
    return makeOne() + String(Date.now()).slice(-4);
  }
  let popstateLock = false;

  function isMobile() {
    return mq.matches;
  }

  function getGroups() {
    return (typeof groups !== 'undefined' && Array.isArray(groups)) ? groups : [];
  }

  function getCurGroupId() {
    return typeof currentGroupId !== 'undefined' ? currentGroupId : null;
  }

  function getIsTempGroup() {
    return typeof isTempEmailGroup !== 'undefined' ? Boolean(isTempEmailGroup) : false;
  }

  function getCurAccount() {
    return typeof currentAccount !== 'undefined' ? currentAccount : '';
  }

  function getSelectionMode() {
    return typeof accountSelectionMode !== 'undefined' ? Boolean(accountSelectionMode) : false;
  }

  function findTempGroup() {
    const list = getGroups();
    return list.find(g => Number(g.is_system) === 1 || g.name === '临时邮箱' || Number(g.id) === -1) || null;
  }

  function findBestNormalGroup() {
    const list = getGroups().filter(g => !(Number(g.is_system) === 1 || g.name === '临时邮箱' || Number(g.id) === -1));
    if (!list.length) return null;
    if (lastNormalGroupId) {
      const match = list.find(g => Number(g.id) === Number(lastNormalGroupId));
      if (match) return match;
    }
    const nonEmpty = list.find(g => Number(g.account_count || 0) > 0);
    return nonEmpty || list[0];
  }

  function totalNormalAccounts() {
    return getGroups()
      .filter(g => !(Number(g.is_system) === 1 || g.name === '临时邮箱' || Number(g.id) === -1))
      .reduce((sum, g) => sum + Number(g.account_count || 0), 0);
  }

  function esc(str) {
    const d = document.createElement('div');
    d.textContent = String(str ?? '');
    return d.innerHTML;
  }

  function genStrongPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    let out = 'Dk';
    for (let i = 0; i < 7; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out + '9';
  }

  async function copyTextSafe(text, label) {
    const val = String(text || '').trim();
    if (!val) return;
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(val);
        copied = true;
      }
    } catch (_) {}
    if (!copied) {
      try {
        const ta = document.createElement('textarea');
        ta.value = val;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-9999px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        copied = document.execCommand('copy');
        ta.remove();
      } catch (_) {}
    }
    if (typeof showToast === 'function') {
      showToast(label || `Disalin: ${val}`, 'success');
    } else if (!copied && typeof copyEmail === 'function') {
      copyEmail(val);
    }
  }

  /* ------------------------------------------------------------------------
     1. Build Injected iOS Liquid Glass Chrome Elements
     ------------------------------------------------------------------------ */
  function injectChrome() {
    const accountPanel = document.getElementById('accountPanel');
    const searchContainer = accountPanel?.querySelector('.search-container');
    const accountList = document.getElementById('accountList');
    const emailListPanel = document.getElementById('emailListPanel');
    const mainContainer = document.querySelector('.main-container');

    // A. Accounts & Temp Mail iOS Headers inside #accountPanel
    if (accountPanel && !document.getElementById('agyAccountHeaders')) {
      const wrap = document.createElement('div');
      wrap.id = 'agyAccountHeaders';
      wrap.className = 'agy-m-only';
      wrap.innerHTML = `
        <!-- Mode 1: Akun Outlook Header -->
        <div id="agyAccHeader" class="agy-ios-header">
          <div class="agy-ios-topbar">
            <button type="button" id="agyGroupPillBtn" class="agy-pill-btn" aria-label="Pilih grup">
              <span id="agyGroupDot" style="width:8px;height:8px;border-radius:999px;background:var(--ios-tint);flex-shrink:0;"></span>
              <span id="agyGroupTitle" style="max-width:130px;overflow:hidden;text-overflow:ellipsis;">Grup Bawaan</span>
              <span id="agyGroupBadge" class="agy-tabular" style="padding:1px 7px;border-radius:999px;font-size:11px;background:var(--ios-tint-soft);color:var(--ios-tint);">0</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>
            </button>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" id="agyOauthBtn" class="agy-pill-btn agy-icon-pill" title="Otorisasi OAuth Outlook" aria-label="Otorisasi OAuth">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>
              </button>
              <button type="button" id="agyAccRefreshBtn" class="agy-pill-btn agy-icon-pill" title="Segarkan Daftar" aria-label="Segarkan">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>
              </button>
              <button type="button" id="agyImportBtn" class="agy-tint-btn">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
                <span>Impor</span>
              </button>
            </div>
          </div>
          <div class="agy-ios-title-row">
            <h1 class="agy-ios-large-title">Akun</h1>
            <div style="display:flex;align-items:center;gap:10px;">
              <button type="button" id="agyAccUnifiedSearchBtn" class="agy-pill-btn" style="height:30px;padding:0 11px;font-size:12px;color:var(--ios-tint);" title="Cari pesan lintas seluruh akun">
                <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                <span>Cari Semua</span>
              </button>
              <button type="button" id="agyBatchToggleBtn" class="agy-ios-link-btn">Pilih</button>
            </div>
          </div>
        </div>

        <!-- Mode 2: Temp Mail User-Friendly Header -->
        <div id="agyTempHeader" class="agy-ios-header" style="display:none;">
          <div class="agy-ios-topbar">
            <button type="button" id="agyCfStatusPill" class="agy-pill-btn" style="max-width:186px;">
              <span id="agyCfDot" style="width:8px;height:8px;border-radius:999px;background:var(--ios-success);flex-shrink:0;"></span>
              <span id="agyCfLabel" style="overflow:hidden;text-overflow:ellipsis;">Domain Pribadi</span>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>
            </button>
            <div style="display:flex;align-items:center;gap:6px;">
              <button type="button" id="agyTempRefreshBtn" class="agy-pill-btn agy-icon-pill" title="Segarkan Temp Mail" aria-label="Segarkan">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>
              </button>
              <button type="button" id="agyOpenTempCreatorBtn" class="agy-tint-btn">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
                <span>Buat Baru</span>
              </button>
            </div>
          </div>
          <div class="agy-ios-title-row">
            <h1 class="agy-ios-large-title">Temp Mail</h1>
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" id="agyTempUnifiedSearchBtn" class="agy-pill-btn" style="height:30px;padding:0 11px;font-size:12px;color:var(--ios-tint);" title="Cari pesan lintas seluruh akun">
                <svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                <span>Cari Semua</span>
              </button>
              <span id="agyTempCountMeta" class="agy-tabular" style="font-size:12px;font-weight:500;color:var(--ios-label-2);">Siap pakai</span>
            </div>
          </div>
          <div class="agy-seg-track" style="grid-template-columns:repeat(5,minmax(0,1fr));" role="tablist">
            <button type="button" class="agy-seg-btn is-active" data-temp-prov="all">Semua</button>
            <button type="button" class="agy-seg-btn" data-temp-prov="cloudflare">Domainku</button>
            <button type="button" class="agy-seg-btn" data-temp-prov="tempmail_org">Temp-Mail</button>
            <button type="button" class="agy-seg-btn" data-temp-prov="gptmail">Instan</button>
            <button type="button" class="agy-seg-btn" data-temp-prov="duckmail">3 Hari</button>
          </div>
        </div>
      `;
      accountPanel.insertBefore(wrap, accountPanel.firstChild);
    }

    // Filter toggle icon next to #globalSearch
    if (searchContainer && !document.getElementById('agyFilterToggleBtn')) {
      const fBtn = document.createElement('button');
      fBtn.type = 'button';
      fBtn.id = 'agyFilterToggleBtn';
      fBtn.className = 'agy-pill-btn agy-icon-pill agy-m-only';
      fBtn.style.color = 'var(--ios-label-2)';
      fBtn.setAttribute('aria-label', 'Filter dan urutan');
      fBtn.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><line x1="4" x2="20" y1="6" y2="6"/><line x1="7" x2="17" y1="12" y2="12"/><line x1="10" x2="14" y1="18" y2="18"/></svg>';
      fBtn.addEventListener('click', () => {
        const open = document.body.getAttribute('data-agy-filters') === 'open';
        document.body.setAttribute('data-agy-filters', open ? 'closed' : 'open');
      });
      searchContainer.appendChild(fBtn);
    }

    // B. Inbox iOS Header inside #emailListPanel
    if (emailListPanel && !document.getElementById('agyInboxHeader')) {
      const ih = document.createElement('div');
      ih.id = 'agyInboxHeader';
      ih.className = 'agy-ios-header agy-m-only';
      ih.innerHTML = `
        <div class="agy-ios-topbar">
          <button type="button" id="agyInboxSwitcherBtn" class="agy-pill-btn" style="flex:1;min-width:0;justify-content:space-between;">
            <span style="display:flex;align-items:center;gap:7px;min-width:0;">
              <span style="width:8px;height:8px;border-radius:999px;background:var(--ios-tint);flex-shrink:0;"></span>
              <span id="agyInboxActiveAddr" style="overflow:hidden;text-overflow:ellipsis;font-size:13px;">Pilih akun</span>
            </span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="opacity:0.6;flex-shrink:0;"><path d="m7 15 5 5 5-5"/><path d="m7 9 5-5 5 5"/></svg>
          </button>
          <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
            <button type="button" id="agyInboxCopyBtn" class="agy-pill-btn agy-icon-pill" title="Salin alamat aktif" aria-label="Salin alamat">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
            </button>
            <button type="button" id="agyInboxRefreshBtn" class="agy-pill-btn agy-icon-pill" title="Ambil email terbaru" aria-label="Segarkan email">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>
            </button>
            <button type="button" id="agyInboxComposeBtn" class="agy-tint-btn agy-icon-pill" style="display:none;padding:0;width:36px;" title="Tulis Email" aria-label="Tulis Email">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"/></svg>
            </button>
          </div>
        </div>
        <div class="agy-ios-title-row">
          <h1 class="agy-ios-large-title">Kotak Masuk</h1>
          <span id="agyInboxMeta" class="agy-tabular" style="font-size:12px;font-weight:500;color:var(--ios-label-2);"></span>
        </div>
      `;
      emailListPanel.insertBefore(ih, emailListPanel.firstChild);
    }

    // C. Settings Pane (#agySettingsPane) inside .main-container
    if (mainContainer && !document.getElementById('agySettingsPane')) {
      const sp = document.createElement('section');
      sp.id = 'agySettingsPane';
      const verText = document.getElementById('appVersionValue')?.textContent?.trim() || '';
      const nextThemeText = document.documentElement.getAttribute('data-agy-theme') === 'dark' ? 'Daylight' : 'Midnight';
      sp.innerHTML = `
        <div class="agy-ios-header" style="padding-bottom:10px;">
          <div class="agy-ios-title-row" style="padding-top:4px;">
            <h1 class="agy-ios-large-title">Setelan</h1>
            <button type="button" id="agyThemeBtn" class="agy-pill-btn" style="height:34px;color:var(--ios-tint);">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
              <span id="agyThemeLabel">${esc(nextThemeText)}</span>
            </button>
          </div>
        </div>
        <div class="agy-settings-scroll">
          <div>
            <div class="agy-settings-group-label">Domain Pribadi &amp; Alias</div>
            <div class="agy-glass-platter">
              <button type="button" class="agy-ios-row" data-agy-act="cloudflare">
                <span style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <span class="agy-row-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg></span>
                  <span style="font-size:14px;font-weight:500;">Domain Temp Mail Cloudflare</span>
                </span>
                <span style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                  <span id="agySettingsCfCount" class="agy-tabular" style="font-size:12px;color:var(--ios-label-2);">Aktif</span>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:var(--ios-label-3);"><path d="m9 18 6-6-6-6"/></svg>
                </span>
              </button>
              <button type="button" class="agy-ios-row" data-agy-act="tempmail_org">
                <span style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <span class="agy-row-icon" style="background:rgba(16,185,129,0.14);color:#10b981;"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg></span>
                  <span style="font-size:14px;font-weight:500;">Temp-Mail.org (RapidAPI)</span>
                </span>
                <span style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                  <span id="agySettingsTmOrgCount" class="agy-tabular" style="font-size:12px;color:var(--ios-label-2);">10 domain</span>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:var(--ios-label-3);"><path d="m9 18 6-6-6-6"/></svg>
                </span>
              </button>
              <button type="button" class="agy-ios-row" data-agy-act="icloud">
                <span style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <span class="agy-row-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg></span>
                  <span style="font-size:14px;font-weight:500;">Kelola iCloud Hide My Email</span>
                </span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:var(--ios-label-3);"><path d="m9 18 6-6-6-6"/></svg>
              </button>
            </div>
          </div>

          <div>
            <div class="agy-settings-group-label">Otorisasi &amp; Token Outlook</div>
            <div class="agy-glass-platter">
              <button type="button" class="agy-ios-row" data-agy-act="refresh">
                <span style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <span class="agy-row-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg></span>
                  <span style="font-size:14px;font-weight:500;">Kelola Penyegaran Token</span>
                </span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:var(--ios-label-3);"><path d="m9 18 6-6-6-6"/></svg>
              </button>
              <button type="button" class="agy-ios-row" data-agy-act="strategy">
                <span style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <span class="agy-row-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></span>
                  <span style="font-size:14px;font-weight:500;">Strategi Penyegaran Otomatis</span>
                </span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:var(--ios-label-3);"><path d="m9 18 6-6-6-6"/></svg>
              </button>
              <button type="button" class="agy-ios-row" data-agy-act="outlookUpload">
                <span style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <span class="agy-row-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg></span>
                  <span style="font-size:14px;font-weight:500;">Antrean OAuth Akun Outlook</span>
                </span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:var(--ios-label-3);"><path d="m9 18 6-6-6-6"/></svg>
              </button>
            </div>
          </div>

          <div>
            <div class="agy-settings-group-label">Distribusi &amp; Berbagi</div>
            <div class="agy-glass-platter">
              <button type="button" class="agy-ios-row" data-agy-act="forwarding">
                <span style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <span class="agy-row-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><polyline points="15 17 20 12 15 7"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/></svg></span>
                  <span style="font-size:14px;font-weight:500;">Konsol Penerusan Email</span>
                </span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:var(--ios-label-3);"><path d="m9 18 6-6-6-6"/></svg>
              </button>
              <button type="button" class="agy-ios-row" data-agy-act="shares">
                <span style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <span class="agy-row-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" x2="15.42" y1="13.51" y2="17.49"/><line x1="15.41" x2="8.59" y1="6.51" y2="10.49"/></svg></span>
                  <span style="font-size:14px;font-weight:500;">Tautan Berbagi Kotak Masuk</span>
                </span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:var(--ios-label-3);"><path d="m9 18 6-6-6-6"/></svg>
              </button>
              <button type="button" class="agy-ios-row" data-agy-act="tempmailApi">
                <span style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <span class="agy-row-icon" style="background:rgba(16,185,129,0.14);color:#10b981;"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg></span>
                  <span style="display:flex;flex-direction:column;min-width:0;">
                    <span style="font-size:14px;font-weight:600;">API Developer Temp Mail</span>
                    <span style="font-size:11.5px;color:var(--ios-label-2);">Buat &amp; baca Temp Mail via REST API (terisolasi aman)</span>
                  </span>
                </span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:var(--ios-label-3);"><path d="m9 18 6-6-6-6"/></svg>
              </button>
            </div>
          </div>

          <div>
            <div class="agy-settings-group-label">Sistem</div>
            <div class="agy-glass-platter">
              <button type="button" class="agy-ios-row" data-agy-act="tags">
                <span style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <span class="agy-row-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z"/><circle cx="7.5" cy="7.5" r=".5" fill="currentColor"/></svg></span>
                  <span style="font-size:14px;font-weight:500;">Kelola Label</span>
                </span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:var(--ios-label-3);"><path d="m9 18 6-6-6-6"/></svg>
              </button>
              <button type="button" class="agy-ios-row" data-agy-act="export">
                <span style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <span class="agy-row-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg></span>
                  <span style="font-size:14px;font-weight:500;">Ekspor Akun Email</span>
                </span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:var(--ios-label-3);"><path d="m9 18 6-6-6-6"/></svg>
              </button>
              <button type="button" class="agy-ios-row" data-agy-act="settings">
                <span style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <span class="agy-row-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></span>
                  <span style="font-size:14px;font-weight:500;">Pengaturan Umum Sistem</span>
                </span>
                <span style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                  <span class="agy-tabular" style="font-size:12px;color:var(--ios-label-2);">${esc(verText)}</span>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="color:var(--ios-label-3);"><path d="m9 18 6-6-6-6"/></svg>
                </span>
              </button>
              <button type="button" class="agy-ios-row" data-agy-act="logout" style="color:var(--ios-destructive);">
                <span style="display:flex;align-items:center;gap:12px;min-width:0;">
                  <span class="agy-row-icon" style="background:var(--ios-destructive-soft);color:var(--ios-destructive);"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" x2="9" y1="12" y2="12"/></svg></span>
                  <span style="font-size:14px;font-weight:600;">Keluar</span>
                </span>
              </button>
            </div>
          </div>
        </div>
      `;
      mainContainer.appendChild(sp);
    }

    // D. Floating 4-Tab Liquid Glass Capsule Dock (#agyMobileDock)
    if (!document.getElementById('agyMobileDock')) {
      const dock = document.createElement('nav');
      dock.id = 'agyMobileDock';
      dock.className = 'agy-glass-chrome';
      dock.setAttribute('aria-label', 'Navigasi utama');
      dock.innerHTML = `
        <span class="agy-glass-fx" aria-hidden="true"></span>
        <button type="button" class="agy-dock-tab is-active" data-dock-tab="accounts">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          <span id="agyDockAccText" class="agy-tabular">Akun</span>
        </button>
        <button type="button" class="agy-dock-tab" data-dock-tab="tempmail">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>
          <span>Temp Mail</span>
        </button>
        <button type="button" class="agy-dock-tab" data-dock-tab="inbox">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>
          <span>Kotak Masuk</span>
        </button>
        <button type="button" class="agy-dock-tab" data-dock-tab="settings">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          <span>Setelan</span>
        </button>
      `;
      document.body.appendChild(dock);
    }

    // E. Group Switcher Frosted Bottom Sheet (#agyGroupSheet)
    if (!document.getElementById('agyGroupSheet')) {
      const gs = document.createElement('div');
      gs.id = 'agyGroupSheet';
      gs.className = 'agy-sheet-scrim';
      gs.innerHTML = `
        <div class="agy-sheet-panel" id="agyGroupSheetPanel">
          <span class="agy-glass-fx" aria-hidden="true"></span>
          <div class="agy-sheet-grabber"></div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:0 4px;">
            <h2 style="margin:0;font-size:17px;font-weight:700;">Pilih Grup Akun</h2>
            <div style="display:flex;align-items:center;gap:8px;">
              <button type="button" id="agyNewGroupBtn" class="agy-ios-link-btn">+ Grup Baru</button>
              <button type="button" id="agyCloseGroupSheetBtn" class="agy-pill-btn agy-icon-pill" style="width:30px;height:30px;color:var(--ios-label-2);" aria-label="Tutup">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
              </button>
            </div>
          </div>
          <div id="agyGroupSheetList" class="agy-glass-platter" style="max-height:55dvh;overflow-y:auto;"></div>
        </div>
      `;
      document.body.appendChild(gs);
    }

    // F. Guided Temp Mail Creator Frosted Bottom Sheet (#agyTempSheet)
    if (!document.getElementById('agyTempSheet')) {
      const ts = document.createElement('div');
      ts.id = 'agyTempSheet';
      ts.className = 'agy-sheet-scrim';
      ts.innerHTML = `
        <div class="agy-sheet-panel" id="agyTempSheetPanel">
          <span class="agy-glass-fx" aria-hidden="true"></span>
          <div class="agy-sheet-grabber"></div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:0 4px;">
            <div>
              <h2 style="margin:0;font-size:17px;font-weight:700;">Buat Temp Mail</h2>
              <p style="margin:2px 0 0;font-size:12px;color:var(--ios-label-2);">Pilih sesuai kebutuhan, otomatis tersalin</p>
            </div>
            <button type="button" id="agyCloseTempSheetBtn" class="agy-pill-btn agy-icon-pill" style="width:30px;height:30px;color:var(--ios-label-2);" aria-label="Tutup">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
          </div>

          <!-- 3 Plain-Language Options -->
          <div class="agy-glass-platter">
            <button type="button" class="agy-ios-row" data-creator-prov="cloudflare">
              <span style="display:flex;align-items:center;gap:11px;min-width:0;">
                <span class="agy-row-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg></span>
                <span style="display:flex;flex-direction:column;min-width:0;">
                  <span style="display:flex;align-items:center;gap:6px;">
                    <span style="font-size:14px;font-weight:600;">Domain Sendiri</span>
                    <span style="padding:1px 7px;border-radius:999px;font-size:10px;font-weight:600;background:var(--ios-tint-soft);color:var(--ios-tint);">Durasi Kustom</span>
                  </span>
                  <span style="font-size:11.5px;color:var(--ios-label-2);">Privat pakai domain Cloudflare · default 24 jam &amp; bisa dibagikan</span>
                </span>
              </span>
              <span id="agyRadio-cloudflare" style="width:20px;height:20px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"></span>
            </button>

            <button type="button" class="agy-ios-row" data-creator-prov="tempmail_org">
              <span style="display:flex;align-items:center;gap:11px;min-width:0;">
                <span class="agy-row-icon" style="background:rgba(16,185,129,0.14);color:#10b981;"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg></span>
                <span style="display:flex;flex-direction:column;min-width:0;">
                  <span style="display:flex;align-items:center;gap:6px;">
                    <span style="font-size:14px;font-weight:600;">Temp-Mail.org</span>
                    <span style="padding:1px 7px;border-radius:999px;font-size:10px;font-weight:600;background:rgba(16,185,129,0.14);color:#10b981;">10 Domain</span>
                  </span>
                  <span style="font-size:11.5px;color:var(--ios-label-2);">Domain publik aktif, bisa pilih nama acak atau kustom</span>
                </span>
              </span>
              <span id="agyRadio-tempmail_org" style="width:20px;height:20px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"></span>
            </button>

            <button type="button" class="agy-ios-row" data-creator-prov="gptmail">
              <span style="display:flex;align-items:center;gap:11px;min-width:0;">
                <span class="agy-row-icon" style="background:var(--glass-field);color:var(--ios-label);"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg></span>
                <span style="display:flex;flex-direction:column;min-width:0;">
                  <span style="font-size:14px;font-weight:600;">Instan 1-Klik</span>
                  <span style="font-size:11.5px;color:var(--ios-label-2);">Langsung jadi alamat acak tanpa daftar / domain</span>
                </span>
              </span>
              <span id="agyRadio-gptmail" style="width:20px;height:20px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"></span>
            </button>

            <button type="button" class="agy-ios-row" data-creator-prov="duckmail">
              <span style="display:flex;align-items:center;gap:11px;min-width:0;">
                <span class="agy-row-icon" style="background:var(--glass-field);color:var(--ios-label);"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg></span>
                <span style="display:flex;flex-direction:column;min-width:0;">
                  <span style="font-size:14px;font-weight:600;">Simpan 3 Hari</span>
                  <span style="font-size:11.5px;color:var(--ios-label-2);">Pilih nama sendiri + sandi otomatis (DuckMail)</span>
                </span>
              </span>
              <span id="agyRadio-duckmail" style="width:20px;height:20px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"></span>
            </button>
          </div>

          <!-- Config Box: Cloudflare Own Domain -->
          <div id="agyCfg-cloudflare" class="agy-glass-platter" style="padding:12px;display:flex;flex-direction:column;gap:10px;">
            <div id="agyCfReadyBox" style="display:flex;flex-direction:column;gap:9px;">
              <div class="agy-seg-track" style="grid-template-columns:repeat(3,minmax(0,1fr));">
                <button type="button" class="agy-seg-btn is-active" data-cf-namemode="random">Nama Acak</button>
                <button type="button" class="agy-seg-btn" data-cf-namemode="custom">Tulis Nama</button>
                <button type="button" class="agy-seg-btn" data-cf-namemode="ai">Nama AI</button>
              </div>
              <input id="agyCfCustomInput" type="text" class="agy-input" placeholder="Ketik nama depan, mis: promo.toko" style="display:none;">
              <div style="display:flex;gap:8px;">
                <select id="agyCfDomainSelect" class="agy-input" style="flex:1;"></select>
                <select id="agyCfCountSelect" class="agy-input agy-tabular" style="width:104px;flex-shrink:0;">
                  <option value="1">1 email</option>
                  <option value="3">3 email</option>
                  <option value="5">5 email</option>
                  <option value="10">10 email</option>
                  <option value="25">25 email</option>
                </select>
              </div>
              <div style="display:flex;gap:8px;align-items:center;">
                <select id="agyCfTtlSelect" class="agy-input" style="flex:1;font-size:13px;">
                  <option value="1440" selected>Masa aktif: 24 Jam (Default)</option>
                  <option value="60">Masa aktif: 1 Jam</option>
                  <option value="4320">Masa aktif: 3 Hari</option>
                  <option value="10080">Masa aktif: 7 Hari</option>
                  <option value="43200">Masa aktif: 30 Hari</option>
                  <option value="never">Masa aktif: Permanen (Tanpa Batas)</option>
                  <option value="custom">Masa aktif: Kustom Menit...</option>
                </select>
                <input id="agyCfTtlCustomInput" type="number" min="1" step="1" value="180" class="agy-input agy-tabular" placeholder="Menit" style="width:104px;flex-shrink:0;display:none;">
              </div>
              <div style="padding:8px 10px 8px 12px;border-radius:11px;background:var(--ios-tint-soft);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;">
                <span style="color:var(--ios-label-2);flex-shrink:0;">Hasil:</span>
                <span id="agyCfLivePreview" class="agy-tabular" style="font-weight:600;color:var(--ios-tint);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;text-align:right;">acak@domain</span>
                <button type="button" id="agyCfRollBtn" style="height:24px;padding:0 8px;border-radius:999px;border:none;background:var(--ios-tint);color:#fff;font-size:11px;font-weight:600;cursor:pointer;flex-shrink:0;">Acak</button>
              </div>
              <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:2px 2px 0;font-size:12px;color:var(--ios-label-2);cursor:pointer;user-select:none;">
                <span style="display:flex;align-items:center;gap:7px;">
                  <input id="agyCfShareAfterCreate" type="checkbox" style="width:15px;height:15px;accent-color:var(--ios-tint);">
                  <span>Langsung buat link berbagi untuk orang lain</span>
                </span>
                <span id="agyCfTtlSummaryTag" class="agy-tabular" style="font-weight:600;color:var(--ios-tint);font-size:11.5px;">24 Jam</span>
              </label>
            </div>

            <div id="agyCfEmptyBox" style="display:none;flex-direction:column;gap:10px;">
              <div style="font-size:12px;line-height:1.45;color:var(--ios-label-2);">
                Domain Cloudflare belum dihubungkan. Masukkan <strong>Domain Worker</strong> &amp; <strong>Sandi Admin</strong> sekali saja untuk membuat temp mail tak terbatas dengan domain sendiri.
              </div>
              <div style="display:flex;gap:8px;">
                <button type="button" id="agyJumpCfSetupBtn" class="agy-tint-btn" style="flex:1;font-size:12.5px;">Hubungkan Domain Cloudflare</button>
                <button type="button" id="agyFallbackInstantBtn" class="agy-pill-btn" style="font-size:12px;">Pakai Instan Dulu</button>
              </div>
            </div>
          </div>

          <!-- Config Box: Temp-Mail.org (RapidAPI) -->
          <div id="agyCfg-tempmail_org" class="agy-glass-platter" style="padding:12px;display:none;flex-direction:column;gap:9px;">
            <div class="agy-seg-track" style="grid-template-columns:repeat(2,minmax(0,1fr));">
              <button type="button" class="agy-seg-btn is-active" data-tmorg-namemode="random">Nama Acak</button>
              <button type="button" class="agy-seg-btn" data-tmorg-namemode="custom">Tulis Nama</button>
            </div>
            <input id="agyTmOrgCustomInput" type="text" class="agy-input" placeholder="Ketik nama depan, mis: daftar.akun" style="display:none;">
            <select id="agyTmOrgDomainSelect" class="agy-input" style="width:100%;"></select>
            <div style="padding:8px 10px 8px 12px;border-radius:11px;background:rgba(16,185,129,0.12);display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;">
              <span style="color:var(--ios-label-2);flex-shrink:0;">Hasil:</span>
              <span id="agyTmOrgLivePreview" class="agy-tabular" style="font-weight:600;color:#10b981;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;text-align:right;">acak@cevipsa.com</span>
              <button type="button" id="agyTmOrgRollBtn" style="height:24px;padding:0 8px;border-radius:999px;border:none;background:#10b981;color:#fff;font-size:11px;font-weight:600;cursor:pointer;flex-shrink:0;">Acak</button>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 2px 0;font-size:11.5px;color:var(--ios-label-2);">
              <span>Proteksi $0 (maks 80/100 req/24j)</span>
              <span id="agyTmOrgQuotaBadge" class="agy-tabular" style="font-weight:600;color:#10b981;">Sisa 80/80 req</span>
            </div>
          </div>

          <!-- Config Box: GPTMail 1-Click -->
          <div id="agyCfg-gptmail" class="agy-glass-platter" style="padding:12px;display:none;font-size:12px;line-height:1.45;color:var(--ios-label-2);">
            Tanpa perlu mengisi apa pun. Ketuk tombol di bawah untuk langsung membuat alamat publik baru dan menyalinnya otomatis.
          </div>

          <!-- Config Box: DuckMail 3-Day -->
          <div id="agyCfg-duckmail" class="agy-glass-platter" style="padding:12px;display:none;flex-direction:column;gap:8px;">
            <div style="display:flex;gap:8px;">
              <input id="agyDuckUser" type="text" class="agy-input" placeholder="nama-alamat" style="flex:1;">
              <select id="agyDuckDomain" class="agy-input" style="width:150px;flex-shrink:0;"></select>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;font-size:12px;color:var(--ios-label-2);padding:0 2px;">
              <span>Sandi otomatis: <strong id="agyDuckPassText" class="agy-tabular" style="color:var(--ios-label);"></strong></span>
              <button type="button" id="agyCopyDuckPassBtn" class="agy-ios-link-btn" style="font-size:12px !important;">Salin Sandi</button>
            </div>
          </div>

          <button type="button" id="agyCreateTempSubmitBtn" class="agy-tint-btn" style="height:44px;width:100%;font-size:14.5px;">
            Buat &amp; Salin Temp Mail
          </button>
        </div>
      `;
      document.body.appendChild(ts);
    }

    // G. In-Place Mailbox Switcher Sheet on Kotak Masuk (#agyMailboxSheet)
    if (!document.getElementById('agyMailboxSheet')) {
      const ms = document.createElement('div');
      ms.id = 'agyMailboxSheet';
      ms.className = 'agy-sheet-scrim';
      ms.innerHTML = `
        <div class="agy-sheet-panel" id="agyMailboxSheetPanel">
          <span class="agy-glass-fx" aria-hidden="true"></span>
          <div class="agy-sheet-grabber"></div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:0 4px;">
            <div>
              <h2 style="margin:0;font-size:17px;font-weight:700;">Pilih Email Aktif</h2>
              <p style="margin:2px 0 0;font-size:12px;color:var(--ios-label-2);">Ganti kotak masuk langsung tanpa pindah halaman</p>
            </div>
            <button type="button" id="agyCloseMailboxSheetBtn" class="agy-pill-btn agy-icon-pill" style="width:30px;height:30px;color:var(--ios-label-2);" aria-label="Tutup">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
          </div>
          <input id="agyMailboxSearch" type="search" class="agy-input" placeholder="Cari alamat Outlook atau Temp Mail...">
          <div class="agy-seg-track" style="grid-template-columns:repeat(3,minmax(0,1fr));">
            <button type="button" class="agy-seg-btn is-active" data-mb-scope="all">Semua</button>
            <button type="button" class="agy-seg-btn" data-mb-scope="outlook">Outlook</button>
            <button type="button" class="agy-seg-btn" data-mb-scope="temp">Temp Mail</button>
          </div>
          <div id="agyMailboxSheetList" class="agy-glass-platter" style="max-height:52dvh;overflow-y:auto;"></div>
        </div>
      `;
      document.body.appendChild(ms);
    }

    // H. Domain Filter Dropdown Sheet on Temp Mail (#agyDomainSheet)
    if (!document.getElementById('agyDomainSheet')) {
      const ds = document.createElement('div');
      ds.id = 'agyDomainSheet';
      ds.className = 'agy-sheet-scrim';
      ds.innerHTML = `
        <div class="agy-sheet-panel" id="agyDomainSheetPanel">
          <span class="agy-glass-fx" aria-hidden="true"></span>
          <div class="agy-sheet-grabber"></div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:0 4px;">
            <div>
              <h2 style="margin:0;font-size:17px;font-weight:700;">Filter Domain Temp Mail</h2>
              <p style="margin:2px 0 0;font-size:12px;color:var(--ios-label-2);">Tampilkan alamat berdasarkan domain</p>
            </div>
            <button type="button" id="agyCloseDomainSheetBtn" class="agy-pill-btn agy-icon-pill" style="width:30px;height:30px;color:var(--ios-label-2);" aria-label="Tutup">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
          </div>
          <div id="agyDomainSheetList" class="agy-glass-platter" style="max-height:54dvh;overflow-y:auto;"></div>
          <button type="button" id="agyManageDomainsLink" class="agy-ios-link-btn" style="text-align:center;padding:6px 0 !important;">
            Kelola Pengaturan Domain Cloudflare →
          </button>
        </div>
      `;
      document.body.appendChild(ds);
    }

    // I. Custom TTL Adjuster Sheet/Modal for Existing Cloudflare Addresses (#agyCfTtlSheet)
    if (!document.getElementById('agyCfTtlSheet')) {
      const ttlModal = document.createElement('div');
      ttlModal.id = 'agyCfTtlSheet';
      ttlModal.className = 'agy-sheet-scrim';
      ttlModal.innerHTML = `
        <div class="agy-sheet-panel" id="agyCfTtlSheetPanel">
          <span class="agy-glass-fx" aria-hidden="true"></span>
          <div class="agy-sheet-grabber"></div>
          <div style="display:flex;align-items:center;justify-content:space-between;padding:0 4px;">
            <div style="min-width:0;">
              <h2 style="margin:0;font-size:17px;font-weight:700;">Atur Masa Aktif Email</h2>
              <p id="agyCfTtlTargetEmail" style="margin:2px 0 0;font-size:12px;color:var(--ios-tint);font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;"></p>
            </div>
            <button type="button" id="agyCloseCfTtlSheetBtn" class="agy-pill-btn agy-icon-pill" style="width:30px;height:30px;color:var(--ios-label-2);" aria-label="Tutup">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
          </div>
          <div class="agy-glass-platter" style="padding:12px;display:flex;flex-direction:column;gap:10px;">
            <select id="agyEditCfTtlSelect" class="agy-input">
              <option value="60">1 Jam dari sekarang</option>
              <option value="1440" selected>24 Jam dari sekarang</option>
              <option value="4320">3 Hari dari sekarang</option>
              <option value="10080">7 Hari dari sekarang</option>
              <option value="43200">30 Hari dari sekarang</option>
              <option value="never">Permanen (Tidak Dihapus Otomatis)</option>
              <option value="custom">Kustom Menit...</option>
            </select>
            <input id="agyEditCfTtlCustom" type="number" min="1" step="1" value="180" class="agy-input agy-tabular" placeholder="Durasi dalam menit (mis: 180)" style="display:none;">
            <div style="font-size:11.5px;line-height:1.45;color:var(--ios-label-2);">
              Saat masa aktif habis, alamat beserta seluruh isi pesannya di Cloudflare D1 &amp; VPS akan dihapus otomatis.
            </div>
          </div>
          <button type="button" id="agySaveCfTtlBtn" class="agy-tint-btn" style="height:44px;width:100%;font-size:14.5px;">
            Simpan Masa Aktif
          </button>
        </div>
      `;
      document.body.appendChild(ttlModal);
    }

    // J. Secure Temp Mail Developer API Manager Sheet/Dialog (#agyApiKeysSheet)
    if (!document.getElementById('agyApiKeysSheet')) {
      const apiModal = document.createElement('div');
      apiModal.id = 'agyApiKeysSheet';
      apiModal.className = 'agy-sheet-scrim';
      apiModal.innerHTML = `
        <div class="agy-sheet-panel agy-api-sheet-wide" id="agyApiKeysSheetPanel">
          <span class="agy-glass-fx" aria-hidden="true"></span>
          <div class="agy-sheet-grabber"></div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 2px;flex-shrink:0;">
            <div style="min-width:0;">
              <h2 style="margin:0;font-size:18px;font-weight:700;letter-spacing:-0.018em;">API Temp Mail</h2>
              <p style="margin:2px 0 0;font-size:12px;color:var(--ios-label-2);">Terisolasi aman dari akun Outlook &amp; Gmail</p>
            </div>
            <button type="button" id="agyCloseApiKeysSheetBtn" class="agy-pill-btn agy-icon-pill" style="width:32px;height:32px;color:var(--ios-label-2);" aria-label="Tutup">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
          </div>

          <div class="agy-seg-track" style="grid-template-columns:repeat(3,minmax(0,1fr));flex-shrink:0;">
            <button type="button" class="agy-seg-btn is-active" data-api-tab="keys" id="agyApiTabBtnKeys">Kunci API</button>
            <button type="button" class="agy-seg-btn" data-api-tab="create" id="agyApiTabBtnCreate">+ Buat Baru</button>
            <button type="button" class="agy-seg-btn" data-api-tab="docs" id="agyApiTabBtnDocs">Endpoint</button>
          </div>

          <div class="agy-api-scroll-body">
            <!-- TAB 1: Active Keys & Newly Created Token Spotlight -->
            <div class="agy-api-pane is-active" id="agyApiPane-keys">
              <div id="agyNewApiKeyRevealBox" class="agy-api-card" style="display:none;padding:13px 14px;border:1px solid rgba(16,185,129,0.40);background:rgba(16,185,129,0.09);flex-direction:column;gap:9px;">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                  <span style="font-size:12.5px;font-weight:700;color:#10b981;">Token Baru · Simpan sekarang (tampil 1x)</span>
                  <button type="button" id="agyDismissNewApiKeyBtn" style="border:none;background:transparent;color:var(--ios-label-2);font-size:11.5px;cursor:pointer;padding:0;">Tutup</button>
                </div>
                <input id="agyNewApiKeyValue" type="text" readonly class="agy-api-field agy-tabular" style="height:40px !important;min-height:40px !important;font-size:12px !important;font-family:ui-monospace,SFMono-Regular,Menlo,monospace !important;">
                <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;">
                  <button type="button" id="agyCopyNewApiKeyBtn" class="agy-tint-btn" style="height:36px;font-size:12.5px;background:#10b981 !important;">Salin Token</button>
                  <button type="button" id="agyCopyCurlCreateBtn" class="agy-pill-btn" style="height:36px;font-size:12.5px;">Salin Contoh cURL</button>
                </div>
              </div>

              <div id="agyApiKeysListBox" style="display:flex;flex-direction:column;gap:10px;"></div>
            </div>

            <!-- TAB 2: Clean Progressive-Disclosure Key Creator -->
            <div class="agy-api-pane" id="agyApiPane-create">
              <div class="agy-api-card" style="padding:14px;">
                <label class="agy-api-field-label" for="agyApiKeyNameInput">Nama Aplikasi / Script</label>
                <input id="agyApiKeyNameInput" type="text" class="agy-api-field" maxlength="64" placeholder="Contoh: Bot Registrasi / n8n">
              </div>

              <div class="agy-api-card" style="overflow:hidden;">
                <button type="button" class="agy-ios-row" data-api-preset="standard">
                  <span style="display:flex;align-items:center;gap:11px;min-width:0;">
                    <span class="agy-row-icon"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/></svg></span>
                    <span style="display:flex;flex-direction:column;min-width:0;">
                      <span style="display:flex;align-items:center;gap:6px;">
                        <span style="font-size:14px;font-weight:600;">Standar Aman</span>
                        <span style="padding:1px 7px;border-radius:999px;font-size:10px;font-weight:600;background:var(--ios-tint-soft);color:var(--ios-tint);">Rekomendasi</span>
                      </span>
                      <span style="font-size:11.5px;color:var(--ios-label-2);line-height:1.35;">Hanya akses email milik key ini · Maks 24 jam · 100/hari</span>
                    </span>
                  </span>
                  <span id="agyApiPresetRadio-standard" style="width:20px;height:20px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"></span>
                </button>

                <button type="button" class="agy-ios-row" data-api-preset="custom">
                  <span style="display:flex;align-items:center;gap:11px;min-width:0;">
                    <span class="agy-row-icon" style="background:var(--glass-field);color:var(--ios-label);"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><line x1="4" x2="20" y1="21" y2="21"/><line x1="4" x2="20" y1="14" y2="14"/><line x1="4" x2="20" y1="7" y2="7"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="14" r="2"/><circle cx="11" cy="21" r="2"/></svg></span>
                    <span style="display:flex;flex-direction:column;min-width:0;">
                      <span style="font-size:14px;font-weight:600;">Kustomisasi Aturan</span>
                      <span style="font-size:11.5px;color:var(--ios-label-2);line-height:1.35;">Atur izin, masa aktif email, provider &amp; filter domain</span>
                    </span>
                  </span>
                  <span id="agyApiPresetRadio-custom" style="width:20px;height:20px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;"></span>
                </button>
              </div>

              <div id="agyApiAdvancedBox" class="agy-api-card" style="display:none;padding:14px;flex-direction:column;gap:12px;">
                <div class="agy-api-grid-2">
                  <div>
                    <label class="agy-api-field-label" for="agyApiKeyScopeSelect">Cakupan Isolasi</label>
                    <select id="agyApiKeyScopeSelect" class="agy-api-field">
                      <option value="own_only" selected>Hanya Email Key Ini</option>
                      <option value="all_temp">Semua Temp Mail</option>
                    </select>
                  </div>
                  <div>
                    <label class="agy-api-field-label" for="agyApiKeyPermSelect">Izin Operasi</label>
                    <select id="agyApiKeyPermSelect" class="agy-api-field">
                      <option value="readwrite" selected>Buat, Baca &amp; Hapus</option>
                      <option value="readonly">Baca Saja</option>
                    </select>
                  </div>
                </div>

                <div class="agy-api-grid-2">
                  <div>
                    <label class="agy-api-field-label" for="agyApiKeyMaxTtlSelect">Maks Umur Email</label>
                    <select id="agyApiKeyMaxTtlSelect" class="agy-api-field">
                      <option value="60">1 Jam</option>
                      <option value="1440" selected>24 Jam (Default)</option>
                      <option value="4320">3 Hari</option>
                      <option value="10080">7 Hari</option>
                      <option value="43200">30 Hari</option>
                      <option value="0">Izinkan Permanen</option>
                    </select>
                  </div>
                  <div>
                    <label class="agy-api-field-label" for="agyApiKeyDailyCapSelect">Kuota Buat / 24 Jam</label>
                    <select id="agyApiKeyDailyCapSelect" class="agy-api-field agy-tabular">
                      <option value="25">25 email / hari</option>
                      <option value="100" selected>100 email / hari</option>
                      <option value="300">300 email / hari</option>
                      <option value="1000">1.000 email / hari</option>
                    </select>
                  </div>
                </div>

                <div>
                  <span class="agy-api-field-label">Provider yang Diizinkan</span>
                  <div class="agy-api-chip-wrap" id="agyApiProvChips">
                    <button type="button" class="agy-api-chip is-on" data-api-prov="cloudflare">Domain Sendiri</button>
                    <button type="button" class="agy-api-chip is-on" data-api-prov="gptmail">GPTMail</button>
                    <button type="button" class="agy-api-chip is-on" data-api-prov="duckmail">DuckMail</button>
                    <button type="button" class="agy-api-chip" data-api-prov="tempmail_org">Temp-Mail.org ($0)</button>
                  </div>
                </div>

                <div>
                  <span class="agy-api-field-label">Filter Domain Sendiri</span>
                  <div class="agy-api-chip-wrap" id="agyApiCfDomainChips">
                    <button type="button" class="agy-api-chip is-on" data-api-dom="*">Semua Domain</button>
                  </div>
                </div>
              </div>

              <button type="button" id="agyCreateApiKeyBtn" class="agy-tint-btn" style="height:46px;width:100%;font-size:14.5px;">
                Buat &amp; Salin Kunci API
              </button>
            </div>

            <!-- TAB 3: Clean Interactive Endpoint Cards (Zero Overflow) -->
            <div class="agy-api-pane" id="agyApiPane-docs">
              <div class="agy-api-card" style="padding:11px 13px;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                <div style="min-width:0;">
                  <div style="font-size:11px;font-weight:600;color:var(--ios-label-2);">Header Autentikasi Wajib</div>
                  <div class="agy-api-path" style="font-size:11.5px;color:var(--ios-tint);margin-top:2px;">Authorization: Bearer brm_live_...</div>
                </div>
              </div>

              <div class="agy-api-card" style="padding:13px 14px;display:flex;flex-direction:column;gap:11px;">
                <div style="display:flex;flex-direction:column;gap:5px;padding-bottom:11px;border-bottom:0.5px solid var(--ios-sep);">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <span style="display:inline-flex;align-items:center;gap:7px;min-width:0;">
                      <span class="agy-api-method agy-api-method--post">POST</span>
                      <span class="agy-api-path">/api/v1/tempmail/emails</span>
                    </span>
                    <button type="button" class="agy-pill-btn" data-copy-doc-curl="create" style="height:27px;padding:0 10px;font-size:11.5px;flex-shrink:0;">Salin cURL</button>
                  </div>
                  <div style="font-size:12px;color:var(--ios-label-2);line-height:1.4;">Buat alamat baru (otomatis nama acak Indonesia, atau kirim <code>domain</code>, <code>username</code>, <code>ttl_minutes</code>).</div>
                </div>

                <div style="display:flex;flex-direction:column;gap:5px;padding-bottom:11px;border-bottom:0.5px solid var(--ios-sep);">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <span style="display:inline-flex;align-items:center;gap:7px;min-width:0;">
                      <span class="agy-api-method agy-api-method--get">GET</span>
                      <span class="agy-api-path">/api/v1/tempmail/emails/{email}/wait</span>
                    </span>
                    <button type="button" class="agy-pill-btn" data-copy-doc-curl="wait" style="height:27px;padding:0 10px;font-size:11.5px;flex-shrink:0;">Salin cURL</button>
                  </div>
                  <div style="font-size:12px;color:var(--ios-label-2);line-height:1.4;">Long-polling tunggu email / OTP baru secara real-time tanpa loop (<code>?timeout=25&amp;otp_only=1</code>).</div>
                </div>

                <div style="display:flex;flex-direction:column;gap:5px;padding-bottom:11px;border-bottom:0.5px solid var(--ios-sep);">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <span style="display:inline-flex;align-items:center;gap:7px;min-width:0;">
                      <span class="agy-api-method agy-api-method--get">GET</span>
                      <span class="agy-api-path">/api/v1/tempmail/emails/{email}/messages</span>
                    </span>
                    <button type="button" class="agy-pill-btn" data-copy-doc-curl="messages" style="height:27px;padding:0 10px;font-size:11.5px;flex-shrink:0;">Salin cURL</button>
                  </div>
                  <div style="font-size:12px;color:var(--ios-label-2);line-height:1.4;">Baca kotak masuk &amp; ekstrak kode verifikasi otomatis di field <code>latest_otp</code>.</div>
                </div>

                <div style="display:flex;flex-direction:column;gap:5px;padding-bottom:11px;border-bottom:0.5px solid var(--ios-sep);">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <span style="display:inline-flex;align-items:center;gap:7px;min-width:0;">
                      <span class="agy-api-method agy-api-method--get">GET</span>
                      <span class="agy-api-path">/api/v1/tempmail/domains</span>
                    </span>
                    <button type="button" class="agy-pill-btn" data-copy-doc-curl="domains" style="height:27px;padding:0 10px;font-size:11.5px;flex-shrink:0;">Salin cURL</button>
                  </div>
                  <div style="font-size:12px;color:var(--ios-label-2);line-height:1.4;">Lihat daftar domain aktif &amp; sisa kuota harian Kunci API.</div>
                </div>

                <div style="display:flex;flex-direction:column;gap:5px;">
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
                    <span style="display:inline-flex;align-items:center;gap:7px;min-width:0;">
                      <span class="agy-api-method agy-api-method--del">DEL</span>
                      <span class="agy-api-path">/api/v1/tempmail/emails/{email}</span>
                    </span>
                    <button type="button" class="agy-pill-btn" data-copy-doc-curl="delete" style="height:27px;padding:0 10px;font-size:11.5px;flex-shrink:0;">Salin cURL</button>
                  </div>
                  <div style="font-size:12px;color:var(--ios-label-2);line-height:1.4;">Hapus alamat beserta seluruh pesannya dari VPS &amp; Cloudflare D1.</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(apiModal);
    }

    // K. Cross-Account Unified Search & Recent Inbox Sheet/Dialog (#agyUnifiedSearchSheet)
    if (!document.getElementById('agyUnifiedSearchSheet')) {
      const uniModal = document.createElement('div');
      uniModal.id = 'agyUnifiedSearchSheet';
      uniModal.className = 'agy-sheet-scrim';
      uniModal.innerHTML = `
        <div class="agy-sheet-panel agy-api-sheet-wide" id="agyUnifiedSearchSheetPanel">
          <span class="agy-glass-fx" aria-hidden="true"></span>
          <div class="agy-sheet-grabber"></div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 2px;flex-shrink:0;">
            <div style="min-width:0;">
              <h2 style="margin:0;font-size:18px;font-weight:700;letter-spacing:-0.018em;">Cari Semua Pesan</h2>
              <p style="margin:2px 0 0;font-size:12px;color:var(--ios-label-2);">Kotak masuk gabungan Outlook, Gmail &amp; Temp Mail</p>
            </div>
            <button type="button" id="agyCloseUnifiedSearchBtn" class="agy-pill-btn agy-icon-pill" style="width:32px;height:32px;color:var(--ios-label-2);" aria-label="Tutup">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
            </button>
          </div>

          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
            <input id="agyUnifiedSearchInput" type="search" class="agy-api-field" placeholder="Cari subjek, pengirim, kode OTP, atau email..." style="flex:1;min-width:0;height:40px !important;min-height:40px !important;">
            <button type="button" id="agyUnifiedLiveScanBtn" class="agy-tint-btn" style="height:40px;padding:0 13px;font-size:12.5px;flex-shrink:0;" title="Tarik pesan terbaru langsung dari seluruh akun aktif">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>
              <span id="agyUnifiedLiveScanLabel">Pindai Live</span>
            </button>
          </div>

          <div class="agy-seg-track" style="grid-template-columns:repeat(3,minmax(0,1fr));flex-shrink:0;">
            <button type="button" class="agy-seg-btn is-active" data-uni-scope="all">Semua</button>
            <button type="button" class="agy-seg-btn" data-uni-scope="regular">Outlook &amp; Gmail</button>
            <button type="button" class="agy-seg-btn" data-uni-scope="temp">Temp Mail</button>
          </div>

          <div id="agyUnifiedSearchMeta" style="font-size:11.5px;color:var(--ios-label-2);padding:0 3px;flex-shrink:0;line-height:1.35;">
            Menampilkan pesan terbaru lintas akun
          </div>

          <div class="agy-api-scroll-body">
            <div id="agyUnifiedResultsBox" style="display:flex;flex-direction:column;gap:9px;"></div>
          </div>
        </div>
      `;
      document.body.appendChild(uniModal);
    }

    wireEvents();
  }

  /* ------------------------------------------------------------------------
     2. Wire UI Events & State Synchronization
     ------------------------------------------------------------------------ */
  function wireEvents() {
    document.getElementById('agyGroupPillBtn')?.addEventListener('click', openGroupSheet);
    document.getElementById('agyCloseGroupSheetBtn')?.addEventListener('click', closeGroupSheet);
    document.getElementById('agyGroupSheet')?.addEventListener('click', (e) => {
      if (e.target.id === 'agyGroupSheet') closeGroupSheet();
    });
    document.getElementById('agyNewGroupBtn')?.addEventListener('click', () => {
      closeGroupSheet();
      if (typeof showAddGroupModal === 'function') showAddGroupModal();
    });

    document.getElementById('agyAccUnifiedSearchBtn')?.addEventListener('click', () => openUnifiedSearchSheet());
    document.getElementById('agyTempUnifiedSearchBtn')?.addEventListener('click', () => openUnifiedSearchSheet());
    document.getElementById('agyCloseUnifiedSearchBtn')?.addEventListener('click', closeUnifiedSearchSheet);
    document.getElementById('agyUnifiedSearchSheet')?.addEventListener('click', (e) => {
      if (e.target.id === 'agyUnifiedSearchSheet') closeUnifiedSearchSheet();
    });
    document.getElementById('agyUnifiedSearchInput')?.addEventListener('input', () => {
      clearTimeout(unifiedSearchDebounceTimer);
      unifiedSearchDebounceTimer = setTimeout(() => runUnifiedInboxSearch(false), 200);
    });
    document.getElementById('agyUnifiedSearchInput')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(unifiedSearchDebounceTimer);
        runUnifiedInboxSearch(false);
      }
    });
    document.getElementById('agyUnifiedLiveScanBtn')?.addEventListener('click', () => runUnifiedInboxSearch(true));
    document.querySelectorAll('#agyUnifiedSearchSheet [data-uni-scope]').forEach(btn => {
      btn.addEventListener('click', () => {
        unifiedSearchScope = btn.getAttribute('data-uni-scope') || 'all';
        document.querySelectorAll('#agyUnifiedSearchSheet [data-uni-scope]').forEach(b => {
          b.classList.toggle('is-active', b === btn);
        });
        runUnifiedInboxSearch(false);
      });
    });
    if (!window.__agyUnifiedKeydownBound) {
      window.__agyUnifiedKeydownBound = true;
      document.addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && String(e.key || '').toLowerCase() === 'k') {
          e.preventDefault();
          openUnifiedSearchSheet();
        } else if (e.key === 'Escape' && document.getElementById('agyUnifiedSearchSheet')?.classList.contains('is-open')) {
          closeUnifiedSearchSheet();
        }
      });
    }

    document.getElementById('agyOauthBtn')?.addEventListener('click', () => {
      if (typeof showGetRefreshTokenModal === 'function') showGetRefreshTokenModal();
    });
    document.getElementById('agyAccRefreshBtn')?.addEventListener('click', () => {
      if (typeof refreshCurrentAccountList === 'function') refreshCurrentAccountList();
    });
    document.getElementById('agyImportBtn')?.addEventListener('click', () => {
      if (typeof showAddAccountModal === 'function') showAddAccountModal();
    });
    document.getElementById('agyBatchToggleBtn')?.addEventListener('click', () => {
      if (typeof toggleAccountSelectionMode === 'function') toggleAccountSelectionMode();
      syncAllChrome();
    });

    // Temp Mail header events (top-left pill filters by domain instead of opening creator!)
    document.getElementById('agyCfStatusPill')?.addEventListener('click', openDomainFilterSheet);
    document.getElementById('agyCloseDomainSheetBtn')?.addEventListener('click', closeDomainFilterSheet);
    document.getElementById('agyDomainSheet')?.addEventListener('click', (e) => {
      if (e.target.id === 'agyDomainSheet') closeDomainFilterSheet();
    });
    document.getElementById('agyManageDomainsLink')?.addEventListener('click', () => {
      closeDomainFilterSheet();
      openCloudflareSettings();
    });
    document.getElementById('agyTempRefreshBtn')?.addEventListener('click', () => {
      if (typeof loadTempEmails === 'function') loadTempEmails(true);
    });
    document.getElementById('agyOpenTempCreatorBtn')?.addEventListener('click', () => openTempCreator());

    document.querySelectorAll('#agyTempHeader [data-temp-prov]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeTempFilter = btn.getAttribute('data-temp-prov') || 'all';
        applyTempProviderSegment(activeTempFilter);
      });
    });

    // Temp Mail Creator Sheet events
    document.getElementById('agyCloseTempSheetBtn')?.addEventListener('click', closeTempCreator);
    document.getElementById('agyTempSheet')?.addEventListener('click', (e) => {
      if (e.target.id === 'agyTempSheet') closeTempCreator();
    });
    document.querySelectorAll('#agyTempSheet [data-creator-prov]').forEach(row => {
      row.addEventListener('click', () => {
        setCreatorProvider(row.getAttribute('data-creator-prov') || 'cloudflare');
      });
    });
    document.querySelectorAll('#agyTempSheet [data-cf-namemode]').forEach(btn => {
      btn.addEventListener('click', () => {
        cfNameMode = btn.getAttribute('data-cf-namemode') || 'random';
        document.querySelectorAll('#agyTempSheet [data-cf-namemode]').forEach(b => {
          b.classList.toggle('is-active', b === btn);
        });
        const inp = document.getElementById('agyCfCustomInput');
        if (inp) inp.style.display = cfNameMode === 'custom' ? 'block' : 'none';
        updateCfPreview();
      });
    });
    document.getElementById('agyCfCustomInput')?.addEventListener('input', updateCfPreview);
    document.getElementById('agyCfDomainSelect')?.addEventListener('change', updateCfPreview);
    document.getElementById('agyCfCountSelect')?.addEventListener('change', updateCfPreview);
    document.getElementById('agyCfRollBtn')?.addEventListener('click', () => {
      const dom = document.getElementById('agyCfDomainSelect')?.value || '';
      cfRandomCandidate = genTempikLocalPart(dom);
      updateCfPreview();
    });
    document.getElementById('agyCfTtlSelect')?.addEventListener('change', (e) => {
      const val = e.target.value;
      const cust = document.getElementById('agyCfTtlCustomInput');
      const tag = document.getElementById('agyCfTtlSummaryTag');
      if (cust) cust.style.display = val === 'custom' ? 'block' : 'none';
      if (tag) {
        const labels = {
          '60': '1 Jam',
          '1440': '24 Jam',
          '4320': '3 Hari',
          '10080': '7 Hari',
          '43200': '30 Hari',
          'never': 'Permanen',
          'custom': 'Kustom',
        };
        tag.textContent = labels[val] || '24 Jam';
      }
    });

    // Existing Cloudflare TTL Editor Sheet/Modal events
    document.getElementById('agyCloseCfTtlSheetBtn')?.addEventListener('click', closeCfTtlEditor);
    document.getElementById('agyCfTtlSheet')?.addEventListener('click', (e) => {
      if (e.target.id === 'agyCfTtlSheet') closeCfTtlEditor();
    });

    // Developer Temp Mail API Manager Sheet/Modal events
    document.getElementById('agyCloseApiKeysSheetBtn')?.addEventListener('click', closeTempMailApiManager);
    document.getElementById('agyApiKeysSheet')?.addEventListener('click', (e) => {
      if (e.target.id === 'agyApiKeysSheet') closeTempMailApiManager();
    });
    document.querySelectorAll('#agyApiKeysSheet [data-api-tab]').forEach(btn => {
      btn.addEventListener('click', () => setApiManagerTab(btn.getAttribute('data-api-tab') || 'keys'));
    });
    document.querySelectorAll('#agyApiKeysSheet [data-api-preset]').forEach(btn => {
      btn.addEventListener('click', () => setApiCreatorPreset(btn.getAttribute('data-api-preset') || 'standard'));
    });
    document.querySelectorAll('#agyApiProvChips [data-api-prov]').forEach(chip => {
      chip.addEventListener('click', () => chip.classList.toggle('is-on'));
    });
    document.getElementById('agyCreateApiKeyBtn')?.addEventListener('click', createTempMailApiKey);
    document.getElementById('agyDismissNewApiKeyBtn')?.addEventListener('click', () => {
      const box = document.getElementById('agyNewApiKeyRevealBox');
      if (box) box.style.display = 'none';
    });
    document.getElementById('agyCopyNewApiKeyBtn')?.addEventListener('click', () => {
      const v = document.getElementById('agyNewApiKeyValue')?.value || '';
      if (v) copyTextSafe(v, 'Token API berhasil disalin!');
    });
    document.getElementById('agyCopyCurlCreateBtn')?.addEventListener('click', () => {
      copyApiDocCurl('create');
    });
    document.querySelectorAll('#agyApiKeysSheet [data-copy-doc-curl]').forEach(btn => {
      btn.addEventListener('click', () => copyApiDocCurl(btn.getAttribute('data-copy-doc-curl') || 'create'));
    });
    document.getElementById('agyEditCfTtlSelect')?.addEventListener('change', (e) => {
      const cust = document.getElementById('agyEditCfTtlCustom');
      if (cust) cust.style.display = e.target.value === 'custom' ? 'block' : 'none';
    });
    document.getElementById('agySaveCfTtlBtn')?.addEventListener('click', async () => {
      if (!editingCfTtlEmail) return;
      const selVal = document.getElementById('agyEditCfTtlSelect')?.value || '1440';
      const body = { email: editingCfTtlEmail };
      if (selVal === 'never') {
        body.never_expires = true;
      } else {
        const mins = selVal === 'custom'
          ? parseInt(document.getElementById('agyEditCfTtlCustom')?.value || '1440', 10)
          : parseInt(selVal, 10);
        if (!Number.isFinite(mins) || mins < 1) {
          if (typeof showToast === 'function') showToast('Durasi minimal 1 menit', 'error');
          return;
        }
        body.duration_minutes = mins;
      }
      const btn = document.getElementById('agySaveCfTtlBtn');
      if (btn) btn.disabled = true;
      try {
        const res = await fetch('/api/temp-emails/ttl', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (data && data.success) {
          closeCfTtlEditor();
          if (typeof showToast === 'function') showToast('Masa aktif email berhasil diperbarui', 'success');
          if (typeof accountsCache !== 'undefined' && accountsCache) delete accountsCache['temp'];
          if (typeof loadTempEmails === 'function') await loadTempEmails(true);
        } else if (typeof handleApiError === 'function') {
          handleApiError(data, 'Gagal memperbarui masa aktif');
        }
      } catch (_) {
        if (typeof showToast === 'function') showToast('Gagal memperbarui masa aktif', 'error');
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    document.querySelectorAll('#agyTempSheet [data-tmorg-namemode]').forEach(btn => {
      btn.addEventListener('click', () => {
        tmOrgNameMode = btn.getAttribute('data-tmorg-namemode') || 'random';
        document.querySelectorAll('#agyTempSheet [data-tmorg-namemode]').forEach(b => {
          b.classList.toggle('is-active', b === btn);
        });
        const inp = document.getElementById('agyTmOrgCustomInput');
        if (inp) inp.style.display = tmOrgNameMode === 'custom' ? 'block' : 'none';
        updateTmOrgPreview();
      });
    });
    document.getElementById('agyTmOrgCustomInput')?.addEventListener('input', updateTmOrgPreview);
    document.getElementById('agyTmOrgDomainSelect')?.addEventListener('change', updateTmOrgPreview);
    document.getElementById('agyTmOrgRollBtn')?.addEventListener('click', () => {
      const dom = document.getElementById('agyTmOrgDomainSelect')?.value || '';
      tmOrgRandomCandidate = genTempikLocalPart(dom);
      updateTmOrgPreview();
    });

    document.getElementById('agyJumpCfSetupBtn')?.addEventListener('click', () => {
      closeTempCreator();
      openCloudflareSettings();
    });
    document.getElementById('agyFallbackInstantBtn')?.addEventListener('click', () => {
      setCreatorProvider('gptmail');
    });
    document.getElementById('agyCopyDuckPassBtn')?.addEventListener('click', () => {
      copyTextSafe(duckAutoPassword, `Sandi DuckMail disalin: ${duckAutoPassword}`);
    });
    document.getElementById('agyCreateTempSubmitBtn')?.addEventListener('click', submitGuidedTempMail);

    // Inbox Header events (top-left pill opens in-place email switcher dropdown!)
    document.getElementById('agyInboxSwitcherBtn')?.addEventListener('click', openMailboxPickerSheet);
    document.getElementById('agyCloseMailboxSheetBtn')?.addEventListener('click', closeMailboxPickerSheet);
    document.getElementById('agyMailboxSheet')?.addEventListener('click', (e) => {
      if (e.target.id === 'agyMailboxSheet') closeMailboxPickerSheet();
    });
    document.getElementById('agyMailboxSearch')?.addEventListener('input', renderMailboxPickerRows);
    document.querySelectorAll('#agyMailboxSheet [data-mb-scope]').forEach(btn => {
      btn.addEventListener('click', () => {
        mailboxPickerScope = btn.getAttribute('data-mb-scope') || 'all';
        document.querySelectorAll('#agyMailboxSheet [data-mb-scope]').forEach(b => {
          b.classList.toggle('is-active', b === btn);
        });
        renderMailboxPickerRows();
      });
    });
    document.getElementById('agyInboxCopyBtn')?.addEventListener('click', () => {
      if (typeof copyCurrentEmail === 'function') copyCurrentEmail();
    });
    document.getElementById('agyInboxRefreshBtn')?.addEventListener('click', () => {
      if (typeof refreshEmails === 'function') refreshEmails();
    });
    document.getElementById('agyInboxComposeBtn')?.addEventListener('click', () => {
      if (typeof openGraphSendMailModal === 'function') openGraphSendMailModal();
    });

    // Settings Pane actions
    document.getElementById('agyThemeBtn')?.addEventListener('click', () => {
      const cur = document.documentElement.getAttribute('data-agy-theme');
      applyTheme(cur === 'dark' ? 'light' : 'dark');
    });
    document.querySelectorAll('#agySettingsPane [data-agy-act]').forEach(btn => {
      btn.addEventListener('click', () => {
        const act = btn.getAttribute('data-agy-act');
        if (act === 'cloudflare') openCloudflareSettings();
        else if (act === 'tempmail_org') {
          setTab('tempmail', true);
          openTempCreator('tempmail_org');
        }
        else if (act === 'icloud' && typeof showICloudManagement === 'function') showICloudManagement();
        else if (act === 'refresh' && typeof showRefreshModal === 'function') showRefreshModal();
        else if (act === 'strategy' && typeof showRefreshStrategyManagement === 'function') showRefreshStrategyManagement();
        else if (act === 'outlookUpload' && typeof showOutlookUploadAccountsModal === 'function') showOutlookUploadAccountsModal();
        else if (act === 'forwarding' && typeof showForwardingManagement === 'function') showForwardingManagement();
        else if (act === 'shares' && typeof showEmailShareManagementModal === 'function') showEmailShareManagementModal();
        else if (act === 'tempmailApi') openTempMailApiManager();
        else if (act === 'tags' && typeof showTagManagementModal === 'function') showTagManagementModal();
        else if (act === 'export' && typeof showExportModal === 'function') showExportModal();
        else if (act === 'settings' && typeof showSettingsModal === 'function') showSettingsModal();
        else if (act === 'logout' && typeof logout === 'function') logout();
      });
    });

    // Dock tab clicks
    document.querySelectorAll('#agyMobileDock [data-dock-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-dock-tab') || 'accounts';
        setTab(target, true);
      });
    });
  }

  function openCloudflareSettings() {
    if (typeof showSettingsModal === 'function') {
      showSettingsModal();
      setTimeout(() => {
        const link = document.querySelector('[data-target="settingsCloudflareSection"]');
        if (typeof scrollSettingsSection === 'function') {
          scrollSettingsSection('settingsCloudflareSection', link);
        } else {
          document.getElementById('settingsCloudflareSection')?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 180);
    }
  }

  /* ------------------------------------------------------------------------
     3. Tab Switching & History Back-Button Handling
     ------------------------------------------------------------------------ */
  function applyTempProviderSegment(prov) {
    activeTempFilter = prov || 'all';
    localStorage.setItem('outlook_temp_email_filter', activeTempFilter);
    document.querySelectorAll('#agyTempHeader [data-temp-prov]').forEach(b => {
      b.classList.toggle('is-active', (b.getAttribute('data-temp-prov') || 'all') === activeTempFilter);
    });
    document.querySelectorAll('.provider-filter-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.provider === activeTempFilter);
    });
    if (typeof accountsCache !== 'undefined' && accountsCache && accountsCache['temp'] && typeof renderTempEmailList === 'function') {
      renderTempEmailList(accountsCache['temp']);
    }
  }

  async function setTab(tab, pushHist) {
    currentTab = tab;
    document.body.setAttribute('data-agy-tab', tab);

    // If leaving reader detail view, show email list first
    const listPanel = document.getElementById('emailListPanel');
    if (tab === 'inbox' && listPanel?.classList.contains('hidden') && !pushHist) {
      // Keep reader if restored via history
    } else if (tab !== 'inbox' && listPanel?.classList.contains('hidden')) {
      if (typeof showEmailList === 'function') showEmailList({ scheduleLoadCheck: false });
    }

    const accH = document.getElementById('agyAccHeader');
    const tmpH = document.getElementById('agyTempHeader');
    const fBtn = document.getElementById('agyFilterToggleBtn');

    if (tab === 'accounts') {
      if (accH) accH.style.display = 'flex';
      if (tmpH) tmpH.style.display = 'none';
      if (fBtn) fBtn.style.display = 'inline-flex';
      if (getIsTempGroup()) {
        const best = findBestNormalGroup();
        if (best && typeof selectGroup === 'function') {
          await selectGroup(Number(best.id));
        }
      }
    } else if (tab === 'tempmail') {
      if (accH) accH.style.display = 'none';
      if (tmpH) tmpH.style.display = 'flex';
      if (fBtn) fBtn.style.display = 'none';
      if (getSelectionMode() && typeof toggleAccountSelectionMode === 'function') {
        toggleAccountSelectionMode();
      }
      const tg = findTempGroup();
      if (tg && typeof selectGroup === 'function') {
        localStorage.setItem('outlook_temp_email_filter', activeTempFilter);
        if (!getIsTempGroup()) {
          await selectGroup(Number(tg.id));
        }
        applyTempProviderSegment(activeTempFilter);
      }
      refreshCfChannelMeta();
    } else if (tab === 'settings') {
      refreshCfChannelMeta();
      loadTmOrgDomainsSafe(true);
    }

    document.querySelectorAll('#agyMobileDock [data-dock-tab]').forEach(btn => {
      btn.classList.toggle('is-active', btn.getAttribute('data-dock-tab') === tab);
    });

    if (pushHist && isMobile() && !popstateLock) {
      try {
        history.pushState({ agyTab: tab, agyReader: false }, '');
      } catch (_) {}
    }
    syncAllChrome();
  }

  window.addEventListener('popstate', (ev) => {
    if (!isMobile()) return;
    if (document.getElementById('agyUnifiedSearchSheet')?.classList.contains('is-open')) {
      closeUnifiedSearchSheet();
      return;
    }
    if (document.getElementById('agyApiKeysSheet')?.classList.contains('is-open')) {
      closeTempMailApiManager();
      return;
    }
    if (document.getElementById('agyCfTtlSheet')?.classList.contains('is-open')) {
      closeCfTtlEditor();
      return;
    }
    if (document.getElementById('agyMailboxSheet')?.classList.contains('is-open')) {
      closeMailboxPickerSheet();
      return;
    }
    if (document.getElementById('agyDomainSheet')?.classList.contains('is-open')) {
      closeDomainFilterSheet();
      return;
    }
    if (document.getElementById('agyTempSheet')?.classList.contains('is-open')) {
      closeTempCreator();
      return;
    }
    if (document.getElementById('agyGroupSheet')?.classList.contains('is-open')) {
      closeGroupSheet();
      return;
    }
    const listPanel = document.getElementById('emailListPanel');
    if (currentTab === 'inbox' && listPanel?.classList.contains('hidden')) {
      if (typeof showEmailList === 'function') showEmailList();
      return;
    }
    if (ev.state && ev.state.agyTab) {
      popstateLock = true;
      setTab(ev.state.agyTab, false).finally(() => { popstateLock = false; });
    } else if (currentTab !== 'accounts') {
      popstateLock = true;
      setTab('accounts', false).finally(() => { popstateLock = false; });
    }
  });

  /* ------------------------------------------------------------------------
     4. Group Switcher Frosted Bottom Sheet
     ------------------------------------------------------------------------ */
  function openGroupSheet() {
    const box = document.getElementById('agyGroupSheetList');
    const sc = document.getElementById('agyGroupSheet');
    if (!box || !sc) return;

    const normalGroups = getGroups().filter(
      g => !(Number(g.is_system) === 1 || g.name === '临时邮箱' || Number(g.id) === -1)
    );
    const curId = Number(getCurGroupId());

    box.innerHTML = normalGroups.map(g => {
      const id = Number(g.id);
      const active = id === curId;
      const rawName = g.name === '默认分组' ? 'Grup Bawaan' : String(g.name || 'Grup');
      const rawDesc = g.description === '未分组的邮箱' ? 'Email Belum Dikelompokkan' : String(g.description || '');
      const cnt = Number(g.account_count || 0);
      return `
        <button type="button" class="agy-ios-row" data-pick-group="${id}">
          <span style="display:flex;align-items:center;gap:12px;min-width:0;">
            <span style="width:10px;height:10px;border-radius:999px;background:${esc(g.color || 'var(--ios-tint)')};flex-shrink:0;"></span>
            <span style="display:flex;flex-direction:column;min-width:0;">
              <span style="font-size:14px;font-weight:${active ? '600' : '500'};">${esc(rawName)}</span>
              ${rawDesc ? `<span style="font-size:11.5px;color:var(--ios-label-2);">${esc(rawDesc)}</span>` : ''}
            </span>
          </span>
          <span style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
            <span class="agy-tabular" style="font-size:12.5px;font-weight:600;color:var(--ios-label-2);">${cnt}</span>
            ${active ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--ios-tint)" stroke-width="2.5" stroke-linecap="round"><path d="M20 6 9 17l-5-5"/></svg>' : ''}
          </span>
        </button>
      `;
    }).join('');

    box.querySelectorAll('[data-pick-group]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const gid = Number(btn.getAttribute('data-pick-group'));
        lastNormalGroupId = gid;
        closeGroupSheet();
        if (typeof selectGroup === 'function') await selectGroup(gid);
        syncAllChrome();
      });
    });

    sc.classList.add('is-open');
  }

  function closeGroupSheet() {
    document.getElementById('agyGroupSheet')?.classList.remove('is-open');
  }

  /* ------------------------------------------------------------------------
     4B. In-Place Mailbox Switcher Sheet (#agyMailboxSheet) & Domain Filter (#agyDomainSheet)
     ------------------------------------------------------------------------ */
  let mailboxPickerItems = [];

  async function openMailboxPickerSheet() {
    const sc = document.getElementById('agyMailboxSheet');
    const listBox = document.getElementById('agyMailboxSheetList');
    if (!sc || !listBox) return;

    sc.classList.add('is-open');
    listBox.innerHTML = '<div style="padding:20px;text-align:center;font-size:13px;color:var(--ios-label-2);">Memuat daftar email...</div>';

    // Load all Outlook accounts + Temp Mail + Catch-All in parallel
    try {
      const [accRes, tempRes] = await Promise.all([
        allOutlookAccountsCache.length
          ? Promise.resolve({ success: true, accounts: allOutlookAccountsCache })
          : fetch('/api/accounts?limit=500&offset=0').then(r => r.json()).catch(() => ({ success: false })),
        fetch('/api/temp-emails').then(r => r.json()).catch(() => ({ success: false })),
        refreshCfChannelMeta(),
      ]);

      if (accRes && accRes.success && Array.isArray(accRes.accounts) && accRes.accounts.length) {
        allOutlookAccountsCache = accRes.accounts;
      }

      const items = [];
      // 1. Cloudflare Catch-All channels
      cfChannelsCache.forEach(ch => {
        const cid = Number(ch.id);
        const cname = ch.name || `#${cid}`;
        items.push({
          kind: 'catchall',
          scope: 'temp',
          key: `__cloudflare_global_messages__:${cid}`,
          title: `Semua Email Masuk · ${cname}`,
          sub: 'Catch-All Domain Pribadi Cloudflare',
          channelId: cid,
          channelName: cname,
        });
      });

      // 2. Active Temp Mail addresses
      const tempList = (tempRes && tempRes.success && Array.isArray(tempRes.emails))
        ? tempRes.emails
        : (typeof accountsCache !== 'undefined' && Array.isArray(accountsCache?.temp) ? accountsCache.temp : []);
      tempList.forEach(t => {
        if (!t || !t.email) return;
        const pLabel = t.provider === 'cloudflare'
          ? 'Domain Sendiri · Cloudflare'
          : (t.provider === 'tempmail_org'
            ? 'Domain Publik · Temp-Mail.org'
            : (t.provider === 'duckmail' ? 'Simpan 3 Hari · DuckMail' : 'Instan · GPTMail'));
        items.push({
          kind: 'temp',
          scope: 'temp',
          key: t.email,
          email: t.email,
          title: t.email,
          sub: `Temp Mail · ${pLabel}`,
        });
      });

      // 3. Outlook Accounts
      allOutlookAccountsCache.forEach(a => {
        if (!a || !a.email) return;
        const proto = String(a.authorization_type || 'graph').toUpperCase();
        items.push({
          kind: 'outlook',
          scope: 'outlook',
          key: a.email,
          email: a.email,
          accountId: Number(a.id || 0),
          title: a.email,
          sub: `Akun Outlook · ${proto}`,
        });
      });

      mailboxPickerItems = items;
      renderMailboxPickerRows();
    } catch (_) {
      listBox.innerHTML = '<div style="padding:20px;text-align:center;font-size:13px;color:var(--ios-label-2);">Gagal memuat daftar email</div>';
    }
  }

  function renderMailboxPickerRows() {
    const listBox = document.getElementById('agyMailboxSheetList');
    if (!listBox) return;
    const q = (document.getElementById('agyMailboxSearch')?.value || '').trim().toLowerCase();
    const curKey = String(getCurAccount() || '');

    const filtered = mailboxPickerItems.filter(it => {
      if (mailboxPickerScope !== 'all' && it.scope !== mailboxPickerScope) return false;
      if (q && !it.title.toLowerCase().includes(q) && !it.sub.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!filtered.length) {
      listBox.innerHTML = '<div style="padding:22px;text-align:center;font-size:13px;color:var(--ios-label-2);">Tidak ada alamat email yang cocok</div>';
      return;
    }

    listBox.innerHTML = filtered.map((it, idx) => {
      const active = curKey.toLowerCase() === String(it.key || '').toLowerCase();
      const dotColor = it.scope === 'outlook' ? 'var(--ios-tint)' : 'var(--ios-success)';
      return `
        <button type="button" class="agy-ios-row" data-mb-idx="${idx}">
          <span style="display:flex;align-items:center;gap:11px;min-width:0;flex:1;">
            <span style="width:9px;height:9px;border-radius:999px;background:${dotColor};flex-shrink:0;"></span>
            <span style="display:flex;flex-direction:column;min-width:0;flex:1;">
              <span style="font-size:13.5px;font-weight:${active ? '700' : '500'};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.title)}</span>
              <span style="font-size:11.5px;color:var(--ios-label-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.sub)}</span>
            </span>
          </span>
          ${active ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--ios-tint)" stroke-width="2.5" stroke-linecap="round" style="flex-shrink:0;"><path d="M20 6 9 17l-5-5"/></svg>' : ''}
        </button>
      `;
    }).join('');

    listBox.querySelectorAll('[data-mb-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        const picked = filtered[Number(btn.getAttribute('data-mb-idx'))];
        if (!picked) return;
        closeMailboxPickerSheet();

        if (picked.kind === 'outlook' && typeof window.selectAccount === 'function') {
          window.selectAccount(picked.email, picked.accountId);
        } else if (picked.kind === 'temp' && typeof window.selectTempEmail === 'function') {
          window.selectTempEmail(picked.email);
        } else if (picked.kind === 'catchall' && typeof window.selectCloudflareGlobalMessages === 'function') {
          window.selectCloudflareGlobalMessages(null, picked.channelId, picked.channelName);
        }
        syncAllChrome();
      });
    });
  }

  function closeMailboxPickerSheet() {
    document.getElementById('agyMailboxSheet')?.classList.remove('is-open');
  }

  function getConnectedCfDomains() {
    const allDoms = [];
    cfChannelsCache.forEach(c => {
      (Array.isArray(c.email_domains) ? c.email_domains : []).forEach(d => {
        if (d && !allDoms.includes(d)) allDoms.push(d);
      });
    });
    return allDoms;
  }

  function updateDomainPillLabel() {
    const allDoms = getConnectedCfDomains();
    const dot = document.getElementById('agyCfDot');
    const lbl = document.getElementById('agyCfLabel');
    if (selectedTempDomain !== 'all') {
      if (dot) dot.style.background = 'var(--ios-tint)';
      if (lbl) lbl.textContent = `@${selectedTempDomain}`;
    } else if (allDoms.length > 0) {
      if (dot) dot.style.background = 'var(--ios-success)';
      if (lbl) lbl.textContent = `Semua Domain (${allDoms.length})`;
    } else {
      if (dot) dot.style.background = 'var(--ios-label-3)';
      if (lbl) lbl.textContent = 'Semua Domain';
    }
  }

  function applyTempDomainRowFilter() {
    if (!isMobile() || !getIsTempGroup()) return;
    const list = document.getElementById('accountList');
    if (!list) return;

    const rows = list.querySelectorAll('.account-item:not(.cloudflare-global-account-item)');
    let visibleCount = 0;
    rows.forEach(row => {
      const addr = (row.querySelector('.account-email')?.textContent || '').trim().toLowerCase();
      const match = selectedTempDomain === 'all' || addr.endsWith('@' + selectedTempDomain.toLowerCase());
      row.style.display = match ? '' : 'none';
      if (match) visibleCount += 1;
    });

    let emptyHint = document.getElementById('agyDomainEmptyHint');
    if (selectedTempDomain !== 'all' && visibleCount === 0) {
      if (!emptyHint) {
        emptyHint = document.createElement('div');
        emptyHint.id = 'agyDomainEmptyHint';
        emptyHint.className = 'agy-glass-platter agy-m-only';
        emptyHint.style.cssText = 'padding:20px 16px;text-align:center;font-size:13px;color:var(--ios-label-2);margin-top:8px;';
        list.appendChild(emptyHint);
      }
      emptyHint.innerHTML = `Belum ada alamat Temp Mail di <strong>@${esc(selectedTempDomain)}</strong>.<br>Ketuk <strong>+ Buat Baru</strong> di kanan atas untuk membuatnya.`;
      emptyHint.style.display = 'block';
    } else if (emptyHint) {
      emptyHint.style.display = 'none';
    }

    const meta = document.getElementById('agyTempCountMeta');
    if (meta) {
      meta.textContent = selectedTempDomain === 'all'
        ? `${rows.length} alamat aktif`
        : `${visibleCount} di @${selectedTempDomain}`;
    }
  }

  async function openDomainFilterSheet() {
    const sc = document.getElementById('agyDomainSheet');
    const box = document.getElementById('agyDomainSheetList');
    if (!sc || !box) return;
    sc.classList.add('is-open');

    await refreshCfChannelMeta();
    const cfDoms = getConnectedCfDomains();
    const tempItems = (typeof accountsCache !== 'undefined' && Array.isArray(accountsCache?.temp))
      ? accountsCache.temp
      : [];

    const countByDom = {};
    tempItems.forEach(t => {
      const email = String(t?.email || '').toLowerCase();
      const atIdx = email.indexOf('@');
      if (atIdx > 0) {
        const dm = email.slice(atIdx + 1);
        countByDom[dm] = (countByDom[dm] || 0) + 1;
        if (!cfDoms.includes(dm)) cfDoms.push(dm);
      }
    });

    const options = [
      { value: 'all', label: 'Semua Domain', sub: 'Tampilkan seluruh alamat Temp Mail', count: tempItems.length },
      ...cfDoms.map(d => ({
        value: d,
        label: `@${d}`,
        sub: cfChannelsCache.some(c => (c.email_domains || []).includes(d)) ? 'Domain Pribadi · Cloudflare' : 'Domain Publik',
        count: countByDom[d.toLowerCase()] || 0,
      })),
    ];

    box.innerHTML = options.map(opt => {
      const active = selectedTempDomain.toLowerCase() === opt.value.toLowerCase();
      return `
        <button type="button" class="agy-ios-row" data-pick-dom="${esc(opt.value)}">
          <span style="display:flex;align-items:center;gap:11px;min-width:0;flex:1;">
            <span style="width:9px;height:9px;border-radius:999px;background:${opt.value === 'all' ? 'var(--ios-success)' : 'var(--ios-tint)'};flex-shrink:0;"></span>
            <span style="display:flex;flex-direction:column;min-width:0;">
              <span style="font-size:14px;font-weight:${active ? '700' : '500'};">${esc(opt.label)}</span>
              <span style="font-size:11.5px;color:var(--ios-label-2);">${esc(opt.sub)}</span>
            </span>
          </span>
          <span style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
            <span class="agy-tabular" style="font-size:12px;font-weight:600;color:var(--ios-label-2);">${opt.count}</span>
            ${active ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--ios-tint)" stroke-width="2.5" stroke-linecap="round"><path d="M20 6 9 17l-5-5"/></svg>' : ''}
          </span>
        </button>
      `;
    }).join('');

    box.querySelectorAll('[data-pick-dom]').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedTempDomain = btn.getAttribute('data-pick-dom') || 'all';
        closeDomainFilterSheet();
        updateDomainPillLabel();
        applyTempDomainRowFilter();
      });
    });
  }

  function closeDomainFilterSheet() {
    document.getElementById('agyDomainSheet')?.classList.remove('is-open');
  }
  async function refreshCfChannelMeta() {
    try {
      const res = await fetch('/api/cloudflare/channels');
      const data = await res.json();
      cfChannelsCache = (data && data.success && Array.isArray(data.channels))
        ? data.channels.filter(c => c.enabled)
        : [];
    } catch (_) {
      cfChannelsCache = [];
    }

    const allDoms = [];
    cfChannelsCache.forEach(c => {
      (Array.isArray(c.email_domains) ? c.email_domains : []).forEach(d => {
        if (d && !allDoms.includes(d)) allDoms.push(d);
      });
    });

    const setCnt = document.getElementById('agySettingsCfCount');

    if (allDoms.length > 0) {
      if (setCnt) setCnt.textContent = `${allDoms.length} domain`;
    } else {
      if (setCnt) setCnt.textContent = 'Belum aktif';
    }
    updateDomainPillLabel();
    return cfChannelsCache;
  }

  function renderTmOrgQuotaBadges(q) {
    if (!q || typeof q !== 'object') return;
    const rem = Number(q.remaining_24h ?? 80);
    const lim = Number(q.daily_limit ?? 80);
    const txt = `Sisa ${rem}/${lim} req`;
    const b1 = document.getElementById('agyTmOrgQuotaBadge');
    const b2 = document.getElementById('agySettingsTmOrgCount');
    if (b1) {
      b1.textContent = txt;
      b1.style.color = rem <= 10 ? 'var(--ios-destructive)' : '#10b981';
    }
    if (b2) b2.textContent = `${txt} · $0`;
  }

  async function loadTmOrgDomainsSafe(refreshQuotaOnly) {
    if (tmOrgDomainsCache.length && !refreshQuotaOnly) return tmOrgDomainsCache;
    try {
      const res = await fetch('/api/tempmail-org/domains');
      const data = await res.json();
      if (data && data.success) {
        if (Array.isArray(data.domains) && data.domains.length) {
          tmOrgDomainsCache = data.domains.map(d => d.domain).filter(Boolean);
        }
        if (data.quota) renderTmOrgQuotaBadges(data.quota);
      }
    } catch (_) {}
    if (!tmOrgDomainsCache.length) {
      tmOrgDomainsCache = ['cevipsa.com', 'cpav3.com', 'nuclene.com', 'steveix.com', 'mocvn.com', 'tenvil.com', 'tgvis.com', 'amozix.com', 'anypsd.com', 'maxric.com'];
    }
    return tmOrgDomainsCache;
  }

  function updateTmOrgPreview() {
    const sel = document.getElementById('agyTmOrgDomainSelect');
    const dom = sel?.value || tmOrgDomainsCache[0] || 'cevipsa.com';
    if (!tmOrgRandomCandidate) tmOrgRandomCandidate = genTempikLocalPart(dom);
    const customRaw = (document.getElementById('agyTmOrgCustomInput')?.value || '').trim().toLowerCase();
    const prefix = tmOrgNameMode === 'custom' ? (customRaw || 'nama.pilihan') : tmOrgRandomCandidate;
    const prev = document.getElementById('agyTmOrgLivePreview');
    if (prev) prev.textContent = `${prefix}@${dom}`;
    const rollBtn = document.getElementById('agyTmOrgRollBtn');
    if (rollBtn) rollBtn.style.display = tmOrgNameMode === 'random' ? 'inline-block' : 'none';
  }

  async function loadDuckDomainsSafe() {
    if (duckDomainsCache.length) return duckDomainsCache;
    try {
      const res = await fetch('/api/duckmail/domains');
      const data = await res.json();
      if (data && data.success && Array.isArray(data.domains)) {
        duckDomainsCache = data.domains.map(d => d.domain).filter(Boolean);
      }
    } catch (_) {}
    if (!duckDomainsCache.length) duckDomainsCache = ['duckmail.sbs'];
    return duckDomainsCache;
  }

  async function openTempCreator(preferred) {
    const sc = document.getElementById('agyTempSheet');
    if (!sc) return;

    duckAutoPassword = genStrongPassword();
    const passEl = document.getElementById('agyDuckPassText');
    if (passEl) passEl.textContent = duckAutoPassword;
    cfRandomCandidate = genTempikLocalPart();
    tmOrgRandomCandidate = genTempikLocalPart();
    const duckUserEl = document.getElementById('agyDuckUser');
    if (duckUserEl && (!duckUserEl.value || /^akun\d{4}$/.test(duckUserEl.value) || duckUserEl.dataset.agyAuto === '1')) {
      duckUserEl.value = genTempikLocalPart();
      duckUserEl.dataset.agyAuto = '1';
    }
    if (duckUserEl && !duckUserEl.dataset.agyInputBound) {
      duckUserEl.dataset.agyInputBound = '1';
      duckUserEl.addEventListener('input', () => { duckUserEl.dataset.agyAuto = '0'; });
    }

    await refreshCfChannelMeta();
    populateCfDomainSelect();
    setCreatorProvider(preferred || (cfChannelsCache.length ? 'cloudflare' : 'gptmail'));
    sc.classList.add('is-open');

    loadTmOrgDomainsSafe(true).then(doms => {
      const sel = document.getElementById('agyTmOrgDomainSelect');
      if (sel) {
        sel.innerHTML = doms.map(d => `<option value="${esc(d)}">@${esc(d)}</option>`).join('');
        if (selectedTempDomain !== 'all' && doms.some(d => d.toLowerCase() === selectedTempDomain.toLowerCase())) {
          const matching = doms.find(d => d.toLowerCase() === selectedTempDomain.toLowerCase());
          if (matching) sel.value = matching;
        }
        updateTmOrgPreview();
      }
    });

    loadDuckDomainsSafe().then(doms => {
      const sel = document.getElementById('agyDuckDomain');
      if (sel) {
        sel.innerHTML = doms.map(d => `<option value="${esc(d)}">@${esc(d)}</option>`).join('');
      }
    });
  }

  function closeTempCreator() {
    document.getElementById('agyTempSheet')?.classList.remove('is-open');
  }

  function populateCfDomainSelect() {
    const readyBox = document.getElementById('agyCfReadyBox');
    const emptyBox = document.getElementById('agyCfEmptyBox');
    const sel = document.getElementById('agyCfDomainSelect');
    if (!readyBox || !emptyBox || !sel) return;

    const pairs = [];
    const sorted = [...cfChannelsCache].sort((a, b) => Number(b.is_default || 0) - Number(a.is_default || 0));
    sorted.forEach(ch => {
      (Array.isArray(ch.email_domains) ? ch.email_domains : []).forEach(dom => {
        if (dom) pairs.push({ channelId: ch.id, domain: dom });
      });
    });

    if (!pairs.length) {
      readyBox.style.display = 'none';
      emptyBox.style.display = 'flex';
    } else {
      readyBox.style.display = 'flex';
      emptyBox.style.display = 'none';
      sel.innerHTML = pairs.map(
        p => `<option value="${esc(p.domain)}" data-cid="${esc(p.channelId)}">@${esc(p.domain)}</option>`
      ).join('');
      if (selectedTempDomain !== 'all' && pairs.some(p => p.domain.toLowerCase() === selectedTempDomain.toLowerCase())) {
        const matching = pairs.find(p => p.domain.toLowerCase() === selectedTempDomain.toLowerCase());
        if (matching) sel.value = matching.domain;
      }
      updateCfPreview();
    }
    syncCreatorSubmitVisibility();
  }

  function setCreatorProvider(prov) {
    creatorProvider = prov;
    ['cloudflare', 'tempmail_org', 'gptmail', 'duckmail'].forEach(p => {
      const on = p === prov;
      const r = document.getElementById('agyRadio-' + p);
      if (r) {
        r.style.border = `1.5px solid ${on ? 'var(--ios-tint)' : 'var(--ios-label-3)'}`;
        r.style.background = on ? 'var(--ios-tint)' : 'transparent';
        r.innerHTML = on
          ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M20 6 9 17l-5-5"/></svg>'
          : '';
      }
      const box = document.getElementById('agyCfg-' + p);
      if (box) {
        box.style.display = on ? (p === 'gptmail' ? 'block' : 'flex') : 'none';
      }
    });
    syncCreatorSubmitVisibility();
  }

  function syncCreatorSubmitVisibility() {
    const btn = document.getElementById('agyCreateTempSubmitBtn');
    if (!btn) return;
    const noCf = creatorProvider === 'cloudflare' && cfChannelsCache.length === 0;
    btn.style.display = noCf ? 'none' : 'inline-flex';
  }

  function updateCfPreview() {
    const sel = document.getElementById('agyCfDomainSelect');
    const dom = sel?.value || 'domain';
    if (!cfRandomCandidate) cfRandomCandidate = genTempikLocalPart(dom);
    const cnt = parseInt(document.getElementById('agyCfCountSelect')?.value || '1', 10);
    const customRaw = (document.getElementById('agyCfCustomInput')?.value || '').trim().split(/[\s,;]+/)[0];
    const prefix = cfNameMode === 'custom'
      ? (customRaw || 'nama.pilihan')
      : (cfNameMode === 'ai' ? 'nama.ai' : cfRandomCandidate);
    const prev = document.getElementById('agyCfLivePreview');
    if (prev) {
      prev.textContent = cnt > 1 ? `${prefix}@${dom} (+${cnt - 1} lainnya)` : `${prefix}@${dom}`;
    }
    const rollBtn = document.getElementById('agyCfRollBtn');
    if (rollBtn) rollBtn.style.display = cfNameMode === 'random' ? 'inline-block' : 'none';
  }

  async function submitGuidedTempMail() {
    const btn = document.getElementById('agyCreateTempSubmitBtn');
    if (!btn || btn.disabled) return;
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = 'Membuat...';

    try {
      let createdAddr = '';

      if (creatorProvider === 'cloudflare') {
        const sel = document.getElementById('agyCfDomainSelect');
        const opt = sel?.selectedOptions?.[0];
        const domain = sel?.value || '';
        const channelId = opt?.getAttribute('data-cid') || (cfChannelsCache[0]?.id ?? '');
        let count = parseInt(document.getElementById('agyCfCountSelect')?.value || '1', 10) || 1;
        let usernames = [];

        if (cfNameMode === 'custom') {
          const raw = (document.getElementById('agyCfCustomInput')?.value || '')
            .split(/[\r\n,;]+/)
            .map(s => s.trim())
            .filter(Boolean);
          if (!raw.length) {
            if (typeof showToast === 'function') showToast('Ketik nama depan alamat terlebih dahulu', 'error');
            return;
          }
          usernames = raw;
          count = raw.length;
        } else if (cfNameMode === 'ai') {
          const aiRes = await fetch('/api/cloudflare/ai-usernames/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ count }),
          });
          const aiData = await aiRes.json();
          if (aiData && aiData.success && Array.isArray(aiData.usernames) && aiData.usernames.length) {
            usernames = aiData.usernames.slice(0, count);
          }
        } else if (cfNameMode === 'random' && count === 1 && cfRandomCandidate) {
          usernames = [cfRandomCandidate];
        }

        const payload = {
          provider: 'cloudflare',
          channel_id: channelId,
          domain,
          count,
          tag_ids: [],
        };
        if (usernames.length) payload.usernames = usernames;

        const ttlSelVal = document.getElementById('agyCfTtlSelect')?.value || '1440';
        if (ttlSelVal === 'never') {
          payload.never_expires = true;
        } else {
          const ttlMin = ttlSelVal === 'custom'
            ? parseInt(document.getElementById('agyCfTtlCustomInput')?.value || '1440', 10)
            : parseInt(ttlSelVal, 10);
          if (!Number.isFinite(ttlMin) || ttlMin < 1) {
            if (typeof showToast === 'function') showToast('Durasi kustom minimal 1 menit', 'error');
            return;
          }
          payload.ttl_minutes = ttlMin;
        }

        const res = await fetch('/api/temp-emails/generate-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!data || !data.success) {
          const errMsg = (data?.failures && data.failures[0]?.error) || data?.error || 'Gagal membuat Temp Mail';
          if (typeof showToast === 'function') showToast(errMsg, 'error');
          return;
        }
        createdAddr = Array.isArray(data.emails) && data.emails.length ? data.emails[0] : '';
        var openShareAfter = !!document.getElementById('agyCfShareAfterCreate')?.checked;
        var chosenTtlSel = ttlSelVal;
        var chosenTtlMin = payload.ttl_minutes || 1440;
        var chosenNever = !!payload.never_expires;
      } else if (creatorProvider === 'tempmail_org') {
        const domain = document.getElementById('agyTmOrgDomainSelect')?.value || tmOrgDomainsCache[0] || 'cevipsa.com';
        const customUser = tmOrgNameMode === 'custom'
          ? (document.getElementById('agyTmOrgCustomInput')?.value || '').trim().toLowerCase()
          : '';
        if (tmOrgNameMode === 'custom' && customUser.length < 3) {
          if (typeof showToast === 'function') showToast('Nama minimal 3 karakter (huruf kecil/angka)', 'error');
          return;
        }
        const payload = { provider: 'tempmail_org', domain };
        if (tmOrgNameMode === 'custom') {
          payload.username = customUser;
        } else if (tmOrgRandomCandidate) {
          payload.username = tmOrgRandomCandidate;
        }
        const res = await fetch('/api/temp-emails/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!data || !data.success) {
          if (typeof showToast === 'function') showToast(data?.error || 'Gagal membuat Temp-Mail.org', 'error');
          return;
        }
        createdAddr = data.email || '';
      } else if (creatorProvider === 'gptmail') {
        const res = await fetch('/api/temp-emails/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ provider: 'gptmail' }),
        });
        const data = await res.json();
        if (!data || !data.success) {
          if (typeof showToast === 'function') showToast(data?.error || 'Gagal membuat alamat instan', 'error');
          return;
        }
        createdAddr = data.email || '';
      } else if (creatorProvider === 'duckmail') {
        const domain = document.getElementById('agyDuckDomain')?.value || 'duckmail.sbs';
        const username = (document.getElementById('agyDuckUser')?.value || '').trim();
        if (username.length < 3) {
          if (typeof showToast === 'function') showToast('Nama minimal 3 karakter', 'error');
          return;
        }
        const res = await fetch('/api/temp-emails/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: 'duckmail',
            domain,
            username,
            password: duckAutoPassword,
          }),
        });
        const data = await res.json();
        if (!data || !data.success) {
          if (typeof showToast === 'function') showToast(data?.error || 'Gagal membuat DuckMail', 'error');
          return;
        }
        createdAddr = data.email || `${username}@${domain}`;
      }

      closeTempCreator();
      if (typeof accountsCache !== 'undefined' && accountsCache) {
        delete accountsCache['temp'];
      }
      if (typeof loadTempEmails === 'function') await loadTempEmails(true);
      if (typeof loadGroups === 'function') loadGroups();

      if (createdAddr) {
        await copyTextSafe(createdAddr, `Dibuat & disalin: ${createdAddr}`);
      }
      if (currentTab !== 'tempmail') setTab('tempmail', false);
      if (createdAddr && !(typeof openShareAfter !== 'undefined' && openShareAfter)) {
        if (typeof window.selectTempEmail === 'function') {
          window.selectTempEmail(createdAddr);
        }
        startTempInboxAutoWait(createdAddr);
      }
      if (typeof openShareAfter !== 'undefined' && openShareAfter && createdAddr) {
        const createdItem = (typeof accountsCache !== 'undefined' && Array.isArray(accountsCache?.temp))
          ? accountsCache.temp.find(x => String(x?.email || '').toLowerCase() === createdAddr.toLowerCase())
          : null;
        openTempEmailShareModal(createdItem?.id || 0, createdAddr, {
          neverExpires: !!chosenNever,
          presetVal: chosenNever ? '1440' : (['60', '1440', '4320', '10080', '43200'].includes(String(chosenTtlSel)) ? String(chosenTtlSel) : 'custom'),
          customMin: chosenTtlMin,
        });
      }
    } catch (_) {
      if (typeof showToast === 'function') showToast('Gagal membuat Temp Mail', 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
    }
  }

  /* ------------------------------------------------------------------------
     6. Row Enhancers (1-Tap Copy on Temp Mail + 1-Tap OTP on Inbox)
     ------------------------------------------------------------------------ */
  const OTP_RE = /\b(?:code|kode|otp|verifikasi|verification|pin|passcode|安全码|验证码)[^\d]{0,18}(\d{4,8})\b|\b(\d{6})\b/i;

  function formatCfRemainingShort(item) {
    if (item?.never_expires === true || Number(item?.never_expires) === 1) {
      return 'Permanen';
    }
    let rem = typeof item?.remaining_seconds === 'number' ? item.remaining_seconds : null;
    if (rem === null) {
      const expSrc = item?.effective_expires_at || item?.custom_expires_at;
      if (expSrc) {
        const iso = String(expSrc).trim().replace(' ', 'T');
        const ms = Date.parse(iso.endsWith('Z') ? iso : `${iso}Z`);
        if (!Number.isNaN(ms)) rem = Math.max(0, Math.floor((ms - Date.now()) / 1000));
      } else if (item?.created_at) {
        const iso = String(item.created_at).trim().replace(' ', 'T');
        const ms = Date.parse(iso.endsWith('Z') ? iso : `${iso}Z`);
        if (!Number.isNaN(ms)) rem = Math.max(0, Math.floor((ms + 86400 * 1000 - Date.now()) / 1000));
      }
    }
    if (rem === null) return '24j';
    if (rem <= 0) return 'Kedaluwarsa';
    if (rem >= 86400 * 2) {
      return `Sisa ${Math.ceil(rem / 86400)} hari`;
    }
    const hrs = Math.floor(rem / 3600);
    const mins = Math.max(1, Math.floor((rem % 3600) / 60));
    return hrs >= 1 ? `Sisa ${hrs}j` : `Sisa ${mins}m`;
  }

  let editingCfTtlEmail = '';

  function openCfTtlEditor(emailAddr) {
    editingCfTtlEmail = String(emailAddr || '').trim();
    if (!editingCfTtlEmail) return;
    const sc = document.getElementById('agyCfTtlSheet');
    const lbl = document.getElementById('agyCfTtlTargetEmail');
    const sel = document.getElementById('agyEditCfTtlSelect');
    const cust = document.getElementById('agyEditCfTtlCustom');
    if (!sc || !sel) return;
    if (lbl) lbl.textContent = editingCfTtlEmail;
    const item = (typeof accountsCache !== 'undefined' && Array.isArray(accountsCache?.temp))
      ? accountsCache.temp.find(t => String(t?.email || '').toLowerCase() === editingCfTtlEmail.toLowerCase())
      : null;
    if (item && (item.never_expires === true || Number(item.never_expires) === 1)) {
      sel.value = 'never';
    } else {
      sel.value = '1440';
    }
    if (cust) cust.style.display = sel.value === 'custom' ? 'block' : 'none';
    sc.classList.add('is-open');
  }

  function closeCfTtlEditor() {
    document.getElementById('agyCfTtlSheet')?.classList.remove('is-open');
  }

  /* ------------------------------------------------------------------------
     6B. Secure Temp Mail Developer REST API Manager (#agyApiKeysSheet)
     ------------------------------------------------------------------------ */
  let apiCreatorPreset = 'standard';

  function setApiManagerTab(tab) {
    ['keys', 'create', 'docs'].forEach(t => {
      document.querySelector(`#agyApiKeysSheet [data-api-tab="${t}"]`)?.classList.toggle('is-active', t === tab);
      document.getElementById(`agyApiPane-${t}`)?.classList.toggle('is-active', t === tab);
    });
  }

  function setApiCreatorPreset(preset) {
    apiCreatorPreset = preset === 'custom' ? 'custom' : 'standard';
    ['standard', 'custom'].forEach(p => {
      const on = p === apiCreatorPreset;
      const r = document.getElementById(`agyApiPresetRadio-${p}`);
      if (r) {
        r.style.border = `1.5px solid ${on ? 'var(--ios-tint)' : 'var(--ios-label-3)'}`;
        r.style.background = on ? 'var(--ios-tint)' : 'transparent';
        r.innerHTML = on
          ? '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><path d="M20 6 9 17l-5-5"/></svg>'
          : '';
      }
    });
    const adv = document.getElementById('agyApiAdvancedBox');
    if (adv) adv.style.display = apiCreatorPreset === 'custom' ? 'flex' : 'none';
  }

  function copyApiDocCurl(kind) {
    const tok = document.getElementById('agyNewApiKeyValue')?.value || 'brm_live_TOKEN_ANDA';
    const base = window.location.origin;
    let cmd = '';
    let label = 'Contoh cURL disalin!';
    if (kind === 'wait') {
      cmd = `curl -s "${base}/api/v1/tempmail/emails/ALAMAT_EMAIL/wait?timeout=25&otp_only=1" \\\n  -H "Authorization: Bearer ${tok}"`;
      label = 'cURL Wait OTP disalin!';
    } else if (kind === 'messages') {
      cmd = `curl -s "${base}/api/v1/tempmail/emails/ALAMAT_EMAIL/messages?otp_only=1&include_body=1" \\\n  -H "Authorization: Bearer ${tok}"`;
      label = 'cURL Baca OTP disalin!';
    } else if (kind === 'domains') {
      cmd = `curl -s "${base}/api/v1/tempmail/domains" \\\n  -H "Authorization: Bearer ${tok}"`;
      label = 'cURL Daftar Domain disalin!';
    } else if (kind === 'delete') {
      cmd = `curl -s -X DELETE "${base}/api/v1/tempmail/emails/ALAMAT_EMAIL" \\\n  -H "Authorization: Bearer ${tok}"`;
      label = 'cURL Hapus Email disalin!';
    } else {
      cmd = `curl -s -X POST "${base}/api/v1/tempmail/emails" \\\n  -H "Authorization: Bearer ${tok}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"provider":"cloudflare","ttl_minutes":1440}'`;
      label = 'cURL Buat Email disalin!';
    }
    copyTextSafe(cmd, label);
  }

  function openTempMailApiManager() {
    const sc = document.getElementById('agyApiKeysSheet');
    if (!sc) return;
    setApiCreatorPreset(apiCreatorPreset);
    setApiManagerTab('keys');
    sc.classList.add('is-open');
    loadTempMailApiKeys(false);
  }

  function closeTempMailApiManager() {
    document.getElementById('agyApiKeysSheet')?.classList.remove('is-open');
  }

  function formatMaxTtlLabel(mins) {
    const n = Number(mins);
    if (n === 0) return 'Permanen';
    if (n >= 1440 && n % 1440 === 0) return `Maks ${n / 1440} hari`;
    if (n >= 60 && n % 60 === 0) return `Maks ${n / 60} jam`;
    return `Maks ${n} mnt`;
  }

  function renderApiDomainChips(domains) {
    const chipsBox = document.getElementById('agyApiCfDomainChips');
    if (!chipsBox) return;
    const prevSelected = new Set(
      Array.from(chipsBox.querySelectorAll('.agy-api-chip.is-on')).map(b => b.getAttribute('data-api-dom') || '*')
    );
    const allOn = prevSelected.size === 0 || prevSelected.has('*');
    const items = ['*', ...(Array.isArray(domains) ? domains : [])];
    chipsBox.innerHTML = items.map(dom => {
      const isAll = dom === '*';
      const on = isAll ? allOn : (!allOn && prevSelected.has(dom));
      const text = isAll ? 'Semua Domain' : `@${dom}`;
      return `<button type="button" class="agy-api-chip ${on ? 'is-on' : ''}" data-api-dom="${esc(dom)}">${esc(text)}</button>`;
    }).join('');

    chipsBox.querySelectorAll('[data-api-dom]').forEach(btn => {
      btn.addEventListener('click', () => {
        const d = btn.getAttribute('data-api-dom') || '*';
        const allBtn = chipsBox.querySelector('[data-api-dom="*"]');
        if (d === '*') {
          chipsBox.querySelectorAll('[data-api-dom]').forEach(b => b.classList.toggle('is-on', b === allBtn));
        } else {
          allBtn?.classList.remove('is-on');
          btn.classList.toggle('is-on');
          if (!chipsBox.querySelector('.agy-api-chip.is-on')) {
            allBtn?.classList.add('is-on');
          }
        }
      });
    });
  }

  async function loadTempMailApiKeys(autoPickTab = false) {
    const box = document.getElementById('agyApiKeysListBox');
    const tabBtn = document.getElementById('agyApiTabBtnKeys');
    if (!box) return;
    box.innerHTML = '<div class="agy-api-card" style="padding:18px;text-align:center;font-size:12.5px;color:var(--ios-label-2);">Memuat kunci API...</div>';
    try {
      const res = await fetch('/api/tempmail-api/keys');
      const data = await res.json();
      if (!data || !data.success) {
        box.innerHTML = `<div class="agy-api-card" style="padding:14px;font-size:12.5px;color:var(--ios-destructive);">${esc(data?.error || 'Gagal memuat daftar kunci')}</div>`;
        return;
      }

      renderApiDomainChips(data.cloudflare_domains || []);

      const keys = Array.isArray(data.keys) ? data.keys : [];
      const activeCnt = keys.filter(k => k.status === 'active').length;
      if (tabBtn) tabBtn.textContent = activeCnt > 0 ? `Kunci (${activeCnt})` : 'Kunci API';

      if (!keys.length) {
        box.innerHTML = `
          <div class="agy-api-card" style="padding:26px 18px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;">
            <span class="agy-empty-vec-badge">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>
            </span>
            <div style="font-size:14.5px;font-weight:700;color:var(--ios-label);">Belum Ada Kunci API</div>
            <div style="font-size:12.5px;color:var(--ios-label-2);max-width:280px;line-height:1.45;">
              Buat kunci API terisolasi untuk membuat alamat Temp Mail &amp; membaca kode OTP otomatis dari script atau aplikasi luar.
            </div>
            <button type="button" id="agyEmptyJumpCreateApiBtn" class="agy-tint-btn" style="margin-top:4px;height:40px;padding:0 18px;font-size:13px;">
              + Buat Kunci API Pertama
            </button>
          </div>
        `;
        document.getElementById('agyEmptyJumpCreateApiBtn')?.addEventListener('click', () => {
          setApiManagerTab('create');
          setTimeout(() => document.getElementById('agyApiKeyNameInput')?.focus(), 60);
        });
        return;
      }

      if (autoPickTab) setApiManagerTab('keys');

      box.innerHTML = keys.map(k => {
        const isActive = k.status === 'active';
        const statusBg = isActive ? 'rgba(16,185,129,0.14)' : 'var(--ios-destructive-soft)';
        const statusColor = isActive ? '#10b981' : 'var(--ios-destructive)';
        const statusLabel = isActive ? 'Aktif' : (k.status === 'revoked' ? 'Dicabut' : 'Kedaluwarsa');
        const scopeLabel = k.scope_mode === 'all_temp' ? 'Semua Temp Mail' : 'Isolasi Key';
        const permLabel = k.permission === 'readonly' ? 'Baca Saja' : 'Buat & Baca';
        const domLabel = (!k.allowed_domains || k.allowed_domains === '*') ? 'Semua Domain' : k.allowed_domains;
        return `
          <div class="agy-api-key-item">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
              <span style="font-size:14.5px;font-weight:700;color:var(--ios-label);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(k.name)}</span>
              <span style="font-size:11px;font-weight:700;padding:2px 9px;border-radius:999px;background:${statusBg};color:${statusColor};flex-shrink:0;">${statusLabel}</span>
            </div>
            <div style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;">
              <code style="font-size:11.5px;padding:2px 8px;border-radius:7px;background:var(--glass-field);color:var(--ios-tint);font-family:ui-monospace,SFMono-Regular,Menlo,monospace !important;">${esc(k.key_prefix)}••••</code>
              <span style="font-size:11.5px;color:var(--ios-label-2);">${esc(scopeLabel)} · ${esc(permLabel)} · ${esc(formatMaxTtlLabel(k.max_ttl_minutes))}</span>
            </div>
            <div style="font-size:11.5px;color:var(--ios-label-3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
              Domain: ${esc(domLabel)}
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:6px;border-top:0.5px solid var(--ios-sep);">
              <span class="agy-tabular" style="font-size:11.5px;color:var(--ios-label-2);">
                Hari ini <strong>${k.used_daily_creates}/${k.daily_create_limit}</strong> · ${k.created_count} dibuat · ${k.read_count} baca
              </span>
              <span style="display:inline-flex;align-items:center;gap:6px;flex-shrink:0;">
                ${isActive ? `<button type="button" data-revoke-apikey="${k.id}" class="agy-pill-btn" style="height:28px;padding:0 11px;font-size:11.5px;">Cabut</button>` : ''}
                <button type="button" data-delete-apikey="${k.id}" style="height:28px;padding:0 11px;border-radius:999px;border:none;background:var(--ios-destructive-soft);color:var(--ios-destructive);font-size:11.5px;font-weight:600;cursor:pointer;">Hapus</button>
              </span>
            </div>
          </div>
        `;
      }).join('');

      box.querySelectorAll('[data-revoke-apikey]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-revoke-apikey');
          btn.disabled = true;
          try {
            const r = await fetch(`/api/tempmail-api/keys/${id}/revoke`, { method: 'POST' });
            const d = await r.json();
            if (d && d.success) {
              if (typeof showToast === 'function') showToast('Kunci API berhasil dicabut', 'success');
              loadTempMailApiKeys();
            }
          } catch (_) {}
        });
      });

      box.querySelectorAll('[data-delete-apikey]').forEach(btn => {
        btn.addEventListener('click', async () => {
          const id = btn.getAttribute('data-delete-apikey');
          btn.disabled = true;
          try {
            const r = await fetch(`/api/tempmail-api/keys/${id}`, { method: 'DELETE' });
            const d = await r.json();
            if (d && d.success) {
              if (typeof showToast === 'function') showToast('Kunci API dihapus', 'success');
              loadTempMailApiKeys();
            }
          } catch (_) {}
        });
      });
    } catch (_) {
      box.innerHTML = '<div class="agy-api-card" style="padding:14px;font-size:12.5px;color:var(--ios-destructive);">Gagal memuat daftar kunci API</div>';
    }
  }

  async function createTempMailApiKey() {
    const nameEl = document.getElementById('agyApiKeyNameInput');
    const name = (nameEl?.value || '').trim();
    if (!name) {
      if (typeof showToast === 'function') showToast('Isi nama aplikasi / script terlebih dahulu', 'error');
      nameEl?.focus();
      return;
    }

    let payload;
    if (apiCreatorPreset === 'standard') {
      payload = {
        name,
        scope_mode: 'own_only',
        permission: 'readwrite',
        allowed_providers: ['cloudflare', 'gptmail', 'duckmail'],
        allowed_domains: '*',
        max_ttl_minutes: 1440,
        daily_create_limit: 100,
      };
    } else {
      const provs = Array.from(document.querySelectorAll('#agyApiProvChips .agy-api-chip.is-on'))
        .map(b => b.getAttribute('data-api-prov'))
        .filter(Boolean);
      if (!provs.length) {
        if (typeof showToast === 'function') showToast('Pilih minimal 1 provider', 'error');
        return;
      }
      const domChips = Array.from(document.querySelectorAll('#agyApiCfDomainChips .agy-api-chip.is-on'))
        .map(b => b.getAttribute('data-api-dom'))
        .filter(Boolean);
      const domainsVal = (!domChips.length || domChips.includes('*')) ? '*' : domChips.join(',');
      const maxTtl = parseInt(document.getElementById('agyApiKeyMaxTtlSelect')?.value || '1440', 10);
      const dailyCap = parseInt(document.getElementById('agyApiKeyDailyCapSelect')?.value || '100', 10) || 100;
      payload = {
        name,
        scope_mode: document.getElementById('agyApiKeyScopeSelect')?.value || 'own_only',
        permission: document.getElementById('agyApiKeyPermSelect')?.value || 'readwrite',
        allowed_providers: provs,
        allowed_domains: domainsVal,
        max_ttl_minutes: Number.isFinite(maxTtl) ? maxTtl : 1440,
        daily_create_limit: dailyCap,
      };
    }

    const btn = document.getElementById('agyCreateApiKeyBtn');
    if (btn) btn.disabled = true;
    try {
      const res = await fetch('/api/tempmail-api/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (data && data.success && data.api_key) {
        if (nameEl) nameEl.value = '';
        const reveal = document.getElementById('agyNewApiKeyRevealBox');
        const valInput = document.getElementById('agyNewApiKeyValue');
        if (valInput) valInput.value = data.api_key;
        if (reveal) reveal.style.display = 'flex';
        setApiManagerTab('keys');
        await copyTextSafe(data.api_key, 'Kunci API dibuat & otomatis disalin!');
        loadTempMailApiKeys();
      } else if (typeof handleApiError === 'function') {
        handleApiError(data, 'Gagal membuat Kunci API');
      }
    } catch (_) {
      if (typeof showToast === 'function') showToast('Gagal membuat Kunci API', 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  /* ------------------------------------------------------------------------
     6C. Cross-Account Unified Search & Recent Inbox (#agyUnifiedSearchSheet)
     ------------------------------------------------------------------------ */
  let unifiedSearchScope = 'all';
  let unifiedSearchDebounceTimer = null;
  let unifiedSearchItems = [];
  let unifiedSearchReqSeq = 0;

  function openUnifiedSearchSheet(initialQuery) {
    const sc = document.getElementById('agyUnifiedSearchSheet');
    if (!sc) return;
    const inp = document.getElementById('agyUnifiedSearchInput');
    if (inp && typeof initialQuery === 'string') {
      inp.value = initialQuery;
    }
    sc.classList.add('is-open');
    runUnifiedInboxSearch(false);
    if (!isMobile() || typeof initialQuery === 'string') {
      setTimeout(() => inp?.focus(), 60);
    }
  }

  function closeUnifiedSearchSheet() {
    document.getElementById('agyUnifiedSearchSheet')?.classList.remove('is-open');
  }

  function formatUnifiedShortDate(dateStr, sortTs) {
    let tsMs = Number(sortTs || 0) * 1000;
    if (!tsMs && dateStr) {
      const parsed = Date.parse(String(dateStr).replace(' ', 'T'));
      if (!Number.isNaN(parsed)) tsMs = parsed;
    }
    if (!tsMs) return String(dateStr || '').slice(0, 16);
    const diffSec = Math.floor((Date.now() - tsMs) / 1000);
    if (diffSec >= -60 && diffSec < 60) return 'Baru saja';
    if (diffSec >= 60 && diffSec < 3600) return `${Math.floor(diffSec / 60)}m lalu`;
    const dt = new Date(tsMs);
    const now = new Date();
    if (dt.toDateString() === now.toDateString()) {
      return dt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
    }
    return dt.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
  }

  function getUnifiedBadgeColors(badge) {
    const b = String(badge || '').toLowerCase();
    if (b === 'gmail') return { bg: 'rgba(234,67,53,0.13)', fg: '#ea4335' };
    if (b === 'domain sendiri') return { bg: 'rgba(99,102,241,0.14)', fg: '#6366f1' };
    if (b === 'temp-mail.org') return { bg: 'rgba(16,185,129,0.14)', fg: '#10b981' };
    if (b === 'duckmail' || b === 'gptmail' || b === 'temp mail') return { bg: 'rgba(245,158,11,0.14)', fg: '#d97706' };
    return { bg: 'var(--ios-tint-soft)', fg: 'var(--ios-tint)' };
  }

  async function runUnifiedInboxSearch(isLive = false) {
    const box = document.getElementById('agyUnifiedResultsBox');
    const meta = document.getElementById('agyUnifiedSearchMeta');
    const scanBtn = document.getElementById('agyUnifiedLiveScanBtn');
    const scanLbl = document.getElementById('agyUnifiedLiveScanLabel');
    if (!box) return;

    const q = (document.getElementById('agyUnifiedSearchInput')?.value || '').trim();
    const seq = ++unifiedSearchReqSeq;

    if (isLive) {
      if (scanBtn) scanBtn.disabled = true;
      if (scanLbl) scanLbl.textContent = 'Memindai...';
      if (meta) meta.textContent = 'Memindai pesan terbaru langsung dari seluruh akun aktif...';
    } else if (!unifiedSearchItems.length) {
      box.innerHTML = '<div class="agy-api-card" style="padding:20px;text-align:center;font-size:12.5px;color:var(--ios-label-2);">Memuat kotak masuk gabungan...</div>';
    }

    try {
      const params = new URLSearchParams({
        q,
        scope: unifiedSearchScope,
        live: isLive ? '1' : '0',
        limit: '50',
      });
      const res = await fetch(`/api/unified-inbox/search?${params.toString()}`);
      const data = await res.json();
      if (seq !== unifiedSearchReqSeq) return;

      if (!data || !data.success) {
        box.innerHTML = `<div class="agy-api-card" style="padding:14px;font-size:12.5px;color:var(--ios-destructive);">${esc(data?.error || 'Gagal memuat pencarian global')}</div>`;
        return;
      }

      unifiedSearchItems = Array.isArray(data.emails) ? data.emails : [];
      const totalMatches = Number(data.total_matches || unifiedSearchItems.length);
      const totalIndexed = Number(data.total_indexed || 0);

      if (meta) {
        if (data.live_scanned) {
          meta.textContent = `Sinkron live ${data.scanned_accounts || 0} akun selesai · ${totalMatches} pesan cocok`;
        } else if (q) {
          meta.textContent = `Ditemukan ${totalMatches} pesan untuk "${q}" (dari ${totalIndexed} pesan terindeks)`;
        } else {
          meta.textContent = `Menampilkan ${unifiedSearchItems.length} pesan terbaru (${totalIndexed} terindeks) · Ketuk Pindai Live untuk sinkron semua akun`;
        }
      }

      if (!unifiedSearchItems.length) {
        box.innerHTML = `
          <div class="agy-api-card" style="padding:24px 18px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;">
            <span class="agy-empty-vec-badge">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            </span>
            <div style="font-size:14.5px;font-weight:700;color:var(--ios-label);">${q ? 'Tidak Ada Pesan yang Cocok' : 'Indeks Lokal Masih Kosong'}</div>
            <div style="font-size:12.5px;color:var(--ios-label-2);max-width:290px;line-height:1.45;">
              ${isLive
                ? 'Seluruh akun aktif telah dipindai dan belum ada pesan yang cocok dengan kata kunci tersebut.'
                : 'Ketuk Pindai Live untuk menarik pesan terbaru secara paralel dari seluruh akun Outlook, Gmail, dan Temp Mail.'}
            </div>
            ${!isLive ? '<button type="button" id="agyUnifiedEmptyLiveBtn" class="agy-tint-btn" style="margin-top:4px;height:38px;padding:0 16px;font-size:12.5px;">Pindai Seluruh Akun Sekarang</button>' : ''}
          </div>
        `;
        document.getElementById('agyUnifiedEmptyLiveBtn')?.addEventListener('click', () => runUnifiedInboxSearch(true));
        return;
      }

      box.innerHTML = unifiedSearchItems.map((it, idx) => {
        const badgeStyle = getUnifiedBadgeColors(it.provider_badge);
        const dateLbl = formatUnifiedShortDate(it.date, it.sort_ts);
        const otpCode = String(it.otp_code || '').trim();
        const prevTxt = String(it.body_preview || '').replace(/\s+/g, ' ').trim() || 'Ketuk untuk membuka isi pesan lengkap';
        return `
          <div class="agy-unified-mail-card" data-uni-idx="${idx}" role="button" tabindex="0">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;">
              <span style="display:inline-flex;align-items:center;gap:6px;min-width:0;flex:1;">
                <span style="font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:${badgeStyle.bg};color:${badgeStyle.fg};flex-shrink:0;">${esc(it.provider_badge || 'Email')}</span>
                <span style="font-size:11.5px;font-weight:600;color:var(--ios-tint);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.mailbox_email)}</span>
              </span>
              <span class="agy-tabular" style="font-size:11px;color:var(--ios-label-3);flex-shrink:0;">${esc(dateLbl)}</span>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;">
              <span style="font-size:12px;font-weight:500;color:var(--ios-label-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;">Dari: ${esc(it.from || 'Tidak diketahui')}</span>
              <span style="display:inline-flex;align-items:center;gap:5px;flex-shrink:0;">
                ${it.has_attachments ? `<span style="color:var(--ios-label-2);display:inline-flex;" title="Memiliki Lampiran">${VECTOR_ICONS.paperclip}</span>` : ''}
                ${otpCode ? `<button type="button" class="agy-otp-pill" data-copy-uni-otp="${esc(otpCode)}" style="margin:0;cursor:pointer;border:none;">OTP ${esc(otpCode)}</button>` : ''}
              </span>
            </div>
            <div style="font-size:13.5px;font-weight:650;color:var(--ios-label);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.subject || 'Tanpa Subjek')}</div>
            <div style="font-size:12px;color:var(--ios-label-2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(prevTxt)}</div>
          </div>
        `;
      }).join('');

      box.querySelectorAll('[data-copy-uni-otp]').forEach(btn => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          const code = btn.getAttribute('data-copy-uni-otp') || '';
          if (code) copyTextSafe(code, `Kode OTP disalin: ${code}`);
        });
      });

      box.querySelectorAll('[data-uni-idx]').forEach(card => {
        card.addEventListener('click', () => {
          const picked = unifiedSearchItems[Number(card.getAttribute('data-uni-idx'))];
          if (picked) openUnifiedSearchResult(picked);
        });
      });
    } catch (_) {
      if (seq === unifiedSearchReqSeq) {
        box.innerHTML = '<div class="agy-api-card" style="padding:14px;font-size:12.5px;color:var(--ios-destructive);">Gagal menghubungi server pencarian</div>';
      }
    } finally {
      if (isLive && seq === unifiedSearchReqSeq) {
        if (scanBtn) scanBtn.disabled = false;
        if (scanLbl) scanLbl.textContent = 'Pindai Live';
      }
    }
  }

  async function openUnifiedSearchResult(item) {
    if (!item || !item.mailbox_email) return;
    closeUnifiedSearchSheet();

    if (item.is_temp) {
      const tg = findTempGroup();
      if (tg && !getIsTempGroup() && typeof window.selectGroup === 'function') {
        await window.selectGroup(Number(tg.id));
      }
      if (typeof window.selectTempEmail === 'function') {
        window.selectTempEmail(item.mailbox_email);
      }
    } else {
      const targetGid = Number(item.group_id || 0) || Number(findBestNormalGroup()?.id || 0);
      if (targetGid > 0 && (getIsTempGroup() || Number(getCurGroupId()) !== targetGid) && typeof window.selectGroup === 'function') {
        await window.selectGroup(targetGid);
      }
      if (typeof window.selectAccount === 'function') {
        window.selectAccount(item.mailbox_email, Number(item.account_id || 0));
      }
    }

    const wantId = String(item.id || '');
    const wantSubj = String(item.subject || '').trim();
    if (!wantId && !wantSubj) return;

    let tries = 0;
    const waiter = setInterval(() => {
      tries += 1;
      const rows = Array.from(document.querySelectorAll('#emailList .email-item'));
      let hit = wantId ? rows.find(r => (r.getAttribute('data-email-id') || '') === wantId) : null;
      if (!hit && wantSubj && rows.length) {
        hit = rows.find(r => (r.querySelector('.email-subject')?.textContent || '').trim() === wantSubj);
      }
      if (hit) {
        clearInterval(waiter);
        const clickTarget = hit.querySelector('.email-body') || hit;
        clickTarget.click();
      } else if (tries >= 28) {
        clearInterval(waiter);
      }
    }, 125);
  }

  function ensureShareDuration3DayOption() {
    const preset = document.getElementById('emailShareDurationPreset');
    if (preset && !preset.querySelector('option[value="4320"]')) {
      const opt7d = preset.querySelector('option[value="10080"]');
      const opt3d = document.createElement('option');
      opt3d.value = '4320';
      opt3d.textContent = '3 Hari';
      if (opt7d) preset.insertBefore(opt3d, opt7d);
      else preset.appendChild(opt3d);
    }
  }

  function installTempEmailShareSupport() {
    ensureShareDuration3DayOption();

    if (typeof window.showCreateEmailShareModal === 'function' && !window.showCreateEmailShareModal.__agyTempShare) {
      const origShow = window.showCreateEmailShareModal;
      const wrappedShow = function (accountId, email, ...rest) {
        ensureShareDuration3DayOption();
        const modal = document.getElementById('createEmailShareModal');
        if (modal) modal.dataset.agyIsTemp = '0';
        const allowRow = document.getElementById('emailShareAllowActions')?.closest('.form-group');
        if (allowRow) allowRow.style.display = '';
        return origShow.call(this, accountId, email, ...rest);
      };
      wrappedShow.__agyTempShare = true;
      window.showCreateEmailShareModal = wrappedShow;
    }

    if (typeof window.createEmailShare === 'function' && !window.createEmailShare.__agyTempShare) {
      const origCreate = window.createEmailShare;
      const wrappedCreate = async function (...args) {
        const modal = document.getElementById('createEmailShareModal');
        if (!modal || modal.dataset.agyIsTemp !== '1') {
          return origCreate.apply(this, args);
        }
        const emailAddr = (document.getElementById('emailShareAccountEmail')?.value || '').trim();
        const accountId = parseInt(document.getElementById('emailShareAccountId')?.value || '0', 10) || 0;
        const neverExpires = !!document.getElementById('emailShareNeverExpires')?.checked;
        const durationMinutes = typeof getEmailShareDurationMinutes === 'function' ? getEmailShareDurationMinutes() : 1440;
        const maxEmailCount = typeof getEmailShareMaxEmailCount === 'function' ? getEmailShareMaxEmailCount() : null;
        const accessCode = document.getElementById('emailShareAccessCode')?.value || '';

        if (!emailAddr) {
          if (typeof showToast === 'function') showToast('Alamat email tidak ditemukan', 'error');
          return;
        }
        if (!neverExpires && durationMinutes <= 0) {
          if (typeof showToast === 'function') showToast('Durasi berbagi tidak valid', 'error');
          return;
        }
        if (typeof isEmailShareVisibilityLimited === 'function' && isEmailShareVisibilityLimited() && (maxEmailCount < 1 || maxEmailCount > 50)) {
          if (typeof showToast === 'function') showToast('Batas jumlah email harus 1–50', 'error');
          return;
        }
        if (accessCode && !/^[A-Za-z0-9]{4,32}$/.test(accessCode)) {
          if (typeof showToast === 'function') showToast('Kode akses harus 4–32 huruf atau angka', 'error');
          return;
        }

        const btn = document.getElementById('createEmailShareBtn');
        if (btn) btn.disabled = true;
        try {
          const res = await fetch('/api/email-shares', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              is_temp_email: true,
              account_id: accountId,
              email: emailAddr,
              duration_minutes: durationMinutes,
              never_expires: neverExpires,
              max_email_count: maxEmailCount,
              access_code: accessCode,
              allow_actions: false,
            }),
          });
          const data = await res.json();
          if (data && data.success) {
            if (typeof renderEmailShareCreateResult === 'function') {
              renderEmailShareCreateResult(data.share, accessCode);
            }
            if (typeof showToast === 'function') showToast('Tautan berbagi berhasil dibuat', 'success');
            if (typeof loadEmailShares === 'function') loadEmailShares();
            if (typeof accountsCache !== 'undefined' && accountsCache) delete accountsCache['temp'];
            if (typeof loadTempEmails === 'function') loadTempEmails(true);
          } else if (typeof handleApiError === 'function') {
            handleApiError(data, 'Gagal membuat tautan berbagi');
          }
        } catch (err) {
          if (typeof showToast === 'function') showToast('Gagal membuat tautan berbagi', 'error');
        } finally {
          if (btn) btn.disabled = false;
        }
      };
      wrappedCreate.__agyTempShare = true;
      window.createEmailShare = wrappedCreate;
    }
  }

  function openTempEmailShareModal(tempId, emailAddr, prefill = null) {
    installTempEmailShareSupport();
    ensureShareDuration3DayOption();
    if (typeof resetEmailShareCreateForm === 'function') {
      resetEmailShareCreateForm();
    }
    const modal = document.getElementById('createEmailShareModal');
    if (modal) modal.dataset.agyIsTemp = '1';
    const idInput = document.getElementById('emailShareAccountId');
    if (idInput) idInput.value = String(tempId || 0);
    const emailInput = document.getElementById('emailShareAccountEmail');
    if (emailInput) emailInput.value = String(emailAddr || '');
    const allowRow = document.getElementById('emailShareAllowActions')?.closest('.form-group');
    if (allowRow) allowRow.style.display = 'none';

    if (prefill) {
      const neverEl = document.getElementById('emailShareNeverExpires');
      const presetEl = document.getElementById('emailShareDurationPreset');
      const customEl = document.getElementById('emailShareCustomDuration');
      if (neverEl) neverEl.checked = !!prefill.neverExpires;
      if (presetEl && prefill.presetVal) presetEl.value = prefill.presetVal;
      if (customEl && prefill.customMin) customEl.value = String(prefill.customMin);
      if (typeof syncEmailShareDurationPreset === 'function') syncEmailShareDurationPreset();
      if (typeof toggleEmailShareNeverExpires === 'function') toggleEmailShareNeverExpires();
    }

    if (typeof showModal === 'function') {
      showModal('createEmailShareModal');
    }
  }

  function syncUniversalTempMailOrgBadges() {
    const list = document.getElementById('accountList');
    if (!list || !getIsTempGroup()) return;
    const tempItems = (typeof accountsCache !== 'undefined' && Array.isArray(accountsCache?.temp))
      ? accountsCache.temp
      : [];
    const byEmail = new Map();
    tempItems.forEach(t => {
      if (t && t.email) byEmail.set(String(t.email).toLowerCase(), t);
    });
    if (!byEmail.size) return;
    list.querySelectorAll('.account-item:not(.cloudflare-global-account-item)').forEach(row => {
      const addr = row.querySelector('.account-email')?.textContent?.trim().toLowerCase();
      const item = addr ? byEmail.get(addr) : null;
      if (!item) return;
      const pill = row.querySelector('.account-status-pill.provider');
      if (item.provider === 'tempmail_org' && pill) {
        pill.style.setProperty('--pill-accent', '#10b981');
        pill.textContent = 'Temp-Mail.org';
      } else if (item.provider === 'cloudflare' && pill) {
        let ttlChip = row.querySelector('.agy-cf-ttl-chip');
        if (!ttlChip) {
          ttlChip = document.createElement('span');
          ttlChip.className = 'agy-cf-ttl-chip agy-tabular';
          pill.insertAdjacentElement('afterend', ttlChip);
        }
        ttlChip.textContent = formatCfRemainingShort(item);
        ttlChip.title = 'Otomatis dihapus setelah 24 jam (alamat & pesan)';
      }
    });
  }

  function installDesktopTempMailOrgSupport() {
    // 1. Add Temp-Mail.org filter chip to #tempEmailProviderFilter (desktop toolbar)
    const chipGroup = document.querySelector('#tempEmailProviderFilter .toolbar-chip-group');
    if (chipGroup && !chipGroup.querySelector('[data-provider="tempmail_org"]')) {
      const btn = document.createElement('button');
      btn.className = 'provider-filter-btn';
      btn.setAttribute('data-provider', 'tempmail_org');
      btn.textContent = 'Temp-Mail.org';
      btn.addEventListener('click', () => {
        if (typeof filterTempEmailByProvider === 'function') filterTempEmailByProvider('tempmail_org');
      });
      chipGroup.appendChild(btn);
    }

    // 2. Extend desktop showTempEmailProviderModal & toggleTempEmailProvider
    if (typeof window.showTempEmailProviderModal === 'function' && !window.showTempEmailProviderModal.__agyTmOrg) {
      const origShow = window.showTempEmailProviderModal;
      const wrappedShow = function (...args) {
        const r = origShow.apply(this, args);
        const modal = document.getElementById('tempEmailProviderModal');
        const tabs = modal?.querySelector('.provider-tabs');
        if (tabs && !document.getElementById('providerTempmailOrg')) {
          const tab = document.createElement('div');
          tab.className = 'provider-tab-item';
          tab.innerHTML = `
            <input type="radio" id="providerTempmailOrg" name="tempEmailProvider" value="tempmail_org" onchange="toggleTempEmailProvider('tempmail_org')">
            <label class="provider-tab-label" for="providerTempmailOrg" id="providerLabelTempmailOrg">
              <svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
                <rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
              </svg>
              <span>Temp-Mail.org</span>
            </label>
          `;
          tabs.appendChild(tab);
        }
        const bodyEl = modal?.querySelector('.temp-email-provider-modal-body');
        if (bodyEl && !document.getElementById('tempmailOrgFields')) {
          const box = document.createElement('div');
          box.id = 'tempmailOrgFields';
          box.style.display = 'none';
          box.innerHTML = `
            <div class="form-group">
              <label class="form-label">Domain Publik Temp-Mail.org</label>
              <select class="form-input" id="tempmailOrgDesktopDomain" style="width: 100%;"></select>
            </div>
            <div class="form-group">
              <label class="form-label">Nama Depan (Opsional — kosongkan untuk acak)</label>
              <input type="text" class="form-input" id="tempmailOrgDesktopUsername" placeholder="mis: promo.akun (kosongkan untuk otomatis)">
            </div>
          `;
          bodyEl.appendChild(box);
        }
        loadTmOrgDomainsSafe(true).then(doms => {
          const sel = document.getElementById('tempmailOrgDesktopDomain');
          if (sel) sel.innerHTML = doms.map(d => `<option value="${esc(d)}">@${esc(d)}</option>`).join('');
        });
        return r;
      };
      wrappedShow.__agyTmOrg = true;
      window.showTempEmailProviderModal = wrappedShow;
    }

    if (typeof window.toggleTempEmailProvider === 'function' && !window.toggleTempEmailProvider.__agyTmOrg) {
      const origToggle = window.toggleTempEmailProvider;
      const wrappedToggle = function (prov, ...rest) {
        const r = origToggle.call(this, prov, ...rest);
        const tmBox = document.getElementById('tempmailOrgFields');
        const gptBox = document.getElementById('gptmailFields');
        if (tmBox) {
          if (prov === 'tempmail_org') {
            tmBox.style.display = 'block';
            if (gptBox) gptBox.style.display = 'none';
          } else {
            tmBox.style.display = 'none';
          }
        }
        return r;
      };
      wrappedToggle.__agyTmOrg = true;
      window.toggleTempEmailProvider = wrappedToggle;
    }

    if (typeof window.doGenerateTempEmail === 'function' && !window.doGenerateTempEmail.__agyTmOrg) {
      const origGen = window.doGenerateTempEmail;
      const wrappedGen = async function (...args) {
        const checked = document.querySelector('input[name="tempEmailProvider"]:checked')?.value;
        if (checked !== 'tempmail_org') {
          return origGen.apply(this, args);
        }
        const btn = document.getElementById('createTempEmailBtn');
        const origTxt = btn ? btn.textContent : '';
        if (btn) { btn.disabled = true; btn.textContent = 'Membuat...'; }
        try {
          const domain = document.getElementById('tempmailOrgDesktopDomain')?.value || tmOrgDomainsCache[0] || 'cevipsa.com';
          const username = (document.getElementById('tempmailOrgDesktopUsername')?.value || '').trim().toLowerCase();
          const payload = { provider: 'tempmail_org', domain };
          if (username) payload.username = username;
          const res = await fetch('/api/temp-emails/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          const data = await res.json();
          if (data && data.success) {
            if (typeof showToast === 'function') showToast(`Temp-Mail.org dibuat: ${data.email}`, 'success');
            if (typeof hideModal === 'function') hideModal('tempEmailProviderModal');
            if (typeof accountsCache !== 'undefined' && accountsCache) delete accountsCache['temp'];
            if (typeof loadTempEmails === 'function') loadTempEmails(true);
            if (typeof loadGroups === 'function') loadGroups();
          } else if (typeof handleApiError === 'function') {
            handleApiError(data, 'Gagal membuat Temp-Mail.org');
          }
        } catch (_) {
          if (typeof showToast === 'function') showToast('Gagal membuat Temp-Mail.org', 'error');
        } finally {
          if (btn) { btn.disabled = false; btn.textContent = origTxt; }
        }
      };
      wrappedGen.__agyTmOrg = true;
      window.doGenerateTempEmail = wrappedGen;
    }
  }

  const VECTOR_ICONS = {
    folderAll: '<svg class="agy-vec-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>',
    folderInbox: '<svg class="agy-vec-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
    folderSpam: '<svg class="agy-vec-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="M12 8v4"/><path d="M12 16h.01"/></svg>',
    emptyMail: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/></svg>',
    emptyDoc: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><rect width="20" height="16" x="2" y="4" rx="2.5"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
    emptyFolder: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></svg>',
    emptyBolt: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
    paperclip: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>',
    moreDots: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>'
  };

  function upgradeEmojiIconsToSvg() {
    // 1. Folder tabs (#folderTabs)
    document.querySelectorAll('#folderTabs .folder-tab').forEach(tab => {
      if (tab.dataset.agyVec === '1') return;
      const folder = tab.getAttribute('data-folder') || '';
      let cleanLabel = (tab.textContent || '').replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]/gu, '').trim();
      if (folder === 'all') cleanLabel = 'Semua';
      else if (folder === 'inbox') cleanLabel = 'Kotak Masuk';
      else if (folder === 'junkemail') cleanLabel = 'Spam';
      const ico = folder === 'inbox' ? VECTOR_ICONS.folderInbox : (folder === 'junkemail' ? VECTOR_ICONS.folderSpam : VECTOR_ICONS.folderAll);
      tab.innerHTML = `${ico}<span>${esc(cleanLabel)}</span>`;
      tab.dataset.agyVec = '1';
    });

    // 2. Empty state icons (.empty-state-icon)
    document.querySelectorAll('.empty-state-icon').forEach(el => {
      if (el.querySelector('svg')) return;
      const raw = (el.textContent || '').trim();
      let svg = VECTOR_ICONS.emptyMail;
      if (raw.includes('📄')) svg = VECTOR_ICONS.emptyDoc;
      else if (raw.includes('📁')) svg = VECTOR_ICONS.emptyFolder;
      else if (raw.includes('⚡')) svg = VECTOR_ICONS.emptyBolt;
      el.innerHTML = `<span class="agy-empty-vec-badge">${svg}</span>`;
    });

    // 3. Attachment indicator (.email-attachment-indicator)
    document.querySelectorAll('.email-attachment-indicator').forEach(el => {
      if (!el.querySelector('svg')) el.innerHTML = VECTOR_ICONS.paperclip;
    });

    // 4. Account 3-dot trigger (.account-menu-trigger)
    document.querySelectorAll('.account-menu-trigger').forEach(el => {
      if (!el.querySelector('svg')) el.innerHTML = VECTOR_ICONS.moreDots;
    });

    // 5. Strip leading decorative emojis from native modal titles (⚙️, 🔄, 🏷️, ❌, ⚠️) once per header
    document.querySelectorAll('.modal-header h3:not([data-agy-title-cleaned])').forEach(h3 => {
      h3.dataset.agyTitleCleaned = '1';
      const txt = h3.textContent || '';
      const cleaned = txt.replace(/^[\s\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F]+/gu, '').trim();
      if (cleaned && cleaned !== txt.trim()) {
        h3.textContent = cleaned;
      }
    });
  }

  const SETTINGS_NAV_SPEC = [
    {
      target: 'settingsGeneralSection',
      label: 'Umum',
      icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round"><line x1="4" x2="20" y1="21" y2="21"/><line x1="4" x2="20" y1="14" y2="14"/><line x1="4" x2="20" y1="7" y2="7"/><circle cx="9" cy="7" r="2"/><circle cx="15" cy="14" r="2"/><circle cx="11" cy="21" r="2"/></svg>',
    },
    {
      target: 'settingsCloudflareSection',
      label: 'Cloudflare',
      icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>',
    },
    {
      target: 'settingsDuckMailSection',
      label: 'DuckMail',
      icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>',
    },
    {
      target: 'settingsAccessSection',
      label: 'GPTMail',
      icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/></svg>',
    },
    {
      target: 'settingsSkinSection',
      label: 'Tema',
      icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>',
    },
    {
      target: 'settingsRefreshSection',
      label: 'Penjadwal',
      icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
    },
    {
      target: 'settingsNormalMailRetentionSection',
      label: 'Cache Lokal',
      icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/></svg>',
    },
    {
      target: 'settingsWebdavBackupSection',
      label: 'WebDAV',
      icon: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M12 12v9"/><path d="m16 16-4-4-4 4"/></svg>',
    },
  ];

  function activateSettingsTabPane(sectionId) {
    const modal = document.getElementById('settingsModal');
    if (!modal) return;
    const targetId = sectionId || 'settingsGeneralSection';
    const sections = modal.querySelectorAll('.settings-content > .settings-section');
    let matched = false;
    sections.forEach(sec => {
      const on = sec.id === targetId;
      sec.classList.toggle('is-agy-active-section', on);
      if (on) matched = true;
    });
    if (!matched && sections[0]) {
      sections[0].classList.add('is-agy-active-section');
    }

    modal.querySelectorAll('.settings-sidebar-link').forEach(btn => {
      const on = btn.getAttribute('data-target') === targetId;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on && isMobile()) {
        try {
          btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        } catch (_) {}
      }
    });

    const bodyEl = modal.querySelector('.settings-modal-body');
    if (bodyEl) bodyEl.scrollTop = 0;
  }

  function installPolishedSettingsModal() {
    const modal = document.getElementById('settingsModal');
    if (!modal || modal.dataset.agyPolished === '1') return;
    modal.dataset.agyPolished = '1';
    modal.dataset.agyTabbed = '1';

    // 1. Clean modal header & circular vector close button
    const header = modal.querySelector('.modal-header');
    const h3 = header?.querySelector('h3');
    if (h3) {
      h3.innerHTML = `
        <span style="display:flex;flex-direction:column;gap:2px;">
          <span style="font-size:18px;font-weight:700;letter-spacing:-0.018em;line-height:1.2;">Pengaturan Sistem</span>
          <span style="font-size:12px;font-weight:450;color:var(--ios-label-2);line-height:1.3;">Keamanan akun, domain Temp Mail &amp; preferensi sistem</span>
        </span>
      `;
    }
    const closeBtn = header?.querySelector('.modal-close');
    if (closeBtn) {
      closeBtn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
      closeBtn.setAttribute('aria-label', 'Tutup');
    }

    // 2. Pin sidebar above scrollable .settings-modal-body on mobile / clean rail on desktop
    const ul = modal.querySelector('.settings-sidebar-list');
    if (ul) {
      const byTarget = new Map();
      ul.querySelectorAll('li').forEach(li => {
        const t = li.querySelector('.settings-sidebar-link')?.getAttribute('data-target');
        if (t) byTarget.set(t, li);
      });

      SETTINGS_NAV_SPEC.forEach(spec => {
        const li = byTarget.get(spec.target);
        if (!li) return;
        const btn = li.querySelector('.settings-sidebar-link');
        if (btn) {
          btn.innerHTML = `<span class="agy-settings-nav-ico">${spec.icon}</span><strong class="agy-settings-nav-lbl">${esc(spec.label)}</strong>`;
          btn.removeAttribute('onclick');
          btn.addEventListener('click', () => activateSettingsTabPane(spec.target));
        }
        ul.appendChild(li);
      });
    }

    // 3. Replace disabled legacy /api/external/* block in General settings with clean shortcut to isolated Temp Mail REST API
    const extKeyGroup = document.getElementById('settingsExternalApiKey')?.closest('.form-group');
    const extPermGroup = document.getElementById('settingsExternalApiKeyPermission')?.closest('.form-group');
    if (extKeyGroup) {
      extKeyGroup.style.display = 'none';
      if (!document.getElementById('agySettingsTempmailApiBridge')) {
        const bridge = document.createElement('div');
        bridge.id = 'agySettingsTempmailApiBridge';
        bridge.className = 'form-group settings-form-span-full';
        bridge.innerHTML = `
          <label class="form-label">REST API Temp Mail</label>
          <div class="agy-settings-api-bridge">
            <div style="min-width:0;">
              <div style="font-size:13px;font-weight:600;color:var(--ios-label);">Token Bearer Terisolasi (brm_live_...)</div>
              <div style="font-size:12px;color:var(--ios-label-2);margin-top:2px;line-height:1.4;">API eksternal lawas dinonaktifkan demi keamanan. Gunakan Kunci API Temp Mail yang terisolasi dari akun Outlook &amp; Gmail.</div>
            </div>
            <button type="button" id="agyJumpTempmailApiFromSettingsBtn" class="agy-pill-btn" style="height:36px;padding:0 14px;font-size:12.5px;color:var(--ios-tint);flex-shrink:0;">Kelola Kunci API →</button>
          </div>
        `;
        extKeyGroup.parentNode.insertBefore(bridge, extKeyGroup);
        bridge.querySelector('#agyJumpTempmailApiFromSettingsBtn')?.addEventListener('click', () => {
          if (typeof hideSettingsModal === 'function') hideSettingsModal();
          setTimeout(() => openTempMailApiManager(), 80);
        });
      }
    }
    if (extPermGroup) {
      extPermGroup.style.display = 'none';
    }

    // 4. Hook scrollSettingsSection & syncSettingsSidebarActiveByScroll for instant tabbed switching
    window.scrollSettingsSection = function (sectionId) {
      activateSettingsTabPane(sectionId || 'settingsGeneralSection');
    };
    window.syncSettingsSidebarActiveByScroll = function () {};

    activateSettingsTabPane('settingsGeneralSection');
  }

  let lastViewportTier = '';
  function syncAdaptiveViewportLayout() {
    const w = window.innerWidth || 1280;
    const tier = w <= 768 ? 'mobile' : (w <= 1120 ? 'tablet' : 'desktop');
    document.body.setAttribute('data-agy-viewport', tier);
    if (tier !== lastViewportTier) {
      if (tier === 'tablet') {
        document.body.classList.add('group-panel-collapsed');
      } else if (tier === 'desktop' && lastViewportTier === 'tablet') {
        document.body.classList.remove('group-panel-collapsed');
      }
      lastViewportTier = tier;
    }
  }

  function installDesktopWorkspaceChrome() {
    // 1. Upgrade navbar brand icon & title to Birrulabs Mail
    const brand = document.querySelector('.navbar-brand');
    if (brand && !brand.dataset.agyBranded) {
      brand.dataset.agyBranded = '1';
      const oldSvg = brand.querySelector(':scope > svg');
      if (oldSvg) {
        const span = document.createElement('span');
        span.innerHTML = BIRRU_BRAND_TILE_SVG.trim();
        oldSvg.replaceWith(span.firstElementChild);
      }
      const titleEl = brand.querySelector('.navbar-brand-title');
      if (titleEl) titleEl.textContent = 'Birrulabs Mail';
    }

    // 2. Inject Quick "+ Temp Mail" & Daylight/Midnight Toggle in Desktop/Tablet Navbar
    const actionsMenu = document.getElementById('navbarActionsMenu');
    const settingsBtn = document.getElementById('desktopSettingsBtn');
    if (actionsMenu && settingsBtn && !document.getElementById('agyDesktopThemeBtn')) {
      const createTempBtn = document.createElement('button');
      createTempBtn.type = 'button';
      createTempBtn.id = 'agyDesktopCreateTempBtn';
      createTempBtn.className = 'agy-tint-btn desktop-only-btn';
      createTempBtn.style.cssText = 'height:34px;padding:0 13px;font-size:12.5px;';
      createTempBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg><span>Temp Mail</span>';
      createTempBtn.addEventListener('click', () => openTempCreator());
      actionsMenu.insertBefore(createTempBtn, actionsMenu.firstChild);

      const apiBtn = document.createElement('button');
      apiBtn.type = 'button';
      apiBtn.id = 'agyDesktopApiKeysBtn';
      apiBtn.className = 'agy-pill-btn desktop-only-btn';
      apiBtn.style.cssText = 'height:34px;padding:0 12px;font-size:12px;';
      apiBtn.title = 'Kelola REST API Temp Mail';
      apiBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg><span>API</span>';
      apiBtn.addEventListener('click', openTempMailApiManager);
      actionsMenu.insertBefore(apiBtn, createTempBtn.nextSibling);

      const uniBtn = document.createElement('button');
      uniBtn.type = 'button';
      uniBtn.id = 'agyDesktopUnifiedSearchBtn';
      uniBtn.className = 'agy-pill-btn desktop-only-btn';
      uniBtn.style.cssText = 'height:34px;padding:0 12px;font-size:12px;';
      uniBtn.title = 'Cari pesan lintas seluruh akun (Ctrl+K)';
      uniBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg><span>Cari Semua</span>';
      uniBtn.addEventListener('click', () => openUnifiedSearchSheet());
      actionsMenu.insertBefore(uniBtn, apiBtn.nextSibling);

      const nextText = document.documentElement.getAttribute('data-agy-theme') === 'dark' ? 'Daylight' : 'Midnight';
      const themeBtn = document.createElement('button');
      themeBtn.type = 'button';
      themeBtn.id = 'agyDesktopThemeBtn';
      themeBtn.className = 'agy-pill-btn desktop-only-btn';
      themeBtn.style.cssText = 'height:34px;padding:0 11px;font-size:12px;color:var(--ios-tint);';
      themeBtn.title = 'Ganti tema Terang / Gelap';
      themeBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg><span id="agyDesktopThemeLabel">${nextText}</span>`;
      themeBtn.addEventListener('click', toggleThemeMode);
      actionsMenu.insertBefore(themeBtn, settingsBtn);
    }

    // 3. Route desktop generateTempEmail() directly to our unified Guided Temp Mail Creator (#agyTempSheet)
    if (typeof window.generateTempEmail === 'function' && !window.generateTempEmail.__agyGuided) {
      const guided = function () { openTempCreator(); };
      guided.__agyGuided = true;
      window.generateTempEmail = guided;
    }
  }

  function enhanceAccountRows() {
    syncUniversalTempMailOrgBadges();
    upgradeEmojiIconsToSvg();
    const list = document.getElementById('accountList');
    if (!list) return;

    if (getIsTempGroup()) {
      list.querySelectorAll('.cloudflare-global-account-title').forEach(el => {
        if (el.textContent && el.textContent.includes('Cloudflare所有邮件')) {
          el.textContent = el.textContent.replace('Cloudflare所有邮件', 'Semua Email Masuk');
        }
      });

      const items = list.querySelectorAll('.account-item:not(.cloudflare-global-account-item)');
      const meta = document.getElementById('agyTempCountMeta');
      if (meta) meta.textContent = `${items.length} alamat aktif`;

      items.forEach(row => {
        const addr = row.querySelector('.account-email')?.textContent?.trim();
        const menuWrap = row.querySelector('.account-menu-wrap');
        if (!addr || !menuWrap) return;

        // Inject "Bagikan Email" & (for Cloudflare) "Atur Masa Aktif" into the 3-dot action menu
        const menuPanel = menuWrap.querySelector('.account-menu-panel');
        if (menuPanel && !menuPanel.querySelector('[data-agy-temp-share]')) {
          const tempItem = (typeof accountsCache !== 'undefined' && Array.isArray(accountsCache?.temp))
            ? accountsCache.temp.find(t => String(t?.email || '').toLowerCase() === addr.toLowerCase())
            : null;
          const delBtn = menuPanel.querySelector('.account-action-btn.delete') || null;

          const shareBtn = document.createElement('button');
          shareBtn.type = 'button';
          shareBtn.className = 'account-action-btn';
          shareBtn.setAttribute('data-agy-temp-share', '1');
          shareBtn.textContent = 'Bagikan Email';
          shareBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (typeof closeAccountActionMenus === 'function') closeAccountActionMenus();
            openTempEmailShareModal(tempItem?.id || row.getAttribute('data-account-id') || 0, addr);
          });
          menuPanel.insertBefore(shareBtn, delBtn);

          if (tempItem && tempItem.provider === 'cloudflare') {
            const ttlBtn = document.createElement('button');
            ttlBtn.type = 'button';
            ttlBtn.className = 'account-action-btn';
            ttlBtn.setAttribute('data-agy-temp-ttl', '1');
            ttlBtn.textContent = 'Atur Masa Aktif';
            ttlBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              if (typeof closeAccountActionMenus === 'function') closeAccountActionMenus();
              openCfTtlEditor(addr);
            });
            menuPanel.insertBefore(ttlBtn, delBtn);
          }
        }

        if (row.querySelector('.agy-quick-copy-pill')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'agy-quick-copy-pill';
        btn.textContent = 'Salin';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          copyTextSafe(addr, `Disalin: ${addr}`);
        });
        row.insertBefore(btn, menuWrap);
      });

      if (isMobile()) applyTempDomainRowFilter();
    }
  }

  const HTML_LEAK_RE = /<(?:!doctype|html|head|meta|title|style|script|body|table|tr|td|div|span|p|br|a|img|h[1-6])\b/i;

  function scrubHtmlPreviewLeak(raw) {
    const s = String(raw || '');
    if (!s || !HTML_LEAK_RE.test(s)) return s;
    try {
      const doc = new DOMParser().parseFromString(s, 'text/html');
      doc.querySelectorAll('head, style, script, title, noscript, svg').forEach(el => el.remove());
      const txt = (doc.body?.textContent || '').replace(/[\u200b-\u200f\u2060\ufeff\u034f\u00ad]+/g, '').replace(/\s+/g, ' ').trim();
      return txt || 'Ketuk untuk melihat isi pesan';
    } catch (_) {
      return s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() || 'Ketuk untuk melihat isi pesan';
    }
  }

  function enhanceEmailRows() {
    upgradeEmojiIconsToSvg();
    const list = document.getElementById('emailList');
    if (!list) return;

    list.querySelectorAll('.email-item').forEach(row => {
      const prevEl = row.querySelector('.email-preview');
      let prev = prevEl?.textContent || '';
      if (prevEl && HTML_LEAK_RE.test(prev)) {
        prev = scrubHtmlPreviewLeak(prev);
        prevEl.textContent = prev;
      }
      if (row.querySelector('.agy-otp-pill')) return;
      const subj = row.querySelector('.email-subject')?.textContent || '';
      const m = OTP_RE.exec(`${subj} ${prev}`);
      const code = m ? (m[1] || m[2]) : '';
      if (!code) return;
      // Skip years like 2024..2029
      if (/^202\d$/.test(code)) return;

      const bodyCol = row.querySelector('.email-body') || row;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'agy-otp-pill';
      btn.textContent = `OTP ${code}`;
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        copyTextSafe(code, `Kode OTP ${code} disalin!`);
      });
      bodyCol.appendChild(btn);
    });
  }

  /* ------------------------------------------------------------------------
     7. Sync Chrome Headers & Wrap Native Navigation Hooks
     ------------------------------------------------------------------------ */
  function formatLocalizedGroupName(rawName) {
    const s = String(rawName || '').trim();
    if (!s) return '';
    if (s === '默认分组') return 'Grup Bawaan';
    if (s === '临时邮箱') return 'Email Sementara';
    if (s === '临时导入') return 'Impor Sementara';
    return s;
  }

  function syncAllChrome() {
    syncAdaptiveViewportLayout();
    upgradeEmojiIconsToSvg();
    const mobile = isMobile();
    document.body.classList.toggle('agy-ios-mobile', mobile);
    document.body.setAttribute('data-agy-temp-active', getIsTempGroup() ? '1' : '0');
    const desktopGroupNameEl = document.getElementById('currentGroupName');
    if (desktopGroupNameEl) {
      const activeGroup = getGroups().find(g => Number(g.id) === Number(getCurGroupId()));
      if (activeGroup && !desktopGroupNameEl.textContent.trim()) {
        desktopGroupNameEl.textContent = formatLocalizedGroupName(activeGroup.name);
      }
    }
    if (!mobile) return;

    if (!document.body.getAttribute('data-agy-tab')) {
      document.body.setAttribute('data-agy-tab', currentTab);
    }

    // Auto-select non-empty normal group on initial mobile boot
    const allGroups = getGroups();
    if (!initialMobileBootDone && allGroups.length > 0) {
      initialMobileBootDone = true;
      const best = findBestNormalGroup();
      if (best) {
        lastNormalGroupId = Number(best.id);
        if (currentTab === 'accounts' && (getIsTempGroup() || Number(getCurGroupId()) !== Number(best.id))) {
          const curG = allGroups.find(g => Number(g.id) === Number(getCurGroupId()));
          if (!curG || getIsTempGroup() || (Number(curG.account_count || 0) === 0 && Number(best.account_count || 0) > 0)) {
            if (typeof selectGroup === 'function') selectGroup(Number(best.id));
          }
        }
      }
      refreshCfChannelMeta();
    }

    // Track last normal group
    if (!getIsTempGroup() && getCurGroupId() !== null) {
      lastNormalGroupId = Number(getCurGroupId());
    }

    // Update Group Pill & Dock Count
    const curG = allGroups.find(g => Number(g.id) === Number(lastNormalGroupId || getCurGroupId()));
    const gTitle = document.getElementById('agyGroupTitle');
    const gBadge = document.getElementById('agyGroupBadge');
    const gDot = document.getElementById('agyGroupDot');
    if (curG) {
      const cleanName = curG.name === '默认分组' ? 'Grup Bawaan' : String(curG.name || 'Grup');
      if (gTitle) gTitle.textContent = cleanName;
      if (gBadge) gBadge.textContent = String(Number(curG.account_count || 0));
      if (gDot) gDot.style.background = curG.color || 'var(--ios-tint)';
    }

    const tot = totalNormalAccounts();
    const dockAcc = document.getElementById('agyDockAccText');
    if (dockAcc) dockAcc.textContent = tot > 0 ? `Akun · ${tot}` : 'Akun';

    // Update Batch button text
    const bBtn = document.getElementById('agyBatchToggleBtn');
    if (bBtn) bBtn.textContent = getSelectionMode() ? 'Selesai' : 'Pilih';

    // Update Inbox Header
    let activeAddr = getCurAccount()
      || document.getElementById('currentAccountEmail')?.textContent?.trim()
      || 'Pilih akun';
    if (String(activeAddr).startsWith('__cloudflare_global_messages__:')) {
      const domTitle = document.getElementById('currentAccountEmail')?.textContent?.trim() || 'Semua Email Masuk';
      activeAddr = domTitle.replace('Cloudflare所有邮件', 'Semua Email Masuk');
    }
    const addrEl = document.getElementById('agyInboxActiveAddr');
    if (addrEl) addrEl.textContent = activeAddr.replace(/\s*\((?:临时|Sementara)\)\s*$/, '');

    const cntText = document.getElementById('emailCount')?.textContent?.trim() || '';
    const mTag = document.getElementById('methodTag')?.textContent?.trim() || '';
    const metaEl = document.getElementById('agyInboxMeta');
    if (metaEl) metaEl.textContent = [cntText, mTag].filter(Boolean).join(' · ');

    const origCompose = document.getElementById('composeGraphMailBtn');
    const mCompose = document.getElementById('agyInboxComposeBtn');
    if (mCompose && origCompose) {
      mCompose.style.display = (!origCompose.hidden && !origCompose.disabled) ? 'inline-flex' : 'none';
    }

    document.body.setAttribute('data-agy-temp-active', getIsTempGroup() ? '1' : '0');
  }

  function resetEmailBatchSelectionOnSwitch() {
    try {
      if (typeof selectedEmailIds !== 'undefined' && selectedEmailIds && typeof selectedEmailIds.clear === 'function') {
        selectedEmailIds.clear();
      }
      if (typeof updateEmailBatchActionBar === 'function') {
        updateEmailBatchActionBar();
      }
    } catch (_) {}
    document.body.setAttribute('data-agy-temp-active', getIsTempGroup() ? '1' : '0');
  }

  /* ------------------------------------------------------------------------
     6C. Auto-Wait Incoming OTP Watcher (Temp Mail) & Gmail/IMAP Reply Button
     ------------------------------------------------------------------------ */
  let tempAutoWaitTimer = null;
  let tempAutoWaitTarget = '';
  let tempAutoWaitDeadline = 0;

  function ensureAutoWaitBar() {
    let bar = document.getElementById('agyAutoWaitBar');
    if (bar) return bar;
    const mailList = document.getElementById('emailList');
    if (!mailList || !mailList.parentNode) return null;
    bar = document.createElement('div');
    bar.id = 'agyAutoWaitBar';
    bar.innerHTML = `
      <span style="display:inline-flex;align-items:center;gap:9px;min-width:0;">
        <span class="agy-pulse-dot" aria-hidden="true"></span>
        <span id="agyAutoWaitText" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">Menunggu email / OTP masuk otomatis...</span>
      </span>
      <button type="button" id="agyStopAutoWaitBtn" class="agy-pill-btn" style="height:26px;padding:0 10px;font-size:11.5px;flex-shrink:0;">Hentikan</button>
    `;
    mailList.parentNode.insertBefore(bar, mailList);
    bar.querySelector('#agyStopAutoWaitBtn')?.addEventListener('click', stopTempInboxAutoWait);
    return bar;
  }

  function stopTempInboxAutoWait() {
    if (tempAutoWaitTimer) {
      clearInterval(tempAutoWaitTimer);
      tempAutoWaitTimer = null;
    }
    tempAutoWaitTarget = '';
    document.getElementById('agyAutoWaitBar')?.classList.remove('is-active');
  }

  function startTempInboxAutoWait(emailAddr) {
    const addr = String(emailAddr || '').trim().toLowerCase();
    if (!addr || addr.startsWith('__cloudflare_global_messages__:')) {
      stopTempInboxAutoWait();
      return;
    }
    stopTempInboxAutoWait();
    const bar = ensureAutoWaitBar();
    tempAutoWaitTarget = addr;
    tempAutoWaitDeadline = Date.now() + 90000;

    const tempItems = (typeof accountsCache !== 'undefined' && Array.isArray(accountsCache?.temp)) ? accountsCache.temp : [];
    const item = tempItems.find(x => String(x?.email || '').toLowerCase() === addr);
    const stepMs = item?.provider === 'tempmail_org' ? 21000 : 6000;

    // Only activate visible banner if inbox currently has 0 messages
    setTimeout(() => {
      if (tempAutoWaitTarget !== addr) return;
      const curCount = document.querySelectorAll('#emailList .email-item').length;
      if (curCount > 0) {
        stopTempInboxAutoWait();
        return;
      }
      if (bar) bar.classList.add('is-active');
    }, 650);

    tempAutoWaitTimer = setInterval(() => {
      const curAcc = String(getCurAccount() || '').trim().toLowerCase();
      if (!getIsTempGroup() || curAcc !== tempAutoWaitTarget || Date.now() > tempAutoWaitDeadline) {
        stopTempInboxAutoWait();
        return;
      }
      const rows = document.querySelectorAll('#emailList .email-item');
      if (rows.length > 0) {
        const firstText = `${rows[0].querySelector('.email-subject')?.textContent || ''} ${rows[0].querySelector('.email-preview')?.textContent || ''}`;
        const m = OTP_RE.exec(firstText);
        const code = m ? (m[1] || m[2]) : '';
        stopTempInboxAutoWait();
        if (code && !/^202\d$/.test(code) && typeof showToast === 'function') {
          showToast(`Email baru masuk! Kode OTP: ${code}`, 'success');
        }
        return;
      }
      if (document.visibilityState === 'visible' && typeof refreshEmails === 'function') {
        bar?.classList.add('is-active');
        refreshEmails();
      }
    }, stepMs);
  }

  function extractReplyEmailAddress(rawFrom) {
    const s = String(rawFrom || '').trim();
    const bracket = s.match(/<([^<>\s]+@[^<>\s]+)>/);
    if (bracket && bracket[1]) return bracket[1].trim();
    const plain = s.match(/([^\s<>,"']+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/);
    return plain && plain[1] ? plain[1].trim() : '';
  }

  function injectReplyButtonIntoReader() {
    const detailRoot = document.getElementById('emailDetail');
    if (!detailRoot || detailRoot.querySelector('#agyReplyEmailBtn')) return;
    if (typeof window.getGraphSendMailCandidate !== 'function' || !window.getGraphSendMailCandidate()) return;
    const detailObj = typeof currentEmailDetail !== 'undefined' ? currentEmailDetail : null;
    if (!detailObj) return;
    const replyToAddr = extractReplyEmailAddress(detailObj.reply_to || detailObj.from || '');
    if (!replyToAddr) return;

    const toolbar = detailRoot.querySelector('.email-detail-toolbar, .email-detail-actions, .email-detail-header');
    if (!toolbar) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'agyReplyEmailBtn';
    btn.className = 'agy-pill-btn';
    btn.style.cssText = 'height:31px;padding:0 12px;font-size:12px;color:var(--ios-tint);margin-left:6px;';
    btn.innerHTML = '<svg width="13.5" height="13.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/></svg><span>Balas</span>';
    btn.addEventListener('click', () => {
      if (typeof window.openGraphSendMailModal !== 'function') return;
      window.openGraphSendMailModal();
      const rcptEl = document.getElementById('graphSendMailRecipients');
      const subjEl = document.getElementById('graphSendMailSubject');
      const bodyEl = document.getElementById('graphSendMailBody');
      const rawSubj = String(detailObj.subject || '').trim();
      const reSubj = /^re:\s*/i.test(rawSubj) ? rawSubj : `Re: ${rawSubj}`;
      if (rcptEl) rcptEl.value = replyToAddr;
      if (subjEl) subjEl.value = reSubj.replace(/[\r\n]+/g, ' ');
      if (bodyEl) {
        const plainBody = detailRoot.querySelector('.email-body-text')?.textContent?.trim()
          || String(detailObj.body_preview || '').trim();
        const quote = plainBody ? `\n\n--- Pesan asli dari ${detailObj.from || replyToAddr} ---\n${plainBody.slice(0, 800)}` : '';
        bodyEl.value = quote;
        bodyEl.focus();
        try { bodyEl.setSelectionRange(0, 0); } catch (_) {}
      }
    });
    toolbar.appendChild(btn);
  }

  function patchNativeFunctions() {
    // -1. Extend getGraphSendMailCandidate so active Gmail & generic IMAP accounts can also compose & reply via SMTP!
    if (typeof window.getGraphSendMailCandidate === 'function' && !window.getGraphSendMailCandidate.__agySmtpWrapped) {
      const origCandidate = window.getGraphSendMailCandidate;
      const wrappedCandidate = function (...args) {
        const base = origCandidate.apply(this, args);
        if (base) return base;
        if (getIsTempGroup()) return null;
        const acc = typeof currentAccountSummary !== 'undefined' ? currentAccountSummary : null;
        const accId = Number(acc?.id || 0);
        const accEmail = String(acc?.email || '').trim();
        const curEmail = String(getCurAccount() || '').trim();
        if (
          Number.isInteger(accId) && accId > 0
          && accEmail && accEmail.toLowerCase() === curEmail.toLowerCase()
          && String(acc?.account_type || '').toLowerCase() === 'imap'
          && String(acc?.status || '').toLowerCase() === 'active'
        ) {
          return { id: accId, email: accEmail, transport: 'smtp' };
        }
        return null;
      };
      wrappedCandidate.__agySmtpWrapped = true;
      window.getGraphSendMailCandidate = wrappedCandidate;
    }
    // 0. selectGroup -> preserve activeTempFilter ('all', 'tempmail_org', etc.) against upstream's forced 'gptmail' reset
    if (typeof window.selectGroup === 'function' && !window.selectGroup.__agyWrapped) {
      const orig = window.selectGroup;
      const wrapped = async function (...args) {
        const r = await orig.apply(this, args);
        if (isMobile() && getIsTempGroup()) {
          applyTempProviderSegment(activeTempFilter);
        }
        setTimeout(syncAllChrome, 20);
        return r;
      };
      wrapped.__agyWrapped = true;
      window.selectGroup = wrapped;
    }

    // 1. selectAccount -> auto advance to Kotak Masuk on mobile + refresh SMTP/Graph compose button
    if (typeof window.selectAccount === 'function' && !window.selectAccount.__agyWrapped) {
      const orig = window.selectAccount;
      const wrapped = function (...args) {
        stopTempInboxAutoWait();
        resetEmailBatchSelectionOnSwitch();
        const r = orig.apply(this, args);
        resetEmailBatchSelectionOnSwitch();
        if (typeof window.updateGraphSendMailAvailability === 'function') {
          setTimeout(() => {
            window.updateGraphSendMailAvailability();
            syncAllChrome();
          }, 50);
        }
        if (isMobile() && !getSelectionMode()) {
          setTab('inbox', true);
        }
        setTimeout(syncAllChrome, 30);
        return r;
      };
      wrapped.__agyWrapped = true;
      window.selectAccount = wrapped;
    }

    // 2. selectTempEmail -> auto advance to Kotak Masuk, auto-fetch messages & start Auto-Wait OTP watcher if empty!
    if (typeof window.selectTempEmail === 'function' && !window.selectTempEmail.__agyWrapped) {
      const orig = window.selectTempEmail;
      const wrapped = function (emailAddr, ...rest) {
        resetEmailBatchSelectionOnSwitch();
        const r = orig.call(this, emailAddr, ...rest);
        resetEmailBatchSelectionOnSwitch();
        if (isMobile() && !getSelectionMode()) {
          setTab('inbox', true);
          if (typeof refreshEmails === 'function') {
            setTimeout(() => refreshEmails(), 60);
          }
        }
        startTempInboxAutoWait(emailAddr);
        setTimeout(syncAllChrome, 30);
        return r;
      };
      wrapped.__agyWrapped = true;
      window.selectTempEmail = wrapped;
    }

    // 3. selectCloudflareGlobalMessages -> auto advance to Kotak Masuk
    if (typeof window.selectCloudflareGlobalMessages === 'function' && !window.selectCloudflareGlobalMessages.__agyWrapped) {
      const orig = window.selectCloudflareGlobalMessages;
      const wrapped = function (...args) {
        resetEmailBatchSelectionOnSwitch();
        const r = orig.apply(this, args);
        resetEmailBatchSelectionOnSwitch();
        if (isMobile()) {
          setTab('inbox', true);
        }
        setTimeout(syncAllChrome, 30);
        return r;
      };
      wrapped.__agyWrapped = true;
      window.selectCloudflareGlobalMessages = wrapped;
    }

    // 4. showMobileEmailDetail -> push history state so phone Back button returns to Inbox list
    if (typeof window.showMobileEmailDetail === 'function' && !window.showMobileEmailDetail.__agyWrapped) {
      const orig = window.showMobileEmailDetail;
      const wrapped = function (...args) {
        const r = orig.apply(this, args);
        if (isMobile() && !popstateLock) {
          try { history.pushState({ agyTab: 'inbox', agyReader: true }, ''); } catch (_) {}
        }
        return r;
      };
      wrapped.__agyWrapped = true;
      window.showMobileEmailDetail = wrapped;
    }

    // 5. adjustIframeHeight -> Native Mobile 2-Stage Email Auto-Fit (Reflow + Proportional Scale)
    if (typeof window.adjustIframeHeight === 'function' && !window.adjustIframeHeight.__agyWrapped) {
      const orig = window.adjustIframeHeight;
      const wrapped = function (iframe, ...rest) {
        const r = orig.call(this, iframe, ...rest);
        if (isMobile() && iframe) {
          setupMobileEmailIframeAutoFit(iframe);
        }
        return r;
      };
      wrapped.__agyWrapped = true;
      window.adjustIframeHeight = wrapped;
    }

    // 6. updateCurrentGroupHeader -> restore group title next to color indicator on Tablet & Desktop
    if (typeof window.updateCurrentGroupHeader === 'function' && !window.updateCurrentGroupHeader.__agyWrapped) {
      const orig = window.updateCurrentGroupHeader;
      const wrapped = function (group = null, titleOverride = '') {
        const r = orig.call(this, group, titleOverride);
        const nameEl = document.getElementById('currentGroupName');
        if (nameEl && !titleOverride && group && !nameEl.textContent.trim()) {
          nameEl.textContent = formatLocalizedGroupName(group.name);
        }
        return r;
      };
      wrapped.__agyWrapped = true;
      window.updateCurrentGroupHeader = wrapped;
    }
  }

  /* ------------------------------------------------------------------------
     8. Native Mobile Email Reader Auto-Fit (Reflow + Proportional Scale)
     ------------------------------------------------------------------------ */
  function fitMobileEmailIframeOnce(iframe) {
    if (!isMobile() || !iframe || !iframe.isConnected) return;
    const doc = iframe.contentDocument;
    if (!doc || !doc.documentElement || !doc.body) return;

    // Ensure outer clipping fit-box exists
    iframe.setAttribute('scrolling', 'no');
    let fitBox = iframe.parentElement;
    if (fitBox && !fitBox.classList.contains('agy-iframe-fit-box')) {
      const wrapper = document.createElement('div');
      wrapper.className = 'agy-iframe-fit-box';
      fitBox.insertBefore(wrapper, iframe);
      wrapper.appendChild(iframe);
      fitBox = wrapper;
    }
    if (!fitBox) return;

    const availW = Math.floor(fitBox.clientWidth || 0);
    if (availW <= 40) return;

    // Stage 1: Inject mobile-friendly text wrapping & responsive image/wrapper style (never modifies text!)
    if (doc.head && !doc.getElementById('agyMailMobileFitStyle')) {
      const st = doc.createElement('style');
      st.id = 'agyMailMobileFitStyle';
      st.textContent = `
        html, body {
          margin: 0 !important;
          padding: 4px 2px !important;
          max-width: 100% !important;
          box-sizing: border-box !important;
          overflow: hidden !important;
          touch-action: pan-y pinch-zoom !important;
          -webkit-text-size-adjust: 100% !important;
          overflow-wrap: anywhere !important;
          word-break: break-word !important;
        }
        img, video, svg, canvas {
          max-width: 100% !important;
          height: auto !important;
        }
        a, pre, code, p, div, span, li {
          overflow-wrap: anywhere !important;
          word-break: break-word !important;
        }
        pre {
          white-space: pre-wrap !important;
        }
      `;
      doc.head.appendChild(st);
    }

    // Relax single-column fixed-width email wrapper tables/divs (e.g. width="600") so text stays readable 15px
    doc.querySelectorAll('table, div, td').forEach(el => {
      if (el.dataset && el.dataset.agyRelaxed === '1') return;
      if (el.tagName === 'TR') return;
      if (el.tagName === 'TABLE') {
        // Check if table has any row with > 2 non-empty side-by-side columns (keep multi-column data tables intact for proportional scaling)
        const multiCol = Array.from(el.rows || []).some(tr => (tr.cells ? tr.cells.length : 0) > 2);
        if (multiCol) return;
      }
      const rectW = el.scrollWidth || el.offsetWidth || 0;
      if (rectW > availW) {
        el.style.maxWidth = '100%';
        el.style.minWidth = '0';
        el.style.boxSizing = 'border-box';
        if (el.hasAttribute('width')) {
          const numW = parseInt(el.getAttribute('width') || '0', 10);
          if (numW > availW) el.style.width = '100%';
        }
        if (el.style.width && el.style.width.endsWith('px')) {
          const pxW = parseFloat(el.style.width);
          if (pxW > availW) el.style.width = '100%';
        }
        if (el.dataset) el.dataset.agyRelaxed = '1';
      }
    });

    // Reset transform to measure natural post-reflow dimensions
    iframe.style.transform = 'none';
    iframe.style.width = availW + 'px';

    const contentW = Math.max(
      doc.documentElement.scrollWidth || 0,
      doc.body.scrollWidth || 0,
      availW
    );

    // Stage 2: If rigid multi-column table still exceeds viewport width, scale proportionally like Apple Mail / Gmail!
    if (contentW > availW + 4) {
      const scale = availW / contentW;
      iframe.style.width = contentW + 'px';
      const rawH = Math.max(doc.documentElement.scrollHeight || 0, doc.body.scrollHeight || 0, 120) + 20;
      iframe.style.height = rawH + 'px';
      iframe.style.transformOrigin = 'top left';
      iframe.style.transform = `scale(${scale.toFixed(4)})`;
      fitBox.style.height = Math.ceil(rawH * scale) + 'px';
    } else {
      iframe.style.width = '100%';
      const rawH = Math.max(doc.documentElement.scrollHeight || 0, doc.body.scrollHeight || 0, 120) + 20;
      iframe.style.height = rawH + 'px';
      fitBox.style.height = rawH + 'px';
    }
  }

  function setupMobileEmailIframeAutoFit(iframe) {
    fitMobileEmailIframeOnce(iframe);
    [60, 220, 550, 1200, 2200].forEach(ms => {
      setTimeout(() => fitMobileEmailIframeOnce(iframe), ms);
    });
    try {
      iframe.contentDocument?.querySelectorAll('img').forEach(img => {
        img.addEventListener('load', () => fitMobileEmailIframeOnce(iframe), { once: true });
      });
    } catch (_) {}
  }

  function init() {
    document.title = 'Birrulabs Mail';
    injectChrome();
    installDesktopWorkspaceChrome();
    patchNativeFunctions();
    installDesktopTempMailOrgSupport();
    installTempEmailShareSupport();
    installPolishedSettingsModal();
    upgradeEmojiIconsToSvg();
    syncAllChrome();
    markAgyReady();
    window.addEventListener('resize', syncAdaptiveViewportLayout, { passive: true });

    let syncAllChromeRaf = 0;
    const scheduleSyncAllChrome = () => {
      if (syncAllChromeRaf) return;
      syncAllChromeRaf = requestAnimationFrame(() => {
        syncAllChromeRaf = 0;
        syncAllChrome();
      });
    };

    const accList = document.getElementById('accountList');
    if (accList) {
      new MutationObserver(() => {
        enhanceAccountRows();
        scheduleSyncAllChrome();
      }).observe(accList, { childList: true });
    }

    const mailList = document.getElementById('emailList');
    if (mailList) {
      new MutationObserver(() => {
        enhanceEmailRows();
        if (tempAutoWaitTarget && mailList.querySelectorAll('.email-item').length > 0) {
          const rows = mailList.querySelectorAll('.email-item');
          const firstText = `${rows[0].querySelector('.email-subject')?.textContent || ''} ${rows[0].querySelector('.email-preview')?.textContent || ''}`;
          const m = OTP_RE.exec(firstText);
          const code = m ? (m[1] || m[2]) : '';
          stopTempInboxAutoWait();
          if (code && !/^202\d$/.test(code) && typeof showToast === 'function') {
            showToast(`Email baru masuk! Kode OTP: ${code}`, 'success');
          }
        }
        scheduleSyncAllChrome();
      }).observe(mailList, { childList: true });
    }

    const emailDetailEl = document.getElementById('emailDetail');
    if (emailDetailEl) {
      new MutationObserver(() => {
        injectReplyButtonIntoReader();
        const frame = document.getElementById('emailBodyFrame');
        if (frame) {
          frame.addEventListener('load', () => setupMobileEmailIframeAutoFit(frame));
          setupMobileEmailIframeAutoFit(frame);
        }
      }).observe(emailDetailEl, { childList: true, subtree: false });
    }

    const fsContentEl = document.getElementById('fullscreenEmailContent');
    if (fsContentEl) {
      new MutationObserver(() => {
        const frame = fsContentEl.querySelector('iframe');
        if (frame) {
          frame.addEventListener('load', () => setupMobileEmailIframeAutoFit(frame));
          setupMobileEmailIframeAutoFit(frame);
        }
      }).observe(fsContentEl, { childList: true });
    }

    const gList = document.getElementById('groupList');
    if (gList) {
      new MutationObserver(() => {
        scheduleSyncAllChrome();
      }).observe(gList, { childList: true });
    }

    mq.addEventListener('change', () => {
      syncAllChrome();
    });
  }

  // Execute init() synchronously whenever .main-container is already parsed above this script tag
  if (document.querySelector('.main-container')) {
    init();
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

/* ==========================================================================
   iOS 26 Liquid Glass Rim Refraction Engine (Chromium Backdrop Mode)
   Adapted from xenitV1/liquid-glass-skill/assets/refraction.js (Option B)
   Zero DOM cloning — bends live scrolling content inside capsule bevels.
   ========================================================================== */
(function () {
  'use strict';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  let count = 0;
  let defs = null;
  const observed = new WeakMap();

  function isChromium() {
    const brands = navigator.userAgentData && navigator.userAgentData.brands;
    if (brands && brands.some((b) => /Chromium|Google Chrome|Microsoft Edge/.test(b.brand))) return true;
    const ua = navigator.userAgent || '';
    return /Chrome\/\d+/.test(ua) && !/Firefox|FxiOS|EdgiOS|CriOS/.test(ua);
  }

  function reducedTransparency() {
    return window.matchMedia('(prefers-reduced-transparency: reduce)').matches ||
      document.documentElement.hasAttribute('data-rt');
  }

  function supported() {
    if (!isChromium()) return false;
    if (!window.CSS || !CSS.supports('backdrop-filter', 'url(#a)')) return false;
    return !reducedTransparency();
  }

  function ensureDefs() {
    if (defs) return defs;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', '0');
    svg.setAttribute('height', '0');
    svg.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;overflow:hidden;pointer-events:none;z-index:-1';
    defs = document.createElementNS(SVG_NS, 'defs');
    svg.appendChild(defs);
    document.body.appendChild(svg);
    return defs;
  }

  function roundedRectField(x, y, hw, hh, r) {
    const ax = Math.abs(x), ay = Math.abs(y);
    const qx = ax - (hw - r), qy = ay - (hh - r);
    const sx = x < 0 ? -1 : 1, sy = y < 0 ? -1 : 1;
    let dist, nx, ny;
    if (qx > 0 && qy > 0) {
      const len = Math.sqrt(qx * qx + qy * qy) || 1;
      dist = len - r;
      nx = (qx / len) * sx;
      ny = (qy / len) * sy;
    } else if (qx > qy) {
      dist = qx - r; nx = sx; ny = 0;
    } else {
      dist = qy - r; nx = 0; ny = sy;
    }
    return { d: dist, nx, ny };
  }

  function buildMap(w, h, radius, bezel) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const hw = w / 2, hh = h / 2;
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const x = px + 0.5 - hw, y = py + 0.5 - hh;
        const f = roundedRectField(x, y, hw, hh, radius);
        const inside = -f.d;
        let vx = 0, vy = 0;
        if (inside < bezel && inside > -1) {
          const t = 1 - Math.max(0, inside) / bezel;
          let m = t * t * (3 - 2 * t);
          m = Math.pow(m, 1.45);
          vx = -f.nx * m;
          vy = -f.ny * m;
        }
        const i = (py * w + px) * 4;
        data[i] = Math.round(128 + Math.max(-1, Math.min(1, vx)) * 127);
        data[i + 1] = Math.round(128 + Math.max(-1, Math.min(1, vy)) * 127);
        data[i + 2] = 128;
        data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  }

  function readNum(el, name, fallback) {
    const v = parseFloat(el.getAttribute(name));
    return Number.isFinite(v) ? v : fallback;
  }

  function apply(el) {
    const rect = el.getBoundingClientRect();
    const w = Math.round(rect.width), h = Math.round(rect.height);
    if (w < 16 || h < 16) return;

    const cs = getComputedStyle(el);
    let radius = parseFloat(cs.borderTopLeftRadius) || 0;
    radius = Math.min(radius, w / 2, h / 2);

    const strength = Math.max(0, Math.min(2, readNum(el, 'data-refract', 1)));
    let bezel = readNum(el, 'data-refract-bezel', Math.max(8, Math.min(22, radius * 0.6 || 14)));
    bezel = Math.min(bezel, Math.min(w, h) * 0.38);
    const blur = readNum(el, 'data-refract-blur', 2.4);
    const dispersion = Math.max(0, Math.min(0.18, readNum(el, 'data-refract-dispersion', 0.055)));
    const scale = Math.round(bezel * 1.35 * strength);

    const key = [w, h, radius, bezel, scale, blur, dispersion].join('|');
    const state = observed.get(el);
    if (state && state.key === key) return;

    const id = state ? state.id : 'lg-refract-' + (++count);
    const old = document.getElementById(id);
    if (old) old.remove();

    const filter = document.createElementNS(SVG_NS, 'filter');
    filter.setAttribute('id', id);
    filter.setAttribute('x', '0');
    filter.setAttribute('y', '0');
    filter.setAttribute('width', String(w));
    filter.setAttribute('height', String(h));
    filter.setAttribute('filterUnits', 'userSpaceOnUse');
    filter.setAttribute('color-interpolation-filters', 'sRGB');

    const node = (tag, attrs) => {
      const n = document.createElementNS(SVG_NS, tag);
      Object.keys(attrs).forEach((k) => n.setAttribute(k, String(attrs[k])));
      filter.appendChild(n);
      return n;
    };

    node('feImage', {
      href: buildMap(w, h, radius, bezel),
      x: 0, y: 0, width: w, height: h,
      preserveAspectRatio: 'none',
      result: 'raw',
    });
    node('feGaussianBlur', {
      in: 'raw',
      stdDeviation: Math.max(1.4, bezel * 0.22).toFixed(1),
      result: 'map',
    });

    if (dispersion > 0) {
      [
        { c: 'r', s: scale, m: '1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0' },
        { c: 'g', s: scale * (1 - dispersion), m: '0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0' },
        { c: 'b', s: scale * (1 - 2 * dispersion), m: '0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0' },
      ].forEach((ch) => {
        node('feDisplacementMap', {
          in: 'SourceGraphic', in2: 'map', scale: ch.s.toFixed(2),
          xChannelSelector: 'R', yChannelSelector: 'G', result: 'd' + ch.c,
        });
        node('feColorMatrix', { in: 'd' + ch.c, type: 'matrix', values: ch.m, result: ch.c });
      });
      node('feComposite', { in: 'r', in2: 'g', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0, result: 'rg' });
      node('feComposite', { in: 'rg', in2: 'b', operator: 'arithmetic', k1: 0, k2: 1, k3: 1, k4: 0 });
    } else {
      node('feDisplacementMap', {
        in: 'SourceGraphic', in2: 'map', scale: String(scale),
        xChannelSelector: 'R', yChannelSelector: 'G',
      });
    }

    ensureDefs().appendChild(filter);
    const value = `url(#${id}) blur(${blur}px) saturate(185%)`;
    el.style.setProperty('backdrop-filter', value, 'important');
    el.style.setProperty('-webkit-backdrop-filter', value, 'important');
    el.classList.add('is-refracting');
    const host = el.closest('#agyMobileDock, .agy-glass-chrome');
    if (host) host.classList.add('is-refracting');
    observed.set(el, { key, id });
  }

  function remove(el) {
    const state = observed.get(el);
    if (!state) return;
    const f = document.getElementById(state.id);
    if (f) f.remove();
    el.style.removeProperty('backdrop-filter');
    el.style.removeProperty('-webkit-backdrop-filter');
    el.classList.remove('is-refracting');
    const host = el.closest('#agyMobileDock, .agy-glass-chrome');
    if (host) host.classList.remove('is-refracting');
    observed.delete(el);
  }

  const ro = typeof ResizeObserver === 'function'
    ? new ResizeObserver((entries) => {
        if (!supported()) return;
        entries.forEach((e) => apply(e.target));
      })
    : null;

  function tagTargets() {
    document.querySelectorAll('#agyMobileDock > .agy-glass-fx').forEach((el) => {
      if (!el.hasAttribute('data-refract')) {
        el.setAttribute('data-refract', '1.35');
        el.setAttribute('data-refract-bezel', '20');
        el.setAttribute('data-refract-blur', '2.0');
        el.setAttribute('data-refract-dispersion', '0.06');
      }
    });
    document.querySelectorAll('.agy-pill-btn, .toast, #folderTabs').forEach((el) => {
      if (!el.hasAttribute('data-refract')) {
        el.setAttribute('data-refract', '0.9');
        el.setAttribute('data-refract-bezel', '11');
        el.setAttribute('data-refract-blur', '2.6');
        el.setAttribute('data-refract-dispersion', '0.04');
      }
    });
  }

  function refresh() {
    tagTargets();
    const els = document.querySelectorAll('[data-refract]');
    const ok = supported();
    let any = false;
    els.forEach((el) => {
      if (ok) {
        apply(el);
        any = true;
        if (ro) ro.observe(el);
      } else {
        remove(el);
        if (ro) ro.unobserve(el);
      }
    });
    document.documentElement.classList.toggle('refraction-on', any);
  }

  window.LiquidGlassRefraction = { refresh, supported };

  function start() {
    refresh();
    setTimeout(refresh, 350);
    const mq = window.matchMedia('(prefers-reduced-transparency: reduce)');
    if (mq.addEventListener) mq.addEventListener('change', refresh);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
    let rafPending = false;
    new MutationObserver(() => {
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        tagTargets();
        if (supported()) {
          document.querySelectorAll('[data-refract]').forEach((el) => {
            if (!observed.has(el)) {
              apply(el);
              if (ro) ro.observe(el);
            }
          });
        }
      });
    }).observe(document.body || document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();

/* ==========================================================================
   Smooth Sliding Liquid Glass Thumb for #folderTabs & #agyMobileDock
   ========================================================================== */
(function () {
  'use strict';

  function setupSlidingThumb(cfg) {
    let stretchTimer = null;

    function sync(animateStretch) {
      const container = document.getElementById(cfg.containerId);
      if (!container) return;
      const tabs = container.querySelectorAll(cfg.tabSelector);
      if (!tabs.length) return;

      let thumb = container.querySelector(`:scope > .${cfg.thumbClass}`);
      if (!thumb) {
        thumb = document.createElement('div');
        thumb.className = cfg.thumbClass;
        thumb.setAttribute('aria-hidden', 'true');
        const fx = container.querySelector(':scope > .agy-glass-fx');
        if (fx && fx.nextSibling) container.insertBefore(thumb, fx.nextSibling);
        else if (fx) container.appendChild(thumb);
        else container.insertBefore(thumb, container.firstChild);
        container.classList.add(cfg.hostClass);
      }

      const active = container.querySelector(`${cfg.tabSelector}.${cfg.activeClass}`) || tabs[0];
      if (!active || active.offsetWidth === 0) {
        thumb.style.opacity = '0';
        return;
      }

      const nextLeft = active.offsetLeft;
      const nextWidth = active.offsetWidth;
      const prevTx = thumb.style.getPropertyValue('--agy-thumb-tx');
      const nextTx = `translateX(${nextLeft}px)`;

      thumb.style.opacity = '1';
      thumb.style.width = `${nextWidth}px`;
      thumb.style.setProperty('--agy-thumb-tx', nextTx);
      thumb.style.transform = nextTx;

      if (animateStretch && prevTx && prevTx !== nextTx) {
        thumb.classList.add('is-stretching');
        clearTimeout(stretchTimer);
        stretchTimer = setTimeout(() => {
          thumb.classList.remove('is-stretching');
        }, 150);
      }
    }

    function bind() {
      const container = document.getElementById(cfg.containerId);
      if (!container || container.dataset[cfg.boundKey] === '1') return;
      container.dataset[cfg.boundKey] = '1';

      container.addEventListener('click', (e) => {
        if (e.target && e.target.closest(cfg.tabSelector)) {
          requestAnimationFrame(() => sync(true));
        }
      });

      new MutationObserver((records) => {
        const relevant = records.some((r) => !(r.target && r.target.classList && r.target.classList.contains(cfg.thumbClass)));
        if (!relevant) return;
        requestAnimationFrame(() => sync(true));
      }).observe(container, { attributes: true, subtree: true, attributeFilter: ['class', 'style'] });

      if (typeof ResizeObserver === 'function') {
        new ResizeObserver(() => sync(false)).observe(container);
      }

      window.addEventListener('resize', () => sync(false), { passive: true });
      sync(false);
      setTimeout(() => sync(false), 220);
    }

    return { bind, sync };
  }

  const controllers = [
    setupSlidingThumb({
      containerId: 'folderTabs',
      tabSelector: '.folder-tab',
      activeClass: 'active',
      thumbClass: 'agy-folder-thumb',
      hostClass: 'has-agy-thumb',
      boundKey: 'agyThumbBound',
    }),
    setupSlidingThumb({
      containerId: 'agyMobileDock',
      tabSelector: '.agy-dock-tab',
      activeClass: 'is-active',
      thumbClass: 'agy-dock-thumb',
      hostClass: 'has-agy-dock-thumb',
      boundKey: 'agyDockThumbBound',
    }),
  ];

  function init() {
    controllers.forEach((c) => c.bind());
    let tries = 0;
    const iv = setInterval(() => {
      controllers.forEach((c) => {
        c.bind();
        c.sync(false);
      });
      if (++tries > 12) clearInterval(iv);
    }, 300);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
