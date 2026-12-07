// WeatherHDS system and presentation configuration.

export let brand = {
    "networkName": "TeleWeather TV",
    "networkLogo": "/images/teleweather_tv.svg",
    "providers": { // where we are carried
        "Mist Live": { // main sponsor
            "providerLogo": "/images/providers/MistLiveLogo.svg",
            "showOnLDLDur": 120, // how long to show the provider logo on the ldl in seconds. set to 0 to always show, and set to null to never show.
        },
    }
}

export let clock = {
    "24Hour": false, // 12 or 24 hour format for the clock.
    "showSeconds": true, // whether or not to show seconds on the clock.
    "rotateInterval": 0, // how often to cycle between timezones specified below, in seconds. set to 0 to disable cycling and just show the first timezone in the list.
    "hideDuplicateZones": true, // if a timezone in the list has the same current time as the previous one, hide it to avoid redundancy. i.e, winnipeg and regina have the same timezone offset during standard time, so ignore winnipeg and move on to the next zone.
    "zones": [
      "system",
      "America/Vancouver",
      "America/Edmonton",
      "America/Winnipeg",
      "America/Toronto",
      "America/Halifax",
      "America/St_Johns"
    ]
}

export let config = {
    "videoBackgrounds": true, // enables or disables the video backgrounds on the current conditions slide.
    "currentConditionsGradient": true, // current conditions gradient based on current time relative to sunrise or sunset.
    "staticIcons": false, // would you like icons that dont move?
    "animatedIconFormat": "avif", // format of the animated icons. "svg" loads the SMIL originals from graphics/smil, "avif" loads graphics/avif (made by scripts/svg2avif.py; any icon without one falls back to its svg).

    "performance": {
      "disableLiveBackdropBlur": true, // turns expensive live CSS backdrop blur into static glass surfaces.
      "cachedBackdropGlass": true, // pre-renders a blurred/tinted wallpaper copy and reuses it for glass panels.
      "glassCacheScale": 0.42, // lower = faster and softer, higher = sharper but more memory.
      "glassCacheBlurPx": 28,
      "lightweightMotion": true, // avoids JS-driven per-frame decoration where a CSS transition or static state works.
      "forecastTextSlideMs": 220,
      "mainRadarFrames": 48,
      "mainRadarLoops": 12,
      "sidebarRadarFrames": 36, // 3 hours of 5 minute radar frames, to match its "past 3 hours" title.
      "sidebarRadarLoops": Infinity,
      "nationalRadarFrames": 16, // 75 minutes of radar, which is about all the history ussat keeps, so clouds move for the whole loop.
      "radarFrameDelay": 150,
      "chartDevicePixelRatio": 1
    },

    "radar": { // the wasm radar engine (see /radar). frame counts and speed are under "performance".
      "backend": "auto", // "auto" prefers WebGPU and falls back to WebGL2, "webgpu" or "webgl" force one. ?radarBackend=webgl overrides this for one page load.
      "fps": 60, // draw rate cap. motion is computed per drawn frame, so this can be set to anything.
      "interpolation": "flow", // "flow" moves echoes between frames, "crossfade" dissolves, "none" is hard cuts.
      "flowResolution": 192, // longest side of the grid motion is estimated on. higher is finer but slower to load.
      "concurrency": 4, // frames downloaded at once.
      "refreshSeconds": 120, // how often to look for new frames.
      // what each on-screen radar draws, bottom layer first. layers line up by timestamp, so products can update at different rates.
      // products: a TWC product name ("twcRadarMosaic"), an Environment Canada mosaic ("eccc:RADAR_1KM_RRAI" rain, "eccc:RADAR_1KM_RSNO" snow),
      // an NWS mosaic ("nws:conus_bref_qcd", "nws:alaska_bref_qcd", "nws:hawaii_bref_qcd"), or one NEXRAD station ("nws:KDTX").
      // the top layer sets the loop's pace and length; a faster layer below it (NWS lands every ~2 min) is thinned to match.
      // Environment Canada's composite covers Canada and the US, updates every 6 min and keeps 3 hours.
      "layers": {
        "main": [
          { "product": "eccc:RADAR_1KM_RRAI", "opacity": 0.75 }
        ],
        "sidebar": [ // also the LDL brand rail's radar. sat updates every 15 min, ussat is sharper but only keeps about an hour of history.
          { "product": "sat", "opacity": 0.8 },
          { "product": "eccc:RADAR_1KM_RRAI", "opacity": 0.8 }
        ],
        "national": [
          { "product": "ussat", "opacity": 0.8 },
          { "product": "eccc:RADAR_1KM_RRAI", "opacity": 0.8 }
        ]
      },
      "products": { // clean-up per product. "default" covers anything not listed.
        // median: radius in source pixels, 0 (off), 1 or 2. gaussian: sigma in source pixels, 0 is off. sharpen: unsharp mask after the blur, 0 is off.
        // edge: [low, high] alpha range remapped to a clean contour, which reads like vector art at any zoom. a narrower range is crisper, but makes uneven echo edges pop as they move. null keeps soft alpha.
        // temporal: how gradually frames hand over, 0 (dissolve between two) to 1 (smooth blend across four, which stops uneven edges popping).
        // shadow: [offset in px, opacity] for a hard shadow under the layer, or null.
        "default": { "median": 1, "gaussian": 0.5, "sharpen": 0.4, "edge": [0.15, 0.85], "temporal": 1, "shadow": [2, 0.3] },
        // translucent products: an edge remap would flatten them, and they aren't radar imagery to shadow.
        "satrad": { "median": 0, "gaussian": 0.35, "sharpen": 0.4, "edge": null, "temporal": 1, "shadow": null },
        "sat": { "median": 0, "gaussian": 0.8, "sharpen": 0.15, "edge": null, "temporal": 1, "shadow": null }, // native z5, drawn about 4x bigger, so it needs more blur to hide its pixels.
        "ussat": { "median": 1, "gaussian": 0.35, "sharpen": 0.3, "edge": null, "temporal": 1, "shadow": null }
      }
    },

    "music": {
      "enabled": true,
      "artPath": "/music/art",
      "showWhenStopped": false,
      "ducking": {
        "enabled": true,
        "volume": 0.25,
        "fadeMs": 350,
        "releaseMs": 700
      }
    },

    "vocalLocal": {
      "enabled": true, // whether or not to use vocalLocal to narrate conditions and forecasts.
      "service": "intellistar2", // "piper" speaks generated text with the TTS voice below. "intellistar2" plays a recorded IntelliStar voice set from TWC vocal keys (forecasts need the TWC data provider).
      "intellistar2": {
        "voice": "Allen", // folder name in public/audio/AudioConfig and public/audio/vocalLocal
        "useGenericClips": false, // true skips the forecast narration and only plays each slide's generic intro clip ("Here's your local radar"), without server rendering.
        "ignoreImperial": true, // the recordings only exist in imperial units, so this skips winds (mph) and precipitation amounts (inches) for metric stations.
      },
      "voice": {
        "engine": "auto", // auto tries native ONNX/sherpa first when the server is built with native_tts, then falls back to Piper.
        "name": "en_us-hfc_male-medium",
        "rate": -2,
        "pitch": 3,
        "volume": 50
      },
      "verbosity": {
        "forecast": 1,
        /* forecast verbosity:
          0 - a simple "For Today, For Tonight, For Tomorrow, On Wednesday" phrase for the short term.
          1 - add static condition and high/low phrases.
          2 - add wind and/or precip phrases.
          3 - read the entire forecast text narration.
        */
      },
      "blackout": { // disable vocalLocals during this timerange. useful for when you have an IntelliStar 2 and you dont want the AI to disrupt Jim Cantore's beautiful voiceovers.
        "enabled": false,
        "timing": [
          {
            "minuteInterval": null, // start the blackout every x minutes. so if this is set to 8, it will start a blackout at 12:08, 12:16, 12:24, and so on.
            "tenMinInterval": 8, // start the blackout on this minute inside every ten-minute block. so if this is set to 8, it will start at 12:08, 12:18, 12:28, and so on.
            "hourInterval": null, // or you can set it to start every x hours, so if this is set to 2, it will start a blackout at 12:00, 2:00, 4:00, and so on.
            "quarterDayInterval": null, // or you can set it to start every x quarter days (6 hours), so if this is set to 1, it will start a blackout at 12:00, 6:00, 12:00, 6:00, and so on.
            "dayInterval": null, // or you can set it to start every x days, so if this is set to 1, it will start a blackout at 12:00 every day, and so on.
            "duration": 2,
          }
        ]
      }
    },
    
    "presentationConfig": {
        "main": true,
        "ldl": true,
        "ldlClock": false,
        "ldlBack": true,
        "sidebar": true, // left rail with the logo, current conditions, sidebar radar and music
        "topbar": "auto", // slim bar across the top. "auto": shown when the sidebar is off, with the network logo, clock and affiliate logo (the LDL brand rail then shows a 3 hour radar). true: always shown (left blank next to the sidebar, as top padding). false: never.
        "backgrounds": true,
        "repeatMain": true,
        "bannerLogo": true,
        "providerLogo": true,
        "autorunOnStartup": true // mainly for when i make new slides lol
      },
      
      "cityTicker": {
        "enabled": true, // enables or disables the city ticker above the LDL.
        "showTimeChanges": true, // whether or not to show time changes in the ticker. if true, it will show the time change icons and text for each city that has a different current time than the main location. if false, it will just show the city names without any indication of time changes.
        "products": [ // which products to show in the city ticker. options are:
          "currentConditions",
          "dayOne",
          "dayTwo"
        ],
        "severeAlertIcon": true, // shows a severe weather alert icon in the city ticker if there is an active severe weather alert in that location.
        "intervalMessages": [
          {
            "messageHeader": "Thanks for watching",
            "messageBody": "TeleWeather TV is Saskatoon's own continuous automated weather channel. Stay tuned for more hyper-local weather information.",
            "showBeforeProduct": "currentConditions", // which product to show the message before. options are the same as the products array above.
            "showAfterProduct": null, // which product to show the message after. options are the same as the products array above. if null, it will just show the message before the specified product and then continue with the normal ticker content.
            "scroll": true, // whether or not to scroll the message across the ticker. if false, it will just show the message in place of the normal ticker content for 15 seconds.
            "displayInterval": 2 // show this message every x cycles of the city ticker. so if you have 3 products in the ticker and this message is set to show before dayOne, and the displayInterval is set to 2, then it will show this message before dayOne every 2 cycles of the ticker. so it would show before dayOne on the first cycle, then not show on the second cycle, then show again on the third cycle, and so on.
          },
          {
            "messageHeader": "CABLE CONTRIBUTES TO LIFE...",
            "messageBody": "By paying your cable bill each month, you support our programming. Thank you!",
            "showBeforeProduct": null, // which product to show the message before. options are the same as the products array above.
            "showAfterProduct": "dayTwo", // which product to show the message after. options are the same as the products array above. if null, it will just show the message before the specified product and then continue with the normal ticker content.
            "scroll": true, // whether or not to scroll the message across the ticker. if false, it will just show the message in place of the normal ticker content for 15 seconds.
            "displayInterval": 2 // show this message every x cycles of the city ticker. so if you have 3 products in the ticker and this message is set to show before dayOne, and the displayInterval is set to 2, then it will show this message before dayOne every 2 cycles of the ticker. so it would show before dayOne on the first cycle, then not show on the second cycle, then show again on the third cycle, and so on.
          },
          {
            "messageHeader": "Mist Live",
            "messageBody": "TeleWeather TV is available exclusively on our partner's streaming platform, Mist Live! Visit www.mistlive.tv for more information.",
            "showBeforeProduct": null,
            "showAfterProduct": "dayOne",
            "scroll": true,
            "displayInterval": 4
          },
          {
            "messageHeader": "Toll-free Weather Service",
            "messageBody": "Did you know that we also operate a toll-free, dial-in weather service? Call +1 (833)-435-3397 for quick and easy access to official forecasts, conditions, and alerts. Visit www.teleweather.ca for more information.",
            "showBeforeProduct": null,
            "showAfterProduct": "dayTwo",
            "scroll": true,
            "displayInterval": 3
          }
        ]
      },
      
      "topbarStyle": "domestic", // domestic or weatherscan.
      "videoType": "auto", // sets the aspect ratio. auto picks vga, ntsc, tablet or hdtv by window shape, never pal.
      "systemTimeZone": "America/Regina", // tz_database. https://en.wikipedia.org/wiki/List_of_tz_database_time_zones
      "tickerContent": "", // empty = hides scroll. add any text to it to show a crawl on the LDL.
    "overrideBackgroundImage": "", // skips the background rotation and uses the URL provided.
    "backgroundSource": "local", // set to local to use the locally stored default backgrounds, set value to online to use the Bing background api thing, and set to url to use a background URL.
    "verboseLogging": true, // enables or disables console.log
    "refreshInterval": 120 // how often to refresh the browser tab, in minutes.
  }
  
