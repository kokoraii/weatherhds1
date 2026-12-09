package intellistar2

import (
	"bytes"
	"encoding/xml"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// VoiceSet is one voice's IntelliStar 2 audio configuration, loaded from
// public/audio/AudioConfig/<voice>/: AudioClipConfig.xml's code tables and AudioIntroConfig.xml's
// intro records. Clip paths are relative to public/audio.
type VoiceSet struct {
	tables map[tableID]table
	intros map[string][]introClip // intro record name (CurrentObservations, ...) -> its clips
}

// tableID is an AudioClipConfig entry's code pair, e.g. {"TH", ""} or {"W", "IR"}.
type tableID struct{ primary, secondary string }

// table maps one code family's keys to clip paths.
type table map[string]string

// clip looks up the clip for key in the primary/secondary table.
func (v *VoiceSet) clip(primary, secondary, key string) (string, bool) {
	path, ok := v.tables[tableID{primary, secondary}][key]
	return path, ok
}

type clipConfigXML struct {
	Entries []struct {
		Primary   string `xml:"primary,attr"`
		Secondary string `xml:"secondary,attr"`
		Dir       string `xml:"dir,attr"`
		Mapping   string `xml:"mapping,attr"`
	} `xml:"Entry"`
}

type mappingXML struct {
	Entries []struct {
		Key   string `xml:"key,attr"`
		Value string `xml:"value,attr"`
	} `xml:"Entry"`
}

type introConfigXML struct {
	Records []struct {
		XMLName xml.Name
		Intros  []struct {
			Code     string `xml:"code"`
			ClipPath string `xml:"clipPath"`
		} `xml:"intro"`
	} `xml:",any"`
}

// LoadVoiceSet reads a voice's AudioConfig folder from audioDir (public/audio).
func LoadVoiceSet(audioDir, voice string) (*VoiceSet, error) {
	configDir := filepath.Join(audioDir, "AudioConfig", voice)
	mappingFiles, err := mappingFileNames(configDir)
	if err != nil {
		return nil, err
	}

	var clipConfig clipConfigXML
	if err := readXML(filepath.Join(configDir, "AudioClipConfig.xml"), &clipConfig); err != nil {
		return nil, err
	}
	set := &VoiceSet{tables: map[tableID]table{}, intros: map[string][]introClip{}}
	mappings := map[string]mappingXML{}
	for _, entry := range clipConfig.Entries {
		dir, err := audioRelative(entry.Dir)
		if err != nil {
			return nil, err
		}
		mapping, ok := mappings[entry.Mapping]
		if !ok {
			// Configs name mappings case-insensitively (Cantore's "Wx_Phrases_RateOp.xml" is
			// Wx_Phrases_RateOP.xml on disk), so resolve against the folder's real names.
			fileName, found := mappingFiles[strings.ToLower(entry.Mapping)]
			if !found {
				return nil, fmt.Errorf("intellistar2: %s: AudioClipConfig names missing mapping %s", voice, entry.Mapping)
			}
			if err := readXML(filepath.Join(configDir, fileName), &mapping); err != nil {
				return nil, err
			}
			mappings[entry.Mapping] = mapping
		}
		clips := table{}
		for _, e := range mapping.Entries {
			clips[e.Key] = dir + "/" + e.Value
		}
		set.tables[tableID{entry.Primary, entry.Secondary}] = clips
	}

	var introConfig introConfigXML
	if err := readXML(filepath.Join(configDir, "AudioIntroConfig.xml"), &introConfig); err != nil {
		return nil, err
	}
	for _, record := range introConfig.Records {
		for _, intro := range record.Intros {
			path, err := audioRelative(strings.TrimSpace(intro.ClipPath))
			if err != nil {
				return nil, err
			}
			clip := introClip{path: path, generic: strings.Contains(intro.Code, "DEFAULT")}
			set.intros[record.XMLName.Local] = append(set.intros[record.XMLName.Local], clip)
		}
	}
	return set, nil
}

// audioRelative turns a config path ("domestic/vocalLocal/Allen/Periods2") into one relative to
// public/audio, where the voice folders live.
func audioRelative(configPath string) (string, error) {
	path, ok := strings.CutPrefix(configPath, "domestic/")
	if !ok {
		return "", fmt.Errorf("intellistar2: config path %q is not under domestic/", configPath)
	}
	return path, nil
}

func mappingFileNames(configDir string) (map[string]string, error) {
	entries, err := os.ReadDir(configDir)
	if err != nil {
		return nil, err
	}
	names := map[string]string{}
	for _, entry := range entries {
		names[strings.ToLower(entry.Name())] = entry.Name()
	}
	return names, nil
}

func readXML(path string, into any) error {
	data, err := os.ReadFile(path)
	if err != nil {
		return err
	}
	// Some of the original configs start with a UTF-8 byte order mark.
	if err := xml.Unmarshal(bytes.TrimPrefix(data, []byte("\xef\xbb\xbf")), into); err != nil {
		return fmt.Errorf("intellistar2: %s: %w", path, err)
	}
	return nil
}
