/* Cardro X Pro authentication logic. Cryptographic derivation, stored keys,
   recovery, pattern, biometric and session identifiers are preserved. */

(()=>{'use strict';
const $=id=>document.getElementById(id),shortcuts=$('cardroAuthShortcuts'),overlay=$('cardroLocalLock'),grid=$('cardroPatternGrid'),area=$('cardroPatternArea'),line=$('cardroPatternLine'),button=$('cardroLocalUnlock'),secondary=$('cardroLocalSecondary'),recoveryShortcut=$('cardroRecoveryShortcut'),biometric=$('cardroBiometric'),status=$('cardroLocalLockStatus'),title=$('cardroLocalLockTitle'),phraseBox=$('cardroPhraseBox'),phraseConfirm=$('cardroPhraseConfirm'),phraseRecovery=$('cardroPhraseRecovery'),passInput=$('cardroPasscodeInput'),passBoxes=$('cardroPasscodeBoxes'),passCells=passBoxes?Array.from(passBoxes.querySelectorAll('.cardro-passcode-cell')):[],error=$('cardroLockError');
if(!overlay||!grid||!button||!passInput)return;

// Scale only the authentication card on narrow physical screens. The site's
// 1280px viewport declaration and desktop-mode controller are not modified.
const authPanel=overlay.querySelector('.local-lock-panel');
function updateAuthPhoneScale(){
 if(!authPanel)return;
 const physicalWidth=(window.screen&&window.screen.width)||1280;
 const scale=overlay.classList.contains('cardro-passcode-phone-mode')&&physicalWidth<1280?2.4:1;
 authPanel.style.setProperty('--cardro-auth-scale',String(scale));
}
updateAuthPhoneScale();
window.addEventListener('orientationchange',()=>setTimeout(updateAuthPhoneScale,220),{passive:true});
window.addEventListener('resize',updateAuthPhoneScale,{passive:true});

// Prevent pinch, browser gesture and double-tap zoom only while this
// authentication screen is visible; the rest of the application is unaffected.
const blockAuthZoom=e=>{
 if(overlay.hidden)return;
 if(e.cancelable&&e.touches&&e.touches.length>1)e.preventDefault();
};
overlay.addEventListener('touchstart',blockAuthZoom,{passive:false});
overlay.addEventListener('touchmove',blockAuthZoom,{passive:false});
overlay.addEventListener('gesturestart',e=>{if(!overlay.hidden&&e.cancelable)e.preventDefault()},{passive:false});
overlay.addEventListener('dblclick',e=>{if(!overlay.hidden)e.preventDefault()},{passive:false});
overlay.addEventListener('wheel',e=>{if(!overlay.hidden&&e.ctrlKey&&e.cancelable)e.preventDefault()},{passive:false});
const KEY='cardro_device_pattern_seed_v3',SESSION='cardro_device_passcode_session_v4',FAIL_KEY='cardro_passcode_failed_attempts_v1',MAX_PASSCODE_FAILURES=5,enc=new TextEncoder();let mode='setup',firstPattern=[],active=[],drawing=false,busy=false,pendingPhrase='',firstPasscode='';
function failedPasscodeAttempts(){const n=parseInt(localStorage.getItem(FAIL_KEY)||'0',10);return Number.isFinite(n)&&n>0?n:0}
function recordFailedPasscodeAttempt(){const n=failedPasscodeAttempts()+1;localStorage.setItem(FAIL_KEY,String(n));if(recoveryShortcut)recoveryShortcut.hidden=n<MAX_PASSCODE_FAILURES;return n}
function resetFailedPasscodeAttempts(){localStorage.removeItem(FAIL_KEY);if(recoveryShortcut)recoveryShortcut.hidden=true}
const bytes=n=>{const a=new Uint8Array(n);crypto.getRandomValues(a);return a},b64=a=>btoa(String.fromCharCode(...new Uint8Array(a))),un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const record=()=>{try{const r=JSON.parse(localStorage.getItem(KEY)||'null');return r&&r.patternSalt&&r.patternHash&&r.phraseSalt&&r.phraseHash&&[3,4].includes(r.version)?r:null}catch(_){return null}};
async function derive(value,salt){if(!crypto.subtle)throw Error('Secure cryptography is unavailable. Open Cardro through HTTPS.');const k=await crypto.subtle.importKey('raw',enc.encode(value.normalize('NFKD')),'PBKDF2',false,['deriveBits']);return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},k,256))}
function phraseWords(){const on=['b','d','f','g','h','j','k','l','m','n','p','r','s','t','v','z'],vow=['a','e','i','o'],end=['b','d','f','g','k','l','m','n','p','r','s','t','v','x','z','sh','ch','th','ng','nd','nt','st','sk','sp','tr','dr','gr','pr','br','cl','fl','fr'];return Array.from({length:2048},(_,i)=>on[Math.floor(i/128)]+vow[Math.floor(i/32)%4]+end[i%32])}
const WORDS=phraseWords();async function makePhrase(){const entropy=bytes(16),digest=new Uint8Array(await crypto.subtle.digest('SHA-256',entropy));let bits=Array.from(entropy,b=>b.toString(2).padStart(8,'0')).join('')+digest[0].toString(2).padStart(8,'0').slice(0,4),out=[];for(let i=0;i<12;i++)out.push(WORDS[parseInt(bits.slice(i*11,(i+1)*11),2)]);return out.join(' ')}
function normalizePhrase(v){return v.toLowerCase().trim().replace(/\s+/g,' ')}
function setError(t){error.textContent=t||'';overlay.classList.toggle('error',!!t)}
function constantTime(a,b){let d=a.length^b.length;for(let i=0;i<Math.min(a.length,b.length);i++)d|=a[i]^b[i];return d===0}
function resetDraw(){active=[];drawing=false;grid.querySelectorAll('button').forEach(b=>b.classList.remove('selected'));line.setAttribute('points','')}
function pointFor(i){const r=area.getBoundingClientRect(),el=grid.querySelector('[data-dot="'+i+'"]'),b=el.getBoundingClientRect();return {x:(b.left+b.width/2-r.left)*270/r.width,y:(b.top+b.height/2-r.top)*270/r.height}}
function render(){grid.querySelectorAll('button').forEach(b=>b.classList.toggle('selected',active.includes(Number(b.dataset.dot))));line.setAttribute('points',active.map(i=>{const p=pointFor(i);return p.x+','+p.y}).join(' '))}
function addDot(i){if(active.includes(i))return;active.push(i);render()}
function dotAt(e){const x=e.clientX,y=e.clientY;for(const el of grid.querySelectorAll('button')){const b=el.getBoundingClientRect(),cx=b.left+b.width/2,cy=b.top+b.height/2;if(Math.hypot(cx-x,cy-y)<Math.max(b.width,b.height)*.75)return Number(el.dataset.dot)}return -1}
area.addEventListener('pointerdown',e=>{if(busy||mode==='phrase'||mode==='recover'||mode.startsWith('pass'))return;e.preventDefault();resetDraw();drawing=true;area.setPointerCapture?.(e.pointerId);const i=dotAt(e);if(i>=0)addDot(i)});
area.addEventListener('pointermove',e=>{if(!drawing)return;const i=dotAt(e);if(i>=0)addDot(i)});
area.addEventListener('pointerup',()=>{if(!drawing)return;drawing=false;if(active.length<4){setError('Connect at least 4 dots. Try again.');resetDraw()}else setError('Pattern captured. Press the button to continue.')});
function hideAll(){if(biometric)biometric.hidden=true;if(recoveryShortcut)recoveryShortcut.hidden=true;area.hidden=true;phraseBox.hidden=true;phraseConfirm.hidden=true;phraseRecovery.hidden=true;if(passBoxes)passBoxes.hidden=true;passInput.hidden=true;}
function showPattern(which){overlay.classList.remove('cardro-recovery-mode');overlay.classList.add('cardro-passcode-phone-mode');updateAuthPhoneScale();mode=which|| (record()?'patternUnlock':'setup');if(shortcuts)shortcuts.classList.remove('icon-mode');hideAll();area.hidden=false;secondary.hidden=false;button.hidden=false;button.textContent=mode==='patternUnlock'?'UNLOCK WITH PATTERN':'CONTINUE';title.textContent=mode==='patternUnlock'?'Unlock with pattern':'Register this device';status.textContent=mode==='patternUnlock'?'Draw your saved 3×3 pattern, then tap UNLOCK.':'Draw a pattern using at least 4 dots. You will confirm it and save a recovery phrase.';secondary.textContent=mode==='patternUnlock'?'BACK TO PASSCODE':'RECOVER WITH SEED PHRASE';resetDraw();setError('')}
function showPass(which){overlay.classList.remove('cardro-recovery-mode');overlay.classList.add('cardro-passcode-phone-mode');updateAuthPhoneScale();mode=which;if(shortcuts)shortcuts.classList.add('icon-mode');hideAll();if(biometric&&window.PublicKeyCredential&&navigator.credentials){biometric.hidden=false;biometric.textContent=localStorage.getItem('cardro_webauthn_credential')?'UNLOCK WITH BIOMETRICS':'ENABLE BIOMETRICS';}if(passBoxes)passBoxes.hidden=false;passInput.hidden=false;passInput.value='';renderPasscodeCells();passInput.maxLength=6;passInput.inputMode='numeric';passInput.placeholder='Enter 6-digit passcode';renderPasscodeCells();secondary.hidden=which!=='passUnlock';secondary.textContent='USE PATTERN INSTEAD';if(recoveryShortcut)recoveryShortcut.hidden=which!=='passUnlock'||failedPasscodeAttempts()<MAX_PASSCODE_FAILURES;button.hidden=true;if(which==='passUnlock')button.textContent='UNLOCK CARDRO';title.textContent=which==='passUnlock'?'Authentication Required':'Create your app passcode';status.textContent=which==='passUnlock'?'Enter your six-digit passcode to continue.':'Create a six-digit passcode. You will enter it again to confirm.';setError('');/* Deliberately do not autofocus: this prevents an unsolicited mobile keyboard/visual-viewport transition during launch. */}
function showPhrase(){overlay.classList.add('cardro-passcode-phone-mode');updateAuthPhoneScale();mode='phrase';if(shortcuts)shortcuts.classList.remove('icon-mode');hideAll();phraseBox.hidden=false;phraseConfirm.hidden=false;secondary.hidden=true;button.hidden=false;button.textContent='CONFIRM & SAVE RECOVERY';title.textContent='Save your recovery phrase';status.textContent='Write down your 12-word Cardro recovery phrase in order. Then type all 12 words below to confirm you saved them.';phraseBox.innerHTML='';pendingPhrase.split(' ').forEach((w,i)=>{const s=document.createElement('span');s.textContent=(i+1)+'. '+w;phraseBox.appendChild(s)});phraseConfirm.value='';setError('')}
function showRecovery(){overlay.classList.add('cardro-passcode-phone-mode');overlay.classList.add('cardro-recovery-mode');updateAuthPhoneScale();mode='recover';hideAll();phraseRecovery.hidden=false;secondary.hidden=false;secondary.textContent='BACK TO PASSCODE';button.hidden=false;button.textContent='VERIFY RECOVERY PHRASE';title.textContent='Recover Cardro access';status.textContent='Enter your 12-word recovery phrase in the original order. A valid phrase lets you create a new six-digit passcode.';phraseRecovery.value='';setError('')}
function busySet(v){busy=v;button.disabled=v;secondary.disabled=v;passInput.disabled=v;button.textContent=v?'VERIFYING…':({setup:'CONTINUE',setupConfirm:'CONFIRM PATTERN',phrase:'CONFIRM & SAVE RECOVERY',passSetup:'CONTINUE',passConfirm:'SAVE PASSCODE',passUnlock:'UNLOCK CARDRO',patternUnlock:'UNLOCK WITH PATTERN',recover:'VERIFY RECOVERY PHRASE'}[mode]||'CONTINUE')}
async function pass(){
 try{sessionStorage.setItem(SESSION,'1')}catch(_){}
 // Close the virtual keyboard while the fixed authentication layer is still
 // present. Android can otherwise apply the keyboard's temporary visual
 // viewport geometry to the page underneath as the overlay is removed.
 try{if(passInput)passInput.blur();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur()}catch(_){}
 const vv=window.visualViewport;
 if(vv){
   let lastHeight=vv.height,stable=0;
   for(let i=0;i<12&&stable<2;i++){
     await new Promise(resolve=>setTimeout(resolve,50));
     const h=vv.height;
     if(Math.abs(h-lastHeight)<1)stable++;else stable=0;
     lastHeight=h;
   }
 }else{await new Promise(resolve=>setTimeout(resolve,180));}
 overlay.hidden=true;
 // Preserve the existing document and viewport configuration; no scale or
 // viewport rewrite is performed during authentication completion.
 try{window.scrollTo(0,0)}catch(_){}
}
async function handleMain(){if(busy)return;setError('');try{busySet(true);
 if(mode==='setup'||mode==='patternReset'){if(active.length<4)throw Error('Draw a pattern with at least 4 dots.');firstPattern=active.slice();resetDraw();mode=mode==='setup'?'setupConfirm':'patternResetConfirm';title.textContent='Confirm your pattern';status.textContent='Draw the same pattern again to confirm it.';button.textContent='CONFIRM PATTERN';return}
 if(mode==='setupConfirm'||mode==='patternResetConfirm'){if(active.join(',')!==firstPattern.join(',')){firstPattern=[];resetDraw();mode='setup';throw Error('Pattern did not match. Start again.')};resetDraw();if(mode==='patternResetConfirm'){ const r=record(),salt=bytes(16),hash=await derive(firstPattern.join('-'),salt);r.patternSalt=b64(salt);r.patternHash=b64(hash);localStorage.setItem(KEY,JSON.stringify(r));showPass('passSetup');return}pendingPhrase=await makePhrase();showPhrase();return}
 if(mode==='phrase'){const entered=normalizePhrase(phraseConfirm.value);if(entered!==pendingPhrase)throw Error('The words do not match. Check the order and spelling.');const ps=bytes(16),ph=await derive(pendingPhrase,ps),gs=bytes(16),gh=await derive(firstPattern.join('-'),gs);localStorage.setItem(KEY,JSON.stringify({version:4,patternSalt:b64(gs),patternHash:b64(gh),phraseSalt:b64(ps),phraseHash:b64(ph),createdAt:new Date().toISOString()}));showPass('passSetup');return}
 if(mode==='passSetup'){const p=passInput.value;if(!/^\d{6}$/.test(p))throw Error('Enter exactly six digits.');firstPasscode=p;showPass('passConfirm');return}
 if(mode==='passConfirm'){const p=passInput.value;if(!/^\d{6}$/.test(p))throw Error('Enter exactly six digits.');if(p!==firstPasscode){firstPasscode='';showPass('passSetup');throw Error('Passcodes did not match. Create your passcode again.')};const r=record();if(!r)throw Error('Device setup record is missing. Please register again.');const salt=bytes(16),hash=await derive(p,salt);r.version=4;r.passcodeSalt=b64(salt);r.passcodeHash=b64(hash);r.passcodeUpdatedAt=new Date().toISOString();localStorage.setItem(KEY,JSON.stringify(r));title.textContent='Cardro is protected';status.textContent='Your six-digit launch passcode is now active on this device.';pass();return}
 if(mode==='passUnlock'){const p=passInput.value;if(!/^\d{6}$/.test(p))throw Error('Enter your six-digit passcode.');const r=record();if(!r||!r.passcodeSalt||!r.passcodeHash)throw Error('Passcode setup is incomplete. Use pattern access or recovery.');const got=await derive(p,un64(r.passcodeSalt));if(!constantTime(got,un64(r.passcodeHash))){recordFailedPasscodeAttempt();throw Error('Incorrect passcode. Try again or use pattern/recovery.');}resetFailedPasscodeAttempts();pass();return}
 if(mode==='patternUnlock'){if(active.length<4)throw Error('Draw your saved pattern first.');const r=record();if(!r)throw Error('No registered pattern was found.');const got=await derive(active.join('-'),un64(r.patternSalt));if(!constantTime(got,un64(r.patternHash)))throw Error('Pattern incorrect. Try again or use recovery.');showPass('passSetup');status.textContent='Pattern verified. Create a new six-digit launch passcode to restore app access.';return}
 if(mode==='recover'){const r=record();if(!r)throw Error('No recovery record exists on this browser.');const entered=normalizePhrase(phraseRecovery.value);if(entered.split(' ').length!==12)throw Error('Enter all 12 recovery words.');const got=await derive(entered,un64(r.phraseSalt));if(!constantTime(got,un64(r.phraseHash)))throw Error('Recovery phrase incorrect. Check all 12 words and their order.');showPass('passSetup');status.textContent='Recovery verified. Create and confirm a new six-digit passcode.';return}
 }catch(e){setError(e.message||'Unable to complete this step. Please try again.');if(mode==='patternUnlock'||mode==='setup'||mode==='setupConfirm')resetDraw()}finally{if(!overlay.hidden)busySet(false)}}

