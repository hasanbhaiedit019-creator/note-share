create table public.notes (
  id text primary key default replace(gen_random_uuid()::text, '-', ''),
  content text not null check (char_length(content) between 1 and 2000000),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- Table ta direct keu porte/likhte parbe na, sudhu nicher duita function diye
alter table public.notes enable row level security;
revoke all on public.notes from anon, authenticated;

create function public.create_note(p_content text, p_days int)
returns text language plpgsql security definer set search_path = public as $$
declare new_id text;
begin
  if p_days is null or p_days not between 1 and 365 then
    raise exception 'days must be 1-365';
  end if;
  insert into notes (content, expires_at)
  values (p_content, now() + make_interval(days => p_days))
  returning id into new_id;
  return new_id;
end $$;

create function public.get_note(p_id text)
returns table (content text, expires_at timestamptz)
language sql security definer set search_path = public as $$
  select n.content, n.expires_at from notes n
  where n.id = p_id and n.expires_at > now();
$$;

grant execute on function public.create_note(text, int), public.get_note(text) to anon;

-- Protidin meyad-shesh note muche felbe
create extension if not exists pg_cron;
select cron.schedule('delete-expired-notes', '0 3 * * *',
  $$delete from public.notes where expires_at < now()$$);
