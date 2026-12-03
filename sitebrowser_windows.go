//go:build windows

package main

// Browser dei siti di build (Maxroll, D4Builds, Mobalytics) dentro la finestra di Hellrise:
// un secondo WebView2 sopra la pagina, nella zona che l'interfaccia gli indica. Usa il profilo
// di Hellrise, quindi non tocca i browser installati.

import (
	"encoding/json"
	"fmt"
	"log"
	"strings"
	"sync"
	"sync/atomic"
	"syscall"
	"time"
	"unsafe"
)

type brReq struct {
	URL  string
	R    rect
	Out  BrowserState
	Done bool
}

type BrowserState struct {
	Ready   bool   `json:"ready"`
	URL     string `json:"url"`
	Title   string `json:"title"`
	CanBack bool   `json:"canBack"`
	CanFwd  bool   `json:"canFwd"`
	Visible bool   `json:"visible"`
}

var br struct {
	sync.Mutex
	ctrl, wv uintptr
	creating bool
	visible  bool
	bounds   rect
	pending  string
	keep     []any
	textKeep []any
	before   map[uintptr]bool // finestre figlie prima di creare il browser
	child    uintptr          // la finestra del browser (va tenuta sopra la pagina dell'app)
}

var pGetWindow = u32.NewProc("GetWindow")

func childWindows(h uintptr) map[uintptr]bool {
	out := map[uintptr]bool{}
	c, _, _ := pGetWindow.Call(h, 5) // GW_CHILD
	for c != 0 {
		out[c] = true
		c, _, _ = pGetWindow.Call(c, 2) // GW_HWNDNEXT
	}
	return out
}

// il browser dei siti sta sopra la pagina dell'app
func brRaise() {
	if br.child == 0 && br.before != nil {
		for c := range childWindows(wvHwnd) {
			if !br.before[c] {
				br.child = c
			}
		}
	}
	if br.child != 0 {
		pSetWindowPos.Call(br.child, 0, 0, 0, 0, 0, 0x0001|0x0002|0x0010) // HWND_TOP, NOSIZE|NOMOVE|NOACTIVATE
	}
}

// chiamata dall'interfaccia (thread HTTP): esegue l'operazione sul thread della finestra
func browserOp(op int, u string, r rect) (BrowserState, bool) {
	wvMu.Lock()
	h := wvHwnd
	wvMu.Unlock()
	if h == 0 || wvEnv == 0 {
		return BrowserState{}, false
	}
	req := &brReq{URL: u, R: r}
	pSendMessage.Call(h, wmApp+2, uintptr(op), uintptr(unsafe.Pointer(req)))
	return req.Out, req.Done
}

func coStr(p uintptr) string {
	if p == 0 {
		return ""
	}
	s := utf16At(p)
	pCoTaskMemFree.Call(p)
	return s
}

var pCoTaskMemFree = ole32.NewProc("CoTaskMemFree")

func brNavigate(wv uintptr, u string) {
	if wv == 0 || u == "" {
		return
	}
	p, _ := syscall.UTF16PtrFromString(u)
	comCall(wv, 5, uintptr(unsafe.Pointer(p)))
}

func brHandle(op int, lp uintptr) uintptr {
	req := (*brReq)(unsafe.Pointer(lp))
	req.Done = true
	switch op {
	case brShow, brNav:
		if op == brShow {
			br.bounds = req.R
			br.visible = true
		}
		if br.ctrl == 0 {
			if req.URL != "" {
				br.pending = req.URL
			}
			brCreate()
			break
		}
		if op == brShow {
			comCall(br.ctrl, 6, uintptr(unsafe.Pointer(&br.bounds))) // put_Bounds
			comCall(br.ctrl, 4, 1)                                   // put_IsVisible
		}
		if req.URL != "" {
			brNavigate(br.wv, req.URL)
		}
	case brText:
		if !brStartText() {
			req.Done = false
		}
		return 0
	case brHide:
		br.visible = false
		if br.ctrl != 0 {
			comCall(br.ctrl, 4, 0)
		}
	case brBack:
		if br.wv != 0 {
			comCall(br.wv, 40)
		}
	case brFwd:
		if br.wv != 0 {
			comCall(br.wv, 41)
		}
	case brReload:
		if br.wv != 0 {
			comCall(br.wv, 31)
		}
	}
	// stato attuale (indirizzo, titolo, avanti/indietro)
	st := BrowserState{Ready: br.wv != 0, Visible: br.visible}
	if br.wv != 0 {
		var p uintptr
		comCall(br.wv, 4, uintptr(unsafe.Pointer(&p))) // get_Source
		st.URL = coStr(p)
		p = 0
		comCall(br.wv, 48, uintptr(unsafe.Pointer(&p))) // get_DocumentTitle
		st.Title = coStr(p)
		var b int32
		comCall(br.wv, 38, uintptr(unsafe.Pointer(&b)))
		st.CanBack = b != 0
		b = 0
		comCall(br.wv, 39, uintptr(unsafe.Pointer(&b)))
		st.CanFwd = b != 0
	}
	req.Out = st
	return 0
}

