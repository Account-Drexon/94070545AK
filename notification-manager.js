/* CARDRO X PRO LOCAL NOTIFICATION MANAGER
   Login alerts are event-based. Scheduled reminders are checked while the
   PWA is open; delivery while fully closed needs a server-side Web Push scheduler. */
(() => {
  "use strict";
  if (window.CardroNotifications) return;

  const SENT_PREFIX = "cardro_notification_sent_v2:";
  let registrationPromise;

  const definitions = () => window.CARDRO_NOTIFICATION_DEFINITIONS || {};

  async function registerWorker() {
    if (!("serviceWorker" in navigator)) return null;
    if (!registrationPromise) {
      registrationPromise = navigator.serviceWorker.register("./service-worker.js")
        .then(() => navigator.serviceWorker.ready)
        .catch(() => null);
    }
    return registrationPromise;
  }

  async function requestPermission() {
    if (!window.isSecureContext) return "insecure";
    if (!("Notification" in window)) return "unsupported";
    if (Notification.permission === "granted" || Notification.permission === "denied") {
      return Notification.permission;
    }
    try {
      return await Notification.requestPermission();
    } catch (_) {
      return "default";
    }
  }

  async function notify(id) {
    const def = definitions()[id];
    if (!def || !("Notification" in window) || Notification.permission !== "granted") return false;

    const options = {
      body: def.body || "",
      icon: def.icon || "./icons/icon-192.png",
      badge: "./icons/icon-192.png",
      tag: def.tag || ("cardro-" + id),
      renotify: !!def.renotify,
      data: { url: "./home.html", notificationId: id }
    };

    try {
      const registration = await registerWorker();
      if (registration && registration.showNotification) {
        await registration.showNotification(def.title || "CARDRO", options);
      } else {
        new Notification(def.title || "CARDRO", options);
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function localDateKey(date) {
    return date.getFullYear() + "-" +
      String(date.getMonth() + 1).padStart(2, "0") + "-" +
      String(date.getDate()).padStart(2, "0");
  }

  function parseLocalTime(value) {
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(value || ""))) return null;
    const parts = value.split(":").map(Number);
    return parts[0] * 60 + parts[1];
  }

  async function checkSchedules() {
    if (!("Notification" in window) || Notification.permission !== "granted") return;

    const now = new Date();
    const today = localDateKey(now);
    const minuteNow = now.getHours() * 60 + now.getMinutes();

    for (const [id, def] of Object.entries(definitions())) {
      const schedule = def && def.schedule;
      if (!schedule || schedule.enabled !== true) continue;

      const minuteScheduled = parseLocalTime(schedule.time);
      if (minuteScheduled === null || minuteNow < minuteScheduled) continue;

      if (schedule.frequency === "weekly" &&
          (!Array.isArray(schedule.days) || !schedule.days.includes(now.getDay()))) continue;
      if (schedule.frequency === "monthly" &&
          now.getDate() !== (Number(schedule.dayOfMonth) || 1)) continue;
      if (!["daily", "weekly", "monthly"].includes(schedule.frequency)) continue;

      const storageKey = SENT_PREFIX + id;
      try {
        if (localStorage.getItem(storageKey) === today) continue;
      } catch (_) {}

      const delivered = await notify(id);
      if (delivered) {
        try { localStorage.setItem(storageKey, today); } catch (_) {}
      }
    }
  }

  window.CardroNotifications = Object.freeze({
    requestPermission,
    notify,
    checkSchedules,
    registerWorker
  });

  async function start() {
    await registerWorker();
    await checkSchedules();
    window.setInterval(checkSchedules, 60000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) checkSchedules();
    });
    window.addEventListener("focus", checkSchedules);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
