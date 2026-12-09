-- Run once in a Supabase project SQL editor. No service-role key is used by the app.
create table if not exists public.bakugan_collection (
  owner uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null check (revision > 0 and revision <= 9007199254740991),
  payload jsonb not null check (octet_length(payload::text) <= 20000000),
  updated_at timestamptz not null default now()
);
alter table public.bakugan_collection enable row level security;
revoke all on public.bakugan_collection from anon, authenticated;
grant select on public.bakugan_collection to authenticated;
drop policy if exists own_collection on public.bakugan_collection;
create policy own_collection on public.bakugan_collection for select to authenticated using (auth.uid() = owner);
-- The function is the only write path. An atomic compare-and-swap rejects simultaneous pushes.
create or replace function public.bakugan_sync_write(expected bigint, next_payload jsonb)
returns bigint language plpgsql security definer set search_path = '' as $$
declare who uuid := auth.uid(); written bigint;
begin
  if who is null then raise exception 'Authentication required'; end if;
  if expected is null or expected < 0 or expected >= 9007199254740991 then raise exception 'Invalid revision'; end if;
  if next_payload is null or jsonb_typeof(next_payload) <> 'object' or next_payload->>'format' is distinct from 'bakugan-sync'
    or next_payload->>'version' is distinct from '1' or octet_length(next_payload::text) > 20000000 then
    raise exception 'Invalid or oversized sync payload';
  end if;
  if expected = 0 then
    insert into public.bakugan_collection(owner,revision,payload) values(who,1,next_payload)
    on conflict(owner) do nothing returning revision into written;
  else
    update public.bakugan_collection set revision=expected+1,payload=next_payload,updated_at=now()
      where owner=who and revision=expected returning revision into written;
  end if;
  if written is null then raise exception 'Remote collection changed' using errcode='40001'; end if;
  return written;
end $$;
revoke all on function public.bakugan_sync_write(bigint,jsonb) from public, anon;
grant execute on function public.bakugan_sync_write(bigint,jsonb) to authenticated;
