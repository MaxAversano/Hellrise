'use strict';
// ---------------------------------------------------------------- eventi e mappa
const MTYPES = [
  ['World Boss', 'Boss del mondo', '#ff6a2b', IC.boss],
  ['Boss Lair', 'Covi dei boss', '#ff4a6a', '<svg viewBox="0 0 24 24"><path d="M4 4c1 5 3 7 6 8M20 4c-1 5-3 7-6 8M8 14h8l-1 6H9z"/></svg>'],
  ['Waygate', 'Portali', '#6fd3ff', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/></svg>'],
  ['Stronghold', 'Roccaforti', '#ffcf6a', '<svg viewBox="0 0 24 24"><path d="M4 20V8l3 2V6l3 2V4h4v4l3-2v4l3-2v12z"/></svg>'],
  ['Dungeon', 'Dungeon', '#e0b8ff', '<svg viewBox="0 0 24 24"><path d="M5 21V10a7 7 0 0 1 14 0v11M9 21v-6h6v6"/></svg>'],
  ['Altar of Lilith', 'Altari di Lilith', '#ff7b9a', '<svg viewBox="0 0 24 24"><path d="M12 3l5 7-5 11-5-11z"/></svg>'],
  ['Tenet of Akarat', 'Tenet di Akarat', '#9ef0c8', '<svg viewBox="0 0 24 24"><path d="M4 5h7a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-7"/><path d="M20 5v13h-7"/></svg>'],
];
PAGES.eventi = async main => {
  const ui = S.ui.ev ||= { off: { 'Altar of Lilith': true, 'Tenet of Akarat': true, Dungeon: true } };
  const evs = S.events?.events || [];
  main.innerHTML = `<div class="page">
    <div class="hdr"><div><h1 class="pt">Eventi e mappa</h1><p class="sub" style="margin:0">Boss del mondo${S.events?.bossSource ? ' (orari e zone da ' + esc(S.events.bossSource) + ')' : ''}, Maree infernali e Legioni · orari locali</p></div></div>
    <div class="esplit">
      <div class="glass elist">${evs.length ? evs.slice(0, 40).map(e => { const st = evState(e); return `<div class="erow ${st} ${e.guess ? 'guess' : ''}"><span class="ic k-${e.kind}">${IC[e.kind]}</span><div class="t"><b>${esc(e.kind === 'boss' ? e.title : (e.kind === 'helltide' ? 'Marea infernale' : 'Legione'))}</b><small>${e.zones?.length ? esc(zonesTxt(e.zones)) + ' · ' : ''}${dayLbl(e.start)} ${hhmm(e.start)}${e.guess ? ' · stimato' : ''}</small></div><div class="cd"><span data-cd="${e.start}" data-end="${e.end}">${st === 'live' ? 'in corso' : fmtLeft(e.start - nowS())}</span><small>${st === 'live' ? 'fino alle ' + hhmm(e.end) : ''}</small></div></div>`; }).join('') : `<div class="empty">${IC.warn}<span>Orari non disponibili</span></div>`}</div>
      <div class="glass mapwrap"><div class="map" id="map"><div class="tiles"></div><div class="pins"></div></div>
        <div class="mapui"><div class="glass" id="mfil"></div></div>
        <div class="zoom"><button data-z="1">+</button><button data-z="-1">−</button></div>
      </div>
    </div></div>`;
  let md, found = {};
  try { md = await api('/api/map'); found = await api('/api/mapfound'); } catch (e) { $('#map').innerHTML = `<div class="empty">${IC.warn}<span>Mappa non disponibile: ${esc(e.message)}</span></div>`; return; }
  const markers = md?.result?.pageContext?.markers || [];
  const nextBoss = evs.find(e => e.kind === 'boss' && evState(e) !== 'past' && e.zones?.length);
  const bossZones = new Set((nextBoss?.zones || []).map(z => z.name));
  mapView($('#map'), markers, found, ui, bossZones);
};

function mapView(el, markers, found, ui, bossZones) {
  const tiles = $('.tiles', el), pins = $('.pins', el);
  const proj = (lat, lng, z) => { const s = 256 * Math.pow(2, z); const x = (lng + 180) / 360 * s; const r = lat * Math.PI / 180; const y = (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * s; return [x, y]; };
  const v = S.ui.mapv ||= (() => { const [x1, y1] = proj(84, -95, 0), [x2, y2] = proj(-76, 135, 0); return { z: 2.2, cx: (x1 + x2) / 2, cy: (y1 + y2) / 2, fit: [x1, y1, x2, y2] }; })();
  const W = () => el.clientWidth, H = () => el.clientHeight;
  if (!v.fitted && W()) { const [x1, y1, x2, y2] = v.fit; v.z = Math.max(1, Math.min(6, Math.log2(Math.min(W() / (x2 - x1), H() / (y2 - y1))))); v.fitted = true; }
  const tileUrl = (z, x, y) => window.DEMO ? `https://sunderarmor.com/DIABLO4/VoHMap/${z}/${x}/${y}.jpg` : `/api/tile/${z}/${x}/${y}`;
  const tip = document.createElement('div'); tip.className = 'tip'; tip.style.display = 'none'; el.appendChild(tip);
  const counts = {};
  markers.forEach(m => { const c = counts[m.type] ||= { n: 0, f: 0 }; c.n++; if (found[m.id]) c.f++; });
  const fil = $('#mfil');
  const drawFil = () => {
    fil.innerHTML = `<div class="lbl" style="padding:2px 8px 6px">Filtri</div>` + MTYPES.map(([t, l, c, ic]) => `<div class="mf ${ui.off[t] ? 'off' : ''}" data-t="${t}"><span class="sw" style="color:${c}">${ic}</span>${l}<small>${counts[t] ? (t === 'World Boss' || t === 'Boss Lair' ? counts[t].n : counts[t].f + '/' + counts[t].n) : ''}</small></div>`).join('') + `<div class="muted" style="font-size:11px;padding:6px 8px 0">Clic su un'icona per segnarla come trovata</div>`;
    $$('.mf', fil).forEach(r => r.onclick = () => { ui.off[r.dataset.t] = !ui.off[r.dataset.t]; drawFil(); render(); });
  };
  const meta = Object.fromEntries(MTYPES.map(x => [x[0], x]));
  function render() {
    const zi = Math.max(0, Math.min(6, Math.round(v.z))), sc = Math.pow(2, v.z - zi), n = 1 << zi;
    const w = W(), h = H();
    const ox = w / 2 - v.cx * Math.pow(2, v.z), oy = h / 2 - v.cy * Math.pow(2, v.z);
    tiles.style.transform = `translate(${ox}px,${oy}px) scale(${sc})`;
    const tsz = 256 * sc;
    const x0 = Math.max(0, Math.floor(-ox / tsz)), x1 = Math.min(n - 1, Math.floor((w - ox) / tsz));
    const y0 = Math.max(0, Math.floor(-oy / tsz)), y1 = Math.min(n - 1, Math.floor((h - oy) / tsz));
    const want = new Set();
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) want.add(`${zi}/${x}/${y}`);
    $$('img', tiles).forEach(im => { if (!want.has(im.dataset.k)) im.remove(); else want.delete(im.dataset.k); });
    want.forEach(k => { const [z, x, y] = k.split('/').map(Number); const im = new Image(); im.dataset.k = k; im.src = tileUrl(z, x, y); im.style.left = x * 256 + 'px'; im.style.top = y * 256 + 'px'; im.draggable = false; tiles.appendChild(im); });
    // punti
    const html = [];
    for (const m of markers) {
      if (m.type === 'ZoneName') { const [x, y] = proj(m.coords[0], m.coords[1], v.z); html.push(`<div class="zlabel" style="left:${ox + x}px;top:${oy + y}px">${esc(m.name)}</div>`); continue; }
      if (ui.off[m.type] || !meta[m.type]) continue;
      const [x, y] = proj(m.coords[0], m.coords[1], v.z);
      const px = ox + x, py = oy + y;
      if (px < -30 || py < -30 || px > w + 30 || py > h + 30) continue;
      const [, , col, ic] = meta[m.type];
      const isWB = m.type === 'World Boss';
      const next = isWB && bossZones.has(m.zone);
      html.push(`<div class="pin ${isWB ? 't-wb' : ''} ${next ? 'next' : ''} ${found[m.id] ? 'found' : ''}" data-id="${m.id}" data-n="${esc(m.name)}" data-z="${esc(m.zone)}" data-t="${esc(m.type)}" style="left:${px}px;top:${py}px;color:${next ? '' : col}">${ic}</div>`);
    }
    pins.innerHTML = html.join('');
  }
  drawFil(); render();
  let drag = null;
  el.onmousedown = e => { if (e.button !== 0 || e.target.closest('.pin')) return; drag = { x: e.clientX, y: e.clientY, cx: v.cx, cy: v.cy, moved: false }; el.classList.add('drag'); };
  addEventListener('mousemove', e => { if (!drag || !document.body.contains(el)) return; const s = Math.pow(2, v.z); v.cx = drag.cx - (e.clientX - drag.x) / s; v.cy = drag.cy - (e.clientY - drag.y) / s; drag.moved = true; render(); });
  addEventListener('mouseup', () => { drag = null; el.classList.remove('drag'); });
  const zoomAt = (dz, cx, cy) => { const nz = Math.max(1, Math.min(6.4, v.z + dz)); const r = el.getBoundingClientRect(); const mx = (cx ?? r.left + r.width / 2) - r.left - r.width / 2, my = (cy ?? r.top + r.height / 2) - r.top - r.height / 2; const s0 = Math.pow(2, v.z), s1 = Math.pow(2, nz); v.cx += mx / s0 - mx / s1; v.cy += my / s0 - my / s1; v.z = nz; render(); };
  el.onwheel = e => { e.preventDefault(); zoomAt(e.deltaY < 0 ? .35 : -.35, e.clientX, e.clientY); };
  $$('.zoom button').forEach(b => b.onclick = () => zoomAt(+b.dataset.z * .6));
  pins.onmouseover = e => { const p = e.target.closest('.pin'); if (!p) { tip.style.display = 'none'; return; } const t = meta[p.dataset.t]; tip.innerHTML = `<b>${esc(p.dataset.t === 'World Boss' ? 'Boss del mondo · ' + p.dataset.n : p.dataset.n)}</b><br><span class="muted">${esc(t?.[1] || '')} · ${esc(p.dataset.z)}${p.classList.contains('found') ? ' · trovato' : ''}</span>`; tip.style.left = p.style.left; tip.style.top = p.style.top; tip.style.display = 'block'; };
  pins.onmouseleave = () => tip.style.display = 'none';
  pins.onclick = async e => { const p = e.target.closest('.pin'); if (!p || p.dataset.t === 'World Boss' || p.dataset.t === 'Boss Lair') return; const id = p.dataset.id; const on = !found[id]; if (on) found[id] = true; else delete found[id]; const c = counts[p.dataset.t]; c.f += on ? 1 : -1; p.classList.toggle('found', on); drawFil(); try { await post('/api/mapfound', { [id]: on }); } catch { } };
  new ResizeObserver(() => document.body.contains(el) && render()).observe(el);
}
