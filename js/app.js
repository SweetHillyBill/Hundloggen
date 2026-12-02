import { sb, state, $, $$, esc, fmtDate, fmtTime, toast, setTitle, friendlyError, openModal, closeModal, confirmBox, loadBase, cacheGet, cacheSet, cacheDel, dogName, activeDogs, dogAvatar, discIcon,
  age, activeDog, setActiveDog, personAvatar, uploadMyPhoto, watchMics, canDictate } from './core.js';
import { viewPassList, viewPassDetail, viewPassEdit, flushQueue, stopRecording, sessionCard, openSession, rate, getDrafts } from './pass.js';
import { viewDogForm, viewDog, viewLibrary, viewBehaviorForm, viewPlans, viewPlanForm, dogTile } from './dogs.js';
import { viewGroups, viewGroup, unreadCounts } from './groups.js';
import { viewFriends, viewDirect, friendUnread, myCodeDialog, viewFriendProfile, viewFriendDog } from './friends.js';
import { viewTracks, viewLay, viewTrack, viewRun } from './spar.js';
import { buildSuggestions, suggestionsHtml } from './forslag.js';
import { viewExercise, openGuide } from './ovning.js';
import { viewPrivacy, privacyHtml } from './integritet.js';
import { viewFiles, expiringFiles, FK, addFileDialog } from './filer.js';
import { pickMedia, uploadMany } from './media.js';
import { viewWalls, viewWall, viewThread } from './vagg.js';
import { viewManual } from './manual.js';
import { viewFeedback } from './feedback.js';
import { viewInstall, installCard, bindInstallCard } from './install.js';
import { checkRosettes, rosetteCount } from './rosett.js';
import { viewHall, viewMemorial, honored } from './hall.js';
import { notifySection, pushState, enablePush } from './notiser.js';

const app = $('#app');

// ============ textstorlek ============
export function applyZoom() { document.documentElement.style.zoom = cacheGet('zoom') || '1'; }
applyZoom();

