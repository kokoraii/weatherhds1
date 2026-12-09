// Runs fn once the page has loaded, or now if it already has. Modules can finish evaluating after the load
// event (config.js awaits the feed config), so a plain load listener could miss it.
export function onPageLoad(fn) {
    if (document.readyState === "complete") fn();
    else window.addEventListener("load", fn, { once: true });
}
