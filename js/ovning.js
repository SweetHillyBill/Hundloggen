import { sb, state, $, $$, esc, setTitle, openModal, closeModal, behavior, discIcon, discName, activeDog, toast, friendlyError } from './core.js';
import { mediaBlock } from './media.js';
import { GUIDER } from './guider.js';
import { checkRosettes } from './rosett.js';

// Djupare förklaring av en övning: vad, varför, utrustning, steg, nivåer, vanliga fel och tips
// Hundförbudstiden 1 mars till 20 augusti (jaktlagen 6 §)
export const forbudstid = (d = new Date()) => { const m = d.getMonth() + 1, day = d.getDate(); return (m > 2 && m < 8) || (m === 8 && day <= 20); };
const LOS = 'Det är hundförbudstid nu, 1 mars till 20 augusti. Träna den här övningen med hunden i lina, eller lös bara där SKK:s tillstånd eller jakttiden tillåter och markägaren har sagt ja.';
export const guideFor = b => b ? GUIDER[`${b.discipline_id}|${b.name}`] || null : null;

function body(b, level, dog) {
  const g = guideFor(b);
  const cur = b.levels?.find(l => l.nr === level);
  const ladder = b.levels?.length ? `<ul class="ladder ${dog ? 'pick big' : ''}">${b.levels.map(l => `<li ${dog ? `data-setlv="${l.nr}"` : ''} class="${level && l.nr < level ? 'done' : level && l.nr === level ? 'cur' : ''}"><span class="n">${l.nr}</span><span class="grow">${esc(l.text)}</span>${level === l.nr ? '<span class="pill">Här</span>' : ''}</li>`).join('')}</ul>` : '';
  const how = [
    g?.utrustning?.length ? `<div class="small"><b>Du behöver:</b> ${g.utrustning.map(esc).join(', ')}</div>` : '',
    g?.steg?.length ? `<ol class="steps" style="margin-top:8px">${g.steg.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''].join('');
  const pit = [
    ...(g?.fel || []).map(f => `<div class="item"><span class="ico">✗</span><div class="grow small">${esc(f)}</div></div>`),
    ...(g?.tips || []).map(f => `<div class="item"><span class="ico">💡</span><div class="grow small">${esc(f)}</div></div>`)].join('');
  return `
    ${g?.vad || b.description ? `<p class="lead">${esc(g?.vad || b.description)}</p>` : ''}
    ${g?.los && forbudstid() ? `<div class="notice">📅 ${LOS}</div>` : ''}
    ${g?.varning ? `<div class="notice">⚠️ ${esc(g.varning)}</div>` : ''}
    ${b.levels?.length ? `<div class="card guidelv">
      ${dog ? `<div class="step1"><span class="num">1</span><b>${level ? `${esc(dog.name)} är på nivå ${level} av ${b.levels.length}` : `Var är ${esc(dog.name)} i dag?`}</b></div>
        <div class="small muted" style="margin:2px 0 8px">${level ? 'Tryck på en annan nivå om det har ändrats.' : 'Tryck på det steg hunden klarar säkert i dag.'}</div>`
        : '<b>Nivåer, från lätt till svårt</b>'}
      ${ladder}
      ${dog && level ? '<button class="linkbtn small" data-setlv="0">Har inte börjat än</button>' : ''}
      <div class="small muted" style="margin-top:6px">Gå vidare när hunden lyckas 5 av 5. Stanna kvar vid 4. Gör det lättare vid 3 eller färre.</div></div>` : ''}
    ${dog ? `<div class="step1" style="margin:14px 0 6px"><span class="num">2</span><b>Träna${cur ? `: ${esc(cur.text)}` : ''}</b></div>
      <a class="btn block" href="#/pass/ny?hund=${dog.id}&ovning=${b.id}:${level || 1}" data-train>▶ Starta ett pass med ${esc(dog.name)}</a>` : ''}
    ${how ? `<details class="box" style="margin-top:14px"><summary>📋 Så tränar du</summary><div style="padding-top:8px">${how}</div></details>` : ''}
    ${pit ? `<details class="box"><summary>💡 Vanliga fel och tips</summary><div class="list" style="margin-top:8px">${pit}</div></details>` : ''}
    ${b.technique ? `<div class="small muted" style="margin-top:8px">Teknik: ${esc(b.technique)}${g?.varfor ? '. ' + esc(g.varfor) : ''}</div>` : ''}
    ${!g && !b.description && !b.levels?.length ? '<div class="card small muted">Ingen förklaring finns ännu för den här övningen.</div>' : ''}`;
}

async function setLevel(dog, b, lv) {
  const r = lv ? await sb.from('dog_progress').upsert({ dog_id: dog.id, behavior_id: b.id, level: lv, updated_at: new Date().toISOString() })
    : await sb.from('dog_progress').delete().eq('dog_id', dog.id).eq('behavior_id', b.id);
  if (r.error) { toast(friendlyError(r.error)); return false; }
  toast(lv ? `${dog.name}: ${b.name} nivå ${lv}` : 'Nivån borttagen'); setTimeout(checkRosettes, 700); return true;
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
    const t = $('[data-train]', s); if (t) t.addEventListener('click', closeModal);
    if (d) bindLevels(s, d, b, () => { onChange && onChange(); openGuide(id, onChange); });
  });
}
