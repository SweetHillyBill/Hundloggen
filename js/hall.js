// Hall of Fame: hundar som gått i pension eller gått bort får en egen minnessida
import { sb, state, $, esc, fmtDate, toast, setTitle, friendlyError, openModal, closeModal, confirmBox, dogAvatar, discIcon, discName, reloadDogs, addMics } from './core.js';
import { mediaBlock } from './media.js';
import { rosetteSvg } from './rosett.js';

export const honored = () => state.dogs.filter(d => d.honor);
const year = d => d ? new Date(d).getFullYear() : '';
const span = d => d.honor === 'minne' ? `${d.birth_date ? year(d.birth_date) : ''}${d.birth_date || d.honor_date ? ' – ' : ''}${d.honor_date ? year(d.honor_date) : ''}`
  : `I pension sedan ${d.honor_date ? fmtDate(d.honor_date) : ''}`;

// Fönstret för att flytta en hund till Hall of Fame, eller ändra texten
export function honorDialog(d, done) {
  let kind = d.honor || null;
  const draw = () => openModal(`<h2>🏆 ${esc(d.name)} i Hall of Fame</h2>
    <p class="small muted" style="margin-top:0">Hunden flyttas från din vardag till en egen minnessida. Allt ni gjort tillsammans finns kvar.</p>
    <div class="list">
      <label class="item check"><input type="radio" name="k" value="pension" ${kind === 'pension' ? 'checked' : ''}><div class="grow"><b>🏅 Går i pension</b><div class="sub">En välförtjänt vila</div></div></label>
      <label class="item check"><input type="radio" name="k" value="minne" ${kind === 'minne' ? 'checked' : ''}><div class="grow"><b>🌈 Har gått bort</b><div class="sub">En minnessida för ${esc(d.name)}</div></div></label></div>
    <label>Datum</label><input type="date" id="hd" value="${d.honor_date || new Date().toISOString().slice(0, 10)}">
    <label>Några ord om ${esc(d.name)}</label><textarea id="ht" data-mic maxlength="4000" placeholder="Vem var ${esc(d.name)}? Vad gjorde ${esc(d.name)} speciell?">${esc(d.honor_text || '')}</textarea>
    <label>Ett favoritminne (valfritt)</label><textarea id="hm" data-mic maxlength="2000" placeholder="Den där gången när...">${esc(d.honor_memory || '')}</textarea>
    <div class="btns"><button class="btn" id="hs">Spara</button><button type="button" class="btn secondary" id="hc">Avbryt</button></div>`, s => {
    addMics(s);
    s.querySelectorAll('[name=k]').forEach(r => r.onchange = () => { kind = r.value; });
    $('#hc', s).onclick = closeModal;
    $('#hs', s).onclick = async () => {
      if (!kind) return toast('Välj pension eller till minne');
      const row = { honor: kind, honor_date: $('#hd', s).value || null, honor_text: $('#ht', s).value.trim() || null, honor_memory: $('#hm', s).value.trim() || null, archived: true };
      const { error } = await sb.from('dogs').update(row).eq('id', d.id);
      if (error) return toast(friendlyError(error));
      await reloadDogs(); closeModal(); done && done();
    };
  });
  draw();
}

export function viewHall(app) {
  setTitle('🏆 Hall of Fame', true);
  const list = honored().sort((a, b) => new Date(b.honor_date || 0) - new Date(a.honor_date || 0));
  app.innerHTML = `<div class="hallintro">Här bor hundarna som har gjort sitt. De som har förtjänat sin vila, och de som för alltid finns i våra hjärtan.</div>
    ${list.length ? `<div class="hallgrid">${list.map(d => `<a class="hallcard" href="#/hall/${d.id}">${dogAvatar(d, 96)}<b>${esc(d.name)}</b>
      <span>${d.honor === 'minne' ? '🌈' : '🏅'} ${esc(span(d))}</span></a>`).join('')}</div>`
      : `<div class="card center"><div style="font-size:40px">🏆</div><p class="small muted">Här är tomt. När en hund går i pension kan du flytta den hit under Ändra hund.</p></div>`}`;
}