export const locationConfig = {
  mainBlockPlaylist: [ // this determines the order of playlists to show on the main block (large block covering most of the screen). it will cycle through each playlist in order, showing the location(s) specified by the index for 12 seconds before moving on to the next one. if a playlist has fewer locations than the specified index, it will loop back to the beginning of that playlist.
    { playlist: "bumper", bumperId: "stationID", index: 0 }, // station ID graphic indicates a new cycle of the program.
    { playlist: "primary", index: 0 }, // plays the first primary location found in localLocations
    { playlist: "secondary", index: 0 }, // plays the first set of secondary locations
    //  { playlist: "primary", index: 1 }, // plays the second primary location found in localLocations, if it exists. if not, ignores and moves on to the next item in the playlist.
    //  { playlist: "secondary", index: 1 }, // plays the second set of secondary locations, if it exists. if not, ignores and moves on to the next item in the playlist.
    { playlist: "bumper", bumperId: "nationalBumper", index: 0 }, // put our bumper graphic to open our national segment.
    { playlist: "national", regionId: "Pacific", index: 0 }, // plays the national playlist for the pacific location set as defined in nationalLocations.
    { playlist: "national", regionId: "Prairies", index: 0 },
    { playlist: "national", regionId: "Central", index: 0 },
    { playlist: "national", regionId: "Atlantic", index: 0 },
    { playlist: "bumper", bumperId: "USARegionalBumper", index: 0 }, // put our bumper graphic to open our US national segment.
    { playlist: "national", regionId: "Northeast", index: 0 }, // plays the national playlist for the northeast location set as defined in usaLocations.
    { playlist: "national", regionId: "Midwest", index: 0 },
    { playlist: "national", regionId: "South", index: 0 },
    { playlist: "national", regionId: "West", index: 0 },
  ],

  localLocations: [
    { 
      playlist: "primary", // a primary location of index 0 would be our main service location.
      index: 0,
      locations: [
        { name: "Saskatoon, SK, Canada", displayName: "Saskatoon, SK" }
      ]
    },
    {
      playlist: "secondary", // a secondary location of index 0 would be the first set of secondary locations. these are meant to be used for other important locations in your area, such as nearby cities, or cities where you have clients.
      index: 0,
      locations: [ // saskatoon area
        { name: "Prince Albert, SK, Canada", displayName: "Prince Albert" },
        { name: "North Battleford, SK, Canada", displayName: "North Battleford" },
        { name: "Outlook, SK, Canada", displayName: "Outlook" },
        { name: "Rosetown, SK, Canada", displayName: "Rosetown" },
        { name: "Melfort, SK, Canada", displayName: "Melfort" },
        { name: "Lloydminster, AB, Canada", displayName: "Lloydminster" },
      ]
    }


  ],

  ldlLocations: [ // unlike main, the LDL is a very simple endeavor.
    "Saskatoon, SK",
    "Outlook, SK",
    "Rosetown, SK",
    "Melfort, SK",
    "North Battleford, SK",
    "Lloydminster, AB",
    "Regina, SK"
  ],

  cityTickerLocations: {
    "categories": {
      "CENTRAL SASKATCHEWAN": [
        "Saskatoon, SK",
        "Prince Albert, SK",
        "Lloydminster, AB",
        "North Battleford, SK",
        "Humboldt, SK",
        "Melfort, SK",
        "Wadena, SK",
        "Watrous, SK",
        "Wynyard, SK",
        "Porcupine Plain, SK",
        "Tisdale, SK",
        "Kerrobert, SK",
        "Rosetown, SK",
        "Outlook, SK",
      ],
      "SOUTHERN SASKATCHEWAN": [
        "Regina, SK",
        "Moose Jaw, SK",
        "Weyburn, SK",
        "Estevan, SK",
        "Swift Current, SK",
        "Moosomin, SK",
        "Assiniboia, SK",
        "Maple Creek, SK",
        "Yorkton, SK",
        "Melville, SK",
        "Fort Qu'Appelle, SK",
        "Gravelbourg, SK",
      ]
    },
  },

  highwayRoutes: {
    "local": [
      {
        "name": "Saskatchewan Highway 11",
        "knownAs": "Louis Riel Trail",
        "orientation": "northSouth",
        "majorCities": ["Regina, SK", "Saskatoon, SK", "Prince Albert, SK"],
        "serviceLocales": ["",],
      },
      {
        "name": "Saskatchewan Highway 16",
        "knownAs": "Trans-Canada Yellowhead Highway",
        "orientation": "westEast",
        "majorCities": ["Lloydminster, SK", "North Battleford, SK", "Saskatoon, SK", "Yorkton"],
        "serviceLocales": ["",],
      },
      {
        "name": "Saskatchewan Highway 11",
        "knownAs": "Louis Riel Trail",
        "orientation": "northSouth",
        "majorCities": ["Regina, SK", "Saskatoon, SK", "Prince Albert, SK"],
        "serviceLocales": ["",],
      },
    ],
  },

  nationalLocations: { // 12 cities each. sort by province, then by population. these are used for the national weather slides showed on main.
    "regions": {
      "Pacific": {
      "mapCenter": [50.5000, -124.0000], 
      "zoomLevel": 5,
        "timezone": "America/Vancouver",
        "locations": [
          "Vancouver, BC",
          "Victoria, BC",
          "Kelowna, BC",
          "Prince George, BC",
          "Nanaimo, BC",
          "Abbotsford, BC",
          "Kamloops, BC",
          "Surrey, BC",
          "Burnaby, BC",
          "Richmond, BC",
          "Langley, BC",
          "Delta, BC"
        ]
      },
      "Prairies": {
        "mapCenter": [55.0000, -106.0000],
        "zoomLevel": 4,
        "timezone": "America/Regina",
        "locations": [
          "Calgary, AB",
          "Edmonton, AB",
          "Red Deer, AB",
          "Lethbridge, AB",
          "Medicine Hat, AB",
          "Saskatoon, SK",
          "Regina, SK",
          "Moose Jaw, SK",
          "Swift Current, SK",
          "Winnipeg, MB",
          "Brandon, MB",
          "Thompson, MB"
        ]
      },
      "Central": {
        "mapCenter": [46.5000, -78.5000],
        "zoomLevel": 4,
        "timezone": "America/Toronto",
        "locations": [
          "Toronto, ON",
          "Ottawa, ON",
          "Mississauga, ON",
          "Brampton, ON",
          "Thunder Bay, ON",
          "Timmins, ON",
          "Sudbury, ON",
          "Montreal, QC",
          "Quebec City, QC",
          "Laval, QC",
          "Gatineau, QC",
          "Longueuil, QC"
        ]
      },
      "Atlantic": {
        "mapCenter": [46.8000, -60.5000],
        "zoomLevel": 5,
        "timezone": "America/Halifax",
        "locations": [
          "Halifax, NS",
          "St. John's, NL",
          "Moncton, NB",
          "Fredericton, NB",
          "Saint John, NB",
          "Charlottetown, PE",
          "Sydney, NS",
          "Corner Brook, NL",
          "Bridgetown, NS",
          "Mount Pearl, NL",
          "Dartmouth, NS",
          "Truro, NS"
        ]
      }
    }
  },

  "usaLocations": { // same thing but for the US. 12 cities per region, sorted by population. also sorted by census bureau regions (northeast, midwest, south, and west).
    "regions": {
      "Northeast": {
        "mapCenter": [41.8000, -74.5000],
        "zoomLevel": 6,
        "timezone": "America/New_York",
        "locations": [
          "New York, NY",
          "Boston, MA",
          "Philadelphia, PA",
          "Pittsburgh, PA",
          "Buffalo, NY",
          "Rochester, NY",
          "Albany, NY",
          "Providence, RI",
          "Hartford, CT",
          "Worcester, MA",
          "Springfield, MA",
          "Bridgeport, CT"
        ]
      },
      "Midwest": {
        "mapCenter": [41.5000, -90.5000],
        "zoomLevel": 5,
        "timezone": "America/Chicago",
        "locations": [
          "Chicago, IL",
          "Indianapolis, IN",
          "Columbus, OH",
          "Detroit, MI",
          "Milwaukee, WI",
          "Kansas City, MO",
          "Omaha, NE",
          "Minneapolis, MN",
          "Cleveland, OH",
          "St. Louis, MO",
          "Cincinnati, OH",
          "Madison, WI"
        ]
      },
      "South": {
        "mapCenter": [33.5000, -89.0000],
        "zoomLevel": 4,
        "timezone": "America/Chicago",
        "locations": [
          "Houston, TX",
          "San Antonio, TX",
          "Dallas, TX",
          "Austin, TX",
          "Jacksonville, FL",
          "Fort Worth, TX",
          "Charlotte, NC",
          "El Paso, TX",
          "Nashville, TN",
          "Memphis, TN",
          "Oklahoma City, OK",
          "Louisville, KY"
        ]
      },
      "West": {
        "mapCenter": [39.5000, -114.0000],
        "zoomLevel": 4,
        "timezone": "America/Los_Angeles",
        "locations": [
          "Los Angeles, CA",
          "San Diego, CA",
          "San Jose, CA",
          "San Francisco, CA",
          "Phoenix, AZ",
          "Seattle, WA",
          "Denver, CO",
          "Portland, OR",
          "Las Vegas, NV",
          "Tucson, AZ",
          "Albuquerque, NM",
          "Fresno, CA"
        ]
      }
    }
  }
};

