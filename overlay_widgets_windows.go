package main

// Riquadri dell'overlay: timer degli eventi, rotazione delle abilità, oggetti da farmare (la spia delle
// macro è in macro_engine_windows.go). paintOverlay li disegna e stringe la finestra attorno a loro.

// Overlay in gioco disegnato con GDI su una finestra trasparente sopra Diablo IV (finestra senza bordi):
// timer degli eventi e guida paragon della build scelta. Non legge e non tocca il gioco.
// Si vede solo quando Diablo IV è in primo piano (o sempre, se scelto nelle impostazioni).
//
// Scorciatoie (attive solo con l'overlay visibile):
//   Ctrl+Shift+O  mostra/nasconde tutto      Ctrl+Shift+P  paragon      Ctrl+Shift+T  timer
//   Ctrl+Shift+E  sposta i riquadri          Ctrl+Shift+←/→  tavola precedente/successiva
//   tenendo premuto il tasto scelto (Alt sinistro di base) i riquadri si spostano col mouse
//   e il lucchetto in alto a destra li blocca
//   Ctrl+Shift+↑/↓  fase del paragon (es. Rush → Endgame)
//   Ctrl+Shift+R / Q  ruota la tavola del riquadro in senso orario / antiorario
//   Ctrl+Shift+M  automatico ↔ riquadro sempre visibile
// In automatico l'overlay riconosce da solo la tavola aperta nella schermata del paragon
// (grandezza delle caselle, posizione e rotazione) e ci disegna sopra le caselle da prendere.

import (
	"fmt"
	"strings"
	"time"
)

func ovLeft(s int64) string {
	if s < 0 {
		s = 0
	}
	h, m, x := s/3600, s%3600/60, s%60
	if h > 0 {
		return fmt.Sprintf("%dh %02dm", h, m)
	}
	return fmt.Sprintf("%d:%02d", m, x)
}

// la finestra dell'overlay copre solo i riquadri (non tutto lo schermo): una finestra trasparente
// grande quanto lo schermo sopra il gioco obbliga Windows a ricomporre ogni fotogramma e fa laggare
var ovWin rect

func paintOverlay(hdc uintptr) {
	mem, _, _ := pCreateCompatibleDC.Call(hdc)
	bmp, _, _ := pCreateCompatibleBmp.Call(hdc, uintptr(ovW), uintptr(ovH))
	old, _, _ := pSelectObject.Call(mem, bmp)
	ovFill(mem, rect{0, 0, ovW, ovH}, keyColor)
	pSetBkMode.Call(mem, 1)
	o := getSettings().Overlay
	k := float64(ovH) / 1080 * o.Scale
	if k <= 0 {
		k = float64(ovH) / 1080
	}
	sc := func(v float64) int32 { return int32(v*k + 0.5) }
	hits := map[string]rect{}
	if o.Timers.On {
		hits["timers"] = drawTimers(mem, o, sc, k)
	}
	if o.Rotation.On && len(o.RotLines) > 0 {
		hits["rotation"] = drawRotation(mem, o, sc, k)
	}
	if o.MacroBox.On {
		hits["macro"] = drawMacro(mem, o, sc, k)
	}
	ovLootX = ovLootX[:0]
	if o.LootBox.On && len(o.Loot) > 0 {
		hits["loot"] = drawLoot(mem, o, sc, k)
	}
	locks := map[string]rect{}
	if ovEdit || ovMove {
		for key, r := range hits {
			if r.r <= r.l {
				continue
			}
			locked := widgetOf(&o, key).Lock
			c := cAcc2
			if locked {
				c = cMute
			}
			ovDash(mem, r, c)
			lr := rect{r.r - sc(30), r.t + sc(4), r.r - sc(6), r.t + sc(26)}
			bg := cHead
			if locked {
				bg = cAcc
			}
			ovRound(mem, lr, sc(8), bg, cBorder)
			sym := "\U0001F513" // lucchetto aperto
			if locked {
				sym = "\U0001F512"
			}
			ovText(mem, sym, lr, cInk, symFont(int(12*k)), dtCenter)
			locks[key] = lr
		}
		msg := "Trascina i riquadri · lucchetto = blocca · rotellina = grandezza paragon"
		if ovEdit {
			msg += " · Ctrl+Shift+E per finire"
		}
		ovRound(mem, rect{ovW/2 - sc(260), sc(14), ovW/2 + sc(260), sc(50)}, sc(14), cHead, cAcc)
		ovText(mem, msg, rect{ovW/2 - sc(260), sc(14), ovW/2 + sc(260), sc(50)}, cInk, ovFont(int(13*k), true), dtCenter)
	}
	ovLocks = locks
	ovHits = hits
	pBitBlt.Call(hdc, 0, 0, uintptr(ovWin.r-ovWin.l), uintptr(ovWin.b-ovWin.t), mem, uintptr(ovWin.l), uintptr(ovWin.t), srcCopy)
	pSelectObject.Call(mem, old)
	pDeleteObject.Call(bmp)
	pDeleteDC.Call(mem)
	// la finestra si stringe attorno ai riquadri; tutto schermo solo mentre li sposti
	want := rect{0, 0, ovW, ovH}
	if !ovEdit && !ovMove {
		want = rect{}
		for _, r := range hits {
			if r.r <= r.l {
				continue
			}
			if want.r <= want.l {
				want = r
			} else {
				want = rect{min(want.l, r.l), min(want.t, r.t), max(want.r, r.r), max(want.b, r.b)}
			}
		}
		if want.r <= want.l {
			want = rect{0, 0, 1, 1}
		}
		m := sc(6)
		want = rect{max(want.l-m, 0), max(want.t-m, 0), min(want.r+m, ovW), min(want.b+m, ovH)}
	}
	if want != ovWin {
		ovWin = want
		pSetWindowPos.Call(ovHwnd, ^uintptr(0), uintptr(want.l), uintptr(want.t), uintptr(want.r-want.l), uintptr(want.b-want.t), 0x0010|0x0200) // HWND_TOPMOST, NOACTIVATE|NOOWNERZORDER
		pInvalidateRect.Call(ovHwnd, 0, 0)
	}
}

