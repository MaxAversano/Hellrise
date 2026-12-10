package main

// Profili macro: per ogni classe/build un elenco di "attivatori" (es. F2) che, mentre Diablo IV è in primo piano,
// premono da soli più tasti (clic ripetuto o tenuto premuto, con i millisecondi scelti). Il motore è in
// macro_engine_windows.go. Uso a rischio dell'utente (scelta sua, come con D4Pressure).
// I vecchi profili "suggeriti per D4Pressure" (Rows) restano leggibili e si convertono in attivatori.

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

type MacroRow struct {
	Skill   string `json:"skill"`   // nome abilità (etichetta)
	Key     string `json:"key"`     // "LMB", "RMB", "1"…"4", "Q", "Space"…
	Mode    string `json:"mode"`    // Tap | Hold
	DelayMs int    `json:"delayMs"` // per Tap
	On      bool   `json:"on"`      // attiva nel profilo D4Pressure
}

// un tasto premuto dall'attivatore: "Q", "RMB", "Shift+RMB", "Ctrl+1"…
type MacroAction struct {
	Key      string `json:"key"`
	Mode     string `json:"mode"`     // click | hold
	HoldMs   int    `json:"holdMs"`   // per quanto resta giù ogni pressione (click)
	RepeatMs int    `json:"repeatMs"` // ogni quanto ripete la pressione (0 = una volta sola)
	Label    string `json:"label,omitempty"`
	On       bool   `json:"on"`
}

// attivatore: un tasto (tastiera o mouse) che avvia o ferma un gruppo di azioni
type MacroBind struct {
	ID      string        `json:"id"`
	Name    string        `json:"name"`
	Trigger string        `json:"trigger"` // "F2", "MB4"…
	TMode   string        `json:"tmode"`   // toggle (premi per accendere/spegnere) | hold (solo finché tieni premuto)
	Actions []MacroAction `json:"actions"`
	On      bool          `json:"on"`
}

// impostazioni generali delle macro
type MacroSet struct {
	On       bool   `json:"on"`       // motore acceso
	Active   string `json:"active"`   // id del profilo in uso
	Panic    string `json:"panic"`    // tasto che ferma subito tutto (F12)
	Anywhere bool   `json:"anywhere"` // anche fuori da Diablo IV (per provarle nel Blocco note)
}

type MacroProfile struct {
	ID      string      `json:"id"`
	Name    string      `json:"name"`  // nome del personaggio/profilo
	Class   string      `json:"class"` // Barbarian, Necromancer…
	Build   string      `json:"build"` // titolo della build
	Planner string      `json:"planner,omitempty"`
	Notes   string      `json:"notes"`
	Rows    []MacroRow  `json:"rows,omitempty"`
	Binds   []MacroBind `json:"binds"`
	Updated int64       `json:"updated"`
}

var macroMu sync.Mutex

func macroPath() string { return filepath.Join(dataDir, "macro.json") }

func loadMacros() []MacroProfile {
	var m []MacroProfile
	readJSON(macroPath(), &m)
	return m
}

func saveMacros(m []MacroProfile) error { return writeJSON(macroPath(), m) }

var d4pCache struct {
	sync.Mutex
	at  time.Time
	run bool
}

// controllo leggero (al massimo ogni 15 secondi) se D4Pressure è aperto
func d4pressureRunning() bool {
	d4pCache.Lock()
	defer d4pCache.Unlock()
	if time.Since(d4pCache.at) < 15*time.Second {
		return d4pCache.run
	}
	out, err := hiddenCmd("tasklist", "/FI", "IMAGENAME eq D4Pressure.exe", "/NH").Output()
	d4pCache.run = err == nil && strings.Contains(strings.ToLower(string(out)), "d4pressure.exe")
	d4pCache.at = time.Now()
	return d4pCache.run
}

func findD4Pressure() string {
	if p := getSettings().D4PressurePath; p != "" && fileExists(p) {
		return p
	}
	home, _ := os.UserHomeDir()
	for _, p := range []string{
		filepath.Join(home, "Desktop", "D4Pressure", "D4Pressure.exe"),
		filepath.Join(home, "Desktop", "D4Pressure.exe"),
		filepath.Join(home, "Downloads", "D4Pressure", "D4Pressure.exe"),
		filepath.Join(home, "Downloads", "D4Pressure.exe"),
		filepath.Join(home, "Desktop", "Utility", "D4Pressure", "D4Pressure.exe"),
		filepath.Join(home, "Desktop", "Utility", "D4Pressure.exe"),
	} {
		if fileExists(p) {
			return p
		}
	}
	return ""
}

func launchD4Pressure() error {
	p := findD4Pressure()
	if p == "" {
		return fmt.Errorf("D4Pressure.exe non trovato: indica il percorso nelle impostazioni")
	}
	c := exec.Command(p)
	c.Dir = filepath.Dir(p)
	return c.Start()
}

var d4Cache struct {
	sync.Mutex
	at  time.Time
	run bool
}

// Diablo IV è aperto? (controllo leggero, al massimo ogni 15 secondi)
func diabloRunning() bool {
	d4Cache.Lock()
	defer d4Cache.Unlock()
	if time.Since(d4Cache.at) < 15*time.Second {
		return d4Cache.run
	}
	out, err := hiddenCmd("tasklist", "/FI", "IMAGENAME eq Diablo IV.exe", "/NH").Output()
	d4Cache.run = err == nil && strings.Contains(strings.ToLower(string(out)), "diablo iv.exe")
	d4Cache.at = time.Now()
	return d4Cache.run
}
