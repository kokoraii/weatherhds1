#!/usr/bin/env python3
"""Builds public/audio/AudioConfig/Allen/: Cantore-format audio mapping XMLs for the Allen vocal set.

The Cantore tables map forecast audio codes (keys) to clip files. Allen comes from the IntelliStar
domestic-1.2 era, whose TextForecast.prod / NWSHeadlines.prod build clip paths straight from those
codes, so most of Allen's files *are* the codes. This keeps Cantore's key space, translates each
value to Allen's naming and folder layout, and drops (and reports) entries with no Allen clip.

usage: build_allen_audio_config.py
"""

import os
import re
import xml.etree.ElementTree as ET

ROOT = os.path.join(os.path.dirname(__file__), "..", "public", "audio")
CANTORE = os.path.join(ROOT, "AudioConfig", "Cantore")
VOICE = os.path.join(ROOT, "vocalLocal", "Allen")
OUTPUT = os.path.join(ROOT, "AudioConfig", "Allen")
DIR_PREFIX = "domestic/vocalLocal/Allen"

# Cantore folder -> Allen folder, where Allen's layout differs.
FOLDERS = {
    "Wx_Phrases_POP": "Wx_Phrases_Precip",
    "Wx_Phrases_RateOp": "Wx_Phrases_Precip",
    "Wx_Phrases_Accumulation": "Wx_Phrases_Precip",
    "Wind_Misc": "Winds_Misc",
    "Headline_Event_Phrases": "Headline_Event",
    "Default_Phrases_Now": "Intros_Curr_Cond",
}

# Cantore clip -> Allen clip for the same phrase.
RENAMES = {
    "HIGH_01.wav": "HIGH_0.wav",
    "LOW_01.wav": "LOW_0.wav",
    "Inc_100.wav": "Inc_Over_100.wav",
    "And_Inc_100.wav": "And_Inc_Over_100.wav",
    "Dim_5.wav": "Dim_Below_5.wav",
    "And_Dim_5.wav": "And_Dim_Below_5.wav",
    "OVERNIGHT1.wav": "OVERNIGHT.wav",
}

# Headline key -> Allen product-code clip (Headline_Event/<code>.wav). Joined from each key's
# VTEC code (Cantore value, e.g. FG_Y), its NWS name, and the product headlines in domestic-1.2's
# util/defaultBulletinInfo.py. Keys with no Allen product (tropical, marine, avalanche...) are absent.
HEADLINES = {
    "003": "NPW064",  # Inland Hurricane Warning
    "004": "SLS001",  # Tornado Watch
    "010": "NPW067",  # Inland Tropical Storm Warning
    "013": "WSW022",  # Blizzard Warning
    "014": "WSW025",  # Ice Storm Warning
    "015": "WSW005",  # Winter Storm Warning
    "016": "NPW014",  # High Wind Warning
    "017": "WSW028",  # Lake Effect Snow Warning
    "018": "WSW056",  # Freezing Rain Advisory
    "019": "CFW005",  # Coastal Flood Warning
    "020": "LSH005",  # Lakeshore Flood Warning
    "021": "WSW018",  # Winter Weather Advisory
    "023": "WSW031",  # Lake Effect Snow Advisory
    "024": "WSW050",  # Blizzard Watch
    "025": "WSW006",  # Winter Storm Watch
    "026": "FFS008",  # Flash Flood Watch (only an "update" clip exists)
    "027": "FFS009",  # Flood Watch (only an "update" clip exists)
    "028": "FLS007",  # Flood Advisory
    "029": "NPW013",  # High Wind Watch
    "030": "WSW047",  # Lake Effect Snow Watch
    "033": "CFW006",  # Coastal Flood Watch
    "034": "NPW088",  # Freezing Fog Advisory
    "035": "NPW005",  # Dense Fog Advisory
    "036": "NPW085",  # Dense Smoke Advisory
    "037": "NPW046",  # Extreme Cold Warning (recorded as "Excessive Cold")
    "038": "NPW035",  # Excessive Heat Warning
    "040": "NPW020",  # Freeze Warning
    "041": "NPW036",  # Heat Advisory
    "042": "WSW071",  # Wind Chill Advisory
    "043": "NPW027",  # Frost Advisory
    "044": "NPW049",  # Extreme Cold Watch (recorded as "Excessive Cold")
    "045": "NPW052",  # Excessive Heat Watch
    "047": "NPW070",  # Dust Storm Warning
    "048": "NPW015",  # Wind Advisory
    "050": "NPW073",  # Air Stagnation Advisory
    "051": "WSW065",  # Wind Chill Warning
    "052": "NPW055",  # Freeze Watch
    "053": "WSW068",  # Wind Chill Watch
    "055": "NPW076",  # Ashfall Advisory
    "056": "NPW079",  # Blowing Dust Advisory
    "057": "NPW091",  # Lake Wind Advisory
    "067": "NPW005",  # Marine Dense Fog Advisory
    "068": "NPW085",  # Marine Dense Smoke Advisory
    "075": "NPW076",  # Ashfall Advisory (volcano)
}

# Intro records Cantore's AudioIntroConfig lacks, for the slides the intellistar2 vocal local service
# narrates: record name -> (Allen folder, clip prefix), as domestic-1.2's DopplerRadarMap.prod and
# 7DayForecast.prod pick them.
EXTRA_INTROS = {
    "LocalRadar": ("Default_Phrases_Local_Radar", "LRADAR_DEFAULT"),
    "ExtendedForecast": ("Default_Phrases_7Day_Fcast", "7DAY_DEFAULT"),
}

