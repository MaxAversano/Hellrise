package main

// Aggiornamenti sicuri: prima di installare una versione nuova controlla che l'exe sia integro; dopo
// l'installazione la versione vecchia resta da parte (Hellrise.exe.old) finché quella nuova non ha girato
// bene per un po'. Se la nuova si chiude subito all'avvio, al riavvio successivo Hellrise torna da solo
// alla versione precedente e non riscarica più quella rotta.

import (
	"debug/pe"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"time"
)

type updPending struct {
	Starts int   `json:"starts"` // avvii della versione nuova non ancora andati a buon fine
	At     int64 `json:"at"`
}

var appStarted = time.Now()
var updHealthy atomic.Bool

func updPendingPath() string  { return filepath.Join(dataDir, "update-pending.json") }
func skipVersionPath() string { return filepath.Join(dataDir, "skip-version.txt") }

// controllo dell'exe nuovo: deve essere un programma Windows a 64 bit completo
func validExe(p string) error {
	st, err := os.Stat(p)
	if err != nil {
		return err
	}
	if st.Size() < 1<<20 {
		return fmt.Errorf("file troppo piccolo (%d byte)", st.Size())
	}
	f, err := pe.Open(p)
	if err != nil {
		return fmt.Errorf("non è un programma valido: %v", err)
	}
	defer f.Close()
	if f.Machine != pe.IMAGE_FILE_MACHINE_AMD64 {
		return fmt.Errorf("programma non a 64 bit")
	}
	var end int64
	for _, s := range f.Sections {
		if e := int64(s.Offset) + int64(s.Size); e > end {
			end = e
		}
	}
	if end > st.Size() {
		return fmt.Errorf("file incompleto (%d su %d byte)", st.Size(), end)
	}
	return nil
}

func markUpdatePending() { writeJSON(updPendingPath(), updPending{At: time.Now().Unix()}) }

func updatePending() bool { return fileExists(updPendingPath()) }

// all'avvio: se la versione installata con l'ultimo aggiornamento non è mai arrivata a funzionare, torna indietro
func checkUpdateHealth() {
	exe, err := os.Executable()
	if err != nil {
		return
	}
	os.Remove(exe + ".bad")
	var u updPending
	if readJSON(updPendingPath(), &u) != nil {
		return
	}
	old := exe + ".old"
	if u.Starts >= 1 && fileExists(old) {
		log.Printf("aggiornamento: la versione %s non è partita bene, torno a quella precedente", appVersion)
		os.WriteFile(skipVersionPath(), []byte(appVersion), 0o644)
		os.Remove(updPendingPath())
		if os.Rename(exe, exe+".bad") == nil {
			if os.Rename(old, exe) == nil {
				relaunchLater(exe)
				os.Exit(0)
			}
			os.Rename(exe+".bad", exe)
		}
		return
	}
	u.Starts++
	writeJSON(updPendingPath(), u)
	go func() {
		time.Sleep(20 * time.Second)
		updateWorked()
	}()
}

// la versione nuova funziona: via il segnaposto e la copia vecchia
func updateWorked() {
	if !updatePending() || updHealthy.Swap(true) {
		return
	}
	os.Remove(updPendingPath())
	os.Remove(skipVersionPath())
	if exe, err := os.Executable(); err == nil {
		os.Remove(exe + ".old")
	}
	log.Printf("aggiornamento: versione %s confermata", appVersion)
}

// chiusura normale dopo qualche secondo: anche questo vuol dire che la versione nuova funziona
func updateCleanExit() {
	if time.Since(appStarted) > 5*time.Second {
		updateWorked()
	}
}

// versione scartata dopo un ritorno indietro: non va riscaricata
func skippedVersion() string {
	b, _ := os.ReadFile(skipVersionPath())
	return strings.TrimSpace(string(b))
}