// crea il secondo WebView2 (una volta sola)
func brCreate() {
	if br.creating || wvEnv == 0 || wvHwnd == 0 {
		return
	}
	br.creating = true
	br.before = childWindows(wvHwnd)
	var ctrlH *comHandler
	ctrlH = newHandler(func(this, hr, ctrl uintptr) uintptr {
		br.creating = false
		if hr != 0 || ctrl == 0 {
			return 0
		}
		comCall(ctrl, 1) // AddRef
		var wv uintptr
		comCall(ctrl, 25, uintptr(unsafe.Pointer(&wv))) // get_CoreWebView2
		if wv == 0 {
			return 0
		}
		br.ctrl, br.wv = ctrl, wv
		var st uintptr
		comCall(wv, 3, uintptr(unsafe.Pointer(&st))) // get_Settings
		if st != 0 {
			comCall(st, 10, 0) // niente barra di stato
		}
		// i link che aprirebbero una nuova finestra restano qui dentro
		nw := newHandler(func(this, sender, args uintptr) uintptr {
			if args == 0 {
				return 0
			}
			var p uintptr
			comCall(args, 3, uintptr(unsafe.Pointer(&p))) // get_Uri
			u := coStr(p)
			if strings.HasPrefix(u, "http") {
				comCall(args, 6, 1) // put_Handled
				brNavigate(br.wv, u)
			}
			return 0
		})
		br.keep = append(br.keep, nw)
		var tok int64
		comCall(wv, 44, uintptr(unsafe.Pointer(nw)), uintptr(unsafe.Pointer(&tok))) // add_NewWindowRequested
		brAdblock(wv)
		comCall(ctrl, 6, uintptr(unsafe.Pointer(&br.bounds)))
		if br.visible {
			comCall(ctrl, 4, 1)
		} else {
			comCall(ctrl, 4, 0)
		}
		brRaise()
		log.Printf("browser dei siti pronto (finestra 0x%x)", br.child)
		u := br.pending
		if u == "" {
			u = "https://maxroll.gg/d4/build-guides"
		}
		brNavigate(wv, u)
		return 0
	})
	br.keep = append(br.keep, ctrlH)
	comCall(wvEnv, 3, wvHwnd, uintptr(unsafe.Pointer(ctrlH))) // CreateCoreWebView2Controller
}

// testo della pagina aperta (per capire quali oggetti usa una build su qualsiasi sito)
var brTextCh = make(chan string, 1)

var brScript = `(function(){try{return (document.body?document.body.innerText:'').slice(0,300000)}catch(e){return ''}})()`

const brHostsJS = `(function(){try{if(!window.__hrAdTest){window.__hrAdTest='attesa';var sc=document.createElement('script');sc.onload=function(){window.__hrAdTest='caricato'};sc.onerror=function(){window.__hrAdTest='bloccato'};sc.src='https://securepubads.g.doubleclick.net/tag/js/gpt.js?hr='+Date.now();document.head.appendChild(sc)}var h={};performance.getEntriesByType('resource').forEach(function(e){try{var u=new URL(e.name);h[u.hostname]=(h[u.hostname]||0)+1}catch(x){}});document.querySelectorAll('iframe').forEach(function(f){try{var u=new URL(f.src);h['iframe:'+u.hostname]=1}catch(x){}});return JSON.stringify({test:window.__hrAdTest,hosts:h})}catch(e){return ''}})()`

func brStartText() bool {
	if br.wv == 0 {
		return false
	}
	h := newHandler(func(this, hr, res uintptr) uintptr {
		out := ""
		if hr == 0 && res != 0 {
			var s string
			if json.Unmarshal([]byte(utf16At(res)), &s) == nil {
				out = s
			}
		}
		select {
		case brTextCh <- out:
		default:
		}
		return 0
	})
	br.textKeep = append(br.textKeep, h) // solo questi si possono buttare: gli altri restano registrati
	if len(br.textKeep) > 50 {
		br.textKeep = br.textKeep[len(br.textKeep)-20:]
	}
	js, _ := syscall.UTF16PtrFromString(brScript)
	comCall(br.wv, 29, uintptr(unsafe.Pointer(js)), uintptr(unsafe.Pointer(h)))
	return true
}

