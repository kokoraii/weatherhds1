export let imageIndex;
export let locationsList;
export let serverHealth = 0; // 1 when the server is unreachable: the client falls back to its standby slides. Set by health.js.

let onlineBg;
let bgUrl;
const logTheFrickinTime = `[data.js] | ${new Date().toLocaleString()} |`;
const REQUEST_CACHE_MS = 2 * 60 * 1000;
const requestCache = new Map();
const inFlightRequests = new Map();

import { requestBulletinCrawl, cancelBulletinCrawl } from "./ldl.js";
import { config, locationConfig } from "../config.js";
import { beforeRebuild, presentations } from "./presentation.js";

// A rebuilt presentation fetches fresh weather rather than the last two minutes' cache.
beforeRebuild(() => requestCache.clear());

async function cachedJSONRequest(key, url, options = {}) {
  const now = Date.now();
  const cached = requestCache.get(key);
  if (cached && now - cached.time < REQUEST_CACHE_MS) {
    return cached.value;
  }
  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key);
  }

  const request = fetch(url, options)
    .then(async response => {
      if (response.status === 204) return null;
      if (!response.ok) throw new Error(`request failed (${response.status})`);
      return response.json();
    })
    .then(value => {
      requestCache.set(key, { time: Date.now(), value });
      return value;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });
  inFlightRequests.set(key, request);
  return request;
}

// The weather for a location, in config.units: the server converts to whatever units the page asks for.
export async function requestWxData(location, locType) {
  try {
    return await cachedJSONRequest(
      `wx:${locType}:${config.units}:${location}`,
      `/data/${encodeURIComponent(location)}?locType=${locType}&units=${config.units}`
    );
  } catch (error) {
    console.error(logTheFrickinTime, "Error fetching weather data from backend:", error);
    return { metadata: null, weather: null };
  }
}

export async function requestAlertData(location) {
  try {
    const rawAlertData = await cachedJSONRequest(
      `alert:${location}`,
      `/data/alerts/${encodeURIComponent(location)}`
    );

    if (rawAlertData === null || typeof rawAlertData === 'string') { // null = 204, no active alerts
      return null;
    }

    if (!rawAlertData.headline?.alerts || rawAlertData.headline.alerts.length === 0) {
      return null;
    }
    
    return rawAlertData;
    
  } catch (error) {
    console.error(logTheFrickinTime, "Error fetching alert data:", error);
    return null;
  }
}

export async function fetchOnlineBackground() {
  try {
    const response = await fetch('/bing-background');
    onlineBg = await response.json();

    bgUrl = `https://www.bing.com${onlineBg.images[0].url}`;

    return bgUrl;

  } catch (error) {
    console.error(logTheFrickinTime, "Error fetching online background:", error);
  }
}

// health.js sets this from the server's heartbeat on the event channel.
export function setServerHealth(value) {
  if (value !== serverHealth) {
    console.log(logTheFrickinTime, value === 0 ? "Server is back." : "Server unreachable; falling back to standby.");
  }
  serverHealth = value;
}

let alertRegistry = {};
let alertPollTimer = null;
// Minutes between alert checks, from the server's .env (GET /config/server). Fetched until it succeeds.
let alertPollIntervals = null;

async function setupAlertPolling(hasAlert) {
  alertPollIntervals ??= await fetch("/config/server").then(response => response.json()).catch(() => null);
  if (alertPollTimer) clearInterval(alertPollTimer);
  const minutes = alertPollIntervals === null
    ? 1 // server unreachable: try again shortly
    : hasAlert ? alertPollIntervals.alertPollIntervalSevere : alertPollIntervals.alertPollIntervalNormal;
  const interval = minutes * 60000;
  alertPollTimer = setInterval(checkAlerts, interval);
}

async function checkAlerts() {
  const primaryLocation = locationConfig.localLocations.find(g => g.playlist === "primary")?.locations?.[0]?.name;
  if (!primaryLocation) return; // national-only: no local area to watch
  const alertData = await requestAlertData(primaryLocation);

  if (alertData !== null) {
    const alert = alertData.headline.alerts[0];
    const alertText = alertData.detail?.alertDetail?.texts?.[0];

    if (alertRegistry[primaryLocation]?.identifier === alert.identifier) return;

    cancelBulletinCrawl();
    alertRegistry = {};
    alertRegistry[primaryLocation] = alert;

    const bulletinText = alertText
      ? (alertText.description + " " + (alertText.instruction || "")).trim()
      : alert.headlineText;

    requestBulletinCrawl(
      bulletinText,
      alert.severityCode,
      alert.eventDescription,
      alert.countryCode,
      alert.sourceColorName
    );
    setupAlertPolling(true);
  } else {
    if (alertRegistry[primaryLocation]) {
      cancelBulletinCrawl();
      delete alertRegistry[primaryLocation];
    }
    setupAlertPolling(false);
  }
}

checkAlerts();

if (config.presentationConfig.ldl) {
  presentations.ldl.start();
}

