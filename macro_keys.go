package main

import (
	"strconv"
	"strings"
	"sync"
)

// nomi dei tasti usati nei profili macro → codice virtuale Windows
var macroVK = func() map[string]uint16 {
	m := map[string]uint16{
		"LMB": 0x01, "RMB": 0x02, "MMB": 0x04, "MB4": 0x05, "MB5": 0x06,
		"BACKSPACE": 0x08, "TAB": 0x09, "ENTER": 0x0D, "SHIFT": 0x10, "CTRL": 0x11, "ALT": 0x12,
		"PAUSE": 0x13, "CAPSLOCK": 0x14, "ESC": 0x1B, "SPACE": 0x20, "PGUP": 0x21, "PGDN": 0x22,
		"END": 0x23, "HOME": 0x24, "LEFT": 0x25, "UP": 0x26, "RIGHT": 0x27, "DOWN": 0x28,
		"INSERT": 0x2D, "DELETE": 0x2E, "NUM*": 0x6A, "NUM+": 0x6B, "NUM-": 0x6D, "NUM.": 0x6E, "NUM/": 0x6F,
		"LSHIFT": 0xA0, "RSHIFT": 0xA1, "LCTRL": 0xA2, "RCTRL": 0xA3, "LALT": 0xA4, "RALT": 0xA5,
		"BACKQUOTE": 0xC0, "MINUS": 0xBD, "EQUAL": 0xBB, "BRACKETLEFT": 0xDB, "BRACKETRIGHT": 0xDD,
		"BACKSLASH": 0xDC, "SEMICOLON": 0xBA, "QUOTE": 0xDE, "COMMA": 0xBC, "PERIOD": 0xBE, "SLASH": 0xBF,
		"INTLBACKSLASH": 0xE2,
	}
	for c := 'A'; c <= 'Z'; c++ {
		m[string(c)] = uint16(c)
	}
	for c := '0'; c <= '9'; c++ {
		m[string(c)] = uint16(c)
		m["NUM"+string(c)] = uint16(0x60 + c - '0')
	}
	for i := 1; i <= 24; i++ {
		m["F"+strconv.Itoa(i)] = uint16(0x6F + i)
	}
	return m
}()

func isMouseVK(vk uint16) bool { return vk >= 1 && vk <= 6 && vk != 3 }

// "Shift+Ctrl+RMB" → modificatori [Shift, Ctrl] e tasto RMB; ok=false se un nome non esiste
func parseMacroKey(s string) (mods []uint16, key uint16, ok bool) {
	parts := strings.Split(strings.TrimSpace(s), "+")
	if len(parts) == 0 || parts[0] == "" {
		return nil, 0, false
	}
	// "Num+" contiene il segno + nel nome
	if n := len(parts); n >= 2 && parts[n-1] == "" && strings.EqualFold(parts[n-2], "num") {
		parts = append(parts[:n-2], "Num+")
	}
	for i, p := range parts {
		vk, found := macroVK[strings.ToUpper(strings.TrimSpace(p))]
		if !found {
			return nil, 0, false
		}
		if i == len(parts)-1 {
			key = vk
		} else {
			mods = append(mods, vk)
		}
	}
	return mods, key, true
}

// profilo in uso, tenuto in memoria per il motore delle macro
var macroCur struct {
	sync.RWMutex
	set         MacroSet
	profile     *MacroProfile
	running     map[string]bool // id degli attivatori accesi
	fg          bool
	diabloAdmin bool // Diablo IV è amministratore e Hellrise no: Windows blocca i tasti
	sendErr     bool // SendInput rifiutato almeno una volta
}

func macroReload() {
	s := getSettings().Macro
	var p *MacroProfile
	macroMu.Lock()
	for _, x := range loadMacros() {
		if x.ID == s.Active {
			x := x
			p = &x
		}
	}
	macroMu.Unlock()
	macroCur.Lock()
	macroCur.set, macroCur.profile = s, p
	macroCur.Unlock()
	macroChanged()
}

type macroStateOut struct {
	MacroSet
	Profile string   `json:"profile"`
	Running []string `json:"running"`
	Fg      bool     `json:"fg"`
	Admin   bool     `json:"admin"`       // Hellrise gira come amministratore
	DAdmin  bool     `json:"diabloAdmin"` // Diablo IV amministratore, Hellrise no
	SendErr bool     `json:"sendErr"`
}

func macroState() macroStateOut {
	macroCur.RLock()
	defer macroCur.RUnlock()
	o := macroStateOut{MacroSet: macroCur.set, Running: []string{}, Fg: macroCur.fg, Admin: isAdmin(), DAdmin: macroCur.diabloAdmin, SendErr: macroCur.sendErr}
	if macroCur.profile != nil {
		o.Profile = macroCur.profile.Name
		for _, b := range macroCur.profile.Binds {
			if macroCur.running[b.ID] {
				o.Running = append(o.Running, b.ID)
			}
		}
	}
	return o
}

// attivatori accesi con il loro nome, per la spia in gioco
func macroRunningNames() (profile string, names []string, on bool) {
	macroCur.RLock()
	defer macroCur.RUnlock()
	if macroCur.profile == nil || !macroCur.set.On {
		return "", nil, false
	}
	for _, b := range macroCur.profile.Binds {
		if macroCur.running[b.ID] {
			n := b.Name
			if n == "" {
				n = b.Trigger
			} else {
				n = b.Trigger + " · " + n
			}
			names = append(names, n)
		}
	}
	return macroCur.profile.Name, names, true
}
