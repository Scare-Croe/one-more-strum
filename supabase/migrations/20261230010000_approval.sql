-- One More Strum: anybody may ask to join, nobody gets in until the administrator says yes.
-- Safe to run more than once. Run it after the first migration, then run tests/privacy_check.sql.
-- The lock is here in the database, not in the web page: an account that is not approved cannot read or save anything.

create table if not exists public.strum_members (
  user_id    uuid        primary key references auth.users(id) on delete cascade,
  email      text        not null default '',
  name       text        not null default '' check (char_length(name) <= 40),
  status     text        not null default 'waiting' check (status in ('waiting','approved','declined')),
  admin      boolean     not null default false,
  asked_at   timestamptz not null default now(),
  decided_at timestamptz,
  check (not admin or status = 'approved')
);
alter table public.strum_members enable row level security;

-- is the person asking approved / the administrator? (these run with the owner's rights so the rules below can use them)
create or replace function public.strum_ok() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.strum_members where user_id = (select auth.uid()) and status = 'approved') $$;
create or replace function public.strum_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.strum_members where user_id = (select auth.uid()) and admin) $$;

-- people can read their own line, the administrator can read all of them. Nobody can write here directly, not even the administrator.
revoke all on public.strum_members from anon, authenticated;
grant select on public.strum_members to authenticated;
drop policy if exists "strum see members" on public.strum_members;
create policy "strum see members" on public.strum_members for select to authenticated
  using (user_id = (select auth.uid()) or (select public.strum_admin()));

-- every new account starts on the waiting list. At most 50 can wait at once, so the list cannot be flooded.
create or replace function public.strum_new_account() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    update public.strum_members set email = coalesce(new.email, '') where user_id = new.id;
    return new;
  end if;
  if (select count(*) from public.strum_members where status = 'waiting') >= 50 then
    raise exception 'the waiting list is full';
  end if;
  insert into public.strum_members (user_id, email, name)
    values (new.id, coalesce(new.email, ''), left(btrim(coalesce(new.raw_user_meta_data ->> 'name', '')), 40))
    on conflict (user_id) do nothing;
  return new;
end $$;
drop trigger if exists strum_new_account on auth.users;
create trigger strum_new_account after insert on auth.users for each row execute function public.strum_new_account();
drop trigger if exists strum_new_email on auth.users;
create trigger strum_new_email after update of email on auth.users for each row
  when (old.email is distinct from new.email) execute function public.strum_new_account();

-- accounts that were made before this existed
insert into public.strum_members (user_id, email) select id, coalesce(email, '') from auth.users on conflict (user_id) do nothing;

-- the only way to change somebody's place on the list. An administrator can never be changed from here.
create or replace function public.strum_decide(who uuid, what text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.strum_admin() then raise exception 'only the administrator can do this' using errcode = '42501'; end if;
  if exists (select 1 from public.strum_members where user_id = who and admin) then raise exception 'the administrator cannot be changed here' using errcode = '42501'; end if;
  if what in ('approved', 'declined') then
    update public.strum_members set status = what, decided_at = now() where user_id = who;
  elsif what = 'delete' then      -- only a declined account that never kept anything; the others stay, so no practice is ever erased by one press
    if exists (select 1 from public.strum_players where owner = who) or exists (select 1 from public.strum_files where owner = who)
      then raise exception 'this account has saved practice' using errcode = '23503'; end if;
    delete from auth.users u where u.id = who and exists (select 1 from public.strum_members m where m.user_id = who and m.status = 'declined');
  else
    raise exception 'unknown decision' using errcode = '22023';
  end if;
end $$;

revoke all on function public.strum_ok(), public.strum_admin(), public.strum_new_account(), public.strum_decide(uuid, text) from public, anon, authenticated;
grant execute on function public.strum_ok(), public.strum_admin(), public.strum_decide(uuid, text) to authenticated;

-- the same five rules as before, now also asking "is this account approved?"
drop policy if exists "strum own players" on public.strum_players;
create policy "strum own players" on public.strum_players for all to authenticated
  using (owner = (select auth.uid()) and (select public.strum_ok())) with check (owner = (select auth.uid()) and (select public.strum_ok()));
drop policy if exists "strum own files" on public.strum_files;
create policy "strum own files" on public.strum_files for all to authenticated
  using (owner = (select auth.uid()) and (select public.strum_ok())) with check (owner = (select auth.uid()) and (select public.strum_ok()));
drop policy if exists "strum read own files" on storage.objects;
create policy "strum read own files" on storage.objects for select to authenticated
  using (bucket_id = 'strum-files' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.strum_ok()));
drop policy if exists "strum add own files" on storage.objects;
create policy "strum add own files" on storage.objects for insert to authenticated
  with check (bucket_id = 'strum-files' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.strum_ok()));
drop policy if exists "strum delete own files" on storage.objects;
create policy "strum delete own files" on storage.objects for delete to authenticated
  using (bucket_id = 'strum-files' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.strum_ok()));

notify pgrst, 'reload schema';
