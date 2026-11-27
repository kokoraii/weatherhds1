// The "intellistar2" vocal local service: plays a recorded IntelliStar voice set instead of TTS.
// Two modes, picked by config.vocalLocal.intellistar2.useGenericClips:
//  - rendered (default): each slide's intro and/or TWC vocal key goes to the server, which joins the
//    matching clips into one WAV (internal/intellistar2). Forecast vocal keys need the TWC provider.
//  - generic: no server rendering; each slide plays one of the voice's generic *_DEFAULT intro clips
//    ("Here's a look at your local radar") straight from public/audio.
import { config } from '../config.js'

const LOG = '[vocalLocal-intellistar2]'

// Renders one narration; resolves to a queue item, or null when the voice had no clips for it.
async function render(request) {
    const response = await fetch('/vocalLocal/intellistar2/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
    })
    if (!response.ok) {
        throw new Error(`intellistar2 render failed (${response.status}): ${await response.text()}`)
    }
    const result = await response.json()
    if (result.missing?.length) {
        console.debug(LOG, 'no clip for', result.missing.join(', '))
    }
    return result.url ? { url: result.url, durationSeconds: result.durationSeconds } : null
}

// Current conditions as a vocal key: OT (temperature) and OX (sky, TWC's iconCodeExtend).
function currentVocalKey(observation) {
    const { temperature, iconCodeExtend } = observation ?? {}
    const fields = []
    if (Number.isFinite(temperature)) fields.push(`OT${temperature}`)
    if (Number.isFinite(iconCodeExtend)) fields.push(`OX${iconCodeExtend}`)
    return fields.join(':')
}

// Rendered mode: slide id -> render requests. Like a real IntelliStar, the short-term forecast goes
// straight into its periods with no intro.
function renderedSlides(payload, settings) {
    const base = { voice: settings.voice, ignoreImperial: settings.ignoreImperial === true }
    const periodKeys = (payload.forecastShortTermPeriods ?? []).map((period) => period.vocalKey ?? '')
    const slides = {
        current: [{ ...base, intro: 'CurrentObservations', vocalKey: currentVocalKey(payload.currentObservation) }],
        radar: [{ ...base, intro: 'LocalRadar' }],
        'forecast-extended': [{ ...base, intro: 'ExtendedForecast' }],
        'forecast-shortterm': periodKeys.map((vocalKey) => ({ ...base, vocalKey })),
    }
    periodKeys.forEach((vocalKey, index) => {
        slides[`forecast-shortterm-${index}`] = [{ ...base, vocalKey }]
    })
    return slides
}

// Generic mode: intro record -> its *_DEFAULT clips' URLs, read from the voice's AudioIntroConfig.xml.
async function genericIntroClips(voice) {
    const response = await fetch(`/audio/AudioConfig/${encodeURIComponent(voice)}/AudioIntroConfig.xml`)
    if (!response.ok) throw new Error(`${voice} AudioIntroConfig.xml: ${response.status}`)
    const xml = new DOMParser().parseFromString(await response.text(), 'application/xml')
    const records = new Map()
    for (const record of xml.documentElement.children) {
        const urls = [...record.querySelectorAll('intro')]
            .filter((intro) => intro.querySelector('code')?.textContent.includes('DEFAULT'))
            .map((intro) => `/audio/${intro.querySelector('clipPath').textContent.trim().replace(/^domestic\//, '')}`)
        records.set(record.tagName, urls)
    }
    return records
}

// Reads a WAV file's length from its fmt and data chunks.
async function wavDurationSeconds(url) {
    const response = await fetch(url, { cache: 'force-cache' })
    if (!response.ok) throw new Error(`${url}: ${response.status}`)
    const view = new DataView(await response.arrayBuffer())
    let byteRate = 0
    for (let offset = 12; offset + 8 <= view.byteLength;) {
        const id = String.fromCharCode(...new Uint8Array(view.buffer, offset, 4))
        const size = view.getUint32(offset + 4, true)
        if (id === 'fmt ') byteRate = view.getUint32(offset + 16, true)
        if (id === 'data') return size / byteRate
        offset += 8 + size + (size % 2)
    }
    throw new Error(`${url}: no data chunk`)
}

async function genericQueues(settings) {
    const records = await genericIntroClips(settings.voice)
    const slideRecords = {
        current: 'CurrentObservations',
        radar: 'LocalRadar',
        'forecast-extended': 'ExtendedForecast',
        'forecast-shortterm': 'DaypartForecast',
        'forecast-shortterm-0': 'DaypartForecast',
    }
    const picks = new Map() // record -> one picked clip, so slides sharing a record say the same thing
    const queues = new Map()
    await Promise.all(Object.entries(slideRecords).map(async ([slideId, record]) => {
        const urls = records.get(record) ?? []
        if (urls.length === 0) return
        if (!picks.has(record)) {
            const url = urls[Math.floor(Math.random() * urls.length)]
            picks.set(record, wavDurationSeconds(url).then((durationSeconds) => ({ url, durationSeconds })))
        }
        try {
            queues.set(slideId, [await picks.get(record)])
        } catch (error) {
            console.warn(LOG, slideId, error)
        }
    }))
    return queues
}

async function renderedQueues(payload, settings) {
    // Slides share requests (the per-period slides repeat forecast-shortterm's), so render each once.
    // An intro's clip is picked at random, so the shared render also keeps repeats consistent.
    const renders = new Map()
    const renderOnce = (request) => {
        const id = JSON.stringify(request)
        if (!renders.has(id)) renders.set(id, render(request))
        return renders.get(id)
    }

    const queues = new Map()
    await Promise.all(Object.entries(renderedSlides(payload, settings)).map(async ([slideId, requests]) => {
        const results = await Promise.allSettled(requests.map(renderOnce))
        for (const result of results) {
            if (result.status === 'rejected') console.warn(LOG, slideId, result.reason)
        }
        queues.set(slideId, results.flatMap((result) => result.status === 'fulfilled' && result.value ? [result.value] : []))
    }))
    return queues
}

// Builds slide id -> clip queue for the slides prefetchMainVocallocal narrates, from its payload.
export async function buildIntellistar2Queues(payload) {
    const settings = config.vocalLocal.intellistar2
    return settings.useGenericClips === true ? genericQueues(settings) : renderedQueues(payload, settings)
}
