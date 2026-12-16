/* CARDRO LOCAL NOTIFICATION: key verification pending
   The schedule is intentionally disabled until you set your own days/times.
   days: Monday=1, Tuesday=2, Wednesday=3, Thursday=4,
         Friday=5, Saturday=6, Sunday=7.
   Times use 24-hour HH:MM in China Standard Time (UTC+8).
   The schedule is internal and is never shown in the app UI. */
window.CARDRO_NOTIFICATION_DEFINITIONS = window.CARDRO_NOTIFICATION_DEFINITIONS || {};
window.CARDRO_NOTIFICATION_DEFINITIONS["key-verification-pending"] = {
  title: "Key verification status pending",
  body: "Your key verification is still being processed.",
  icon: "./icons/icon-192.png",
  tag: "cardro-key-verification-pending",
  renotify: false,
  schedule: {
    enabled: false,
    days: [1, 2, 3, 4, 5, 6, 7],
    startTime: "09:00",
    endTime: "17:00",
    intervalMinutes: 60
  }
};