export async function viewMemorial(app, id) {
  const d = state.dogs.find(x => x.id === id && x.honor);
  if (!d) { app.innerHTML = '<div class="empty">Hunden finns inte i Hall of Fame.</div>'; return; }
  setTitle(d.name, true);
  const [sess, ros, res] = await Promise.all([
    sb.from('sessions').select('date, duration_min').eq('dog_id', id).eq('status', 'genomford').order('date'),
    sb.from('dog_rosettes').select('level').eq('dog_id', id),
    sb.from('dog_results').select('event_name, klass, date, outcome, points, max_points, discipline_id').eq('dog_id', id).order('date', { ascending: false })]);
  const ss = sess.data || [], min = ss.reduce((a, s) => a + (s.duration_min || 0), 0);
  const memorial = d.honor === 'minne';
  app.innerHTML = `<div class="memorial ${memorial ? 'minne' : 'pension'}">
    <div class="memtop">${dogAvatar(d, 150)}<div class="memname">${esc(d.name)}</div>
      <div class="memspan">${memorial ? '🌈 ' : '🏅 '}${esc(span(d))}</div>
      ${d.breed ? `<div class="membreed">${esc(d.breed)}</div>` : ''}</div>
    ${d.honor_text ? `<blockquote class="memtext">${esc(d.honor_text).replace(/\n/g, '<br>')}</blockquote>` : ''}
    ${d.honor_memory ? `<div class="memcard"><div class="memlabel">💛 Ett favoritminne</div><div>${esc(d.honor_memory).replace(/\n/g, '<br>')}</div></div>` : ''}
    <div class="memcard"><div class="memlabel">🐾 Tillsammans</div>
      <div class="memstats">${[[ss.length, 'pass'], [Math.round(min / 60), 'timmar'], [(ros.data || []).length, 'rosetter'], [(res.data || []).length, 'meriter']]
        .filter(([n]) => n > 0).map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join('') || '<div style="grid-column:1/-1" class="small muted">Alla stunder ni delade, även de som aldrig skrevs ner.</div>'}</div>
      ${ss.length ? `<div class="small muted" style="margin-top:8px">Första passet ${fmtDate(ss[0].date)}, sista ${fmtDate(ss[ss.length - 1].date)}.</div>` : ''}
      ${d.disciplines?.length ? `<div style="margin-top:8px">${d.disciplines.map(x => `<span class="chip" style="cursor:default">${discIcon(x)} ${esc(discName(x))}</span>`).join(' ')}</div>` : ''}</div>
    ${(ros.data || []).length ? `<div class="memcard"><div class="memlabel">🏵️ Rosetter</div><div class="rosrow">${ros.data.sort((a, b) => a.level - b.level).map(r => rosetteSvg(r.level, 36)).join('')}</div></div>` : ''}
    ${(res.data || []).length ? `<div class="memcard"><div class="memlabel">🏆 Meriter</div>${res.data.map(r => `<div class="memmerit"><b>${esc(r.event_name || r.klass || 'Merit')}</b>
      <span>${fmtDate(r.date)}${r.outcome ? ' · ' + esc(r.outcome) : ''}${r.points != null ? ` · ${r.points}${r.max_points ? ' av ' + r.max_points : ''} p` : ''}</span></div>`).join('')}</div>` : ''}
    <div class="memcard"><div class="memlabel">📷 Bilder</div><div id="memgal"></div></div>
    <div class="memend">${memorial ? `🕯️ Tack för allt, ${esc(d.name)}.` : `Njut av vilan, ${esc(d.name)}. Du har förtjänat den.`}</div>
    <div class="btns"><button class="btn secondary" id="medit">✏️ Ändra texten</button>${!memorial ? '<button class="btn secondary" id="mback">Tillbaka till aktiva</button>' : ''}</div></div>`;
  mediaBlock($('#memgal', app), { dog_id: id }, { kinds: ['bild', 'film'], mineOnly: true, empty: `Lägg till dina finaste bilder på ${esc(d.name)}.` });
  $('#medit', app).onclick = () => honorDialog(d, () => viewMemorial(app, id));
  const back = $('#mback', app); if (back) back.onclick = async () => {
    if (!await confirmBox(`Ta tillbaka ${d.name} till dina aktiva hundar?`, 'Ja')) return;
    await sb.from('dogs').update({ honor: null, archived: false }).eq('id', id); await reloadDogs(); location.hash = `#/hundar/${id}`; };
}
