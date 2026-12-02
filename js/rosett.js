// Rosetter: belöning när hunden når en ny nivå i en övning
import { sb, state, $, esc, openModal, closeModal, discIcon, discName, fmtDate } from './core.js';

const COL = [null, ['#2e7d4f', 'Grön'], ['#2a6fb0', 'Blå'], ['#c0392b', 'Röd'], ['#8e9aa6', 'Silver'], ['#d4a017', 'Guld'], ['#7b3fa0', 'Lila']];
export const rosColor = lv => COL[Math.min(lv, 6)] || COL[6];

// Rosett ritad som SVG: veckad krans, två band och nivån i mitten
export function rosetteSvg(lv, size = 64) {
  const [c] = rosColor(lv), pts = [];
  for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, r = i % 2 ? 27 : 31; pts.push(`${50 + r * Math.cos(a)},${42 + r * Math.sin(a)}`); }
  return `<svg class="rosette" width="${size}" height="${size * 1.25}" viewBox="0 0 100 125" aria-label="Rosett nivå ${lv}">
    <path d="M36 62 L26 118 L38 108 L46 120 L52 66 Z" fill="${c}" opacity=".9"/><path d="M64 62 L74 118 L62 108 L54 120 L48 66 Z" fill="${c}"/>
    <polygon points="${pts.join(' ')}" fill="${c}"/><circle cx="50" cy="42" r="22" fill="#fff" opacity=".95"/><circle cx="50" cy="42" r="18" fill="none" stroke="${c}" stroke-width="2"/>
    <text x="50" y="50" text-anchor="middle" font-size="24" font-weight="800" fill="${c}" font-family="system-ui, sans-serif">${lv}</text></svg>`;
}

const confetti = () => `<div class="confetti" aria-hidden="true">${Array.from({ length: 28 }, (_, i) =>
  `<i style="left:${(i * 37) % 100}%;background:${['#c0392b', '#2a6fb0', '#d4a017', '#2e7d4f', '#7b3fa0'][i % 5]};animation-delay:${(i % 7) * 0.12}s;animation-duration:${1.6 + (i % 5) * 0.25}s"></i>`).join('')}</div>`;

let busy = false;
// Visar nya rosetter som inte har firats än. Anropas efter sidbyten och när en nivå ändras.
export async function checkRosettes() {
  if (busy || !state.user || !state.dogs?.length) return; busy = true;
  try {
    const ids = state.dogs.map(d => d.id);
    const { data } = await sb.from('dog_rosettes').select('*').in('dog_id', ids).eq('seen', false).order('earned_at').limit(20);
    // Vänta om man håller på att skriva i ett fönster, annars firar vi direkt
    if (!data?.length || (!$('#modal').hidden && $('#sheet input:focus, #sheet textarea:focus'))) return;
    const r = data[data.length - 1], d = state.dogs.find(x => x.id === r.dog_id), b = state.behaviors.find(x => x.id === r.behavior_id);
    const lv = b?.levels?.find(l => l.nr === r.level);
    const more = data.length - 1;
    openModal(`${confetti()}<div class="celebrate">
      <div class="big">${rosetteSvg(r.level, 120)}</div>
      <h2>Grattis ${esc(d?.name || '')}! 🎉</h2>
      <p class="lead">${esc(d?.name || 'Hunden')} har nått <b>nivå ${r.level}</b> i <b>${esc(b?.name || 'en övning')}</b>${lv ? `: ${esc(lv.text)}` : ''}.</p>
      <p class="small muted">Du har fått en ${rosColor(r.level)[1].toLowerCase()} rosett.${more ? ` Och ${more} ${more === 1 ? 'rosett till' : 'rosetter till'}!` : ''}</p>
      <div class="btns"><button class="btn" id="rsOk">Tack!</button><a class="btn secondary" href="#/hundar/${r.dog_id}?flik=rosetter" id="rsSee">Se alla rosetter</a></div></div>`, s => {
      $('#rsOk', s).onclick = closeModal; $('#rsSee', s).addEventListener('click', closeModal);
      if (navigator.vibrate) navigator.vibrate([30, 60, 30]);
    });
    await sb.from('dog_rosettes').update({ seen: true }).in('id', data.map(x => x.id));
  } catch (e) { console.warn(e); } finally { busy = false; }
}

// Fliken Rosetter på hundens sida
export async function rosettesTab(body, d) {
  const { data } = await sb.from('dog_rosettes').select('*').eq('dog_id', d.id).order('earned_at', { ascending: false });
  const list = data || [];
  if (!list.length) { body.innerHTML = `<div class="card center"><div style="display:flex;justify-content:center;gap:6px">${[1, 2, 3].map(l => rosetteSvg(l, 44)).join('')}</div>
    <b style="display:block;margin-top:8px">Inga rosetter än</b><p class="small muted" style="margin:6px 0 0">När ${esc(d.name)} går upp en nivå i en övning får ni en rosett. Grön, blå, röd, silver, guld och till sist lila.</p></div>`; return; }
  const by = {};
  for (const r of list) { const b = state.behaviors.find(x => x.id === r.behavior_id); if (!b) continue;
    const k = b.discipline_id; ((by[k] ||= {})[b.id] ||= { b, rs: [] }).rs.push(r); }
  body.innerHTML = `<div class="card rosstat"><div>${rosetteSvg(Math.max(...list.map(r => r.level)), 56)}</div><div class="grow"><b style="font-size:22px">${list.length} ${list.length === 1 ? 'rosett' : 'rosetter'}</b>
      <div class="small muted">Senaste: ${fmtDate(list[0].earned_at)}</div></div></div>
    ${Object.entries(by).map(([disc, m]) => `<h2>${discIcon(disc)} ${esc(discName(disc))}</h2><div class="list">${Object.values(m).map(({ b, rs }) => `
      <div class="item"><div class="grow"><b>${esc(b.name)}</b><div class="rosrow">${rs.sort((a, c) => a.level - c.level).map(r => rosetteSvg(r.level, 34)).join('')}</div></div></div>`).join('')}</div>`).join('')}`;
}

export async function rosetteCount(dogId) {
  const { count } = await sb.from('dog_rosettes').select('id', { count: 'exact', head: true }).eq('dog_id', dogId);
  return count || 0;
}
