'use strict';
// =====================================================================
const PAGES = {};

PAGES.home = async main => {
  const evs = S.events?.events || [];
  const card = (k, label) => {
    const e = evs.find(x => x.kind === k && evState(x) !== 'past');
    if (!e) return `<div class="glass evcard"><div class="ic k-${k}">${IC[k]}</div><h3>${label}</h3><div class="big">—</div></div>`;
    const live = evState(e) === 'live';
    const where = k === 'boss' ? (e.zones?.length ? `<b>${esc(e.title)}</b> · ${esc(zonesTxt(e.zones))}` : `<b>${esc(e.title)}</b>`) : (k === 'helltide' ? (live ? 'Attiva ora in una regione' : 'Prossima marea') : (live ? 'Raduno in corso' : 'Prossimo raduno'));
    return `<div class="glass evcard ${live ? 'live' : ''}" onclick="location.hash='#/eventi'"><i class="glow k-${k}"></i><div class="ic k-${k}">${IC[k]}</div><h3>${label} · ${live ? 'in corso' : dayLbl(e.start) + ' alle ' + hhmm(e.start)}</h3><div class="big" data-cd="${e.start}" data-end="${e.end}" data-livefmt="left">${live ? 'termina tra ' + fmtLeft(e.end - nowS()) : fmtLeft(e.start - nowS())}</div><div class="where">${where}${e.guess ? ' <span class="muted">(stimato)</span>' : ''}</div>${live ? `<div class="bar"><i data-bar="${e.start}" data-end="${e.end}"></i></div>` : ''}</div>`;
  };
  main.innerHTML = `<div class="page">
    <h1 class="pt">Bentornato nel Santuario</h1><p class="sub">Stagione ${S.season || '—'} · ${esc(seasonLabel())}</p>
    <div class="hero">${card('boss', 'Boss del mondo')}${card('helltide', 'Marea infernale')}${card('legion', 'Legione')}</div>
    <div class="home2">
      <div class="glass card"><h2>Le migliori build ora <span class="count">tier list di Rob2628</span><span class="sp"></span><a class="link" href="#/blist" style="font-size:12.5px">Tutte le build →</a></h2><div class="mini" id="topb"><div class="skel" style="height:220px"></div></div></div>
      <div class="grid" style="align-content:start">
        <div class="glass card"><h2>Dalla patch per te</h2><div id="hpatch"><div class="skel" style="height:60px"></div></div></div>
        <div class="glass card"><h2>Le tue build <span class="sp"></span><a class="link" href="#/blist" style="font-size:12.5px">Tutte →</a></h2><div id="hsaved"></div></div>
        <div class="glass card"><h2>Leveling consigliato <span class="count">${esc(clsName(S.cls))}</span></h2><div class="mini" id="topl"><div class="skel" style="height:60px"></div></div></div>
        <div class="glass card"><h2>Ultima patch</h2><div id="lastp"><div class="skel" style="height:60px"></div></div></div>
        <div class="glass card"><h2>Stato dei dati</h2><div id="dstat"></div></div>
      </div>
    </div></div>`;
  renderDataStatus($('#dstat'));
  renderSaved($('#hsaved'), true);
  patchForYou($('#hpatch'));
  try {
    const b = await getBuilds(S.season);
    const rob = b.rob?.tier || [];
    $('#topb').innerHTML = rob.length ? rob.slice(0, 8).map(r => `<div class="mrow" data-cls="${r.cls}">${tierBadge(r.tier, r.cls)}<div class="t"><b>${esc(r.build)}</b><small>${esc(clsName(r.cls))}${r.info ? ' · ' + esc(r.info) : ''}</small></div><span class="ci" style="color:var(--mute)">${clsIcon(r.cls, 18)}</span></div>`).join('') : '<div class="muted">Tier list non ancora disponibile per questa stagione.</div>';
    $('#toplrow')?.addEventListener('click', () => { if (lv?.maxroll) { (S.ui.build ||= { type: 'Endgame', src: 'all', variant: 0 }).variantName = 'level'; openBuildPage(lv.maxroll); } else location.hash = '#/blist'; });
    $$('#topb .mrow').forEach(r => r.onclick = () => { setCls(r.dataset.cls); location.hash = '#/blist'; });
    const lv = levelingPick(b, S.cls);
    $('#topl').innerHTML = lv ? `<div class="mrow" id="toplrow">${tierBadge(lv.tier, S.cls)}<div class="t"><b>${esc(lv.title)}</b><small>${esc(lv.info || lv.src)}</small></div></div>` : '<div class="muted">Nessuna build leveling per questa classe.</div>';
  } catch (e) { $('#topb').innerHTML = noData(e.message); $('#topl').innerHTML = ''; }
  try {
    const p = await api('/api/patches');
    const a = p.articles?.[0], x = a?.patches?.[0];
    $('#lastp').innerHTML = x ? `<div class="mrow" onclick="location.hash='#/patch'"><span class="badge">${esc(x.version || 'Patch')}</span><div class="t"><b>${esc(a.title)}</b><small>${esc(x.title)}</small></div></div>` : '<div class="muted">Nessuna patch.</div>';
  } catch { $('#lastp').innerHTML = '<div class="muted">Note delle patch non ancora scaricate.</div>'; }
};
function seasonLabel() { const s = (S.st.seasons || []).find(x => x.n === S.season); return s ? (s.ptr ? 'dati del PTR, in arrivo' : 'stagione in corso') : 'in attesa dei dati'; }
function renderDataStatus(el) {
  const r = S.st.remote || {};
  const ok = r.configured && !r.error;
  const errs = Object.entries(r.errors || {});
  el.innerHTML = `<div class="statusline"><span class="dot ${ok ? (errs.length ? 'warn' : 'ok') : 'bad'}"></span>${ok ? 'Server aversano.design collegato' : (r.configured ? 'Server non raggiungibile' : 'Server non configurato')}${r.at ? ` · aggiornato ${new Date(r.at * 1000).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` : ''}</div>
    ${r.error ? `<div class="muted" style="margin-top:6px;font-size:12px">${esc(r.error)}</div>` : ''}
    ${errs.length ? `<div class="muted" style="margin-top:8px;font-size:12px">${errs.map(([k, v]) => `<div>⚠ ${esc(k)}: ${esc(v)}</div>`).join('')}</div>` : ''}
    ${S.st.gameData ? `<div class="statusline" style="margin-top:8px"><span class="dot warn"></span>${esc(S.st.gameData)}</div>` : ''}`;
}
function setCls(c) { S.cls = c; localStorage.setItem('hr.cls', c); }
function levelingPick(b, cls) {
  const rob = (b.rob?.leveling || []).filter(r => r.cls === cls);
  if (rob.length) { const r = rob[0]; const m = b.builds.find(x => x.cls === cls && /level/i.test(x.type) && x.src === 'Maxroll'); return { title: r.build, tier: r.tier, info: r.info, url: r.url, src: 'Rob2628', maxroll: m }; }
  const m = b.builds.find(x => x.cls === cls && /level/i.test(x.type));
  return m ? { title: m.title, tier: m.tier, info: m.src, url: m.url, src: m.src, maxroll: m.src === 'Maxroll' ? m : null } : null;
}
