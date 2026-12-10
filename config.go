package main

import (
	"log"
	"os"
	"path/filepath"
	"strings"
	"sync"
)

type Settings struct {
	Schema         int          `json:"schema"`      // versione del formato del file (vedi settingsMigrations)
	RemoteURL      string       `json:"remoteUrl"`   // server dati (es. https://www.aversano.design/hr-data/)
	RemoteToken    string       `json:"remoteToken"` // codice segreto del server (lo stesso di BetterStomp)
	Season         int          `json:"season"`      // 0 = l'ultima disponibile
	Class          string       `json:"class"`       // ultima classe scelta
	NativeFrame    bool         `json:"nativeFrame"`
	Autostart      bool         `json:"autostart"`
	KeepInTray     bool         `json:"keepInTray"` // resta nella barra per le notifiche anche a finestra chiusa
	Notifications  bool         `json:"notifications"`
	NotifyBoss     bool         `json:"notifyBoss"`
	NotifyHelltide bool         `json:"notifyHelltide"`
	NotifyLegion   bool         `json:"notifyLegion"`
	NotifyBefore   int          `json:"notifyBefore"` // minuti prima
	D4PressurePath string       `json:"d4pressurePath"`
	Favorites      []string     `json:"favorites"`   // oggetti seguiti in "Chi droppa cosa"
	SavedBuilds    []SavedBuild `json:"savedBuilds"` // build salvate (con filtri e variante)
	Pinned         *PinnedBuild `json:"pinned"`      // la build che stai giocando: comanda l'overlay
	Bookmarks      []Bookmark   `json:"bookmarks"`   // preferiti del browser dei siti (solo in Hellrise)
	BrowserHome    string       `json:"browserHome"` // ultimo sito scelto nel browser
	TierHome       string       `json:"tierHome"`    // ultimo sito scelto per la tier list
	Blur           bool         `json:"blur"`        // effetto vetro più marcato
	Motion         bool         `json:"motion"`      // animazioni dello sfondo
	Accent         string       `json:"accent"`      // colore principale
	Lang           string       `json:"lang"`        // nomi di gioco: "it" tradotti, "en" originali
	Overlay        OverlaySet   `json:"overlay"`
	Macro          MacroSet     `json:"macro"`
}

type OWidget struct {
	On   bool    `json:"on"`
	Lock bool    `json:"lock"` // bloccato: non si sposta
	X    float64 `json:"x"`    // 0..1 frazione dello schermo
	Y    float64 `json:"y"`
}

// preferito del browser dei siti
type Bookmark struct {
	URL   string `json:"url"`
	Title string `json:"title"`
	Site  string `json:"site"`
	At    int64  `json:"at"`
}

// oggetto da farmare mostrato nell'overlay (con la X per toglierlo in partita)
type LootEntry struct {
	N     string `json:"n"`     // nome
	Where string `json:"where"` // dove si trova
	Kind  string `json:"kind"`  // unique, mythic, legendary, mat
}

// build fissata: quella che stai giocando
type PinnedBuild struct {
	URL     string `json:"url"`
	Title   string `json:"title"`
	Cls     string `json:"cls"`
	Src     string `json:"src"`
	Variant int    `json:"variant"`
	VarName string `json:"varName"`
	At      int64  `json:"at"`
}

// overlay in gioco (Diablo IV in finestra senza bordi)
type OverlaySet struct {
	Enabled   bool           `json:"enabled"`
	Always    bool           `json:"always"` // mostralo anche fuori dal gioco (per provarlo)
	Scale     float64        `json:"scale"`
	Timers    OWidget        `json:"timers"`
	TBoss     bool           `json:"tBoss"`
	THelltide bool           `json:"tHelltide"`
	TLegion   bool           `json:"tLegion"`
	Paragon   OWidget        `json:"paragon"`
	Planner   string         `json:"planner"` // planner Maxroll della build scelta
	Title     string         `json:"title"`
	Variant   int            `json:"variant"`
	Step      int            `json:"step"`
	Board     int            `json:"board"`
	Cell      int            `json:"cell"`   // lato di una casella in pixel (a 1080p), riquadro
	Mode      string         `json:"mode"`   // "panel" riquadro con la tavola | "align" sovrapposto alla tavola del gioco
	CellPx    float64        `json:"cellPx"` // passo delle caselle sullo schermo in pixel (modalità sovrapposta)
	AlignX    float64        `json:"alignX"` // angolo in alto a sinistra della griglia (frazione dello schermo)
	AlignY    float64        `json:"alignY"`
	Rot       map[string]int `json:"rot"`      // rotazione scelta da te per ogni tavola (quarti di giro)
	Opacity   int            `json:"opacity"`  // 20-100 %
	MoveKey   int            `json:"moveKey"`  // tasto da tenere premuto per spostare e bloccare i riquadri (codice virtuale Windows)
	Rotation  OWidget        `json:"rotation"` // riquadro con la rotazione delle abilità
	RotTitle  string         `json:"rotTitle"`
	RotLines  []string       `json:"rotLines"`
	ParMin    bool           `json:"parMin"`
	MacroBox  OWidget        `json:"macroBox"` // spia delle macro attive
	LootBox   OWidget        `json:"lootBox"`  // riquadro "da farmare"
	Loot      []LootEntry    `json:"loot"`
	HideCap   bool           `json:"hideCapture"` // nasconde l'overlay a OBS e alle registrazioni // paragon chiuso a occhietto (Alt+Shift+P o clic sull'occhio)
}

