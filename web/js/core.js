'use strict';
// Hellrise · companion per Diablo IV

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const S = { st: null, page: '', season: 0, cls: localStorage.getItem('hr.cls') || 'barbarian', builds: {}, loot: {}, events: null, ui: {} };

async function api(path, opts) {
  try {
    const r = await fetch(path, opts);
    const ct = r.headers.get('content-type') || '';
    const body = ct.includes('json') ? await r.json() : null;
    if (!r.ok) throw new Error(body?.error || ('HTTP ' + r.status));
    return body;
  } catch (e) {
    if (window.DEMO) { const d = window.DEMO(path, opts); if (d !== undefined) return d; }
    throw e;
  }
}
const post = (path, body) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600); }
function openLink(u) { if (window.DEMO) window.open(u, '_blank'); else fetch('/api/open?u=' + encodeURIComponent(u)); }
function openGuide(u) { if (window.DEMO) window.open(u, '_blank'); else { BR.openUrl = u; location.hash = '#/build'; if (S.page === 'build') PAGES.build($('#main')); } }
async function copy(text, what) { try { await navigator.clipboard.writeText(text); toast((what || 'Testo') + ' copiato'); } catch { toast('Copia non riuscita'); } }
const lang = () => S.st?.settings?.lang || 'it';
const nm = (it, en) => (lang() === 'en' ? (en || it) : (it || en)) || '';
const sub = (it, en) => (lang() === 'en' ? (it && it !== en ? it : '') : (en && en !== it ? en : ''));

// ---------- icone ----------
const IC = {
  boss: '<svg viewBox="0 0 24 24"><path d="M12 3c-4.4 0-8 3.2-8 7.5 0 2.6 1.3 4.6 3 5.8V19a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-2.7c1.7-1.2 3-3.2 3-5.8C20 6.2 16.4 3 12 3z"/><circle cx="9" cy="11" r="1.6"/><circle cx="15" cy="11" r="1.6"/><path d="M10 21v-3M14 21v-3"/></svg>',
  helltide: '<svg viewBox="0 0 24 24"><path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3.5C10.5 9 11 5 12 2z"/></svg>',
  legion: '<svg viewBox="0 0 24 24"><path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2 8 12.7 4 8.8l5.5-.8z"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 3l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.4 6.8 19.2l1-5.9L3.5 9.2l5.9-.8z"/></svg>',
  ext: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
  sprout: '<svg viewBox="0 0 24 24"><path d="M12 21v-9M12 12C12 7 8 5 4 5c0 5 3 7 8 7zM12 14c0-4 3-6 8-6 0 4-3 6-8 6z"/></svg>',
  keyb: '<svg viewBox="0 0 24 24"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M7 14h10"/></svg>',
  warn: '<svg viewBox="0 0 24 24"><path d="M12 3l9.5 17h-19z"/><path d="M12 10v4M12 17.5v.01"/></svg>',
  refresh: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>',
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
  trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="9" r="2.5"/></svg>',
};
const CLASSES = [['barbarian', 'Barbarian'], ['druid', 'Druid'], ['necromancer', 'Necromancer'], ['rogue', 'Rogue'], ['sorcerer', 'Sorcerer'], ['spiritborn', 'Spiritborn'], ['paladin', 'Paladin'], ['warlock', 'Warlock']];
const clsName = c => { const it = S.st?.classesIt?.[c]; const en = (CLASSES.find(x => x[0] === c) || [, c])[1]; return nm(it, en); };
const clsIcon = (c, size) => CLASSES.some(x => x[0] === c) ? `<i class="clsi" style="--m:url(cls/${c}.png)${size ? `;width:${size}px;height:${size}px` : ''}"></i>` : '';
const tierCls = t => 'tier tier-' + (t === 'S+' ? 'Sp' : (/^[SABCDF]$/.test(t) ? t : 'q'));
const tierBadge = (t, c) => t && t !== '?' ? `<span class="${tierCls(t)}" title="Tier list di Rob2628">${esc(t)}</span>` : `<span class="notier" title="${t === '?' ? 'Tier list di Rob2628 ancora senza voti' : 'Non presente nella tier list di Rob2628'}">${c ? clsIcon(c, 16) : ''}</span>`;