func widgetOf(o *OverlaySet, key string) *OWidget {
	switch key {
	case "timers":
		return &o.Timers
	case "rotation":
		return &o.Rotation
	case "loot":
		return &o.LootBox
	case "macro":
		return &o.MacroBox
	}
	return &o.Paragon
}

// riquadro con la rotazione delle abilità della build scelta
func drawRotation(hdc uintptr, o OverlaySet, sc func(float64) int32, k float64) rect {
	lines := o.RotLines
	if len(lines) > 12 {
		lines = lines[:12]
	}
	w := sc(330)
	rowH := sc(22)
	h := sc(32) + rowH*int32(len(lines)) + sc(10)
	x, y := widgetOrigin(o.Rotation, w, h)
	ovRound(hdc, rect{x, y, x + w, y + h}, sc(14), cPanel, cBorder)
	title := "ROTAZIONE"
	if o.RotTitle != "" {
		title += " · " + strings.ToUpper(o.RotTitle)
	}
	ovText(hdc, title, rect{x + sc(14), y + sc(5), x + w - sc(34), y + sc(28)}, cMute, ovFont(int(10.5*k), true), dtLeft)
	ry := y + sc(30)
	for i, l := range lines {
		ovText(hdc, fmt.Sprintf("%d", i+1), rect{x + sc(12), ry, x + sc(30), ry + rowH}, cAcc2, ovFont(int(12*k), true), dtLeft)
		ovText(hdc, l, rect{x + sc(32), ry, x + w - sc(10), ry + rowH}, cInk, ovFont(int(12.5*k), false), dtLeft|0x8000)
		ry += rowH
	}
	return rect{x, y, x + w, y + h}
}

// riquadro "da farmare": oggetti scelti dalla loot table o dalla build, con la X per toglierli
var (
	ovLootX     []rect
	ovLootHover bool
)

func drawLoot(hdc uintptr, o OverlaySet, sc func(float64) int32, k float64) rect {
	items := o.Loot
	if len(items) > 12 {
		items = items[:12]
	}
	w := sc(330)
	rowH := sc(38)
	h := sc(32) + rowH*int32(len(items)) + sc(8)
	x, y := widgetOrigin(o.LootBox, w, h)
	ovRound(hdc, rect{x, y, x + w, y + h}, sc(14), cPanel, cBorder)
	ovText(hdc, fmt.Sprintf("DA FARMARE · %d", len(o.Loot)), rect{x + sc(14), y + sc(5), x + w - sc(34), y + sc(28)}, cMute, ovFont(int(10.5*k), true), dtLeft)
	ry := y + sc(30)
	ovLootX = ovLootX[:0]
	for _, it := range items {
		c := col(0xE8A33D) // unico
		switch it.Kind {
		case "mythic":
			c = col(0xC07BFF)
		case "legendary":
			c = cAcc
		case "mat":
			c = cInk
		}
		ovText(hdc, it.N, rect{x + sc(14), ry + sc(2), x + w - sc(44), ry + sc(20)}, c, ovFont(int(12.5*k), true), dtLeft|0x8000)
		if it.Where != "" {
			ovText(hdc, it.Where, rect{x + sc(14), ry + sc(19), x + w - sc(44), ry + sc(36)}, cMute, ovFont(int(10.5*k), false), dtLeft|0x8000)
		}
		xr := rect{x + w - sc(36), ry + sc(7), x + w - sc(12), ry + sc(31)}
		ovRound(hdc, xr, sc(8), cHead, cBorder)
		ovText(hdc, "✕", xr, cInk, ovFont(int(12*k), true), dtCenter)
		ovLootX = append(ovLootX, xr)
		ry += rowH
	}
	return rect{x, y, x + w, y + h}
}

