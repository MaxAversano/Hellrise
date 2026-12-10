package main

// Stato delle fonti: dopo ogni aggiornamento dei dati conta quante build/oggetti arrivano da ogni sito.
// Se una fonte scende a zero o crolla rispetto all'ultima volta buona, probabilmente il sito è cambiato e
// la lettura va sistemata: lo segnala nelle impostazioni e (sul PC di Max) con una notifica.

import (
	"fmt"
	"log"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

type SourceHealth struct {
	Name   string `json:"name"`
	Count  int    `json:"count"`  // ultimo conteggio
	Good   int    `json:"good"`   // ultimo conteggio buono
	GoodAt int64  `json:"goodAt"` // quando era buono
	At     int64  `json:"at"`
	State  string `json:"state"` // ok | calo | rotto
	Note   string `json:"note,omitempty"`
}

var health struct {
	sync.Mutex
	m        map[string]*SourceHealth
	notified map[string]int64
}

func healthPath() string { return filepath.Join(dataDir, "site-health.json") }

// valuta un conteggio: zero = rotto, meno del 40% dell'ultimo buono = calo
func judge(h *SourceHealth, n int, now int64) {
	h.Count, h.At, h.Note = n, now, ""
	switch {
	case n == 0:
		h.State = "rotto"
	case h.Good > 0 && n*10 < h.Good*4:
		h.State = "calo"
	default:
		h.State, h.Good, h.GoodAt = "ok", n, now
	}
}

func healthLoad() {
	if health.m != nil {
		return
	}
	var list []*SourceHealth
	readJSON(healthPath(), &list)
	health.m, health.notified = map[string]*SourceHealth{}, map[string]int64{}
	for _, h := range list {
		health.m[h.Name] = h
	}
}

func healthList() []*SourceHealth {
	out := make([]*SourceHealth, 0, len(health.m))
	for _, h := range health.m {
		c := *h
		out = append(out, &c)
	}
	sort.Slice(out, func(i, j int) bool { return out[i].Name < out[j].Name })
	return out
}

// conteggi attuali di ogni fonte
func healthCounts() (map[string]int, map[string]string) {
	counts, notes := map[string]int{}, map[string]string{}
	if d := getGD(); d != nil {
		counts["Maxroll · dati di gioco"] = len(d.Items)
	}
	mc := mobaSnapshot()
	if mc.At > 0 {
		counts["Mobalytics · build"] = len(mc.Builds)
		counts["Mobalytics · boss"] = len(mc.Bosses)
	}
	if live := remoteLive(); live > 0 {
		if v := seasonView(live); v != nil {
			by := map[string]int{"Maxroll": 0, "D4Builds": 0}
			for _, b := range v.Builds {
				by[b.Src]++
			}
			for src, n := range by {
				counts[src+" · build"] = n
			}
			counts["Loot table · oggetti"] = len(v.Items)
		}
	}
	remote.Lock()
	for k, e := range remote.index.Errors { // problemi segnalati dal server durante la sua raccolta
		notes[k] = e
	}
	remote.Unlock()
	return counts, notes
}

func healthCheck() []*SourceHealth {
	counts, notes := healthCounts()
	health.Lock()
	defer health.Unlock()
	healthLoad()
	now := time.Now().Unix()
	var bad []string
	for name, n := range counts {
		h := health.m[name]
		if h == nil {
			h = &SourceHealth{Name: name}
			health.m[name] = h
		}
		judge(h, n, now)
		for k, e := range notes { // l'errore del server va sulla fonte con lo stesso nome (es. "maxroll")
			if strings.HasPrefix(strings.ToLower(name), strings.ToLower(k)) {
				h.Note = e
				if h.State == "ok" {
					h.State = "calo"
				}
			}
		}
		if h.State != "ok" {
			bad = append(bad, fmt.Sprintf("%s (%d, prima %d)", name, n, h.Good))
		}
	}
	writeJSON(healthPath(), healthList())
	if len(bad) > 0 {
		sort.Strings(bad)
		log.Printf("fonti con problemi: %s", strings.Join(bad, ", "))
		if canPublish() && now-health.notified["all"] > 12*3600 { // solo Max può sistemare la lettura
			health.notified["all"] = now
			notify("Hellrise: un sito è cambiato?", strings.Join(bad, "\n"))
		}
	}
	return healthList()
}

func healthSnapshot() []*SourceHealth {
	health.Lock()
	defer health.Unlock()
	healthLoad()
	return healthList()
}

func healthLoop() {
	time.Sleep(3 * time.Minute)
	for {
		healthCheck()
		time.Sleep(30 * time.Minute)
	}
}
