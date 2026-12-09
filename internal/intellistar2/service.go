// Package intellistar2 is the "intellistar2" vocal local service: instead of synthesizing speech, it
// plays a recorded IntelliStar voice set (public/audio/vocalLocal/<voice>), choosing clips from TWC
// vocal keys through that voice's AudioConfig tables and joining them into one WAV per request.
package intellistar2

import (
	"crypto/sha1"
	"encoding/hex"
	"errors"
	"math/rand/v2"
	"os"
	"path/filepath"
	"strings"
	"sync"
)

// ErrInvalidVoice reports a voice name that isn't a plain folder name.
var ErrInvalidVoice = errors.New("intellistar2: invalid voice name")

// RenderRequest asks for one narration: an optional intro record (CurrentObservations,
// DaypartForecast, ...) followed by an optional vocal key's clips. IgnoreImperial drops the
// vocal key's mph and inch phrases.
type RenderRequest struct {
	Voice          string `json:"voice"`
	Intro          string `json:"intro"`
	VocalKey       string `json:"vocalKey"`
	IgnoreImperial bool   `json:"ignoreImperial"`
}

// RenderResponse points at the rendered WAV. URL is empty when nothing resolved to a clip.
// Clips lists the joined clips and Missing the fields (or intro) the voice had no clip for.
type RenderResponse struct {
	URL             string   `json:"url"`
	DurationSeconds float64  `json:"durationSeconds"`
	Clips           []string `json:"clips"`
	Missing         []string `json:"missing"`
}

type Service struct {
	audioDir string // public/audio
	cacheDir string // rendered WAVs, served under baseURL
	baseURL  string

	mu   sync.Mutex
	sets map[string]*VoiceSet
}

// NewService serves voices from publicDir/audio and caches renders in
// workspaceDir/persistentCache/vocalclips/intellistar2 (served at /persistentCache).
func NewService(publicDir, workspaceDir string) *Service {
	return &Service{
		audioDir: filepath.Join(publicDir, "audio"),
		cacheDir: filepath.Join(workspaceDir, "persistentCache", "vocalclips", "intellistar2"),
		baseURL:  "/persistentCache/vocalclips/intellistar2",
		sets:     map[string]*VoiceSet{},
	}
}

// Render resolves a request to clips and returns the joined WAV, rendering it on first use.
func (s *Service) Render(request RenderRequest) (RenderResponse, error) {
	if request.Voice == "" || request.Voice != filepath.Base(request.Voice) || strings.Contains(request.Voice, "..") {
		return RenderResponse{}, ErrInvalidVoice
	}
	set, err := s.voiceSet(request.Voice)
	if err != nil {
		return RenderResponse{}, err
	}

	var clips, missing []string
	keyClips, keyMissing := set.Resolve(request.VocalKey, request.IgnoreImperial)
	if request.Intro != "" {
		if intro, ok := set.Intro(request.Intro, len(keyClips) > 0, rand.IntN); ok {
			clips = append(clips, intro)
		} else {
			missing = append(missing, "intro:"+request.Intro)
		}
	}
	clips = append(clips, keyClips...)
	missing = append(missing, keyMissing...)
	response := RenderResponse{Clips: clips, Missing: missing}
	if len(clips) == 0 {
		return response, nil
	}

	sum := sha1.Sum([]byte(strings.Join(clips, "\n")))
	name := filepath.Join(request.Voice, hex.EncodeToString(sum[:])+".wav")
	outPath := filepath.Join(s.cacheDir, name)
	response.URL = s.baseURL + "/" + filepath.ToSlash(name)

	if format, samples, err := readPCM(outPath); err == nil {
		response.DurationSeconds = seconds(format, len(samples))
		return response, nil
	} else if !errors.Is(err, os.ErrNotExist) {
		return RenderResponse{}, err
	}
	clipPaths := make([]string, len(clips))
	for i, clip := range clips {
		clipPaths[i] = filepath.Join(s.audioDir, filepath.FromSlash(clip))
	}
	response.DurationSeconds, err = joinWAV(outPath, clipPaths)
	return response, err
}

// voiceSet loads a voice's config once; a failed load is retried on the next request.
func (s *Service) voiceSet(voice string) (*VoiceSet, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if set, ok := s.sets[voice]; ok {
		return set, nil
	}
	set, err := LoadVoiceSet(s.audioDir, voice)
	if err != nil {
		return nil, err
	}
	s.sets[voice] = set
	return set, nil
}
