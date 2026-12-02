-- Hundloggen: databasschema
-- Kör i ett tomt Supabaseprojekt.

-- =========================================================
-- Grund: profiler, administratörer, inbjudningar
-- =========================================================

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now()
);

create table public.app_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.invites (
  code text primary key,
  created_by uuid references auth.users(id) on delete set null,
  note text,
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- =========================================================
-- Hundar och bibliotek
-- =========================================================

create table public.dogs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  breed text,
  birth_date date,
  sex text check (sex in ('hane','tik')),
  weight_kg numeric(5,1),
  chip text,
  rewards text,          -- belöningshierarki, fri text
  mentality text,        -- MH eller BPH, fri text
  notes text,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.dogs(owner_id);

create table public.disciplines (
  id text primary key,
  name text not null,
  category text not null,      -- vardag, sport, bruks, jakt, ovrigt
  organisation text,
  classes jsonb not null default '[]'::jsonb,
  has_track boolean not null default false,
  sort int not null default 100
);

create table public.behaviors (
  id uuid primary key default gen_random_uuid(),
  discipline_id text not null references public.disciplines(id),
  owner_id uuid references auth.users(id) on delete cascade,   -- null = gemensamt bibliotek
  name text not null,
  description text,
  technique text,
  levels jsonb not null default '[]'::jsonb,   -- [{"nr":1,"text":"..."}]
  sort int not null default 100,
  created_at timestamptz not null default now()
);
create index on public.behaviors(discipline_id);
create index on public.behaviors(owner_id);

create table public.dog_progress (
  dog_id uuid not null references public.dogs(id) on delete cascade,
  behavior_id uuid not null references public.behaviors(id) on delete cascade,
  level int not null default 1 check (level >= 1),
  updated_at timestamptz not null default now(),
  primary key (dog_id, behavior_id)
);

create index on public.dog_progress(behavior_id);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  dog_id uuid not null references public.dogs(id) on delete cascade,
  title text not null,
  discipline_id text references public.disciplines(id),
  target_date date,
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.goals(dog_id);

create table public.health_events (
  id uuid primary key default gen_random_uuid(),
  dog_id uuid not null references public.dogs(id) on delete cascade,
  kind text not null,   -- vikt, skada, lop, vaccination, veterinar, ovrigt
  date date not null default current_date,
  value numeric,
  notes text,
  created_at timestamptz not null default now()
);

-- =========================================================
-- Grupper
-- =========================================================

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'medlem' check (role in ('admin','medlem')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index on public.group_members(user_id);

create table public.group_invites (
  code text primary key,
  group_id uuid not null references public.groups(id) on delete cascade,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  expires_at timestamptz not null default now() + interval '30 days',
  created_at timestamptz not null default now()
);

create table public.group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index on public.group_messages(group_id, created_at desc);

create table public.group_events (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  discipline_id text references public.disciplines(id),
  starts_at timestamptz not null,
  ends_at timestamptz,
  place text,
  description text,
  max_participants int,
  created_at timestamptz not null default now()
);
create index on public.group_events(group_id, starts_at);

create table public.event_signups (
  event_id uuid not null references public.group_events(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dog_id uuid references public.dogs(id) on delete set null,
  status text not null default 'kommer' check (status in ('kommer','kanske','kommer_inte')),
  note text,
  updated_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- =========================================================
-- Planering och pass
-- =========================================================

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dog_id uuid not null references public.dogs(id) on delete cascade,
  title text not null,
  phase text,             -- grund, uppbyggnad, tavlingsforberedelse, tavling, vila
  start_date date,
  end_date date,
  sessions_per_week int default 3,
  focus uuid[] not null default '{}',   -- beteenden i fokus
  notes text,
  created_at timestamptz not null default now()
);

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  dog_id uuid not null references public.dogs(id) on delete cascade,
  plan_id uuid references public.plans(id) on delete set null,
  group_event_id uuid references public.group_events(id) on delete set null,
  status text not null default 'genomford' check (status in ('planerad','genomford','installd')),
  date timestamptz not null default now(),
  place text,
  weather text,
  form int check (form between 1 and 5),       -- dagsform 1 dålig .. 5 toppen
  stress int check (stress between 1 and 5),   -- 1 avslappnad .. 5 stark stress
  duration_min int,
  notes text,
  created_at timestamptz not null default now()
);
create index on public.sessions(owner_id, date desc);
create index on public.sessions(dog_id, date desc);

create table public.session_exercises (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  behavior_id uuid references public.behaviors(id) on delete set null,
  title text not null,
  level int,
  trials jsonb not null default '[]'::jsonb,   -- [true,false,true,...]
  reward text,
  notes text,
  decision text check (decision in ('hoj','stanna','sank')),
  position int not null default 0
);
create index on public.session_exercises(session_id);

create table public.tracks (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  kind text not null default 'sparning',   -- bruksspar, viltspar, igp, sok, ovrigt
  laid_at timestamptz,
  started_at timestamptz,
  length_m int,
  blood_dl numeric(4,1),
  angles int,
  articles int,
  articles_found int,
  wind text,
  ground text,
  laid_path jsonb,     -- [[lat,lng],...]
  dog_path jsonb,
  result text,
  created_at timestamptz not null default now()
);
create index on public.tracks(session_id);

create table public.session_shares (
  session_id uuid not null references public.sessions(id) on delete cascade,
  group_id uuid not null references public.groups(id) on delete cascade,
  shared_at timestamptz not null default now(),
  primary key (session_id, group_id)
);
create index on public.session_shares(group_id);

-- =========================================================
-- Hjälpfunktioner (security definer, för RLS utan rekursion)
-- =========================================================

create or replace function public.is_group_member(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = gid and user_id = auth.uid());
$$;

create or replace function public.is_group_admin(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from group_members where group_id = gid and user_id = auth.uid() and role = 'admin');
$$;

create or replace function public.shares_group_with(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from group_members a join group_members b on a.group_id = b.group_id
    where a.user_id = auth.uid() and b.user_id = other);
$$;

create or replace function public.owns_dog(did uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from dogs where id = did and owner_id = auth.uid());
$$;

create or replace function public.can_read_session(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from sessions where id = sid and owner_id = auth.uid())
      or exists (select 1 from session_shares s join group_members m on m.group_id = s.group_id
                 where s.session_id = sid and m.user_id = auth.uid());
$$;

create or replace function public.owns_session(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from sessions where id = sid and owner_id = auth.uid());
$$;

create or replace function public.is_app_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_admins where user_id = auth.uid());
$$;

create or replace function public.event_group(eid uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select group_id from group_events where id = eid;
$$;

-- =========================================================
-- Registrering kräver inbjudningskod (app eller grupp)
-- =========================================================

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data->>'invite_code','')));
  v_group uuid;
  v_ok boolean := false;
