import { config, locationConfig, displayUnits, serverConfig, weatherIcons } from "../config.js";
import { requestWxData } from "./data.js";
import { RadarMap } from "./radar.js";
import { presentations } from "./presentation.js";
import { weatherIconUrl } from "./icons.js";

const log = () => `[national.js] | ${new Date().toLocaleString()} |`;
const iconDir = config.staticIcons ? "static" : "smil";
const units = displayUnits[serverConfig.units] || displayUnits["m"];

const SLIDE_DURATION = 12000;
const SLIDE_EXIT_DURATION = 320;

const dom = {
    regionalSlides: document.querySelector(".national-slides"),
    mainSlides: document.querySelector(".main-slides"),
    bumperSlides: document.querySelector(".bumper-slides"),
    radarContainer: document.getElementById("national-radar-map"),
    currentSlide: document.getElementById("current-national"),
    forecast1Slide: document.getElementById("forecast1-national"),
    forecast2Slide: document.getElementById("forecast2-national"),
    radarTimeLabel: document.querySelector(".left-container-radar .national-current-labels .national-current-label:last-child"),
    radarRegionLabel: document.querySelector(".left-container-radar .national-current-labels .national-current-label:first-child"),
    slideInfoIcon: document.getElementById("slide-info-icon"),
    slideInfoName: document.getElementById("slide-info-name"),
    slideProgressBar: document.getElementById("slide-progress-bar"),
};

function iconPath(iconCode, dayOrNight) {
    const entry = weatherIcons[String(iconCode)];
    if (!entry) return "not-available.svg";
    return entry[dayOrNight === "D" ? 0 : 1] || "not-available.svg";
}

function getAllRegions() {
    const out = [];
    for (const [name, data] of Object.entries(locationConfig.nationalLocations?.regions || {})) {
        out.push({ name, ...data, country: "Canada" });
    }
    for (const [name, data] of Object.entries(locationConfig.usaLocations?.regions || {})) {
        out.push({ name, ...data, country: "USA" });
    }
    return out;
}

async function fetchRegionData(locations) {
    const results = await Promise.allSettled(
        locations.map(loc => requestWxData(loc, "national"))
    );
    return results.map((r, i) => ({
        location: locations[i],
        data: r.status === "fulfilled" ? r.value : null,
    }));
}

function buildCurrentCard(locationName, wxData) {
    const card = document.createElement("div");
    card.className = "class-national-location-slimcard";

    const current = wxData?.weather?.["v3-wx-observations-current"];

    const name = document.createElement("div");
    name.className = "national-location-name";
    name.textContent = locationName.split(",")[0];
    card.appendChild(name);

    const temp = document.createElement("div");
    temp.className = "national-location-temp";
    temp.textContent = current ? `${current.temperature ?? "--"}${units.endingTemp}` : `--${units.endingTemp}`;
    card.appendChild(temp);

    const cond = document.createElement("div");
    cond.className = "national-location-condition";
    cond.textContent = current?.wxPhraseShort ?? "";
    card.appendChild(cond);

    const icon = document.createElement("img");
    icon.className = "national-location-icon";
    icon.src = weatherIconUrl(iconDir, current ? iconPath(current.iconCode, current.dayorNight) : "not-available.svg");
    card.appendChild(icon);

    return card;
}

function buildForecastCard(locationName, wxData, dayIndex) {
    const card = document.createElement("div");
    card.className = "class-national-location-slimcard";

    const forecast = wxData?.weather?.["v3-wx-forecast-daily-3day"] ?? wxData?.weather?.["v3-wx-forecast-daily-7day"] ?? null;
    const dp = forecast?.daypart?.[0];

    const name = document.createElement("div");
    name.className = "national-location-name";
    name.textContent = locationName.split(",")[0];
    card.appendChild(name);

    const high = document.createElement("div");
    high.className = "national-location-temp";
    high.textContent = forecast ? `${forecast.calendarDayTemperatureMax?.[dayIndex] ?? "--"}°` : "--°";
    high.style.color = "var(--textColourTempHigh)";
    card.appendChild(high);

    const low = document.createElement("div");
    low.className = "national-location-temp";
    low.style.color = "var(--textColourTempLow)";
    low.textContent = forecast ? `${forecast.calendarDayTemperatureMin?.[dayIndex] ?? "--"}°` : "--°";
    card.appendChild(low);

    const dpDay = dayIndex * 2;
    const dpNight = dpDay + 1;
    const condText = dp?.wxPhraseShort?.[dpDay] ?? dp?.wxPhraseShort?.[dpNight] ?? "";
    const ic = dp?.iconCode?.[dpDay] ?? dp?.iconCode?.[dpNight];
    const dn = dp?.dayOrNight?.[dpDay] ?? dp?.dayOrNight?.[dpNight] ?? "D";

    const cond = document.createElement("div");
    cond.className = "national-location-condition";
    cond.textContent = condText;
    card.appendChild(cond);

    const icon = document.createElement("img");
    icon.className = "national-location-icon";
    icon.src = weatherIconUrl(iconDir, ic != null ? iconPath(ic, dn) : "not-available.svg");
    card.appendChild(icon);

    return card;
}

