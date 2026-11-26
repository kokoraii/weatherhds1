package intellistar2

import (
	"encoding/binary"
	"errors"
	"fmt"
	"os"
	"path/filepath"
)

// pcmFormat is a WAV fmt chunk; clips can only be joined when theirs match.
type pcmFormat struct {
	AudioFormat   uint16
	Channels      uint16
	SampleRate    uint32
	ByteRate      uint32
	BlockAlign    uint16
	BitsPerSample uint16
}

// readPCM returns a WAV file's format and sample data.
func readPCM(path string) (pcmFormat, []byte, error) {
	data, err := os.ReadFile(path)
	if err != nil {
		return pcmFormat{}, nil, err
	}
	if len(data) < 12 || string(data[0:4]) != "RIFF" || string(data[8:12]) != "WAVE" {
		return pcmFormat{}, nil, fmt.Errorf("intellistar2: %s is not a WAV file", path)
	}
	var format pcmFormat
	haveFormat := false
	for offset := 12; offset+8 <= len(data); {
		id := string(data[offset : offset+4])
		size := int(binary.LittleEndian.Uint32(data[offset+4 : offset+8]))
		start, end := offset+8, offset+8+size
		if end > len(data) {
			return pcmFormat{}, nil, fmt.Errorf("intellistar2: %s: %s chunk runs past the end", path, id)
		}
		switch id {
		case "fmt ":
			if _, err := binary.Decode(data[start:end], binary.LittleEndian, &format); err != nil {
				return pcmFormat{}, nil, fmt.Errorf("intellistar2: %s: %w", path, err)
			}
			haveFormat = true
		case "data":
			if !haveFormat {
				return pcmFormat{}, nil, fmt.Errorf("intellistar2: %s: data before fmt", path)
			}
			return format, data[start:end], nil
		}
		offset = end + size%2
	}
	return pcmFormat{}, nil, fmt.Errorf("intellistar2: %s has no data chunk", path)
}

// joinWAV concatenates PCM clips into one WAV at outPath and returns its length in seconds.
// The clips must share one format.
func joinWAV(outPath string, clipPaths []string) (float64, error) {
	var format pcmFormat
	var samples []byte
	for i, path := range clipPaths {
		clipFormat, clipSamples, err := readPCM(path)
		if err != nil {
			return 0, err
		}
		if i == 0 {
			format = clipFormat
		} else if clipFormat != format {
			return 0, fmt.Errorf("intellistar2: %s is %+v, not %+v like the clips before it", path, clipFormat, format)
		}
		samples = append(samples, clipSamples...)
	}

	header := wavHeader(format, len(samples))
	if err := os.MkdirAll(filepath.Dir(outPath), 0o755); err != nil {
		return 0, err
	}
	// Write then rename, so a request racing this one never serves a half-written file.
	tmp, err := os.CreateTemp(filepath.Dir(outPath), "render-*.tmp")
	if err != nil {
		return 0, err
	}
	_, writeErr := tmp.Write(append(header, samples...))
	closeErr := tmp.Close()
	if writeErr != nil || closeErr != nil {
		os.Remove(tmp.Name())
		return 0, fmt.Errorf("intellistar2: writing %s: %w", outPath, errors.Join(writeErr, closeErr))
	}
	if err := os.Rename(tmp.Name(), outPath); err != nil {
		os.Remove(tmp.Name())
		return 0, err
	}
	return seconds(format, len(samples)), nil
}

// wavHeader is the 44-byte RIFF header for sampleBytes of PCM in format.
func wavHeader(format pcmFormat, sampleBytes int) []byte {
	header := make([]byte, 0, 44)
	header = append(header, "RIFF"...)
	header = binary.LittleEndian.AppendUint32(header, uint32(36+sampleBytes))
	header = append(header, "WAVEfmt "...)
	header = binary.LittleEndian.AppendUint32(header, 16)
	header, _ = binary.Append(header, binary.LittleEndian, format)
	header = append(header, "data"...)
	return binary.LittleEndian.AppendUint32(header, uint32(sampleBytes))
}

func seconds(format pcmFormat, sampleBytes int) float64 {
	return float64(sampleBytes) / float64(format.ByteRate)
}