begin
  if exists (select 1 from invites where code = v_code and used_by is null) then
    update invites set used_by = new.id, used_at = now() where code = v_code;
    v_ok := true;
  else
    select group_id into v_group from group_invites where code = v_code and expires_at > now();
    if v_group is not null then v_ok := true; end if;
  end if;

  if not v_ok then
    raise exception 'Ogiltig inbjudningskod';
  end if;

  insert into profiles(id, display_name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'),''), split_part(new.email,'@',1)));

  if v_group is not null then
    insert into group_members(group_id, user_id, role) values (v_group, new.id, 'medlem')
    on conflict do nothing;
  end if;
  return new;
end;
$$;

-- Kontrollen görs FÖRE insättning så att konto utan giltig kod aldrig skapas
create or replace function public.check_invite_before_signup()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data->>'invite_code','')));
begin
  if not exists (select 1 from invites where code = v_code and used_by is null)
     and not exists (select 1 from group_invites where code = v_code and expires_at > now()) then
    raise exception 'Ogiltig inbjudningskod';
  end if;
  return new;
end;
$$;

create trigger before_auth_user_created
  before insert on auth.users
  for each row execute function public.check_invite_before_signup();

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Skaparen av en grupp blir administratör
create or replace function public.handle_new_group()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into group_members(group_id, user_id, role) values (new.id, new.created_by, 'admin');
  return new;
end;
$$;
create trigger on_group_created after insert on public.groups
  for each row execute function public.handle_new_group();

-- Gå med i grupp med kod (för den som redan har konto)
create or replace function public.join_group(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_group uuid;
begin
  if auth.uid() is null then raise exception 'Inte inloggad'; end if;
  select group_id into v_group from group_invites
   where code = upper(trim(p_code)) and expires_at > now();
  if v_group is null then raise exception 'Ogiltig eller utgången gruppkod'; end if;
  insert into group_members(group_id, user_id, role) values (v_group, auth.uid(), 'medlem')
  on conflict do nothing;
  return v_group;
end;
$$;

-- Slumpkod, 8 tecken utan förväxlingsbara tecken
create or replace function public.random_code()
returns text language sql volatile set search_path = public as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random()*32)::int, 1), '')
  from generate_series(1,8);
