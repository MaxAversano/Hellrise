package main

// Disegno dell'overlay con GDI: funzioni di Windows, colori del tema, caratteri, testo e riquadri arrotondati.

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
	"syscall"
	"unsafe"
)

var (
	pSetLayeredAttr      = u32.NewProc("SetLayeredWindowAttributes")
	pInvalidateRect      = u32.NewProc("InvalidateRect")
	pBeginPaint          = u32.NewProc("BeginPaint")
	pEndPaint            = u32.NewProc("EndPaint")
	pSetTimer            = u32.NewProc("SetTimer")
	pRegisterHotKey      = u32.NewProc("RegisterHotKey")
	pUnregisterHotKey    = u32.NewProc("UnregisterHotKey")
	pFillRect            = u32.NewProc("FillRect")
	pDrawText            = u32.NewProc("DrawTextW")
	pGetForegroundWindow = u32.NewProc("GetForegroundWindow")
	pCreateCompatibleDC  = g32.NewProc("CreateCompatibleDC")
	pCreateCompatibleBmp = g32.NewProc("CreateCompatibleBitmap")
	pSelectObject        = g32.NewProc("SelectObject")
	pDeleteObject        = g32.NewProc("DeleteObject")
	pDeleteDC            = g32.NewProc("DeleteDC")
	pBitBlt              = g32.NewProc("BitBlt")
	pCreatePen           = g32.NewProc("CreatePen")
	pRoundRect           = g32.NewProc("RoundRect")
	pCreateFont          = g32.NewProc("CreateFontW")
	pSetTextColor        = g32.NewProc("SetTextColor")
	pSetBkMode           = g32.NewProc("SetBkMode")
	pGetStockObject      = g32.NewProc("GetStockObject")
	pRectangle           = g32.NewProc("Rectangle")
)

const (
	wsExLayered     = 0x00080000
	wsExTransparent = 0x00000020
	wsExTopmost     = 0x00000008
	wsExToolWindow  = 0x00000080
	wsExNoActivate  = 0x08000000
	wsPopup         = 0x80000000
	lwaColorKey     = 0x1
	dtLeft          = 0x0
	dtCenter        = 0x1
	dtRight         = 0x2
	dtVCenter       = 0x4
	dtSingleLine    = 0x20
	dtNoPrefix      = 0x800
	dtEndEllipsis   = 0x8000
	srcCopy         = 0x00CC0020
	keyColor        = 0x00FF00FF // magenta = trasparente
	modControl      = 0x2
	modShift        = 0x4
	modNoRepeat     = 0x4000
)

type paintStruct struct {
	hdc      uintptr
	fErase   int32
	rcPaint  rect
	fRestore int32
	fIncUp   int32
	reserved [32]byte
}

func col(hex uint32) uintptr { // 0xRRGGBB → COLORREF (evita il magenta trasparente)

	r, g, b := hex>>16&0xFF, hex>>8&0xFF, hex&0xFF
	if r == 255 && g == 0 && b == 255 {
		g = 1
	}
	return uintptr(r | g<<8 | b<<16)
}

func ovFont(size int, bold bool) uintptr {
	key := size * 2
	if bold {
		key++
	}
	if f, ok := ovFonts[key]; ok {
		return f
	}
	w := 500
	if bold {
		w = 700
	}
	face, _ := syscall.UTF16PtrFromString("Segoe UI")
	f, _, _ := pCreateFont.Call(uintptr(-size), 0, 0, 0, uintptr(w), 0, 0, 0, 1, 0, 0, 5, 0, uintptr(unsafe.Pointer(face)))
	ovFonts[key] = f
	return f
}

var symFonts = map[int]uintptr{}

func symFont(size int) uintptr {
	if f, ok := symFonts[size]; ok {
		return f
	}
	face, _ := syscall.UTF16PtrFromString("Segoe UI Emoji")
	f, _, _ := pCreateFont.Call(uintptr(-size), 0, 0, 0, 400, 0, 0, 0, 1, 0, 0, 5, 0, uintptr(unsafe.Pointer(face)))
	symFonts[size] = f
	return f
}

func ovText(hdc uintptr, s string, r rect, color uintptr, f uintptr, flags uintptr) {
	p, err := syscall.UTF16FromString(s)
	if err != nil || len(p) <= 1 {
		return
	}
	pSelectObject.Call(hdc, f)
	pSetTextColor.Call(hdc, color)
	pDrawText.Call(hdc, uintptr(unsafe.Pointer(&p[0])), uintptr(len(p)-1), uintptr(unsafe.Pointer(&r)), flags|dtSingleLine|dtVCenter|dtNoPrefix|dtEndEllipsis)
}

func ovRound(hdc uintptr, r rect, rad int32, fill, border uintptr) {
	br, _, _ := pCreateSolidBrush.Call(fill)
	pen, _, _ := pCreatePen.Call(0, 1, border)
	ob, _, _ := pSelectObject.Call(hdc, br)
	op, _, _ := pSelectObject.Call(hdc, pen)
	pRoundRect.Call(hdc, uintptr(r.l), uintptr(r.t), uintptr(r.r), uintptr(r.b), uintptr(rad), uintptr(rad))
	pSelectObject.Call(hdc, ob)
	pSelectObject.Call(hdc, op)
	pDeleteObject.Call(br)
	pDeleteObject.Call(pen)
}

func ovFill(hdc uintptr, r rect, color uintptr) {
	br, _, _ := pCreateSolidBrush.Call(color)
	pFillRect.Call(hdc, uintptr(unsafe.Pointer(&r)), br)
	pDeleteObject.Call(br)
}

func ovDash(hdc uintptr, r rect, color uintptr) {
	pen, _, _ := pCreatePen.Call(1, 1, color)
	nb, _, _ := pGetStockObject.Call(5)
	op, _, _ := pSelectObject.Call(hdc, pen)
	ob, _, _ := pSelectObject.Call(hdc, nb)
	pRectangle.Call(hdc, uintptr(r.l-4), uintptr(r.t-4), uintptr(r.r+4), uintptr(r.b+4))
	pSelectObject.Call(hdc, op)
	pSelectObject.Call(hdc, ob)
	pDeleteObject.Call(pen)
}

// colori del tema (brace su vetro scuro, in tinta unita perché l'overlay non ha trasparenze)
var (
	cPanel  = col(0x17100E)
	cHead   = col(0x22160F)
	cBorder = col(0x4A2A1C)
	cInk    = col(0xF6EEE8)
	cMute   = col(0xA8968C)
	cAcc    = col(0xFF7A3A)
	cAcc2   = col(0xFFB14A)
)
