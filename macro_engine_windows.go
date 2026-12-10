package main

import (
	"log"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"
)

// Motore delle macro: legge i tasti attivatori ogni 4 ms e, mentre Diablo IV è in primo piano, preme i tasti
// delle azioni con SendInput (codici di scansione, come una tastiera vera). Si ferma da solo se Diablo perde
// il primo piano, se premi il tasto di emergenza o se spegni le macro.

var (
	winmm            = syscall.NewLazyDLL("winmm.dll")
	pSendInput       = u32.NewProc("SendInput")
	pMapVirtualKey   = u32.NewProc("MapVirtualKeyW")
	pTimeBeginPeriod = winmm.NewProc("timeBeginPeriod")
	macroDirty       atomic.Bool
)

func macroChanged() { macroDirty.Store(true) }

type input40 [40]byte

func kbInput(vk uint16, up bool) input40 {
	var in input40
	*(*uint32)(unsafe.Pointer(&in[0])) = 1          // INPUT_KEYBOARD
	sc, _, _ := pMapVirtualKey.Call(uintptr(vk), 4) // MAPVK_VK_TO_VSC_EX
	flags := uint32(0x0008)                         // KEYEVENTF_SCANCODE
	if sc&0xFF00 == 0xE000 || sc&0xFF00 == 0xE100 {
		flags |= 0x0001 // tasto esteso (frecce, Ins, Canc, Ctrl/Alt destro…)
	}
	if up {
		flags |= 0x0002
	}
	*(*uint16)(unsafe.Pointer(&in[8])) = vk
	*(*uint16)(unsafe.Pointer(&in[10])) = uint16(sc & 0xFF)
	*(*uint32)(unsafe.Pointer(&in[12])) = flags
	return in
}

func mouseInput(vk uint16, up bool) input40 {
	var in input40 // INPUT_MOUSE = 0
	var flags, data uint32
	switch vk {
	case 0x01:
		flags = 0x0002
	case 0x02:
		flags = 0x0008
	case 0x04:
		flags = 0x0020
	case 0x05, 0x06:
		flags, data = 0x0080, uint32(vk-4) // XBUTTON1 / XBUTTON2
	}
	if up {
		flags <<= 1
	}
	*(*uint32)(unsafe.Pointer(&in[16])) = data
	*(*uint32)(unsafe.Pointer(&in[20])) = flags
	return in
}

func sendKey(vk uint16, up bool) {
	in := kbInput(vk, up)
	if isMouseVK(vk) {
		in = mouseInput(vk, up)
	}
	pSendInput.Call(1, uintptr(unsafe.Pointer(&in)), 40)
}

// conteggio dei tasti tenuti giù: due azioni con Shift non si rilasciano lo Shift a vicenda
var held struct {
	sync.Mutex
	n map[uint16]int
}

func keyDown(vk uint16) {
	held.Lock()
	if held.n == nil {
		held.n = map[uint16]int{}
	}
	held.n[vk]++
	first := held.n[vk] == 1
	held.Unlock()
	if first {
		sendKey(vk, false)
	}
}

func keyUp(vk uint16) {
	held.Lock()
	last := false
	if held.n[vk] > 0 {
		held.n[vk]--
		last = held.n[vk] == 0
	}
	held.Unlock()
	if last {
		sendKey(vk, true)
	}
}

func releaseAll() {
	held.Lock()
	var ks []uint16
	for k, n := range held.n {
		if n > 0 {
			ks = append(ks, k)
		}
	}
	held.n = map[uint16]int{}
	held.Unlock()
	for _, k := range ks {
		sendKey(k, true)
	}
}

func keyIsDown(vk uint16) bool {
	r, _, _ := pGetAsyncKeyState.Call(uintptr(vk))
	return r&0x8000 != 0
}

// un attivatore acceso: una goroutine per ogni azione, ferma con stop
type runBind struct {
	stop chan struct{}
	wg   sync.WaitGroup
}

func startBind(b MacroBind, trig uint16) *runBind {
	rb := &runBind{stop: make(chan struct{})}
	for _, a := range b.Actions {
		if !a.On {
			continue
		}
		mods, key, ok := parseMacroKey(a.Key)
		if !ok || key == trig {
			continue
		}
		rb.wg.Add(1)
		go func(a MacroAction) {
			defer rb.wg.Done()
			down := func() {
				for _, m := range mods {
					keyDown(m)
				}
				keyDown(key)
			}
			up := func() {
				keyUp(key)
				for i := len(mods) - 1; i >= 0; i-- {
					keyUp(mods[i])
				}
			}
			if a.Mode == "hold" {
				down()
				<-rb.stop
				up()
				return
			}
			hold := time.Duration(clampInt(a.HoldMs, 1, 5000)) * time.Millisecond
			every := time.Duration(a.RepeatMs) * time.Millisecond
			t := time.NewTimer(0)
			<-t.C
			for {
				start := time.Now()
				down()
				t.Reset(hold)
				select {
				case <-t.C:
					up()
				case <-rb.stop:
					t.Stop()
					up()
					return
				}
				if a.RepeatMs <= 0 {
					return
				}
				wait := every - time.Since(start)
				if wait < time.Millisecond {
					wait = time.Millisecond
				}
				t.Reset(wait)
				select {
				case <-t.C:
				case <-rb.stop:
					t.Stop()
					return
				}
			}
		}(a)
	}
	return rb
}

