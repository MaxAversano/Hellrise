'use strict';
// ---------------------------------------------------------------- impostazioni
PAGES.impostazioni = async main => {
  const s = S.st.settings || {};
  const tg = (k, label, small) => `<label class="tog"><input type="checkbox" data-k="${k}" ${s[k] ? 'checked' : ''}><i></i><span><b>${label}</b>${small ? `<small>${small}</small>` : ''}</span></label>`;
  main.innerHTML = `<div class="page"><h1 class="pt">Impostazioni</h1><p class="sub">Hellrise ${esc(S.st.version || '')} · i dati restano sul tuo PC</p>
    <div class="sgrid">
      <div class="glass card"><h2>Lingua dei nomi di gioco</h2>
        ${tg('langIt', 'Traduci in italiano', 'Oggetti, aspetti, abilità e classi con i nomi italiani del gioco. Disattiva per tenerli in inglese.')}
      </div>
      <div class="glass card"><h2>Notifiche</h2>
        ${tg('notifications', 'Notifiche di Windows')}
        ${tg('notifyBoss', 'Boss del mondo')}${tg('notifyHelltide', 'Maree infernali')}${tg('notifyLegion', 'Legioni')}
        <label class="field"><span>Avvisami prima di (minuti)</span><input class="inp" type="number" min="1" max="60" data-k="notifyBefore" value="${s.notifyBefore || 5}" style="width:110px"></label>
        ${tg('keepInTray', 'Resta vicino all\'orologio a finestra chiusa', 'Così le notifiche arrivano anche mentre giochi')}
        ${tg('autostart', 'Avvia con Windows')}
      </div>
      <div class="glass card"><h2>Server dati</h2>
        <label class="field"><span>Indirizzo</span><input class="inp" data-k="remoteUrl" value="${esc(s.remoteUrl || '')}"></label>
        <label class="field"><span>Codice del server (lo stesso di BetterStomp)</span><input class="inp" type="password" data-k="remoteToken" value="${esc(s.remoteToken || '')}"></label>
        <div id="sstat"></div>
        <div class="row" style="gap:8px"><button class="btn" id="srefresh">${IC.refresh} Aggiorna ora</button>${S.st.collector?.enabled ? `<button class="btn" id="scollect">Raccogli D4Builds e Mobalytics</button>` : ''}</div>
        ${S.st.collector?.enabled ? `<div class="muted" style="font-size:12.5px" id="scol">${collectTxt()}</div>` : ''}
      </div>
      <div class="glass card"><h2>Aspetto</h2>
        ${tg('blur', 'Effetto vetro', 'Sfocatura dei pannelli (disattiva se il PC rallenta)')}
        ${tg('motion', 'Sfondo animato', 'Bagliori e braci in movimento')}
        <div class="field"><span>Colore</span><div class="swatches">${[['ember', 'linear-gradient(135deg,#ff3d1f,#ffb14a)'], ['blood', 'linear-gradient(135deg,#a30022,#ff9a8a)'], ['arcane', 'linear-gradient(135deg,#6a2bff,#6fd3ff)'], ['frost', 'linear-gradient(135deg,#1b5dff,#c6f6ff)']].map(([k, g]) => `<button data-acc="${k}" class="${(s.accent || 'ember') === k ? 'on' : ''}" style="background:${g}"></button>`).join('')}</div></div>
        ${tg('nativeFrame', 'Usa la barra di Windows', 'Richiede il riavvio dell\'app')}
      </div>
      <div class="glass card"><h2>D4Pressure</h2>
        <label class="field"><span>Percorso di D4Pressure.exe (vuoto = cerca da solo)</span><input class="inp" data-k="d4pressurePath" value="${esc(s.d4pressurePath || '')}" placeholder="${esc(S.st.d4p?.path || 'C:\\…\\D4Pressure.exe')}"></label>
      </div>
 <div class="glass card"><div class="row" style="align-items:center;margin-bottom:6px"><h2 style="margin:0">Stato delle fonti</h2><span class="sp"></span><button class="btn sm" id="shealth">Controlla ora</button></div>
        <div class="muted" style="font-size:12px;margin-bottom:8px">Se una fonte scende a zero o crolla, probabilmente il sito è cambiato e la lettura va sistemata.</div><div id="shlist"></div></div>
      <div class="glass card"><h2>Fonti</h2><div class="muted" style="font-size:12.5px;line-height:1.7">Build: Maxroll, D4Builds, Mobalytics · Tier list: Rob2628 · Loot: D4Builds, Maxroll, Mobalytics · Orari dei boss: helltides.com · Mappa: d4builds.gg · Patch: news.blizzard.com e forum ufficiale.<br>Hellrise non è affiliato con Blizzard Entertainment.</div></div>
    </div></div>`;
  $('[data-k="langIt"]').checked = (s.lang || 'it') === 'it';
  renderDataStatus($('#sstat'));
  const drawHealth = list => { const el = $('#shlist'); if (!el) return; el.innerHTML = list.length ? list.map(h => `<div class="hrow ${h.state}"><span class="dot ${h.state === 'ok' ? 'ok' : h.state === 'calo' ? 'warn' : 'bad'}"></span><b>${esc(h.name)}</b><span class="sp"></span><span>${h.count}${h.state !== 'ok' && h.good ? ` <span class="muted">(prima ${h.good})</span>` : ''}</span>${h.note ? `<div class="muted hnote">${esc(h.note)}</div>` : ''}</div>`).join('') : '<div class="muted">Ancora nessun dato da controllare: riprova tra qualche minuto, quando i dati sono arrivati.</div>'; };
  api('/api/health').then(drawHealth).catch(() => { });
  $('#shealth').onclick = async ev => { const b = ev.currentTarget; b.disabled = true; try { drawHealth(await api('/api/health?check=1')); } catch (x) { toast(x.message); } b.disabled = false; };
  const save = async patch => { try { S.st.settings = await post('/api/settings', patch); applySettings(); toast('Salvato'); } catch (e) { toast(e.message); } };
  $$('[data-k]', main).forEach(inp => inp.onchange = () => {
    const k = inp.dataset.k;
    if (k === 'langIt') return save({ lang: inp.checked ? 'it' : 'en' });
    save({ [k]: inp.type === 'checkbox' ? inp.checked : (inp.type === 'number' ? +inp.value : inp.value.trim()) });
  });
  $$('[data-acc]', main).forEach(b => b.onclick = () => { $$('[data-acc]').forEach(x => x.classList.toggle('on', x === b)); save({ accent: b.dataset.acc }); });
  $('#scollect')?.addEventListener('click', async () => { try { await fetch('/api/collect'); toast('Raccolta avviata: va avanti in sottofondo'); } catch { } });
  const colT = setInterval(() => { const el = $('#scol'); if (!el) return clearInterval(colT); el.textContent = collectTxt(); }, 2000);
  $('#srefresh').onclick = async () => { const b = $('#srefresh'); b.disabled = true; try { await api('/api/refresh'); S.builds = {}; S.loot = {}; S.st = await api('/api/state'); renderSeasonPick(); toast('Dati aggiornati'); } catch (e) { toast(e.message); } b.disabled = false; renderDataStatus($('#sstat')); };
};

function collectTxt() {
  const c = S.st.collector || {};
  if (c.running) return `Raccolta in corso dal tuo PC · ${c.step || ''}${c.total ? ` (${c.done}/${c.total})` : ''}. Va avanti anche a finestra chiusa.`;
  return `Questo PC legge D4Builds e Mobalytics (che bloccano il server) e li carica sul server ogni 6 ore${c.at ? ' · ultima raccolta ' + new Date(c.at * 1000).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}.`;
}
