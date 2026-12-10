'use strict';
// ---------------------------------------------------------------- chi droppa cosa
PAGES.drop = async main => {
  const ui = S.ui.drop ||= { q: '', cls: '', boss: '', fav: false, cat: '' };
  main.innerHTML = `<div class="page">
    <div class="hdr"><div><h1 class="pt">Loot table</h1><p class="sub" style="margin:0" id="dsrc">Dove si trova ogni unico e mitico · stagione ${S.season || '—'}</p></div></div>
    <div class="glass lootov" id="lootov"></div>
    <div class="glass bigsearch">${IC.search}<input id="dq" placeholder="Cerca un unico, un mitico o un materiale (italiano o inglese)…" value="${esc(ui.q)}"><kbd>Esc</kbd></div>
    <div class="row wrap" style="gap:8px;margin-bottom:14px">
      <div class="seg" id="dcls"><button data-v="" class="${!ui.cls ? 'on' : ''}">Tutte le classi</button>${CLASSES.map(([c]) => `<button data-v="${c}" class="${ui.cls === c ? 'on' : ''}" title="${esc(clsName(c))}">${clsIcon(c, 16)}</button>`).join('')}</div>
      <div class="seg" id="dcat" style="flex-wrap:wrap">${[['', 'Tutti'], ...ITEMCATS].map(([v, l]) => `<button data-v="${v}" class="${(ui.cat || '') === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <label class="tog" style="padding:0 6px"><input type="checkbox" id="dfav" ${ui.fav ? 'checked' : ''}><i></i><b style="font-size:13px">Solo seguiti</b></label>
      <span class="sp"></span><span class="muted" id="dcount" style="font-size:12.5px"></span>
    </div>
    <div class="dsplit"><div id="dres"><div class="skel" style="height:300px"></div></div><div class="glass dprev" id="dprev"></div></div></div>`;
  let L;
  try { L = await getLoot(S.season); } catch (e) { $('#dres').innerHTML = noData(e.message); return; }
  if (L.sources?.length) $('#dsrc').textContent = `Dove si trova ogni unico e mitico · stagione ${S.season} · fonti: ${L.sources.join(', ')}${L.ptr ? ' · dati del PTR' : ''}`;
  const favs = new Set(S.st.settings?.favorites || []);
  const bossById = Object.fromEntries((L.bosses || []).map(b => [b.id, b]));
  const draw = () => {
    const q = norm(ui.q);
    let items = L.items.filter(it => !it.mat);
    if (ui.cls) items = items.filter(it => !it.classes?.length || it.classes.includes(ui.cls) || it.sources.some(s => s.cls === ui.cls));
    if (ui.boss) items = items.filter(it => it.sources.some(s => s.boss === ui.boss));
    if (ui.fav) items = items.filter(it => favs.has(it.key || it.en));
    if (q) items = items.filter(it => norm(it.name).includes(q) || norm(it.en).includes(q) || norm(it.type).includes(q));
    if (ui.cat === 'mitici') items = items.filter(it => it.mythic); else if (ui.cat) items = items.filter(it => (it.cat || 'altro') === ui.cat && !it.mythic);
    $('#dcount').textContent = `${items.length} oggetti`;
    const shown = items.slice(0, 150);
    const b = ui.boss ? bossById[ui.boss] : null;
    $('#dres').innerHTML = (b ? `<div class="glass card" style="margin-bottom:14px"><h2>${IC.boss.replace('<svg', '<svg width="18" height="18"')} ${esc(b.name)}<span class="sp"></span><button class="btn sm ghost" id="dclr">Tutti i boss ✕</button></h2>${b.location ? `<div class="muted" style="font-size:12.5px">${IC.pin.replace('<svg', '<svg width="13" height="13"')} ${esc(b.location)}</div>` : ''}${b.info?.length ? `<div class="info">${b.info.map(x => `<div>${esc(x)}</div>`).join('')}</div>` : ''}${b.summon?.length ? `<div class="row wrap" style="gap:6px;margin-top:8px"><span class="lbl">Evocazione e rune</span>${b.summon.map(x => `<span class="badge">${esc(x)}</span>`).join('')}</div>` : ''}</div>` : '') +
      (shown.length ? groupByCat(shown).map(([cat, list]) => `<div class="lbl" style="margin:16px 2px 8px">${esc(catLabel(cat))} · ${list.length}</div><div class="ditems">${list.map((it, i) => itemCard(it, i, favs, bossById)).join('')}</div>`).join('') : `<div class="glass empty">${IC.search}<span>Nessun oggetto trovato${q ? ` per “${esc(ui.q)}”` : ''}</span></div>`) +
      (items.length > shown.length ? `<div class="muted" style="text-align:center;margin-top:12px">…e altri ${items.length - shown.length}: affina la ricerca</div>` : '');
    $('#dclr')?.addEventListener('click', () => { ui.boss = ''; draw(); drawBosses(); });
    $$('.star', $('#dres')).forEach(s => s.onclick = async ev => { ev.stopPropagation(); const k = s.dataset.k; favs.has(k) ? favs.delete(k) : favs.add(k); s.classList.toggle('on', favs.has(k)); try { const st = await post('/api/settings', { favorites: [...favs] }); S.st.settings = st; } catch { } });
    $$('.src[data-b]', $('#dres')).forEach(s => s.onclick = () => { ui.boss = s.dataset.b; draw(); drawBosses(); $('#main').scrollTop = 0; });
    $$('.ditem', $('#dres')).forEach(c => c.onclick = () => { ui.sel = c.dataset.key; $$('.ditem', $('#dres')).forEach(x => x.classList.toggle('sel', x === c)); drawPrev(); });
    $$('.ovadd', $('#dres')).forEach(bt => bt.onclick = async ev => { ev.stopPropagation(); const it = L.items.find(x => (x.key || x.en) === bt.dataset.ov); if (!it) return; await lootToggle(lootRow(it, bossById)); draw(); drawOv(); });
  };
  const drawOv = () => {
    const l = S.st.settings.overlay?.loot || [];
    const on = !!S.st.settings.overlay?.lootBox?.on;
    $('#lootov').innerHTML = `<div class="row wrap" style="gap:8px;align-items:center"><b style="font-size:13px">Nell'overlay in gioco</b><span class="muted" style="font-size:12px">${l.length ? l.length + ' oggetti · in partita li togli con la ✕' : 'Premi “+ overlay” su un oggetto per vederlo in gioco mentre farmi'}</span><span class="sp"></span>${l.length ? `<label class="tog" style="padding:0"><input type="checkbox" id="lovon" ${on ? 'checked' : ''}><i></i><b style="font-size:12.5px">Mostra</b></label><button class="btn sm ghost" id="lovclr">Svuota</button>` : ''}</div>${l.length ? `<div class="lochips">${l.map((x, i) => `<span class="lochip k-${x.kind || 'unique'}" title="${esc(x.where || '')}">${esc(x.n)}<b data-i="${i}">✕</b></span>`).join('')}</div>` : ''}`;
    $$('.lochip b', $('#lootov')).forEach(x => x.onclick = async () => { await lootSave(l.filter((_, j) => j !== +x.dataset.i)); draw(); drawOv(); });
    $('#lovclr')?.addEventListener('click', async () => { await lootSave([]); draw(); drawOv(); });
    $('#lovon')?.addEventListener('change', async e => { const o = { ...(S.st.settings.overlay || {}) }; o.lootBox = { ...(o.lootBox || {}), on: e.target.checked }; S.st.settings = await post('/api/settings', { overlay: o }); });
  };
  drawOv();
  const drawBosses = () => { };
  const drawPrev = async () => {
    const box = $('#dprev');
    const it = L.items.find(x => (x.key || x.en) === ui.sel);
    if (!it) { box.innerHTML = `<div class="muted" style="padding:16px;font-size:13px;line-height:1.5">Clicca un oggetto per vederne l'anteprima: potere, statistiche e dove trovarlo.</div>`; return; }
    const srcs = {};
    it.sources.forEach(x => { (srcs[x.boss] ||= []).push(x); });
    const where = Object.keys(srcs).map(bid => bossById[bid] || { name: bid, kind: 'special' });
    const head = `<div class="dph ${it.mythic ? 'mythic' : ''}"><b>${esc(nm(it.name, it.en))}</b><small>${esc([it.mythic ? 'Unico mitico' : 'Unico', it.type].filter(Boolean).join(' · '))}</small>${sub(it.name, it.en) ? `<small class="muted">${esc(sub(it.name, it.en))}</small>` : ''}${it.classes?.length && it.classes.length < 8 ? `<div class="row wrap" style="gap:4px;margin-top:6px">${it.classes.map(c => `<span class="badge">${clsIcon(c, 13)} ${esc(clsName(c))}</span>`).join('')}</div>` : ''}</div>`;
    const btns = `<div class="row wrap" style="gap:6px;margin:10px 0"><button class="btn sm ${lootIn(it) ? 'pri' : ''}" id="dpov">${lootIn(it) ? '✓ Nell\'overlay' : '+ Overlay'}</button><button class="btn sm ghost" id="dpfav">${favs.has(it.key || it.en) ? '★ Seguito' : '☆ Segui'}</button></div>`;
    const wh = `<div class="lbl" style="margin-top:12px">Dove si trova</div>${where.map(bo => `<div class="dpw" data-b="${esc(bo.id || '')}"><b>${esc(bo.name)}</b>${bo.location ? `<small>${esc(bo.location)}</small>` : ''}${bo.summon ? `<small>Evocazione: ${esc(bo.summon)}</small>` : ''}</div>`).join('') || '<div class="muted" style="font-size:12.5px">Drop casuale nelle attività di fine gioco.</div>'}`;
    box.innerHTML = head + btns + `<div id="dpbody"><div class="skel" style="height:90px"></div></div>` + wh;
    const bind = () => {
      $('#dpov').onclick = async () => { await lootToggle(lootRow(it, bossById)); draw(); drawOv(); drawPrev(); };
      $('#dpfav').onclick = async () => { const k = it.key || it.en; favs.has(k) ? favs.delete(k) : favs.add(k); try { S.st.settings = await post('/api/settings', { favorites: [...favs] }); } catch { } draw(); drawPrev(); };
      $$('.dpw[data-b]', box).forEach(r => r.onclick = () => { if (!r.dataset.b) return; ui.boss = r.dataset.b; draw(); $('#main').scrollTop = 0; });
    };
    bind();
    let p = null;
    if (it.key) { try { p = await api('/api/item?k=' + encodeURIComponent(it.key)); } catch { } }
    if (ui.sel !== (it.key || it.en)) return;
    $('#dpbody').innerHTML = p && (p.power || p.stats?.length) ? `${p.stats?.length ? `<div class="dpstats">${p.stats.map(x => `<div>◆ ${esc(x)}</div>`).join('')}</div>` : ''}${p.power ? `<div class="dppow">${esc(p.power)}</div>` : ''}${p.flavor ? `<div class="dpfl">${esc(p.flavor)}</div>` : ''}` : '<div class="muted" style="font-size:12.5px">Dettagli non disponibili per questo oggetto.</div>';
  };
  draw(); drawPrev();
  const inp = $('#dq');
  inp.oninput = () => { ui.q = inp.value; draw(); };
  inp.onkeydown = e => { if (e.key === 'Escape') { inp.value = ''; ui.q = ''; draw(); } };
  $$('#dcls button').forEach(b => b.onclick = () => { ui.cls = b.dataset.v; $$('#dcls button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  $('#dfav').onchange = e => { ui.fav = e.target.checked; draw(); };
  $$('#dcat button').forEach(b => b.onclick = () => { ui.cat = b.dataset.v; $$('#dcat button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
  setTimeout(() => inp.focus(), 50);
};
const ITEMCATS = [['mitici', 'Mitici'], ['armi', 'Armi'], ['mano secondaria', 'Mano secondaria'], ['elmi', 'Elmi'], ['torso', 'Torso'], ['guanti', 'Guanti'], ['pantaloni', 'Pantaloni'], ['stivali', 'Stivali'], ['amuleti', 'Amuleti'], ['anelli', 'Anelli'], ['talismani', 'Talismani'], ['altro', 'Altro']];
const catLabel = c => (ITEMCATS.find(x => x[0] === c) || [, 'Altro'])[1];
function groupByCat(items) {
  const g = {};
  for (const it of items) { const c = it.mythic ? 'mitici' : (it.cat || 'altro'); (g[c] ||= []).push(it); }
  return ITEMCATS.map(([c]) => [c, g[c]]).filter(x => x[1]?.length);
}
const lootIn = it => (S.st.settings.overlay?.loot || []).some(x => norm(x.n) === norm(nm(it.name, it.en)));
function lootRow(it, bossById) {
  const where = [...new Set(it.sources.map(s => bossById[s.boss]?.name).filter(Boolean))].slice(0, 3).join(' · ');
  return { name: nm(it.name, it.en), where, kind: it.mythic ? 'mythic' : it.mat ? 'mat' : 'unique' };
}
function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`]/g, "'"); }
function itemCard(it, i, favs, bossById) {
  const k = it.key || it.en;
  const srcs = {};
  it.sources.forEach(s => { (srcs[s.boss] ||= []).push(s); });
  return `<div class="glass ditem ${it.mythic ? 'mythic' : ''} ${S.ui.drop?.sel === k ? 'sel' : ''}" data-key="${esc(k)}" style="cursor:pointer"><div class="n"><b>${esc(nm(it.name, it.en))}</b><button class="ovadd ${lootIn(it) ? 'on' : ''}" data-ov="${esc(k)}" title="Mostralo nell'overlay in gioco (lo togli con la ✕ mentre giochi)">${lootIn(it) ? '✓ overlay' : '+ overlay'}</button><button class="star ${favs.has(k) ? 'on' : ''}" data-k="${esc(k)}" title="Segui">${IC.star}</button></div>
    <div class="en">${esc([it.type, sub(it.name, it.en)].filter(Boolean).join(' · '))}${it.classes?.length && it.classes.length < 8 ? ' · ' + it.classes.map(clsName).join(', ') : ''}</div>
    <div class="srcs">${Object.entries(srcs).slice(0, 4).map(([bid, list]) => { const b = bossById[bid] || { name: bid, kind: 'special' }; const cl = [...new Set(list.map(x => x.cls).filter(Boolean))]; return `<div class="src" data-b="${esc(bid)}" style="cursor:pointer"><span class="bi" style="${b.kind !== 'boss' ? 'background:rgba(255,255,255,.07);color:var(--ink2)' : ''}">${(b.kind === 'boss' ? IC.boss : IC.star).replace('<svg', '<svg')}</span><div><div>${esc(b.name)}${cl.length ? ` <small>· ${cl.map(clsName).join(', ')}</small>` : ''}</div>${b.location ? `<small>${esc(b.location)}</small>` : ''}</div></div>`; }).join('')}</div></div>`;
}