function decorateSlideMotion(slideEl) {
    const labels = slideEl.querySelectorAll(".national-current-label");
    const totalLabels = labels.length;

    labels.forEach((label, index) => {
        label.style.setProperty("--national-label-order", String(index));
        label.style.setProperty("--national-label-exit-order", String(totalLabels - index - 1));
    });

    const cards = slideEl.querySelectorAll(".class-national-location-slimcard");
    const totalCards = cards.length;

    cards.forEach((card, cardIndex) => {
        card.style.setProperty("--national-card-order", String(cardIndex));
        card.style.setProperty("--national-card-exit-order", String(totalCards - cardIndex - 1));

        Array.from(card.children).forEach((element, elementIndex) => {
            element.style.setProperty("--national-element-order", String(elementIndex));
            element.style.setProperty("--national-element-exit-order", String(card.children.length - elementIndex - 1));
        });
    });
}

function populateSlide(slideEl, regionName, label, locationData, buildCardFn) {
    const labels = slideEl.querySelectorAll(".national-current-label");
    if (labels[0]) labels[0].textContent = regionName;
    if (labels[1]) labels[1].textContent = label;

    const list = slideEl.querySelector(".national-locations-list");
    list.innerHTML = "";

    for (const { location, data } of locationData) {
        list.appendChild(buildCardFn(location, data));
    }

    decorateSlideMotion(slideEl);
}

const regionalRadar = new RadarMap("national-radar-map", {
    presentation: presentations.main,
    timeElement: document.querySelector(".left-container-radar .national-current-labels .national-current-label:last-child"),
    layers: config.radar.layers.national,
    totalFrames: Number(config.performance?.nationalRadarFrames ?? 16),
    maxLoops: Infinity,
    sizeHint: [0.5, 1],
    tileDetail: 0, // every region stays in memory, so these trade some sharpness for a quarter of the size
});

// Fetches every region the playlist visits at startup, so each loop is ready before its region airs.
const playlistRegionIds = new Set(
    locationConfig.mainBlockPlaylist.filter(item => item.playlist === "national").map(item => item.regionId)
);
for (const region of getAllRegions()) {
    if (playlistRegionIds.has(region.name)) {
        regionalRadar.prefetch(region.mapCenter[0], region.mapCenter[1], region.zoomLevel);
    }
}

async function initRegionalRadar(center, zoom) {
    if (!regionalRadar.isActive) {
        await regionalRadar.init(center[0], center[1], zoom);
    } else {
        await regionalRadar.flyTo(center[0], center[1], zoom);
    }
}

function resetSlideState(slideEl) {
    if (!slideEl) return;

    slideEl.classList.remove("is-active", "is-entering", "is-leaving");
    slideEl.style.animation = "none";
    slideEl.style.display = "none";
}

function showSlide(slideId, ctl) {
    const slides = [dom.currentSlide, dom.forecast1Slide, dom.forecast2Slide];
    const el = document.getElementById(slideId);

    slides.forEach(slide => {
        if (slide !== el) {
            resetSlideState(slide);
        }
    });

    if (el) {
        el.classList.remove("is-active", "is-entering", "is-leaving");
        el.style.animation = "none";
        el.style.display = "block";
        void el.offsetWidth;
        el.classList.add("is-active", "is-entering");

        ctl.after(() => {
            if (el.classList.contains("is-active")) {
                el.classList.remove("is-entering");
            }
        }, 1200);
    }
}

async function hideSlide(slideId, ctl) {
    const el = document.getElementById(slideId);
    if (!el) return;

    el.classList.remove("is-entering");
    el.classList.add("is-leaving");
    await ctl.wait(SLIDE_EXIT_DURATION);
    resetSlideState(el);
}

