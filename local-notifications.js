/* CARDRO ADVANCED DEVICE-LOCAL NOTIFICATIONS
   No remote push server is used. Scheduled alerts are checked while an app page is running.
*/
(() => {
  'use strict';
  if (window.__cardroLocalNotifications) return;
  window.__cardroLocalNotifications = true;

  const STORE = 'cardro_local_notifications_v1';
  const SETTINGS = 'cardro_local_notification_settings_v1';
  const defaults = { enabled: true, sound: false };
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (_) { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) {} };
  let history = read(STORE, []);
  let settings = { ...defaults, ...read(SETTINGS, {}) };
  let registration = null;
  let drawerOpen = false;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = t => { try { return new Date(t).toLocaleString([], { dateStyle:'medium', timeStyle:'short' }); } catch (_) { return ''; } };
  const saveHistory = () => { history = history.slice(0,100); write(STORE, history); renderHistory(); };
  const addHistory = (item) => { history.unshift({ id: item.id || (Date.now()+'-'+Math.random()), title: item.title, body: item.body, time: Date.now(), read:false, type:item.type || 'alert' }); saveHistory(); };
  const unread = () => history.filter(x => !x.read).length;

  const style = document.createElement('style');
  style.textContent = `
  #cardro-notify-root{position:fixed;right:22px;bottom:calc(22px + env(safe-area-inset-bottom));z-index:2147482000;font-family:Inter,Arial,sans-serif;color:#edf6ff}
  #cardro-notify-bell{width:49px;height:49px;border:1px solid #64dce65c;border-radius:16px;background:linear-gradient(145deg,#142d43,#0b1728);color:#8deaf0;box-shadow:0 12px 36px #0008,0 0 25px #42d8e51a;display:grid;place-items:center;cursor:pointer;position:relative}
  #cardro-notify-bell svg{width:21px;height:21px}
  #cardro-notify-count{position:absolute;right:-5px;top:-6px;min-width:18px;height:18px;padding:0 5px;border-radius:20px;background:#ed6c79;color:#fff;font:800 10px/18px Arial;text-align:center;border:2px solid #0d1929}
  #cardro-notify-panel{position:absolute;right:0;bottom:61px;width:min(390px,calc(100vw - 28px));max-height:min(650px,calc(100dvh - 115px));overflow:hidden;border:1px solid #6b9bb84a;border-radius:20px;background:linear-gradient(155deg,#14263b,#091421 78%);box-shadow:0 26px 90px #000b;display:none}
  #cardro-notify-panel.open{display:flex;flex-direction:column;animation:cardroNotifyIn .18s ease}
  @keyframes cardroNotifyIn{from{opacity:0;transform:translateY(9px) scale(.985)}to{opacity:1;transform:none}}
  #cardro-notify-panel *{box-sizing:border-box}
  .cn-head{padding:17px 18px 14px;border-bottom:1px solid #ffffff12;display:flex;align-items:center;justify-content:space-between;gap:10px}
  .cn-title{font-size:14px;font-weight:850;letter-spacing:.2px}.cn-sub{font-size:9px;color:#8ba2b8;margin-top:4px;letter-spacing:.8px;text-transform:uppercase}
  .cn-close{width:30px;height:30px;border:1px solid #ffffff18;border-radius:9px;background:#ffffff08;color:#b9ccdc;font-size:18px;cursor:pointer}
  .cn-body{padding:14px 16px;overflow:auto}
  .cn-permission{padding:13px;border:1px solid #4bd9e83d;border-radius:13px;background:#4bd9e80d;margin-bottom:13px}
  .cn-permission b{font-size:11px;display:block;margin-bottom:5px}.cn-permission p{font-size:10px;line-height:1.5;color:#9eb2c8;margin:0 0 10px}
  .cn-btn{border:1px solid #4bd9e84d;border-radius:9px;background:#16374a;color:#bffaff;padding:9px 11px;font-size:9px;font-weight:850;letter-spacing:.7px;cursor:pointer}
  .cn-btn.primary{background:linear-gradient(105deg,#4bd9e8,#718cff);color:#071522;border:0}
  .cn-actions{display:flex;gap:7px;flex-wrap:wrap;margin:12px 0}
  .cn-section{font-size:9px;color:#7f9ab3;letter-spacing:1.2px;font-weight:850;margin:17px 0 8px}
  .cn-item{padding:11px 12px;border:1px solid #ffffff12;border-radius:12px;background:#ffffff06;margin-bottom:7px}
  .cn-item.unread{border-color:#4bd9e83d;background:#4bd9e809}
  .cn-item strong{font-size:11px;display:block;color:#eaf6ff}.cn-item p{font-size:10px;color:#9db1c7;line-height:1.5;margin:5px 0}
  .cn-meta{font-size:8px;color:#718ba5;display:flex;justify-content:space-between;gap:8px}
  .cn-form{padding:13px;border:1px solid #ffffff12;border-radius:13px;background:#ffffff05}
  .cn-form label{display:block;font-size:9px;color:#a9bfd1;margin:9px 0 5px}
  .cn-form input,.cn-form textarea,.cn-form select{width:100%;border:1px solid #294156;border-radius:9px;background:#071421;color:#eaf6ff;padding:10px;font:11px Arial;outline:none}
  .cn-form textarea{min-height:55px;resize:vertical}
  .cn-form input:focus,.cn-form textarea:focus{border-color:#4bd9e8}
  .cn-empty{text-align:center;padding:22px 10px;color:#7f96ac;font-size:10px}
  .cn-footer{padding:10px 16px;border-top:1px solid #ffffff12;color:#718aa2;font-size:8px;line-height:1.5}
  @media(max-width:520px){#cardro-notify-root{right:14px;bottom:calc(14px + env(safe-area-inset-bottom))}#cardro-notify-bell{width:46px;height:46px;border-radius:15px}}
  `;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'cardro-notify-root';
  root.innerHTML = `
    <section id="cardro-notify-panel" aria-label="Notification center" aria-hidden="true">
      <header class="cn-head"><div><div class="cn-title">Notification Center</div><div class="cn-sub">CARDRO · DEVICE ALERTS</div></div><button class="cn-close" type="button" aria-label="Close">×</button></header>
      <div class="cn-body">
        <div class="cn-permission" id="cn-permission"></div>
        <div class="cn-actions">
          <button class="cn-btn primary" id="cn-test" type="button">SEND TEST ALERT</button>
          <button class="cn-btn" id="cn-read" type="button">MARK ALL READ</button>
          <button class="cn-btn" id="cn-clear" type="button">CLEAR HISTORY</button>
        </div>
        <div class="cn-section">PREFERENCES</div>
        <div class="cn-item"><strong>Local alerts</strong><p>Control whether CARDRO displays device notifications.</p><label style="display:flex;align-items:center;gap:8px;font-size:10px;color:#b7c9d9"><input id="cn-enabled" type="checkbox" checked> Enable notifications</label><label style="display:flex;align-items:center;gap:8px;font-size:10px;color:#b7c9d9;margin-top:9px"><input id="cn-sound" type="checkbox"> Allow notification sound</label></div>
        <div class="cn-section">SCHEDULE A LOCAL REMINDER</div>
        <form class="cn-form" id="cn-schedule">
          <label for="cn-rem-title">Reminder title</label><input id="cn-rem-title" maxlength="70" required placeholder="e.g. Review account activity">
          <label for="cn-rem-body">Message</label><textarea id="cn-rem-body" maxlength="180" placeholder="Add a short reminder"></textarea>
          <label for="cn-rem-time">Date and time</label><input id="cn-rem-time" type="datetime-local" required>
          <label for="cn-rem-repeat">Repeat</label><select id="cn-rem-repeat"><option value="once">Once</option><option value="daily">Every day</option><option value="weekly">Every week</option></select>
          <div class="cn-actions"><button class="cn-btn primary" type="submit">SAVE REMINDER</button></div>
        </form>
        <div class="cn-section">SCHEDULED REMINDERS</div><div id="cn-scheduled"></div>
        <div class="cn-section">RECENT NOTIFICATIONS</div><div id="cn-history"></div>
      </div>
      <footer class="cn-footer">Local reminders are delivered while CARDRO is open or active in the background. Browser and operating-system policies may pause delivery when the app is fully closed.</footer>
    </section>
    <button id="cardro-notify-bell" type="button" aria-label="Open notification center" aria-expanded="false">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg><span id="cardro-notify-count" hidden>0</span>
    </button>`;
  document.body.appendChild(root);
  const panel = root.querySelector('#cardro-notify-panel');
  const count = root.querySelector('#cardro-notify-count');
  const scheduled = () => read('cardro_local_notification_schedules_v1', []);
  const saveSchedules = a => write('cardro_local_notification_schedules_v1', a);

  // Import the editable push-notifications.js schedule. Config entries are
  // refreshed from file on each app start; UI-created reminders stay device-local.
  function syncConfiguredSchedules(){
    const configured = Array.isArray(window.CARDRO_PUSH_SCHEDULE) ? window.CARDRO_PUSH_SCHEDULE : [];
    let list = scheduled();
    configured.forEach(def => {
      if (!def || !def.id) return;
      const id = 'config:' + String(def.id);
      list = list.filter(x => x.configId !== String(def.id));
      if (def.enabled === false) return;
      const at = new Date(def.dateTime).getTime();
      const repeat = ['once','daily','weekly'].includes(def.repeat) ? def.repeat : 'once';
      if (!def.title || !Number.isFinite(at) || at <= Date.now()) return;
      list.push({id, configId:String(def.id), title:String(def.title).slice(0,70),
        body:String(def.body || '').slice(0,180), repeat, nextAt:at});
    });
    saveSchedules(list);
  }

  function renderHistory(){
    count.textContent = unread() > 99 ? '99+' : unread();
    count.hidden = unread() === 0;
    const box = root.querySelector('#cn-history');
    box.innerHTML = history.length ? history.slice(0,30).map(x=>`<article class="cn-item ${x.read?'':'unread'}"><strong>${esc(x.title)}</strong><p>${esc(x.body)}</p><div class="cn-meta"><span>${esc(x.type||'alert')}</span><span>${fmt(x.time)}</span></div></article>`).join('') : '<div class="cn-empty">No notifications yet. Your alerts will appear here.</div>';
  }
  function renderScheduled(){
    const box=root.querySelector('#cn-scheduled'), items=scheduled();
    box.innerHTML=items.length?items.map(x=>`<article class="cn-item"><strong>${esc(x.title)}</strong><p>${esc(x.body||'')}</p><div class="cn-meta"><span>${esc(x.repeat)} · ${fmt(x.nextAt)}</span><button class="cn-btn" data-remove="${esc(x.id)}" type="button">REMOVE</button></div></article>`).join(''):'<div class="cn-empty">No scheduled reminders.</div>';
    box.querySelectorAll('[data-remove]').forEach(b=>b.addEventListener('click',()=>{saveSchedules(scheduled().filter(x=>x.id!==b.dataset.remove));renderScheduled()}));
  }
  function renderPermission(){
    const box=root.querySelector('#cn-permission');
    const supported='Notification' in window && 'serviceWorker' in navigator;
    const granted=supported && Notification.permission==='granted';
    box.innerHTML = !supported
      ? '<b>Notifications are not supported here</b><p>Open CARDRO in a supported browser over HTTPS to enable device notifications.</p>'
      : granted
        ? '<b>Device notifications are enabled</b><p>Alerts can appear outside the app when the browser permits service-worker notifications.</p><button class="cn-btn" id="cn-disable" type="button">HOW TO DISABLE</button>'
        : '<b>Enable device notifications</b><p>Allow CARDRO to show local alerts on this device. Permission is requested only after you press the button.</p><button class="cn-btn primary" id="cn-enable" type="button">ENABLE NOTIFICATIONS</button>';
    const enable=box.querySelector('#cn-enable');
    if(enable) enable.addEventListener('click', async()=>{
      try { const p=await Notification.requestPermission(); renderPermission(); if(p==='granted') toast('Notifications enabled on this device.'); else toast('Notification permission was not granted.'); }
      catch(_){toast('Unable to request notification permission.');}
    });
    const disable=box.querySelector('#cn-disable');
    if(disable) disable.addEventListener('click',()=>toast('To disable alerts, change CARDRO notification permission in your browser or device settings.'));
  }
  function toast(message){
    let el=document.getElementById('cardro-local-notify-toast');
    if(!el){el=document.createElement('div');el.id='cardro-local-notify-toast';el.style.cssText='position:fixed;z-index:2147483000;bottom:85px;left:50%;transform:translateX(-50%);background:#142a40;border:1px solid #4bd9e866;border-radius:11px;padding:11px 15px;color:#eafaff;font:11px Arial;box-shadow:0 12px 35px #0008;max-width:calc(100vw - 30px)';document.body.appendChild(el);}
    el.textContent=message;el.hidden=false;clearTimeout(el._t);el._t=setTimeout(()=>el.hidden=true,2800);
  }
  async function getRegistration(){
    if(registration) return registration;
    try { registration=await navigator.serviceWorker.ready; return registration; } catch(_){return null;}
  }
  async function notify(title, body, options={}){
    const item={title:String(title||'CARDRO Alert'),body:String(body||''),type:options.type||'alert'};
    addHistory(item);
    if(settings.enabled && 'Notification' in window && Notification.permission==='granted'){
      const reg=await getRegistration();
      if(reg){
        try { await reg.showNotification(item.title,{body:item.body,icon:'./icons/icon-192.png',badge:'./icons/icon-192.png',tag:options.tag||('cardro-'+Date.now()),renotify:false,data:{url:options.url||location.href},silent:!settings.sound}); }
        catch(_){ /* Some browsers disallow notification display in this context. */ }
      }
    }
    return item;
  }
  function checkSchedules(){
    const now=Date.now(), items=scheduled(); let changed=false;
    items.forEach(x=>{
      if(x.nextAt<=now && !x.lastFiredAt || x.nextAt<=now && x.lastFiredAt<x.nextAt){
        notify(x.title,x.body,{type:'reminder',tag:'cardro-reminder-'+x.id});
        x.lastFiredAt=now;
        if(x.repeat==='daily') { const d=new Date(x.nextAt); d.setDate(d.getDate()+1); x.nextAt=d.getTime(); }
        else if(x.repeat==='weekly') { const d=new Date(x.nextAt); d.setDate(d.getDate()+7); x.nextAt=d.getTime(); }
        else x.remove=true;
        changed=true;
      }
    });
    if(changed){saveSchedules(items.filter(x=>!x.remove));renderScheduled();}
  }
  root.querySelector('#cardro-notify-bell').addEventListener('click',()=>{
    drawerOpen=!drawerOpen;panel.classList.toggle('open',drawerOpen);panel.setAttribute('aria-hidden',String(!drawerOpen));
    root.querySelector('#cardro-notify-bell').setAttribute('aria-expanded',String(drawerOpen));
    if(drawerOpen){renderPermission();renderHistory();renderScheduled();}
  });
  root.querySelector('.cn-close').addEventListener('click',()=>{drawerOpen=false;panel.classList.remove('open');panel.setAttribute('aria-hidden','true')});
  root.querySelector('#cn-test').addEventListener('click',()=>notify('CARDRO test notification','Your local notification system is working on this device.',{type:'system'}).then(()=>toast('Test alert created.')));
  root.querySelector('#cn-read').addEventListener('click',()=>{history=history.map(x=>({...x,read:true}));saveHistory()});
  root.querySelector('#cn-clear').addEventListener('click',()=>{history=[];saveHistory()});
  root.querySelector('#cn-schedule').addEventListener('submit',e=>{
    e.preventDefault();
    const title=root.querySelector('#cn-rem-title').value.trim(), body=root.querySelector('#cn-rem-body').value.trim();
    const when=new Date(root.querySelector('#cn-rem-time').value).getTime(), repeat=root.querySelector('#cn-rem-repeat').value;
    if(!title||!Number.isFinite(when)||when<=Date.now()){toast('Choose a future date and time.');return;}
    const list=scheduled();list.push({id:'r'+Date.now()+Math.random().toString(36).slice(2,7),title,body,repeat,nextAt:when});
    saveSchedules(list);e.target.reset();renderScheduled();toast('Local reminder saved.');
  });
  syncConfiguredSchedules();
  renderHistory();
  if ('serviceWorker' in navigator) getRegistration();
  setInterval(checkSchedules,15000);
  checkSchedules();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkSchedules()});

  // Integration point for app pages: dispatch this event after a real account event.
  window.CardroNotifications = {
    notify,
    schedule(title, body, date, repeat='once'){
      const at = date instanceof Date ? date.getTime() : new Date(date).getTime();
      if(!title || !Number.isFinite(at) || at<=Date.now()) throw new Error('A title and future date are required.');
      const list=scheduled();list.push({id:'r'+Date.now()+Math.random().toString(36).slice(2,7),title:String(title),body:String(body||''),repeat,nextAt:at});saveSchedules(list);renderScheduled();
    },
    getHistory(){return history.slice();},
    markAllRead(){history=history.map(x=>({...x,read:true}));saveHistory();},
    open(){drawerOpen=true;panel.classList.add('open');panel.setAttribute('aria-hidden','false');renderPermission();renderHistory();renderScheduled();}
  };
  window.addEventListener('cardro:notification',e=>{const d=e.detail||{};if(d.title)notify(d.title,d.body,d)});
})();
