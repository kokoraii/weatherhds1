import * as builtin from "./builtin.js";

// Builds the page's config from three layers, each laid over the last with merge():
//   1. builtin.js: the national-only base, complete on its own.
//   2. The feed config: ?config=/configs/<name>.js, or /configs/default.js. If it can't be loaded the page
//      runs on the built-in config alone.
//   3. ?override=<JSON>: patches to keys the config already has (see applyOverrides).
// The result has builtin.js's exports (config, locationConfig, ...); public/config.js re-exports them.

const DEFAULT_FEED_CONFIG = "/configs/default.js";
const log = (...args) => console.log("[config]", ...args);

/** The merged config. fresh re-imports the feed config, for rebuilds that pick up edits. */
export async function loadConfig({ fresh = false } = {}) {
    const params = new URLSearchParams(window.location.search);
    const loaded = structuredClone({ ...builtin });

    const feed = await importFeedConfig(params.get("config") ?? DEFAULT_FEED_CONFIG, fresh);
    for (const [name, value] of Object.entries(feed)) {
        if (!(name in loaded)) {
            console.warn(`[config] feed config exports ${name}, which the page doesn't use; ignored.`);
            continue;
        }
        loaded[name] = merge(loaded[name], value);
    }

    for (const raw of params.getAll("override")) applyOverrides(loaded, raw);
    return loaded;
}

/** The feed config module's exports, or none (the built-in config alone) if it can't be loaded. */
async function importFeedConfig(path, fresh) {
    const url = new URL(path, window.location.origin);
    // Only this server's files: a link can't make the page run someone else's script.
    if (url.origin !== window.location.origin) {
        console.error(`[config] ${path} is not on this server; running the built-in national config.`);
        return {};
    }
    if (fresh) url.searchParams.set("v", Date.now());
    try {
        const feed = await import(url.href);
        log(`feed config ${url.pathname}`);
        return feed;
    } catch (error) {
        console.error(`[config] couldn't load ${url.pathname}; running the built-in national config.`, error);
        return {};
    }
}

/**
 * Applies ?override=<JSON>: an object of key paths to values, such as
 *   {"units": "e", "presentationConfig.ldl": false, "config.radar": {"fps": 30}}
 * A key is a dotted path that must already exist in the config. It can start at an export
 * ("config.units") or be the end of one path ("units", "presentationConfig.ldl"); an ending that fits
 * several paths is refused with the candidates listed. Objects merge into objects; anything else replaces.
 */
function applyOverrides(loaded, raw) {
    let overrides;
    try {
        overrides = JSON.parse(raw);
    } catch (error) {
        console.error(`[config] ?override is not valid JSON: ${raw}`, error);
        return;
    }
    if (!isPlainObject(overrides)) {
        console.error(`[config] ?override must be a JSON object of key paths to values: ${raw}`);
        return;
    }
    const paths = allPaths(loaded);
    for (const [key, value] of Object.entries(overrides)) {
        const wanted = key.split(".");
        const matches = paths.filter(path => endsWith(path, wanted));
        if (matches.length !== 1) {
            console.error(matches.length === 0
                ? `[config] override ${key}: no such key in the config.`
                : `[config] override ${key} is ambiguous; use one of: ${matches.map(p => p.join(".")).join(", ")}`);
            continue;
        }
        const path = matches[0];
        const parent = path.slice(0, -1).reduce((node, segment) => node[segment], loaded);
        const last = path.at(-1);
        parent[last] = merge(parent[last], value);
        log(`override ${path.join(".")} =`, value);
    }
}

/** source laid over target: plain objects merge key by key, anything else (arrays included) replaces. */
function merge(target, source) {
    if (!isPlainObject(target) || !isPlainObject(source)) return structuredClone(source);
    const out = { ...target };
    for (const [key, value] of Object.entries(source)) out[key] = merge(target[key], value);
    return out;
}

/** Every key path in the config, down through plain objects (arrays are leaves). */
function allPaths(node, prefix = []) {
    return Object.entries(node).flatMap(([key, value]) => {
        const path = [...prefix, key];
        return isPlainObject(value) ? [path, ...allPaths(value, path)] : [path];
    });
}

function endsWith(path, ending) {
    return ending.length <= path.length && ending.every((segment, i) => path[path.length - ending.length + i] === segment);
}

function isPlainObject(value) {
    return value !== null && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype;
}
