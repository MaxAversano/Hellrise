//go:build windows

package main

// Overlay in gioco: una finestra trasparente sopra Diablo IV (finestra senza bordi) con i riquadri di
// overlay_widgets_windows.go. Non legge e non tocca il gioco. Si vede solo quando Diablo IV è in primo piano
// (o sempre, se scelto nelle impostazioni).
//
// Scorciatoie (attive solo con l'overlay visibile):
//   Ctrl+Shift+O  mostra/nasconde tutto      Ctrl+Shift+T  timer      Ctrl+Shift+E  sposta i riquadri
//   tenendo premuto il tasto scelto (Alt sinistro di base) i riquadri si spostano col mouse
//   e il lucchetto in alto a destra li blocca

import (
	"log"
	"runtime"
	"strings"
	"syscall"
	"unsafe"
)

var (
	pGetAsyncKeyState = u32.NewProc("GetAsyncKeyState")
	ovMove            bool // tasto per spostare tenuto premuto
	ovAlpha           int
	ovLocks           = map[string]rect{}
)

var (
	ovHwnd    uintptr
	ovW, ovH  int32
	ovVisible bool
	ovHotkeys bool
	ovEdit    bool
	ovHideAll bool
	ovFonts   = map[int]uintptr{}
	ovHits    = map[string]rect{}
	ovDrag    string
	ovDragDX  int32
	ovDragDY  int32
)

func clampInt(v, lo, hi int) int {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}

func diabloForeground() bool {
	h, _, _ := pGetForegroundWindow.Call()
	if h == 0 {
		return false
	}
	t := make([]uint16, 128)
	pGetWindowText.Call(h, uintptr(unsafe.Pointer(&t[0])), 128)
	title := syscall.UTF16ToString(t)
	return title == "Diablo IV" || strings.HasPrefix(title, "Diablo IV ")
}

// Ctrl+Shift+O nasconde tutto, Ctrl+Shift+T i timer, Ctrl+Shift+E sposta i riquadri
func setOverlayHotkeys(on bool) {
	if on == ovHotkeys {
		return
	}
	ovHotkeys = on
	for id, vk := range map[int]uintptr{1: 'O', 3: 'T', 4: 'E'} {
		if on {
			pRegisterHotKey.Call(ovHwnd, uintptr(id), modControl|modShift|modNoRepeat, vk)
		} else {
			pUnregisterHotKey.Call(ovHwnd, uintptr(id))
		}
	}
}

func setOverlayEdit(on bool) {
	ovEdit = on
	setClickable(ovEdit || ovMove)
}

// l'overlay riceve i clic solo mentre sposti i riquadri; il resto del tempo i clic vanno al gioco
func setClickable(on bool) {
	ex, _, _ := pGetWindowLongPtr.Call(ovHwnd, ^uintptr(19)) // GWL_EXSTYLE (-20)
	if on {
		ex &^= wsExTransparent
	} else {
		ex |= wsExTransparent
	}
	pSetWindowLongPtr.Call(ovHwnd, ^uintptr(19), ex)
}

// l'overlay compare in OBS e nelle registrazioni, a meno che tu non scelga di nasconderlo
var ovCapHidden = -1

func applyCaptureAffinity() {
	hide := 0
	if getSettings().Overlay.HideCap {
		hide = 1
	}
	if hide == ovCapHidden || ovHwnd == 0 {
		return
	}
	ovCapHidden = hide
	if p := u32.NewProc("SetWindowDisplayAffinity"); p.Find() == nil {
		if hide == 1 {
			p.Call(ovHwnd, 0x11) // WDA_EXCLUDEFROMCAPTURE
		} else {
			p.Call(ovHwnd, 0) // WDA_NONE
		}
	}
}

func overlayTick() {
	applyCaptureAffinity()
	o := getSettings().Overlay
	fg := diabloForeground()
	// trasparenza di tutto l'overlay
	a := clampInt(o.Opacity, 20, 100)
	if a != ovAlpha {
		ovAlpha = a
		pSetLayeredAttr.Call(ovHwnd, keyColor, uintptr(a*255/100), lwaColorKey|0x2) // COLORKEY | ALPHA
	}
	// tasto tenuto premuto: si possono spostare e bloccare i riquadri
	held := false
	if o.Enabled && o.MoveKey > 0 && (fg || o.Always || ovMove) {
		st, _, _ := pGetAsyncKeyState.Call(uintptr(o.MoveKey))
		held = st&0x8000 != 0
	}
	if held != ovMove {
		ovMove = held
		if !held && ovDrag != "" {
			ovDrag = ""
			pReleaseCapture.Call()
			saveSettings()
		}
		setClickable(ovEdit || ovMove || ovLootHover)
	}
	// col mouse sopra il riquadro "da farmare" l'overlay prende i clic (per le X), altrimenti
	// i clic passano al gioco
	hover := false
	if r, ok := ovHits["loot"]; ok && r.r > r.l && len(ovLootX) > 0 {
		var c struct{ x, y int32 }
		pGetCursorPosF.Call(uintptr(unsafe.Pointer(&c)))
		hover = c.x >= r.l && c.x <= r.r && c.y >= r.t && c.y <= r.b
	}
	if hover != ovLootHover {
		ovLootHover = hover
		setClickable(ovEdit || ovMove || ovLootHover)
	}
	show := o.Enabled && !ovHideAll && (o.Always || fg || ovEdit || ovMove)
	hot := o.Enabled && (o.Always || fg || ovEdit)
	setOverlayHotkeys(hot)
	if show != ovVisible {
		ovVisible = show
		if show {
			pShowWindow.Call(ovHwnd, 8) // SW_SHOWNA
		} else {
			pShowWindow.Call(ovHwnd, 0)
			if ovEdit {
				setOverlayEdit(false)
			}
		}
	}
	ovTicks++
	if show && (ovEdit || ovMove || ovTicks%10 == 0 || macroDirty.Swap(false)) { // una volta al secondo basta per i timer
		pInvalidateRect.Call(ovHwnd, 0, 0)
	}
}

