import { sb, state, $, $$, esc, setTitle, openModal, closeModal, behavior, discIcon, discName, activeDog, toast, friendlyError } from './core.js';
import { mediaBlock } from './media.js';
import { GUIDER } from './guider.js';

// Djupare förklaring av en övning: vad, varför, utrustning, steg, nivåer, vanliga fel och tips
export const guideFor = b => b ? GUIDER[`${b.discipline_id}|${b.name}`] || null : null;

function body(b, level, dog) {
  const g = guideFor(b);
  const sec = (t, html) => html ? `<h2>${t}</h2>${html}` : '';
  return `
    ${g?.vad || b.description ? `<div class="card"><div>${esc(g?.vad || b.description)}</div>${g?.varfor ? `<div class="small muted" style="margin-top:6px">${esc(g.varfor)}</div>` : ''}
      ${b.technique ? `<div class="small" style="margin-top:6px"><b>Teknik:</b> ${esc(b.technique)}</div>` : ''}</div>` : ''}
    ${g?.varning ? `<div class="notice">⚠️ ${esc(g.varning)}</div>` : ''}
    ${sec('Du behöver', g?.utrustning?.length ? `<div class="chips" style="flex-wrap:wrap">${g.utrustning.map(u => `<span class="chip" style="cursor:default">${esc(u)}</span>`).join('')}</div>` : '')}
    ${sec('Så tränar du', g?.steg?.length ? `<ol class="steps">${g.steg.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : '')}
    ${sec('Nivåer', b.levels?.length ? `<div class="card" style="padding:8px 12px">
      ${dog ? `<div class="small" style="margin-bottom:4px">Tryck på den nivå <b>${esc(dog.name)}</b> klarar i dag. Passen startar sedan där.</div>` : ''}
      <ul class="ladder ${dog ? 'pick big' : ''}">${b.levels.map(l => `<li ${dog ? `data-setlv="${l.nr}"` : ''} class="${level && l.nr < level ? 'done' : level && l.nr === level ? 'cur' : ''}"><span class="n">${l.nr}</span><span class="grow">${esc(l.text)}</span>${level === l.nr ? '<span class="pill orange">I dag</span>' : ''}</li>`).join('')}</ul>
      ${dog && level ? '<button class="btn ghost small" data-setlv="0">Ej påbörjad</button>' : ''}
      <div class="small muted" style="margin-top:6px">Gå vidare när hunden lyckas 5 av 5. Stanna vid 4 av 5. Gör det lättare vid 3 eller färre.</div></div>` : '')}
    ${sec('Vanliga fel', g?.fel?.length ? `<div class="list">${g.fel.map(f => `<div class="item"><span class="ico">✗</span><div class="grow small">${esc(f)}</div></div>`).join('')}</div>` : '')}
    ${sec('Tips', g?.tips?.length ? `<div class="list">${g.tips.map(f => `<div class="item"><span class="ico">💡</span><div class="grow small">${esc(f)}</div></div>`).join('')}</div>` : '')}
    ${!g && !b.description ? '<div class="card small muted">Ingen förklaring finns ännu för den här övningen.</div>' : ''}`;
}

async function setLevel(dog, b, lv) {
  const r = lv ? await sb.from('dog_progress').upsert({ dog_id: dog.id, behavior_id: b.id, level: lv, updated_at: new Date().toISOString() })
    : await sb.from('dog_progress').delete().eq('dog_id', dog.id).eq('behavior_id', b.id);
  if (r.error) { toast(friendlyError(r.error)); return false; }
  toast(lv ? `${dog.name}: ${b.name} nivå ${lv}` : 'Nivån borttagen'); return true;
}
function bindLevels(root, d, b, again) {
  $$('[data-setlv]', root).forEach(li => li.onclick = async () => { if (await setLevel(d, b, +li.dataset.setlv)) again(); });
}

async function dogLevel(b) {
  const d = activeDog();
  if (!d || !(d.disciplines || []).includes(b.discipline_id)) return { d: null, level: null };
  const { data } = await sb.from('dog_progress').select('level').eq('dog_id', d.id).eq('behavior_id', b.id).maybeSingle();
  return { d, level: data?.level || null };
}

export async function viewExercise(app, id) {
  const b = behavior(id);
  if (!b) { app.innerHTML = '<div class="empty">Övningen hittades inte.</div>'; return; }
  setTitle(b.name, true);
  const { d, level } = await dogLevel(b);
  app.innerHTML = `<div class="small muted" style="margin:0 2px 8px">${discIcon(b.discipline_id)} ${esc(discName(b.discipline_id))}${d && level ? ` · ${esc(d.name)} är på nivå ${level}` : ''}</div>
    ${body(b, level, d)}
    ${d ? `<div class="btns"><a class="btn" href="#/pass/ny?hund=${d.id}&ovning=${b.id}:${level || 1}">▶ Träna med ${esc(d.name)}</a></div>` : ''}
    <h2>📷 Bilder och film</h2><div id="omed"><p class="muted small">Hämtar…</p></div>
    ${b.owner_id === state.user.id ? `<div class="btns"><a class="btn secondary" href="#/bibliotek/${b.id}">Ändra övningen</a></div>` : ''}`;
  if (d) bindLevels(app, d, b, () => viewExercise(app, id));
  mediaBlock($('#omed', app), { behavior_id: b.id }, { mineOnly: true, meta: { behavior_id: b.id, dog_id: d?.id || null },
    empty: `Filma ${d ? esc(d.name) : 'hunden'} när ni tränar, så ser du hur övningen utvecklas. Filmer från passen hamnar också här.` });
}

// Samma förklaring i ett blad ovanpå, utan att lämna sidan man är på
export async function openGuide(id, onChange) {
  const b = behavior(id); if (!b) return;
  const { d, level } = await dogLevel(b);
  openModal(`<div class="row between"><h2 style="margin:0">${discIcon(b.discipline_id)} ${esc(b.name)}</h2><button class="btn ghost small" id="cl">✕</button></div>
    <div style="margin-top:8px">${body(b, level, d)}</div><div class="btns"><button class="btn secondary" id="cl2">Stäng</button></div>`, s => {
    $('#cl', s).onclick = closeModal; $('#cl2', s).onclick = closeModal;
    if (d) bindLevels(s, d, b, () => { onChange && onChange(); openGuide(id, onChange); });
  });
}
