/* CARDRO PWA INSTALL PROMPT */
(() => {
  if (window.__cardroInstallPromptInstalled) return;
  window.__cardroInstallPromptInstalled = true;
  let deferredPrompt = null;
  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  if (isStandalone()) return;
  const style = document.createElement('style');
  style.textContent = `
  #cardro-install-prompt{position:fixed;z-index:2147482500;left:16px;bottom:calc(18px + env(safe-area-inset-bottom));width:min(340px,calc(100vw - 32px));display:none;align-items:center;gap:12px;padding:13px 14px;border:1px solid #4bd9e84d;border-radius:16px;background:linear-gradient(145deg,#142b40,#091522);box-shadow:0 16px 48px #0009;color:#eaf6ff;font:12px Inter,Arial,sans-serif}
  #cardro-install-prompt.show{display:flex;animation:cardroInstallIn .22s ease}
  #cardro-install-prompt .ci-copy{flex:1;min-width:0}#cardro-install-prompt strong{display:block;font-size:12px}#cardro-install-prompt small{display:block;color:#94abc0;font-size:10px;margin-top:4px;line-height:1.4}
  #cardro-install-prompt button{border:0;border-radius:9px;padding:9px 12px;background:linear-gradient(110deg,#4bd9e8,#718cff);color:#071522;font-size:10px;font-weight:800;white-space:nowrap}
  #cardro-install-prompt .ci-close{background:#ffffff12;color:#d4e4f1;padding:6px 8px}
  @keyframes cardroInstallIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}
  @media(max-width:520px){#cardro-install-prompt{left:12px;bottom:calc(72px + env(safe-area-inset-bottom));width:calc(100vw - 24px)}}
  `;
  document.head.appendChild(style);
  const box=document.createElement('div');
  box.id='cardro-install-prompt';
  box.innerHTML='<div class="ci-copy"><strong>Install CARDRO</strong><small>Get quicker access and an app-like experience on your device.</small></div><button type="button" id="ci-install">INSTALL</button><button type="button" class="ci-close" aria-label="Dismiss">×</button>';
  document.addEventListener('DOMContentLoaded',()=>document.body.appendChild(box));
  if(document.body) document.body.appendChild(box);
  const show=()=>box.classList.add('show');
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;show();});
  box.querySelector('#ci-install').addEventListener('click',async()=>{
    if(deferredPrompt){
      deferredPrompt.prompt();
      try{await deferredPrompt.userChoice;}catch(_){}
      deferredPrompt=null;box.classList.remove('show');
    } else {
      const ua=navigator.userAgent||'';
      const msg=/iphone|ipad|ipod/i.test(ua)
        ? 'To install CARDRO, tap Share in Safari, then choose Add to Home Screen.'
        : 'Use your browser menu and choose Install app or Add to Home Screen.';
      alert(msg);
    }
  });
  box.querySelector('.ci-close').addEventListener('click',()=>box.classList.remove('show'));
  // If the browser has no native prompt yet, provide a manual install hint after page load.
  window.addEventListener('load',()=>{if(!deferredPrompt && /iphone|ipad|ipod/i.test(navigator.userAgent||''))show();});
})();
