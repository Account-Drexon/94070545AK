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

  // PAGE CONTROL
  // Default: enable the Network Guard on every page.
  // To use an allow-list, replace '*' in included with the page names you want.
  // excluded always takes priority over included.
  // Examples: 'index.html', 'wallet.html', '/account/balance.html'
  const PAGE_ACCESS = {
    included: ['*'],
    excluded: ['my wallet.html', 'my account.html']
  };

  function pageMatches(rule, pathname, filename) {
    if (rule === '*') return true;
    const value = String(rule || '').trim().toLowerCase();
    if (!value) return false;
    return value === pathname || value === filename;
  }

  function pageIsEnabled() {
    const pathname = decodeURIComponent(window.location.pathname || '/').toLowerCase();
    const filename = pathname.split('/').filter(Boolean).pop() || 'index.html';
    const excluded = PAGE_ACCESS.excluded.some(rule => pageMatches(rule, pathname, filename));
    if (excluded) return false;
    return PAGE_ACCESS.included.some(rule => pageMatches(rule, pathname, filename));
  }

  // Do not install the overlay, connection listeners, or privacy shield on excluded pages.
  if (!pageIsEnabled()) return;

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
      #${ID}{position:fixed;inset:0;z-index:2147483647;display:none;overflow:hidden;background:#050b18}
      #${ID} .crg-reference-page{position:absolute;top:0;left:0;display:block;width:1280px;height:100vh;border:0;margin:0;padding:0;background:#050b18;transform-origin:top left}
      #${ID}.crg-privacy{background:rgba(3,9,19,.985)}
      #${ID}.crg-privacy .crg-reference-page{filter:blur(16px);opacity:.18}
    `;
    document.head.appendChild(style);
    overlay = document.createElement('div');
    overlay.id = ID;
    overlay.setAttribute('role','alertdialog');
    overlay.setAttribute('aria-modal','true');

    const frame = document.createElement('iframe');
    frame.className = 'crg-reference-page';
    frame.title = 'CARDRO connection status';
    frame.setAttribute('allow','fullscreen');
    frame.setAttribute('scrolling','no');
    frame.style.border = '0';
    frame.src = new URL('offline.html', document.currentScript && document.currentScript.src
      ? document.currentScript.src : document.baseURI).href;
    overlay.appendChild(frame);
    document.body.appendChild(overlay);

    function fitReferenceViewport() {
      // The offline page uses a 1280px design canvas. Scale it here only;
      // its own document must not apply a second mobile viewport scale.
      const viewportWidth = Math.max(1, document.documentElement.clientWidth || window.innerWidth || 1280);
      const viewportHeight = Math.max(1, document.documentElement.clientHeight || window.innerHeight || 720);
      const scale = Math.min(1, Math.max(0.1, viewportWidth / 1280));
      frame.style.width = '1280px';
      frame.style.height = (viewportHeight / scale) + 'px';
      frame.style.transform = 'scale(' + scale + ')';
    }
    fitReferenceViewport();
    window.addEventListener('resize', fitReferenceViewport, {passive:true});
    window.addEventListener('orientationchange', () => requestAnimationFrame(fitReferenceViewport), {passive:true});
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', fitReferenceViewport, {passive:true});
    }
  }
  function showOffline() {
    ensureOverlay();
    overlay.classList.remove('crg-privacy');
    overlay.style.display = 'block';
  }
  function hideOverlay() {
    if (overlay) overlay.style.display = 'none';
  }
  function showPrivacyShield() {
    if (!privacyEnabled()) return;
    ensureOverlay();
    overlay.classList.add('crg-privacy');
    overlay.style.display = 'block';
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
