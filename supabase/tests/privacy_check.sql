-- Proves, on the real database, that one account can never read or change another account's players or files,
-- and that an account nobody has approved cannot do anything at all.
-- Run it after the migration (SQL Editor, or through a connected assistant). It makes three pretend accounts inside a transaction
-- and rolls everything back at the end, so nothing is left behind. No passwords are involved.
-- Good result: "privacy check passed". Anything else is an error that names what failed.
begin;

do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  boss uuid := gen_random_uuid();
  n int;
  blocked boolean;
begin
  insert into auth.users (id, email, raw_user_meta_data) values (a, a || '@strum.invalid', '{"name":"Pretend A","admin":true,"status":"approved"}'), (b, b || '@strum.invalid', null), (boss, boss || '@strum.invalid', null);
  select count(*) into n from public.strum_members where user_id in (a, b, boss) and status = 'waiting' and not admin;
  if n <> 3 then raise exception 'new accounts should all be waiting, % are', n; end if;
  update public.strum_members set admin = true, status = 'approved' where user_id = boss;

  -- A is still waiting: nothing works, and A cannot let themselves in
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select count(*) into n from public.strum_members; if n <> 1 then raise exception 'A should only see their own request, saw %', n; end if;
  blocked := false;
  begin insert into public.strum_players (id, name) values ('ptest', 'A'); exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'a waiting account can save players'; end if;
  blocked := false;
  begin insert into public.strum_files (player, id, name, path) values ('ptest', 'song', 'x', 'x'); exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'a waiting account can save file records'; end if;
  blocked := false;
  begin insert into storage.objects (bucket_id, name) values ('strum-files', a || '/early'); exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'a waiting account can store files'; end if;
  blocked := false;
  begin update public.strum_members set status = 'approved', admin = true; exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'a waiting account can approve itself'; end if;
  blocked := false;
  begin insert into public.strum_members (user_id, status) values (gen_random_uuid(), 'approved'); exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'an account can write to the list'; end if;
  blocked := false;
  begin perform public.strum_decide(a, 'approved'); exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'a waiting account can use the approve button'; end if;

  -- the administrator sees everybody and lets A and B in
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  select count(*) into n from public.strum_members where user_id in (a, b, boss); if n <> 3 then raise exception 'the administrator should see all 3, saw %', n; end if;
  perform public.strum_decide(a, 'approved'); perform public.strum_decide(b, 'approved');
  blocked := false;
  begin perform public.strum_decide(boss, 'declined'); exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'the administrator can lock themselves out'; end if;

  -- account A makes a player, a file record and a stored file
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

  -- being approved does not make B an administrator
  select count(*) into n from public.strum_members; if n <> 1 then raise exception 'B can see the list of people'; end if;
  blocked := false;
  begin perform public.strum_decide(a, 'declined'); exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'B can turn A away'; end if;

  -- the administrator cannot see anybody's practice, and can turn A off again without losing it
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  select count(*) into n from public.strum_players where owner = a; if n <> 0 then raise exception 'the administrator can see A''s players'; end if;
  perform public.strum_decide(a, 'declined');
  blocked := false;
  begin perform public.strum_decide(a, 'delete'); exception when foreign_key_violation then blocked := true; end;
  if not blocked then raise exception 'an account with saved practice can be deleted'; end if;
  perform public.strum_decide(b, 'declined'); perform public.strum_decide(b, 'delete');
  select count(*) into n from public.strum_members where user_id = b; if n <> 0 then raise exception 'an empty declined account was not deleted'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select count(*) into n from public.strum_players; if n <> 0 then raise exception 'A was turned off but can still read'; end if;
  update public.strum_players set version = 9; get diagnostics n = row_count; if n <> 0 then raise exception 'A was turned off but can still save'; end if;
  select count(*) into n from storage.objects where bucket_id = 'strum-files'; if n <> 0 then raise exception 'A was turned off but can still open files'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', boss, 'role', 'authenticated')::text, true);
  perform public.strum_decide(a, 'approved');
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select count(*) into n from public.strum_players where version = 1; if n <> 1 then raise exception 'A came back but the practice is gone'; end if;

  -- somebody who is not signed in gets nothing
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  blocked := false;
  begin select count(*) into n from public.strum_players; exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'a signed-out visitor can query players'; end if;
  blocked := false;
  begin select count(*) into n from public.strum_members; exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'a signed-out visitor can see the list of people'; end if;
  blocked := false;
  begin perform public.strum_decide(a, 'approved'); exception when insufficient_privilege then blocked := true; end;
  if not blocked then raise exception 'a signed-out visitor can approve people'; end if;
  select count(*) into n from storage.objects where bucket_id = 'strum-files'; if n <> 0 then raise exception 'a signed-out visitor can see stored files'; end if;
end $$;

rollback;
select 'privacy check passed' as result;
