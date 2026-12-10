'use strict';
// ---------------------------------------------------------------- macro (profili suggeriti per D4Pressure)
const CHANNEL = /whirlwind|turbine|incinerat|incenerire|dance of knives|danza dei pugnali|flay|scorticare|barrage|raffica|rapid fire|fuoco rapido|lightning spear|blood wave|siphon|drain|ice armor/i;
const ULTIMATE = /call of the ancients|richiamo degli antichi|wrath of the berserker|iron maelstrom|deep freeze|unstoppable monster|cataclysm|grizzly rage|lacerate|army of the dead|bone storm|blood mist|shadow clone|rain of arrows|death trap|inferno|arbiter|heaven|apocalypse|colossus|evade|leap|dash|teleport|charge/i;
function suggestRows(skills) {
  return skills.map((s, i) => {
    const n = (s.en || '') + ' ' + (s.name || '');
    const key = SLOT_KEYS[i] || '';
    if (CHANNEL.test(n)) return { skill: s.name, key, mode: 'Hold', delayMs: 0, on: true, why: 'Abilità canalizzata: si tiene premuta' };
    if (i === 0 && /basic|primary|base/i.test(s.key || '')) return { skill: s.name, key, mode: 'Tap', delayMs: 250, on: false, why: 'Abilità base: di solito non serve automatizzarla' };
    if (ULTIMATE.test(n)) return { skill: s.name, key, mode: 'Tap', delayMs: 1000, on: false, why: 'Movimento o ultimate: meglio usarla a mano' };
    return { skill: s.name, key, mode: 'Tap', delayMs: i < 2 ? 300 : 700, on: true, why: 'Grido, aura o abilità a ricarica breve: tocco periodico' };
  });
}
function draftFromBuild(b, p, v) {
  return { id: '', name: (b.title || p.name).replace(/build guide|guide|endgame|leveling/ig, '').trim(), class: (p.class || b.cls || '').replace(/^./, c => c.toUpperCase()), build: b.title, planner: p.id, notes: `Variante: ${v.name}`, rows: suggestRows(v.skills) };
}
// ---------------------------------------------------------------- macro (multitasto)
const MK_CODE = { Space: 'Space', Tab: 'Tab', Enter: 'Enter', NumpadEnter: 'Enter', Backspace: 'Backspace', CapsLock: 'CapsLock', Escape: 'Esc', Pause: 'Pause',
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Insert: 'Insert', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn',
  ShiftLeft: 'Shift', ShiftRight: 'Shift', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt',
  NumpadMultiply: 'Num*', NumpadAdd: 'Num+', NumpadSubtract: 'Num-', NumpadDecimal: 'Num.', NumpadDivide: 'Num/',
  Backquote: 'Backquote', Minus: 'Minus', Equal: 'Equal', BracketLeft: 'BracketLeft', BracketRight: 'BracketRight', Backslash: 'Backslash', Semicolon: 'Semicolon', Quote: 'Quote', Comma: 'Comma', Period: 'Period', Slash: 'Slash', IntlBackslash: 'IntlBackslash' };
