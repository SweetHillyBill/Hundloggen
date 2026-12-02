import { sb, state, esc, behavior, discIcon } from './core.js';
import { readiness } from './klasser.js';

// Förslag på träning utifrån hundens egen historik: försök, nivåer, tävlingsprotokoll, domarens kommentarer, mål och hälsa.
// Reglerna är enkla och genomskinliga: varje förslag visar varför det kom upp.
const DAY = 864e5;
const norm = t => (t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const words = t => norm(t).split(/[^a-z0-9]+/).filter(w => w.length > 3);

export async function buildSuggestions(dog) {
  const now = Date.now();
  const [sess, prog, res, goals, health] = await Promise.all([
    sb.from('sessions').select('date, session_exercises(behavior_id, trials, level, decision)').eq('dog_id', dog.id).eq('status', 'genomford')
      .gte('date', new Date(now - 90 * DAY).toISOString()).order('date', { ascending: false }),
    sb.from('dog_progress').select('behavior_id, level').eq('dog_id', dog.id),
    sb.from('dog_results').select('*').eq('dog_id', dog.id).gte('date', new Date(now - 365 * DAY).toISOString().slice(0, 10)).order('date', { ascending: false }),
    sb.from('goals').select('*').eq('dog_id', dog.id).eq('done', false),
    sb.from('health_events').select('*').eq('dog_id', dog.id).gte('date', new Date(now - 21 * DAY).toISOString().slice(0, 10)),
  ]);
  const sessions = sess.data || [];
  const level = Object.fromEntries((prog.data || []).map(p => [p.behavior_id, p.level]));
  const discs = dog.disciplines || [];
  const bs = state.behaviors.filter(b => discs.includes(b.discipline_id) && (!b.owner_id || b.owner_id === state.user.id));

  // historik per övning
  const hist = {};
  for (const s of sessions) for (const e of s.session_exercises) {
    if (!e.behavior_id) continue;
    const h = hist[e.behavior_id] ||= { last: null, trials: [], times: 0 };
    if (!h.last) h.last = new Date(s.date).getTime();
    if (h.trials.length < 10) h.trials.push(...(e.trials || []).slice().reverse());
    h.times++;
  }

  const sugg = {};
  const add = (b, prio, why, lvl) => {
    const x = sugg[b.id] ||= { b, prio: 0, why: [], level: lvl ?? (level[b.id] || 1) };
    x.prio += prio; x.why.push(why); if (lvl != null) x.level = Math.min(x.level, lvl);
  };

  // 1. tävlingsprotokoll: svaga moment och domarens kommentarer
  const past = (res.data || []).filter(r => new Date(r.date).getTime() <= now);
  for (const r of past.slice(0, 6)) {
    for (const m of r.moments || []) {
      const pct = m.max ? m.score / m.max : null;
      if (pct == null || pct >= 0.75) continue;
      const targets = m.behavior_id ? bs.filter(b => b.id === m.behavior_id)
        : bs.filter(b => words(b.name).some(w => words(m.name).includes(w)));
      for (const b of targets) add(b, 60 + Math.round((0.75 - pct) * 80), `${r.event_name || 'Tävling'}: ${m.name} gav ${m.score} av ${m.max}${m.comment ? ` (${m.comment})` : ''}`);
    }
    const fb = words([r.feedback, r.notes].filter(Boolean).join(' '));
    if (fb.length) for (const b of bs) if (words(b.name).some(w => fb.includes(w))) add(b, 25, `Domarens kommentar på ${r.event_name || 'tävlingen'}`);
  }

  // 2. kommande tävling (merit med datum framåt) och mål
  const upcoming = (res.data || []).filter(r => new Date(r.date).getTime() > now).sort((a, b) => new Date(a.date) - new Date(b.date))[0];
  let compDays = null;
  if (upcoming) {
    compDays = Math.ceil((new Date(upcoming.date) - now) / DAY);
    for (const b of bs.filter(b => !upcoming.discipline_id || b.discipline_id === upcoming.discipline_id))
      if (level[b.id]) add(b, compDays <= 3 ? 5 : 20, `${upcoming.event_name || 'Tävling'} om ${compDays} dagar`);
  }
  for (const g of goals.data || []) {
    // mål kopplade till en övning eller gren: föreslå det som ligger under målnivån
    if (g.kind === 'ovning') { const b = bs.find(x => x.id === g.behavior_id); if (b && (level[b.id] || 0) < g.target_level) add(b, 30, `Mål: ${g.title}`); continue; }
    if (g.kind === 'gren') { for (const b of bs.filter(x => x.discipline_id === g.discipline_id && (level[x.id] || 0) < g.target_level)) add(b, 18, `Mål: ${g.title}`); continue; }
    const gw = words(g.title);
    for (const b of bs) {
      const dname = state.disciplines.find(d => d.id === b.discipline_id)?.name || '';
      if (words(dname).some(w => gw.includes(w)) || words(b.name).some(w => gw.includes(w))) add(b, 10, `Mål: ${g.title}`);
    }
  }

  // 2b. tävlingsmål: övningar under nivån som klassen kräver
  const goalTips = [];
  for (const gl of dog.comp_goals || []) {
    const r = readiness(gl, level); if (!r) continue;
    goalTips.push({ i: '🎯', t: `${r.c.namn}: ${r.pct} % redo` });
    for (const x of r.rows) if (!x.ok) add(x.b, 35 + (x.need - x.have) * 5, `Mål ${r.c.namn}: nivå ${x.need} behövs, nu ${x.have || 0}`, Math.max(1, x.have));
  }

  // 3. träningshistorik
  for (const b of bs) {
    const h = hist[b.id], lv = level[b.id] || 0, max = b.levels.length || 1;
    if (!h) continue;
    const last5 = h.trials.slice(0, 5);
    const ok = last5.filter(Boolean).length;
    const days = Math.floor((now - h.last) / DAY);
    if (last5.length >= 3 && ok / last5.length <= 0.6) {
      const lower = ok / last5.length <= 0.4 && lv > 1 ? lv - 1 : lv || 1;
      add(b, 45, `${ok} av ${last5.length} lyckade senast. Gör det lättare${lower < lv ? `: nivå ${lower}` : ''} och kortare pass`, lower);
    } else if (days >= 10) add(b, 20 + Math.min(days, 40), `Inte tränat på ${days} dagar`);
    else if (last5.length >= 5 && ok === 5 && lv < max) add(b, 15, `5 av 5 senast. Nästa nivå: ${b.levels.find(l => l.nr === lv + 1)?.text || ''}`, lv + 1);
  }

  // 4. nya grenar: första ej påbörjade övningen i varje gren
  for (const d of discs) {
    const list = bs.filter(b => b.discipline_id === d);
    if (list.some(b => hist[b.id] || level[b.id])) continue;
    const first = list[0]; if (first) add(first, 30, `Kom igång med ${state.disciplines.find(x => x.id === d)?.name || 'grenen'}`, 1);
  }

  // allmänna råd
  const tips = [...goalTips];
  const injury = (health.data || []).find(h => h.kind === 'skada');
  if (injury) tips.push({ i: '🩹', t: `Skada antecknad ${injury.date}${injury.notes ? ': ' + injury.notes : ''}. Anpassa eller vila tills hunden är återställd.` });
  const week = sessions.filter(s => now - new Date(s.date) < 7 * DAY).length;
  if (week >= 6) tips.push({ i: '😴', t: `${week} pass senaste veckan. Lägg in en vilodag.` });
  if (upcoming && compDays <= 3) tips.push({ i: '🏆', t: `${upcoming.event_name || 'Tävling'} om ${compDays} dagar. Kör korta pass på det som sitter, inga nya moment.` });
  else if (upcoming) tips.push({ i: '🏆', t: `${upcoming.event_name || 'Tävling'} om ${compDays} dagar.` });
  if (!sessions.length && discs.length) tips.push({ i: '👋', t: 'Inga pass loggade ännu. Förslagen blir bättre ju mer du loggar.' });

  const list = Object.values(sugg).sort((a, b) => b.prio - a.prio).slice(0, 4);
  return { list, tips };
}

export function suggestionsHtml(dog, s) {
  if (!s.list.length && !s.tips.length) return '';
  const link = s.list.slice(0, 3).map(x => `${x.b.id}:${x.level}`).join(',');
  return `<h2>Förslag till i dag</h2>
    ${s.tips.slice(0, 1).map(t => `<div class="notice tip">${t.i} ${esc(t.t)}</div>`).join('')}
    ${s.list.length ? `<div class="list">${s.list.slice(0, 3).map(x => `<div class="item link" data-ov="${x.b.id}"><span class="ico">${discIcon(x.b.discipline_id)}</span><div class="grow">
      <div class="row between"><b class="small">${esc(x.b.name)}</b><span class="small muted">Nivå ${x.level}</span></div>
      <div class="sub">${x.why.slice(0, 2).map(esc).join(' · ')}</div></div></div>`).join('')}</div>
    <div class="btns"><a class="btn secondary" href="#/pass/ny?hund=${dog.id}&ovning=${link}">Starta pass med förslagen</a></div>` : ''}`;
}
