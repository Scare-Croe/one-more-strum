-- Makes the first account the administrator. Run it once in the SQL Editor, after creating your own account and BEFORE opening sign-ups.
-- It stops if there is more than one account, so it can never pick the wrong person.
do $$
begin
  if exists (select 1 from public.strum_members where admin) then raise exception 'there is already an administrator'; end if;
  if (select count(*) from auth.users) <> 1 then raise exception 'expected exactly 1 account, found %', (select count(*) from auth.users); end if;
  update public.strum_members set admin = true, status = 'approved', decided_at = now();
  if not found then raise exception 'that account is not on the list: run the approval migration first'; end if;
end $$;
select 'administrator set' as result, count(*) as administrators from public.strum_members where admin;