async function cardroBiometricAction(){
 if(!biometric||busy)return;
 const saved=localStorage.getItem('cardro_webauthn_credential');
 const supported=window.isSecureContext&&window.PublicKeyCredential&&navigator.credentials&&navigator.credentials.create&&navigator.credentials.get;
 if(!supported){setError('Biometric authentication requires HTTPS and a device/browser with a platform authenticator.');return;}
 try{
  busy=true;biometric.disabled=true;button.disabled=true;secondary.disabled=true;
  if(!saved){
   const p=passInput.value;
   if(!/^\d{6}$/.test(p))throw Error('Enter your current six-digit passcode first to enable biometrics.');
   const r=record();if(!r||!r.passcodeSalt||!r.passcodeHash)throw Error('Set up a passcode before enabling biometrics.');
   const got=await derive(p,un64(r.passcodeSalt));
   if(!constantTime(got,un64(r.passcodeHash)))throw Error('Incorrect passcode. Biometrics were not enabled.');
   const challenge=bytes(32),userId=bytes(16);
   const credential=await navigator.credentials.create({publicKey:{
    challenge, rp:{name:'Cardro',id:location.hostname},
    user:{id:userId,name:'cardro-local-user',displayName:'Cardro user'},
    pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
    authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'preferred',userVerification:'required'},
    timeout:60000,attestation:'none'
   }});
   if(!credential)throw Error('Biometric registration was cancelled.');
   localStorage.setItem('cardro_webauthn_credential',b64(credential.rawId));
   setError('Biometrics enabled on this device. You can now use them to unlock Cardro.');
   biometric.textContent='UNLOCK WITH BIOMETRICS';
  }else{
   const id=un64(saved);
   const assertion=await navigator.credentials.get({publicKey:{
    challenge:bytes(32),rpId:location.hostname,
    allowCredentials:[{type:'public-key',id}],userVerification:'required',timeout:60000
   }});
   if(!assertion||b64(assertion.rawId)!==saved)throw Error('Biometric verification failed.');
   await pass();
  }
 }catch(e){setError(e&&e.name==='NotAllowedError'?'Biometric authentication was cancelled or not completed.':(e.message||'Biometric authentication is unavailable.'))}
 finally{busy=false;biometric.disabled=false;button.disabled=false;secondary.disabled=false;}
}
if(biometric)biometric.addEventListener('click',cardroBiometricAction);

