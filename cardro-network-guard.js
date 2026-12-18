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
      // iOS Safari may keep a 980px layout viewport even when the visible
      // iPhone screen is only about 414 CSS pixels wide. Use the visual
      // viewport (or the device screen as fallback), not window.innerWidth.
      const vv = window.visualViewport;
      const visibleWidth = Math.max(1,
        vv && vv.width ? vv.width :
        window.screen && window.screen.width ? window.screen.width :
        window.innerWidth
      );
      const visibleHeight = Math.max(1,
        vv && vv.height ? vv.height :
        window.innerHeight
      );
      const offsetLeft = vv && Number.isFinite(vv.offsetLeft) ? vv.offsetLeft : 0;
      const offsetTop = vv && Number.isFinite(vv.offsetTop) ? vv.offsetTop : 0;
      const scale = Math.min(1, Math.max(0.1, visibleWidth / 1280));

      overlay.style.left = offsetLeft + 'px';
      overlay.style.top = offsetTop + 'px';
      overlay.style.width = visibleWidth + 'px';
      overlay.style.height = visibleHeight + 'px';

      frame.style.width = '1280px';
      frame.style.height = (visibleHeight / scale) + 'px';
      frame.style.transformOrigin = 'top left';
      frame.style.transform = 'scale(' + scale + ')';
    }
    fitReferenceViewport();
    window.addEventListener('resize', fitReferenceViewport, {passive:true});
    window.addEventListener('orientationchange', fitReferenceViewport, {passive:true});
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', fitReferenceViewport, {passive:true});
      window.visualViewport.addEventListener('scroll', fitReferenceViewport, {passive:true});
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
