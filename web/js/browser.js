'use strict';
// ---------------------------------------------------------------- build: i siti dentro l'app
const SITES = [['maxroll', 'Maxroll', 'https://maxroll.gg/d4/build-guides'], ['d4builds', 'D4Builds', 'https://d4builds.gg/'], ['mobalytics', 'Mobalytics', 'https://mobalytics.gg/diablo-4/builds'], ['infinity', 'InfinityBuilds', 'https://infinitybuilds.gg/']];
const siteOf = u => /maxroll\.gg/.test(u) ? 'maxroll' : /d4builds\.gg/.test(u) ? 'd4builds' : /mobalytics\.gg/.test(u) ? 'mobalytics' : /infinitybuilds\.gg/.test(u) ? 'infinity' : '';
var BR = { url: '', timer: 0, ro: null, sideFor: '', openUrl: '' };
function browserHide() { clearInterval(BR.timer); BR.ro?.disconnect(); BR.ro = null; fetch('/api/browser?op=hide').catch(() => { }); }
async function browserCall(op, extra = '') { const r = await fetch('/api/browser?op=' + op + extra); if (!r.ok) throw new Error('browser non disponibile'); return r.json(); }
const TIERSITES = [['maxroll', 'Maxroll', 'https://maxroll.gg/d4/tierlists/endgame-tier-list'], ['d4builds', 'D4Builds', 'https://d4builds.gg/tierlist/'], ['mobalytics', 'Mobalytics', 'https://mobalytics.gg/diablo-4/tier-list'], ['infinity', 'InfinityBuilds', 'https://infinitybuilds.gg/en/tier-list/endgame']];
PAGES.build = main => browserPage(main, SITES, 'browserHome');
PAGES.tier = main => browserPage(main, TIERSITES, 'tierHome');
async function browserPage(main, SITES, homeKey) {
  const s = S.st.settings || {};
  const home = s[homeKey] || 'maxroll';
  const myPage = S.page;
  main.innerHTML = `<div class="bpage" id="bpage">
    <div class="btop">
      <div class="seg" id="bsite">${SITES.map(([k, l]) => `<button data-k="${k}">${l}</button>`).join('')}</div>
      <div class="bnav"><button class="btn sm ghost" id="bback" title="Indietro">←</button><button class="btn sm ghost" id="bfwd" title="Avanti">→</button><button class="btn sm ghost" id="brel" title="Ricarica">⟳</button></div>
      <div class="baddr" id="baddr"><b>…</b><small></small></div>
      <button class="btn sm" id="bfav">☆ Preferito</button>
      <a class="btn sm ghost" href="#/blist" title="L'elenco di Hellrise con tier list e filtri">☰ Elenco</a>
    </div>
    <div class="bfavs" id="bfavs"></div>
    <div class="bbody"><div class="brv" id="brv"><div class="muted" style="padding:20px">Apro il sito…</div></div><aside class="bside" id="bside"></aside></div>
  </div>`;
  const page = $('#bpage'), view = $('#brv');
  const fit = () => { const t = page.getBoundingClientRect().top; page.style.height = Math.max(420, innerHeight - t - 14) + 'px'; };
  fit();
  const sync = async (u = '') => {
    if (S.page !== myPage) return;
    const r = view.getBoundingClientRect(), d = devicePixelRatio || 1;
    try { const st = await browserCall('show', `&x=${Math.round(r.left * d)}&y=${Math.round(r.top * d)}&w=${Math.round(r.width * d)}&h=${Math.round(r.height * d)}` + (u ? '&u=' + encodeURIComponent(u) : '')); upd(st); }
    catch { if (u) fetch('/api/guide?u=' + encodeURIComponent(u)); view.innerHTML = `<div class="glass empty" style="margin:20px">Il browser interno non è disponibile in questa finestra. <a class="link" href="#/blist">Apri l'elenco delle build</a></div>`; }
  };
  const favs = () => S.st.settings.bookmarks || [];
  const drawFavs = () => {
    const f = favs();
    $('#bfavs').innerHTML = f.length ? f.map((b, i) => `<span class="bfchip" data-i="${i}" title="${esc(b.url)}"><i class="sdot s-${b.site}"></i>${esc(b.title || b.url)}<b data-x="${i}" title="Togli">✕</b></span>`).join('') : '<span class="muted" style="font-size:12px">I preferiti che salvi con ☆ compaiono qui (restano solo in Hellrise).</span>';
    $$('.bfchip', page).forEach(c => c.onclick = e => { const x = e.target.dataset.x; if (x != null) { const l = favs().filter((_, j) => j !== +x); post('/api/settings', { bookmarks: l }).then(st => { S.st.settings = st; drawFavs(); upd(BR.st || {}); }); return; } sync(favs()[+c.dataset.i].url); });
  };
  const upd = st => {
    BR.st = st;
    if (!st || !st.url) return;
    $('#baddr').innerHTML = `<b>${esc(st.title || '…')}</b><small>${esc(st.url.replace(/^https?:\/\//, ''))}</small>`;
    $('#bback').disabled = !st.canBack; $('#bfwd').disabled = !st.canFwd;
    const site = siteOf(st.url);
    $$('#bsite button').forEach(b => b.classList.toggle('on', b.dataset.k === site));
    const isFav = favs().some(b => keyU(b.url) === keyU(st.url));
    $('#bfav').textContent = isFav ? '★ Nei preferiti' : '☆ Preferito';
    $('#bfav').classList.toggle('pri', isFav);
    if (keyU(st.url) !== BR.sideFor) { BR.sideFor = keyU(st.url); browserSide(st.url, st.title); }
  };
  $$('#bsite button').forEach(b => b.onclick = () => { const site = SITES.find(x => x[0] === b.dataset.k); sync(site[2]); post('/api/settings', { [homeKey]: site[0] }).then(st => S.st.settings = st).catch(() => { }); });
  $('#bback').onclick = () => browserCall('back').then(upd).catch(() => { });
  $('#bfwd').onclick = () => browserCall('fwd').then(upd).catch(() => { });
  $('#brel').onclick = () => browserCall('reload').then(upd).catch(() => { });
  $('#bfav').onclick = async () => {
    const st = BR.st; if (!st?.url) return;
    let l = favs();
    if (l.some(b => keyU(b.url) === keyU(st.url))) l = l.filter(b => keyU(b.url) !== keyU(st.url));
    else l = [{ url: st.url, title: (st.title || '').replace(/\s*[|–-]\s*(Maxroll|D4Builds|Mobalytics).*$/i, '').slice(0, 80), site: siteOf(st.url), at: Math.floor(Date.now() / 1000) }, ...l];
    S.st.settings = await post('/api/settings', { bookmarks: l }); drawFavs(); upd(st);
  };
  drawFavs();
  BR.sideFor = '';
  const first = myPage === 'tier' || !(BR.url && siteOf(BR.url)) ? (SITES.find(x => x[0] === home) || SITES[0])[2] : '';
  await sync(BR.openUrl || first); BR.openUrl = '';
  BR.ro?.disconnect(); BR.ro = new ResizeObserver(() => { fit(); sync(); }); BR.ro.observe(view);
  addEventListener('resize', fit);
  clearInterval(BR.timer);
  BR.timer = setInterval(() => { if (S.page !== myPage) { clearInterval(BR.timer); return; } browserCall('state').then(st => { upd(st); if (st.url) BR.url = st.url; }).catch(() => { }); }, 1000);
};

