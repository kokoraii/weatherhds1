package providers

import "fmt"

// Units is a TWC units code, chosen by the page per request: "e" imperial, "m" metric, "h" hybrid
// (°C with mph and miles), "s" SI (m/s winds).
type Units string

const (
	UnitsImperial Units = "e"
	UnitsMetric   Units = "m"
	UnitsHybrid   Units = "h"
	UnitsSI       Units = "s"
)

// ParseUnits validates a units code from a request.
func ParseUnits(code string) (Units, error) {
	switch u := Units(code); u {
	case UnitsImperial, UnitsMetric, UnitsHybrid, UnitsSI:
		return u, nil
	default:
		return "", fmt.Errorf("unknown units %q (expected e, m, h or s)", code)
	}
}