export const serverConfig = {
  "units": "m", // m for metric, e for imperial, h for hybrid, and s for metric SI
  "dataProvider": "", // "twc" (weather.com, needs TWC_API_KEY), "openmeteo" (free, no key, but no alerts), or "" to use twc when a key is set and openmeteo otherwise.
  "webPort": 3000,
  "cacheValidTime": 720, //in seconds
  "musicLoudness": "ebu-r128", // loudness the music is normalised to: "ebu-r128" (-23 LUFS, -1 dBTP), "atsc-a85" (-24 LKFS, -2 dBTP), "streaming" (-14 LUFS, -1 dBTP), or "off". Needs ffmpeg in PATH.
  "alertPollIntervalNormal": 30, // in minutes
  "alertPollIntervalSevere": 12, // in minutes, how often to poll for severe weather alerts when there is an active severe alert in the area.
}

export const displayUnits = {
  "e": {
    endingTemp: "°F",
    endingWind: "mph",
    endingDistance: "mi",
    endingMeasurement: "in",
    endingCeiling: "ft",
    endingPressure: "hg",
    endingSnow: "in",
    endingRain: "in"
  },
  "m": {
    endingTemp: "°C",
    endingWind: "km/h",
    endingDistance: "km",
    endingMeasurement: "mm",
    endingCeiling: "m",
    endingPressure: "mb",
    endingSnow: "cm",
    endingRain: "mm"
  },
  "s": {
    endingTemp: "°C",
    endingWind: "m/s",
    endingDistance: "m",
    endingMeasurement: "mm",
    endingCeiling: "ft",
    endingPressure: "mb",
    endingSnow: "cm",
    endingRain: "mm"
  },
  "h": {
    endingTemp: "°C",
    endingWind: "mph",
    endingDistance: "mi",
    endingMeasurement: "mm",
    endingCeiling: "ft",
    endingPressure: "mb",
    endingSnow: "cm",
    endingRain: "mm"
  }
}