$$;

create or replace function public.create_group_invite(p_group uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if not is_group_admin(p_group) then raise exception 'Bara gruppens administratörer kan bjuda in'; end if;
  v_code := random_code();
  insert into group_invites(code, group_id, created_by) values (v_code, p_group, auth.uid());
  return v_code;
end;
$$;

create or replace function public.create_app_invite(p_note text default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_code text;
begin
  if not is_app_admin() then raise exception 'Bara administratörer kan skapa inbjudningar'; end if;
  v_code := random_code();
  insert into invites(code, created_by, note) values (v_code, auth.uid(), p_note);
  return v_code;
end;
$$;

-- Lämna grupp; sista admin kan inte lämna om andra finns kvar
create or replace function public.leave_group(p_group uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if is_group_admin(p_group)
     and (select count(*) from group_members where group_id = p_group and role = 'admin') = 1
     and (select count(*) from group_members where group_id = p_group) > 1 then
    raise exception 'Utse en annan administratör innan du lämnar gruppen';
  end if;
  delete from group_members where group_id = p_group and user_id = auth.uid();
  if not exists (select 1 from group_members where group_id = p_group) then
    delete from groups where id = p_group;
  end if;
end;
$$;

revoke execute on function public.random_code() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.check_invite_before_signup() from public, anon, authenticated;
revoke execute on function public.handle_new_group() from public, anon, authenticated;

-- =========================================================
-- Row level security
-- =========================================================

alter table public.profiles enable row level security;
alter table public.app_admins enable row level security;
alter table public.invites enable row level security;
alter table public.dogs enable row level security;
alter table public.disciplines enable row level security;
alter table public.behaviors enable row level security;
alter table public.dog_progress enable row level security;
alter table public.goals enable row level security;
alter table public.health_events enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invites enable row level security;
alter table public.group_messages enable row level security;
alter table public.group_events enable row level security;
alter table public.event_signups enable row level security;
alter table public.plans enable row level security;
alter table public.sessions enable row level security;
alter table public.session_exercises enable row level security;
alter table public.tracks enable row level security;
alter table public.session_shares enable row level security;

-- profiler
create policy "profil läs" on public.profiles for select to authenticated
  using (id = auth.uid() or public.shares_group_with(id));
create policy "profil ändra" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- administratörer och inbjudningar
create policy "admin läs" on public.app_admins for select to authenticated using (user_id = auth.uid());
create policy "inbjudan läs" on public.invites for select to authenticated using (public.is_app_admin());
create policy "inbjudan ta bort" on public.invites for delete to authenticated using (public.is_app_admin() and used_by is null);

-- hundar: ägaren allt, gruppkamrater får läsa (namn i träffar och delade pass)
create policy "hund läs" on public.dogs for select to authenticated
  using (owner_id = auth.uid() or public.shares_group_with(owner_id));
create policy "hund ny" on public.dogs for insert to authenticated with check (owner_id = auth.uid());
create policy "hund ändra" on public.dogs for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "hund ta bort" on public.dogs for delete to authenticated using (owner_id = auth.uid());

-- bibliotek
create policy "gren läs" on public.disciplines for select to authenticated using (true);
create policy "beteende läs" on public.behaviors for select to authenticated using (owner_id is null or owner_id = auth.uid());
create policy "beteende ny" on public.behaviors for insert to authenticated with check (owner_id = auth.uid());
create policy "beteende ändra" on public.behaviors for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "beteende ta bort" on public.behaviors for delete to authenticated using (owner_id = auth.uid());

-- hundens egna data
create policy "nivå allt" on public.dog_progress for all to authenticated
  using (public.owns_dog(dog_id)) with check (public.owns_dog(dog_id));
create policy "mål allt" on public.goals for all to authenticated
  using (public.owns_dog(dog_id)) with check (public.owns_dog(dog_id));
create policy "hälsa allt" on public.health_events for all to authenticated
  using (public.owns_dog(dog_id)) with check (public.owns_dog(dog_id));

-- grupper
create policy "grupp läs" on public.groups for select to authenticated
  using (public.is_group_member(id) or created_by = auth.uid());
create policy "grupp ny" on public.groups for insert to authenticated with check (created_by = auth.uid());
create policy "grupp ändra" on public.groups for update to authenticated using (public.is_group_admin(id)) with check (public.is_group_admin(id));
create policy "grupp ta bort" on public.groups for delete to authenticated using (public.is_group_admin(id));

create policy "medlem läs" on public.group_members for select to authenticated using (public.is_group_member(group_id));
create policy "medlem roll" on public.group_members for update to authenticated
  using (public.is_group_admin(group_id)) with check (public.is_group_admin(group_id));
create policy "medlem ta bort" on public.group_members for delete to authenticated
  using (public.is_group_admin(group_id) and user_id <> auth.uid());

create policy "gruppkod läs" on public.group_invites for select to authenticated using (public.is_group_admin(group_id));
create policy "gruppkod ta bort" on public.group_invites for delete to authenticated using (public.is_group_admin(group_id));

create policy "chatt läs" on public.group_messages for select to authenticated using (public.is_group_member(group_id));
create policy "chatt skriv" on public.group_messages for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(group_id));
create policy "chatt ta bort" on public.group_messages for delete to authenticated
  using (user_id = auth.uid() or public.is_group_admin(group_id));

create policy "träff läs" on public.group_events for select to authenticated using (public.is_group_member(group_id));
create policy "träff ny" on public.group_events for insert to authenticated
  with check (created_by = auth.uid() and public.is_group_member(group_id));
create policy "träff ändra" on public.group_events for update to authenticated
  using (created_by = auth.uid() or public.is_group_admin(group_id))
  with check (public.is_group_member(group_id));
create policy "träff ta bort" on public.group_events for delete to authenticated
  using (created_by = auth.uid() or public.is_group_admin(group_id));

create policy "anmälan läs" on public.event_signups for select to authenticated
  using (public.is_group_member(public.event_group(event_id)));
create policy "anmälan ny" on public.event_signups for insert to authenticated
  with check (user_id = auth.uid() and public.is_group_member(public.event_group(event_id))
              and (dog_id is null or public.owns_dog(dog_id)));
create policy "anmälan ändra" on public.event_signups for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and (dog_id is null or public.owns_dog(dog_id)));
create policy "anmälan ta bort" on public.event_signups for delete to authenticated using (user_id = auth.uid());

-- planer och pass
create policy "plan allt" on public.plans for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid() and public.owns_dog(dog_id));

