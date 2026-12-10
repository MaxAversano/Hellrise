//go:build !windows

package main

import (
	"fmt"
	"os"
	"os/exec"
	"time"
)

func openAppWindow(url string)                  { fmt.Println("Hellrise:", url) }
func setDPIAware()                              {}
func framelessLoop()                            {}
func windowAction(a string)                     {}
func isFrameless() bool                         { return false }
func setInner(h, dpr float64)                   {}
func startTrayThread()                          {}
func appExit()                                  { os.Exit(0) }
func relaunchLater(exe string)                  {}
func notify(title, msg string)                  {}
func setAutostart(on bool)                      {}
func openURL(u string)                          {}
func openFolder(p string)                       {}
func hiddenCmd(n string, a ...string) *exec.Cmd { return exec.Command(n, a...) }

func startOverlay()          {}
func startMacroEngine()      { macroReload() }
func macroChanged()          {}
func isAdmin() bool          { return false }
func relaunchAsAdmin() error { return nil }
func reloadOverlayParagon()  {}

func openGuideWindow(u string) {}

func browserDump(u string) (string, error) { return "", fmt.Errorf("solo Windows") }

func browserRun(u, ready, start, poll string, timeout time.Duration) (string, error) {
	return "", fmt.Errorf("solo Windows")
}

type BrowserState struct {
	Ready   bool   `json:"ready"`
	URL     string `json:"url"`
	Title   string `json:"title"`
	CanBack bool   `json:"canBack"`
	CanFwd  bool   `json:"canFwd"`
	Visible bool   `json:"visible"`
}

func browserOp(op int, u string, r rect) (BrowserState, bool) { return BrowserState{}, false }

type rect struct{ l, t, r, b int32 }

func browserText() string { return "" }

func browserHosts() string { return "" }
