package main

import (
	"os"
	"testing"
)

// I test non scaricano niente dai siti (Maxroll, Mobalytics…): usano solo dati salvati.
// Per i test che leggono i siti veri: HELLRISE_ONLINE=1 go test ./...
func TestMain(m *testing.M) {
	netOffline = os.Getenv("HELLRISE_ONLINE") == ""
	os.Exit(m.Run())
}