create policy "pass läs" on public.sessions for select to authenticated using (owner_id = auth.uid() or public.can_read_session(id));
create policy "pass ny" on public.sessions for insert to authenticated
  with check (owner_id = auth.uid() and public.owns_dog(dog_id)
              and (group_event_id is null or public.is_group_member(public.event_group(group_event_id))));
create policy "pass ändra" on public.sessions for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid() and public.owns_dog(dog_id));
create policy "pass ta bort" on public.sessions for delete to authenticated using (owner_id = auth.uid());

create policy "övning läs" on public.session_exercises for select to authenticated using (public.can_read_session(session_id));
create policy "övning skriv" on public.session_exercises for insert to authenticated with check (public.owns_session(session_id));
create policy "övning ändra" on public.session_exercises for update to authenticated
  using (public.owns_session(session_id)) with check (public.owns_session(session_id));
create policy "övning ta bort" on public.session_exercises for delete to authenticated using (public.owns_session(session_id));

create policy "spår läs" on public.tracks for select to authenticated using (public.can_read_session(session_id));
create policy "spår skriv" on public.tracks for insert to authenticated with check (public.owns_session(session_id));
create policy "spår ändra" on public.tracks for update to authenticated
  using (public.owns_session(session_id)) with check (public.owns_session(session_id));
create policy "spår ta bort" on public.tracks for delete to authenticated using (public.owns_session(session_id));

create policy "delning läs" on public.session_shares for select to authenticated
  using (public.owns_session(session_id) or public.is_group_member(group_id));
create policy "delning ny" on public.session_shares for insert to authenticated
  with check (public.owns_session(session_id) and public.is_group_member(group_id));
create policy "delning ta bort" on public.session_shares for delete to authenticated
  using (public.owns_session(session_id));

-- Realtid för chatt, träffar och anmälningar
alter publication supabase_realtime add table public.group_messages;
alter publication supabase_realtime add table public.group_events;
alter publication supabase_realtime add table public.event_signups;

-- Gör det möjligt att hämta namn via group_members -> profiles
alter table public.group_members
  add constraint group_members_user_profile_fk foreign key (user_id) references public.profiles(id) on delete cascade;
