/* Daily local-time security reminder. */
window.CARDRO_NOTIFICATION_DEFINITIONS = window.CARDRO_NOTIFICATION_DEFINITIONS || {};
window.CARDRO_NOTIFICATION_DEFINITIONS["rrr-cx-security-reminder"] = {
  title: "Cardro security reminder",
  body: "Never share your RRR-CX with anyone. Keep it private and secure.",
  icon: "./icons/icon-192.png",
  tag: "cardro-rrr-cx-security",
  schedule: { enabled: true, frequency: "daily", time: "09:00" }
};
