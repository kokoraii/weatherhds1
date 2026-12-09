package main

import (
	"context"
	"embed"
	"flag"
	"log"

	"weatherhds/internal/server"
)

//go:embed public admin
var embeddedWebroot embed.FS

// version is the release, stamped from the git tag at build time:
// go build -ldflags "-X main.version=$(git describe --tags --match 'v[0-9]*' --always --dirty)"
var version = "dev"

func main() {
	options := server.Options{Version: version}
	flag.BoolVar(&options.Dev, "dev", false, "live-apply HTML and CSS edits under public/ and turn on the page's dev keys")
	flag.Parse()
	if err := server.Run(context.Background(), embeddedWebroot, options); err != nil {
		log.Fatal(err)
	}
}