function updateSlideInfo(locationName, slideLabel, totalDuration) {
    if (dom.slideInfoName) {
        dom.slideInfoName.textContent = slideLabel;
        dom.slideInfoName.style.cssText = "display:block;animation:switchModules 300ms ease-in-out forwards";
    }
    if (dom.slideInfoIcon) {
        dom.slideInfoIcon.src = "/graphics/ux/map-pinned.svg";
        dom.slideInfoIcon.style.cssText = "display:block;animation:switchModules 160ms ease-in-out forwards";
    }
    if (dom.slideProgressBar) {
        dom.slideProgressBar.style.cssText = `display:block;animation:progressBar ${totalDuration}ms linear forwards`;
    }
}

const SLIDES_PER_REGION = 3;

// Plays the national segment as part of the main presentation, timed by its controller (ctl). Its slides
// count across the regions (three each): startAt is the one to begin at (negative counts from the end;
// past the end goes straight on), and onSlide hears each one as it shows.
export async function runRegionalPlayback(regions, callback, ctl, { startAt = 0, onSlide } = {}) {
    if (!regions?.length) {
        regions = getAllRegions();
    }
    if (regions.length === 0) {
        console.warn(log(), "No national locations configured");
        callback?.();
        return;
    }
    const total = regions.length * SLIDES_PER_REGION;
    const first = startAt < 0 ? Math.max(0, total + startAt) : startAt;
    if (first >= total) {
        callback?.();
        return;
    }

    dom.regionalSlides.style.display = "flex";
    dom.mainSlides.style.display = "none";
    dom.bumperSlides.style.display = "none";

    if (dom.radarRegionLabel) dom.radarRegionLabel.textContent = "Radar/Satellite";

    for (let regionIndex = Math.floor(first / SLIDES_PER_REGION); regionIndex < regions.length; regionIndex++) {
        const region = regions[regionIndex];
        console.log(log(), `National playback: ${region.name} (${region.country})`);

        const locationData = await ctl.guard(fetchRegionData(region.locations));

        const firstForecast = locationData.find(
            d => d.data?.weather?.["v3-wx-forecast-daily-3day"]
        )?.data?.weather?.["v3-wx-forecast-daily-3day"];
        const dp = firstForecast?.daypart?.[0];

        const forecast1Label = dp?.daypartName?.[0] ?? dp?.daypartName?.[1] ?? "Tonight";
        const forecast2Label = dp?.daypartName?.[2] ?? dp?.daypartName?.[3] ?? "Tomorrow";

        const regionLabel = region.country === "USA"
            ? `${region.name} US`
            : `${region.name}`;

        populateSlide(
            dom.currentSlide, regionLabel, "Current Observations", locationData,
            (loc, data) => buildCurrentCard(loc, data)
        );
        populateSlide(
            dom.forecast1Slide, regionLabel, forecast1Label, locationData,
            (loc, data) => buildForecastCard(loc, data, 0)
        );
        populateSlide(
            dom.forecast2Slide, regionLabel, forecast2Label, locationData,
            (loc, data) => buildForecastCard(loc, data, 1)
        );

        await ctl.guard(initRegionalRadar(region.mapCenter, region.zoomLevel));

        const slides = [
            { id: "current-national", label: "Current Observations" },
            { id: "forecast1-national", label: forecast1Label },
            { id: "forecast2-national", label: forecast2Label },
        ];

        const firstSlide = regionIndex * SLIDES_PER_REGION < first ? first % SLIDES_PER_REGION : 0;
        for (let slideIndex = firstSlide; slideIndex < slides.length; slideIndex++) {
            const slide = slides[slideIndex];
            onSlide?.(regionIndex * SLIDES_PER_REGION + slideIndex);
            updateSlideInfo(regionLabel, slide.label, SLIDE_DURATION);
            showSlide(slide.id, ctl);
            await ctl.wait(SLIDE_DURATION - SLIDE_EXIT_DURATION);
            await hideSlide(slide.id, ctl);
        }
    }

    regionalRadar.destroy();

    dom.regionalSlides.style.display = "none";
    dom.mainSlides.style.display = "flex";

    if (dom.slideProgressBar) {
        dom.slideProgressBar.style.cssText = "display:none;animation:none";
    }

    callback?.();
}