# Allen-only codes worth adding: tables where an Allen file name is the code itself (optionally
# behind a fixed prefix letter), so every Allen clip is a valid entry even if Cantore lacks the key.
IDENTITY = {
    "Wx_Phrases_Longform.xml": "",
    "Wx_Phrases_Qualifiers.xml": "",
    "Wx_Phrases_Accumulation.xml": "A",
    "Wx_Phrases_POP.xml": "P",
    "Wx_Phrases_RateOP.xml": "R",
}


def read_xml(path):
    with open(path, encoding="utf-8-sig") as f:
        return ET.fromstring(f.read())


def allen_candidates(mapping, key, value):
    """Allen clip names for one Cantore entry, best first; the first one Allen has wins."""
    if mapping == "Wx_Phrases_Shortcast.xml":
        return [key[:4] + ".wav"]  # TextForecast.prod plays Wx_Phrases_Shortcast/<code[0:4]>
    if mapping == "Wx_Phrases_Longform.xml":
        # Allen's N###### clips are byte-identical to the ones Cantore numbers H###### (1027 of 1065
        # checked), so they cover codes Allen has no <code>.wav for.
        return [key + ".wav", "N" + value[1:]]
    if mapping == "Headline_Event_Phrases.xml":
        return [HEADLINES[key] + ".wav"] if key in HEADLINES else []
    return [RENAMES.get(value, value)]


def write_xml(path, root_tag, children):
    root = ET.Element(root_tag)
    root.extend(children)
    ET.indent(root, "  ")
    ET.ElementTree(root).write(path, encoding="utf-8", xml_declaration=False)


def build_mapping(mapping, folder):
    """Writes one Allen mapping table; returns (written, dropped keys)."""
    have = set(os.listdir(os.path.join(VOICE, folder)))
    entries = {}
    dropped = []
    for e in read_xml(os.path.join(CANTORE, mapping)):
        key = e.get("key")
        value = next((c for c in allen_candidates(mapping, key, e.get("value")) if c in have), None)
        if value:
            entries[key] = value
        else:
            dropped.append(key)
    if mapping in IDENTITY:
        prefix = IDENTITY[mapping]
        for f in have:
            m = re.fullmatch(re.escape(prefix) + r"(\d+)\.wav", f)
            if m:
                entries.setdefault(m.group(1), f)
                if m.group(1) in dropped:
                    dropped.remove(m.group(1))
    children = [ET.Element("Entry", key=k, value=v) for k, v in entries.items()]
    write_xml(os.path.join(OUTPUT, mapping), "AudioMappingTable", children)
    return len(entries), dropped


def allen_folder(cantore_dir):
    name = cantore_dir.rsplit("/", 1)[-1]
    return FOLDERS.get(name, name)


def main():
    os.makedirs(OUTPUT, exist_ok=True)
    mapping_files = {f for f in os.listdir(CANTORE) if f not in ("AudioClipConfig.xml", "AudioIntroConfig.xml")}
    # Case-insensitive lookup: AudioClipConfig names "Wx_Phrases_RateOp.xml" for Wx_Phrases_RateOP.xml.
    by_lower = {f.lower(): f for f in mapping_files}

    clip_entries, folders = [], {}
    for e in read_xml(os.path.join(CANTORE, "AudioClipConfig.xml")):
        mapping, folder = by_lower[e.get("mapping").lower()], allen_folder(e.get("dir"))
        folders[mapping] = folder
        clip_entries.append(ET.Element("Entry", primary=e.get("primary"), secondary=e.get("secondary"),
                                       dir=f"{DIR_PREFIX}/{folder}", mapping=mapping))
    write_xml(os.path.join(OUTPUT, "AudioClipConfig.xml"), "AudioClipConfig", clip_entries)

    # Tables AudioClipConfig doesn't reference (Wind_Dir3, Wind_Speed) keep their Cantore folder name.
    for mapping in sorted(mapping_files):
        folder = folders.get(mapping, mapping[:-4])
        written, dropped = build_mapping(mapping, folder)
        note = f", dropped {len(dropped)}: {' '.join(dropped[:12])}{' ...' if len(dropped) > 12 else ''}" if dropped else ""
        print(f"{mapping}: {written} entries -> {folder}{note}")

    intro = read_xml(os.path.join(CANTORE, "AudioIntroConfig.xml"))
    for path in intro.iter("clipPath"):
        *_, folder, clip = path.text.strip().split("/")
        folder = allen_folder(folder)
        if not os.path.exists(os.path.join(VOICE, folder, clip)):
            raise SystemExit(f"AudioIntroConfig: Allen has no {folder}/{clip}")
        path.text = f"{DIR_PREFIX}/{folder}/{clip}"
    records = list(intro)
    for name, (folder, prefix) in EXTRA_INTROS.items():
        record = ET.Element(name)
        for clip in sorted(f for f in os.listdir(os.path.join(VOICE, folder)) if f.startswith(prefix)):
            entry = ET.SubElement(record, "intro")
            ET.SubElement(entry, "code").text = clip[:-4]
            ET.SubElement(entry, "clipPath").text = f"{DIR_PREFIX}/{folder}/{clip}"
        records.append(record)
    write_xml(os.path.join(OUTPUT, "AudioIntroConfig.xml"), "AudioIntroConfig", records)
    print(f"AudioIntroConfig.xml: all intro clips present, plus {', '.join(EXTRA_INTROS)}")


if __name__ == "__main__":
    main()