// ---------- tempo ----------
function fmtLeft(s) {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}:${String(x).padStart(2, '0')}`;
}
const hhmm = t => new Date(t * 1000).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
const dayLbl = t => { const d = new Date(t * 1000), n = new Date(); const tm = new Date(n); tm.setDate(n.getDate() + 1); if (d.toDateString() === n.toDateString()) return 'oggi'; if (d.toDateString() === tm.toDateString()) return 'domani'; return d.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric' }); };
const dateLbl = t => t ? new Date(t * 1000).toLocaleDateString('it-IT', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
const nowS = () => Date.now() / 1000 + (S.clockSkew || 0);
const zonesTxt = z => (z || []).map(x => x.name).join(' · ');
function evState(e) { const n = nowS(); return n >= e.start && n < e.end ? 'live' : (n < e.start ? 'soon' : 'past'); }

// ---------- avvio ----------
async function boot() {
  embers();
  try { S.st = await api('/api/state'); } catch { S.st = { settings: {}, seasons: [] }; }
  applySettings();
  S.season = S.st.season || 0;
  renderSeasonPick();
  await loadEvents();
  setInterval(loadEvents, 60000);
  setInterval(tick, 1000);
  setInterval(poll, 3000);
  addEventListener('hashchange', route);
  route();
}
async function poll() {
  try {
    const st = await api('/api/state?s=' + dataSeason(S.season));
    const seasonsChanged = JSON.stringify(st.seasons) !== JSON.stringify(S.st.seasons);
    const namesArrived = !S.st.classesIt && st.classesIt;
    const dataArrived = (S.st.remote?.at || 0) !== (st.remote?.at || 0);
    S.st = st;
    if (seasonsChanged || dataArrived) { S.builds = {}; S.loot = {}; renderSeasonPick(); }
    // dati nuovi: si ridisegna solo se la pagina era ancora vuota (così la raccolta non fa saltare la pagina mentre la leggi)
    const waiting = !!document.querySelector('#main .empty, #main .skel, #main .glass.empty');
    if ((seasonsChanged || namesArrived || (dataArrived && ['build', 'drop', 'home'].includes(S.page) && waiting)) && !document.querySelector('input:focus,textarea:focus,select:focus')) { const y = $('#main').scrollTop; route(); if (!seasonsChanged) requestAnimationFrame(() => { $('#main').scrollTop = y; }); }
    updBar(st.update);
    collectBar(st.collector);
  } catch { }
}
function applySettings() {
  const s = S.st.settings || {};
  document.body.classList.toggle('frameless', !!S.st.frameless);
  document.body.classList.toggle('noblur', s.blur === false);
  document.body.classList.toggle('nomotion', s.motion === false);
  document.body.className = document.body.className.replace(/\bacc-\w+/g, '').trim();
  if (s.accent && s.accent !== 'ember') document.body.classList.add('acc-' + s.accent);
  const pc = $('#pinchip');
  if (pc) { const p = s.pinned; pc.hidden = !p?.url; if (p?.url) { pc.href = '#/b/' + encodeURIComponent(p.url); pc.innerHTML = `${clsIcon(p.cls, 15)}<span><small>In gioco</small>${esc(p.title)}</span>`; } }
}
function embers() {
  const box = $('#embers'); if (!box) return;
  for (let i = 0; i < 26; i++) {
    const b = document.createElement('b');
    b.style.left = Math.random() * 100 + '%';
    b.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px');
    b.style.animationDuration = (9 + Math.random() * 14) + 's';
    b.style.animationDelay = (-Math.random() * 20) + 's';
    const sz = 1.5 + Math.random() * 2.5; b.style.width = b.style.height = sz + 'px';
    box.appendChild(b);
  }
}
// stagioni mostrate: quella attuale e la prossima (anche se non ha ancora dati: si usano quelli attuali)
function liveSeasonN() { const l = S.st.seasons || []; return (l.find(x => x.live) || l.slice().sort((a, b) => b.n - a.n).find(x => !x.ptr) || l[0] || {}).n || 0; }
function dataSeason(n) { const l = S.st.seasons || []; if (l.some(x => x.n === n)) return n; const live = liveSeasonN(); return l.some(x => x.n === live) ? live : (l[0]?.n || n); }
function shownSeasons() {
  const live = liveSeasonN();
  if (!live) return [];
  const next = (S.st.seasons || []).find(x => x.n === live + 1);
  return [{ n: live, live: true }, next ? { ...next, ptr: true } : { n: live + 1, next: true }];
}
function renderSeasonPick() {
  const el = $('#seasonpick');
  const list = shownSeasons();
  if (!list.length) { el.innerHTML = `<button class="on">Nessuna stagione</button>`; return; }
  if (!list.find(x => x.n === S.season)) S.season = list[0].n;
  el.innerHTML = list.map(s => `<button data-s="${s.n}" class="${s.n === S.season ? 'on' : ''}" title="${s.next ? 'Stagione in arrivo: finché non escono le sue build e le sue tabelle, Hellrise mostra quelle della stagione attuale' : ''}">Stagione ${s.n}${s.ptr ? '<span class="tag ptr">PTR</span>' : s.next ? '<span class="tag ptr">PROSSIMA</span>' : '<span class="tag">LIVE</span>'}</button>`).join('');
  $$('button[data-s]', el).forEach(b => b.onclick = () => { S.season = +b.dataset.s; renderSeasonPick(); route(); });
}
function route() {
  const p = (location.hash.replace(/^#\/?/, '').split('/')[0]) || 'home';
  if ((S.page === 'build' || S.page === 'tier') && p !== S.page) browserHide();
  S.page = p;
  $$('#side a').forEach(a => a.classList.toggle('on', a.dataset.p === (p === 'b' || p === 'blist' ? 'build' : p === 'loott' ? 'drop' : p)));
  const fn = PAGES[p] || PAGES.home;
  setTimeout(cmpBar, 0);
  const main = $('#main');
  main.scrollTop = 0;
  fn(main);
}

// ---------- eventi ----------
async function loadEvents() {
  try { S.events = await api('/api/events'); if (S.events?.now) S.clockSkew = S.events.now - Date.now() / 1000; } catch { }
  renderNextChips();
}
function nextOf(kind) { return (S.events?.events || []).find(e => e.kind === kind && evState(e) !== 'past'); }
function renderNextChips() {
  const el = $('#nextev'); if (!S.events) { el.innerHTML = ''; return; }
  el.innerHTML = ['boss', 'helltide', 'legion'].map(k => { const e = nextOf(k); if (!e) return ''; const live = evState(e) === 'live'; return `<div class="chipev ${live ? 'live' : ''}" onclick="location.hash='#/eventi'" title="${esc(e.title)}${e.zones ? ' · ' + esc(zonesTxt(e.zones)) : ''}"><span class="ic k-${k}">${IC[k]}</span><span class="cl">${k === 'boss' ? esc(e.guess ? 'Boss' : e.title) : (k === 'helltide' ? 'Marea' : 'Legione')}</span> <b data-cd="${e.start}" data-end="${e.end}">${live ? 'in corso' : fmtLeft(e.start - nowS())}</b></div>`; }).join('');
}
function tick() {
  $$('[data-cd]').forEach(el => {
    const st = +el.dataset.cd, end = +el.dataset.end || st, n = nowS();
    el.textContent = n >= st && n < end ? (el.dataset.livefmt === 'left' ? 'termina tra ' + fmtLeft(end - n) : 'in corso') : fmtLeft(st - n);
  });
  $$('[data-bar]').forEach(el => { const st = +el.dataset.bar, end = +el.dataset.end, n = nowS(); const p = n >= st ? Math.min(100, (n - st) / (end - st) * 100) : 0; el.style.width = p + '%'; });
  if ((S.events?.events || []).some(e => e.end < nowS() - 2 && !e._gone)) { S.events.events.forEach(e => { if (e.end < nowS()) e._gone = true; }); S.events.events = S.events.events.filter(e => !e._gone); renderNextChips(); if (S.page === 'eventi' || S.page === 'home') route(); }
}

// ---------- dati ----------
async function getBuilds(season) {
  if (!S.builds[season]) S.builds[season] = (async () => {
    const d = await api('/api/builds?s=' + dataSeason(season));
    // stagione nuova (PTR): le fonti che non hanno ancora build mostrano quelle della stagione precedente
    const prev = (S.st.seasons || []).map(x => x.n).filter(n => n < season).sort((a, b) => b - a)[0];
    const meta = (S.st.seasons || []).find(x => x.n === season);
    if (prev && meta?.ptr) {
      try {
        const p = await api('/api/builds?s=' + prev);
        const have = new Set(d.builds.map(b => b.src + '|' + b.cls));
        const add = p.builds.filter(b => !have.has(b.src + '|' + b.cls)).map(b => ({ ...b, fromSeason: prev, tier: '' , tierNote: '', info: '' }));
        d.builds = d.builds.concat(add);
      } catch { }
    }
    return d;
  })().catch(e => { delete S.builds[season]; throw e; });
  return S.builds[season];
}
async function getLoot(season) {
  if (!S.loot[season]) S.loot[season] = api('/api/loot?s=' + dataSeason(season)).catch(e => { delete S.loot[season]; throw e; });
  return S.loot[season];
}
const plannerCache = {};
function getPlanner(id) { if (!plannerCache[id]) plannerCache[id] = api('/api/build?id=' + id).catch(e => { delete plannerCache[id]; throw e; }); return plannerCache[id]; }
function noData(msg) { return `<div class="glass empty">${IC.warn}<b>${esc(msg)}</b><span>Controlla il server in <a class="link" href="#/impostazioni">Impostazioni</a>.</span></div>`; }