export const bumperBackgroundsRandom = {
  "national": [
    {
      name: "Del Rosa Intersection",
      subtitle: "Manila, Philippines",
      author: "raii/SSPWXR",
      url: "/images/national_bg_images/3.webp"
    },
    {
      name: "SaskTel Corporate Office",
      subtitle: "Saskatoon, SK",
      author: "raii/SSPWXR",
      url: "/images/national_bg_images/4.webp"
    },
    {
      name: "Old City Hall",
      subtitle: "Toronto, ON",
      author: "Ali Cuhadaroglu, Pexels",
      url: "/images/national_bg_images/probably_toronto.webp"
    },
    {
      name: "Some Valley in Alberta",
      subtitle: "Banff, AB",
      author: "Ryutaro Tsukata, Pexels",
      url: "/images/national_bg_images/albernta.webp"
    },
    {
      name: "Random grain elevator in Saskatchewan",
      subtitle: "Saskatchewan, Canada",
      author: "Bryan Smith, Pexels",
      url: "/images/national_bg_images/oldfarmerthingymajig.webp"
    },
    {
      name: "Sunset over South Saskatchewan River",
      subtitle: "Outlook, SK",
      author: "raii/SSPWXR",
      url: "/images/national_bg_images/outlook_sunset_bridge.webp"
    },
    {
      name: "Downtown Edmonton",
      subtitle: "Edmonton, AB",
      author: "raii/SSPWXR",
      url: "/images/national_bg_images/downtn_edmonton.webp"
    },
    {
      name: "Fisherman's Wharf",
      subtitle: "Victoria, BC",
      author: "raii/SSPWXR",
      url: "/images/national_bg_images/vic_harbour1.webp"
    },
    {
      name: "Victoria Harbour",
      subtitle: "Victoria, BC",
      author: "raii/SSPWXR",
      url: "/images/national_bg_images/vic_harbour2.webp"
    }
  ],
  "stationId": [ // clips for the station ID, one picked at random each time (never the same twice in a row). they loop if shorter than the slide.
    "/videos/stationId/bird.webm",
    "/videos/stationId/city.webm",
    "/videos/stationId/clouds.webm",
    "/videos/stationId/falls.webm",
    "/videos/stationId/forest.webm",
    "/videos/stationId/frozen.webm",
    "/videos/stationId/marina.webm",
    "/videos/stationId/pollution.webm",
    "/videos/stationId/prarie.webm",
    "/videos/stationId/tronto.webm",
    "/videos/stationId/waterbird.webm",
    "/videos/stationId/waterywheat.webm",
    "/videos/stationId/wheat.webm",
    "/videos/stationId/zachnettv_lol.webm",
  ],
  "local": [],
  "special": []
}