func defaultSettings() Settings {
	return Settings{
		Schema:        len(settingsMigrations),
		Macro:         MacroSet{Panic: "F12"},
		RemoteURL:     "https://www.aversano.design/hr-data/",
		Notifications: true, NotifyBoss: true, NotifyHelltide: false, NotifyLegion: false, NotifyBefore: 5,
		Blur: true, Motion: true, Accent: "ember", Lang: "it",
		Overlay: OverlaySet{Enabled: true, Scale: 1, Timers: OWidget{On: true, X: 0.012, Y: 0.28}, TBoss: true, THelltide: true, TLegion: true,
			Paragon: OWidget{On: true, X: 0.69, Y: 0.14}, Rotation: OWidget{On: false, X: 0.012, Y: 0.55}, MacroBox: OWidget{On: true, X: 0.42, Y: 0.012}, Cell: 13, Mode: "auto", Opacity: 92, MoveKey: 0xA4, CellPx: 40, AlignX: 0.3, AlignY: 0.2},
	}
}

var (
	setMu    sync.RWMutex
	settings = defaultSettings()
)

func settingsPath() string { return filepath.Join(dataDir, "settings.json") }

// Passaggi per portare un settings.json vecchio al formato attuale, in ordine: il passaggio i porta dal
// formato i al formato i+1. Per una novità futura si aggiunge un passaggio in fondo, senza toccare i precedenti.
var settingsMigrations = []func(s *Settings){
	// 0 → 1: file nati prima dei controlli sui valori minimi
	func(s *Settings) {
		if s.Overlay.Opacity <= 0 {
			s.Overlay.Opacity = 92
		}
		if s.Overlay.MoveKey == 0 {
			s.Overlay.MoveKey = 0xA4
		}
		if s.Lang == "" {
			s.Lang = "it"
		}
		if s.NotifyBefore <= 0 {
			s.NotifyBefore = 5
		}
	},
	// 1 → 2: arrivano le macro multitasto e la loro spia in gioco
	func(s *Settings) {
		if s.Macro.Panic == "" {
			s.Macro.Panic = "F12"
		}
		if s.Overlay.MacroBox.X == 0 && s.Overlay.MacroBox.Y == 0 {
			s.Overlay.MacroBox = OWidget{On: true, X: 0.42, Y: 0.012}
		}
	},
}

func migrateSettings(s *Settings) bool {
	from := s.Schema
	for s.Schema < len(settingsMigrations) {
		settingsMigrations[s.Schema](s)
		s.Schema++
	}
	if s.Schema != from {
		log.Printf("impostazioni aggiornate dal formato %d al %d", from, s.Schema)
	}
	return s.Schema != from
}

func loadSettings() {
	s := defaultSettings()
	s.Schema = 0 // un file senza "schema" è del formato più vecchio
	if readJSON(settingsPath(), &s) != nil {
		s = defaultSettings() // primo avvio
	}
	if s.RemoteToken == "" {
		s.RemoteToken = betterStompToken()
	}
	migrateSettings(&s)
	if s.Macro.Panic == "" { // il tasto di emergenza non può restare vuoto
		s.Macro.Panic = "F12"
	}
	setMu.Lock()
	settings = s
	setMu.Unlock()
	saveSettings()
}

func getSettings() Settings {
	setMu.RLock()
	defer setMu.RUnlock()
	return settings
}

func updateSettings(fn func(*Settings)) Settings {
	setMu.Lock()
	fn(&settings)
	s := settings
	setMu.Unlock()
	saveSettings()
	return s
}

func saveSettings() { writeJSON(settingsPath(), getSettings()) }

// il server di Hellrise usa lo stesso codice di BetterStomp: se BetterStomp è sul Desktop lo prende da lì
func betterStompToken() string {
	exe, _ := os.Executable()
	home, _ := os.UserHomeDir()
	for _, p := range []string{
		filepath.Join(filepath.Dir(filepath.Dir(exe)), "BetterStomp", "BetterStomp-data", "settings.json"),
		filepath.Join(home, "Desktop", "BetterStomp", "BetterStomp-data", "settings.json"),
	} {
		var bs struct {
			RemoteToken string `json:"remoteToken"`
			RemoteURL   string `json:"remoteUrl"`
		}
		if readJSON(p, &bs) == nil && bs.RemoteToken != "" && strings.Contains(bs.RemoteURL, "aversano.design") {
			return bs.RemoteToken
		}
	}
	return ""
}

type SavedBuild struct {
	URL     string   `json:"url"`
	Src     string   `json:"src"`
	Title   string   `json:"title"`
	Cls     string   `json:"cls"`
	Type    string   `json:"type"`
	Season  int      `json:"season"`
	Profile string   `json:"profile,omitempty"`
	Variant int      `json:"variant"`
	Tab     string   `json:"tab,omitempty"`
	Note    string   `json:"note,omitempty"`
	At      int64    `json:"at"`
	Seen    int64    `json:"seen"`            // data di aggiornamento della build vista l'ultima volta
	Told    int64    `json:"told"`            // data per cui è già partito l'avviso di Windows
	Owned   []string `json:"owned,omitempty"` // pezzi che hai già ("Helm", "Ring 1"…)
}

// operazioni del browser dei siti dentro l'app
const (
	brShow = iota + 1
	brHide
	brBack
	brFwd
	brReload
	brState
	brNav
	brText
)
