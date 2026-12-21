-- Aufbau der JustCalender-Datenbank (Supabase, Projekt "JustCalender")
create extension if not exists pgcrypto with schema extensions;

create table public.families (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  name text not null default 'Familie',
  created_at timestamptz not null default now()
);
create sequence public.items_seq;
create table public.items (
  family_id uuid not null references public.families(id) on delete cascade,
  id text not null,
  kind text not null,
  u bigint not null,
  deleted boolean not null default false,
  data jsonb not null,
  seq bigint not null default nextval('public.items_seq'),
  primary key (family_id, id)
);
create index items_family_seq on public.items (family_id, seq);

-- Kein direkter Zugriff auf die Tabellen, nur über die Funktionen unten
alter table public.families enable row level security;
alter table public.items enable row level security;
revoke all on public.families, public.items from anon, authenticated;

create or replace function public.jc_create(p_name text)
returns json language plpgsql security definer set search_path = '' as $$
declare
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  b bytea; c text; i int; f uuid;
begin
  loop
    b := extensions.gen_random_bytes(12);
    c := '';
    for i in 0..11 loop c := c || substr(abc, (get_byte(b, i) % 32) + 1, 1); end loop;
    begin
      insert into public.families(code, name) values (c, left(coalesce(nullif(trim(p_name), ''), 'Familie'), 60)) returning id into f;
      exit;
    exception when unique_violation then null;
    end;
  end loop;
  return json_build_object('code', c);
end $$;

create or replace function public.jc_join(p_code text)
returns json language sql security definer set search_path = '' as $$
  select json_build_object('name', name) from public.families where code = upper(replace(p_code, '-', ''));
$$;

create or replace function public.jc_sync(p_code text, p_since bigint, p_items jsonb)
returns json language plpgsql security definer set search_path = '' as $$
declare
  f uuid; fname text; it jsonb; rows json; top bigint; cnt int;
begin
  select id, name into f, fname from public.families where code = upper(replace(p_code, '-', ''));
  if f is null then raise exception 'unbekannt' using errcode = 'P0002'; end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' or jsonb_array_length(coalesce(p_items, '[]'::jsonb)) > 500 then
    raise exception 'zu viele';
  end if;
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    if jsonb_typeof(it) <> 'object' or length(it::text) > 60000 or coalesce(it->>'id', '') = '' or length(it->>'id') > 80 then continue; end if;
    insert into public.items as t (family_id, id, kind, u, deleted, data)
    values (f, it->>'id', left(coalesce(it->>'k', ''), 20), coalesce((it->>'u')::bigint, 0), coalesce((it->>'x')::boolean, false), it)
    on conflict (family_id, id) do update
      set kind = excluded.kind, u = excluded.u, deleted = excluded.deleted, data = excluded.data, seq = nextval('public.items_seq')
      where excluded.u >= t.u;
  end loop;
  select json_agg(data order by seq), max(seq), count(*) into rows, top, cnt from (
    select data, seq from public.items where family_id = f and seq > coalesce(p_since, 0) order by seq limit 2000) s;
  return json_build_object(
    'name', fname,
    'seq', coalesce(top, (select max(seq) from public.items where family_id = f), 0),
    'more', cnt = 2000,
    'items', coalesce(rows, '[]'::json));
end $$;

create or replace function public.jc_rename(p_code text, p_name text)
returns void language sql security definer set search_path = '' as $$
  update public.families set name = left(coalesce(nullif(trim(p_name), ''), 'Familie'), 60) where code = upper(replace(p_code, '-', ''));
$$;

revoke all on function public.jc_create(text), public.jc_join(text), public.jc_sync(text, bigint, jsonb), public.jc_rename(text, text) from public;
grant execute on function public.jc_create(text), public.jc_join(text), public.jc_sync(text, bigint, jsonb), public.jc_rename(text, text) to anon, authenticated;