func browserHosts() string {
	brScript = brHostsJS
	defer func() {
		brScript = `(function(){try{return (document.body?document.body.innerText:'').slice(0,300000)}catch(e){return ''}})()`
	}()
	return browserText() + fmt.Sprintf(" bloccate=%d senza-risposta=%d", atomic.LoadInt64(&adBlocked), atomic.LoadInt64(&adNoResp))
}

func browserText() string {
	select { // svuota un risultato vecchio
	case <-brTextCh:
	default:
	}
	wvMu.Lock()
	h := wvHwnd
	wvMu.Unlock()
	if h == 0 {
		return ""
	}
	req := &brReq{}
	pSendMessage.Call(h, wmApp+2, brText, uintptr(unsafe.Pointer(req)))
	if !req.Done {
		return ""
	}
	select {
	case t := <-brTextCh:
		return t
	case <-time.After(4 * time.Second):
		return ""
	}
}

// ---------- niente pubblicità nei siti aperti dentro Hellrise ----------

// domini che servono pubblicità e tracciamento pubblicitario
var adHosts = []string{
	"doubleclick.net", "googlesyndication.com", "googleadservices.com", "adservice.google.", "googletagservices.com",
	"amazon-adsystem.com", "adnxs.com", "rubiconproject.com", "pubmatic.com", "openx.net", "casalemedia.com", "indexww.com",
	"criteo.com", "criteo.net", "taboola.com", "outbrain.com", "nitropay.com", "nitroflare", "playwire.com", "intergient.com",
	"fuseplatform.net", "adsafeprotected.com", "moatads.com", "advertising.com", "yieldmo.com", "sharethrough.com",
	"33across.com", "teads.tv", "smartadserver.com", "media.net", "lijit.com", "sovrn.com", "3lift.com", "triplelift.com",
	"gumgum.com", "kargo.com", "connatix.com", "primis.tech", "vidazoo.com", "aniview.com", "adform.net", "id5-sync.com",
	"ezoic.net", "ezojs.com", "venatus.com", "venatusmedia.com", "snigel.com", "snigelweb.com", "freestar.com", "freestar.io",
	"pbstck.com", "carbonads.com", "buysellads.com", "doubleverify.com", "adlightning.com", "confiant-integrations.net",
	"insticator.com", "minutemedia-prebid.com", "adthrive.com", "raptive.com", "cafemedia.com", "mediavine.com",
	"adsrvr.org", "bidswitch.net", "contextweb.com", "districtm.io", "emxdgt.com", "e-planning.net", "richaudience.com",
	"seedtag.com", "smaato.net", "spotxchange.com", "springserve.com", "stickyadstv.com", "teads.com", "trustx.org",
	"unrulymedia.com", "yieldlab.net", "zemanta.com", "admanmedia.com", "adpushup.com", "pubmine.com", "ad-delivery.net",
	"adsco.re", "adkernel.com", "betweendigital.com", "onetag-sys.com", "sonobi.com", "synacor.com", "undertone.com",
	"videoplaza.tv", "imasdk.googleapis.com", "fundingchoicesmessages.google.com", "quantserve.com", "scorecardresearch.com",
	"amplify.outbrain.com", "cdn.adligature.com", "hb.vntsm.com", "vntsm.com",
	"clean.gg", "hyth.io", "pxtrkapp.com", "script.ac", "dnacdn.net", "amx1.net", "semasio.net", "360yield.com", "inmobi.com",
	"the-ozone-project.com", "liadm.com", "adsystem.com", "adtrafficquality.google", "pagead2.googlesyndication.com",
	"tpc.googlesyndication.com", "ad.doubleclick.net", "securepubads.g.doubleclick.net", "rlcdn.com", "bidr.io", "3lift.com",
	"lkqd.net", "adition.com", "improvedigital.com", "yieldlove.com", "yieldlove-ad-serving.net", "prebid.org",
	"admixer.net", "ads.yahoo.com", "advertising.yahoo.com", "adkernel.com", "rtbhouse.com", "creativecdn.com", "exelator.com",
	"mathtag.com", "agkn.com", "tapad.com", "eyeota.net", "bluekai.com", "demdex.net", "krxd.net", "crwdcntrl.net",
	"turn.com", "mookie1.com", "everesttech.net", "w55c.net", "adhigh.net", "sharethrough.com", "flashtalking.com",
	"innovid.com", "serving-sys.com", "sizmek.com", "jivox.com", "celtra.com", "adroll.com", "nexac.com", "playwire.net",
	"aditude.io", "aditude.cloud", "htlbid.com", "publift.com", "fuse-cloud.com", "pubgalaxy.com", "galaxy-ads.com",
	"admiral.com", "getadmiral.com", "admiralcdn.com", "blockadblock.com", "detectadblock.com", "pv-track.com",
	"ziffstatic.com", "zdbb.net", "yellowblue.io", "nexx360.io", "cpmstar.com", "ttdcdn.org", "streamrail.com", "id5-tech.io",
	"mivarquen.xyz", "merequartz.com", "bidpapers.com", "btloader.com", "dns-finder.com", "atmtd.com", "loopme.me",
	"adx.opera.com", "a-mo.net", "seedtag.com", "adsrvr.org", "openwebmp.com", "openx.com", "sync.inmobi.com",
}

