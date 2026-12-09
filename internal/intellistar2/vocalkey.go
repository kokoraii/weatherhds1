package intellistar2

import (
	"slices"
	"strings"
)

// Resolve turns a TWC vocal key into the voice's clips in play order, e.g.
//
//	D3:DA12:X2610121032:S731331:TH5:W03R06:P9091:A6021:Q1016
//
// It follows domestic-1.2's TextForecast.prod: fields play in key order, and only one weather
// phrase plays (the longform X, else the shortcast S). Current conditions use the same format
// with OT (temperature) and OX (sky) fields. Fields the voice has no clip for come back in missing;
// unknown field types are skipped. ignoreImperial skips the fields recorded only in imperial units
// (see imperialFields), for metric stations.
func (v *VoiceSet) Resolve(vocalKey string, ignoreImperial bool) (clips, missing []string) {
	weatherPhrase := false
	var missingPhrase string
	for field := range strings.SplitSeq(vocalKey, ":") {
		primary, key := splitField(field)
		if ignoreImperial && imperialFields[primary] {
			continue
		}
		switch primary {
		case "", "D":
			// D<n> is the period's index; the period is spoken from its DA field.
			continue
		case "X", "S":
			if weatherPhrase {
				continue
			}
			if clip, ok := v.clip(primary, "", key); ok {
				clips = append(clips, clip)
				weatherPhrase = true
			} else if missingPhrase == "" {
				missingPhrase = field
			}
			continue
		case "W":
			windClips, ok := v.windClips(field)
			if ok {
				clips = append(clips, windClips...)
			} else {
				missing = append(missing, field)
			}
			continue
		case "P":
			key = popKey(key)
		}
		if clip, ok := v.clip(primary, "", key); ok {
			clips = append(clips, clip)
		} else {
			missing = append(missing, field)
		}
	}
	if !weatherPhrase && missingPhrase != "" {
		missing = append(missing, missingPhrase)
	}
	return clips, missing
}

// imperialFields are the field types whose clips speak imperial units: winds (miles per hour) and
// precipitation accumulation (inches). Temperatures are bare numbers, so they work in either unit.
var imperialFields = map[string]bool{"W": true, "A": true}

// fieldPrefixes lists the two-letter field types; any other field is one letter plus its key.
var fieldPrefixes = []string{"DA", "TL", "TH", "OT", "OX", "HE"}

// splitField splits "TH5" into ("TH", "5") and "X2610121032" into ("X", "2610121032").
func splitField(field string) (primary, key string) {
	for _, prefix := range fieldPrefixes {
		if rest, ok := strings.CutPrefix(field, prefix); ok {
			return prefix, rest
		}
	}
	if field == "" {
		return "", ""
	}
	return field[:1], field[1:]
}

// popKey normalizes a precipitation-chance key to the tables' four digits. TWC writes 100% as
// 90101 ("9", "010", variant), where the tables' key is 9101.
func popKey(key string) string {
	if len(key) == 5 && key[1] == '0' {
		return key[:1] + key[2:]
	}
	return key
}

// windClips resolves a wind field such as "W03R05", "W08S12R03" or "W9900" (calm). Its token
// pattern ("W-R", "W-S-R", "W-R-IR", ...) is an AudioClipConfig primary whose table holds the
// direction clip; every later token plays from its W/<token> table (W/R: at speed, W/S: shifting,
// W/IR: increasing, ...). As in domestic-1.2, the wind only plays if every part has a clip.
func (v *VoiceSet) windClips(field string) ([]string, bool) {
	if code, ok := strings.CutPrefix(field, "W99"); ok {
		clip, found := v.clip("W", "", "99"+code)
		return []string{clip}, found
	}
	tokens := windTokens(field)
	if len(tokens) == 0 || tokens[0].kind != "W" {
		return nil, false
	}
	kinds := make([]string, len(tokens))
	for i, token := range tokens {
		kinds[i] = token.kind
	}
	clips := make([]string, 0, len(tokens))
	for i, token := range tokens {
		primary, secondary := "W", token.kind
		if i == 0 {
			primary, secondary = strings.Join(kinds, "-"), ""
		}
		clip, ok := v.clip(primary, secondary, token.key)
		if !ok {
			return nil, false
		}
		clips = append(clips, clip)
	}
	return clips, true
}

type windToken struct{ kind, key string }

// windTokenKinds are the wind field's token types, longest first so "AIR" wins over "A...".
var windTokenKinds = []string{"AIR", "ADR", "IR", "DR", "W", "S", "B", "R"}

// windTokens splits "W08S12R03" into W/08, S/12, R/03. Every token ends in a two-digit key.
func windTokens(field string) []windToken {
	var tokens []windToken
	for field != "" {
		matched := false
		for _, kind := range windTokenKinds {
			rest, ok := strings.CutPrefix(field, kind)
			if !ok || len(rest) < 2 {
				continue
			}
			tokens = append(tokens, windToken{kind, rest[:2]})
			field = rest[2:]
			matched = true
			break
		}
		if !matched {
			return nil
		}
	}
	return tokens
}

// introClip is one clip of an intro record. Generic clips (codes like CC_DEFAULT1) stand alone; the
// others (CC_INTRO1) lead into the data spoken after them.
type introClip struct {
	path    string
	generic bool
}

// Intro returns one of an intro record's clips, chosen by pick (given the clip count). An intro followed
// by spoken data (withData) picks from the record's lead-in clips, one with nothing after it from the
// generic ones; a record with only one kind uses those either way.
func (v *VoiceSet) Intro(record string, withData bool, pick func(n int) int) (string, bool) {
	intros := v.intros[record]
	if len(intros) == 0 {
		return "", false
	}
	if fitting := slices.DeleteFunc(slices.Clone(intros), func(c introClip) bool { return c.generic == withData }); len(fitting) > 0 {
		intros = fitting
	}
	return intros[pick(len(intros))].path, true
}
