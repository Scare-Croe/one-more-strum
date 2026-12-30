-- One More Strum: players, their progress, and their song files.
-- Safe to run more than once. It only creates things named "strum"; nothing else in the project is touched.
-- Every row belongs to the account that made it (owner), and row level security lets an account see only its own rows.

create table if not exists public.strum_players (
  owner      uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  id         text        not null check (id ~ '^[A-Za-z0-9_.-]{1,80}$' and id <> 'shared'),
  name       text        not null check (char_length(name) between 1 and 60),
  emoji      text        not null default '🎸' check (char_length(emoji) <= 16),
  created    bigint      not null default (extract(epoch from now()) * 1000)::bigint,   -- milliseconds, like the desktop version
  progress   jsonb       not null default '{}'::jsonb check (jsonb_typeof(progress) = 'object'),
  version    integer     not null default 0,      -- goes up by one with every save, so two devices cannot silently overwrite each other
  last_save  text,                                -- which save wrote this row, so a save that is sent twice is not counted twice
  deleted_at timestamptz,                         -- a removed player is hidden, not erased, until somebody presses "Delete for good"
  primary key (owner, id)
);

create table if not exists public.strum_files (
  owner  uuid    not null default auth.uid() references auth.users(id) on delete cascade,
  player text    not null check (player ~ '^[A-Za-z0-9_.-]{1,80}$'),   -- a player's id, or 'shared' for a file every player can use
  id     text    not null check (id ~ '^[A-Za-z0-9_.-]{1,80}$'),
  name   text    not null check (char_length(name) <= 300),
  type   text    not null default '' check (char_length(type) <= 120),
  buf    boolean not null default false,
  size   bigint  not null default 0,
  path   text    not null,                                             -- where the file itself is in the private storage bucket
  primary key (owner, player, id)
);

alter table public.strum_players enable row level security;
alter table public.strum_files   enable row level security;

-- people who are not signed in get nothing at all
revoke all on public.strum_players, public.strum_files from anon, authenticated;
grant select, insert, update, delete on public.strum_players, public.strum_files to authenticated;

drop policy if exists "strum own players" on public.strum_players;
create policy "strum own players" on public.strum_players for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

drop policy if exists "strum own files" on public.strum_files;
create policy "strum own files" on public.strum_files for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

-- the song files and tab files themselves: a private bucket, each account in its own folder
insert into storage.buckets (id, name, public, file_size_limit)
  values ('strum-files', 'strum-files', false, 52428800)
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "strum read own files" on storage.objects;
create policy "strum read own files" on storage.objects for select to authenticated
  using (bucket_id = 'strum-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "strum add own files" on storage.objects;
create policy "strum add own files" on storage.objects for insert to authenticated
  with check (bucket_id = 'strum-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "strum delete own files" on storage.objects;
create policy "strum delete own files" on storage.objects for delete to authenticated
  using (bucket_id = 'strum-files' and (storage.foldername(name))[1] = (select auth.uid())::text);
