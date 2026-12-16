/* CARDRO PUSH NOTIFICATION SCHEDULE
   Edit this file to control app-managed scheduled notifications.
   dateTime: ISO 8601 with timezone offset, e.g. "2026-12-20T09:00:00+01:00"
   repeat: "once", "daily", or "weekly"; enabled: true / false.
   Keep IDs unique and stable when editing an existing reminder.
   One-time reminders are removed after firing. Recurring reminders advance from
   their scheduled time. Changes are imported when CARDRO next opens on a device.
   Delivery is checked while CARDRO is open/active; this is not server push.
*/
window.CARDRO_PUSH_SCHEDULE = [
  // Example: uncomment and edit to activate.
  // { id:"account-review", enabled:true, title:"Account review",
  //   body:"Review your CARDRO account activity.",
  //   dateTime:"2026-12-20T09:00:00+01:00", repeat:"weekly" }
];
