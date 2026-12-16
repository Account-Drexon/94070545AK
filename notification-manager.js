/* CARDRO NOTIFICATION MANAGER
   Weekly schedules are read from the separate notification files.
   Scheduled checks use trusted internet time converted to China Standard Time.
   Local scheduled notifications run while the PWA is open. For guaranteed
   delivery while fully closed, send Web Push from a push server. */
(() => {
  "use strict";
  if (window.CardroNotifications) return;

  const STORAGE_ENABLED = "cardro_notifications_enabled";
  const STORAGE_SENT = "cardro_notification_last_sent:";
  const TZ = "Asia/Shanghai";
  let swRegistrationPromise = null;
  let internetAnchor = null;
  let performanceAnchor = null;
  let timeSyncBusy = false;
  let scheduleTimer = null;
  let lastFullVerificationNotice = "";

  const definitions = () => window.CARDRO_NOTIFICATION_DEFINITIONS || {};
  const enabled = () => {
    try { return localStorage.getItem(STORAGE_ENABLED) !== "false"; }
    catch (_) { return true; }
  };

  async function registerWorker() {
    if (!("serviceWorker" in navigator)) return null;
    if (!swRegistrationPromise) {
      swRegistrationPromise = navigator.serviceWorker.register("./service-worker.js")
        .then(() => navigator.serviceWorker.ready)
        .catch(() => null);
    }
    return swRegistrationPromise;
  }

  function setEnabled(value) {
    try { localStorage.setItem(STORAGE_ENABLED, value ? "true" : "false"); } catch (_) {}
    updateSettingsStatus();
  }

  async function requestPermission() {
    if (!("Notification" in window)) return "unsupported";
    if (Notification.permission === "granted") return "granted";
    if (Notification.permission === "denied") return "denied";
    return await Notification.requestPermission();
  }

  async function notify(id, overrides) {
    const def = definitions()[id];
    if (!def || !enabled() || !("Notification" in window) || Notification.permission !== "granted") return false;
    const registration = await registerWorker();
    const options = Object.assign({
      body: def.body || "",
      icon: def.icon || "./icons/icon-192.png",
      badge: "./icons/icon-192.png",
      tag: def.tag || ("cardro-" + id),
      renotify: !!def.renotify,
      data: { url: "./home.html", notificationId: id }
    }, overrides || {});
    try {
      if (registration && registration.showNotification) {
        await registration.showNotification(def.title || "CARDRO", options);
      } else {
        new Notification(def.title || "CARDRO", options);
      }
      return true;
    } catch (_) { return false; }
  }

  async function fetchInternetUtc() {
    const providers = [
      async () => {
        const r = await fetch("https://worldtimeapi.org/api/timezone/Etc/UTC", { cache: "no-store" });
        if (!r.ok) throw new Error("time source unavailable");
        const d = await r.json();
        const value = Number(d.unixtime) * 1000;
        if (!Number.isFinite(value)) throw new Error("invalid time");
        return value;
      },
      async () => {
        const r = await fetch("https://timeapi.io/api/Time/current/zone?timeZone=UTC", { cache: "no-store" });
        if (!r.ok) throw new Error("time source unavailable");
        const d = await r.json();
        let value = d.dateTime || d.utc_datetime || d.date;
        if (typeof value !== "string") throw new Error("invalid time");
        if (!/(Z|[+-]\d{2}:?\d{2})$/i.test(value)) value += "Z";
        const ms = Date.parse(value);
        if (!Number.isFinite(ms)) throw new Error("invalid time");
        return ms;
      }
    ];
    let error;
    for (const provider of providers) {
      try { return await provider(); } catch (e) { error = e; }
    }
    throw error || new Error("internet time unavailable");
  }

  async function syncInternetTime() {
    if (timeSyncBusy) return;
    timeSyncBusy = true;
    try {
      internetAnchor = await fetchInternetUtc();
      performanceAnchor = performance.now();
    } catch (_) {
      internetAnchor = null;
      performanceAnchor = null;
    } finally {
      timeSyncBusy = false;
    }
  }

  function trustedNow() {
    if (internetAnchor === null || performanceAnchor === null) return null;
    return new Date(internetAnchor + (performance.now() - performanceAnchor));
  }

  function chinaParts(date) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ, weekday: "short", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
    }).formatToParts(date);
    const out = {};
    parts.forEach(p => out[p.type] = p.value);
    const dayMap = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
    return {
      day: dayMap[out.weekday],
      dateKey: out.year + "-" + out.month + "-" + out.day,
      minutes: Number(out.hour) * 60 + Number(out.minute),
      hour: out.hour,
      minute: out.minute
    };
  }

  function parseTime(value) {
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""))) return null;
    const [h, m] = value.split(":").map(Number);
    return h * 60 + m;
  }

  async function checkSchedules() {
    if (!enabled() || !("Notification" in window) || Notification.permission !== "granted") return;
    const now = trustedNow();
    if (!now) return; // Never fall back to the device clock for schedules.
    const p = chinaParts(now);
    Object.entries(definitions()).forEach(([id, def]) => {
      const s = def && def.schedule;
      if (!s || !s.enabled || !Array.isArray(s.days) || !s.days.includes(p.day)) return;
      const start = parseTime(s.startTime), end = parseTime(s.endTime);
      const interval = Number(s.intervalMinutes);
      if (start === null || end === null || !Number.isFinite(interval) || interval < 1) return;
      if (p.minutes < start || p.minutes > end) return;
      const elapsed = p.minutes - start;
      if (elapsed % interval !== 0) return;
      const slot = Math.floor(elapsed / interval);
      const key = STORAGE_SENT + id;
      const token = p.dateKey + ":" + slot;
      try {
        if (localStorage.getItem(key) === token) return;
        localStorage.setItem(key, token);
      } catch (_) {}
      notify(id);
    });
  }

  function updateSettingsStatus() {
    const status = document.getElementById("cardro-notification-status");
    const toggle = document.getElementById("cardro-notification-toggle");
    if (toggle) toggle.checked = enabled();
    if (!status) return;
    if (!("Notification" in window)) status.textContent = "Notifications are not supported by this browser.";
    else if (Notification.permission === "denied") status.textContent = "Notifications are blocked in browser settings.";
    else if (Notification.permission !== "granted") status.textContent = "Permission has not been granted yet.";
    else status.textContent = enabled() ? "Notifications are enabled on this device." : "Notifications are currently paused.";
  }

  function initSettingsUI() {
    const open = document.getElementById("cardro-notification-open");
    const modal = document.getElementById("cardro-notification-modal");
    const close = document.getElementById("cardro-notification-close");
    const toggle = document.getElementById("cardro-notification-toggle");
    const allow = document.getElementById("cardro-notification-allow");
    const test = document.getElementById("cardro-notification-test");
    if (!modal || modal.dataset.ready === "1") return;
    modal.dataset.ready = "1";
    const show = () => { modal.hidden = false; modal.setAttribute("aria-hidden", "false"); updateSettingsStatus(); };
    const hide = () => { modal.hidden = true; modal.setAttribute("aria-hidden", "true"); };
    open && open.addEventListener("click", show);
    close && close.addEventListener("click", hide);
    modal.addEventListener("click", e => { if (e.target === modal) hide(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !modal.hidden) hide(); });
    toggle && toggle.addEventListener("change", () => setEnabled(toggle.checked));
    allow && allow.addEventListener("click", async () => {
      const result = await requestPermission();
      updateSettingsStatus();
      if (result === "granted") await registerWorker();
    });
    test && test.addEventListener("click", async () => {
      if (Notification.permission !== "granted") {
        const result = await requestPermission();
        updateSettingsStatus();
        if (result !== "granted") return;
      }
      await notify("login-success", { title: "CARDRO notification test", body: "Your notification system is working." });
    });
    updateSettingsStatus();
  }

  function watchFullVerificationNotice() {
    const check = () => {
      const el = document.getElementById("fullVerificationNotice");
      if (!el) return;
      const value = (el.textContent || "").trim().toLowerCase();
      if (value.includes("full key verification required") && value !== lastFullVerificationNotice) {
        lastFullVerificationNotice = value;
        notify("full-key-verification-required");
      }
      if (!value) lastFullVerificationNotice = "";
    };
    const start = () => {
      const el = document.getElementById("fullVerificationNotice");
      if (el && window.MutationObserver) new MutationObserver(check).observe(el, { childList: true, subtree: true, characterData: true, attributes: true });
      check();
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
    else start();
  }

  window.CardroNotifications = {
    notify,
    requestPermission,
    setEnabled,
    isEnabled: enabled,
    syncInternetTime
  };

  const init = () => {
    registerWorker();
    initSettingsUI();
    watchFullVerificationNotice();
    syncInternetTime().then(checkSchedules);
    if (scheduleTimer) clearInterval(scheduleTimer);
    scheduleTimer = setInterval(checkSchedules, 20000);
    setInterval(syncInternetTime, 60000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) syncInternetTime().then(checkSchedules);
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
