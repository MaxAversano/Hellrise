package main

import (
	"log"
	"runtime"
	"sync/atomic"
	"syscall"
	"unsafe"
)

// Tasti fisici letti con gli hook di basso livello di Windows: vedono i tasti prima del gioco (anche se Diablo
// usa il raw input) e distinguono i tasti premuti da te da quelli inviati dalle macro, che vengono ignorati.

var (
	pSetWindowsHookEx = u32.NewProc("SetWindowsHookExW")
	pCallNextHookEx   = u32.NewProc("CallNextHookEx")
	physKey           [256]atomic.Bool
	hookOK            atomic.Bool
)

func setPhys(vk uint32, down bool) {
	if vk > 255 {
		return
	}
	physKey[vk].Store(down)
	switch vk { // Shift/Ctrl/Alt sinistro o destro valgono anche come "Shift/Ctrl/Alt"
	case 0xA0, 0xA1:
		physKey[0x10].Store(physKey[0xA0].Load() || physKey[0xA1].Load())
	case 0xA2, 0xA3:
		physKey[0x11].Store(physKey[0xA2].Load() || physKey[0xA3].Load())
	case 0xA4, 0xA5:
		physKey[0x12].Store(physKey[0xA4].Load() || physKey[0xA5].Load())
	}
}

func kbHook(code int, wp, lp uintptr) uintptr {
	if code >= 0 {
		vk := *(*uint32)(unsafe.Pointer(lp))
		flags := *(*uint32)(unsafe.Pointer(lp + 8))
		if flags&0x10 == 0 { // non iniettato
			switch wp {
			case 0x100, 0x104:
				setPhys(vk, true)
			case 0x101, 0x105:
				setPhys(vk, false)
			}
		}
	}
	r, _, _ := pCallNextHookEx.Call(0, uintptr(code), wp, lp)
	return r
}

func mouseHook(code int, wp, lp uintptr) uintptr {
	if code >= 0 {
		data := *(*uint32)(unsafe.Pointer(lp + 8))
		flags := *(*uint32)(unsafe.Pointer(lp + 12))
		if flags&0x01 == 0 {
			switch wp {
			case 0x201, 0x202:
				setPhys(0x01, wp == 0x201)
			case 0x204, 0x205:
				setPhys(0x02, wp == 0x204)
			case 0x207, 0x208:
				setPhys(0x04, wp == 0x207)
			case 0x20B, 0x20C:
				if x := data >> 16; x == 1 || x == 2 {
					setPhys(4+x, wp == 0x20B)
				}
			}
		}
	}
	r, _, _ := pCallNextHookEx.Call(0, uintptr(code), wp, lp)
	return r
}

func startInputHooks() {
	runtime.LockOSThread()
	hinst, _, _ := pGetModuleHandle.Call(0)
	k, _, e1 := pSetWindowsHookEx.Call(13, syscall.NewCallback(kbHook), hinst, 0)
	m, _, e2 := pSetWindowsHookEx.Call(14, syscall.NewCallback(mouseHook), hinst, 0)
	if k == 0 || m == 0 {
		log.Printf("macro: hook dei tasti non installati (%v / %v), uso la lettura semplice", e1, e2)
		return
	}
	hookOK.Store(true)
	log.Printf("macro: hook tastiera e mouse attivi")
	var msg msgT
	for {
		r, _, _ := pGetMessage.Call(uintptr(unsafe.Pointer(&msg)), 0, 0, 0)
		if int32(r) <= 0 {
			hookOK.Store(false)
			return
		}
	}
}