// pannello di lato: legge la build aperta e dice cosa farmare e dove
async function browserSide(url, title) {
  const box = $('#bside'); if (!box) return;
  const site = siteOf(url);
  const isBuild = /maxroll\.gg\/d4\/(build-guides|planner)\/[^/?#]+/.test(url) || /d4builds\.gg\/builds\/[^/?#]+/.test(url) || /mobalytics\.gg\/diablo-4\/builds\/[^/?#]+\/[^/?#]+/.test(url);
  const generic = site === 'infinity' && !/^https?:\/\/[^/]+\/?$/.test(url);
  if (generic) return browserSideText(url, title);
  if (!isBuild) { box.innerHTML = `<div class="bsh"><div class="lbl">Da farmare</div><div class="muted" style="font-size:12.5px;line-height:1.5">Apri la pagina di una build${site ? '' : ' su Maxroll, D4Builds o Mobalytics'}: qui vedrai gli oggetti che ti servono e dove trovarli, con il pulsante per metterli nell'overlay in gioco.</div></div>`; return; }
  box.innerHTML = `<div class="bsh"><div class="lbl">Leggo la build…</div><div class="skel" style="height:220px"></div></div>`;
  await loadLootIdx();
  // la build tra quelle che Hellrise conosce già (stagione attuale e precedente), oppure letta al volo
  let b = null;
  for (const se of [S.season, S.season - 1]) { try { const d = await getBuilds(se); b = d.builds.find(x => keyU(x.url) === keyU(url)); if (b) break; } catch { } }
  const mx = /maxroll\.gg\/d4\/planner\/([^/?#]+)/.exec(url)?.[1];
  let view;
  try {
    if (b) view = await viewOf(b);
    else if (mx) { view = viewFromFull(await getFull('mx:' + mx, '/api/fullbuild?mx=' + encodeURIComponent(mx))); b = { url, title: (title || '').split('|')[0].trim(), src: 'Maxroll', profile: mx }; }
    else { view = viewFromFull(await getFull('u:' + url, '/api/fullbuild?u=' + encodeURIComponent(url))); b = { url, title: (title || '').split('|')[0].trim(), src: site }; }
  } catch (e) { if (keyU(url) === BR.sideFor) return browserSideText(url, title); if (false) box.innerHTML = `<div class="bsh"><div class="lbl">Da farmare</div><div class="muted" style="font-size:12.5px">Non riesco ancora a leggere questa build (${esc(e.message)}). Se è nuova, Hellrise la scarica alla prossima raccolta.</div></div>`; return; }
  if (keyU(url) !== BR.sideFor) return;
  const ui = S.ui.bside ||= {};
  const vi = Math.min(ui[keyU(url)] || 0, view.variants.length - 1);
  const v = view.variants[vi];
  const rows = browserFarmRows(view, v);
  const inOv = new Set((S.st.settings.overlay?.loot || []).map(x => norm(x.n)));
  box.innerHTML = `<div class="bsh">
    <div class="row" style="gap:8px;align-items:flex-start"><div style="flex:1;min-width:0"><b class="bst">${esc(b.title || view.title || '')}</b>${b.cls ? `<small class="muted"> · ${esc(clsName(b.cls))}</small>` : ''}</div></div>
    ${view.variants.length > 1 ? `<select class="inp" id="bsv" style="width:100%;margin:8px 0">${view.variants.map((x, i) => `<option value="${i}" ${i === vi ? 'selected' : ''}>${esc(x.name || 'Variante ' + (i + 1))}</option>`).join('')}</select>` : ''}
    <div class="row wrap" style="gap:6px;margin:8px 0 12px"><button class="btn sm ${isPinned(b.url) ? 'pri' : ''}" id="bspin">📌 ${isPinned(b.url) ? 'Fissata' : 'Fissa build'}</button><a class="btn sm ghost" href="#/b/${encodeURIComponent(b.url)}" ${b.title ? '' : 'hidden'}>Scheda completa</a></div>
    <div class="lbl" style="display:flex;align-items:center">Da farmare · ${rows.length}<span class="sp"></span>${rows.length ? `<button class="btn sm ghost" id="bsall">+ tutti nell'overlay</button>` : ''}</div>
    <div class="bsrows">${rows.map((r, i) => `<div class="bsr"><div><b class="k-${r.kind}">${esc(r.name)}</b><small>${esc(r.slot)}</small><span>${esc(r.where || 'drop casuale nelle attività di fine gioco')}</span></div><button class="btn sm ${inOv.has(norm(r.name)) ? 'pri' : 'ghost'}" data-i="${i}" title="Mostralo nell'overlay in gioco">${inOv.has(norm(r.name)) ? '✓' : '+'}</button></div>`).join('') || '<div class="muted" style="font-size:12.5px">Questa build non usa unici o mitici: servono solo leggendari con gli aspetti giusti.</div>'}</div>
    ${(v.gear || []).some(x => /aspect/i.test(x.n)) ? `<div class="lbl" style="margin-top:14px">Aspetti</div><div class="muted" style="font-size:12px;line-height:1.5">${(v.gear || []).filter(x => /aspect/i.test(x.n)).map(x => esc(TN(view, x.n, x.it))).join(' · ')}<br>Dal Codex del Potere (sotterranei) o estraendoli da un leggendario.</div>` : ''}
  </div>`;
  $('#bsv')?.addEventListener('change', e => { ui[keyU(url)] = +e.target.value; BR.sideFor = ''; });
  $('#bspin').onclick = async () => { if (isPinned(b.url)) await unpinBuild(); else await pinBuild(b, view, v); BR.sideFor = ''; };
  $$('.bsr button', box).forEach(btn => btn.onclick = async () => { const r = rows[+btn.dataset.i]; await lootToggle(r); BR.sideFor = ''; });
  $('#bsall')?.addEventListener('click', async () => { await lootAdd(rows); BR.sideFor = ''; });
}
// qualsiasi sito: legge il testo della pagina e cerca i nomi di unici e mitici
async function browserSideText(url, title) {
  const box = $('#bside'); if (!box) return;
  box.innerHTML = `<div class="bsh"><div class="lbl">Leggo la pagina…</div><div class="skel" style="height:160px"></div></div>`;
  await loadLootIdx();
  let rows = [];
  for (let tries = 0; tries < 4 && !rows.length; tries++) { // le pagine che si caricano a pezzi: si riprova
    if (tries) await new Promise(r => setTimeout(r, 1500));
    if (keyU(url) !== BR.sideFor) return;
    let text = '';
    try { text = (await api('/api/browser?op=text')).text || ''; } catch { }
    rows = textFarmRows(text);
  }
  if (keyU(url) !== BR.sideFor) return;
  const inOv = new Set((S.st.settings.overlay?.loot || []).map(x => norm(x.n)));
  box.innerHTML = `<div class="bsh"><b class="bst">${esc((title || '').split(/[|–]/)[0].trim() || 'Questa pagina')}</b>
    <div class="muted" style="font-size:11.5px;margin:4px 0 10px">Oggetti trovati leggendo la pagina</div>
    <div class="lbl" style="display:flex;align-items:center">Da farmare · ${rows.length}<span class="sp"></span>${rows.length ? `<button class="btn sm ghost" id="bsall">+ tutti nell'overlay</button>` : ''}</div>
    <div class="bsrows">${rows.map((r, i) => `<div class="bsr"><div><b class="k-${r.kind}">${esc(r.name)}</b><small>${esc(r.slot)}</small><span>${esc(r.where || 'drop casuale nelle attività di fine gioco')}</span></div><button class="btn sm ${inOv.has(norm(r.name)) ? 'pri' : 'ghost'}" data-i="${i}">${inOv.has(norm(r.name)) ? '✓' : '+'}</button></div>`).join('') || '<div class="muted" style="font-size:12.5px">Non trovo unici o mitici in questa pagina. Apri la pagina di una build.</div>'}</div></div>`;
  $$('.bsr button', box).forEach(btn => btn.onclick = async () => { await lootToggle(rows[+btn.dataset.i]); BR.sideFor = ''; });
  $('#bsall')?.addEventListener('click', async () => { await lootAdd(rows); BR.sideFor = ''; });
}
function textFarmRows(text) {
  if (!text || !S.lootIdx) return [];
  const flat = x => norm(x).replace(/[^a-z0-9']+/g, ' ').trim();
  const T = ' ' + flat(text) + ' ';
  const out = [], seen = new Set();
  for (const [k0, it] of Object.entries(S.lootIdx)) {
    const k = flat(k0);
    if (!k || k.length < 5 || it.mat || seen.has(it)) continue;
    if (T.includes(' ' + k + ' ')) {
      seen.add(it);
      const where = [...new Set(it.sources.map(x => S.lootBoss?.[x.boss]?.name).filter(Boolean))].slice(0, 3).join(' · ');
      out.push({ name: nm(it.name, it.en), slot: it.type || '', where, kind: it.mythic ? 'mythic' : 'unique' });
    }
  }
  return out.sort((a, b) => (b.kind === 'mythic') - (a.kind === 'mythic'));
}
function browserFarmRows(view, v) {
  const out = [], seen = new Set();
  const whereOf = (n, drop) => {
    if (drop) return drop;
    const it = (S.lootIdx || {})[norm(n)];
    return it ? [...new Set(it.sources.map(s => S.lootBoss?.[s.boss]?.name).filter(Boolean))].slice(0, 3).join(' · ') : '';
  };
  (v.gear || []).forEach(x => {
    if (!x.n || /aspect/i.test(x.n) || /^empty$/i.test(x.slot) || seen.has(norm(x.n))) return;
    seen.add(norm(x.n));
    const myth = /~m:/.test(view.tr?.[x.n] || '') || /mythic/i.test(x.tip?.cls || '') || (S.lootIdx?.[norm(x.n)]?.mythic);
    out.push({ name: TN(view, x.n, x.it).replace(/^~m:/, ''), slot: TN(view, x.slot, x.slotIt), where: whereOf(x.n, x.tip?.drop), kind: myth ? 'mythic' : 'unique' });
  });
  (v.charms || []).forEach(c => {
    if (!c.n || seen.has(norm(c.n)) || !(c.tip?.my || /mythic|unique/i.test(c.i || ''))) return;
    seen.add(norm(c.n));
    out.push({ name: TN(view, c.n, c.it), slot: 'Talismano', where: whereOf(c.n, c.tip?.drop), kind: c.tip?.my ? 'mythic' : 'unique' });
  });
  return out;
}

// riquadro "da farmare" dell'overlay
async function lootSave(list) {
  const o = { ...(S.st.settings.overlay || {}) };
  o.loot = list;
  o.lootBox = { ...(o.lootBox || {}) };
  if (!o.lootBox.on && list.length) { o.lootBox.on = true; o.enabled = true; if (!o.lootBox.x && !o.lootBox.y) { o.lootBox.x = 0.80; o.lootBox.y = 0.30; } }
  S.st.settings = await post('/api/settings', { overlay: o });
}
async function lootAdd(rows) {
  const cur = [...(S.st.settings.overlay?.loot || [])];
  const have = new Set(cur.map(x => norm(x.n)));
  rows.forEach(r => { if (!have.has(norm(r.name))) { cur.push({ n: r.name, where: r.where || '', kind: r.kind || 'unique' }); have.add(norm(r.name)); } });
  await lootSave(cur); toast('Nell\'overlay: ' + cur.length + ' oggetti da farmare (togli con la ✕ in gioco)');
}
async function lootToggle(r) {
  const cur = S.st.settings.overlay?.loot || [];
  if (cur.some(x => norm(x.n) === norm(r.name))) { await lootSave(cur.filter(x => norm(x.n) !== norm(r.name))); return; }
  await lootAdd([r]);
}