const MK_MOUSE = ['LMB', 'MMB', 'RMB', 'MB4', 'MB5'];
const MK_NICE = { LMB: 'Clic sinistro', RMB: 'Clic destro', MMB: 'Rotellina', MB4: 'Mouse 4', MB5: 'Mouse 5', Space: 'Spazio', Backquote: '\\', Minus: "'", Equal: 'ì', BracketLeft: 'è', BracketRight: '+', Backslash: 'ù', Semicolon: 'ò', Quote: 'à', Comma: ',', Period: '.', Slash: '-', IntlBackslash: '<', Esc: 'Esc', PgUp: 'Pag ↑', PgDn: 'Pag ↓', Up: '↑', Down: '↓', Left: '←', Right: '→', Delete: 'Canc', Insert: 'Ins', Home: 'Home', End: 'Fine', CapsLock: 'Bloc Maiusc', Backspace: '⌫', Enter: 'Invio', Ctrl: 'Ctrl', Alt: 'Alt', Shift: 'Shift' };
const MODS = ['Shift', 'Ctrl', 'Alt'];
function mkCode(code) {
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^F\d{1,2}$/.test(code)) return code;
  if (/^Numpad\d$/.test(code)) return 'Num' + code.slice(6);
  return MK_CODE[code] || '';
}
function mkSplit(s) { const p = (s || '').split('+'); if (p.length >= 2 && p[p.length - 1] === '' && p[p.length - 2] === 'Num') p.splice(-2, 2, 'Num+'); const key = p.pop() || ''; return { mods: p.filter(m => MODS.includes(m)), key }; }
function mkJoin(mods, key) { return MODS.filter(m => mods.includes(m) && m !== key).concat(key ? [key] : []).join('+'); }
function mkNice(s) { if (!s) return '—'; const { mods, key } = mkSplit(s); return mods.concat([MK_NICE[key] || key]).join(' + '); }
// cattura un tasto o un pulsante del mouse; withMods = accetta Shift/Ctrl/Alt insieme
function mkCapture(btn, withMods, done) {
  if (mkCapture.cur) mkCapture.cur();
  btn.classList.add('cap'); const old = btn.innerHTML; btn.innerHTML = 'Premi un tasto…';
  let lastMod = '', other = false;
  const mods = e => MODS.filter(m => (m === 'Shift' && e.shiftKey) || (m === 'Ctrl' && e.ctrlKey) || (m === 'Alt' && e.altKey));
  const finish = v => { off(); btn.classList.remove('cap'); if (v === null) btn.innerHTML = old; else done(v); };
  const kd = e => {
    e.preventDefault(); e.stopPropagation();
    if (e.code === 'Escape' && !withMods) return finish(null);
    const k = mkCode(e.code); if (!k) return;
    if (MODS.includes(k)) { if (!withMods) return finish(k); lastMod = k; return; }
    other = true; finish(withMods ? mkJoin(mods(e), k) : k);
  };
  const ku = e => { e.preventDefault(); e.stopPropagation(); const k = mkCode(e.code); if (withMods && MODS.includes(k) && k === lastMod && !other) finish(k); };
  const md = e => { if (e.target === btn && e.button === 0 && !btn._armed) return; e.preventDefault(); e.stopPropagation(); const k = MK_MOUSE[e.button]; if (!k) return; const eat = ev => { ev.preventDefault(); ev.stopPropagation(); }; addEventListener('click', eat, true); setTimeout(() => removeEventListener('click', eat, true), 400); finish(withMods ? mkJoin(mods(e), k) : k); };
  const cm = e => e.preventDefault();
  const off = () => { removeEventListener('keydown', kd, true); removeEventListener('keyup', ku, true); removeEventListener('mousedown', md, true); removeEventListener('auxclick', cm, true); removeEventListener('contextmenu', cm, true); mkCapture.cur = null; btn._armed = false; };
  addEventListener('keydown', kd, true); addEventListener('keyup', ku, true); addEventListener('mousedown', md, true); addEventListener('auxclick', cm, true); addEventListener('contextmenu', cm, true);
  setTimeout(() => btn._armed = true, 250); // il clic che ha aperto la cattura non conta
  mkCapture.cur = () => finish(null);
}
function rowsToBind(rows) {
  return { id: '', name: 'Abilità', trigger: 'F2', tmode: 'toggle', on: true,
    actions: (rows || []).filter(r => r.on && r.key).map(r => ({ key: r.key, mode: r.mode === 'Hold' ? 'hold' : 'click', holdMs: 30, repeatMs: r.mode === 'Hold' ? 0 : (r.delayMs || 500), label: r.skill, on: true })) };
}
// salvataggio automatico del profilo aperto (le macro in gioco usano subito le modifiche)
function macroSaveSoon(ui, ms = 500) {
  clearTimeout(ui.st); ui.dirty = true;
  ui.st = setTimeout(() => macroSaveNow(ui), ms);
}
async function macroSaveNow(ui) {
  clearTimeout(ui.st);
  const e = ui.edit; if (!e || !ui.dirty) return;
  ui.dirty = false; delete e.rows;
  try { const saved = await post('/api/macro', e); if (!e.id) { e.id = saved.id; ui.sel = saved.id; if (S.page === 'macro') PAGES.macro($('#main')); } const t = $('#msaved'); if (t) { t.textContent = '✓ Salvato'; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 1500); } }
  catch (x) { ui.dirty = true; toast('Non salvato: ' + x.message); }
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function newProfile(cls) { return { id: '', name: 'Nuovo profilo', class: cls || 'Barbarian', build: '', notes: '', binds: [{ id: uid(), name: 'Rotazione', trigger: 'F2', tmode: 'toggle', on: true, actions: [{ key: 'Q', mode: 'click', holdMs: 30, repeatMs: 500, on: true }] }] }; }

