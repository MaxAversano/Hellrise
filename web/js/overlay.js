'use strict';
// ---------------------------------------------------------------- overlay in gioco
const MOVEKEYS = [[0xA4, 'Alt sinistro'], [0xA5, 'Alt destro (AltGr)'], [0xA2, 'Ctrl sinistro'], [0xA3, 'Ctrl destro'], [0xA0, 'Shift sinistro'], [0x09, 'Tab'], [0x14, 'Bloc Maiusc'], [0xC0, 'ò'], [0xDC, '\\ (sotto Esc)'], [0x05, 'Tasto laterale mouse 4'], [0x06, 'Tasto laterale mouse 5'], ...Array.from({ length: 12 }, (_, i) => [0x70 + i, 'F' + (i + 1)])];
PAGES.overlay = async main => {
  const o = S.st.settings.overlay || {};
  const tg = (path, label, small) => { const v = path.split('.').reduce((a, k) => a?.[k], o); return `<label class="tog"><input type="checkbox" data-o="${path}" ${v ? 'checked' : ''}><i></i><span><b>${label}</b>${small ? `<small>${small}</small>` : ''}</span></label>`; };
  main.innerHTML = `<div class="page">
    <div class="hdr"><div><h1 class="pt">Overlay in gioco</h1><p class="sub" style="margin:0">Riquadri sopra Diablo IV (finestra senza bordi): timer degli eventi, rotazione delle abilità e oggetti da farmare. Non legge e non tocca il gioco.</p></div><span class="sp"></span><span class="statusline"><span class="dot ${S.st.diablo ? 'ok' : ''}"></span>${S.st.diablo ? 'Diablo IV aperto' : 'Diablo IV chiuso'}</span></div>
    <div class="sgrid">
      <div class="glass card"><h2>Generale</h2>
        ${tg('enabled', 'Overlay attivo', 'Compare solo quando Diablo IV è in primo piano')}
        ${tg('always', 'Mostralo anche fuori dal gioco', 'Utile per provarlo e sistemare le posizioni')}${tg('hideCapture', 'Nascondilo a OBS e alle registrazioni', 'Spento: l\'overlay si vede nelle catture dello schermo (OBS “Cattura schermo”)')}
        <label class="field"><span>Dimensione · <b id="scv">${Math.round((o.scale || 1) * 100)}%</b></span><input type="range" min="0.6" max="1.6" step="0.05" value="${o.scale || 1}" data-o="scale"></label>
        <label class="field"><span>Opacità · <b id="opv">${o.opacity || 92}%</b></span><input type="range" min="20" max="100" step="2" value="${o.opacity || 92}" data-o="opacity"></label>
        <label class="field"><span>Tieni premuto per spostare e bloccare i riquadri</span><select class="inp" data-o="moveKey">${MOVEKEYS.map(([v, l]) => `<option value="${v}" ${(o.moveKey || 0xA4) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
        <div class="muted" style="font-size:12.5px;line-height:1.5">In gioco, tenendo premuto il tasto scelto, trascini i riquadri col mouse; il lucchetto in alto a destra di ogni riquadro lo blocca (o lo sblocca) dov'è. Lasciando il tasto i clic tornano al gioco.</div>
        ${tg('timers.lock', 'Timer bloccati')}
        <div class="keys" style="margin-top:6px"><span class="keycap">Ctrl+Shift+O</span><span>mostra o nasconde tutto</span><span class="keycap">Ctrl+Shift+E</span><span>sposta i riquadri col mouse (poi di nuovo per finire)</span><span class="keycap">Ctrl+Shift+T</span><span>timer sì/no</span></div>
      </div>
      <div class="glass card"><h2>Timer degli eventi</h2>
        ${tg('timers.on', 'Mostra i timer')}
        ${tg('tBoss', 'Boss del mondo')}${tg('tHelltide', 'Marea infernale')}${tg('tLegion', 'Legione')}
      </div>
      <div class="glass card"><h2>Rotazione delle abilità</h2>
        ${tg('rotation.on', 'Mostra la rotazione', o.rotLines?.length ? esc(o.rotTitle || '') + ' · ' + o.rotLines.length + ' passaggi' : 'Fissa una build con 📌: la rotazione arriva da sola')}
        ${tg('rotation.lock', 'Riquadro rotazione bloccato')}
        ${o.rotLines?.length ? `<ol class="rotlist">${o.rotLines.map(l => `<li>${esc(l)}</li>`).join('')}</ol>` : ''}
      </div>
      <div class="glass card"><h2>Da farmare</h2>
        ${tg('lootBox.on', 'Mostra gli oggetti da farmare', (o.loot || []).length ? (o.loot || []).length + ' oggetti · in gioco li togli con la ✕ (basta passarci sopra col mouse)' : 'Aggiungili dalla Loot table o dal pannello delle build con “+ overlay”')}
        ${tg('lootBox.lock', 'Riquadro bloccato')}
        ${(o.loot || []).length ? `<ol class="rotlist">${o.loot.map(l => `<li><b>${esc(l.n)}</b>${l.where ? ` <span class="muted">· ${esc(l.where)}</span>` : ''}</li>`).join('')}</ol>` : ''}
      </div>
      <div class="glass card"><h2>Spia delle macro</h2>
        ${tg('macroBox.on', 'Mostra quali macro stanno girando', 'Appare solo con le macro attive: profilo in uso e attivatori accesi')}
        ${tg('macroBox.lock', 'Riquadro bloccato')}
      </div>
    </div></div>`;
  const save = async patch => { const cur = { ...(S.st.settings.overlay || {}) }; for (const [k, v] of Object.entries(patch)) { const ks = k.split('.'); if (ks.length === 2) cur[ks[0]] = { ...(cur[ks[0]] || {}), [ks[1]]: v }; else cur[k] = v; } try { S.st.settings = await post('/api/settings', { overlay: cur }); } catch (e) { toast(e.message); } };
  $$('#ovmode button', main).forEach(b => b.onclick = async () => { await save({ mode: b.dataset.m }); PAGES.overlay(main); });
  $$('[data-o]', main).forEach(inp => {
    if (inp.dataset.o === 'scale') { inp.oninput = () => $('#scv').textContent = Math.round(inp.value * 100) + '%'; inp.onchange = () => save({ scale: +inp.value }); return; }
    if (inp.dataset.o === 'opacity') { inp.oninput = () => { $('#opv').textContent = inp.value + '%'; clearTimeout(inp._t); inp._t = setTimeout(() => save({ opacity: +inp.value }), 150); }; return; }
    if (inp.tagName === 'SELECT') { inp.onchange = () => save({ [inp.dataset.o]: +inp.value }); return; }
    inp.onchange = () => save({ [inp.dataset.o]: inp.checked });
  });
};