export const stationIdBlurbs = {
  "openers": [ // shown above the network logo on the station ID, one picked at random each time.
    "Keep up with the weather on",
    "Don't touch that dial, or I'll touch you first; live on",
    "Didn't you see the news today?", // IM FLAVORING MY FOLEY
    "Good morning! Afternoon! Or wherever you are.",
    "didy foid 😂✌️",
    "Love is always love",
    "Better than Weatherscan, because unlike Weatherscaan, TeleWeather TV is not discontinued.",
    "npm install opsec",
    "Here is your weather my"
  ],
  "openersSevere": [
    "Stay safe, stay on",
    "For more information, stay on"
  ],
}

export const weatherIcons = {
  "0": ["tornado.svg", "tornado.svg", "tornado.avif"],
  "1": ["hurricane.svg", "hurricane.svg", null],
  "2": ["hurricane.svg", "hurricane.svg", null],
  "3": ["thunderstorms-day-extreme-rain.svg", "thunderstorms-night-extreme-rain.svg", "storm.avif"],
  "4": ["thunderstorms-day.svg", "thunderstorms-night.svg", "strongTstm1.avif"],
  "5": ["overcast-day-sleet.svg", "overcast-night-sleet.svg", "sleetDay1.avif"],
  "6": ["overcast-day-sleet.svg", "overcast-night-sleet.svg", "sleetDay1.avif"],
  "7": ["overcast-day-sleet.svg", "overcast-night-sleet.svg", "sleetDay1.avif"],
  "8": ["overcast-day-sleet.svg", "overcast-night-sleet.svg", "sleetDay1.avif"],
  "9": ["drizzle.svg", "drizzle.svg", "rain1.avif"],
  "10": ["overcast-day-sleet.svg", "overcast-night-sleet.svg", "sleetDay1.avif"],
  "11": ["overcast-day-rain.svg", "overcast-night-rain.svg", "rainDay1.avif"],
  "12": ["overcast-day-rain.svg", "overcast-night-rain.svg", "rain.avif"],
  "13": ["overcast-day-snow.svg", "overcast-night-snow.svg", "snowDay1.avif"],
  "14": ["overcast-day-snow.svg", "overcast-night-snow.svg", "snowDay2.avif"],
  "15": ["extreme-day-snow.svg", "extreme-night-snow.svg", "snowstorm.avif"],
  "16": ["overcast-day-snow.svg", "overcast-night-snow.svg", "snow.avif"],
  "17": ["extreme-day-hail.svg", "extreme-night-hail.svg", null],
  "18": ["overcast-day-sleet.svg", "overcast-night-sleet.svg", "sleetDay1.avif"],
  "19": ["dust-wind.svg", "dust-wind.svg", null],
  "20": ["overcast-day-fog.svg", "overcast-night-fog.svg", "fog.avif"],
  "21": ["overcast-day-mist.svg", "overcast-night-mist.svg", "foggyDay1.avif"],
  "22": ["overcast-day-smoke.svg", "overcast-night-smoke.svg", null],
  "23": ["wind.svg", "wind.svg", "windyDay1.avif"],
  "24": ["wind.svg", "wind.svg", "windyDay2.avif"],
  "25": ["thermometer-colder.svg", "thermometer-colder.svg", "coldDay1.avif"],
  "26": ["cloudy.svg", "cloudy.svg", "cloudy.avif"],
  "27": ["overcast-night.svg", "overcast-night.svg", "mostlyCloudyNight1.avif"],
  "28": ["overcast-day.svg", "overcast-day.svg", "mostlyCloudyDay1.avif"],
  "29": ["partly-cloudy-night.svg", "partly-cloudy-night.svg", "partlyCloudyNight1.avif"],
  "30": ["partly-cloudy-day.svg", "partly-cloudy-day.svg", "partlyCloudyDay1.avif"],
  "31": ["clear-night.svg", "clear-night.svg", "clearNight1.avif"],
  "32": ["clear-day.svg", "clear-day.svg", "sunny.avif"],
  "33": ["clear-night.svg", "clear-night.svg", "clearNight1.avif"],
  "34": ["clear-day.svg", "clear-day.svg", "clearWinterDay1.avif"],
  "35": ["extreme-hail.svg", "extreme-night-hail.svg", null],
  "36": ["thermometer-sun.svg", "thermometer-sun.svg", "strongTstmNight1.avif"],
  "37": ["thunderstorms-day.svg", "thunderstorms-day.svg", "strongTstm1.avif"],
  "38": ["thunderstorms-day.svg", "thunderstorms-night.svg", "strongTstmNight1.avif"],
  "39": ["overcast-day-rain.svg", "overcast-day-rain.svg", "rainDay1.avif"],
  "40": ["extreme-day-rain.svg", "extreme-night-rain.svg", "rainDay1.avif"],
  "41": ["snowflake.svg", "snowflake.svg", "snowDay1.avif"],
  "42": ["extreme-day-snow.svg", "extreme-night-snow.svg", "snowstorm.avif"],
  "43": ["extreme-day-snow.svg", "extreme-night-snow.svg", "snowstorm.avif"],
  "44": ["not-available.svg", "not-available.svg", null],
  "45": ["partly-cloudy-night-rain.svg", "partly-cloudy-night-rain.svg", "rainNight1.avif"],
  "46": ["partly-cloudy-night-sleet.svg", "partly-cloudy-night-sleet.svg", "sleetDay1.avif"],
  "47": ["thunderstorms-night.svg", "thunderstorms-night.svg", "strongTstmNight1.avif"]
};


