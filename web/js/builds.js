'use strict';
// ---------------------------------------------------------------- build
PAGES.blist = async main => {
  const ui = S.ui.build ||= { type: 'Endgame', src: 'all', variant: 0 };
  main.innerHTML = `<div class="page">
    <div class="hdr"><div><h1 class="pt">Elenco build</h1><p class="sub" style="margin:0">Maxroll, D4Builds e Mobalytics, con la tier list di Rob2628 · stagione ${S.season || '—'}</p></div><span class="sp"></span><a class="btn" href="#/build">🌐 Sfoglia i siti</a></div>
    <div id="saved"></div>
    <div class="classes">${CLASSES.map(([c]) => `<div class="cls ${c === S.cls ? 'on' : ''}" data-c="${c}"><span class="ci">${clsIcon(c)}</span>${esc(clsName(c))}</div>`).join('')}</div>
    <div id="lvb"></div>
    <div class="row wrap" style="gap:8px;margin-bottom:12px">
      <div class="seg" id="btype">${['Endgame', 'Leveling', 'Tutte'].map(t => `<button data-v="${t}" class="${ui.type === t ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div class="seg" id="bsrc">${[['all', 'Tutte le fonti'], ['Maxroll', 'Maxroll'], ['D4Builds', 'D4Builds'], ['Mobalytics', 'Mobalytics']].map(([v, l]) => `<button data-v="${v}" class="${ui.src === v ? 'on' : ''}">${l}</button>`).join('')}</div>
      <span class="sp"></span><span class="muted" id="bcount" style="font-size:12.5px"></span>
    </div>
    <div class="bgrid" id="blist"><div class="skel" style="height:300px;grid-column:1/-1"></div></div></div>`;
  renderSaved($('#saved'));
  $$('.cls', main).forEach(el => el.onclick = () => { setCls(el.dataset.c); PAGES.build(main); });
  $$('#btype button').forEach(b => b.onclick = () => { ui.type = b.dataset.v; PAGES.build(main); });
  $$('#bsrc button').forEach(b => b.onclick = () => { ui.src = b.dataset.v; PAGES.build(main); });
  let data;
  try { data = await getBuilds(S.season); } catch (e) { $('#blist').innerHTML = noData(e.message); return; }
  ui.all = data.builds;
  const lv = levelingPick(data, S.cls);
  $('#lvb').innerHTML = lv ? `<div class="glass lvbanner"><span class="ic">${IC.sprout}</span><div style="flex:1"><div class="lbl">Leveling consigliato per ${esc(clsName(S.cls))}</div><div style="font:600 17px/1.3 var(--serif);margin-top:3px">${esc(lv.title)} ${lv.tier ? tierBadge(lv.tier) : ''}</div><div class="muted" style="font-size:12.5px">${esc(lv.info || '')}${lv.src === 'Rob2628' ? ' · dalla tier list leveling di Rob2628' : ''}</div></div>${lv.maxroll ? `<button class="btn" id="lvopen">Apri su Hellrise</button>` : ''}${lv.url ? `<button class="btn ghost" id="lvlink">${IC.ext} Guida</button>` : ''}</div>` : '';
  if (lv?.url) $('#lvlink').onclick = () => openGuide(lv.url);
  if (lv?.maxroll) $('#lvopen').onclick = () => { ui.variantName = 'level'; openBuildPage(lv.maxroll); };
  let list = data.builds.filter(b => b.cls === S.cls);
  if (ui.type !== 'Tutte') list = list.filter(b => ui.type === 'Leveling' ? /level/i.test(b.type) : !/level/i.test(b.type));
  if (ui.src !== 'all') list = list.filter(b => b.src === ui.src);
  const tv = { 'S+': 0, S: 1, A: 2, B: 3, C: 4, D: 5 };
  list.sort((a, b) => ((a.fromSeason ? 1 : 0) - (b.fromSeason ? 1 : 0)) || ((tv[a.tier] ?? 9) - (tv[b.tier] ?? 9)) || ((a.src === 'Maxroll' ? 0 : 1) - (b.src === 'Maxroll' ? 0 : 1)) || ((b.likes || 0) - (a.likes || 0)) || ((b.updated || 0) - (a.updated || 0)));
  $('#bcount').textContent = `${list.length} build`;
  if (!list.length) { $('#blist').innerHTML = `<div class="empty" style="grid-column:1/-1">${IC.search}<span>Nessuna build con questi filtri</span></div>`; return; }
  $('#blist').innerHTML = list.map((b, i) => buildCard(b, i)).join('');
  $$('#blist .bcard').forEach(el => el.onclick = ev => { const b = list[+el.dataset.i]; if (ev.target.closest('.bstar')) { toggleSave(b); el.querySelector('.bstar').classList.toggle('on', isSaved(b.url)); renderSaved($('#saved')); return; } openBuildPage(b); });
};
function buildCard(b, i) {
  const sv = savedOf(b.url);
  const changed = sv && sv.seen && b.updated && b.updated > sv.seen;
  return `<div class="bcard glass" data-i="${i}">${tierBadge(b.tier, b.cls)}<div class="t"><b>${esc(b.title)}</b><div class="meta"><span class="badge src-${b.src}">${b.src}</span>${b.fromSeason ? `<span class="badge">S${b.fromSeason}</span>` : ''}<span class="badge ${/level/i.test(b.type) ? 'lv' : 'eg'}">${esc(b.type)}</span>${b.author ? `<span>${esc(b.author)}</span>` : ''}${b.likes ? `<span>♥ ${b.likes}</span>` : ''}</div>${b.updated ? `<div class="upd ${changed ? 'new' : ''}">${changed ? '● aggiornata ' : 'aggiornata '}${dateLbl(b.updated)}</div>` : ''}</div><button class="bstar ${sv ? 'on' : ''}" title="${sv ? 'Togli dalle build salvate' : 'Salva questa build'}">${IC.star}</button></div>`;
}

// ---------- build salvate (con variante e scheda scelte), solo su questo PC ----------
const savedList = () => S.st.settings?.savedBuilds || [];
const savedOf = url => savedList().find(x => x.url === url);
const isSaved = url => !!savedOf(url);
async function saveList(list) { try { S.st.settings = await post('/api/settings', { savedBuilds: list }); } catch (e) { toast(e.message); } }
function toggleSave(b) {
  let list = savedList().slice();
  if (isSaved(b.url)) { list = list.filter(x => x.url !== b.url); toast('Build tolta dalle salvate'); }
  else { const ui = S.ui.build || {}; list.unshift({ url: b.url, src: b.src, title: b.title, cls: b.cls, type: b.type, season: b.fromSeason || S.season, profile: b.profile || '', variant: ui.openUrl === b.url ? (ui.variant || 0) : 0, tab: ui.openUrl === b.url ? (ui.btab || 'gear') : 'gear', at: Math.floor(Date.now() / 1000), seen: b.updated || 0 }); toast('Build salvata'); }
  S.st.settings.savedBuilds = list;
  saveList(list);
}
let savedT;
function touchSaved(url, patch) {
  const list = savedList().map(x => x.url === url ? { ...x, ...patch } : x);
  if (JSON.stringify(list) === JSON.stringify(savedList())) return;
  S.st.settings.savedBuilds = list;
  clearTimeout(savedT); savedT = setTimeout(() => saveList(list), 800);
}
async function savedWithUpdates() {
  const list = savedList();
  const seasons = [...new Set(list.map(x => x.season))];
  const by = {};
  for (const n of seasons) { try { (await getBuilds(n)).builds.forEach(b => { by[b.url] = b; }); } catch { } }
  // la prima data conosciuta fa da riferimento: da lì in poi ogni modifica viene segnalata
  list.forEach(x => { if (!x.seen && by[x.url]?.updated) touchSaved(x.url, { seen: by[x.url].updated }); });
  return list.map(x => ({ ...x, cur: by[x.url] || null, changed: !!(x.seen && by[x.url]?.updated && by[x.url].updated > x.seen) }));
}
async function renderSaved(el, compact) {
  if (!el) return;
  const list = savedList();
  if (!list.length) { el.innerHTML = compact ? '<div class="muted">Nessuna build salvata: usa la stella ☆ su una build.</div>' : ''; return; }
  const rows = await savedWithUpdates();
  const n = rows.filter(r => r.changed).length;
  el.innerHTML = `${compact ? '' : `<div class="lbl" style="margin:0 2px 8px">Le tue build salvate · ${rows.length}${n ? ` · <span style="color:var(--acc2)">${n} aggiornate</span>` : ''}</div>`}<div class="${compact ? 'mini' : 'savedrow'}">${rows.map((r, i) => `<div class="${compact ? 'mrow' : 'sbuild glass'} ${r.changed ? 'chg' : ''}" data-i="${i}">${compact ? '' : `<span class="ci">${clsIcon(r.cls, 18)}</span>`}<div class="t"><b>${esc(r.title)}</b><small>${esc(r.src)} · ${esc(clsName(r.cls))} · S${r.season}${r.cur?.updated ? ` · ${r.changed ? '<span class="nw">aggiornata ' + dateLbl(r.cur.updated) + '</span>' : 'agg. ' + dateLbl(r.cur.updated)}` : ''}${r.note ? `<br><i class="snote">${esc(r.note.length > 60 ? r.note.slice(0, 60) + '…' : r.note)}</i>` : ''}</small></div></div>`).join('')}</div>`;
  $$('[data-i]', el).forEach(d => d.onclick = () => { const r = rows[+d.dataset.i]; const b = r.cur || { src: r.src, title: r.title, cls: r.cls, type: r.type, url: r.url, profile: r.profile }; if (r.season !== S.season) { S.season = r.season; renderSeasonPick(); } setCls(r.cls); openBuildPage(b); });
}

function openBuildPage(b) {
  const ui = S.ui.build ||= { type: 'Endgame', src: 'all', variant: 0 };
  ui.cur = b;
  if (ui.openUrl !== b.url) { ui.variant = 0; ui.btab = 'gear'; ui.variantFor = null; }
  const sv = savedOf(b.url);
  if (sv && ui.openUrl !== b.url) { ui.variant = sv.variant || 0; ui.btab = sv.tab || 'gear'; ui.variantFor = b.url; }
  ui.openUrl = b.url;
  location.hash = '#/b/' + encodeURIComponent(b.url);
}
PAGES.b = async main => {
  const ui = S.ui.build ||= { type: 'Endgame', src: 'all', variant: 0 };
  const url = decodeURIComponent(location.hash.replace(/^#\/b\//, ''));
  let b = keyU(ui.cur?.url) === keyU(url) ? ui.cur : null;
  for (const n of [S.season, ...(S.st.seasons || []).map(x => x.n)]) { if (b) break; try { const d = await getBuilds(n); if (n === S.season) ui.all = d.builds; b = d.builds.find(x => keyU(x.url) === keyU(url)); } catch { } }
  if (!b) { const sv = savedList().find(x => keyU(x.url) === keyU(url)); if (sv) b = { src: sv.src, title: sv.title, cls: sv.cls, type: sv.type, url: sv.url, profile: sv.profile }; }
  if (!b) { location.hash = '#/blist'; return; }
  if (ui.openUrl !== url) openBuildPage(b);
  ui.cur = b;
  main.innerHTML = `<div class="page"><div class="row" style="gap:8px;margin-bottom:12px"><button class="btn" id="bback">← Torna alle build</button><span class="muted" style="font-size:12.5px">${esc(clsName(b.cls))} · stagione ${b.fromSeason || S.season}</span></div><div class="glass bdetail" id="bdet"></div></div>`;
  $('#bback').onclick = () => { location.hash = '#/blist'; };
  const sv = savedOf(url);
  if (sv && b.updated && b.updated > (sv.seen || 0)) { if (sv.seen) toast('Questa build è stata aggiornata il ' + dateLbl(b.updated)); touchSaved(url, { seen: b.updated }); }
  showBuild(b);
};

// ---------------------------------------------------------------- utilità delle build
const keyU = u => String(u || '').replace(/[?#].*$/, '').replace(/\/$/, '');

const SLOT_KEYS = ['LMB', 'RMB', '1', '2', '3', '4'];
const STOPW = new Set(['barb', 'barbarian', 'druid', 'necro', 'necromancer', 'rogue', 'sorc', 'sorcerer', 'spiritborn', 'paladin', 'pala', 'warlock', 'build', 'guide', 'endgame', 'leveling', 'the', 'of', 'and', 'season', 'starter', 'pushing', 'speedfarm']);
const kw = t => String(t || '').toLowerCase().match(/[a-z0-9]+/g)?.filter(w => w.length > 2 && !STOPW.has(w)) || [];
function similarMaxroll(b) {
  const words = new Set(kw(b.title));
  if (!words.size) return null;
  let best = null, bestN = 0;
  for (const x of S.ui.build.all || []) {
    if (x.src !== 'Maxroll' || !x.profile || x.cls !== b.cls) continue;
    if (/level/i.test(x.type) !== /level/i.test(b.type) && /level/i.test(b.type)) continue;
    const n = kw(x.title).filter(w => words.has(w)).length;
    if (n > bestN) { best = x; bestN = n; }
  }
  return best;
}
