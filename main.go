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

func main() {
	var options server.Options
	flag.BoolVar(&options.Dev, "dev", false, "live-apply HTML and CSS edits under public/ and turn on the page's dev keys")
	flag.Parse()
	if err := server.Run(context.Background(), embeddedWebroot, options); err != nil {
		log.Fatal(err)
	}
}
