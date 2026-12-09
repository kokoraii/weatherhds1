package intellistar2

import (
	"os"
	"path/filepath"
	"slices"
	"testing"
)

// testSet is a small voice set shaped like AudioClipConfig: one table per code pair.
func testSet() *VoiceSet {
	return &VoiceSet{tables: map[tableID]table{
		{"DA", ""}:    {"03": "Periods2/OVERNIGHT.wav"},
		{"X", ""}:     {"3000300022": "Longform/3000300022.wav"},
		{"S", ""}:     {"121041": "Shortcast/1210.wav", "300022": "Shortcast/3000.wav"},
		{"TL", ""}:    {"2": "Lows/LOW_2.wav"},
		{"P", ""}:     {"9101": "Precip/P9101.wav"},
		{"Q", ""}:     {},
		{"W", ""}:     {"9900": "Misc/W9900.wav"},
		{"W", "R"}:    {"05": "AtSpeed/AT_15_25.wav"},
		{"W", "S"}:    {"12": "Shifting/Shift_W.wav"},
		{"W-R", ""}:   {"03": "Dir2/W_ENE.wav"},
		{"W-S-R", ""}: {"08": "Dir1/S_W.wav"},
	}}
}

func TestResolvePlaysFieldsInKeyOrder(t *testing.T) {
	clips, missing := testSet().Resolve("D2:DA03:X3000300022:S300022:TL2:W03R05", false)
	want := []string{"Periods2/OVERNIGHT.wav", "Longform/3000300022.wav", "Lows/LOW_2.wav", "Dir2/W_ENE.wav", "AtSpeed/AT_15_25.wav"}
	if !slices.Equal(clips, want) || len(missing) != 0 {
		t.Fatalf("got %v missing %v, want %v", clips, missing, want)
	}
}

func TestResolveIgnoreImperialSkipsWindAndAccumulation(t *testing.T) {
	clips, missing := testSet().Resolve("D2:DA03:TL2:W03R05:P90101:A6051", true)
	if want := []string{"Periods2/OVERNIGHT.wav", "Lows/LOW_2.wav", "Precip/P9101.wav"}; !slices.Equal(clips, want) || len(missing) != 0 {
		t.Fatalf("got %v missing %v, want %v", clips, missing, want)
	}
}

func TestResolveFallsBackToShortcastAndReportsMissing(t *testing.T) {
	clips, missing := testSet().Resolve("D4:X1210120041:S121041:P90101:Q1016", false)
	if want := []string{"Shortcast/1210.wav", "Precip/P9101.wav"}; !slices.Equal(clips, want) {
		t.Fatalf("clips %v, want %v", clips, want)
	}
	// X is covered by S, so only the qualifier is missing.
	if want := []string{"Q1016"}; !slices.Equal(missing, want) {
		t.Fatalf("missing %v, want %v", missing, want)
	}
}

func TestWindPatternPicksDirectionTable(t *testing.T) {
	set := testSet()
	clips, ok := set.windClips("W08S12R05")
	if want := []string{"Dir1/S_W.wav", "Shifting/Shift_W.wav", "AtSpeed/AT_15_25.wav"}; !ok || !slices.Equal(clips, want) {
		t.Fatalf("got %v %v, want %v", clips, ok, want)
	}
	if clips, ok := set.windClips("W9900"); !ok || clips[0] != "Misc/W9900.wav" {
		t.Fatalf("calm: got %v %v", clips, ok)
	}
	// Increasing winds have no table here, so the whole wind phrase is dropped.
	if _, ok := set.windClips("W03R05IR06"); ok {
		t.Fatal("partial wind phrase should not play")
	}
}

func TestJoinWAVConcatenatesSamples(t *testing.T) {
	dir := t.TempDir()
	format := pcmFormat{AudioFormat: 1, Channels: 1, SampleRate: 8000, ByteRate: 16000, BlockAlign: 2, BitsPerSample: 16}
	first, second := filepath.Join(dir, "a.wav"), filepath.Join(dir, "b.wav")
	writeTestWAV(t, first, format, make([]byte, 16000))
	writeTestWAV(t, second, format, make([]byte, 8000))

	out := filepath.Join(dir, "out", "joined.wav")
	duration, err := joinWAV(out, []string{first, second})
	if err != nil || duration != 1.5 {
		t.Fatalf("duration %v err %v", duration, err)
	}
	gotFormat, samples, err := readPCM(out)
	if err != nil || gotFormat != format || len(samples) != 24000 {
		t.Fatalf("read back %+v %d bytes err %v", gotFormat, len(samples), err)
	}

	other := format
	other.SampleRate, other.ByteRate = 48000, 96000
	writeTestWAV(t, second, other, make([]byte, 96))
	if _, err := joinWAV(out, []string{first, second}); err == nil {
		t.Fatal("mismatched formats should not join")
	}
}

func writeTestWAV(t *testing.T, path string, format pcmFormat, samples []byte) {
	t.Helper()
	if err := os.WriteFile(path, append(wavHeader(format, len(samples)), samples...), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestIntroPicksLeadInBeforeDataAndGenericAlone(t *testing.T) {
	set := &VoiceSet{intros: map[string][]introClip{
		"CurrentObservations": {
			{path: "CC_INTRO1.wav"}, {path: "CC_INTRO2.wav"},
			{path: "CC_DEFAULT1.wav", generic: true}, {path: "CC_DEFAULT2.wav", generic: true},
		},
		"LocalRadar": {{path: "LRADAR_DEFAULT1.wav", generic: true}},
	}}
	seen := func(record string, withData bool) []string {
		var paths []string
		for i := range 4 {
			path, _ := set.Intro(record, withData, func(n int) int { return i % n })
			if !slices.Contains(paths, path) {
				paths = append(paths, path)
			}
		}
		return paths
	}
	if got := seen("CurrentObservations", true); !slices.Equal(got, []string{"CC_INTRO1.wav", "CC_INTRO2.wav"}) {
		t.Errorf("with data: got %v", got)
	}
	if got := seen("CurrentObservations", false); !slices.Equal(got, []string{"CC_DEFAULT1.wav", "CC_DEFAULT2.wav"}) {
		t.Errorf("alone: got %v", got)
	}
	// A record with only generic clips still has an intro when data follows.
	if got := seen("LocalRadar", true); !slices.Equal(got, []string{"LRADAR_DEFAULT1.wav"}) {
		t.Errorf("generic-only record: got %v", got)
	}
}
