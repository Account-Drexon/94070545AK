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
      #${ID}{position:fixed;inset:0;z-index:2147483647;display:none;background:#050b18;overflow:hidden}
      #${ID} .crg-reference-page{display:block;width:100%;height:100%;min-width:0;min-height:100%;border:0;background:#050b18}\n      #${ID}.crg-privacy{background:rgba(3,9,19,.985)}\n      #${ID}.crg-privacy .crg-reference-page{filter:blur(16px);opacity:.18}
    `;
    document.head.appendChild(style);
    overlay = document.createElement('div');
    overlay.id = ID;
    overlay.setAttribute('role','alertdialog');
    overlay.setAttribute('aria-modal','true');
    const frame = document.createElement('iframe');
    frame.className = 'crg-reference-page';
    frame.title = 'CARDRO connection status';
    frame.src = './offline.html';
    frame.setAttribute('allow','fullscreen');
    overlay.appendChild(frame);
    document.body.appendChild(overlay);
  }
  function showOffline() {
    ensureOverlay();
    overlay.classList.remove('crg-privacy');
    overlay.style.display = 'flex';
  }
  function hideOverlay() {
    if (overlay) overlay.style.display = 'none';
  }
  function showPrivacyShield() {
    if (!privacyEnabled()) return;
    ensureOverlay();
    overlay.classList.add('crg-privacy');
    overlay.style.display = 'flex';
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
