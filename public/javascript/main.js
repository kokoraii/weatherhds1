import { config } from "../config.js";
import { fetchOnlineBackground } from "./data.js";
import "./glass_cache.js";
import { sidebarEnabled } from "./layout.js";
import { onHealth } from "./health.js";

const performanceConfig = config.performance ?? {};
const liveBlurParam = new URLSearchParams(window.location.search).get('liveBlur');
if (performanceConfig.disableLiveBackdropBlur !== false && liveBlurParam !== 'true') {
    document.body.classList.add('performance-static-glass');
}
if (performanceConfig.lightweightMotion !== false) {
    document.body.classList.add('performance-lightweight-motion');
}

const domElements = {
    viewport: document.getElementsByClassName("view")[0],
    mainSlides: document.getElementsByClassName("main-slides")[0],
    slidesBlock: document.getElementsByClassName("slides-block")[0],
    regionalSlides: document.getElementsByClassName("national-slides")[0],
    bumperSlides: document.getElementsByClassName("bumper-slides")[0],
    cityTicker: document.getElementsByClassName("cityticker")[0],
    contentArea: document.getElementsByClassName("content-area")[0],
    wallpaper: document.getElementsByClassName("wallpaper")[0],
    ldlContainer: document.getElementsByClassName("ldl-weather")[0],
    ldlBrandingArea: document.getElementsByClassName("ldl-branding-area")[0],
    ldlMainContent: document.getElementsByClassName("ldl-main-content")[0],
    ldlProviderLogo: document.getElementsByClassName("provider-logo-container")[0],
    date: document.getElementById("date"),
    time: document.getElementById("time"),
    i2SidebarBuffer: document.getElementsByClassName("sidebar")[0],
    upnextLocation2: document.getElementById('upnext-location2'),
    upnextLocation3: document.getElementById('upnext-location3'),
    ldlMarquee: document.getElementsByClassName('ldl-marquee')[0],
    marqueeTicker: document.getElementById('marquee-ticker')
};

const { viewport, mainSlides, regionalSlides, bumperSlides, wallpaper, ldlContainer, ldlBrandingArea, ldlMainContent, ldlProviderLogo, contentArea, cityTicker, slidesBlock } = domElements;
const date = domElements.date;
const time = domElements.time;

let broadcastState = 0; // zero is good weather, one is bad weather.

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

const dateFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: config.systemTimeZone,
    hour12: true,
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    timeZoneName: 'short'
});

function debounce(fn, delay) {
    let timeout;
    return (...args) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => fn(...args), delay);
    };
}

const logTheFrickinTime = `[main.js] | ${new Date().toLocaleString()} |`;

function initBackgrounds() {
        if (config.backgroundSource === "online") {
            async function onlineBg() {
                const url = await fetchOnlineBackground();
                console.log(logTheFrickinTime, "Fetched new online background:", url);
                wallpaper.style.backgroundImage = `url(${url})`;
            }
            setInterval(onlineBg, 8 * 36000000);
            onlineBg();
        } 
        if (config.backgroundSource === "local") {
            // Tells the server the weather, which picks the backgrounds it rotates through. The on-air image
            // then arrives as health backgroundSync, the same on every feed.
            const weatherType = broadcastState === 0 ? "wxgood" : "wxbad";
            fetch('/backgrounds/init', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: `[${weatherType}]` })
                .then(response => response.text())
                .then(result => console.log(logTheFrickinTime, result));
        }
}

// The server's on-air local background: shown once the new image has loaded, or faded out when hidden.
onHealth("backgroundSync", async ({ image, hidden }) => {
    if (config.backgroundSource !== "local" || config.presentationConfig.backgrounds !== true) return;
    wallpaper.classList.toggle("wallpaper-hidden", hidden);
    if (hidden || !image) return;
    const preload = new Image();
    preload.src = image;
    await preload.decode();
    wallpaper.style.backgroundImage = `url("${image}")`;
    console.log(logTheFrickinTime, "On-air background:", image);
});

// Every layout is DESIGN_HEIGHT lines tall and layoutWidth wide. aspect is the storage aspect ratio the viewport is
// stretched to: NTSC and PAL reuse the VGA layout and scale its pixels non-uniformly, like SD video does.
// autoSelect: whether 'auto' may pick the mode (PAL is only chosen explicitly).
const DESIGN_HEIGHT = 1440;
const VIDEO_MODES = Object.freeze({
    vga:    { layoutWidth: 1920, aspect: 4 / 3,   barWidth: "100%", autoSelect: true },   // 4:3 - VGA
    ntsc:   { layoutWidth: 1920, aspect: 3 / 2,   barWidth: "100%", autoSelect: true },   // 3:2 - NTSC, stretched VGA
    pal:    { layoutWidth: 1920, aspect: 5 / 4,   barWidth: "100%", autoSelect: false },  // 5:4 - PAL, stretched VGA
    tablet: { layoutWidth: 2304, aspect: 16 / 10, barWidth: "100%", autoSelect: true },   // 16:10 - tablet
    hdtv:   { layoutWidth: 2560, aspect: 16 / 9,  barWidth: "100%", autoSelect: true },   // 16:9 - HDTV
});

