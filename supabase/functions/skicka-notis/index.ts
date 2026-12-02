// Skickar pushnotiser för Nosboken. Anropas av databasens triggers och ett dagligt schema.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
let cfg: { priv: string; pub: string; hook: string } | null = null;
const URL0 = 'https://nosboken.se/';
const cut = (t: string, n = 120) => (t || '').length > n ? t.slice(0, n - 1) + '…' : (t || '');

async function name(id: string) { const { data } = await db.from('profiles').select('display_name').eq('id', id).maybeSingle(); return data?.display_name || 'Någon'; }
async function members(gid: string, except?: string) {
  const { data } = await db.from('group_members').select('user_id').eq('group_id', gid);
  return (data || []).map(r => r.user_id).filter(u => u !== except);
}
async function groupName(gid: string) { const { data } = await db.from('groups').select('name').eq('id', gid).maybeSingle(); return data?.name || 'Gruppen'; }

async function send(users: string[], kind: string, title: string, body: string, url: string, tag?: string) {
  if (!users.length) return 0;
  const { data: profs } = await db.from('profiles').select('id, notify').in('id', users);
  const allowed = new Set((profs || []).filter(p => p.notify?.[kind] !== false).map(p => p.id));
  const { data: subs } = await db.from('push_subscriptions').select('*').in('user_id', [...allowed]);
  let n = 0;
  for (const s of subs || []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title, body, url: URL0 + url, tag }), { TTL: 86400, urgency: 'normal' });
      n++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from('push_subscriptions').delete().eq('id', s.id);
      else console.log('push fel', code, String(e).slice(0, 200));
    }
  }
  return n;
}

Deno.serve(async req => {
  if (!cfg) { const { data, error } = await db.rpc('push_config'); if (error) return new Response('config', { status: 500 }); cfg = data; webpush.setVapidDetails('mailto:calle@landsbergs.se', cfg!.pub, cfg!.priv); }
  if (req.headers.get('x-hook') !== cfg!.hook) return new Response('nej', { status: 401 });
  const ev = await req.json();
  const r = ev.record || {};
  let n = 0;
  try {
    switch (ev.table) {
      case 'direct_messages':
        n = await send([r.recipient], 'meddelanden', await name(r.sender), r.body ? cut(r.body) : '📷 Skickade en bild', `#/vanner/${r.sender}`, 'dm' + r.sender); break;
      case 'group_messages': {
        const [g, who] = await Promise.all([groupName(r.group_id), name(r.user_id)]);
        n = await send(await members(r.group_id, r.user_id), 'grupper', g, `${who}: ${r.body ? cut(r.body) : '📷 Bild'}`, `#/grupper/${r.group_id}`, 'g' + r.group_id); break; }
      case 'friendships':
        if (ev.op === 'INSERT' && r.status === 'vantar') n = await send([r.addressee], 'vanner', 'Ny vänförfrågan', `${await name(r.requester)} vill bli din vän i Nosboken`, '#/vanner');
        if (ev.op === 'UPDATE' && r.status === 'van' && ev.old?.status !== 'van') n = await send([r.requester], 'vanner', 'Ni är nu vänner', `${await name(r.addressee)} godkände din vänförfrågan`, `#/profil/${r.addressee}`);
        break;
      case 'session_shares': {
        const by = r.shared_by ? await name(r.shared_by) : 'Någon';
        const { data: s } = await db.from('sessions').select('for_others, date').eq('id', r.session_id).maybeSingle();
        const what = s?.for_others ? 'har gjort ett pass åt dig' : 'har delat ett pass med dig';
        if (r.user_id) n = await send([r.user_id], 'pass', s?.for_others ? '🎁 Pass till dig' : 'Delat pass', `${by} ${what}`, `#/pass/${r.session_id}`);
        else if (r.group_id) n = await send(await members(r.group_id, r.shared_by), 'pass', await groupName(r.group_id), `${by} ${s?.for_others ? 'har gjort ett pass åt gruppen' : 'har delat ett pass'}`, `#/pass/${r.session_id}`);
        break; }
      case 'group_events': {
        const d = new Date(r.starts_at).toLocaleString('sv-SE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Stockholm' });
        n = await send(await members(r.group_id, r.created_by), 'grupper', `Ny träff: ${cut(r.title, 60)}`, `${d}${r.place ? ', ' + r.place : ''}. Svara om du kommer.`, `#/grupper/${r.group_id}?flik=traffar`); break; }
      case 'laid_track_shares': {
        const { data: t } = await db.from('laid_tracks').select('title, owner_id').eq('id', r.track_id).maybeSingle();
        const users = r.user_id ? [r.user_id] : await members(r.group_id, t?.owner_id);
        n = await send(users, 'pass', 'Delat spår', `${await name(t?.owner_id)} delade spåret ${t?.title || ''}`, `#/spar/${r.track_id}`); break; }
      case 'wall_posts': {
        if (!r.parent_id) break;
        const { data: par } = await db.from('wall_posts').select('user_id, discipline_id, channel, title, body').eq('id', r.parent_id).maybeSingle();
        if (!par) break;
        // trådstartaren och alla som redan svarat får notis, utom den som skrev
        const { data: reps } = await db.from('wall_posts').select('user_id').eq('parent_id', r.parent_id);
        const users = [...new Set([par.user_id, ...(reps || []).map(x => x.user_id)])].filter(u => u && u !== r.user_id);
        const who = r.show === 'anonym' ? 'Anonym hundägare' : await name(r.user_id);
        const topic = cut(par.title || (par.body || '').split('\n')[0] || 'en tråd', 50);
        n = await send(users, 'meddelanden', `Nytt svar: ${topic}`, `${who}: ${r.body ? cut(r.body) : '📷 Bild'}`, `#/vagg/${par.channel || par.discipline_id}/${r.parent_id}`, 'w' + r.parent_id);
        break; }
      case 'app_feedback': {
        const { data: ad } = await db.from('app_admins').select('user_id');
        const kinds: Record<string, string> = { fel: '🐞 Fel', forslag: '💡 Förslag', forbattring: '✨ Förbättring', fraga: '❓ Fråga' };
        n = await send((ad || []).map(a => a.user_id).filter(u => u !== r.user_id), 'meddelanden', `${kinds[r.kind] || 'Återkoppling'} från ${await name(r.user_id)}`, cut(r.body), '#/aterkoppling'); break; }
      case 'group_friend_invites':
        n = await send([r.user_id], 'grupper', 'Inbjudan till grupp', `${await name(r.invited_by)} bjuder in dig till ${await groupName(r.group_id)}`, '#/grupper'); break;
      case 'daily': {
        const today = new Date(); const lim = new Date(Date.now() + 14 * 864e5);
        const { data: fs } = await db.from('dog_files').select('owner_id, title, expires_on').not('expires_on', 'is', null)
          .gte('expires_on', today.toISOString().slice(0, 10)).lte('expires_on', lim.toISOString().slice(0, 10));
        for (const f of fs || []) {
          const days = Math.ceil((new Date(f.expires_on).getTime() - today.getTime()) / 864e5);
          if (days === 14 || days === 3 || days === 0) n += await send([f.owner_id], 'papper', 'Dags att förnya', `${f.title} går ut ${days === 0 ? 'i dag' : `om ${days} dagar`}`, '#/filer');
        }
        break; }
    }
  } catch (e) { console.log('fel', String(e)); }
  return new Response(JSON.stringify({ skickade: n }), { headers: { 'content-type': 'application/json' } });
});