func widgetOrigin(w OWidget, width, height int32) (int32, int32) {
	x, y := int32(w.X*float64(ovW)), int32(w.Y*float64(ovH))
	if x+width > ovW {
		x = ovW - width
	}
	if y+height > ovH {
		y = ovH - height
	}
	if x < 0 {
		x = 0
	}
	if y < 0 {
		y = 0
	}
	return x, y
}

func drawTimers(hdc uintptr, o OverlaySet, sc func(float64) int32, k float64) rect {
	evs := upcomingEvents(time.Now(), 6)
	type row struct {
		title, sub, right string
		live              bool
		color             uintptr
	}
	var rows []row
	now := time.Now().Unix()
	for _, kind := range []string{"boss", "helltide", "legion"} {
		if kind == "boss" && !o.TBoss || kind == "helltide" && !o.THelltide || kind == "legion" && !o.TLegion {
			continue
		}
		for _, e := range evs {
			if e.Kind != kind || e.End < now {
				continue
			}
			r := row{}
			switch kind {
			case "boss":
				r.title, r.color = e.Title, col(0xFF6A3D)
				var z []string
				for _, x := range e.Zones {
					z = append(z, x.Name)
				}
				r.sub = strings.Join(z, " · ")
				if e.Guess {
					r.sub = "orario stimato"
				}
			case "helltide":
				r.title, r.color = "Marea infernale", col(0xFF3D6A)
			case "legion":
				r.title, r.color = "Legione", col(0xB088FF)
			}
			if now >= e.Start {
				r.live, r.right = true, "fine "+ovLeft(e.End-now)
			} else {
				r.right = ovLeft(e.Start - now)
				if r.sub == "" {
					r.sub = "alle " + time.Unix(e.Start, 0).Format("15:04")
				}
			}
			rows = append(rows, r)
			break
		}
	}
	w := sc(270)
	rowH := sc(40)
	h := sc(30) + rowH*int32(len(rows)) + sc(8)
	if len(rows) == 0 {
		h = sc(30) + sc(30)
	}
	x, y := widgetOrigin(o.Timers, w, h)
	ovRound(hdc, rect{x, y, x + w, y + h}, sc(14), cPanel, cBorder)
	ovText(hdc, "HELLRISE · EVENTI", rect{x + sc(14), y + sc(4), x + w - sc(10), y + sc(28)}, cMute, ovFont(int(10.5*k), true), dtLeft)
	ry := y + sc(30)
	if len(rows) == 0 {
		ovText(hdc, "Nessun evento selezionato", rect{x + sc(14), ry, x + w, ry + sc(24)}, cMute, ovFont(int(12*k), false), dtLeft)
	}
	for _, r := range rows {
		ovRound(hdc, rect{x + sc(12), ry + sc(10), x + sc(22), ry + sc(20)}, sc(10), r.color, r.color)
		ovText(hdc, r.title, rect{x + sc(30), ry + sc(2), x + w - sc(90), ry + sc(20)}, cInk, ovFont(int(13*k), true), dtLeft)
		if r.sub != "" {
			ovText(hdc, r.sub, rect{x + sc(30), ry + sc(19), x + w - sc(80), ry + sc(36)}, cMute, ovFont(int(11*k), false), dtLeft)
		}
		c := cInk
		if r.live {
			c = cAcc2
		}
		ovText(hdc, r.right, rect{x + w - sc(110), ry + sc(4), x + w - sc(14), ry + sc(30)}, c, ovFont(int(15*k), true), dtRight)
		ry += rowH
	}
	return rect{x, y, x + w, y + h}
}
