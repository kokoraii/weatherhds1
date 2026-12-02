package server

import (
	"context"
	"io/fs"
	"log/slog"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"

	"weatherhds/internal/events"

	"github.com/fsnotify/fsnotify"
)

// typeDev is the --dev message type, handled by the page's dev.js (which learns dev mode is on from GET /dev):
//
//	css      {"paths": ["/css/ldl.css"]}: swap those stylesheets in place
//	reload   an HTML file changed: reload the page
const typeDev = "dev"

// editorSettle is how long changes gather before they go out: one save is often several events (write,
// rename, chmod), and a save-all touches several files.
const editorSettle = 150 * time.Millisecond

// enableDev sends saved HTML and CSS under publicDir out to the pages live.
func enableDev(ctx context.Context, hub *events.Hub, publicDir string, logger *slog.Logger) error {
	watcher, err := fsnotify.NewWatcher()
	if err != nil {
		return err
	}
	// fsnotify watches one directory at a time, so every directory under public/ is added, and any made later.
	err = filepath.WalkDir(publicDir, func(path string, entry fs.DirEntry, err error) error {
		if err != nil || !entry.IsDir() {
			return err
		}
		return watcher.Add(path)
	})
	if err != nil {
		_ = watcher.Close()
		return err
	}
	logInfo(logger, "dev", "Dev mode: watching %s for HTML and CSS changes", publicDir)
	go watchPublic(ctx, watcher, hub, publicDir, logger)
	return nil
}

func watchPublic(ctx context.Context, watcher *fsnotify.Watcher, hub *events.Hub, publicDir string, logger *slog.Logger) {
	defer watcher.Close()
	changed := make(map[string]struct{})
	var settled <-chan time.Time
	for {
		select {
		case <-ctx.Done():
			return
		case err := <-watcher.Errors:
			logInfo(logger, "dev", "File watcher: %v", err)
		case event := <-watcher.Events:
			if !event.Has(fsnotify.Write) && !event.Has(fsnotify.Create) {
				continue
			}
			if event.Has(fsnotify.Create) {
				if info, err := os.Stat(event.Name); err == nil && info.IsDir() {
					_ = watcher.Add(event.Name)
					continue
				}
			}
			switch strings.ToLower(filepath.Ext(event.Name)) {
			case ".css", ".html":
				changed[event.Name] = struct{}{}
				settled = time.After(editorSettle)
			}
		case <-settled:
			settled = nil
			announceChanges(hub, publicDir, changed, logger)
			clear(changed)
		}
	}
}

// announceChanges sends one batch of saved files: a reload if any page changed, else the stylesheets.
func announceChanges(hub *events.Hub, publicDir string, changed map[string]struct{}, logger *slog.Logger) {
	var stylesheets []string
	for path := range changed {
		relative, err := filepath.Rel(publicDir, path)
		if err != nil {
			continue
		}
		route := "/" + filepath.ToSlash(relative)
		if strings.EqualFold(filepath.Ext(path), ".html") {
			logInfo(logger, "dev", "%s changed; reloading pages", route)
			hub.Broadcast(events.NewMessage(typeDev, "reload", nil))
			return
		}
		stylesheets = append(stylesheets, route)
	}
	slices.Sort(stylesheets)
	logInfo(logger, "dev", "Restyling pages: %s", strings.Join(stylesheets, ", "))
	hub.Broadcast(events.NewMessage(typeDev, "css", map[string][]string{"paths": stylesheets}))
}