button.addEventListener('click',handleMain);if(recoveryShortcut)recoveryShortcut.addEventListener('click',()=>{if(mode==='passUnlock')showRecovery()});secondary.addEventListener('click',()=>{if(mode==='passUnlock'){showPattern('patternUnlock');return}if(mode==='patternUnlock'){showPass('passUnlock');return}if(mode==='recover'){showPass('passUnlock');return}showRecovery()});
function renderPasscodeCells(){
 const value=passInput.value||'';
 passCells.forEach((cell,i)=>{cell.classList.toggle('filled',i<value.length);cell.textContent='';});
 // On the passcode-unlock screen, reveal the action only when all six digits are present.
 if(mode==='passUnlock')button.hidden=value.length!==6;
}
let autoVerifyQueued=false;
passInput.addEventListener('input',()=>{
 passInput.value=passInput.value.replace(/\D/g,'').slice(0,6);
 renderPasscodeCells();
 if(passInput.value.length===6&&!busy&&!autoVerifyQueued&&['passSetup','passConfirm'].includes(mode)){
  autoVerifyQueued=true;
  Promise.resolve().then(()=>handleMain()).finally(()=>{autoVerifyQueued=false});
 }
});
passInput.addEventListener('focus',()=>{try{passInput.setSelectionRange(passInput.value.length,passInput.value.length)}catch(_){}});
passInput.addEventListener('click',()=>{try{passInput.setSelectionRange(passInput.value.length,passInput.value.length)}catch(_){}});
if(passBoxes)passBoxes.addEventListener('click',e=>{if(!passInput.disabled){e.preventDefault();passInput.focus({preventScroll:true});try{passInput.setSelectionRange(passInput.value.length,passInput.value.length)}catch(_){}}});
try{if(sessionStorage.getItem(SESSION)==='1'){overlay.hidden=true;return}}catch(_){}
const r=record();if(!r){showPattern('setup')}else if(r.passcodeSalt&&r.passcodeHash){showPass('passUnlock')}else{showPattern('patternUnlock');status.textContent='Legacy device lock detected. Draw your saved pattern once, then register a six-digit launch passcode.'}
})();

