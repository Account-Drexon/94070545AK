/* First day of each month, using the device's local time. */
window.CARDRO_NOTIFICATION_DEFINITIONS = window.CARDRO_NOTIFICATION_DEFINITIONS || {};
window.CARDRO_NOTIFICATION_DEFINITIONS["happy-new-month"] = {
  title: "Happy New Month Drexon!",
  body: "Happy New Month from Cardro X Pro. Wishing you a safe, productive and successful month ahead.",
  icon: "./icons/icon-192.png",
  tag: "cardro-happy-new-month",
  schedule: { enabled: true, frequency: "monthly", dayOfMonth: 1, time: "09:00" }
};
