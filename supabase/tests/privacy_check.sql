-- Proves, on the real database, that one account can never read or change another account's players or files.
-- Run it after the migration (SQL Editor, or through a connected assistant). It makes two pretend accounts inside a transaction
-- and rolls everything back at the end, so nothing is left behind. No passwords are involved.
-- Good result: "privacy check passed". Anything else is an error that names what failed.
begin;

do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  n int;
  blocked boolean;
begin
  insert into auth.users (id, email) values (a, a || '@strum.invalid'), (b, b || '@strum.invalid');

  -- account A makes a player, a file record and a stored file
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  insert into public.strum_players (id, name, progress) values ('ptest', 'A', '{"xp":10}');
  insert into public.strum_files (player, id, name, path) values ('ptest', 'song', 'song.mp3', a || '/song');
  insert into storage.objects (bucket_id, name) values ('strum-files', a || '/song');
  select count(*) into n from public.strum_players; if n <> 1 then raise exception 'A should see exactly 1 player, saw %', n; end if;
  update public.strum_players set version = 1 where id = 'ptest' and version = 0;
  get diagnostics n = row_count; if n <> 1 then raise exception 'A could not save'; end if;
  select count(*) into n from storage.objects where bucket_id = 'strum-files'; if n <> 1 then raise exception 'A should see exactly 1 stored file, saw %', n; end if;

  -- account B must not see or touch any of it
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.strum_players; if n <> 0 then raise exception 'B can see A''s players'; end if;
  select count(*) into n from public.strum_files; if n <> 0 then raise exception 'B can see A''s file list'; end if;
  select count(*) into n from storage.objects where bucket_id = 'strum-files'; if n <> 0 then raise exception 'B can see A''s stored files'; end if;
  update public.strum_players set name = 'hacked'; get diagnostics n = row_count; if n <> 0 then raise exception 'B can change A''s players'; end if;
  delete from public.strum_players; get diagnostics n = row_count; if n <> 0 then raise exception 'B can delete A''s players'; end if;
  blocked := false;
  begin insert into public.strum_players (owner, id, name) values (a, 'pfake', 'x'); exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'B can add players to A''s account'; end if;
  blocked := false;
  begin insert into storage.objects (bucket_id, name) values ('strum-files', a || '/planted'); exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'B can put files in A''s folder'; end if;

  -- somebody who is not signed in gets nothing
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  blocked := false;
  begin select count(*) into n from public.strum_players; exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'a signed-out visitor can query players'; end if;
  select count(*) into n from storage.objects where bucket_id = 'strum-files'; if n <> 0 then raise exception 'a signed-out visitor can see stored files'; end if;
end $$;

rollback;
select 'privacy check passed' as result;