PAGES.macro = async main => {
  let list = [], st = {};
  try { [list, st] = await Promise.all([api('/api/macro'), api('/api/macro/state')]); } catch { }
  const ui = S.ui.macro ||= { sel: null, cls: '', q: '' };
  if (S.ui.macroDraft) { ui.edit = S.ui.macroDraft; S.ui.macroDraft = null; ui.sel = null; macroSaveSoon(ui, 50); }
  if (!ui.edit && ui.sel) ui.edit = structuredClone(list.find(x => x.id === ui.sel) || null);
  const e = ui.edit;
  if (e && !e.binds?.length && e.rows?.length) { e.binds = [Object.assign(rowsToBind(e.rows), { id: uid() })]; }
  if (e) e.binds ||= [];
  const shown = list.filter(p => (!ui.cls || (p.class || '').toLowerCase() === ui.cls) && (!ui.q || (p.name + ' ' + (p.build || '')).toLowerCase().includes(ui.q.toLowerCase())));
  const clsCount = c => list.filter(p => (p.class || '').toLowerCase() === c).length;
  main.innerHTML = `<div class="page mpage">
    <div class="hdr"><div><h1 class="pt">Macro</h1><p class="sub" style="margin:0">Un tasto avvia più tasti: profili per classe, con millisecondi, clic o tenuto premuto</p></div><span class="sp"></span>
      <span class="statusline" id="mstat"></span>
      <label class="tog mmain"><input type="checkbox" id="mon" ${st.on ? 'checked' : ''}><i></i><b>Macro attive</b></label></div>
    <div class="glass mbar">
      <div class="mbi"><span class="lbl">Profilo in gioco</span><b id="mactname">${esc(st.profile || 'nessuno')}</b></div>
      <div class="mbi"><span class="lbl">Emergenza (ferma tutto)</span><button class="keycap kbtn" id="mpanic">${esc(mkNice(st.panic || 'F12'))}</button></div>
      <label class="tog" style="padding:0"><input type="checkbox" id="many" ${st.anywhere ? 'checked' : ''}><i></i><span><b>Prova fuori da Diablo</b><small>per provarle nel Blocco note; poi spegnilo</small></span></label>
      <span class="sp"></span>
      <div class="muted" style="font-size:12px;max-width:330px">Funzionano solo con Diablo IV in primo piano e si fermano da sole quando cambi finestra. Uso a tuo rischio.</div>
    </div>
    <div id="madmin"></div>
    <div class="bsplit">
      <div class="glass" style="padding:12px;align-self:start">
        <div class="mcls"><button data-c="" class="${!ui.cls ? 'on' : ''}">Tutte <em>${list.length}</em></button>${CLASSES.map(([c]) => `<button data-c="${c}" class="${ui.cls === c ? 'on' : ''}" title="${esc(clsName(c))}">${clsIcon(c).replace('<svg', '<svg width="18" height="18"')}${clsCount(c) ? `<em>${clsCount(c)}</em>` : ''}</button>`).join('')}</div>
        <div class="row" style="gap:6px;margin:10px 0 6px"><input class="inp" id="mq" placeholder="Cerca profilo" value="${esc(ui.q)}" style="flex:1"><button class="btn sm pri" id="mnew" title="Nuovo profilo">${IC.plus}</button><button class="btn sm" id="mfrom" title="Da una build Maxroll">Da build</button></div>
        <div class="mini">${shown.length ? shown.map(p => `<div class="mrow ${e?.id === p.id ? 'on' : ''}" data-id="${p.id}"><span class="ci" style="color:var(--acc2)">${clsIcon((p.class || '').toLowerCase()).replace('<svg', '<svg width="20" height="20"')}</span><div class="t"><b>${esc(p.name)}</b><small>${esc(clsName((p.class || '').toLowerCase()) || p.class)} · ${(p.binds || []).length || (p.rows?.length ? 1 : 0)} attivatori</small></div>${st.active === p.id ? '<span class="tag live">IN GIOCO</span>' : ''}</div>`).join('') : `<div class="muted" style="padding:6px 8px">${list.length ? 'Nessun profilo con questo filtro.' : 'Nessun profilo: premi + per crearne uno.'}</div>`}</div></div>
      <div class="glass card" id="medit"></div>
    </div></div>`;

  const setState = async patch => { try { st = await post('/api/macro/state', patch); paintStat(); } catch (x) { toast(x.message); } };
  const paintStat = () => {
    const el = $('#mstat'); if (!el) return;
    const cls = !st.on ? 'bad' : (st.fg ? 'ok' : 'warn');
    el.innerHTML = `<span class="dot ${cls}"></span>${!st.on ? 'Spente' : !st.active ? 'Scegli un profilo' : st.fg ? (st.running?.length ? `${st.running.length} in esecuzione` : 'Pronte') : 'In pausa: Diablo IV non è in primo piano'}`;
    $('#mactname') && ($('#mactname').textContent = st.profile || 'nessuno');
    $$('.mbind[data-id]', main).forEach(c => c.classList.toggle('run', (st.running || []).includes(c.dataset.id)));
    const ad = $('#madmin'), bad = !st.admin && (st.diabloAdmin || st.sendErr), key = bad ? 'bad' : st.admin ? 'ok' : 'off';
    if (ad && ad.dataset.k !== key) {
      ad.dataset.k = key;
      ad.innerHTML = bad ? `<div class="warnbox" style="margin-bottom:14px;align-items:center">${IC.warn}<div style="flex:1"><b>Diablo IV gira come amministratore</b>: Windows non lascia che Hellrise prema i tasti nel gioco. Riavvia Hellrise come amministratore (Windows ti chiede conferma).</div><button class="btn pri" data-admin>Riavvia come amministratore</button></div>`
        : st.admin ? '' : `<div class="muted" style="font-size:12px;margin:-6px 0 12px">Se premendo l'attivatore in gioco non succede niente: <a href="#" data-admin>riavvia Hellrise come amministratore</a>.</div>`;
      $$('[data-admin]', ad).forEach(b => b.onclick = async ev => { ev.preventDefault(); try { await post('/api/macro/admin', {}); toast('Riavvio come amministratore…'); } catch (x) { toast(x.message); } });
    }
  };
  paintStat();
  $('#mon').onchange = ev => setState({ on: ev.target.checked });
  $('#many').onchange = ev => setState({ anywhere: ev.target.checked });
  $('#mpanic').onclick = ev => mkCapture(ev.currentTarget, false, k => setState({ panic: k }).then(() => PAGES.macro(main)));
  $$('.mcls button', main).forEach(b => b.onclick = () => { ui.cls = b.dataset.c; PAGES.macro(main); });
  $('#mq').oninput = ev => { ui.q = ev.target.value; clearTimeout(ui.qt); ui.qt = setTimeout(() => { PAGES.macro(main).then(() => { const q = $('#mq'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }); }, 250); };
  const leave = () => { macroSaveNow(ui); return true; };
  $('#mnew').onclick = () => { if (!leave()) return; const c = CLASSES.find(([k]) => k === ui.cls); ui.edit = newProfile(c ? c[1] : (S.st.settings?.class ? CLASSES.find(([k]) => k === S.st.settings.class)?.[1] : '')); ui.sel = null; macroSaveSoon(ui, 50); PAGES.macro(main); };
  $('#mfrom').onclick = () => { location.hash = '#/blist'; toast('Apri una build Maxroll e premi "Suggerisci profilo macro"'); };
  $$('.mrow[data-id]', main).forEach(r => r.onclick = () => { if (!leave()) return; ui.sel = r.dataset.id; ui.edit = null; PAGES.macro(main); });

  // aggiorna lo stato mentre la pagina è aperta
  clearInterval(ui.timer);
  ui.timer = setInterval(async () => { if (S.page !== 'macro' || !document.body.contains(main.querySelector('.mpage'))) { clearInterval(ui.timer); mkCapture.cur?.(); return; } try { st = await api('/api/macro/state'); paintStat(); } catch { } }, 500);

  const ed = $('#medit');
  if (!e) { ed.innerHTML = `<div class="empty">${IC.keyb}<span>Scegli un profilo a sinistra o creane uno nuovo</span></div>`; return; }
  const conflicts = () => {
    const out = [], trig = {};
    e.binds.forEach(b => {
      if (!b.trigger) out.push(`"${b.name || 'Attivatore'}" non ha un tasto attivatore`);
      else if (trig[b.trigger]) out.push(`${mkNice(b.trigger)} attiva sia "${trig[b.trigger]}" sia "${b.name}"`);
      else trig[b.trigger] = b.name || b.trigger;
      if (b.trigger && b.trigger === (st.panic || 'F12')) out.push(`${mkNice(b.trigger)} è anche il tasto di emergenza`);
      b.actions.forEach(a => { if (a.key && mkSplit(a.key).key === b.trigger) out.push(`In "${b.name}" il tasto ${mkNice(b.trigger)} è sia attivatore sia azione: l'azione viene saltata`); if (!a.key) out.push(`In "${b.name}" c'è un'azione senza tasto`); });
    });
    return out;
  };
  const isActive = e.id && st.active === e.id;
  ed.innerHTML = `<div class="row wrap" style="gap:12px;align-items:flex-end">
      <label class="field" style="flex:1;min-width:180px"><span>Nome profilo</span><input class="inp" id="mname" value="${esc(e.name)}"></label>
      <label class="field" style="width:170px"><span>Classe</span><select class="inp" id="mclass">${CLASSES.map(([c, en]) => `<option value="${en}" ${en.toLowerCase() === (e.class || '').toLowerCase() ? 'selected' : ''}>${esc(clsName(c))}</option>`).join('')}</select></label>
      <button class="btn ${isActive ? '' : 'pri'}" id="muse" ${isActive ? 'disabled' : ''}>${isActive ? '✓ In gioco' : `${IC.play} Usa in gioco`}</button></div>
    ${e.build ? `<div class="muted" style="font-size:12.5px;margin-top:8px">Build: ${esc(e.build)}</div>` : ''}
    <div id="mwarn"></div>
    <div id="mbinds">${e.binds.map((b, bi) => `<div class="mbind ${b.on ? '' : 'off'}" data-bi="${bi}" data-id="${b.id}">
      <div class="mbh">
        <span class="mrun" title="In esecuzione"></span>
        <input class="inp mbname" data-bk="name" value="${esc(b.name || '')}" placeholder="Nome (es. Rotazione)">
        <span class="lbl" style="margin:0 2px 0 8px">Attivatore</span><button class="keycap kbtn" data-trig="${bi}">${esc(mkNice(b.trigger))}</button>
        <select class="inp" data-bk="tmode" style="width:auto"><option value="toggle" ${b.tmode !== 'hold' ? 'selected' : ''}>Premi per accendere / spegnere</option><option value="hold" ${b.tmode === 'hold' ? 'selected' : ''}>Solo finché lo tieni premuto</option></select>
        <span class="sp"></span>
        <label class="tog" style="padding:0" title="Attivatore acceso"><input type="checkbox" data-bk="on" ${b.on ? 'checked' : ''}><i></i></label>
        <button class="btn sm ghost" data-bdup="${bi}" title="Duplica">${IC.copy}</button>
        <button class="btn sm ghost" data-bdel="${bi}" title="Elimina attivatore">${IC.trash}</button>
      </div>
      <table class="mtable"><thead><tr><th>Tasto</th><th>Modificatori</th><th>Tipo</th><th>Pressione</th><th>Ripeti ogni</th><th></th><th></th></tr></thead><tbody>${b.actions.map((a, ai) => { const sp = mkSplit(a.key); return `<tr data-ai="${ai}" class="${a.on ? '' : 'off'}">
        <td><button class="keycap kbtn" data-akey="${ai}">${esc(MK_NICE[sp.key] || sp.key || 'scegli')}</button>${a.label ? `<div class="muted" style="font-size:11px;margin-top:3px">${esc(a.label)}</div>` : ''}</td>
        <td><div class="mmods">${MODS.map(m => `<button class="${sp.mods.includes(m) ? 'on' : ''}" data-mod="${m}">${m}</button>`).join('')}</div></td>
        <td><div class="seg mseg"><button class="${a.mode !== 'hold' ? 'on' : ''}" data-mode="click">Clic</button><button class="${a.mode === 'hold' ? 'on' : ''}" data-mode="hold">Tieni premuto</button></div></td>
        <td>${a.mode === 'hold' ? '<span class="muted">finché è attivo</span>' : `<input class="inp" data-ak="holdMs" type="number" min="1" max="5000" step="5" value="${a.holdMs ?? 30}" style="width:78px"> <span class="muted">ms</span>`}</td>
        <td>${a.mode === 'hold' ? '<span class="muted">—</span>' : `<input class="inp" data-ak="repeatMs" type="number" min="0" max="60000" step="10" value="${a.repeatMs ?? 500}" style="width:88px"> <span class="muted">ms</span>`}</td>
        <td><label class="tog" style="padding:0"><input type="checkbox" data-ak="on" ${a.on ? 'checked' : ''}><i></i></label></td>
        <td><button class="btn sm ghost" data-adel="${ai}" title="Togli">${IC.trash}</button></td></tr>`; }).join('')}</tbody></table>
      <div class="row" style="gap:8px"><button class="btn sm ghost" data-aadd="${bi}">${IC.plus} Aggiungi tasto</button><span class="muted" style="font-size:11.5px">Ripeti ogni 0 = una pressione sola quando lo accendi</span></div>
    </div>`).join('')}</div>
    <button class="btn" id="mbadd">${IC.plus} Nuovo attivatore</button>
    <label class="field" style="margin-top:14px"><span>Note</span><textarea class="inp" id="mnotes">${esc(e.notes || '')}</textarea></label>
    <div class="row" style="margin-top:16px;gap:8px"><span class="msaved" id="msaved">Le modifiche si salvano da sole</span>${e.id ? `<button class="btn" id="mdup">${IC.copy} Duplica profilo</button>` : ''}<span class="sp"></span>${e.id ? `<button class="btn ghost" id="mdel">${IC.trash} Elimina</button>` : ''}</div>`;
  const warn = () => { const c = conflicts(); $('#mwarn').innerHTML = c.length ? `<div class="warnbox" style="margin-top:12px">${IC.warn}<div>${c.map(esc).join('<br>')}</div></div>` : ''; };
  warn();
  const read = () => {
    e.name = $('#mname').value.trim() || 'Profilo'; e.class = $('#mclass').value; e.notes = $('#mnotes').value;
    $$('.mbind', ed).forEach(c => { const b = e.binds[+c.dataset.bi]; if (!b) return; $$('.mbh [data-bk]', c).forEach(i => b[i.dataset.bk] = i.type === 'checkbox' ? i.checked : i.value);
      $$('tr[data-ai]', c).forEach(tr => { const a = b.actions[+tr.dataset.ai]; if (!a) return; $$('[data-ak]', tr).forEach(i => a[i.dataset.ak] = i.type === 'checkbox' ? i.checked : Math.max(0, +i.value || 0)); }); });
  };
  const redraw = () => { macroSaveSoon(ui); PAGES.macro(main); }; // chi la chiama ha già letto i campi
  const B = el => e.binds[+el.closest('.mbind').dataset.bi];
  const A = el => B(el).actions[+el.closest('tr').dataset.ai];
  ed.addEventListener('input', () => { read(); macroSaveSoon(ui, 800); });
  ed.addEventListener('change', ev => { if (ev.target.matches('[data-bk="on"],[data-ak="on"],[data-bk="tmode"]')) { read(); redraw(); } else { read(); warn(); } });
  $$('[data-trig]', ed).forEach(bt => bt.onclick = () => mkCapture(bt, false, k => { read(); B(bt).trigger = k; redraw(); }));
  $$('[data-akey]', ed).forEach(bt => bt.onclick = () => mkCapture(bt, true, k => { read(); const a = A(bt), cur = mkSplit(a.key), n = mkSplit(k); a.key = mkJoin(n.mods.length ? n.mods : cur.mods, n.key); redraw(); }));
  $$('[data-mod]', ed).forEach(bt => bt.onclick = () => { read(); const a = A(bt), sp = mkSplit(a.key), m = bt.dataset.mod; const mods = sp.mods.includes(m) ? sp.mods.filter(x => x !== m) : sp.mods.concat(m); a.key = mkJoin(mods, sp.key); redraw(); });
  $$('[data-mode]', ed).forEach(bt => bt.onclick = () => { read(); A(bt).mode = bt.dataset.mode; redraw(); });
  $$('[data-adel]', ed).forEach(bt => bt.onclick = () => { read(); B(bt).actions.splice(+bt.dataset.adel, 1); redraw(); });
  $$('[data-aadd]', ed).forEach(bt => bt.onclick = () => { read(); e.binds[+bt.dataset.aadd].actions.push({ key: '', mode: 'click', holdMs: 30, repeatMs: 500, on: true }); redraw(); });
  $$('[data-bdel]', ed).forEach(bt => bt.onclick = () => { read(); e.binds.splice(+bt.dataset.bdel, 1); redraw(); });
  $$('[data-bdup]', ed).forEach(bt => bt.onclick = () => { read(); const c = structuredClone(e.binds[+bt.dataset.bdup]); c.id = uid(); c.trigger = ''; c.name = (c.name || '') + ' (copia)'; e.binds.splice(+bt.dataset.bdup + 1, 0, c); redraw(); });
  $('#mbadd').onclick = () => { read(); const used = new Set(e.binds.map(b => b.trigger)); const f = ['F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'MB4', 'MB5'].find(k => !used.has(k)) || ''; e.binds.push({ id: uid(), name: '', trigger: f, tmode: 'toggle', on: true, actions: [{ key: 'LMB', mode: 'click', holdMs: 30, repeatMs: 200, on: true }] }); redraw(); };
  const save = async () => { read(); delete e.rows; clearTimeout(ui.st); ui.dirty = false; const saved = await post('/api/macro', e); e.id = saved.id; ui.sel = saved.id; return saved; };
  $('#muse').onclick = async () => { try { const s = await save(); await post('/api/macro/state', { active: s.id, on: true }); toast(`"${s.name}" in uso: premi gli attivatori in gioco`); PAGES.macro(main); } catch (x) { toast(x.message); } };
  $('#mdup')?.addEventListener('click', () => { read(); const c = structuredClone(e); c.id = ''; c.name += ' (copia)'; c.binds.forEach(b => b.id = uid()); macroSaveNow(ui); ui.edit = c; ui.sel = null; macroSaveSoon(ui, 50); PAGES.macro(main); });
  $('#mdel')?.addEventListener('click', async ev => { const b = ev.currentTarget; if (!b.dataset.sure) { b.dataset.sure = 1; b.innerHTML = 'Sicuro? Premi di nuovo'; return; } try { await post('/api/macro?delete=1', { id: e.id }); if (st.active === e.id) await post('/api/macro/state', { active: '' }); clearTimeout(ui.st); ui.sel = null; ui.edit = null; ui.dirty = false; PAGES.macro(main); } catch { } });
};