var ovTicks int

func overlayHotkey(id int) {
	switch id {
	case 1:
		ovHideAll = !ovHideAll
	case 3:
		updateSettings(func(s *Settings) { s.Overlay.Timers.On = !s.Overlay.Timers.On })
	case 4:
		setOverlayEdit(!ovEdit)
	}
	overlayTick()
}

func ovWndProc(hwnd, msg, wparam, lparam uintptr) uintptr {
	switch msg {
	case 0x000F: // WM_PAINT
		var ps paintStruct
		hdc, _, _ := pBeginPaint.Call(hwnd, uintptr(unsafe.Pointer(&ps)))
		paintOverlay(hdc)
		pEndPaint.Call(hwnd, uintptr(unsafe.Pointer(&ps)))
		return 0
	case 0x0014: // WM_ERASEBKGND
		return 1
	case 0x0113: // WM_TIMER
		overlayTick()
		return 0
	case 0x0312: // WM_HOTKEY
		overlayHotkey(int(wparam))
		return 0
	case 0x0201: // WM_LBUTTONDOWN: X del riquadro "da farmare", lucchetto oppure inizia a trascinare un riquadro
		{
			x, y := int32(int16(lparam&0xFFFF))+ovWin.l, int32(int16(lparam>>16&0xFFFF))+ovWin.t
			for i, r := range ovLootX {
				if x >= r.l && x <= r.r && y >= r.t && y <= r.b {
					updateSettings(func(s *Settings) {
						if i < len(s.Overlay.Loot) {
							s.Overlay.Loot = append(s.Overlay.Loot[:i:i], s.Overlay.Loot[i+1:]...)
						}
					})
					pInvalidateRect.Call(hwnd, 0, 0)
					return 0
				}
			}
		}
		if ovEdit || ovMove {
			x, y := int32(int16(lparam&0xFFFF))+ovWin.l, int32(int16(lparam>>16&0xFFFF))+ovWin.t
			in := func(r rect) bool { return x >= r.l && x <= r.r && y >= r.t && y <= r.b }
			for key, r := range ovLocks {
				if in(r) {
					updateSettings(func(s *Settings) {
						w := widgetOf(&s.Overlay, key)
						w.Lock = !w.Lock
					})
					pInvalidateRect.Call(hwnd, 0, 0)
					return 0
				}
			}
			o := getSettings().Overlay
			for key, r := range ovHits {
				if !in(r) || widgetOf(&o, key).Lock {
					continue
				}
				ovDrag, ovDragDX, ovDragDY = key, x-r.l, y-r.t
				pSetCapture.Call(hwnd)
			}
		}
		return 0
	case 0x0200: // WM_MOUSEMOVE
		if ovDrag != "" {
			x, y := int32(int16(lparam&0xFFFF))+ovWin.l, int32(int16(lparam>>16&0xFFFF))+ovWin.t
			fx, fy := float64(x-ovDragDX)/float64(ovW), float64(y-ovDragDY)/float64(ovH)
			key := ovDrag
			setMu.Lock()
			w := widgetOf(&settings.Overlay, key)
			w.X, w.Y = fx, fy
			setMu.Unlock()
			pInvalidateRect.Call(hwnd, 0, 0)
		}
		return 0
	case 0x0202: // WM_LBUTTONUP
		if ovDrag != "" {
			ovDrag = ""
			pReleaseCapture.Call()
			saveSettings()
		}
		return 0
	}
	r, _, _ := pDefWindowProc.Call(hwnd, msg, wparam, lparam)
	return r
}

func startOverlay() {
	runtime.LockOSThread()
	hinst, _, _ := pGetModuleHandle.Call(0)
	cls, _ := syscall.UTF16PtrFromString("HellriseOverlay")
	title, _ := syscall.UTF16PtrFromString("Hellrise Overlay")
	wc := wndClassEx{lpfnWndProc: syscall.NewCallback(ovWndProc), hInstance: hinst, lpszClassName: cls}
	wc.cbSize = uint32(unsafe.Sizeof(wc))
	pRegisterClassEx.Call(uintptr(unsafe.Pointer(&wc)))
	ovW, ovH = screenSize()
	ovWin = rect{0, 0, ovW, ovH}
	ovHwnd, _, _ = pCreateWindowEx.Call(wsExLayered|wsExTransparent|wsExTopmost|wsExToolWindow|wsExNoActivate,
		uintptr(unsafe.Pointer(cls)), uintptr(unsafe.Pointer(title)), wsPopup, 0, 0, uintptr(ovW), uintptr(ovH), 0, 0, hinst, 0)
	if ovHwnd == 0 {
		log.Printf("overlay: finestra non creata")
		return
	}
	pSetLayeredAttr.Call(ovHwnd, keyColor, 255, lwaColorKey|0x2)
	applyCaptureAffinity()
	pSetTimer.Call(ovHwnd, 1, 100, 0)
	var m msgT
	for {
		r, _, _ := pGetMessage.Call(uintptr(unsafe.Pointer(&m)), 0, 0, 0)
		if int32(r) <= 0 {
			return
		}
		pTranslateMessage.Call(uintptr(unsafe.Pointer(&m)))
		pDispatchMessage.Call(uintptr(unsafe.Pointer(&m)))
	}
}
