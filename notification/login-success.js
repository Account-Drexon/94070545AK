/* CARDRO LOCAL NOTIFICATION: successful login
   Edit this file to change the message or delivery behavior.
   This is an event notification; it is not time-scheduled. */
window.CARDRO_NOTIFICATION_DEFINITIONS = window.CARDRO_NOTIFICATION_DEFINITIONS || {};
window.CARDRO_NOTIFICATION_DEFINITIONS["login-success"] = {
  title: "Login successful",
  body: "Your Cardro session has been opened successfully.",
  icon: "./icons/icon-192.png",
  tag: "cardro-login-success",
  renotify: false,
  schedule: null
};
