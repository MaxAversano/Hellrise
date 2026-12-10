'use strict';
// ---------------------------------------------------------------- patch
PAGES.patch = async main => {
  const ui = S.ui.patch ||= { sel: 'a0p0' };
  main.innerHTML = `<div class="page"><div class="hdr"><div><h1 class="pt">Patch e hotfix</h1><p class="sub" style="margin:0">Note ufficiali di Blizzard e messaggi dello staff sul forum</p></div></div><div class="psplit"><div class="glass plist" id="plist"><div class="skel" style="height:300px"></div></div><div class="glass pbody" id="pbody"></div></div></div>`;
  let d;
  try { d = await api('/api/patches'); } catch (e) { $('#plist').innerHTML = noData(e.message); $('#pbody').innerHTML = ''; return; }
  const items = [];
  (d.articles || []).forEach((a, ai) => (a.patches || []).forEach((p, pi) => items.push({ id: `a${ai}p${pi}`, title: p.title, group: a.title, html: p.html, url: a.url, date: p.date, kind: a.ptr ? 'PTR' : 'Patch' })));
  (d.forum || []).forEach((f, i) => items.push({ id: 'f' + i, title: f.title, group: 'Forum · staff Blizzard', html: f.html || `<p>${esc(f.excerpt)}</p>`, url: f.url, date: f.at, kind: 'Forum', author: f.author }));
  if (!items.length) { $('#plist').innerHTML = '<div class="muted" style="padding:12px">Nessuna patch.</div>'; return; }
  let g = '';
  $('#plist').innerHTML = items.map(it => { const h = it.group !== g ? `<div class="lbl" style="padding:12px 12px 6px">${esc(it.group)}</div>` : ''; g = it.group; return h + `<div class="prow ${ui.sel === it.id ? 'on' : ''}" data-id="${it.id}"><b>${esc(it.title)}</b><small>${it.date ? dateLbl(it.date) : ''}${it.author ? ' · ' + esc(it.author) : ''}</small></div>`; }).join('');
  const show = id => { const it = items.find(x => x.id === id) || items[0]; ui.sel = it.id; $$('.prow').forEach(r => r.classList.toggle('on', r.dataset.id === it.id)); $('#pbody').innerHTML = `<div class="row"><span class="badge">${esc(it.kind)}</span><span class="muted" style="font-size:12.5px">${esc(it.group)}${it.date ? ' · ' + dateLbl(it.date) : ''}</span><span class="sp"></span><button class="btn sm" id="pext">${IC.ext} Originale</button></div><h1 class="pt" style="font-size:24px;margin:12px 0 4px">${esc(it.title)}</h1><div class="${it.kind === 'Forum' ? 'blue' : ''}">${it.html || ''}</div>`; $('#pext').onclick = () => openLink(it.url); $('#pbody').scrollTop = 0; };
  $$('.prow').forEach(r => r.onclick = () => show(r.dataset.id));
  show(ui.sel);
};
