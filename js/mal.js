// Mål kopplade till övningar och grenar, med färdplan och upplägg
import { sb, state, $, $$, esc, fmtDate, toast, friendlyError, openModal, closeModal, confirmBox, discIcon, discName } from './core.js';

const DAY = 864e5;
const shortD = id => { const t = discName(id).replace(/^Bruks: /, '').replace(/ \(.*\)$/, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
const behs = disc => state.behaviors.filter(b => b.discipline_id === disc && b.levels?.length);
const iso = d => d.toISOString().slice(0, 10);

// Hur långt hunden har kommit mot ett mål: 0 till 1
function progress(g, pm) {
  if (g.kind === 'ovning') { const b = state.behaviors.find(x => x.id === g.behavior_id); if (!b) return null;
    const cur = pm[b.id] || 0, start = Math.min(g.start_level || 0, cur);
    return { b, cur, pct: g.target_level <= start ? 1 : Math.min(1, (cur - start) / (g.target_level - start)), reached: cur >= g.target_level }; }
  if (g.kind === 'gren') { const list = behs(g.discipline_id).map(b => ({ b, cur: pm[b.id] || 0, tgt: Math.min(g.target_level, b.levels.length) }));
    if (!list.length) return null;
    const need = list.reduce((a, x) => a + x.tgt, 0), have = list.reduce((a, x) => a + Math.min(x.cur, x.tgt), 0);
    return { list, pct: need ? have / need : 1, reached: list.every(x => x.cur >= x.tgt) }; }
  return null;
}

// Veckoplan: fördela stegen som är kvar på tiden fram till måldatum
function weeks(g, stepsLeft) {
  if (!g.target_date || !stepsLeft) return null;
  const w = Math.max(1, Math.ceil((new Date(g.target_date) - Date.now()) / DAY / 7));
  return { w, per: w / stepsLeft };
}

function planHtml(g, p, dog) {
  const train = (b, lv) => `#/pass/ny?hund=${dog.id}&ovning=${b.id}:${Math.max(1, lv)}`;
  if (g.kind === 'ovning') {
    const { b, cur } = p; const steps = b.levels.filter(l => l.nr > cur && l.nr <= g.target_level);
    const wk = weeks(g, steps.length); let w0 = 1;
    return `<ol class="roadmap">${b.levels.filter(l => l.nr <= g.target_level).map(l => {
      const done = l.nr <= cur, now = l.nr === cur + 1 || (cur === 0 && l.nr === 1);
      let when = '';
      if (!done && wk) { const n = Math.max(1, Math.round(wk.per)); when = `Vecka ${w0}${n > 1 ? `–${Math.min(wk.w, w0 + n - 1)}` : ''}`; w0 = Math.min(wk.w, w0 + n); }
      return `<li class="${done ? 'done' : now ? 'now' : ''}"><span class="n">${done ? '✓' : l.nr}</span><div class="grow"><b>${esc(l.text)}</b>${when ? `<div class="sub">${when}</div>` : ''}${now ? '<div class="sub">Här är ni nu</div>' : ''}</div></li>`;
    }).join('')}</ol>
    ${p.reached ? '' : `<a class="btn block" href="${train(b, cur)}">▶ Träna ${esc(b.name)} nu</a>`}`;
  }
  const left = p.list.filter(x => x.cur < x.tgt), ok = p.list.length - left.length;
  const wk = weeks(g, left.reduce((a, x) => a + x.tgt - x.cur, 0));
  return `${left.length ? `<div class="list">${left.map(x => { const nx = x.b.levels.find(l => l.nr === x.cur + 1);
      return `<div class="item"><div class="grow"><b>${esc(x.b.name)}</b><div class="sub">${x.cur ? `Nu nivå ${x.cur}, mål ${x.tgt}` : `Inte börjat, mål nivå ${x.tgt}`}. Nästa: ${esc(nx?.text || '')}</div></div>
        <a class="pickpill" href="${train(x.b, x.cur)}">Träna</a></div>`; }).join('')}</div>` : ''}
    ${ok ? `<div class="small muted" style="margin-top:6px">✓ ${ok} ${ok === 1 ? 'övning är klar' : 'övningar är klara'}.</div>` : ''}
    ${wk ? `<div class="small" style="margin-top:6px">${(() => { const n = left.reduce((a, x) => a + x.tgt - x.cur, 0), wpS = wk.per;
      const pace = wpS >= 1.5 ? `ett steg var ${Math.round(wpS)}:e vecka` : wpS >= 0.75 ? 'ungefär ett steg varje vecka' : `ungefär ${Math.ceil(1 / wpS)} steg i veckan`;
      return `Det är ${wk.w} ${wk.w === 1 ? 'vecka' : 'veckor'} och ${n} steg kvar. Sikta på ${pace}.`; })()}</div>` : ''}`;
}

function advice(g, p) {
  const tips = ['Träna tre korta pass i veckan hellre än ett långt.', 'Gör ungefär fem försök per övning och pass.', 'Gå vidare till nästa steg när hunden lyckas 5 av 5.'];
  if (g.target_date && !p.reached) {
    const total = Math.max(1, (new Date(g.target_date) - new Date(g.created_at)) / DAY), gone = (Date.now() - new Date(g.created_at)) / DAY;
    const expected = Math.min(1, gone / total);
    if (new Date(g.target_date) < Date.now()) tips.unshift('Datumet har passerat. Sätt ett nytt datum, det är helt i sin ordning.');
    else if (p.pct + 0.15 < expected) tips.unshift('Ni ligger lite efter planen. Lägg till ett pass i veckan eller flytta datumet.');
    else if (p.pct > expected + 0.15) tips.unshift('Ni ligger före planen. Bra jobbat!');
  }
  return `<details class="box" style="margin-top:10px"><summary>💡 Upplägg</summary><ul class="steps" style="margin-top:8px">${tips.map(t => `<li>${t}</li>`).join('')}</ul></details>`;
}

export function goalsTab(body, d, goals, pm, reload) {
  const auto = [];
  const cards = goals.map(g => {
    if (g.kind === 'fri') return `<div class="card goal"><label class="row" style="gap:12px;margin:0;font-size:17px;color:var(--ink);font-weight:600">
        <input type="checkbox" data-g="${g.id}" ${g.done ? 'checked' : ''}><span class="grow" style="${g.done ? 'text-decoration:line-through;color:var(--muted)' : ''}">${esc(g.title)}
        ${g.target_date ? `<span class="sub" style="display:block;font-weight:400">Senast ${fmtDate(g.target_date)}</span>` : ''}</span></label>
        <button class="linkbtn small" data-delg="${g.id}">Ta bort målet</button></div>`;
    const p = progress(g, pm); if (!p) return '';
    if (p.reached && !g.done) auto.push(g.id);
    return `<div class="card goal"><div class="row between" style="align-items:flex-start"><div class="grow"><div class="small muted">${discIcon(g.discipline_id)} ${esc(shortD(g.discipline_id))}</div>
        <b style="font-size:19px">${esc(g.title)}</b>${g.target_date ? `<div class="sub">Senast ${fmtDate(g.target_date)}</div>` : ''}</div>
        ${p.reached ? '<span class="pill green">🎉 Nått</span>' : `<span class="pill">${Math.round(p.pct * 100)} %</span>`}</div>
      <div class="bar" style="margin:10px 0 4px"><i style="width:${Math.round(p.pct * 100)}%"></i></div>
      <details class="box" ${p.reached ? '' : 'open'} style="margin-top:10px"><summary>🗺️ Färdplan</summary><div style="padding-top:8px">${planHtml(g, p, d)}</div></details>
      ${p.reached ? '' : advice(g, p)}
      <button class="linkbtn small" data-delg="${g.id}">Ta bort målet</button></div>`;
  }).join('');
  body.innerHTML = `<button class="btn block" id="newGoal" style="margin-bottom:12px">＋ Nytt mål</button>
    ${cards || `<div class="card"><b>Inga mål ännu.</b><p class="small muted" style="margin:6px 0 0">Sätt ett mål, till exempel nivå 3 i en övning, så gör appen en färdplan steg för steg.</p></div>`}`;
  if (auto.length) sb.from('goals').update({ done: true }).in('id', auto).then(() => toast('🎉 Ett mål är nått!'));
  $$('input[data-g]', body).forEach(c => c.onchange = async () => { await sb.from('goals').update({ done: c.checked }).eq('id', c.dataset.g); reload(); });
  $$('[data-delg]', body).forEach(b => b.onclick = async e => { e.preventDefault();
    if (await confirmBox('Ta bort målet?', 'Ta bort')) { await sb.from('goals').delete().eq('id', b.dataset.delg); reload(); } });
  $('#newGoal', body).onclick = () => newGoal(d, pm, reload);
}

// Guide för nytt mål, ett val i taget
function newGoal(d, pm, reload) {
  const g = { kind: null, disc: d.disciplines?.[0] || null, b: null, lvl: null, date: iso(new Date(Date.now() + 56 * DAY)), title: '' };
  const discs = d.disciplines?.length ? d.disciplines : [...new Set(state.behaviors.map(b => b.discipline_id))];
  const step = () => {
    let html = '', ok = false;
    if (!g.kind) html = `<h2>Vad vill ni nå?</h2><div class="list">
      ${[['ovning', '📈', 'En nivå i en övning', 'Till exempel nivå 3 i Rutan'], ['gren', '🏅', 'En nivå i en hel gren', 'Alla övningar i grenen upp till en nivå'], ['fri', '✍️', 'Eget mål', 'Skriv själv, till exempel ett prov']]
        .map(([k, i, t, s]) => `<div class="item link" data-k="${k}"><span class="ico">${i}</span><div class="grow"><b>${t}</b><div class="sub">${s}</div></div><span class="chev">›</span></div>`).join('')}</div>`;
    else if (g.kind === 'fri') { html = `<h2>Eget mål</h2><label>Vad vill ni nå?</label><input id="gt" placeholder="t.ex. Godkänd anlagsklass viltspår" value="${esc(g.title)}">`; ok = true; }
    else {
      html = `<h2>${g.kind === 'ovning' ? 'Vilken övning?' : 'Vilken gren?'}</h2>
        <div class="chips" style="flex-wrap:wrap">${discs.map(x => `<button type="button" class="chip ${x === g.disc ? 'on' : ''}" data-disc="${x}">${discIcon(x)} ${esc(shortD(x))}</button>`).join('')}</div>`;
      if (g.kind === 'ovning' && g.disc) html += `<div class="list">${behs(g.disc).map(b => `<div class="item link ${g.b?.id === b.id ? 'added' : ''}" data-b="${b.id}"><div class="grow"><b>${esc(b.name)}</b>
          <div class="sub">${pm[b.id] ? `Nu på nivå ${pm[b.id]} av ${b.levels.length}` : 'Inte börjat'}</div></div><span class="pickpill ${g.b?.id === b.id ? 'on' : ''}">${g.b?.id === b.id ? '✓ Vald' : 'Välj'}</span></div>`).join('')}</div>`;
      const max = g.kind === 'ovning' ? g.b?.levels.length : Math.max(0, ...behs(g.disc || '').map(b => b.levels.length));
      const cur = g.kind === 'ovning' && g.b ? pm[g.b.id] || 0 : 0;
      if (max && (g.kind === 'gren' || g.b)) {
        html += `<h2 style="margin-top:14px">Vilken nivå vill ni nå?</h2>
          ${g.kind === 'ovning' ? `<ul class="ladder pick big">${g.b.levels.map(l => `<li data-l="${l.nr}" class="${l.nr <= cur ? 'done' : ''} ${g.lvl === l.nr ? 'cur' : ''}"><span class="n">${l.nr}</span><span class="grow">${esc(l.text)}</span>${g.lvl === l.nr ? '<span class="pill">Mål</span>' : ''}</li>`).join('')}</ul>`
            : `<div class="scale" id="lv">${Array.from({ length: max }, (_, i) => `<button type="button" data-l="${i + 1}" class="${g.lvl === i + 1 ? 'on' : ''}">${i + 1}</button>`).join('')}</div>
              <div class="small muted" style="margin-top:4px">Alla övningar i grenen ska upp till den nivån.</div>`}`;
        ok = !!g.lvl;
      }
    }
    if (g.kind && (ok || g.kind === 'fri')) html += `<label>Senast (kan ändras)</label><input type="date" id="gd" value="${g.date}">`;
    openModal(`${html}<div class="btns">${g.kind && ok ? '<button class="btn" id="gsave">Spara målet</button>' : ''}<button type="button" class="btn secondary" id="gback">${g.kind ? 'Tillbaka' : 'Avbryt'}</button></div>`, s => {
      $$('[data-k]', s).forEach(r => r.onclick = () => { g.kind = r.dataset.k; step(); });
      $$('[data-disc]', s).forEach(r => r.onclick = () => { g.disc = r.dataset.disc; g.b = null; g.lvl = null; step(); });
      $$('[data-b]', s).forEach(r => r.onclick = () => { g.b = state.behaviors.find(x => x.id === r.dataset.b); g.lvl = null; step(); });
      $$('[data-l]', s).forEach(r => r.onclick = () => { g.lvl = +r.dataset.l; step(); setTimeout(() => $('#gsave')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50); });
      const gd = $('#gd', s); if (gd) gd.onchange = () => { g.date = gd.value; };
      const gt = $('#gt', s); if (gt) gt.oninput = () => { g.title = gt.value; };
      $('#gback', s).onclick = () => { if (!g.kind) return closeModal(); g.kind = null; g.b = null; g.lvl = null; step(); };
      const sv = $('#gsave', s); if (sv) sv.onclick = async () => {
        const row = { dog_id: d.id, kind: g.kind, target_date: ($('#gd', s)?.value) || null };
        if (g.kind === 'fri') { if (!g.title.trim()) return toast('Skriv vad ni vill nå'); row.title = g.title.trim(); }
        else if (g.kind === 'ovning') Object.assign(row, { title: `${g.b.name}, nivå ${g.lvl}`, discipline_id: g.disc, behavior_id: g.b.id, target_level: g.lvl, start_level: pm[g.b.id] || 0 });
        else Object.assign(row, { title: `${shortD(g.disc)}: alla övningar till nivå ${g.lvl}`, discipline_id: g.disc, target_level: g.lvl, start_level: 0 });
        sv.disabled = true; const r = await sb.from('goals').insert(row);
        if (r.error) { sv.disabled = false; return toast(friendlyError(r.error)); }
        closeModal(); toast('Målet är sparat'); reload();
      };
    });
  };
  step();
}
