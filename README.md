# Hellrise

Companion per Diablo IV (Windows, exe portable): siti delle build (Maxroll, D4Builds, Mobalytics, InfinityBuilds)
dentro l'app, tier list, loot table, timer degli eventi con mappa, patch e hotfix, macro multitasto per classe e
overlay in gioco (timer, rotazione, oggetti da farmare, spia delle macro). Dati divisi per stagione, raccolti dal
server `hr-data`.

Compilare (Go 1.24+):

```
GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-s -w -H windowsgui -X main.appVersion=AAAA.MM.GG.HHMM" -o Hellrise.exe .
```

Test (non scaricano niente dai siti; con `HELLRISE_ONLINE=1` usano anche i siti veri):

```
go test ./...
```

## Come è fatta

- `web/` interfaccia: `index.html`, `app.css` e `js/` con un file per pagina, caricati in ordine
  (`core.js` per primo con le funzioni comuni, `shell.js` per ultimo, che avvia l'app).
- `overlay_windows.go` finestra dell'overlay, `overlay_widgets_windows.go` i riquadri, `overlay_gdi_windows.go` il disegno.
- `macro*.go` profili macro, motore (SendInput) e lettura dei tasti con gli hook di Windows.
- `update_safety.go` aggiornamenti sicuri: controllo dell'exe e ritorno alla versione precedente se la nuova non parte.
- `config.go` impostazioni con numero di formato (`schema`) e passaggi di aggiornamento in `settingsMigrations`.
- `sitehealth.go` stato delle fonti: avvisa quando la lettura di un sito si rompe.
- I file JSON si salvano con file temporaneo + copia di riserva `.bak` (`writeJSON` / `readJSON` in `main.go`).

Hellrise non è affiliato con Blizzard Entertainment.
