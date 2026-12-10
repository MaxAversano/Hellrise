'use strict';
// ---------------------------------------------------------------- scheda build (come su D4Builds)
const SA = 'https://sunderarmor.com/DIABLO4/';
const IMG = u => !u ? '' : (window.DEMO || !/^https:\/\/sunderarmor\.com\//.test(u) ? u : '/api/img?u=' + encodeURIComponent(u));
const snake = s => String(s || '').toLowerCase().replace(/[’]/g, "'").replace(/\s*\(.*?\)\s*/g, '').trim().replace(/[\s-]+/g, '_');
const SLOTICON = { 'helm': 'helm', 'chest armor': 'chest_armor', 'gloves': 'gloves', 'pants': 'pants', 'boots': 'boots', 'amulet': 'amulet', 'ring 1': 'ring_1', 'ring 2': 'ring_2', 'ring': 'ring_1', 'offhand': 'offhand', 'focus': 'offhand', 'shield': 'offhand', 'totem': 'offhand' };
const slotIcon = slot => SA + 'Uniques/' + (SLOTICON[String(slot).toLowerCase()] || 'weapon') + '.png';
const isWeapon = s => /weapon|two-handed|bludgeon|slash|dual|ranged|polearm|sword|mace|axe|staff|bow|dagger|scythe|wand|glaive|flail/i.test(s || '');
const KINDCLS = k => ({ mythic: 'mythic', unique: 'unique', legendary: 'legendary', runeword: 'runeword', talisman: 'talisman' }[k] || (k ? k : ''));

function gemIcon(n) {
  if (/^(ruby|sapphire|emerald|topaz|amethyst|diamond|skull)$/i.test(n)) return SA + 'Gems/grand-' + n.toLowerCase() + '.png';
  if (/^splinter of/i.test(n)) return SA + 'Gems/' + snake(n) + '.png';
  return '';
}
function viewFromPlanner(p, src) {
  const variants = (p.variants || []).map(v => {
    const gear = [], charms = [], extra = [], prime = [];
    let runes = [], seal = null;
    for (const g of v.gear || []) {
      if (g.typeEn === 'Active Runes') { runes = (g.sockets || []).map(s => { const [it, en] = s.split('|'); return { n: en || it, it }; }); continue; }
      if (g.kind === 'talisman') { const o = { n: g.en || g.name, it: g.name }; if (/seal/i.test(g.typeEn || '')) seal = o; else charms.push(o); continue; }
      if (!g.type && !g.typeEn) { if (g.name) extra.push({ n: g.en || g.name, it: g.name }); continue; }
      if (/seasonal power|prime evil/i.test(g.typeEn || g.type || '')) { prime.push({ n: g.en || g.name, it: g.name, i: SA + 'PrimeEvilPowers/' + snake(g.en || g.name).replace(/_/g, '-') + '.png' }); continue; }
      const en = g.en || g.name;
      const aspect = g.aspectEn || g.aspect;
      const asp = /aspect/i.test(en);
      const icon = asp ? SA + 'Codex/1/offensive.png' : (g.kind === 'unique' || g.kind === 'mythic' || g.kind === 'runeword' ? SA + 'Uniques/2/' + snake(en) + '.png' : slotIcon(g.typeEn || g.type));
      gear.push({ slot: g.typeEn || g.type, slotIt: g.type, n: en, it: g.name, k: asp ? 'legendary' : g.kind, i: icon, fb: slotIcon(g.typeEn || g.type), asp: aspect ? { n: g.aspectEn || aspect, it: g.aspect } : null, temp: g.tempered, gems: (g.sockets || []).map(s => { const [it, e] = s.split('|'); return { n: e || it, it, i: gemIcon(e || it) }; }) });
    }
    return { name: v.name, gear, charms, seal, runes, extra, prime, skills: (v.skills || []).map(s => ({ n: s.en || s.name, it: s.name, i: SA + 'Skills/VoH2/' + snake(s.en || s.name) + '.png' })), mxParagon: v.paragon || null };
  });
  return { src, variants, notes: null, tr: {}, filters: p.filters || [], plannerId: p.id, plannerUrl: p.url };
}
function viewFromFull(f) { (f.variants || []).forEach(v => { v.skills = (v.skills || []).filter(x => x && x.n && !/dropdown arrow/i.test(x.n) && !/\/UI\//.test(x.i || '')); }); return { src: 'd4b', from: f.src || 'd4b', variants: f.variants || [], notes: f.notes, notesTitle: f.notesTitle, tr: f.tr || {}, head: f.head || {}, at: f.src ? 0 : f.at, filters: f.filters || [], plannerId: f.planner || '', plannerUrl: f.planner ? 'https://maxroll.gg/d4/planner/' + f.planner : '' }; }
const fullCache = {};
const getFull = (key, url) => (fullCache[key] ||= api(url).catch(e => { delete fullCache[key]; throw e; }));
async function viewOf(b) {
  // formato completo (come D4Builds) per tutte le fonti; se non c'è ancora, la versione ridotta
  if (b.profile) { try { return viewFromFull(await getFull('mx:' + b.profile, '/api/fullbuild?mx=' + encodeURIComponent(b.profile))); } catch { return viewFromPlanner(await getPlanner(b.profile), 'maxroll'); } }
  try { return viewFromFull(await getFull('u:' + b.url, '/api/fullbuild?u=' + encodeURIComponent(b.url))); }
  catch (e) {
    if (b.src === 'D4Builds') { try { const v = viewFromPlanner(await (plannerCache['d:' + b.url] ||= api('/api/d4bbuild?u=' + encodeURIComponent(b.url)).catch(e2 => { delete plannerCache['d:' + b.url]; throw e2; })), 'd4b'); v.partial = 1; return v; } catch { throw e; } }
    const v = viewFromPlanner(await (plannerCache['m:' + b.url] ||= api('/api/mobabuild?u=' + encodeURIComponent(b.url)).catch(e2 => { delete plannerCache['m:' + b.url]; throw e2; })), 'moba'); v.partial = 1; return v;
  }
}
function TN(view, en, it) { if (lang() === 'en') return en || it || ''; return it || view.tr[en] || en || ''; }
function TSUB(view, en, it) { const main = TN(view, en, it); return main !== en && en ? en : ''; }
function icoImg(u, cls, alt, fb) { return u ? `<img class="${cls || ''}" src="${esc(IMG(u))}" alt="${esc(alt || '')}" loading="lazy" ${fb ? `data-fb="${esc(IMG(fb))}"` : ''} onerror="if(this.dataset.fb&&this.src!==location.origin+this.dataset.fb&&!this.dataset.f){this.dataset.f=1;this.src=this.dataset.fb}else{this.style.visibility='hidden'}">` : ''; }

const BTABS = [['gear', 'Equipaggiamento e abilità', SA + 'UI/gear_skills.png'], ['tree', 'Albero abilità', SA + 'UI/skill_tree.png'], ['paragon', 'Paragon', SA + 'UI/paragon.png'], ['merc', 'Mercenari', SA + 'UI/characters_icon.png'], ['war', 'Piani di guerra', SA + 'UI/warplans.png'], ['notes', 'Note', SA + 'UI/notes.png']];

async function showBuild(b) {
  TIPS = [];
  const el = $('#bdet'), ui = S.ui.build;
  const head = `<div class="bhead">${tierBadge(b.tier, b.cls)}<div style="flex:1;min-width:0"><h2 class="title">${esc(b.title)}</h2><div class="row wrap" style="gap:6px;margin-top:6px"><span class="badge src-${b.src}">${b.src}</span>${b.fromSeason ? `<span class="badge" title="La stagione ${S.season} non ha ancora build su ${b.src}">stagione ${b.fromSeason}</span>` : ''}<span class="badge ${/level/i.test(b.type) ? 'lv' : 'eg'}">${esc(b.type)}</span>${b.author ? `<span class="muted" style="font-size:12.5px">di ${esc(b.author)}</span>` : ''}${b.updated ? `<span class="muted" style="font-size:12.5px">· aggiornata ${dateLbl(b.updated)}</span>` : ''}</div></div><button class="btn ghost" id="bcmp" title="Aggiungi al confronto">${cmpHas(b.url) ? '⇄ Nel confronto' : '⇄ Confronta'}</button><button class="btn bpin ${isPinned(b.url) ? 'on' : ''}" id="bpin" title="La build che stai giocando: l'overlay in gioco mostra la sua rotazione">📌 ${isPinned(b.url) ? 'Fissata' : 'Fissa build'}</button><button class="btn bsave ${isSaved(b.url) ? 'on' : ''}" id="bsave">${IC.star} ${isSaved(b.url) ? 'Salvata' : 'Salva build'}</button><button class="btn" id="bopen">${IC.ext} Apri guida</button></div>
    <div id="bnote"></div>
    ${b.tier || b.info ? `<div class="robinfo"><b>Rob2628:</b> ${b.tier ? `tier ${esc(b.tier)}${b.tierNote ? ' (' + esc(b.tierNote) + ')' : ''}` : ''}${b.info ? ' · ' + esc(b.info) : ''}</div>` : ''}`;
  let pinCtx = null;
  const bindOpen = () => { const pb = $('#bpin'); if (pb) pb.onclick = async () => { if (isPinned(b.url)) await unpinBuild(); else if (!pinCtx) { toast('Aspetta che la build finisca di caricare'); return; } else await pinBuild(b, pinCtx.view, pinCtx.v); pb.classList.toggle('on', isPinned(b.url)); pb.textContent = '📌 ' + (isPinned(b.url) ? 'Fissata' : 'Fissa build'); }; const o = $('#bopen'); if (o) o.onclick = () => openGuide(b.url); const cb = $('#bcmp'); if (cb) cb.onclick = () => { cmpToggle(b); cb.textContent = cmpHas(b.url) ? '⇄ Nel confronto' : '⇄ Confronta'; }; bindNote(b); const sb = $('#bsave'); if (sb) sb.onclick = () => { toggleSave(b); sb.classList.toggle('on', isSaved(b.url)); sb.innerHTML = `${IC.star} ${isSaved(b.url) ? 'Salvata' : 'Salva build'}`; setTimeout(() => bindNote(b), 50); }; };
  el.innerHTML = head + `<div class="skel" style="height:420px;margin-top:16px"></div>`;
  bindOpen();
  const token = (ui._tok = (ui._tok || 0) + 1);
  let view = null, note = '';
  try {
    try { view = await viewOf(b); if (view.partial) note = 'Per ora c\'è solo l\'equipaggiamento: le altre schede (albero, paragon, mercenari, note) arrivano col prossimo aggiornamento dei dati.'; }
    catch (e) { const sim = similarMaxroll(b); if (sim) { view = await viewOf(sim); note = `${esc(e.message)}. Intanto qui sotto vedi la guida Maxroll più simile, <b>${esc(sim.title)}</b>.`; } else throw e; }
  } catch (e) { note = 'Dettagli non disponibili: ' + esc(e.message); }
  if (token !== ui._tok) return;
  ui.view = view;
  if (!view || !view.variants.length) {
    el.innerHTML = head + `<div class="empty" style="padding:30px">${IC.doc}<span>${note || 'Dettagli non disponibili.'}<br>“Apri guida” la apre in una finestra di Hellrise.</span></div>`;
    bindOpen();
    return;
  }
  if (ui.variantName) { const i = view.variants.findIndex(v => (v.name || '').toLowerCase().includes(ui.variantName)); if (i >= 0) ui.variant = i; ui.variantName = null; }
  else if (ui.variantFor !== b.url) { // build endgame: si parte dalla variante endgame, non dal leveling
    ui.variantFor = b.url;
    if (!/level/i.test(b.type) && /level/i.test(view.variants[ui.variant]?.name || '')) { const i = view.variants.findIndex(v => /endgame/i.test(v.name || '')); ui.variant = i >= 0 ? i : view.variants.findIndex(v => !/level/i.test(v.name || '')); if (ui.variant < 0) ui.variant = 0; }
  }
  if (!view.variants[ui.variant]) ui.variant = 0;
  const v = view.variants[ui.variant];
  pinCtx = { view, v };
  if (isPinned(b.url) && S.st.settings.pinned.variant !== ui.variant) pinBuild(b, view, v, true); // cambi variante della build fissata: l'overlay la segue
  const has = {
    gear: true,
    tree: !!(v.tree && v.tree.nodes?.length),
    paragon: !!(v.paragon?.boards?.length || v.mxParagon?.length),
    merc: !!(v.merc && (v.merc.slots?.length || v.merc.items?.length)),
    war: !!(v.war || []).some(w => w.tree),
    notes: !!(view.notes && view.notes.length),
  };
  if (!has[ui.btab]) ui.btab = 'gear';
  el.innerHTML = head + (note ? `<div class="robinfo" style="background:rgba(120,160,255,.07);border-color:rgba(120,160,255,.2)">${note}</div>` : '') + `
    <div class="btabs">${BTABS.filter(t => has[t[0]]).map(t => `<button data-t="${t[0]}" class="${ui.btab === t[0] ? 'on' : ''}">${icoImg(t[2], 'ti')}${t[1]}</button>`).join('')}</div>
    <div class="bvar">${view.variants.length > 1 ? `<select id="bvsel">${view.variants.map((x, i) => `<option value="${i}" ${i === ui.variant ? 'selected' : ''}>${esc(x.name || 'Variante ' + (i + 1))}</option>`).join('')}</select>` : `<span class="bvname">${esc(v.name || 'Build')}</span>`}${view.head?.season ? `<span class="muted">${esc(view.head.season.replace('Season', 'Stagione'))}</span>` : ''}<span class="sp"></span>${view.at ? `<span class="muted" style="font-size:11.5px">letta da D4Builds il ${dateLbl(view.at)}</span>` : ''}${view.from && view.from !== 'd4b' ? `<span class="muted" style="font-size:11.5px">da ${view.from === 'maxroll' ? 'Maxroll' : 'Mobalytics'}, nel formato di D4Builds</span>` : ''}</div>
    <div id="btab"></div>`;
  bindOpen();
  $$('.btabs button', el).forEach(x => x.onclick = () => { ui.btab = x.dataset.t; $$('.btabs button', el).forEach(y => y.classList.toggle('on', y === x)); drawTab(); if (isSaved(b.url)) touchSaved(b.url, { tab: ui.btab }); });
  const vs = $('#bvsel'); if (vs) vs.onchange = () => { ui.variant = +vs.value; if (isSaved(b.url)) touchSaved(b.url, { variant: ui.variant }); showBuild(b); };
  const drawTab = () => {
    const box = $('#btab');
    if (ui.btab === 'tree') { box.innerHTML = treeView(view, v.tree, 'skill'); bindViewer(box); return; }
    if (ui.btab === 'paragon') {
      parView(box, view, v, b);
      return;
    }
    if (ui.btab === 'merc') { box.innerHTML = mercView(view, v.merc); return; }
    if (ui.btab === 'war') { box.innerHTML = warView(view, v.war); $$('.wtabs button', box).forEach(x => x.onclick = () => { ui.war = +x.dataset.w; drawTab(); }); bindViewer(box); return; }
    if (ui.btab === 'notes') { box.innerHTML = `<div class="bnotes">${notesHTML(view, view.notes)}</div>`; return; }
    box.innerHTML = gearView(view, v, b);
    $$('[data-f]', box).forEach(x => x.onclick = () => copy(view.filters[+x.dataset.f].code, 'Codice del filtro'));
    $('#mkmacro')?.addEventListener('click', () => { S.ui.macroDraft = draftFromBuild(b, { variants: [{ skills: v.skills.map(s => ({ name: TN(view, s.n, s.it), en: s.n })) }] }, { skills: v.skills.map(s => ({ name: TN(view, s.n, s.it), en: s.n })) }); location.hash = '#/macro'; });
    $('#planner')?.addEventListener('click', () => openGuide(view.plannerUrl));
    bindGearExtras(box, view, v, b, drawTab);
  };
  drawTab();
}

function gearView(view, v, b) {
  const L = ['helm', 'chest armor', 'gloves', 'pants', 'boots'], R = ['amulet', 'ring 1', 'ring 2', 'ring', 'offhand', 'focus', 'shield', 'totem'];
  const left = [], right = [], used = new Set();
  const g = v.gear || [];
  for (const s of L) g.forEach((x, i) => { if (!used.has(i) && String(x.slot).toLowerCase() === s) { left.push(x); used.add(i); } });
  const weapons = g.map((x, i) => [x, i]).filter(([x, i]) => !used.has(i) && isWeapon(x.slot));
  if (weapons[0]) { left.push(weapons[0][0]); used.add(weapons[0][1]); }
  for (const s of R) g.forEach((x, i) => { if (!used.has(i) && String(x.slot).toLowerCase() === s && !/^empty$/i.test(x.slot)) { right.push(x); used.add(i); } });
  g.forEach((x, i) => { if (!used.has(i)) { right.push(x); used.add(i); } });
  const slotHTML = (x, side) => {
    const empty = /^empty$/i.test(x.slot) || !x.n;
    const kind = /aspect/i.test(x.n || '') ? 'legendary' : (view.src === 'd4b' && x.k === 'mythic' && !view.tr['~m:' + x.n] ? 'unique' : (view.src === 'd4b' && !x.k ? 'legendary' : KINDCLS(x.k)));
    const own = !empty && ownedOf(b.url).includes(x.slot);
    return `<div class="gslot ${side} ${empty ? 'empty' : ''} ${own ? 'have' : ''}" ${!empty ? `data-tip="${regTip({ kind: 'gear', x, view })}"` : ''}>${!empty ? `<button class="own ${own ? 'on' : ''}" data-own="${esc(x.slot)}" title="${own ? 'Ce l\'hai già' : 'Segna come già trovato'}">✓</button>` : ''}<div class="gico k-${kind}">${icoImg(x.i, 'gimg', x.n, x.fb || slotIcon(x.slot))}${x.gems?.length ? `<div class="ggems">${x.gems.map(gm => `<span title="${esc(TN(view, gm.n, gm.it))}">${gm.i ? icoImg(gm.i, '', gm.n) : `<i>${esc((TN(view, gm.n, gm.it) || '?').slice(0, 2))}</i>`}</span>`).join('')}</div>` : ''}</div><div class="gtx"><b class="k-${kind}">${esc(empty ? 'Vuoto' : TN(view, x.n, x.it))}</b><small>${esc(TN(view, x.slot, x.slotIt))}</small>${x.asp ? `<small class="asp">${esc(TN(view, x.asp.n, x.asp.it))}</small>` : ''}</div></div>`;
  };
  const POSA = { 'top-left': -120, 'top-right': -60, 'mid-right': 0, 'bottom-right': 60, 'bottom-left': 120, 'mid-left': 180 };
  const charms = v.charms || [];
  const useCharms = charms.length || v.seal;
  const ring = useCharms ? charms.slice(0, 6) : (v.skills || []).slice(0, 8);
  const ringHTML = ring.map((p, i) => { const deg = useCharms ? (POSA[p.pos] ?? (i * 60 - 120)) : (i / ring.length) * 360 - 90; const a = deg * Math.PI / 180, r = 38; const my = p.tip?.my || /mythic/i.test(p.i || ''); return `<div class="rnode ${useCharms ? 'ch' : ''} ${my ? 'my' : ''}" ${useCharms && p.tip ? `data-tip="${regTip({ kind: 'charm', x: p, view })}"` : ''} style="left:${50 + r * Math.cos(a)}%;top:${50 + r * Math.sin(a)}%" title="${esc(TN(view, p.n, p.it))}${p.tip?.vals?.length ? ' · ' + esc(p.tip.vals.map(x => x.t).join(', ')) : ''}">${p.i ? icoImg(p.i, '', p.n) : `<i>${esc(TN(view, p.n, p.it).slice(0, 14))}</i>`}</div>`; }).join('')
    + (useCharms && v.seal ? `<div class="rnode seal ${v.seal.tip?.my ? 'my' : ''}" style="left:50%;top:50%" title="${esc(TN(view, v.seal.tip?.n || v.seal.n, v.seal.it))}">${v.seal.i ? icoImg(v.seal.i, '', v.seal.n) : `<i>${esc(TN(view, v.seal.n, v.seal.it))}</i>`}</div>` : '');
  const ringLabel = useCharms ? (v.seal ? '' : '<span>Talismani</span>') : '<span>Abilità</span>';
  const chip = (x, extraCls) => `<div class="chipi ${extraCls || ''}" title="${esc(TSUB(view, x.n, x.it))}">${x.i ? icoImg(x.i, '', x.n) : ''}<span>${esc(TN(view, x.n, x.it))}</span></div>`;
  const keys = ['LMB', 'RMB', '1', '2', '3', '4'];
  const sec = (title, body) => body ? `<div class="bsec"><div class="lbl">${title}</div>${body}</div>` : '';
  return `<div class="gboard">
      <div class="gcol">${left.map(x => slotHTML(x, 'l')).join('')}</div>
      <div class="gcenter"><div class="gring ${useCharms ? 'hex' : ''}">${ringLabel ? `<div class="rmid">${ringLabel}</div>` : ''}${ringHTML}</div><div class="glbl">${useCharms ? 'Sigillo e talismani' : 'Abilità'}</div></div>
      <div class="gcol">${right.map(x => slotHTML(x, 'r')).join('')}</div>
    </div>
    ${sec('Rune attive', v.runes?.length ? `<div class="chips">${v.runes.map(x => chip(x, 'rune')).join('')}</div>` : '')}
    ${sec('Sigillo e talismani', (v.seal || v.charms?.length) ? charmsHTML(view, v) : '')}
    ${sec(v.skillsTitle && !/^skills$/i.test(v.skillsTitle) ? esc(v.skillsTitle) : 'Barra delle abilità', v.skills?.length ? `<div class="bskills">${v.skills.slice(0, 6).map((s, i) => `<div class="bskill"><span class="key">${keys[i] || ''}</span>${icoImg(s.i, 'sico', s.n)}<b>${esc(TN(view, s.n, s.it))}</b></div>`).join('')}</div>` : '')}
    ${(v.extra || []).filter(x => x.items?.length).map(x => sec(x.title === 'Technique' ? 'Tecnica' : esc(x.title), `<div class="chips">${x.items.map(y => chip(y)).join('')}</div>`)).join('')}
    ${v.prime?.length ? sec('Poteri dei Primi Mali', `<div class="chips">${v.prime.map(x => chip(x)).join('')}</div>`) : ''}
    ${v.shards?.length ? sec(v.shardsTitle === 'Soul Shards' ? 'Frammenti d\'anima' : esc(v.shardsTitle || 'Frammenti'), `<div class="shards">${v.shards.map(sh => `<div class="shard ${sh.a ? 'on' : ''}"><div class="scat">${icoImg(sh.cat?.i, '', sh.cat?.n)}<b>${esc(TN(view, sh.cat?.n, ''))}</b></div><div class="snodes">${sh.nodes.map(n => `<span class="${n.a ? 'on' : ''}" title="${esc(n.n)}">${icoImg(n.i, '', n.n)}</span>`).join('')}</div></div>`).join('')}</div>`) : ''}
    ${v.extra?.length && !v.extra[0].items ? sec('Altro', `<div class="chips">${v.extra.map(x => chip(x)).join('')}</div>`) : ''}
    ${v.stats?.length ? sec('Priorità delle statistiche', `<div class="bstats">${v.stats.map(st => `<div class="bstat"><div class="h">${icoImg(st.i, '', st.slot)}<b>${esc(TN(view, st.slot, ''))}</b></div><ol>${st.list.map(x => `<li class="${x.tf ? 'tf' : ''}">${x.ga ? '<i class="ga" title="Affisso superiore">★</i>' : ''}${x.tp ? '<i class="tp" title="Tempra">⚒</i>' : ''}${x.tf ? '<i class="tfi" title="Trasfigurazione">✦</i>' : ''}<span>${esc(x.t)}</span></li>`).join('')}</ol></div>`).join('')}</div>`) : ''}
    ${view.filters?.length ? sec('Filtri loot · da importare in gioco', `<div class="grid" style="gap:8px">${view.filters.map((f, i) => `<div class="filter"><b>${esc(f.name)}</b><button class="btn sm" data-f="${i}">${IC.copy} Copia codice</button></div>`).join('')}</div>`) : ''}
    ${rotationHTML(view, v)}
    ${farmHTML(view, v, b)}
    ${lootFilterHTML(view, v)}
    <div class="row" style="margin-top:20px;gap:8px;flex-wrap:wrap">${v.skills?.length ? `<button class="btn pri" id="mkmacro">${IC.keyb} Suggerisci profilo macro</button>` : ''}${view.plannerId ? `<button class="btn ghost" id="planner">${IC.ext} Planner Maxroll</button>` : ''}</div>`;
}

function charmsHTML(view, v) {
  const list = [...(v.seal ? [{ ...v.seal, isSeal: 1 }] : []), ...(v.charms || [])];
  const sets = {};
  const card = x => {
    const t = x.tip || {};
    if (t.set?.n && !sets[t.set.n]) sets[t.set.n] = t.set;
    const my = t.my || /mythic/i.test(x.i || '');
    return `<div class="ccard ${x.isSeal ? 'seal' : ''} ${my ? 'my' : ''}"><div class="h">${x.i ? icoImg(x.i, '', x.n) : ''}<div><b>${esc(TN(view, t.n || x.n, x.it))}</b><small>${x.isSeal ? 'Sigillo' : (t.set?.n ? esc(TN(view, t.set.n, '')) : (my ? 'Talismano mitico' : 'Talismano'))}</small></div></div>
      ${t.vals?.length ? `<ul class="cvals">${t.vals.map(y => `<li class="${y.k === 'm' ? 'm' : ''}">${y.b ? `<em>${esc(TN(view, y.b, ''))}:</em> ` : ''}${esc(TN(view, y.t, ''))}</li>`).join('')}</ul>` : ''}
      ${t.eff?.length ? `<div class="ceff">${t.eff.map(e => `<p>${esc(TN(view, e, ''))}</p>`).join('')}</div>` : ''}</div>`;
  };
  const cards = list.map(card).join('');
  const setHTML = Object.values(sets).map(st => { st = { ...st, pieces: st.pieces.filter(p => !st.pieces.some(q => q !== p && q[0] !== p[0] && p[0].includes(q[0]))) }; const have = st.pieces.filter(p => p[1]).length; return `<div class="cset"><div class="h"><b>${esc(TN(view, st.n, ''))}</b><span class="badge">${have}/${st.pieces.length} pezzi</span></div><div class="cpieces">${st.pieces.map(p => `<span class="${p[1] ? 'on' : ''}">${esc(TN(view, p[0], ''))}</span>`).join('')}</div>${st.bon.map(b => `<div class="cbon ${b[2] ? 'on' : ''}"><em>${esc(b[0].replace('Set:', 'set:'))}</em> ${esc(TN(view, b[1], ''))}</div>`).join('')}</div>`; }).join('');
  return `<div class="ccards">${cards}</div>${setHTML ? `<div class="csets">${setHTML}</div>` : ''}`;
}
function notesHTML(view, notes) {
  if (!notes?.length) return '<div class="muted">Nessuna nota.</div>';
  return notes.map(line => {
    if (!Array.isArray(line)) return '';
    if (line.length === 1 && line[0]?.b) return `<h3>${esc(line[0].b)}</h3>`;
    return `<p>${line.map(x => typeof x === 'string' ? esc(x) : (x.b ? `<b>${esc(x.b)}</b>` : `<span class="nchip t-${x.t || 'u'}">${x.i ? icoImg(x.i, '', x.n) : ''}${esc(TN(view, x.n, ''))}</span>`)).join('')}</p>`;
  }).join('');
}

// visore con trascinamento e zoom (albero, paragon, piani di guerra)
function bindViewer(box) {
  $$('.viewer', box).forEach(vw => {
    const inner = $('.vin', vw), W = +vw.dataset.w, H = +vw.dataset.h;
    const fit = () => { s = Math.min(vw.clientWidth / W, vw.clientHeight / H, 1) * .96; x = (vw.clientWidth - W * s) / 2; y = (vw.clientHeight - H * s) / 2; };
    let s, x, y;
    fit();
    const mn = +vw.dataset.min || 0;
    if (s < mn) { // troppo piccolo: si parte ingranditi sulla parte scelta della build
      s = mn;
      const fx = vw.dataset.fx !== undefined ? +vw.dataset.fx : W / 2, fy = vw.dataset.fy !== undefined ? +vw.dataset.fy : H / 2;
      x = vw.clientWidth / 2 - fx * s; y = vw.clientHeight / 2 - fy * s;
    }
    const ap = () => { inner.style.transform = `translate(${x}px,${y}px) scale(${s})`; };
    ap();
    vw.onwheel = e => { e.preventDefault(); const r = vw.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; const ns = Math.max(.08, Math.min(2.5, s * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); x = mx - (mx - x) * ns / s; y = my - (my - y) * ns / s; s = ns; ap(); };
    vw.onpointerdown = e => { if (e.button !== 0) return; vw.setPointerCapture(e.pointerId); const sx = e.clientX - x, sy = e.clientY - y; vw.classList.add('drag'); vw.onpointermove = ev => { x = ev.clientX - sx; y = ev.clientY - sy; ap(); }; vw.onpointerup = () => { vw.onpointermove = null; vw.classList.remove('drag'); }; };
    $('.vfit', vw.parentElement)?.addEventListener('click', () => { fit(); ap(); });
  });
}
const NSIZE = { c: 64, l: 74, d: 52, s: 46, k: 18 };
function treeView(view, t, kind) {
  if (!t?.nodes?.length) return '<div class="muted">Albero non disponibile.</div>';
  const pad = 60;
  let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
  t.nodes.forEach(n => { minX = Math.min(minX, n[0]); minY = Math.min(minY, n[1]); maxX = Math.max(maxX, n[0]); maxY = Math.max(maxY, n[1]); });
  const W = maxX - minX + pad * 2, H = maxY - minY + pad * 2, ox = pad - minX, oy = pad - minY;
  const lines = (t.lines || []).map(l => `<line x1="${l[0] + ox}" y1="${l[1] + oy}" x2="${l[2] + ox}" y2="${l[3] + oy}" class="${l[4] ? 'on' : ''}"/>`).join('');
  const nodes = t.nodes.map(n => {
    const [x, y, k, alt, icon, bg, rank, on] = n, sz = NSIZE[k] || 46;
    const got = k === 'c' ? on : (rank ? !/^0\//.test(rank) : on);
    return `<div class="tn k${k} ${got ? 'on' : ''}" style="left:${x + ox}px;top:${y + oy}px;width:${sz}px;height:${sz}px" title="${esc(TN(view, alt, ''))}${rank ? ' · ' + esc(rank) : ''}">${bg ? `<img class="tbg" src="${esc(IMG(bg))}" alt="">` : ''}${icon && k !== 'k' ? `<img class="tic" src="${esc(IMG(icon))}" alt="">` : ''}${rank && got ? `<i>${esc(rank)}</i>` : ''}</div>`;
  }).join('');
  const picked = t.nodes.filter(n => n[2] !== 'c' && n[2] !== 'k' && n[3] && n[6] && !/^0\//.test(n[6]));
  let fx = W / 2, fy = H / 2, zmin = 0.5;
  if (picked.length) { const xs = picked.map(n => n[0] + ox), ys = picked.map(n => n[1] + oy); fx = (Math.min(...xs) + Math.max(...xs)) / 2; fy = (Math.min(...ys) + Math.max(...ys)) / 2; zmin = Math.max(.3, Math.min(.9, 880 / (Math.max(...xs) - Math.min(...xs) + 200), 540 / (Math.max(...ys) - Math.min(...ys) + 200))); }
  const groups = {};
  picked.forEach(n => { (groups[n[2] === 'l' ? 'big' : 'small'] ||= []).push(n); });
  return `<div class="vwrap"><div class="viewer" data-w="${W}" data-h="${H}" data-min="${zmin}" data-fx="${fx}" data-fy="${fy}"><div class="vin" style="width:${W}px;height:${H}px"><svg class="vlines" width="${W}" height="${H}">${lines}</svg>${nodes}</div></div><button class="btn sm vfit">Adatta alla finestra</button>${t.remaining && t.remaining !== '0' ? `<span class="vrem">Punti rimasti: ${esc(t.remaining)}</span>` : ''}</div>
    <div class="bsec"><div class="lbl">${kind === 'war' ? 'Nodi scelti' : 'Abilità e passive scelte'} · ${picked.length}</div><div class="chips">${picked.map(n => `<div class="chipi ${n[2] === 'l' ? 'big' : ''}">${icoImg(n[4], '', n[3])}<span>${esc(TN(view, n[3], ''))}</span><em>${esc(n[6])}</em></div>`).join('')}</div></div>`;
}
// ---------------------------------------------------------------- paragon (uguale per D4Builds, Maxroll e Mobalytics)
let PINFO = null;
const pinfo = () => PINFO ||= fetch('/api/pinfo').then(r => r.json()).catch(() => ({ glyphs: {}, nodes: {}, board: {} }));
const RARN = { 1: 'Common', 2: 'Magic', 3: 'Rare', 4: 'Legendary', 5: 'Gate', 6: 'Glyph', 7: 'Start' };
const RARIT = { Common: 'Normale', Magic: 'Magica', Rare: 'Rara', Legendary: 'Leggendaria', Glyph: 'Incavo per glifo', 'Paragon Glyph': 'Incavo per glifo', Gate: 'Porta', Start: 'Inizio', 'Paragon Starting': 'Inizio' };
const PSTAT = { Str: 'Forza', Dex: 'Destrezza', Int: 'Intelligenza', Will: 'Volontà', Damage: 'Danni', DamageToElite: 'Danni agli élite', HPPercent: 'Vita massima', Armor: 'Armatura', ResistanceAll: 'Resistenza a tutti gli elementi', Fury: 'Furia massima', FuryOnKill: 'Furia per uccisione', HealingBonus: 'Guarigione ricevuta', DamageWhileFortified: 'Danni mentre sei fortificato', CriticalDamage: 'Danni dei colpi critici', BerserkDamage: 'Danni in berserk', HPRegen: 'Rigenerazione della vita', MoveSpeedEliteKill: 'Velocità dopo aver ucciso un élite', AttackSpeed: 'Velocità d\'attacco', DamageBleed: 'Danni da sanguinamento', DamageToVulnerable: 'Danni ai vulnerabili', CCDurationReduction: 'Durata dei controlli ridotta', Dodge: 'Probabilità di schivata', Mana: 'Mana massimo', Energy: 'Energia massima', Essence: 'Essenza massima', Spirit: 'Spirito massimo', DamageReduction: 'Riduzione dei danni', Thorns: 'Spine', Barrier: 'Barriera', Overpower: 'Danni travolgenti', DamagePoison: 'Danni da veleno', DamageFire: 'Danni da fuoco', DamageCold: 'Danni da freddo', DamageLightning: 'Danni da fulmine', DamageShadow: 'Danni d\'ombra', DamagePhysical: 'Danni fisici', CooldownReduction: 'Riduzione del tempo di recupero' };
const pstat = k => PSTAT[k] || (k || '').replace(/([a-z])([A-Z])/g, '$1 $2');
// tutte le fonti nello stesso formato: fasi → tavole con caselle [riga, colonna, presa, chiave, icona, rarità] non ruotate
function parNorm(v) {
  if (v.paragon?.boards?.length) return { points: v.paragon.points, glyphIcons: Object.fromEntries((v.paragon.glyphs || []).map(g => [g.n, g.i])), steps: [{ name: '', boards: v.paragon.boards.map(b => ({ n: b.n, g: b.g, rot: b.r || 0, x: b.x, y: b.y, w: 21, tiles: b.tiles || [], stats: b.s })) }] };
  if (v.mxParagon?.length) return { steps: v.mxParagon.map(st => ({ name: st.name, boards: st.boards.map(bd => ({ n: bd.en || bd.name, g: bd.glyphEn || bd.glyph, lvl: bd.glyphLvl, rot: (bd.rotation || 0) * 90, x: Math.abs(bd.x) < 60 ? bd.x * 1260 : bd.x, y: Math.abs(bd.y) < 60 ? bd.y * 1260 : bd.y, w: bd.width, legend: bd.legend, tiles: [...(bd.rawCells || '')].map((ch, i) => ch === '0' ? null : [Math.floor(i / bd.width), i % bd.width, bd.rawSel?.[i] === '1' ? 1 : 0, bd.keys?.[i] || '', '', RARN[ch]]).filter(Boolean) })) })) };
  return null;
}
function tileIcon(t, b, P) {
  const [, , , key, ic, rar] = t;
  if (ic) return ic;
  const m = /^Generic_(?:Normal|Magic|Rare)_(\w+)$/.exec(key || '');
  if (m) return '3/' + m[1] + '.png';
  if (/Legendary/.test(key || '') || rar === 'Legendary') { const c = (key || '').split('_')[0] || S.ui.build.cls || ''; return c ? '3/' + c[0].toUpperCase() + c.slice(1) + '.png' : ''; }
  return '';
}
function tileInfo(t, b, view, PI) {
  const [, , on, key, , rar] = t;
  const r = rar === 'Paragon Glyph' ? 'Glyph' : rar;
  let name = '', desc = '';
  if (r === 'Legendary') {
    const nk = PI.board[(b.n || '').toLowerCase()] || (PI.nodes[key] ? key : '');
    const nd = PI.nodes[nk];
    if (nd) { name = lang() === 'en' ? nd.en : nd.it; desc = lang() === 'en' ? nd.descEn : nd.descIt; }
    else name = TN(view, b.n, '');
  } else if (r === 'Glyph') name = b.g ? 'Glifo: ' + TN(view, b.g, '') : 'Incavo per glifo (vuoto)';
  else if (r === 'Gate') name = 'Porta verso un\'altra tavola';
  else if (/Start/.test(r || '')) name = 'Nodo di partenza';
  else if (PI.nodes[key]) name = lang() === 'en' ? PI.nodes[key].en : PI.nodes[key].it;
  else { const m = /^Generic_(?:Normal|Magic|Rare)_(\w+)$/.exec(key || ''); name = pstat(m ? m[1] : key) || RARIT[r] || ''; }
  return { name, desc, rar: RARIT[r] || r || '', on };
}
function glyphCard(view, b, PI, P) {
  if (!b.g) return `<div class="pcard"><div class="lbl">Glifo</div><div class="muted">Nessun glifo su questa tavola.</div></div>`;
  const gi = PI.glyphs[(b.g || '').toLowerCase()] || Object.values(PI.glyphs).find(x => x.it === b.g);
  const en = lang() === 'en';
  const RK = { '-1': 'Bonus extra se il requisito è soddisfatto', 0: 'Bonus a portata', 1: 'Dal livello 15', 2: 'Dal livello 46 (leggendario)' };
  return `<div class="pcard glyph"><div class="lbl">Glifo</div><div class="gh">${P?.glyphIcons?.[b.g] ? `<img class="gico" src="${esc(IMG(P.glyphIcons[b.g]))}" alt="">` : '<i class="gico"></i>'}<div><b>${esc(gi ? (en ? gi.en : gi.it) : TN(view, b.g, ''))}</b>${b.lvl ? `<small>livello ${b.lvl}</small>` : ''}</div></div>
    ${gi ? `<div class="greq">Raggio 3 (4 dal livello 15)${gi.reqIt ? ` · requisito: <b>${esc(en ? gi.reqEn : gi.reqIt)}</b> a portata` : ''}</div>
    ${gi.bonus.map(x => `<div class="gb r${x.rank}"><small>${RK[x.rank] ?? ''}</small>${esc(en ? x.en : x.it)}</div>`).join('')}
    <div class="muted" style="font-size:11px;margin-top:6px">I valori con la freccia vanno dal livello 1 al livello 100 del glifo.</div>` : '<div class="muted">Dettagli del glifo non trovati nei dati di gioco.</div>'}</div>`;
}
function boardGrid(view, P, b, PI, k) {
  const w = b.w || 21, q = ((Math.round((b.rot || 0) / 90) % 4) + 4) % 4;
  const R = (r, c) => q === 1 ? [c, w - 1 - r] : q === 2 ? [w - 1 - r, w - 1 - c] : q === 3 ? [w - 1 - c, r] : [r, c];
  const tiles = b.tiles.map((t, i) => {
    const [r, c] = R(t[0], t[1]), rar = t[5] === 'Paragon Glyph' ? 'Glyph' : (/Start/.test(t[5] || '') ? 'Start' : t[5]);
    let ic = tileIcon(t, b, P);
    let src = '';
    if (rar === 'Glyph') src = P.glyphIcons?.[b.g] || '';
    else if (ic) src = SA + 'Paragon/' + (t[2] && !/_active\.png$/.test(ic) ? ic.replace(/\.png$/, '_active.png') : ic);
    return `<div class="pt2 ${t[2] ? 'on' : ''} k-${(rar || 'Common').toLowerCase()}" data-i="${i}" style="left:${c / w * 100}%;top:${r / w * 100}%;width:${100 / w}%;height:${100 / w}%">${src ? `<img src="${esc(IMG(src))}" alt="" loading="lazy" onerror="this.remove()">` : ''}</div>`;
  }).join('');
  const on = b.tiles.filter(t => t[2]).length;
  const legT = b.tiles.find(t => (t[5] === 'Legendary'));
  const leg = legT ? tileInfo(legT, b, view, PI) : null;
  return `<div class="pmain"><div class="pgwrap"><div class="pgrid" id="pgrid">${tiles}</div><div class="plegend2">${[['Normale', 'common'], ['Magica', 'magic'], ['Rara', 'rare'], ['Leggendaria', 'legendary'], ['Glifo', 'glyph'], ['Porta', 'gate']].map(([l, c]) => `<span><i class="pt2 on k-${c}"></i>${l}</span>`).join('')}<span><i class="pt2 k-common"></i>non presa</span></div></div>
    <aside class="pside">
      <div class="pcard"><div class="lbl">Tavola ${k + 1}</div><b class="pbn">${esc(TN(view, b.n, ''))}</b><div class="muted" style="font-size:12px">${on} punti${b.rot ? ` · ruotata di ${b.rot}°` : ''}</div>${b.stats?.length ? `<div class="pstats">${b.stats.map(x => { const [a, n] = x.split(' '); return `<span><b>${esc(n || '')}</b> ${esc(pstat(a))}</span>`; }).join('')}</div>` : ''}</div>
      ${leg ? `<div class="pcard leg"><div class="lbl">Nodo leggendario${legT[2] ? '' : ' · non preso'}</div><b>${esc(leg.name)}</b>${leg.desc ? `<p>${esc(leg.desc)}</p>` : ''}</div>` : ''}
      ${glyphCard(view, b, PI, P)}
      <div class="pcard" id="phover"><div class="lbl">Casella</div><div class="muted" style="font-size:12px">Passa il mouse su una casella per vederne i dettagli.</div></div>
    </aside></div>`;
}
async function parView(box, view, v, b) {
  const ui = S.ui.build;
  const P = parNorm(v);
  if (!P) { box.innerHTML = '<div class="muted">Paragon non disponibile.</div>'; return; }
  box.innerHTML = '<div class="skel" style="height:420px"></div>';
  const PI = await pinfo();
  if (!P.steps[ui.pstep || 0]) ui.pstep = 0;
  const st = P.steps[ui.pstep || 0];
  if (ui.pboard == null || ui.pboard >= st.boards.length) ui.pboard = 0;
  const strip = `<div class="pstrip"><button data-k="-1" class="${ui.pboard === -1 ? 'on' : ''}"><span class="n">⊞</span><div><b>Panoramica</b><small>${st.boards.length} tavole</small></div></button>${st.boards.map((bd, i) => `<button data-k="${i}" class="${ui.pboard === i ? 'on' : ''}"><span class="n">${i + 1}</span><div><b>${esc(TN(view, bd.n, ''))}</b><small>${bd.g ? esc(TN(view, bd.g, '')) : 'senza glifo'}</small></div></button>`).join('')}</div>`;
  const steps = P.steps.length > 1 ? `<div class="seg" id="pstep">${P.steps.map((x, i) => `<button data-s="${i}" class="${i === (ui.pstep || 0) ? 'on' : ''}">${esc(x.name || 'Fase ' + (i + 1))}</button>`).join('')}</div>` : '';
  const total = P.points || st.boards.reduce((a, bd) => a + bd.tiles.filter(t => t[2]).length, 0);
  box.innerHTML = `<div class="row wrap" style="margin-bottom:10px;gap:8px">${steps}<span class="muted" style="font-size:12.5px">${total} punti paragon</span></div>${strip}<div id="pbody"></div>`;
  const body = $('#pbody', box);
  if (ui.pboard === -1) { body.innerHTML = paragonView(view, { points: P.points, boards: st.boards.map(bd => ({ ...bd, r: bd.rot })) }, P); bindViewer(body);
    let down = null;
    body.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    $$('.pbd', body).forEach(x => x.addEventListener('click', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return; ui.pboard = +x.dataset.k; parView(box, view, v, b); }));
  }
  else {
    const bd = st.boards[ui.pboard];
    body.innerHTML = boardGrid(view, P, bd, PI, ui.pboard);
    const hov = $('#phover', body);
    $('#pgrid', body).addEventListener('mouseover', e => {
      const el = e.target.closest('.pt2'); if (!el) return;
      const ti = tileInfo(bd.tiles[+el.dataset.i], bd, view, PI);
      hov.innerHTML = `<div class="lbl">Casella · ${esc(ti.rar)}${ti.on ? ' · <span style="color:var(--acc)">presa</span>' : ''}</div><b>${esc(ti.name)}</b>${ti.desc ? `<p>${esc(ti.desc)}</p>` : ''}`;
    });
  }
  $$('.pstrip button', box).forEach(x => x.onclick = () => { ui.pboard = +x.dataset.k; parView(box, view, v, b); });
  $$('#pstep button', box).forEach(x => x.onclick = () => { ui.pstep = +x.dataset.s; parView(box, view, v, b); if (isPinned(b.url)) pinBuild(b, view, v, true); });
  $('#toov', box)?.addEventListener('click', async () => { await pinBuild(b, view, v); });
}
const PTILE = 60;
const PRAR = { Common: '#5b534e', Magic: '#4f8bff', Rare: '#ffd24a', Legendary: '#ff7a2a', Glyph: '#c07bff', Gate: '#ddd' };
function paragonView(view, p, P) {
  const bs = p.boards;
  const pts = [];
  bs.forEach(b => { pts.push([b.x, b.y], [b.x + 21 * PTILE, b.y + 21 * PTILE]); });
  const minX = Math.min(...pts.map(q => q[0])) - 40, minY = Math.min(...pts.map(q => q[1])) - 70, maxX = Math.max(...pts.map(q => q[0])) + 40, maxY = Math.max(...pts.map(q => q[1])) + 40;
  const W = maxX - minX, H = maxY - minY;
  const boards = bs.map((b, bi) => `<div class="pbd" data-k="${bi}" title="Apri la tavola ${bi + 1}" style="left:${b.x - minX}px;top:${b.y - minY}px;transform:rotate(${b.r}deg)">${b.tiles.map(t => { const [r, c, a, alt, ic, rar] = t; return `<div class="ptile ${a ? 'on' : ''}" style="left:${c * PTILE}px;top:${r * PTILE}px;--rc:${PRAR[rar] || '#555'};transform:rotate(${-b.r}deg)" title="${esc(alt)}${rar ? ' · ' + esc(rar) : ''}">${ic ? `<img src="${esc(IMG(SA + 'Paragon/' + (a && !/_active\.png$/.test(ic) ? ic.replace(/\.png$/, '_active.png') : ic)))}" alt="">` : ''}</div>`; }).join('')}</div><div class="pbl" style="left:${b.x - minX + 21 * PTILE / 2}px;top:${b.y - minY - 4}px"><b>${bi + 1}</b> ${esc(TN(view, b.n, ''))}${b.g ? ` <em>(${esc(TN(view, b.g, ''))})</em>` : ''}</div>`).join('');
  return `<div class="vwrap"><div class="viewer tall" data-w="${W}" data-h="${H}" data-min="0.16" data-fx="${bs[0].x - minX + 630}" data-fy="${bs[0].y - minY + 630}"><div class="vin" style="width:${W}px;height:${H}px">${boards}</div></div><button class="btn sm vfit">Adatta alla finestra</button>${p.points ? `<span class="vrem">Punti: ${esc(p.points)}</span>` : ''}</div>
    <div class="bsec"><div class="lbl">Tavole e glifi</div><div class="pblist">${bs.map((b, i) => `<div class="pbi"><span class="n">${i + 1}</span><div><b>${esc(TN(view, b.n, ''))}</b>${b.g ? `<small>Glifo: ${esc(TN(view, b.g, ''))}</small>` : ''}${b.s?.length ? `<small class="muted">${esc(b.s.join(' · '))}</small>` : ''}${b.r ? `<small class="muted">Rotazione ${b.r}°</small>` : ''}</div></div>`).join('')}</div></div>`;
}
function mxParagonHTML(v) {
  const ui = S.ui.build;
  if (!v.mxParagon?.length) return '<div class="muted">Paragon non disponibile.</div>';
  if (!v.mxParagon[ui.pstep || 0]) ui.pstep = 0;
  return `<div class="row" style="margin:6px 0 4px"><div class="seg" id="pstep">${v.mxParagon.map((st, i) => `<button data-s="${i}" class="${i === (ui.pstep || 0) ? 'on' : ''}">${esc(st.name || 'Fase ' + (i + 1))}</button>`).join('')}</div></div>${PLEGEND}<div class="pboards" id="pboards"></div>`;
}
function bindMxParagon(box, view, v, b) {
  const ui = S.ui.build;
  if (!v.mxParagon?.length) return;
  const drawSteps = () => { const st = v.mxParagon[ui.pstep || 0]; $('#pboards', box).innerHTML = st.boards.map((bd, i) => boardCard(bd, i)).join(''); $$('#pboards canvas', box).forEach((c, i) => drawBoard(c, st.boards[i])); };
  drawSteps();
  $$('#pstep button', box).forEach(x => x.onclick = () => { ui.pstep = +x.dataset.s; $$('#pstep button', box).forEach(y => y.classList.toggle('on', y === x)); drawSteps(); });
}
const MERCL = { Mercenary: 'Mercenario', Reinforcement: 'Rinforzo', Skill: 'Abilità', Opportunity: 'Opportunità' };
function mercView(view, m) {
  if (!m) return '<div class="muted">Nessun mercenario indicato.</div>';
  return `<div class="mslots">${(m.slots || []).map(s => `<div class="mslot"><div class="lbl">${esc(MERCL[s.l] || s.l)}</div><div class="mico">${icoImg(s.i, '', s.n)}</div><b>${esc(TN(view, s.n, ''))}</b></div>`).join('')}</div>
    ${m.items?.length ? `<div class="bsec"><div class="lbl">Abilità del mercenario scelte · ${m.items.length}</div><div class="chips">${m.items.map(x => `<div class="chipi ${x.l ? 'big' : ''}">${icoImg(x.i, '', x.n)}<span>${esc(TN(view, x.n, ''))}</span></div>`).join('')}</div></div>` : ''}`;
}
const WARIT = { Whispers: 'Sussurri', 'Nightmare Dungeons': 'Spedizioni dell\'incubo', Helltides: 'Maree infernali', Undercity: 'Sottocittà', 'Boss Lairs': 'Covi dei boss', 'Infernal Hordes': 'Orde infernali', Pits: 'Fosse' };
function warView(view, war) {
  const ui = S.ui.build;
  const list = (war || []).filter(w => w.tree);
  if (!list.length) return '<div class="muted">Nessun piano di guerra indicato.</div>';
  if (!list[ui.war || 0]) ui.war = 0;
  const w = list[ui.war || 0];
  return `<div class="wtabs seg">${list.map((x, i) => `<button data-w="${i}" class="${i === (ui.war || 0) ? 'on' : ''}">${icoImg(x.i, 'ti', x.n)}${esc(lang() === 'en' ? x.n : (WARIT[x.n] || x.n))}</button>`).join('')}</div>${treeView(view, w.tree, 'war')}`;
}

// ---------------------------------------------------------------- extra della scheda build
// finestrelle col dettaglio (come su D4Builds) al passaggio del mouse
let TIPS = [];
function regTip(t) { TIPS.push(t); return TIPS.length - 1; }
function tipHTML(t) {
  const { x, view } = t, p = x.tip || {};
  const T = s => esc(TN(view, s, ''));
  if (t.kind === 'charm') {
    return `<div class="th"><b class="${p.my ? 'k-mythic' : 'tl'}">${esc(TN(view, p.n || x.n, x.it))}</b><small>${p.set?.n ? T(p.set.n) : (p.my ? 'Talismano mitico' : 'Talismano')}</small></div>${(p.vals || []).map(v => `<div class="tv">${v.b ? `<em>${T(v.b)}:</em> ` : ''}${T(v.t)}</div>`).join('')}${(p.eff || []).map(e => `<p>${T(e)}</p>`).join('')}`;
  }
  const kind = /aspect/i.test(x.n || '') ? 'legendary' : (view.tr['~m:' + x.n] ? 'mythic' : 'unique');
  const sub = (p.sub || '').replace(/^Mythic Unique/, 'Unico mitico').replace(/^Unique/, 'Unico').replace(/^Legendary/, 'Leggendario').replace(/^Runeword/, 'Parola runica');
  return `<div class="th"><b class="k-${kind}">${esc(TN(view, x.n, x.it))}</b><small>${esc(lang() === 'en' ? (p.sub || x.slot) : (sub.replace(/(Helm|Chest Armor|Gloves|Pants|Boots|Amulet|Ring \d|Ring|Offhand|Weapon.*|Bludgeoning Weapon|Slashing Weapon|Dual-Wield Weapon \d)$/, m => TN(view, m, '')) || TN(view, x.slot, x.slotIt)))}</small></div>
    ${p.desc ? `<p>${T(p.desc)}</p>` : ''}
    ${(p.stats || []).length ? `<div class="tsec">${p.stats.map(s => `<div class="tv">${s.ga ? '<i class="ga">★</i> ' : '• '}${T(s.t)}</div>`).join('')}</div>` : ''}
    ${(p.temper || []).length ? `<div class="tsec">${p.temper.map(s => `<div class="tv tp">⚒ ${T(s)}</div>`).join('')}</div>` : ''}
    ${(p.eff || []).map(e => `<p class="eff">${T(e)}</p>`).join('')}
    ${(p.hor || []).map(e => `<div class="tv hor">${T(e)}</div>`).join('')}
    ${p.drop ? `<div class="tdrop">Cade da: <b>${esc(p.drop)}</b></div>` : ''}
    ${!x.tip && view.src === 'd4b' ? `<div class="muted" style="font-size:11.5px;margin-top:6px">Dettagli in arrivo col prossimo aggiornamento dei dati.</div>` : ''}${x.asp ? `<div class="tv">${esc(TN(view, x.asp.n, x.asp.it))}</div>` : ''}`;
}
(function tipEvents() {
  let box;
  document.addEventListener('mouseover', e => {
    const el = e.target.closest?.('[data-tip]');
    if (!el || e.target.closest('.own')) { if (box) box.style.display = 'none'; return; }
    const t = TIPS[+el.dataset.tip]; if (!t) return;
    if (!box) { box = document.createElement('div'); box.className = 'tipbox glass'; document.body.appendChild(box); }
    box.innerHTML = tipHTML(t); box.style.display = 'block';
    const r = el.getBoundingClientRect(), bw = box.offsetWidth, bh = box.offsetHeight;
    let x = r.right + 10, y = r.top;
    if (x + bw > innerWidth - 8) x = r.left - bw - 10;
    if (x < 8) x = 8;
    if (y + bh > innerHeight - 8) y = innerHeight - bh - 8;
    box.style.left = x + 'px'; box.style.top = Math.max(8, y) + 'px';
  });
  document.addEventListener('scroll', () => { if (box) box.style.display = 'none'; }, true);
})();

// pezzi che hai già (salvati con la build)
const ownedOf = url => savedOf(url)?.owned || [];
function toggleOwned(b, slot) {
  if (!isSaved(b.url)) toggleSave(b);
  const cur = ownedOf(b.url);
  touchSaved(b.url, { owned: cur.includes(slot) ? cur.filter(x => x !== slot) : [...cur, slot] });
}

// rotazione presa dalle note della build (D4Builds) o, se manca, dalla barra delle abilità
function rotationLines(view, v) {
  const out = [];
  const notes = view.notes || [];
  let on = false;
  for (const line of notes) {
    const head = Array.isArray(line) && line.length === 1 && line[0]?.b ? line[0].b : null;
    if (head) { if (on) break; on = /rotation|rotazione/i.test(head); continue; }
    if (!on || !Array.isArray(line)) continue;
    const txt = line.map(x => typeof x === 'string' ? x : (x.b || TN(view, x.n, ''))).join('').replace(/^\s*[-•]\s*/, '').trim();
    if (txt) out.push(txt);
  }
  if (out.length) return { lines: out.slice(0, 12), from: 'note' };
  const keys = ['LMB', 'RMB', '1', '2', '3', '4'];
  return { lines: (v.skills || []).slice(0, 6).map((s, i) => `${keys[i]}: ${TN(view, s.n, s.it)}`), from: 'barra' };
}
function rotationHTML(view, v) {
  const r = rotationLines(view, v);
  if (!r.lines.length) return '';
  return `<div class="bsec"><div class="row"><div class="lbl">Rotazione${r.from === 'barra' ? ' · dalla barra delle abilità' : ''}</div><span class="sp"></span><button class="btn sm" id="rotov">Rotazione nell'overlay</button></div><ol class="rotlist">${r.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ol></div>`;
}

// cosa manca e dove farmarlo
function farmHTML(view, v, b) {
  const own = ownedOf(b.url);
  const miss = (v.gear || []).filter(x => x.n && !/^empty$/i.test(x.slot) && !own.includes(x.slot));
  const have = (v.gear || []).filter(x => own.includes(x.slot)).length;
  const rows = miss.map(x => {
    const asp = /aspect/i.test(x.n);
    let where = asp ? 'Aspetto: dal Codex del Potere (sotterranei) o da estrarre da un leggendario' : (x.tip?.drop ? x.tip.drop : '');
    if (!asp && !where) { const it = (S.lootIdx || {})[norm(x.n)]; if (it) where = [...new Set(it.sources.map(s => S.lootBoss?.[s.boss]?.name).filter(Boolean))].slice(0, 3).join(' · '); }
    return `<div class="frow"><span class="fslot">${esc(TN(view, x.slot, x.slotIt))}</span><b class="${asp ? 'k-legendary' : 'k-unique'}">${esc(TN(view, x.n, x.it))}</b><small>${esc(where || (asp ? '' : 'drop casuale (qualsiasi attività di fine gioco)'))}</small></div>`;
  }).join('');
  return `<div class="bsec"><div class="lbl">Cosa ti manca · ${have}/${(v.gear || []).filter(x => x.n && !/^empty$/i.test(x.slot)).length} pezzi trovati</div><div class="muted" style="font-size:12px;margin-bottom:8px">Segna con ✓ sull'icona i pezzi che hai già: qui restano quelli da farmare, con dove cercarli.</div>${rows ? `<div class="flist">${rows}</div>` : '<div class="muted">Hai tutto! 🎉</div>'}</div>`;
}
async function loadLootIdx() {
  if (S.lootIdx) return;
  try { const L = await getLoot(S.season); S.lootIdx = {}; (L.items || []).forEach(it => { S.lootIdx[norm(it.en)] = it; S.lootIdx[norm(it.name)] = it; }); S.lootBoss = Object.fromEntries((L.bosses || []).map(x => [x.id, x])); } catch { }
}

// filtro loot del gioco creato dalla build
function lootFilterHTML(view, v) {
  return `<div class="bsec"><div class="lbl">Filtro loot del gioco</div><div class="lfbox glass">
    <div class="muted" style="font-size:12.5px;line-height:1.5">Crea un filtro da importare in Diablo IV (Opzioni › Gameplay › Filtro bottino › Nuovo filtro › Importa): mette in risalto mitici, unici della build, i talismani dei set e i pezzi con gli affissi giusti per ogni slot.</div>
    <div class="row wrap" style="gap:12px;margin-top:10px"><label class="field" style="flex-direction:row;align-items:center;gap:8px"><span>Affissi giusti richiesti</span><select class="inp" id="lfmin"><option value="2">almeno 2</option><option value="3" selected>almeno 3</option><option value="4">almeno 4</option></select></label><label class="tog"><input type="checkbox" id="lfhide"><i></i><span><b>Nascondi il resto dell'equipaggiamento</b></span></label><span class="sp"></span><button class="btn pri" id="lfmake">Crea filtro</button></div>
    <div id="lfout"></div></div></div>`;
}
function lootReq(view, v, b) {
  const uniques = [], sets = new Set();
  (v.gear || []).forEach(x => { if (x.n && !/aspect/i.test(x.n) && !/^empty$/i.test(x.slot)) uniques.push(x.n); });
  (v.charms || []).forEach(c => { if (c.tip?.set?.n) sets.add(c.tip.set.n); else if (c.tip?.my || /mythic|unique/i.test(c.i || '')) uniques.push(c.n); });
  let slots = (v.stats || []).map(st => ({ slot: st.slot, stats: st.list.filter(x => !x.tf && !/^weapon type$/i.test(x.t)).map(x => x.t) }));
  if (!slots.length) slots = (v.gear || []).filter(x => x.tip?.stats?.length).map(x => ({ slot: x.slot, stats: x.tip.stats.map(s => s.t) }));
  return { name: b.title, uniques, sets: [...sets], slots, minAffix: +($('#lfmin')?.value || 3), hide: !!$('#lfhide')?.checked };
}

function bindGearExtras(box, view, v, b, redraw) {
  $$('.own', box).forEach(el => el.onclick = ev => { ev.stopPropagation(); toggleOwned(b, el.dataset.own); setTimeout(redraw, 50); });
  $('#rotov', box)?.addEventListener('click', async () => {
    const r = rotationLines(view, v);
    const o = { ...(S.st.settings.overlay || {}), rotation: { ...(S.st.settings.overlay?.rotation || {}), on: true }, rotTitle: b.title, rotLines: r.lines, enabled: true };
    try { S.st.settings = await post('/api/settings', { overlay: o }); toast('Rotazione impostata nell\'overlay'); } catch (e) { toast(e.message); }
  });
  $('#lfmake', box)?.addEventListener('click', async () => {
    const out = $('#lfout', box);
    out.innerHTML = '<div class="skel" style="height:60px;margin-top:10px"></div>';
    try {
      const r = await post('/api/lootfilter', lootReq(view, v, b));
      out.innerHTML = `<div class="lfres"><div class="row"><b>Filtro pronto · ${r.rules.length} regole</b><span class="sp"></span><button class="btn sm pri" id="lfcopy">${IC.copy} Copia codice</button></div><div class="chips" style="margin:8px 0">${r.rules.map(x => `<span class="badge">${esc(x)}</span>`).join('')}</div><textarea class="inp lfcode" readonly>${esc(r.code)}</textarea>${r.missing?.length ? `<div class="muted" style="font-size:11.5px;margin-top:6px">Non messe nel filtro (il gioco non le riconosce come affissi): ${esc(r.missing.join(', '))}</div>` : ''}${!(v.stats || []).length && !(v.gear || []).some(x => x.tip?.stats?.length) ? `<div class="muted" style="font-size:11.5px;margin-top:6px">Questa fonte non indica gli affissi per slot: il filtro mette in risalto solo mitici, unici e set.</div>` : ''}</div>`;
      $('#lfcopy', out).onclick = () => copy(r.code, 'Codice del filtro');
    } catch (e) { out.innerHTML = `<div class="muted" style="margin-top:8px">${esc(e.message)}</div>`; }
  });
  if (!S.lootIdx) loadLootIdx().then(() => { if ($('.flist', box)) redraw(); });
}

// build fissata: quella che stai giocando. Imposta da sola paragon, fase e rotazione dell'overlay
const isPinned = u => !!u && keyU(S.st.settings?.pinned?.url || '') === keyU(u);
function overlayFor(b, view, v) {
  const ui = S.ui.build;
  const mx = !v.paragon?.boards?.length && v.mxParagon?.length;
  const planner = v.paragon?.boards?.length ? 'd4b:' + keyU(b.url) + '/' : (mx ? view.plannerId : '');
  const step = mx ? (ui.pstep != null && v.mxParagon[ui.pstep] ? ui.pstep : v.mxParagon.length - 1) : 0;
  const r = rotationLines(view, v);
  const cur = S.st.settings.overlay || {};
  return { ...cur, enabled: true, planner, title: b.title, variant: ui.variant || 0, step, board: 0, paragon: { ...(cur.paragon || {}), on: !!planner }, rotation: { ...(cur.rotation || {}), on: r.lines.length > 0 || !!cur.rotation?.on }, rotTitle: b.title, rotLines: r.lines };
}
async function pinBuild(b, view, v, quiet) {
  const ui = S.ui.build;
  const pinned = { url: b.url, title: b.title, cls: b.cls, src: b.src, variant: ui.variant || 0, varName: v.name || '', at: Math.floor(Date.now() / 1000) };
  try {
    S.st.settings = await post('/api/settings', { pinned, overlay: overlayFor(b, view, v) });
    applySettings();
    if (!isSaved(b.url)) toggleSave(b);
    if (!quiet) toast('Build fissata: l\'overlay in gioco mostra la sua rotazione');
  } catch (e) { toast(e.message); }
}
async function unpinBuild() {
  try { S.st.settings = await post('/api/settings', { pinned: null }); applySettings(); toast('Build tolta dalla fissata'); } catch (e) { toast(e.message); }
}

// note personali sulle build salvate
function bindNote(b) {
  const el = $('#bnote'); if (!el) return;
  const sv = savedOf(b.url);
  if (!sv) { el.innerHTML = ''; return; }
  el.innerHTML = `<textarea class="inp bnote" placeholder="Le tue note su questa build (es. “manca il Tuskhelm, uso Writhing al posto”)">${esc(sv.note || '')}</textarea>`;
  const ta = $('textarea', el);
  ta.oninput = () => touchSaved(b.url, { note: ta.value });
}

// ---------------------------------------------------------------- confronto tra due build
const cmpList = () => { try { return JSON.parse(localStorage.getItem('hr.cmp') || '[]'); } catch { return []; } };
const cmpHas = url => cmpList().some(x => x.url === url);
function cmpToggle(b) {
  let l = cmpList();
  if (cmpHas(b.url)) l = l.filter(x => x.url !== b.url);
  else { l.push({ url: b.url, src: b.src, title: b.title, cls: b.cls, type: b.type, profile: b.profile || '', season: b.fromSeason || S.season }); if (l.length > 2) l = l.slice(-2); }
  localStorage.setItem('hr.cmp', JSON.stringify(l));
  cmpBar();
  toast(l.length === 2 ? 'Pronte per il confronto' : (cmpHas(b.url) ? 'Aggiunta al confronto: scegline un\'altra' : 'Tolta dal confronto'));
}
function cmpBar() {
  let el = $('#cmpbar'); const l = cmpList();
  if (!l.length || S.page === 'cmp') { el?.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'cmpbar'; el.className = 'glass'; document.body.appendChild(el); }
  el.innerHTML = `<span>⇄ <b>${l.map(x => esc(x.title)).join(' · ')}</b>${l.length < 2 ? ' <span class="muted">· scegli un\'altra build</span>' : ''}</span>${l.length === 2 ? '<button class="btn pri sm" id="cmpgo">Confronta</button>' : ''}<button class="btn sm ghost" id="cmpx">✕</button>`;
  $('#cmpgo', el)?.addEventListener('click', () => { location.hash = '#/cmp'; });
  $('#cmpx', el).onclick = () => { localStorage.removeItem('hr.cmp'); cmpBar(); };
}
async function loadView(b) { return viewOf(b); }
const pickVariant = (view, b) => { if (!/level/i.test(b.type)) { const i = view.variants.findIndex(v => /endgame/i.test(v.name || '')); if (i >= 0) return view.variants[i]; const j = view.variants.findIndex(v => !/level/i.test(v.name || '')); if (j >= 0) return view.variants[j]; } return view.variants[0]; };
const slotNorm = s => { s = String(s || '').toLowerCase(); if (/^ring/.test(s)) return s.replace(/\s*\d$/, '') + (/(2)$/.test(s) ? ' 2' : ' 1'); if (isWeapon(s)) return 'weapon'; return s; };
PAGES.cmp = async main => {
  const l = cmpList();
  cmpBar();
  main.innerHTML = `<div class="page"><div class="row" style="gap:8px;margin-bottom:12px"><button class="btn" id="cback">← Torna alle build</button><h1 class="pt" style="margin:0 0 0 6px;font-size:24px">Confronto</h1></div><div id="cbody"><div class="skel" style="height:400px"></div></div></div>`;
  $('#cback').onclick = () => history.length > 1 ? history.back() : (location.hash = '#/blist');
  if (l.length < 2) { $('#cbody').innerHTML = `<div class="glass empty">${IC.search}<span>Scegli due build con “⇄ Confronta” nella pagina di una build.</span></div>`; return; }
  let A, B;
  try { [A, B] = await Promise.all(l.map(loadView)); } catch (e) { $('#cbody').innerHTML = noData(e.message); return; }
  const va = pickVariant(A, l[0]), vb = pickVariant(B, l[1]);
  const by = v => { const m = {}; let w = 0; (v.gear || []).forEach(g => { if (!g.n || /^empty$/i.test(g.slot)) return; let k = slotNorm(g.slot); if (k === 'weapon') k = 'weapon ' + (++w); if (k === 'ring 1' && m[k]) k = 'ring 2'; if (m[k]) k += '+'; m[k] = g; }); return m; };
  const ga = by(va), gb = by(vb);
  const order = ['helm', 'chest armor', 'gloves', 'pants', 'boots', 'amulet', 'ring 1', 'ring 2', 'weapon 1', 'weapon 2', 'weapon 3', 'weapon 4', 'offhand'];
  const keys = [...new Set([...order.filter(k => ga[k] || gb[k]), ...Object.keys(ga), ...Object.keys(gb)])];
  const cell = (view, g) => g ? `<div class="ccell">${icoImg(g.i, 'ci', g.n, g.fb || slotIcon(g.slot))}<b>${esc(TN(view, g.n, g.it))}</b></div>` : '<span class="muted">—</span>';
  const same = (x, y) => x && y && norm(x.n) === norm(y.n);
  const listCmp = (title, xa, xb) => { const na = new Set(xa.map(x => norm(x.n))), nb = new Set(xb.map(x => norm(x.n))); return `<tr class="sub"><td colspan="3">${title}</td></tr><tr><td></td><td>${xa.map(x => `<span class="badge ${nb.has(norm(x.n)) ? '' : 'diff'}">${esc(TN(A, x.n, x.it))}</span>`).join(' ') || '—'}</td><td>${xb.map(x => `<span class="badge ${na.has(norm(x.n)) ? '' : 'diff'}">${esc(TN(B, x.n, x.it))}</span>`).join(' ') || '—'}</td></tr>`; };
  const shared = keys.filter(k => same(ga[k], gb[k])).length;
  $('#cbody').innerHTML = `<div class="glass card"><div class="muted" style="margin-bottom:10px">${shared} pezzi su ${keys.length} uguali · le differenze sono evidenziate</div><table class="ctable"><thead><tr><th></th><th>${clsIcon(l[0].cls, 16)} ${esc(l[0].title)}<small>${esc(l[0].src)} · ${esc(va.name || '')}</small></th><th>${clsIcon(l[1].cls, 16)} ${esc(l[1].title)}<small>${esc(l[1].src)} · ${esc(vb.name || '')}</small></th></tr></thead><tbody>
    <tr class="sub"><td colspan="3">Equipaggiamento</td></tr>
    ${keys.map(k => `<tr class="${same(ga[k], gb[k]) ? '' : 'diff'}"><td class="sl">${esc(TN(A, (ga[k] || gb[k]).slot, (ga[k] || gb[k]).slotIt))}</td><td>${cell(A, ga[k])}</td><td>${cell(B, gb[k])}</td></tr>`).join('')}
    ${listCmp('Abilità', va.skills || [], vb.skills || [])}
    ${listCmp('Talismani e sigillo', [...(va.seal ? [va.seal] : []), ...(va.charms || [])], [...(vb.seal ? [vb.seal] : []), ...(vb.charms || [])])}
    ${listCmp('Rune', va.runes || [], vb.runes || [])}
  </tbody></table></div>`;
};

// ---------------------------------------------------------------- patch: novità per le tue build
async function patchForYou(el) {
  if (!el) return;
  const saved = savedList();
  const classes = [...new Set([...saved.map(x => x.cls), S.cls])];
  const names = new Set();
  for (const sv of saved.slice(0, 6)) {
    try { const b = { ...sv, profile: sv.profile }; const view = await loadView(b); const v = view.variants[sv.variant] || pickVariant(view, b); (v.skills || []).forEach(x => names.add(x.n)); (v.gear || []).forEach(x => x.n && !/^empty$/i.test(x.slot) && names.add(x.n)); } catch { }
  }
  let p; try { p = await api('/api/patches'); } catch { el.innerHTML = '<div class="muted">Note delle patch non disponibili.</div>'; return; }
  const a = p.articles?.[0], x = a?.patches?.[0];
  if (!x) { el.innerHTML = '<div class="muted">Nessuna patch.</div>'; return; }
  const doc = new DOMParser().parseFromString(x.html || '', 'text/html');
  const clsWords = { barbarian: 'Barbarian', druid: 'Druid', necromancer: 'Necromancer', rogue: 'Rogue', sorcerer: 'Sorcerer', spiritborn: 'Spiritborn', paladin: 'Paladin', warlock: 'Warlock' };
  const hits = [];
  let h3 = '', h4 = '';
  doc.body.querySelectorAll('h2,h3,h4,li').forEach(n => {
    if (n.tagName === 'H2') { h3 = ''; h4 = ''; return; }
    if (n.tagName === 'H3') { h3 = n.textContent.trim(); h4 = ''; return; }
    if (n.tagName === 'H4') { h4 = n.textContent.trim(); return; }
    if (n.querySelector('li')) return;
    const t = n.textContent.trim();
    const byName = [...names].find(nm => nm.length > 3 && t.toLowerCase().includes(nm.toLowerCase()));
    const byCls = classes.find(c => new RegExp('\\b' + clsWords[c] + '\\b', 'i').test(h3));
    if (byName || byCls) hits.push({ t, why: byName ? TN({ tr: {} }, byName, '') : clsName(byCls) + (h4 ? ' · ' + h4 : '') });
  });
  el.innerHTML = hits.length ? `<div class="muted" style="font-size:12px;margin-bottom:6px">${esc(x.version || '')} · ${hits.length} modifiche che toccano le tue classi e build</div><div class="pfy">${hits.slice(0, 12).map(h => `<div class="pfyi"><span class="badge">${esc(h.why)}</span><span>${esc(h.t.length > 220 ? h.t.slice(0, 220) + '…' : h.t)}</span></div>`).join('')}</div>${hits.length > 12 ? `<a class="link" href="#/patch" style="font-size:12.5px">…e altre ${hits.length - 12} nella pagina Patch →</a>` : ''}` : `<div class="muted">L'ultima patch (${esc(x.version || '')}) non tocca le tue classi o le build salvate.</div>`;
}

// ---------------------------------------------------------------- paragon
const PCOL = { 1: ['#2a2422', '#d8cfc8'], 2: ['#1c2a44', '#4f8bff'], 3: ['#3a321a', '#ffd24a'], 4: ['#40200f', '#ff7a2a'], 5: ['#333', '#fff'], 6: ['#2c1a40', '#c07bff'], 7: ['#1a3a2a', '#7be0a5'] };
const PLEGEND = `<div class="plegend">${[['Normale', 1], ['Magica', 2], ['Rara', 3], ['Leggendaria', 4], ['Glifo', 6], ['Porta', 5]].map(([l, k]) => `<span><i style="background:${PCOL[k][1]}"></i>${l}</span>`).join('')}<span><i style="background:${PCOL[1][0]};border:1px solid #555"></i>non presa</span></div>`;
function boardCard(bd, i) {
  const leg = (bd.legend || []).map(x => { const [a, e] = x.split('|'); return nm(a, e); })[0];
  return `<div class="pboard" title="Ruota la tavola come indicato prima di posizionarla"><div class="h"><span class="n">${i + 1}</span><b>${esc(nm(bd.name, bd.en))}</b></div><canvas width="${bd.width * 8}" height="${bd.width * 8}"></canvas><small>${bd.rotation ? `Rotazione Maxroll: ${bd.rotation} ${bd.rotation === 1 ? 'scatto' : 'scatti'}` : 'Nessuna rotazione'} · ${bd.points} punti</small>${bd.glyph ? `<small>Glifo: <b style="color:var(--ink)">${esc(nm(bd.glyph, bd.glyphEn))}</b>${bd.glyphLvl ? ' liv. ' + bd.glyphLvl : ''}</small>` : ''}${leg ? `<small style="color:#ff9a52">${esc(leg)}</small>` : ''}</div>`;
}
function drawBoard(c, bd) {
  const g = c.getContext('2d'), w = bd.width, s = c.width / w;
  g.clearRect(0, 0, c.width, c.height);
  for (let i = 0; i < bd.cells.length; i++) {
    const t = bd.cells[i]; if (t === '0') continue;
    const sel = bd.sel[i] === '1', cc = PCOL[t] || PCOL[1];
    g.fillStyle = sel ? cc[1] : cc[0];
    const x = (i % w) * s, y = Math.floor(i / w) * s;
    g.fillRect(x + .5, y + .5, s - 1, s - 1);
  }
}