// ============ router ============
const routes = [
  [/^#\/?$/, () => viewHome(app), 'home'],
  [/^#\/pass\/ny$/, p => viewPassEdit(app, null, p), 'pass'],
  [/^#\/pass\/([\w-]+)\/redigera$/, (p, m) => viewPassEdit(app, m[1], p), 'pass'],
  [/^#\/pass\/([\w-]+)$/, (p, m) => viewPassDetail(app, m[1]), 'pass'],
  [/^#\/pass$/, p => viewPassList(app, p), 'pass'],
  [/^#\/spar\/ny$/, () => viewLay(app), 'pass'],
  [/^#\/spar\/([\w-]+)\/ga$/, (p, m) => viewRun(app, m[1]), 'pass'],
  [/^#\/spar\/([\w-]+)$/, (p, m) => viewTrack(app, m[1], p), 'pass'],
  [/^#\/spar$/, () => viewTracks(app), 'pass'],
  [/^#\/ovning\/([\w-]+)$/, (p, m) => viewExercise(app, m[1]), 'uppgifter'],
  [/^#\/filer$/, () => viewFiles(app), 'uppgifter'],
  [/^#\/uppgifter$/, () => viewDetails(app), 'uppgifter'],
  [/^#\/hundar\/ny$/, () => viewDogForm(app, null), 'uppgifter'],
  [/^#\/hundar\/([\w-]+)\/andra$/, (p, m) => viewDogForm(app, m[1]), 'uppgifter'],
  [/^#\/hundar\/([\w-]+)$/, (p, m) => viewDog(app, m[1], p.get('flik') || undefined), 'uppgifter'],
  [/^#\/hundar$/, () => viewDetails(app), 'uppgifter'],
  [/^#\/profil\/([\w-]+)$/, (p, m) => viewFriendProfile(app, m[1]), 'vanner'],
  [/^#\/vanner\/([\w-]+)$/, (p, m) => viewDirect(app, m[1]), 'vanner'],
  [/^#\/vanner$/, () => viewFriends(app), 'vanner'],
  [/^#\/grupper\/([\w-]+)$/, (p, m) => viewGroup(app, m[1], p), 'grupper'],
  [/^#\/grupper$/, p => viewGroups(app, p), 'grupper'],
  [/^#\/vagg\/([\w-]+)\/([0-9a-f-]{36})$/, (p, m) => viewThread(app, m[1], m[2]), 'grupper'],
  [/^#\/vagg\/([\w-]+)$/, (p, m) => viewWall(app, m[1]), 'grupper'],
  [/^#\/vagg$/, () => viewWalls(app), 'grupper'],
  [/^#\/hall$/, () => viewHall(app), 'uppgifter'],
  [/^#\/hall\/([0-9a-f-]{36})$/, (p, m) => viewMemorial(app, m[1]), 'uppgifter'],
  [/^#\/vanhund\/([0-9a-f-]{36})$/, (p, m) => viewFriendDog(app, m[1]), 'vanner'],
  [/^#\/hjalp$/, () => viewManual(app), 'installningar'],
  [/^#\/aterkoppling$/, () => viewFeedback(app), 'installningar'],
  [/^#\/installera$/, () => viewInstall(app), 'installningar'],
  [/^#\/bibliotek\/ny$/, p => viewBehaviorForm(app, null, p), 'uppgifter'],
  [/^#\/bibliotek\/([\w-]+)$/, (p, m) => viewBehaviorForm(app, m[1], p), 'uppgifter'],
  [/^#\/bibliotek$/, p => viewLibrary(app, p), 'uppgifter'],
  [/^#\/planer\/ny$/, p => viewPlanForm(app, null, p), 'uppgifter'],
  [/^#\/planer\/([\w-]+)$/, (p, m) => viewPlanForm(app, m[1], p), 'uppgifter'],
  [/^#\/planer$/, p => viewPlans(app, p), 'uppgifter'],
  [/^#\/integritet$/, () => viewPrivacy(app), 'installningar'],
  [/^#\/installningar$/, () => viewSettings(app), 'installningar'],
  [/^#\/mer$/, () => viewSettings(app), 'installningar'],
];

// Samma början på alla huvudsidor: en rad överst, så att sidorna inte hoppar
const INTRO = { '#/pass': () => `Träningen för ${esc(activeDog()?.name || 'din hund')}`, '#/uppgifter': () => 'Hundar, papper och bibliotek',
  '#/vanner': () => 'Dina vänner och meddelanden', '#/grupper': () => 'Träningsgrupper och träffar' };
function addIntro(path) {
  const f = INTRO[path]; if (!f || app.firstElementChild?.classList.contains('greet')) return;
  app.insertAdjacentHTML('afterbegin', `<div class="greet">${f()}</div>`);
}

async function route() {
  if (!state.user) return;
  state.cleanup.splice(0).forEach(f => { try { f(); } catch {} });
  state.prevHash = state.curHash; state.curHash = location.hash;
  const [path, qs] = (location.hash || '#/').split('?');
  const params = new URLSearchParams(qs || '');
  if (!path.startsWith('#/pass')) stopRecording();
  closeModal();
  for (const [re, fn, tab] of routes) {
    const m = path.match(re);
    if (m) {
      $$('#tabbar a').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
      $('#gearBtn').classList.toggle('on', tab === 'installningar');
      const run = async () => { try { await fn(params, m); addIntro(path); setTimeout(checkRosettes, 400); } catch (e) { console.error(e); app.innerHTML = `<div class="empty">Något gick fel: ${esc(friendlyError(e))}</div>`; } };
      // Mjuk övergång: gamla sidan ligger kvar tills den nya är klar (högst en halv sekund), sedan tonas de över
      // Samma sida med annan flik: behåll var man är på sidan och låt inte sidan krympa medan nya fliken hämtas
      const base = h => (h || '#/').split('?')[0];
      const same = state.prevHash != null && base(state.prevHash) === base(state.curHash);
      const y = window.scrollY;
      // Inom samma sida får innehållet aldrig bli lägre än det var, då hoppar inget. Nollställs vid byte till en annan sida.
      if (same) app.style.minHeight = Math.max(app.offsetHeight, parseInt(app.style.minHeight) || 0) + 'px'; else app.style.minHeight = '';
      const swap = () => { if (!same) window.scrollTo(0, 0); const p = run(); return Promise.race([p, new Promise(r => setTimeout(r, 500))]); };
      const done = () => { if (same && Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y); };
      if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches && state.curHash !== state.prevHash) {
        try { await document.startViewTransition(swap).finished; } catch { }
        done();
      } else { app.classList.remove('fadein'); await swap(); done(); void app.offsetWidth; app.classList.add('fadein'); }
      return;
    }
  }
  location.hash = '#/';
}
window.addEventListener('hashchange', route);
// Flikar markeras direkt när man trycker, innan nya innehållet hunnit komma
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.tabs button, .seg button'); if (!b || !b.parentElement) return;
  [...b.parentElement.children].forEach(x => x.classList.toggle('on', x === b));
}, true);
$('#backBtn').onclick = () => history.length > 1 ? history.back() : (location.hash = '#/');

// ============ översikt: hunden i fokus ============
const TIPS = ['Korta pass på fem minuter ger ofta mer än ett långt pass.', 'Avsluta passet medan hunden fortfarande tycker att det är roligt.',
  'Belöna inom en sekund, så förstår hunden vad belöningen gällde.', 'Det som sitter hemma behöver också övas på nya platser.',
  'Hunden befäster det den lärt sig medan den vilar. Vila är också träning.', 'Variera belöningen: godis, lek och beröm.',
  'Går något fel två gånger i rad? Gör det lite lättare.', 'Hundar läser ditt kroppsspråk mer än dina ord.',
  'Skriv en rad efter passet. Om en månad är du glad att du gjorde det.', 'Nosarbete är fin hjärngympa, även för äldre hundar.',
  'Träna när hunden är pigg, inte direkt efter en lång promenad.', 'Fira små framsteg. De blir till stora.',
  'Ge en tydlig startsignal och en tydlig slutsignal på passet.', 'En lugn hund lär sig bättre än en uppvarvad. Börja med lite lugn.'];
function weekStrip(wk, d) {
  const now = new Date(), mon = new Date(now); mon.setHours(0, 0, 0, 0); mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  const days = new Set(wk.map(s => Math.floor((new Date(s.date) - mon) / 864e5)));
  const today = Math.floor((now - mon) / 864e5), n = wk.length;
  const line = n === 0 ? `Dags för veckans första pass med ${esc(d.name)}!` : n < 3 ? `${n} pass den här veckan. Bra start!` : `${n} pass den här veckan. Snyggt jobbat! 🏅`;
  return `<div class="week">${['M', 'T', 'O', 'T', 'F', 'L', 'S'].map((l, i) => `<div class="${days.has(i) ? 'on' : ''} ${i === today ? 'today' : ''}"><span>${days.has(i) ? '🐾' : ''}</span>${l}</div>`).join('')}</div>
    <div class="weekline">${line}</div>`;
}
const DAYS = ['sön', 'mån', 'tis', 'ons', 'tor', 'fre', 'lör'];
export async function refreshDots() {
  try {
    const [g, f] = await Promise.all([unreadCounts(), friendUnread()]);
    $('#groupDot').hidden = !Object.values(g).some(Boolean);
    $('#friendDot').hidden = !f.total;
    return { g, f };
  } catch { return { g: {}, f: { total: 0, per: {} } }; }
}

async function viewHome(app) {
  setTitle('Nosboken');
  const name = (state.profile?.display_name || '').split(' ')[0];
  const now = new Date();
  const greet = `Hej${name ? ' ' + esc(name) : ''} · ${DAYS[now.getDay()]} ${now.getDate()} ${now.toLocaleString('sv-SE', { month: 'long' })}`;
  const hr = now.getHours(), hello = hr < 5 ? 'God natt' : hr < 10 ? 'God morgon' : hr < 13 ? 'Hej' : hr < 18 ? 'God eftermiddag' : 'God kväll';
  const dateLong = now.toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' });
  const welcome = `<div class="welcome"><div class="hello">${hello}${name ? ', ' + esc(name) : ''}! 👋</div><div class="date">${dateLong.charAt(0).toUpperCase() + dateLong.slice(1)}</div></div>`;
  const d = activeDog();
  if (!d) {
    app.innerHTML = `${welcome}
      <div class="doghero" style="min-height:230px"><div class="ini">🐾</div><div class="shade"><div class="name">Välkommen till Nosboken</div>
        <div class="meta">Allt utgår från din hund. Lägg till den, välj vilka grenar ni tränar och ladda upp en bild.</div></div></div>
      <h2>Kom igång, tre steg</h2><div class="list startguide">
        <div class="item link" data-go="#/hundar/ny"><span class="ico">1.</span><div class="grow"><b>🐕 Lägg till din hund</b><div class="sub">Namn, ras och gärna en bild</div></div><span class="chev">›</span></div>
        <div class="item"><span class="ico">2.</span><div class="grow"><b class="muted">🐾 Välj vilka grenar ni tränar</b></div></div>
        <div class="item"><span class="ico">3.</span><div class="grow"><b class="muted">✅ Logga ert första pass</b></div></div></div>
      <div class="btns"><a class="btn" href="#/hundar/ny">＋ Lägg till din hund</a></div>
      <div class="grid2" style="margin-top:14px"><a class="btn secondary" href="#/vagg">📌 Klotterplanket</a><a class="btn secondary" href="#/hjalp">❓ Hjälp</a></div>
      <a class="btn secondary block" style="margin-top:8px" href="#/aterkoppling">💬 Fel och förslag</a>`;
    $$('[data-go]', app).forEach(c => c.onclick = () => { location.hash = c.dataset.go; });
    refreshDots(); return;
  }
  const weekStart = new Date(now); weekStart.setHours(0, 0, 0, 0); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const groupIds = state.groups.map(g => g.id);
  const [planned, recent, week, evs, prog, dots] = await Promise.all([
    sb.from('sessions').select('*, session_exercises(title, trials), tracks(kind, length_m)').eq('dog_id', d.id).eq('status', 'planerad')
      .gte('date', new Date(Date.now() - 864e5).toISOString()).order('date').limit(3),
    sb.from('sessions').select('*, session_exercises(title, trials), tracks(kind, length_m)').eq('dog_id', d.id).eq('status', 'genomford')
      .order('date', { ascending: false }).limit(4),
    sb.from('sessions').select('date, duration_min, session_exercises(trials)').eq('dog_id', d.id).eq('status', 'genomford').gte('date', weekStart.toISOString()),
    groupIds.length ? sb.from('group_events').select('*, event_signups(user_id, status)').in('group_id', groupIds).gte('starts_at', now.toISOString()).order('starts_at').limit(3) : { data: [] },
    sb.from('dog_progress').select('*').eq('dog_id', d.id).order('updated_at', { ascending: false }).limit(3),
    refreshDots(),
  ]);
  const expiring = await expiringFiles().catch(() => []);
  const gifts = await sb.from('sessions').select('id', { count: 'exact', head: true }).neq('owner_id', state.user.id).eq('for_others', true)
    .gte('created_at', new Date(Date.now() - 14 * 864e5).toISOString());
  const wk = week.data || [];
  const r = rate(wk.flatMap(s => s.session_exercises.flatMap(e => e.trials || [])));
  const pend = (cacheGet('queue') || []).length;
  const upcoming = [
    ...(planned.data || []).map(s => ({ t: new Date(s.date), kind: 'pass', s })),
    ...(evs.data || []).map(e => ({ t: new Date(e.starts_at), kind: 'traff', e })),
  ].sort((a, b) => a.t - b.t).slice(0, 3);
  const dogs = activeDogs();
  const unreadG = Object.values(dots.g).reduce((a, b) => a + b, 0), unreadF = dots.f.total;
  const progRows = (prog.data || []).map(p => { const b = state.behaviors.find(x => x.id === p.behavior_id); if (!b) return '';
    const max = b.levels.length || 1; const cur = b.levels.find(l => l.nr === p.level);
    return `<div class="item link" data-ovg="${b.id}"><span class="ico">${discIcon(b.discipline_id)}</span><div class="grow"><div class="row between"><b class="small">${esc(b.name)}</b><span class="small muted">Nivå ${p.level}/${max}</span></div>
      <div class="bar"><i style="width:${Math.round(p.level / max * 100)}%"></i></div><div class="sub">${esc(cur?.text || '')}</div></div></div>`; }).join('');

  app.innerHTML = `
    ${welcome}
    ${dogs.length > 1 ? `<div class="dogpick">${dogs.map(x => `<button data-dog="${x.id}" class="${x.id === d.id ? 'on' : ''}">${dogAvatar(x, 44)}${esc(x.name)}</button>`).join('')}</div>` : ''}
    <div class="doghero">${d.photo_url ? `<img class="cover" src="${esc(d.photo_url)}" alt="${esc(d.name)}">` : `<div class="ini">${esc(d.name.slice(0, 1).toUpperCase())}</div>`}
      <div class="shade"><div class="name">${esc(d.name)}</div>
        <div class="meta">${esc([d.breed, age(d.birth_date)].filter(Boolean).join(' · '))}</div>
        ${d.disciplines?.length ? `<div class="discs">${d.disciplines.map(discIcon).join(' ')}</div>` : ''}
        ${weekStrip(wk, d)}</div><a class="roschip" id="rosc" href="#/hundar/${d.id}?flik=rosetter" hidden></a></div>
    ${pend ? `<div class="notice">${pend} pass väntar på att sparas när du har nät.</div>` : ''}
    <a class="btn bigaction" href="#/pass/ny?hund=${d.id}">＋ Träna ${esc(d.name)} nu</a>
    ${(() => { const steps = [
        [true, '🐕 Lägg till din hund', ''],
        [!!d.disciplines?.length, '🐾 Välj vilka grenar ni tränar', `#/hundar/${d.id}/andra`],
        [!!recent.data?.length, '✅ Logga ert första pass', `#/pass/ny?hund=${d.id}`]];
      return steps.every(x => x[0]) ? '' : `<h2>Kom igång, tre steg</h2><div class="list startguide">${steps.map(([done, t, go], i) => `<div class="item link ${done ? 'done' : ''}" ${done ? "" : `data-go="${go}"`}>
        <span class="ico">${done ? '✔️' : (i + 1) + '.'}</span><div class="grow"><b>${t}</b></div>${done ? '' : '<span class="chev">›</span>'}</div>`).join('')}</div>`; })()}
    <div id="forslag"></div>
    <div class="todo">
    ${(() => { const n = Object.values(getDrafts()).length; return n ? `<div class="list"><div class="item link" data-go="#/pass${Object.values(getDrafts()).some(x => x.session.status === 'planerad') ? '?vy=planerade' : ''}"><span class="ico">📝</span><div class="grow"><b>${n} utkast</b><div class="sub">Pass du börjat på men inte sparat</div></div><span class="chev">›</span></div></div>` : ''; })()}
    ${expiring.length ? `<div class="list">${expiring.slice(0, 3).map(f => `<div class="item link" data-go="#/filer"><span class="ico">${(FK[f.kind] || FK.ovrigt)[0]}</span><div class="grow"><b>${esc(f.title)}</b>
      <div class="sub">${new Date(f.expires_on) < new Date() ? 'Gick ut' : 'Går ut'} ${fmtDate(f.expires_on)}</div></div><span class="pill orange">Förnya</span></div>`).join('')}</div>` : ''}
    ${gifts.count || unreadG || unreadF ? `<div class="list">
      ${gifts.count ? `<div class="item link" data-go="#/pass?vy=tillmig"><span class="ico">🎁</span><div class="grow"><b>${gifts.count} pass till dig</b><div class="sub">Från vänner eller din grupp</div></div><span class="chev">›</span></div>` : ''}
      ${unreadF ? `<div class="item link" data-go="#/vanner"><span class="ico">✉️</span><div class="grow"><b>${unreadF} nytt från vänner</b></div><span class="chev">›</span></div>` : ''}
      ${unreadG ? `<div class="item link" data-go="#/grupper"><span class="ico">💬</span><div class="grow"><b>${unreadG} nya i grupperna</b>
        <div class="sub">${state.groups.filter(g => dots.g[g.id]).map(g => esc(g.name)).join(', ')}</div></div><span class="chev">›</span></div>` : ''}</div>` : ''}
    </div>
    ${upcoming.length ? `<h2>Kommande</h2><div class="list">${upcoming.slice(0, 2).map(u => {
      const when = `<div class="when"><b>${u.t.getDate()}</b><span>${DAYS[u.t.getDay()]}</span></div>`;
      if (u.kind === 'pass') {
        const ex = u.s.session_exercises.map(e => e.title).join(', ');
        return `<div class="item link" data-go="#/pass/${u.s.id}/redigera">${when}<div class="grow"><b>Planerat pass</b>
          <div class="sub">${fmtTime(u.s.date)}${ex ? ' · ' + esc(ex) : ''}</div></div><span class="chev">›</span></div>`;
      }
      const g = state.groups.find(x => x.id === u.e.group_id); const me = u.e.event_signups.find(x => x.user_id === state.user.id);
      return `<div class="item link" data-go="#/grupper/${u.e.group_id}?flik=traffar">${when}<div class="grow"><b>${discIcon(u.e.discipline_id)} ${esc(u.e.title)}</b>
        <div class="sub">${fmtTime(u.e.starts_at)} · ${esc(g?.name || '')}${u.e.place ? ' · ' + esc(u.e.place) : ''}</div></div>
        <span class="pill ${me?.status === 'kommer' ? 'green' : 'orange'}">${me ? { kommer: 'Kommer', kanske: 'Kanske', kommer_inte: 'Nej' }[me.status] : 'Svara'}</span></div>`;
    }).join('')}</div>` : ''}
    <div class="quick mini">
      <a href="#/hundar/${d.id}?flik=niva"><span>📈</span>Nivåer</a>
      <a href="#/hundar/${d.id}?flik=mal"><span>🎯</span>Mål</a>
      <a href="#/hundar/${d.id}?flik=bilder"><span>📷</span>Bilder</a>
      <a href="#/vagg"><span>📌</span>Planket</a>
    </div>
    <div class="card daytip"><div class="small muted">💡 Dagens tips</div><div class="tiptext">${TIPS[Math.floor(Date.now() / 864e5) % TIPS.length]}</div></div>
    <h2>Senaste passen</h2>
    ${recent.data?.length ? `<div class="list">${recent.data.slice(0, 2).map(s => sessionCard(s)).join('')}</div><a class="linkbtn" href="#/pass">Visa alla pass ›</a>`
      : `<div class="card center"><div style="font-size:34px">🐾</div><b>Inga pass ännu</b><div class="small muted">Tryck på Träna ${esc(d.name)} nu när ni kör, så hamnar passet här.</div></div>`}
    <div id="pushask"></div>
    ${installCard()}
    <div class="footlinks"><a href="#/hjalp">❓ Hjälp</a><a href="#/aterkoppling">💬 Fel och förslag</a></div>`;
  $$('[data-dog]', app).forEach(b => b.onclick = () => { setActiveDog(b.dataset.dog); viewHome(app); });
  rosetteCount(d.id).then(n => { const el = $('#rosc', app); if (el && n) { el.textContent = `🏵️ ${n} ${n === 1 ? 'rosett' : 'rosetter'}`; el.hidden = false; } });
  if (!cacheGet('pushAsked')) pushState().then(st => { const el = $('#pushask', app); if (!el || st !== 'av') return;
    el.innerHTML = `<div class="card"><b>🔔 Vill du få notiser?</b><div class="small" style="margin:4px 0 10px">Till exempel när någon skriver till dig eller när det finns en ny träff.</div>
      <div class="btns" style="margin:0"><button class="btn" id="pa1">Ja, slå på</button><button class="btn secondary" id="pa2">Inte nu</button></div></div>`;
    $('#pa1', el).onclick = async () => { cacheSet('pushAsked', 1); await enablePush(); el.innerHTML = ''; };
    $('#pa2', el).onclick = () => { cacheSet('pushAsked', 1); el.innerHTML = ''; }; });
  if (d.disciplines?.length) buildSuggestions(d).then(sg => { const el = $('#forslag', app); if (el) { el.innerHTML = suggestionsHtml(d, sg); $$('[data-ov]', el).forEach(r => r.onclick = () => openGuide(r.dataset.ov)); } }).catch(e => console.warn(e));
  $$('.list [data-id]', app).forEach(c => c.onclick = () => openSession(c));
  $$('[data-go]', app).forEach(c => c.onclick = () => { location.hash = c.dataset.go; }); bindInstallCard(app);
  $$('[data-ovg]', app).forEach(c => c.onclick = () => openGuide(c.dataset.ovg));
}

// ============ uppgifter: hundar och jag ============
function viewDetails(app) {
  setTitle('Uppgifter');
  const arch = state.dogs.filter(d => d.archived && !d.honor), hof = honored();
  const p = state.profile || {};
  app.innerHTML = `
    <h2 style="margin-top:4px">Mina hundar</h2>
    <div class="dogs">${activeDogs().map(dogTile).join('')}<div class="dogtile add" data-new><span class="plus">＋</span><b>Ny hund</b></div></div>
    ${hof.length ? `<a class="hallentry" href="#/hall"><span>🏆</span><div class="grow"><b>Hall of Fame</b><div class="sub">${hof.map(d => esc(d.name)).join(', ')}</div></div><span class="chev">›</span></a>` : ''}
    ${arch.length ? `<details class="box"><summary>Arkiverade hundar (${arch.length})</summary><div class="dogs" style="margin-top:8px">${arch.map(dogTile).join('')}</div></details>` : ''}
    <h2>Om mig</h2>
    <div class="list"><div class="item link" id="me">${personAvatar(p, 48)}<div class="grow"><b>${esc(p.display_name || '')}</b>
      <div class="sub">${esc(state.user.email)}</div></div><span class="chev">›</span></div>
      <div class="item link" id="code"><span class="ico">🤝</span><div class="grow"><b>Min vänkod</b><div class="sub">${esc(p.friend_code || '')}</div></div><span class="chev">›</span></div></div>
    <h2>Träning</h2>
    <div class="list">
      <div class="item link" data-go="#/filer"><span class="ico">📎</span><div class="grow"><b>Papper och filer</b><div class="sub">Intyg, medlemskort, försäkring och protokoll</div></div><span class="chev">›</span></div>
      <div class="item link" data-go="#/planer"><span class="ico">🗓️</span><div class="grow"><b>Planer</b><div class="sub">Fokusövningar och pass per vecka</div></div><span class="chev">›</span></div>
      <div class="item link" data-go="#/bibliotek"><span class="ico">📚</span><div class="grow"><b>Bibliotek</b><div class="sub">Grenar, övningar och nivåer</div></div><span class="chev">›</span></div>
    </div>`;
  $$('.dogtile[data-id]', app).forEach(c => c.onclick = () => { location.hash = `#/hundar/${c.dataset.id}`; });
  $('[data-new]', app).onclick = () => { location.hash = '#/hundar/ny'; };
  $$('[data-go]', app).forEach(c => c.onclick = () => { location.hash = c.dataset.go; });
  $('#code', app).onclick = () => myCodeDialog();
  $('#me', app).onclick = () => profileDialog(() => viewDetails(app));
}

function profileDialog(done) {
  const p = state.profile || {}; let file = null;
  openModal(`<h2>Om mig</h2><form id="pf">
    <div class="photo-pick"><span id="av">${personAvatar(p, 64)}</span><label class="btn secondary small" style="margin:0;display:inline-flex">📷 ${p.photo_url ? 'Byt bild' : 'Lägg till bild'}
      <input type="file" id="ph" accept="image/*" hidden></label></div>
    <label>Namn som visas för vänner och grupper</label><input name="n" value="${esc(p.display_name || '')}" required>
    <label>Kort om dig</label><input name="bio" value="${esc(p.bio || '')}" placeholder="t.ex. Tränar viltspår och bruks i Sörmland" maxlength="140">
    <h3 style="margin-top:14px">Vad vänner får se</h3>
    <label class="check"><input type="checkbox" name="sd" ${p.show_dogs !== false ? 'checked' : ''}> Mina hundar</label>
    <label class="check"><input type="checkbox" name="sm" ${p.show_merits !== false ? 'checked' : ''}> Hundarnas meriter</label>
    <label class="check"><input type="checkbox" name="sa" ${p.show_activity !== false ? 'checked' : ''}> Hur mycket jag tränar (antal pass)</label>
    <label class="check"><input type="checkbox" name="sl" ${p.show_levels !== false ? 'checked' : ''}> Hundarnas nivåer och rosetter</label>
    <div class="small muted">Du kan också dölja detaljer för en enskild hund under Ändra hund.</div>
    <div class="small muted">Pass, spår och anteckningar syns aldrig för andra om du inte delar dem.</div>
    <div class="btns"><button class="btn">Spara</button><button type="button" class="btn secondary" id="cl">Avbryt</button></div></form>`, s => {
    $('#cl', s).onclick = closeModal;
    $('#ph', s).onchange = e => { file = e.target.files[0]; if (file) $('#av', s).innerHTML = `<img class="avatar" style="width:64px;height:64px" src="${URL.createObjectURL(file)}">`; };
    $('#pf', s).onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target);
      const row = { display_name: f.get('n').trim(), bio: f.get('bio').trim() || null, show_dogs: !!f.get('sd'), show_merits: !!f.get('sm'), show_activity: !!f.get('sa'), show_levels: !!f.get('sl') };
      const r = await sb.from('profiles').update(row).eq('id', state.user.id);
      if (r.error) return toast(friendlyError(r.error)); Object.assign(state.profile, row);
      if (file) { try { await uploadMyPhoto(file); } catch (err) { toast('Bilden kunde inte sparas: ' + friendlyError(err), 4000); } }
      closeModal(); toast('Sparat'); done && done();
    };
  });
}

// ============ inställningar (kugghjulet) ============
async function viewSettings(app) {
  setTitle('Inställningar', true);
  app.innerHTML = `
    <div class="grid2" style="margin:4px 0 6px"><a class="btn" href="#/hjalp">❓ Hjälp och manual</a><a class="btn secondary" href="#/aterkoppling">💬 Fel och förslag</a></div>
    <a class="btn secondary block" style="margin-bottom:6px" href="#/installera">📲 Installera som app</a>
    <h2>Konto</h2>
    <div class="list">
      <div class="item"><span class="ico">✉️</span><div class="grow"><b>Inloggad</b><div class="sub">${esc(state.user.email)}</div></div></div>
      <div class="item link" id="pw"><span class="ico">🔑</span><div class="grow"><b>Byt lösenord</b></div><span class="chev">›</span></div>
      <div class="item link" id="out"><span class="ico">↩️</span><div class="grow"><b>Logga ut</b></div><span class="chev">›</span></div>
    </div>
    <h2>Mina uppgifter</h2>
    <div class="list">
      <div class="item link" id="exp"><span class="ico">⬇️</span><div class="grow"><b>Ladda ner mina uppgifter</b><div class="sub">Hundar, pass, spår, meriter och meddelanden som fil</div></div><span class="chev">›</span></div>
      <div class="item link" data-go="#/integritet"><span class="ico">🔒</span><div class="grow"><b>Integritetspolicy</b><div class="sub">Vad vi sparar och dina rättigheter</div></div><span class="chev">›</span></div>
      ${cacheGet('micOK') ? '<div class="item link" id="micOff"><span class="ico">🎤</span><div class="grow"><b>Stäng av röstinmatning</b><div class="sub">Återkalla samtycket</div></div><span class="chev">›</span></div>' : ''}
      <div class="item link" id="delAcc"><span class="ico">🗑️</span><div class="grow"><b style="color:var(--bad)">Radera mitt konto</b><div class="sub">Tar bort konto, hundar, pass och spår för gott</div></div><span class="chev">›</span></div>
    </div>
    <h2>Notiser</h2><div id="nsec"><p class="muted small">Hämtar…</p></div>
    <h2>Textstorlek</h2>
    <div class="tabs" id="ts">${[['1', 'Normal'], ['1.12', 'Stor'], ['1.25', 'Extra stor']].map(([v, n]) => `<button data-z="${v}" class="${(cacheGet('zoom') || '1') === v ? 'on' : ''}">${n}</button>`).join('')}</div>
    <h2>Prata in text</h2>
    <div class="card small">${canDictate
      ? 'Tryck 🎤 i ett textfält och prata. Texten skrivs ut medan du pratar. Tryck igen för att sluta. Taligenkänningen görs av telefonens webbläsare.'
      : 'Den här webbläsaren saknar taligenkänning. Använd Chrome på Android eller Safari på iPhone, eller mikrofonen på telefonens tangentbord.'}</div>
    ${state.isAdmin ? `<h2>Inbjudningar till appen</h2><div id="inv"><p class="muted small">Hämtar…</p></div>` : ''}
    <h2>Om Nosboken</h2>
    <div class="card small">
      <p style="margin-top:0"><b>Träning och gemenskap för hundar och hundägare.</b> Logga och planera träningen, och träffa andra i vänner, grupper och på Klotterplanket.</p><p>Belöningsbaserad träning. Efter 5 försök föreslår appen nästa steg: 5 av 5 höj, 4 stanna, 3 eller färre sänk.</p>
      <p>Elhalsband och stackelhalsband är förbjudna i Sverige. Mellan 1 mars och 20 augusti ska hunden hindras från att springa lös där det finns vilt, med vissa undantag för jakt och träning.</p>
      <p class="muted" style="margin-bottom:0">Dina hundar och pass syns bara för dig och för grupper du själv delar ett pass med. Meddelanden till vänner syns bara för er två.</p>
    </div>`;
  $('#out', app).onclick = async () => { await sb.auth.signOut(); localStorage.clear(); location.hash = ''; location.reload(); };
  $('#pw', app).onclick = () => newPasswordDialog();
  $('#exp', app).onclick = exportMyData;
  notifySection($('#nsec', app), () => viewSettings(app));
  $$('#ts [data-z]', app).forEach(b => b.onclick = () => { cacheSet('zoom', b.dataset.z); applyZoom(); viewSettings(app); });
  $$('[data-go]', app).forEach(c => c.onclick = () => { location.hash = c.dataset.go; });
  const mo = $('#micOff', app); if (mo) mo.onclick = () => { cacheDel('micOK'); toast('Röstinmatning avstängd'); viewSettings(app); };
  $('#delAcc', app).onclick = async () => {
    if (!await confirmBox('Radera kontot och alla dina hundar, pass, spår och meddelanden? Det går inte att ångra.', 'Radera')) return;
    const typed = prompt('Skriv RADERA för att bekräfta');
    if ((typed || '').trim().toUpperCase() !== 'RADERA') return toast('Kontot raderades inte');
    // Ta bort bilder och filer först, sedan kontot
    const { data: files } = await sb.rpc('my_storage_paths');
    const per = {}; for (const f of files || []) (per[f.bucket] ||= []).push(f.path);
    for (const [b, paths] of Object.entries(per)) for (let i = 0; i < paths.length; i += 100) await sb.storage.from(b).remove(paths.slice(i, i + 100));
    const { error } = await sb.rpc('delete_my_account');
    if (error) return toast(friendlyError(error));
    await sb.auth.signOut(); localStorage.clear(); location.hash = ''; location.reload();
  };
  if (state.isAdmin) loadInvites($('#inv', app));
}

async function exportMyData() {
  toast('Samlar ihop dina uppgifter…');
  const me = state.user.id;
  const q = (t, f = 'owner_id') => sb.from(t).select('*').eq(f, me);
  const dogIds = state.dogs.map(d => d.id);
  const inDogs = t => dogIds.length ? sb.from(t).select('*').in('dog_id', dogIds) : { data: [] };
  const [prof, dogs, sess, ex, tracks, laid, runs, res, goals, health, prog, plans, dm, fr, gm] = await Promise.all([
    sb.from('profiles').select('*').eq('id', me), q('dogs'), q('sessions'),
    sb.from('session_exercises').select('*, sessions!inner(owner_id)').eq('sessions.owner_id', me),
    sb.from('tracks').select('*, sessions!inner(owner_id)').eq('sessions.owner_id', me),
    q('laid_tracks'), q('track_runs', 'user_id'), q('dog_results'), inDogs('goals'), inDogs('health_events'), inDogs('dog_progress'), q('plans'),
    sb.from('direct_messages').select('*').or(`sender.eq.${me},recipient.eq.${me}`), sb.from('friendships').select('*'),
    sb.from('group_messages').select('*').eq('user_id', me)]);
  const data = { exporterad: new Date().toISOString(), konto: { email: state.user.email }, profil: prof.data, hundar: dogs.data, pass: sess.data, ovningar: ex.data, passpar: tracks.data,
    lagda_spar: laid.data, spargangar: runs.data, meriter: res.data, mal: goals.data, halsa: health.data, nivaer: prog.data, planer: plans.data,
    meddelanden: dm.data, vanner: fr.data, gruppmeddelanden: gm.data };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `nosboken-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove();
}

async function loadInvites(el) {
  const { data: all } = await sb.rpc('invite_overview');
  const data = (all || []).slice(0, 50);
  const base = location.origin + location.pathname;
  const who = u => `<div class="item link small" style="padding:8px 10px" data-prof="${u.id}"><div class="grow"><b>${esc(u.name || 'Okänd')}</b><div class="sub">${esc(u.email || '')} · ${fmtDate(u.at)}</div></div><span class="chev">›</span></div>`;
  el.innerHTML = `${data.length ? `<div class="list">${data.map(i => `<div class="item" style="display:block"><div class="row"><div class="grow"><span class="code">${i.code}</span>
      <div class="sub">${i.note ? esc(i.note.replace(/^admin:/, 'Admin: ')) + ' · ' : ''}${i.uses} av ${i.max_uses} använda</div></div>
      ${i.uses >= i.max_uses ? '' : `<button class="btn small secondary" data-copy="${base}?inbjudan=${i.code}">Dela</button>`}</div>
      ${i.users.length ? `<details style="margin-top:6px"><summary class="small">👤 ${i.users.length === 1 ? 'Vem har använt den' : `Vilka ${i.users.length} har använt den`}</summary><div class="list" style="margin-top:6px">${i.users.map(who).join('')}</div></details>` : ''}</div>`).join('')}</div>` : ''}
    <form id="nf" class="card"><label style="margin-top:0">Ny inbjudan</label>
      <div class="grid2"><input name="note" placeholder="Namn eller klubb (valfritt)"><input name="max" type="number" inputmode="numeric" min="1" max="1000" value="1" placeholder="Antal personer"></div>
      <div class="small muted" style="margin:6px 0">Antal personer som kan skapa konto med samma kod. Till exempel 30 för en hel kurs.</div>
      <div class="btns" style="margin:0"><button class="btn">Skapa kod</button></div></form>`;
  $('#nf', el).onsubmit = async e => { e.preventDefault(); const f = new FormData(e.target);
    const { error } = await sb.rpc('create_app_invite', { p_note: f.get('note') || null, p_max: +f.get('max') || 1 });
    if (error) return toast(friendlyError(error)); loadInvites(el); };
  $$('[data-prof]', el).forEach(r => r.onclick = () => { location.hash = `#/profil/${r.dataset.prof}`; });
  $$('[data-copy]', el).forEach(b => b.onclick = async () => {
    const text = `Du är inbjuden till Nosboken: ${b.dataset.copy}`;
    try { if (navigator.share) await navigator.share({ title: 'Nosboken', text }); else { await navigator.clipboard.writeText(text); toast('Länken kopierad'); } } catch {}
  });
}

function newPasswordDialog() {
  openModal(`<h2>Nytt lösenord</h2><input type="password" id="np" minlength="8" placeholder="Minst 8 tecken" autocomplete="new-password">
    <div class="btns"><button class="btn" id="ok">Spara</button><button class="btn secondary" id="no">Avbryt</button></div>`, s => {
    $('#no', s).onclick = closeModal;
    $('#ok', s).onclick = async () => {
      const { error } = await sb.auth.updateUser({ password: $('#np', s).value });
      if (error) return toast(friendlyError(error)); closeModal(); toast('Lösenordet är bytt');
    };
  });
}

// ============ inloggning ============
function viewAuth(mode = 'in') {
  $('#tabbar').hidden = true; $('#gearBtn').hidden = true; setTitle('Nosboken');
  const q = new URLSearchParams(location.search);
  const code = q.get('inbjudan') || q.get('kod') || '';
  if (code && mode === 'in' && !viewAuth._shown) { viewAuth._shown = true; mode = 'ny'; }
  app.innerHTML = `<div class="auth">
    <div class="logo">🐾</div><h2 class="center" style="margin-top:.2rem">Nosboken</h2>
    <p class="center muted" style="font-size:17px">Träning och gemenskap för hundar och hundägare.</p><p class="center muted small">Logga och planera träningen, hitta träningskompisar, gå med i grupper och prata med andra som tränar samma sak.</p>
    <div class="tabs" style="justify-content:center"><button data-m="in" class="${mode === 'in' ? 'on' : ''}">Logga in</button><button data-m="ny" class="${mode === 'ny' ? 'on' : ''}">Skapa konto</button></div>
    <form id="af" class="card">
      ${mode === 'ny' ? `<label>Ditt namn</label><input name="name" required autocomplete="name">` : ''}
      <label>Mejl</label><input type="email" name="email" required autocomplete="email">
      <label>Lösenord</label><input type="password" name="pw" required minlength="8" autocomplete="${mode === 'ny' ? 'new-password' : 'current-password'}">
      ${mode === 'ny' ? `<label>Inbjudningskod eller gruppkod</label><input name="code" required value="${esc(code)}" style="text-transform:uppercase" autocapitalize="characters">
        <label class="check small"><input type="checkbox" name="ok" required> Jag är minst 16 år och har läst <a href="#" id="pol">integritetspolicyn</a></label>
        <p class="small muted">Nosboken är just nu bara för inbjudna.</p>` : ''}
      <div class="btns"><button class="btn block">${mode === 'ny' ? 'Skapa konto' : 'Logga in'}</button></div>
      ${mode === 'in' ? '<button type="button" class="btn ghost small" id="forgot">Glömt lösenordet?</button>' : ''}
    </form></div>`;
  $$('.tabs button', app).forEach(b => b.onclick = () => viewAuth(b.dataset.m));
  const pol = $('#pol', app); if (pol) pol.onclick = ev => { ev.preventDefault(); openModal(`<div class="row between"><h2 style="margin:0">Integritetspolicy</h2><button class="btn ghost small" id="pc">✕</button></div>${privacyHtml()}<div class="btns"><button class="btn" id="pc2">Stäng</button></div>`, s => { $('#pc', s).onclick = closeModal; $('#pc2', s).onclick = closeModal; }); };
  const fg = $('#forgot', app);
  if (fg) fg.onclick = async () => {
    const email = $('[name=email]', app).value.trim();
    if (!email) return toast('Skriv din mejladress först');
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    toast(error ? friendlyError(error) : 'Kolla mejlen för en länk att byta lösenord', 4000);
  };
  $('#af', app).onsubmit = async e => {
    e.preventDefault(); const f = new FormData(e.target); const btn = $('button.block', app); btn.disabled = true;
    try {
      if (mode === 'ny') {
        const { data, error } = await sb.auth.signUp({ email: f.get('email').trim(), password: f.get('pw'),
          options: { data: { display_name: f.get('name').trim(), invite_code: f.get('code').trim().toUpperCase() },
            emailRedirectTo: location.origin + location.pathname } });
        if (error) throw error;
        if (!data.session) {
          app.innerHTML = `<div class="auth card"><h2>Bekräfta din mejl</h2><p>Vi har skickat en länk till ${esc(f.get('email'))}. Klicka på den, så är kontot klart.</p></div>`;
          return;
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: f.get('email').trim(), password: f.get('pw') });
        if (error) throw error;
      }
    } catch (err) { toast(friendlyError(err), 4500); btn.disabled = false; }
  };
}

// ============ start ============
async function start(session) {
  state.user = session.user;
  $('#tabbar').hidden = false; $('#gearBtn').hidden = false;
  try { await loadBase(); }
  catch (e) {
    const c = cacheGet('base');
    if (c) Object.assign(state, c); else { app.innerHTML = `<div class="empty">${esc(friendlyError(e))}</div>`; return; }
    toast('Offline: visar sparade uppgifter');
  }
  // gruppkod i länken: gå med direkt
  const q = new URLSearchParams(location.search);
  if (q.get('kod')) {
    const code = q.get('kod'); history.replaceState(null, '', location.pathname + location.hash);
    location.hash = `#/grupper?kod=${code}`;
  } else if (q.get('inbjudan')) history.replaceState(null, '', location.pathname + location.hash);
  flushQueue();
  watchMics();
  route();
  setInterval(() => { if (document.visibilityState === 'visible') refreshDots(); }, 60000);
}

let started = false;
sb.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') { setTimeout(newPasswordDialog, 300); }
  if (session && !started) { started = true; start(session); }
  if (!session && event === 'SIGNED_OUT') { started = false; state.user = null; viewAuth(); }
});
// Länk från mejl (nosboken.se/?th=...&typ=recovery|signup|email|magiclink|invite): verifiera direkt i appen
const mq = new URLSearchParams(location.search);
if (mq.get('th') && mq.get('typ')) {
  const typ = mq.get('typ'), th = mq.get('th');
  history.replaceState(null, '', location.pathname + (location.hash || '#/'));
  const { error } = await sb.auth.verifyOtp({ token_hash: th, type: typ });
  if (error) setTimeout(() => toast('Länken har gått ut eller redan använts. Be om en ny.', 5000), 500);
  else if (typ === 'recovery') setTimeout(newPasswordDialog, 600);
  else setTimeout(() => toast(typ === 'email_change' ? 'Ny mejladress bekräftad' : 'Klart, du är inloggad'), 600);
}
const { data: { session } } = await sb.auth.getSession();
if (!session) viewAuth();

// nätstatus
const net = () => { $('#netStatus').hidden = navigator.onLine; if (navigator.onLine && state.user) flushQueue(); };
window.addEventListener('online', net); window.addEventListener('offline', net); net();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

// ＋ i nedre menyn: allt man kan lägga till, på ett ställe
function openAdd() {
  const d = activeDog();
  const sp = d?.disciplines?.some(x => ['viltspar', 'bruks_spar', 'specialsok', 'igp'].includes(x));
  const rows = [
    ['✅', 'Logga ett pass', 'Ett pass ni redan har gjort', d ? `#/pass/ny?hund=${d.id}` : '#/pass/ny'],
    ['📅', 'Planera ett pass', 'Lägg in ett pass framåt i tiden', d ? `#/pass/ny?status=planerad&hund=${d.id}` : '#/pass/ny?status=planerad'],
    ...(sp ? [['👣', 'Lägg ett spår', 'Rita eller gå in spåret med GPS', '#/spar/ny']] : []),
    ...(d ? [['📷', `Bild eller film på ${esc(d.name)}`, 'Från kameran eller galleriet', 'media']] : []),
    ['📎', 'Papper eller fil', 'Intyg, försäkring, protokoll', 'fil'],
    ['📌', 'Inlägg på Klotterplanket', 'Skriv till alla i Nosboken', '#/vagg'],
    ...(d ? [] : [['🐕', 'Lägg till en hund', 'Börja här om du är ny', '#/hundar/ny']]),
  ];
  openModal(`<h2>Lägg till</h2><div class="list addlist">${rows.map(([i, t, s, go]) => `<div class="item link" data-a="${go}"><span class="ico">${i}</span>
    <div class="grow"><b>${t}</b><div class="sub">${s}</div></div><span class="chev">›</span></div>`).join('')}</div>
    <button type="button" class="btn secondary block" id="cl">Stäng</button>`, s => {
    $('#cl', s).onclick = closeModal;
    $$('[data-a]', s).forEach(r => r.onclick = async () => {
      const a = r.dataset.a;
      if (a === 'media') {
        const picked = await pickMedia(true); if (!picked.length) return;
        r.querySelector('.sub').textContent = 'Laddar upp…';
        const ok = await uploadMany(picked, { dog_id: d.id }, t => { r.querySelector('.sub').textContent = t; });
        closeModal(); if (ok) toast(ok > 1 ? `${ok} sparade` : 'Sparad');
        location.hash = `#/hundar/${d.id}?flik=bilder`; return;
      }
      if (a === 'fil') { closeModal(); addFileDialog(d ? { dog_id: d.id } : {}, () => { location.hash = d ? `#/hundar/${d.id}?flik=papper` : '#/filer'; }); return; }
      closeModal(); location.hash = a;
    });
  });
}
