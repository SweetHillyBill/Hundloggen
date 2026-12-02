-- Ändringar som körts i produktion efter 001 och 002 (2026-12-02)

-- Inbjudan med anteckning "admin:..." ger administratörsrätt i appen
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_code text := upper(trim(coalesce(new.raw_user_meta_data->>'invite_code','')));
  v_group uuid;
  v_note text;
  v_ok boolean := false;
begin
  if exists (select 1 from invites where code = v_code and used_by is null) then
    update invites set used_by = new.id, used_at = now() where code = v_code returning note into v_note;
    v_ok := true;
  else
    select group_id into v_group from group_invites where code = v_code and expires_at > now();
    if v_group is not null then v_ok := true; end if;
  end if;
  if not v_ok then raise exception 'Ogiltig inbjudningskod'; end if;
  insert into profiles(id, display_name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'),''), split_part(new.email,'@',1)));
  if v_note like 'admin:%' then
    insert into app_admins(user_id) values (new.id) on conflict do nothing;
  end if;
  if v_group is not null then
    insert into group_members(group_id, user_id, role) values (v_group, new.id, 'medlem') on conflict do nothing;
  end if;
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- Funktioner bara för inloggade
do $$
declare f text;
begin
  foreach f in array array[
    'public.can_read_session(uuid)','public.create_app_invite(text)','public.create_group_invite(uuid)',
    'public.event_group(uuid)','public.is_app_admin()','public.is_group_admin(uuid)','public.is_group_member(uuid)',
    'public.join_group(text)','public.leave_group(uuid)','public.owns_dog(uuid)','public.owns_session(uuid)',
    'public.shares_group_with(uuid)']
  loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;

-- Index på främmande nycklar
create index if not exists event_signups_user_idx on public.event_signups(user_id);
create index if not exists event_signups_dog_idx on public.event_signups(dog_id);
create index if not exists plans_dog_idx on public.plans(dog_id);
create index if not exists sessions_plan_idx on public.sessions(plan_id);
create index if not exists sessions_event_idx on public.sessions(group_event_id);
create index if not exists group_messages_user_idx on public.group_messages(user_id);
create index if not exists session_exercises_behavior_idx on public.session_exercises(behavior_id);
create index if not exists groups_created_by_idx on public.groups(created_by);
create index if not exists group_events_created_by_idx on public.group_events(created_by);

-- Hundbilder (lagring) och hundens grenar
alter table public.dogs add column if not exists photo_url text;
alter table public.dogs add column if not exists disciplines text[] not null default '{}';
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hundbilder', 'hundbilder', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "hundbild ladda upp" on storage.objects for insert to authenticated
  with check (bucket_id = 'hundbilder' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "hundbild ändra" on storage.objects for update to authenticated
  using (bucket_id = 'hundbilder' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'hundbilder' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "hundbild ta bort" on storage.objects for delete to authenticated
  using (bucket_id = 'hundbilder' and (storage.foldername(name))[1] = (select auth.uid())::text);