func (rb *runBind) end() {
	close(rb.stop)
	rb.wg.Wait()
}

func startMacroEngine() {
	pTimeBeginPeriod.Call(1)
	macroReload()
	go macroLoop()
}

func macroLoop() {
	defer func() {
		if r := recover(); r != nil {
			log.Printf("macro: errore %v", r)
			releaseAll()
		}
	}()
	running := map[string]*runBind{}
	prev := map[uint16]bool{}
	var fgAt time.Time
	fg := false
	stopAll := func() {
		if len(running) == 0 {
			return
		}
		for id, rb := range running {
			rb.end()
			delete(running, id)
		}
		releaseAll()
		macroCur.Lock()
		macroCur.running = map[string]bool{}
		macroCur.Unlock()
		macroChanged()
	}
	tk := time.NewTicker(4 * time.Millisecond)
	defer tk.Stop()
	for range tk.C {
		macroCur.RLock()
		set, p := macroCur.set, macroCur.profile
		macroCur.RUnlock()
		if !set.On || p == nil {
			stopAll()
			clear(prev)
			time.Sleep(150 * time.Millisecond)
			continue
		}
		if time.Since(fgAt) > 150*time.Millisecond {
			fgAt = time.Now()
			nf := set.Anywhere || diabloForeground()
			if nf != fg {
				fg = nf
				macroCur.Lock()
				macroCur.fg = fg
				macroCur.Unlock()
				macroChanged()
			}
		}
		if !fg {
			stopAll()
			clear(prev)
			continue
		}
		// tasto di emergenza
		if _, pk, ok := parseMacroKey(set.Panic); ok {
			d := keyIsDown(pk)
			if d && !prev[pk] {
				stopAll()
				log.Printf("macro: fermate con il tasto di emergenza")
			}
			prev[pk] = d
		}
		changed := false
		live := map[string]bool{}
		for _, b := range p.Binds {
			if !b.On {
				continue
			}
			_, trig, ok := parseMacroKey(b.Trigger)
			if !ok {
				continue
			}
			live[b.ID] = true
			d := keyIsDown(trig)
			was := prev[trig]
			prev[trig] = d
			rb := running[b.ID]
			want := rb != nil
			if b.TMode == "hold" {
				want = d
			} else if d && !was {
				want = rb == nil
			}
			if want && rb == nil {
				running[b.ID] = startBind(b, trig)
				changed = true
			} else if !want && rb != nil {
				rb.end()
				delete(running, b.ID)
				changed = true
			}
		}
		for id, rb := range running { // attivatore tolto o spento dal profilo mentre girava
			if !live[id] {
				rb.end()
				delete(running, id)
				changed = true
			}
		}
		if changed {
			if len(running) == 0 {
				releaseAll()
			}
			r := map[string]bool{}
			for id := range running {
				r[id] = true
			}
			macroCur.Lock()
			macroCur.running = r
			macroCur.Unlock()
			macroChanged()
		}
	}
}

// la spia in gioco: profilo in uso e attivatori accesi
func drawMacro(hdc uintptr, o OverlaySet, sc func(float64) int32, k float64) rect {
	prof, names, on := macroRunningNames()
	if !on {
		return rect{}
	}
	macroCur.RLock()
	fg := macroCur.fg
	macroCur.RUnlock()
	label := "MACRO · " + strings.ToUpper(prof)
	if !fg {
		label += " · IN PAUSA"
	}
	w := sc(250)
	rowH := sc(22)
	h := sc(30) + rowH*int32(len(names))
	if len(names) > 0 {
		h += sc(6)
	}
	x, y := widgetOrigin(o.MacroBox, w, h)
	border := cBorder
	if len(names) > 0 {
		border = cAcc
	}
	ovRound(hdc, rect{x, y, x + w, y + h}, sc(14), cPanel, border)
	dot := cMute
	if len(names) > 0 {
		dot = cAcc2
	}
	ovText(hdc, "●", rect{x + sc(10), y + sc(4), x + sc(26), y + sc(28)}, dot, ovFont(int(11*k), true), dtLeft)
	ovText(hdc, label, rect{x + sc(26), y + sc(5), x + w - sc(10), y + sc(28)}, cMute, ovFont(int(10.5*k), true), dtLeft|0x8000)
	ry := y + sc(28)
	for _, n := range names {
		ovText(hdc, n, rect{x + sc(14), ry, x + w - sc(10), ry + rowH}, cInk, ovFont(int(12*k), true), dtLeft|0x8000)
		ry += rowH
	}
	return rect{x, y, x + w, y + h}
}
