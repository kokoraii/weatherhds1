package server

// AppConfig is the server's own settings, read from .env by loadConfig.
type AppConfig struct {
	WebPort          int
	AdminPort        int // admin panel and command API; ADMIN_PORT overrides
	SSHPort          int // the SSH console; SSH_PORT overrides
	CacheValidTime   int
	DataProvider     string
	MusicLoudness    string
	AlertPollIntNorm int // in minutes
	AlertPollIntSvr  int // in minutes, how often to poll for severe weather alerts when there is an active severe alert in the area.
}