// regole per il browser: ogni dominio pubblicitario (e i suoi sottodomini) non si risolve
func adHostRules() string {
	var b strings.Builder
	seen := map[string]bool{}
	for _, h := range adHosts {
		if strings.HasSuffix(h, ".") {
			h += "com"
		}
		if seen[h] {
			continue
		}
		seen[h] = true
		if b.Len() > 0 {
			b.WriteByte(',')
		}
		b.WriteString("MAP " + h + " ~NOTFOUND,MAP *." + h + " ~NOTFOUND")
	}
	return b.String()
}

var adBlocked, adNoResp int64

var deadURL, _ = syscall.UTF16PtrFromString("https://0.0.0.0/")

func isAdURL(u string) bool {
	h := u
	if i := strings.Index(h, "://"); i >= 0 {
		h = h[i+3:]
	}
	if i := strings.IndexAny(h, "/?#"); i >= 0 {
		h = h[:i]
	}
	h = strings.ToLower(h)
	for _, a := range adHosts {
		if strings.HasSuffix(a, ".") {
			if strings.Contains(h, a) {
				return true
			}
			continue
		}
		if h == a || strings.HasSuffix(h, "."+a) {
			return true
		}
	}
	return false
}

// regole grafiche: nascondono gli spazi pubblicitari che restano vuoti
const adCSS = `ins.adsbygoogle,[id^="google_ads"],[id^="div-gpt-ad"],[class*="adsbygoogle"],[id*="nitropay"],[class*="nitropay"],
[class*="vm-placement"],[id*="vm-placement"],[class*="venatus"],[id*="venatus"],[data-ad-slot],[data-adunit],[data-google-query-id],
[class~="ad"],[class~="ads"],[class~="ad-container"],[class~="ad-slot"],[class~="ad-wrapper"],[class~="ad-banner"],[class~="adsbox"],
[class~="advertisement"],[class~="sticky-ad"],[class~="video-ad"],[id~="advertisement"],[aria-label="Advertisement"],[aria-label="advertisement"],
iframe[src*="doubleclick"],iframe[id^="google_ads"],iframe[src*="googlesyndication"]
{display:none!important;visibility:hidden!important;height:0!important;min-height:0!important;max-height:0!important}`

