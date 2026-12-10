'use strict';
// ---------------------------------------------------------------- ricerca globale
(() => {
  const inp = $('#gsearch');
  const box = document.createElement('div'); box.className = 'glass gres'; document.body.appendChild(box);
  const place = () => { const r = inp.closest('.gsearch').getBoundingClientRect(); box.style.left = r.left + 'px'; box.style.top = r.bottom + 6 + 'px'; };
  let tm;
  inp.oninput = () => { clearTimeout(tm); tm = setTimeout(run, 120); };
  inp.onfocus = () => inp.value && run();
  inp.onkeydown = e => { if (e.key === 'Escape') { inp.value = ''; box.classList.remove('on'); inp.blur(); } if (e.key === 'Enter') { const f = $('.mrow', box); f?.click(); } };
  addEventListener('keydown', e => { if (e.ctrlKey && e.key.toLowerCase() === 'k') { e.preventDefault(); inp.focus(); inp.select(); } });
  addEventListener('mousedown', e => { if (!e.target.closest('.gres') && e.target !== inp) box.classList.remove('on'); });
  async function run() {
    const q = norm(inp.value.trim());
    if (q.length < 2) { box.classList.remove('on'); return; }
    place();
    let L = null, B = null;
    try { L = await getLoot(S.season); } catch { }
    try { B = await getBuilds(S.season); } catch { }
    const items = (L?.items || []).filter(it => !it.mat && (norm(it.name).includes(q) || norm(it.en).includes(q))).slice(0, 7);
    const bosses = (L?.bosses || []).filter(b => norm(b.name).includes(q)).slice(0, 3);
    const builds = (B?.builds || []).filter(b => norm(b.title).includes(q)).slice(0, 6);
    const bossById = Object.fromEntries((L?.bosses || []).map(b => [b.id, b]));
    box.innerHTML = (items.length ? `<div class="lbl" style="padding:6px 10px">Oggetti</div>` + items.map(it => `<div class="mrow" data-q="${esc(it.en)}"><div class="t"><b style="color:${it.mythic ? '#d9a0ff' : '#e8b56a'}">${esc(nm(it.name, it.en))}</b><small>${esc([...new Set(it.sources.map(s => bossById[s.boss]?.name).filter(Boolean))].slice(0, 3).join(' · '))}</small></div></div>`).join('') : '') +
      (bosses.length ? `<div class="lbl" style="padding:6px 10px">Boss</div>` + bosses.map(b => `<div class="mrow" data-boss="${b.id}"><div class="t"><b>${esc(b.name)}</b><small>${(b.items || []).length} oggetti</small></div></div>`).join('') : '') +
      (builds.length ? `<div class="lbl" style="padding:6px 10px">Build</div>` + builds.map(b => `<div class="mrow" data-burl="${esc(b.url)}" data-bcls="${b.cls}">${tierBadge(b.tier, b.cls)}<div class="t"><b>${esc(b.title)}</b><small>${esc(b.src)} · ${esc(clsName(b.cls))}</small></div></div>`).join('') : '') ||
      `<div class="muted" style="padding:12px">Nessun risultato</div>`;
    box.classList.add('on');
    $$('.mrow', box).forEach(r => r.onclick = () => {
      box.classList.remove('on');
      if (r.dataset.q) { S.ui.drop = { ...(S.ui.drop || {}), q: r.dataset.q, boss: '' }; location.hash = '#/drop'; if (S.page === 'drop') route(); }
      else if (r.dataset.boss) { S.ui.drop = { ...(S.ui.drop || {}), q: '', boss: r.dataset.boss }; location.hash = '#/drop'; if (S.page === 'drop') route(); }
      else { setCls(r.dataset.bcls); const b = (B?.builds || []).find(x => x.url === r.dataset.burl); if (b) { const was = location.hash; openBuildPage(b); if (location.hash === was) route(); } }
      inp.value = '';
    });
  }
})();

// ---------------------------------------------------------------- finestra senza bordi
document.addEventListener('mousedown', e => {
  if (e.button !== 0 || !document.body.classList.contains('frameless')) return;
  const z = e.target.closest('[data-rz]'); if (z) { e.preventDefault(); fetch('/api/win?a=size' + z.dataset.rz); return; }
  const b = e.target.closest('[data-win]'); if (b) { e.preventDefault(); fetch('/api/win?a=' + b.dataset.win); return; }
  if (e.target.closest('header.top') && !e.target.closest('a,button,input,select,label,.chipev,.seasonpick') && e.detail === 1) fetch('/api/win?a=drag');
});
document.addEventListener('dblclick', e => { if (document.body.classList.contains('frameless') && e.target.closest('header.top') && !e.target.closest('a,button,input,select,label')) fetch('/api/win?a=max'); });
function sendInner() { if (!window.DEMO) fetch(`/api/win?a=inner&h=${innerHeight}&d=${devicePixelRatio}`).catch(() => { }); }
addEventListener('resize', sendInner); setTimeout(sendInner, 300);
// barra della raccolta in sottofondo (D4Builds e Mobalytics) con il tempo stimato
function collectBar(c) {
  let el = $('#colbar');
  if (!c?.running) { if (el) { el.classList.add('done'); setTimeout(() => el.remove(), 500); } return; }
  if (!el) { el = document.createElement('div'); el.id = 'colbar'; el.className = 'glass'; el.innerHTML = '<div class="cbt"></div><div class="cbtrack"><i></i></div>'; document.body.appendChild(el); }
  const pct = c.total ? Math.min(100, Math.round(c.done / c.total * 100)) : 3;
  const eta = c.eta > 0 ? (c.eta >= 90 ? `circa ${Math.round(c.eta / 60)} min` : `meno di 2 min`) : 'calcolo il tempo…';
  el.querySelector('.cbt').innerHTML = `<b>Scarico le build</b> · ${esc(c.step || '')}${c.total ? ` · ${c.done}/${c.total}` : ''}<span class="sp"></span><span class="muted">${eta}</span>`;
  el.querySelector('.cbtrack i').style.width = pct + '%';
}
function updBar(ready) {
  let el = $('#updbar');
  if (!ready) { if (el) el.remove(); return; }
  if (el) return;
  el = document.createElement('div'); el.id = 'updbar'; el.className = 'glass';
  el.innerHTML = `<span>✨ <b>Nuova versione di Hellrise</b> pronta</span><button class="btn pri sm">Aggiorna ora</button>`;
  el.querySelector('button').onclick = () => { el.querySelector('button').textContent = 'Riavvio…'; fetch('/api/win?a=update'); };
  document.body.appendChild(el);
}

boot();
