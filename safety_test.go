package main

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestSettingsMigration(t *testing.T) {
	var s Settings
	json.Unmarshal([]byte(`{"lang":"en","overlay":{"opacity":50}}`), &s)
	migrateSettings(&s)
	if s.Schema != len(settingsMigrations) || s.Lang != "en" || s.Overlay.Opacity != 50 || s.Overlay.MoveKey != 0xA4 || s.Macro.Panic != "F12" || !s.Overlay.MacroBox.On {
		t.Fatalf("migrazione sbagliata: %+v", s)
	}
	s.Overlay.MacroBox.On = false // una scelta dell'utente non va rimessa a posto al giro dopo
	if migrateSettings(&s) || s.Overlay.MacroBox.On {
		t.Fatal("migrazione ripetuta")
	}
	if d := defaultSettings(); d.Schema != len(settingsMigrations) {
		t.Fatal("le impostazioni nuove devono essere già al formato attuale")
	}
}

func TestWriteJSONBackup(t *testing.T) {
	p := filepath.Join(t.TempDir(), "x.json")
	writeJSON(p, map[string]int{"a": 1})
	writeJSON(p, map[string]int{"a": 2})
	os.WriteFile(p, []byte("{rotto"), 0o644) // come dopo un crash a metà
	var m map[string]int
	if err := readJSON(p, &m); err != nil || m["a"] != 1 {
		t.Fatalf("copia di riserva non usata: %v %v", m, err)
	}
	if _, err := os.Stat(p + ".tmp"); err == nil {
		t.Fatal("file temporaneo rimasto")
	}
}

func TestValidExe(t *testing.T) {
	p := filepath.Join(t.TempDir(), "a.exe")
	os.WriteFile(p, make([]byte, 2<<20), 0o644)
	if validExe(p) == nil {
		t.Fatal("file vuoto accettato")
	}
	if exe := os.Getenv("HELLRISE_TEST_EXE"); exe != "" {
		if err := validExe(exe); err != nil {
			t.Fatal(err)
		}
		b, _ := os.ReadFile(exe)
		os.WriteFile(p, b[:len(b)/2], 0o644)
		if validExe(p) == nil {
			t.Fatal("exe tagliato a metà accettato")
		}
	}
}

func TestJudge(t *testing.T) {
	h := &SourceHealth{}
	judge(h, 100, 1)
	judge(h, 90, 2)
	if h.State != "ok" || h.Good != 90 {
		t.Fatal(h)
	}
	judge(h, 20, 3)
	if h.State != "calo" || h.Good != 90 {
		t.Fatal(h)
	}
	judge(h, 0, 4)
	if h.State != "rotto" {
		t.Fatal(h)
	}
}
