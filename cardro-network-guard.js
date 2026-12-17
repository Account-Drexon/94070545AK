/* Cardro online-only gate + best-effort background privacy shield.
   Deliberately avoids changing viewport/layout styles in the host pages. */
(() => {
  'use strict';
  const CHECK_URL = './connection-check.txt';
  const PREF_KEY = 'walletAccountSettings.preferences.v1';
  const PRIVACY_KEY = 'security.screenshotProtection';
  const ID = 'cardro-network-guard';
  let overlay, message, state, retryButton;
  let checking = false, lastOnline = false, timer = null;

  function readPrefs() {
    try { return JSON.parse(localStorage.getItem(PREF_KEY) || '{}'); }
    catch (_) { return {}; }
  }
  function privacyEnabled() {
    const prefs = readPrefs();
    return Object.prototype.hasOwnProperty.call(prefs, PRIVACY_KEY)
      ? !!prefs[PRIVACY_KEY] : true;
  }
  function ensureOverlay() {
    if (overlay) return;
    const style = document.createElement('style');
    style.id = ID + '-style';
    style.textContent = `
      #${ID}{position:fixed;inset:0;z-index:2147483647;display:none;align-items:center;justify-content:center;padding:22px;box-sizing:border-box;background:radial-gradient(ellipse at 50% 20%,#10294a 0%,#071326 52%,#050b16 100%);color:#eef6ff;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
      #${ID} .crg-card{width:min(440px,100%);box-sizing:border-box;border:1px solid rgba(105,161,226,.25);border-radius:22px;padding:28px 24px;background:linear-gradient(155deg,rgba(17,39,68,.98),rgba(7,19,36,.98));box-shadow:0 24px 80px rgba(0,0,0,.48),inset 0 1px rgba(255,255,255,.05);text-align:center}
      #${ID} .crg-brand{display:flex;align-items:center;justify-content:center;gap:9px;font-size:18px;font-weight:800;letter-spacing:.4px}
      #${ID} .crg-dot{width:8px;height:8px;border-radius:50%;background:#f0a64b;box-shadow:0 0 13px #f0a64b}
      #${ID} .crg-icon{width:76px;height:76px;margin:27px auto 18px;border:1px solid rgba(93,166,255,.35);border-radius:50%;display:grid;place-items:center;background:rgba(35,102,176,.16);color:#78bdff}
      #${ID} h1{font-size:22px;line-height:1.25;margin:0 0 10px;font-weight:750}
      #${ID} .crg-desc{font-size:13px;line-height:1.65;color:#a9bfd9;margin:0 auto 22px;max-width:340px}
      #${ID} .crg-status{display:flex;justify-content:space-between;gap:12px;padding:13px 14px;margin:0 0 18px;border:1px solid rgba(117,158,205,.16);border-radius:12px;background:rgba(3,14,29,.42);font-size:11px;letter-spacing:.35px}
      #${ID} .crg-status b{color:#ffbd70}
      #${ID} button{width:100%;border:1px solid #4e9cff;border-radius:11px;padding:13px 16px;background:linear-gradient(135deg,#2878e8,#174cb5);color:white;font-weight:750;letter-spacing:.35px;cursor:pointer}
      #${ID} .crg-foot{margin:18px 0 0;color:#718ba9;font-size:10px;letter-spacing:.4px}
      #${ID}.crg-privacy{background:rgba(3,9,19,.985);backdrop-filter:blur(22px)}
      #${ID}.crg-privacy .crg-card{border-color:rgba(96,165,255,.2)}
      #${ID}.crg-privacy .crg-icon{color:#75d9b0;border-color:rgba(95,219,169,.3);background:rgba(35,153,111,.12)}
      @media(prefers-reduced-motion:no-preference){#${ID} .crg-icon{animation:crgPulse 2.4s ease-in-out infinite}@keyframes crgPulse{50%{box-shadow:0 0 0 9px rgba(88,164,255,.045)}}}
    `;
    document.head.appendChild(style);
    overlay = document.createElement('div');
    overlay.id = ID;
    overlay.setAttribute('role','alertdialog');
    overlay.setAttribute('aria-modal','true');
    overlay.innerHTML = `<div class="crg-card">
      <div class="crg-brand"><span class="crg-dot"></span><span>CARDRO</span></div>
      <div class="crg-icon" aria-hidden="true">
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 8.8a15 15 0 0 1 20 0M5 12a10.5 10.5 0 0 1 14 0M8.5 15.5a5.4 5.4 0 0 1 7 0M12 19h.01"/>
          <path d="m3 3 18 18"/>
        </svg>
      </div>
      <h1 class="crg-title">Secure Connection Interrupted</h1>
      <p class="crg-desc">Cardro requires an active internet connection to continue. Your app view is temporarily suspended until a secure connection is available.</p>
      <div class="crg-status"><span class="crg-state-label">NETWORK STATUS</span><b class="crg-state">OFFLINE</b></div>
      <button type="button" class="crg-retry">RETRY CONNECTION</button>
      <p class="crg-foot">CARDRO NETWORK PROTECTION</p>
    </div>`;
    document.body.appendChild(overlay);
    message = overlay.querySelector('.crg-desc');
    state = overlay.querySelector('.crg-state');
    retryButton = overlay.querySelector('.crg-retry');
    retryButton.addEventListener('click', () => verifyConnection(true));
  }
  function showOffline() {
    ensureOverlay();
    overlay.classList.remove('crg-privacy');
    overlay.style.display = 'flex';
    overlay.querySelector('.crg-title').textContent = 'Secure Connection Interrupted';
    message.textContent = 'Cardro requires an active internet connection to continue. Your app view is temporarily suspended until a secure connection is available.';
    overlay.querySelector('.crg-state-label').textContent = 'NETWORK STATUS';
    state.textContent = 'OFFLINE';
    state.style.color = '#ffbd70';
    retryButton.style.display = 'block';
  }
  function hideOverlay() {
    if (overlay) overlay.style.display = 'none';
  }
  function showPrivacyShield() {
    if (!privacyEnabled()) return;
    ensureOverlay();
    overlay.classList.add('crg-privacy');
    overlay.style.display = 'flex';
    overlay.querySelector('.crg-title').textContent = 'Screen Privacy Shield';
    message.textContent = 'Cardro is protecting the visible app preview while it is in the background. Return to Cardro to continue.';
    overlay.querySelector('.crg-state-label').textContent = 'PRIVACY STATUS';
    state.textContent = 'SHIELDED';
    state.style.color = '#75d9b0';
    retryButton.style.display = 'none';
  }
  async function verifyConnection(force) {
    if (checking) return lastOnline;
    if (!force && document.visibilityState === 'hidden') return lastOnline;
    checking = true;
    try {
      if (!navigator.onLine) throw new Error('browser reports offline');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch(CHECK_URL + '?_=' + Date.now(), {
          method: 'GET', cache: 'no-store', credentials: 'same-origin',
          headers: {'Cache-Control':'no-cache'}, signal: controller.signal
        });
        if (!response.ok) throw new Error('connection probe failed');
        const body = await response.text();
        if (!body.includes('CARDRO-ONLINE')) throw new Error('invalid connection probe');
      } finally { clearTimeout(timeout); }
      lastOnline = true;
      hideOverlay();
      return true;
    } catch (_) {
      lastOnline = false;
      showOffline();
      return false;
    } finally { checking = false; }
  }
  function handleVisibility() {
    if (document.visibilityState === 'hidden') {
      if (privacyEnabled() && lastOnline) showPrivacyShield();
    } else {
      if (overlay && overlay.classList.contains('crg-privacy')) hideOverlay();
      verifyConnection(true);
    }
  }
  window.addEventListener('online', () => verifyConnection(true));
  window.addEventListener('offline', () => { lastOnline = false; showOffline(); });
  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('pageshow', () => verifyConnection(true));
  window.addEventListener('pagehide', () => {
    if (privacyEnabled() && lastOnline) showPrivacyShield();
  });
  window.addEventListener('storage', e => {
    if (e.key === PREF_KEY && !privacyEnabled() && overlay && overlay.classList.contains('crg-privacy')) hideOverlay();
  });
  ensureOverlay();
  showOffline(); // fail closed until a live origin request succeeds
  verifyConnection(true);
  timer = setInterval(() => verifyConnection(false), 12000);
})();
