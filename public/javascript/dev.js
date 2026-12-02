import { on, unsupported } from "./events.js";
import { presentations } from "./presentation.js";

// Dev mode, for a server started with --dev (internal/server/devwatch.go). Saved stylesheets swap in
// place and saved HTML reloads the page. Click a presentation to focus it (main to begin with), then:
//   K  pause / resume        J  previous slide     L  next slide
//   P  kill                  O  start / rebuild    I  let it end after this loop
// Does nothing unless the server says it is in dev mode (GET /dev).

const FOCUS_CLASS = "dev-focus";
const KEYS = {
    k: p => p.pauseResume(),
    j: p => p.previous(),
    l: p => p.next(),
    p: p => p.kill(),
    o: p => p.rebuild(),
    i: p => p.letEnd(),
};

let focused = presentations.main;
let hud = null;

on("dev", message => {
    switch (message.command) {
        case "css":
            restyle(message.args.paths);
            break;
        case "reload":
            window.location.reload();
            break;
        default:
            unsupported(message);
    }
});

// Reloads the stylesheets at these paths. The new sheet loads beside the old one, which goes once it is
// in, so the page never shows unstyled.
function restyle(paths) {
    for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
        const url = new URL(link.href);
        if (url.origin !== window.location.origin || !paths.includes(url.pathname)) continue;
        const fresh = link.cloneNode();
        fresh.href = `${url.pathname}?dev=${Date.now()}`;
        fresh.addEventListener("load", () => link.remove(), { once: true });
        fresh.addEventListener("error", () => fresh.remove(), { once: true });
        link.after(fresh);
    }
    console.log("[dev.js] Restyled:", paths);
}

const { enabled } = await (await fetch("/dev")).json();
if (enabled) enable();

function enable() {
    hud = document.createElement("div");
    hud.className = "dev-hud";
    document.body.append(hud);
    document.addEventListener("pointerdown", event => {
        if (event.button !== 0) return;
        const hit = Object.values(presentations).find(p => p.roots.some(root => root?.contains(event.target)));
        if (hit) focus(hit);
    }, true);
    document.addEventListener("keydown", onKey);
    focus(focused);
}

function focus(presentation) {
    for (const root of focused.roots) root?.classList.remove(FOCUS_CLASS);
    focused = presentation;
    for (const root of focused.roots) root?.classList.add(FOCUS_CLASS);
    show();
}

async function onKey(event) {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    const action = KEYS[event.key.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    try {
        await action(focused);
        show();
    } catch (error) {
        show(error.message);
    }
}

function show(note) {
    hud.textContent = `DEV · ${focused.name} · ${focused.state}${note ? ` · ${note}` : ""}`;
}