export const holidayMapping = {
    "01-01": { name: "New Year's Day", color0: "#ffffff", color1: "#000000", icon: "", banner: "" },
    "01-18": { name: "MLK Day", color0: "#d9a10c", color1: "#d9a10c", icon: "", banner: "" },
    "02-02": { name: "Groundhog Day", color0: "#611579", color1: "#611579", icon: "", banner: "" },
    "02-14": { name: "Valentine's Day", color0: "#dd1b89", color1: "#dd1b89", icon: "", banner: "" },
    "03-13": { name: "Spring Clock Change", color0: "#6bbc79", color1: "#6bbc79", icon: "", banner: "" },
    "03-17": { name: "St. Patrick's Day", color0: "#05860b", color1: "#05860b", icon: "", banner: "" },
    "03-20": { name: "First Day of Spring", color0: "#c881d1", color1: "#c881d1", icon: "", banner: "" },
    "03-27": { name: "Easter", color0: "#e875c3", color1: "#e875c3", icon: "", banner: "" },
    "04-01": { name: "April Fools' Day", color0: "#ffff66", color1: "#ffffff", icon: "", banner: "" },
    "04-22": { name: "Earth Day", color0: "#006400", color1: "#006400", icon: "", banner: "" },
    "04-29": { name: "Arbor Day", color0: "#406732", color1: "#406732", icon: "", banner: "" },
    "05-08": { name: "Mother's Day", color0: "#f88fa3", color1: "#f88fa3", icon: "", banner: "" },
    "05-30": { name: "Memorial Day", color0: "#174ed5", color1: "#174ed5", icon: "", banner: "" },
    "06-19": { name: "Father's Day", color0: "#5c820b", color1: "#5c820b", icon: "", banner: "" },
    "06-20": { name: "First Day of Summer", color0: "#e87106", color1: "#e87106", icon: "", banner: "" },
    "07-01": { name: "Canada Day", color0: "#ff0000", color1: "#ffffff", icon: "", banner: "" },
    "07-04": { name: "Independence Day (US)", color0: "#de2a16", color1: "#de2a16", icon: "", banner: "" },
    "09-05": { name: "Labor Day", color0: "#1c3258", color1: "#a52d30", icon: "", banner: "" },
    "09-10": { name: "Kirkaversary (US)", color0: "#a74101", color1: "#a74101", icon: "", banner: "" },
    "09-22": { name: "First Day of Fall", color0: "#a74101", color1: "#a74101", icon: "", banner: "" },
    "10-13": { name: "Thanksgiving (Canada)", color0: "#b85423", color1: "#b85423", icon: "", banner: "" },
    "10-31": { name: "Halloween", color0: "#d79f00", color1: "#d79f00", icon: "", banner: "" },
    "11-06": { name: "Fall Clock Change", color0: "#b3ad00", color1: "#b3ad00", icon: "", banner: "" },
    "11-11": { name: "Remembrance Day (CA) / Veterans Day (US)", color0: "#8a3030", color1: "#8a3032", icon: "", banner: "" },
    "11-23": { name: "Thanksgiving (US)", color0: "#ff9933", color1: "#663300", icon: "", banner: "" },
    "12-04": { name: "First Day of Hanukkah", color0: "#dead39", color1: "#dead39", icon: "", banner: "" },
    "12-21": { name: "First Day of Winter", color0: "#0e105d", color1: "#0e105d", icon: "", banner: "" },
    "12-24": { name: "Christmas Eve", color0: "#be312a", color1: "#be312a", icon: "", banner: "" },
    "12-25": { name: "Christmas Day", color0: "#008000", color1: "#ff0000", icon: "", banner: "" },
    "12-31": { name: "New Year's Eve", color0: "#d4aa45", color1: "#d4aa45", icon: "", banner: "" }
}

export const versionID = '26.12.07';