const videoTypeParam = new URLSearchParams(window.location.search).get('videoType');
if (videoTypeParam !== null) {
    config.videoType = String(videoTypeParam).toLowerCase();
}

/** The configured video mode, or with 'auto' the autoSelect mode whose aspect ratio is closest to the window's. */
function resolveVideoMode() {
    if (config.videoType !== 'auto') return config.videoType;
    const windowRatio = window.innerWidth / window.innerHeight;
    return Object.entries(VIDEO_MODES).reduce((best, [key, mode]) => {
        if (!mode.autoSelect) return best;
        const bestRatio = VIDEO_MODES[best].aspect;
        const thisRatio = mode.aspect;
        return Math.abs(thisRatio - windowRatio) < Math.abs(bestRatio - windowRatio) ? key : best;
    }, 'vga');
}

function viewportAspect() {
    const containerWidth = window.innerWidth;
    const containerHeight = window.innerHeight;
    const resolvedType = resolveVideoMode();
    const mode = VIDEO_MODES[resolvedType] || VIDEO_MODES.vga;
    const { layoutWidth, aspect, barWidth } = mode;

    // The largest box of the mode's aspect that fits the window; the layout is scaled into it on each axis.
    const boxWidth = Math.min(containerWidth, containerHeight * aspect);
    const boxHeight = boxWidth / aspect;
    const centeredLeft = (containerWidth - boxWidth) / 2;
    const centeredTop = (containerHeight - boxHeight) / 2;

    viewport.style.cssText = `width:${layoutWidth}px;transform-origin:top left;left:${centeredLeft}px;top:${centeredTop}px;transform:scale(${boxWidth / layoutWidth}, ${boxHeight / DESIGN_HEIGHT})`;
    
    contentArea.style.width = barWidth;

    const mainVideoBlock = [
        regionalSlides,
        bumperSlides,
        mainSlides
    ]

    if (resolvedType !== "hdtv" && resolvedType !== "tablet" && domElements.upnextLocation3) {
        domElements.upnextLocation3.style.display = 'none';
        mainVideoBlock.forEach(el => {
            if (el) el.style.paddingBottom = '2%'; el.style.paddingTop = '2%';
        });
    }

    if (resolvedType !== "hdtv" && resolvedType !== "tablet" && resolvedType && domElements.upnextLocation2) {
        domElements.upnextLocation2.style.display = 'none';
    }
}

window.addEventListener('resize', debounce(viewportAspect, 100));

function presentationType() {

    const mainPres = new URLSearchParams(window.location.search).get('main');
    const ldlPres = new URLSearchParams(window.location.search).get('ldl');
    const backgrounds = new URLSearchParams(window.location.search).get('backgrounds');
    const repeatMain = new URLSearchParams(window.location.search).get('repeatMain');
    const ldlBack = new URLSearchParams(window.location.search).get('ldlBack')
    const providerLogo = new URLSearchParams(window.location.search).get('providerLogo')

    if (mainPres !== null) {
        const parsed = mainPres.toLowerCase() === 'true';
        config.presentationConfig.main = parsed;
    }

    if (ldlPres !== null) {
        const parsed = ldlPres.toLowerCase() === 'true';
        config.presentationConfig.ldl = parsed;
    }
    
    if (backgrounds !== null) {
        const parsed = backgrounds.toLowerCase() === 'true';
        config.presentationConfig.backgrounds = parsed;
    }
    if (repeatMain !== null) {
        const parsed = repeatMain.toLowerCase() === 'true';
        config.presentationConfig.repeatMain = parsed;
    }

    if (ldlBack !== null) {
        const parsed = ldlBack.toLowerCase() === 'true';
        config.presentationConfig.ldlBack = parsed;
    }

    if (providerLogo !== null) {
        const parsed = providerLogo.toLowerCase() === 'true';
        config.presentationConfig.providerLogo = parsed;
    }

    // sidebar.js starts nothing when the sidebar is off; this just takes it out of the layout.
    if (!sidebarEnabled) {
        document.querySelector('.sidebar').style.display = 'none';
    }

    if (config.presentationConfig.providerLogo != true) {
        ldlProviderLogo.style.display = 'none';
    }

    if (config.presentationConfig.main != true) {
        wallpaper.style.display = `none`
        mainSlides.style.display = `none`
    }

    if (config.presentationConfig.backgrounds != true) {
        wallpaper.style.display = `none`
    } else {
        wallpaper.style.display = `block`
    }

    if (config.presentationConfig.ldl != true) {
        ldlMainContent.style.display = `none`;
        ldlBrandingArea.style.borderRight = `none`;
        ldlBrandingArea.style.boxShadow = `none`;
        ldlBrandingArea.style.background = `none`;
    }
    if (config.presentationConfig.ldlBack === false) {
        ldlMainContent.style.display = `none`;
        ldlContainer.style.display = `none`
        ldlContainer.style.opacity = '0';
    }
}

window.onload = () => {
    viewportAspect();
    presentationType();
    initBackgrounds();
};

const refreshInterval = config.refreshInterval * 60000;
if (refreshInterval > 0) {
    setTimeout(() => {
        window.location.reload(true);
    }, refreshInterval);
}
