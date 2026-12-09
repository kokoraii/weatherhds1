import { config, holidayMapping } from "../config.js";

// Today's holiday, from holidayMapping, for today's date in config.systemTimeZone (or the browser's zone).
// It sets data-holiday and --holiday-color0/1 on <body> for styles to use; nothing uses them yet.
// Checked every minute, so it turns over at local midnight.

const dateFormat = new Intl.DateTimeFormat("en-US", {
    timeZone: config.systemTimeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    month: "2-digit",
    day: "2-digit",
});

let shownDate = null;

function applyHoliday() {
    const parts = Object.fromEntries(dateFormat.formatToParts(new Date()).map(part => [part.type, part.value]));
    const date = `${parts.month}-${parts.day}`; // holidayMapping keys are "MM-DD"
    if (date === shownDate) return;
    shownDate = date;

    const holiday = holidayMapping[date];
    const body = document.body;
    if (!holiday) {
        delete body.dataset.holiday;
        body.style.removeProperty("--holiday-color0");
        body.style.removeProperty("--holiday-color1");
        return;
    }
    body.dataset.holiday = holiday.name;
    body.style.setProperty("--holiday-color0", holiday.color0);
    body.style.setProperty("--holiday-color1", holiday.color1);
}

applyHoliday();
setInterval(applyHoliday, 60_000);
