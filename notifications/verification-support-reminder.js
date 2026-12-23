/* Monday, Wednesday and Friday local-time support reminder. */
window.CARDRO_NOTIFICATION_DEFINITIONS = window.CARDRO_NOTIFICATION_DEFINITIONS || {};
window.CARDRO_NOTIFICATION_DEFINITIONS["verification-support-reminder"] = {
  title: "Need verification help?",
  body: "Having difficulty with your verification? Contact Cardro customer service for assistance.",
  icon: "./icons/icon-192.png",
  tag: "cardro-verification-support",
  schedule: { enabled: true, frequency: "weekly", days: [1, 3, 5], time: "15:00" }
};