func brAdblock(wv uintptr) {
	// 1) le richieste verso i server pubblicitari non partono
	f, _ := syscall.UTF16PtrFromString("*")
	comCall(wv, 57, uintptr(unsafe.Pointer(f)), 0) // AddWebResourceRequestedFilter("*", tutti i tipi)
	reason, _ := syscall.UTF16PtrFromString("Blocked")
	hdr, _ := syscall.UTF16PtrFromString("")
	rh := newHandler(func(this, sender, args uintptr) uintptr {
		if args == 0 {
			return 0
		}
		var req uintptr
		comCall(args, 3, uintptr(unsafe.Pointer(&req))) // get_Request
		if req == 0 {
			return 0
		}
		var p uintptr
		comCall(req, 3, uintptr(unsafe.Pointer(&p))) // get_Uri
		if u := coStr(p); isAdURL(u) {
			atomic.AddInt64(&adBlocked, 1)
			comCall(req, 4, uintptr(unsafe.Pointer(deadURL))) // put_Uri: la richiesta va a vuoto
			var resp uintptr
			comCall(wvEnv, 4, 0, 403, uintptr(unsafe.Pointer(reason)), uintptr(unsafe.Pointer(hdr)), uintptr(unsafe.Pointer(&resp))) // CreateWebResourceResponse
			if resp != 0 {
				comCall(args, 5, resp) // put_Response
				comCall(resp, 2)
			} else {
				atomic.AddInt64(&adNoResp, 1)
			}
		}
		comCall(req, 2) // Release
		return 0
	})
	br.keep = append(br.keep, rh)
	var tok int64
	comCall(wv, 55, uintptr(unsafe.Pointer(rh)), uintptr(unsafe.Pointer(&tok))) // add_WebResourceRequested
	// 2) dentro la pagina: gli script e i riquadri pubblicitari non vengono aggiunti, le loro richieste
	// falliscono, e gli spazi rimasti vuoti si nascondono
	hosts, _ := json.Marshal(adHosts)
	js := `(function(){if(window.__hrNoAds)return;window.__hrNoAds=1;var H=` + string(hosts) + `;
function bad(u){try{if(!u)return false;var h=new URL(String(u),location.href).hostname.toLowerCase();for(var i=0;i<H.length;i++){var a=H[i];if(a.charAt(a.length-1)=='.'){if(h.indexOf(a)>=0)return true}else if(h==a||h.slice(-a.length-1)=='.'+a)return true}}catch(e){}return false}
function badNode(n){try{var t=n&&n.tagName;if(t=='SCRIPT'||t=='IFRAME'||t=='IMG'||t=='LINK')return bad(n.src||n.href||n.getAttribute&&n.getAttribute('src'))}catch(e){}return false}
var ap=Node.prototype.appendChild,ib=Node.prototype.insertBefore,rc=Node.prototype.replaceChild;
Node.prototype.appendChild=function(n){if(badNode(n))return n;return ap.apply(this,arguments)};
Node.prototype.insertBefore=function(n){if(badNode(n))return n;return ib.apply(this,arguments)};
Node.prototype.replaceChild=function(n){if(badNode(n))return n;return rc.apply(this,arguments)};
['HTMLScriptElement','HTMLIFrameElement','HTMLImageElement'].forEach(function(k){var P=window[k]&&window[k].prototype;if(!P)return;var d=Object.getOwnPropertyDescriptor(P,'src');if(!d||!d.set)return;Object.defineProperty(P,'src',{get:d.get,set:function(v){if(bad(v)){d.set.call(this,'about:blank');return}d.set.call(this,v)},configurable:true})});
var sa=Element.prototype.setAttribute;Element.prototype.setAttribute=function(k,v){if((k=='src'||k=='href')&&bad(v)&&/^(SCRIPT|IFRAME|IMG|LINK)$/.test(this.tagName))return;return sa.apply(this,arguments)};
var of=window.fetch;if(of)window.fetch=function(u){var x=u&&u.url||u;if(bad(x))return Promise.reject(new TypeError('blocked'));return of.apply(this,arguments)};
var xo=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u){if(bad(u)){this.__hrBad=1}return xo.apply(this,arguments)};
var xs=XMLHttpRequest.prototype.send;XMLHttpRequest.prototype.send=function(){if(this.__hrBad){try{this.abort()}catch(e){}return}return xs.apply(this,arguments)};
var sb=navigator.sendBeacon&&navigator.sendBeacon.bind(navigator);if(sb)navigator.sendBeacon=function(u){if(bad(u))return true;return sb.apply(null,arguments)};
var c=` + strconvQuote(adCSS) + `;function add(){if(document.getElementById('hr-noads'))return;var s=document.createElement('style');s.id='hr-noads';s.textContent=c;ap.call(document.head||document.documentElement,s)}add();document.addEventListener('DOMContentLoaded',add);
function kill(n){try{if(n.tagName=='SCRIPT'&&bad(n.src)){n.type='javascript/blocked';n.remove()}else if((n.tagName=='IFRAME'||n.tagName=='IMG')&&bad(n.src)){n.remove()}}catch(e){}}
new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){if(n.nodeType==1){kill(n);if(n.querySelectorAll)n.querySelectorAll('script[src],iframe[src]').forEach(kill)}})})}).observe(document.documentElement,{childList:true,subtree:true});
function sweep(){try{document.querySelectorAll('iframe,script[src]').forEach(function(n){if(bad(n.src))n.remove()})}catch(e){}}document.addEventListener('DOMContentLoaded',sweep);setInterval(sweep,2000);
})();`
	p, _ := syscall.UTF16PtrFromString(js)
	done := newHandler(func(this, hr, id uintptr) uintptr { return 0 })
	br.keep = append(br.keep, done)
	comCall(wv, 27, uintptr(unsafe.Pointer(p)), uintptr(unsafe.Pointer(done))) // AddScriptToExecuteOnDocumentCreated
}

func strconvQuote(s string) string {
	b, _ := json.Marshal(s)
	return string(b)
}
