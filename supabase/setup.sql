-- git.mate storage on Supabase (free plan). Run ONCE: Supabase > SQL Editor > New query > paste all > Run.
-- Safe to run again: it never deletes data.
-- It is a small key-value store with the few Redis commands the dashboard (lib/kv.ts) and gitmate.site use.
-- Only the server's secret key can use it: RLS is on without policies, and anon/authenticated have no rights.

create sequence if not exists public.kv_ver;
create table if not exists public.kv (k text primary key, v text not null, ver bigint not null default nextval('public.kv_ver'), exp timestamptz);
create table if not exists public.kv_hash (k text not null, f text not null, v text not null, primary key (k, f));
create table if not exists public.kv_set (k text not null, m text not null, primary key (k, m));
create table if not exists public.kv_list (id bigint generated always as identity primary key, k text not null, v text not null);
create index if not exists kv_list_k on public.kv_list (k, id desc);

alter table public.kv enable row level security;
alter table public.kv_hash enable row level security;
alter table public.kv_set enable row level security;
alter table public.kv_list enable row level security;

create or replace function public.kv_run(c jsonb) returns jsonb
language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  op text := c->>'op';
  kk text := c->>'k';
  ttl timestamptz := case when c ? 'ex' then now() + make_interval(secs => (c->>'ex')::float8) end;
  r record; n bigint; e jsonb; x jsonb;
begin
  case op
  when 'get' then
    select v, ver into r from kv where k = kk and (exp is null or exp > now());
    if not found then return null; end if;
    -- the caller already holds this version: send nothing back (saves egress)
    if (c->>'ver')::bigint = r.ver then return '{"same":true}'; end if;
    return jsonb_build_object('v', r.v, 'ver', r.ver);
  when 'set' then
    if coalesce((c->>'nx')::boolean, false) then
      insert into kv as t (k, v, exp) values (kk, c->>'v', ttl)
        on conflict (k) do update set v = excluded.v, exp = excluded.exp, ver = nextval('kv_ver') where t.exp <= now();
    else
      insert into kv (k, v, exp) values (kk, c->>'v', ttl)
        on conflict (k) do update set v = excluded.v, exp = excluded.exp, ver = nextval('kv_ver');
    end if;
    get diagnostics n = row_count;
    -- now and then: drop expired locks and counters
    if random() < 0.01 then delete from kv where exp < now() - interval '1 hour'; end if;
    return to_jsonb(n > 0);
  when 'incr' then
    insert into kv as t (k, v) values (kk, '1')
      on conflict (k) do update set
        v = case when t.exp <= now() then '1' else (t.v::bigint + 1)::text end,
        exp = case when t.exp <= now() then null else t.exp end, ver = nextval('kv_ver')
      returning v::bigint into n;
    return to_jsonb(n);
  when 'expire' then
    update kv set exp = ttl where k = kk; get diagnostics n = row_count; return to_jsonb(n);
  when 'del' then
    delete from kv where k = kk; delete from kv_hash where k = kk; delete from kv_set where k = kk; delete from kv_list where k = kk;
    return 'null';
  when 'lpush' then
    insert into kv_list (k, v) values (kk, c->>'v'); return 'null';
  when 'ltrim' then -- keep the newest n
    delete from kv_list where k = kk and id <= (select id from kv_list where k = kk order by id desc offset (c->>'n')::int limit 1);
    return 'null';
  when 'lrange' then -- newest first
    return coalesce((select jsonb_agg(v order by id desc) from (select id, v from kv_list where k = kk order by id desc limit (c->>'n')::int) q), '[]');
  when 'sadd' then
    insert into kv_set (k, m) values (kk, c->>'m') on conflict do nothing; get diagnostics n = row_count; return to_jsonb(n);
  when 'srem' then
    delete from kv_set where k = kk and m = c->>'m'; get diagnostics n = row_count; return to_jsonb(n);
  when 'smismember' then
    return coalesce((select jsonb_agg(case when s.m is null then 0 else 1 end order by a.i)
      from jsonb_array_elements_text(c->'ms') with ordinality a(m, i) left join kv_set s on s.k = kk and s.m = a.m), '[]');
  when 'hgetall' then
    return (select jsonb_object_agg(f, v) from kv_hash where k = kk);
  when 'hget' then
    return (select to_jsonb(v) from kv_hash where k = kk and f = c->>'f');
  when 'hset' then
    insert into kv_hash (k, f, v) select kk, t.key, t.value from jsonb_each_text(c->'o') t
      on conflict (k, f) do update set v = excluded.v;
    return 'null';
  when 'hsetnx' then
    insert into kv_hash (k, f, v) values (kk, c->>'f', c->>'v') on conflict do nothing; get diagnostics n = row_count; return to_jsonb(n);
  when 'hdel' then
    delete from kv_hash where k = kk and f = c->>'f'; get diagnostics n = row_count; return to_jsonb(n);
  when 'hlen' then
    return (select to_jsonb(count(*)) from kv_hash where k = kk);

  -- one-time copy from the old database (lib/migrate.ts). Refused once the copy is finished.
  when 'wipe', 'import' then
    if exists (select 1 from kv where k = '_ready') then raise exception 'already in use: import refused'; end if;
    if op = 'wipe' then
      delete from kv where true; delete from kv_hash where true; delete from kv_set where true; delete from kv_list where true;
      return 'null';
    end if;
    for e in select * from jsonb_array_elements(c->'items') loop
      case e->>'t'
      when 'string' then insert into kv (k, v, exp) values (e->>'k', e->>'v', to_timestamp((e->>'exp')::float8 / 1000));
      when 'hash' then insert into kv_hash (k, f, v) select e->>'k', t.key, t.value from jsonb_each_text(e->'v') t;
      when 'set' then insert into kv_set (k, m) select e->>'k', t from jsonb_array_elements_text(e->'v') t;
      when 'list' then -- newest first in, so the last one is inserted first
        for x in select t.value from jsonb_array_elements(e->'v') with ordinality t(value, i) order by i desc loop
          insert into kv_list (k, v) values (e->>'k', x #>> '{}');
        end loop;
      else raise exception 'unknown type %', e->>'t';
      end case;
    end loop;
    return 'null';
  when 'dump' then -- read back for the check after the copy
    return (select jsonb_agg(jsonb_build_object('k', q.k, 'v', case q.t
        when 'string' then (select to_jsonb(v) from kv where k = q.k)
        when 'hash' then (select jsonb_object_agg(f, v) from kv_hash where k = q.k)
        when 'set' then (select jsonb_agg(m) from kv_set where k = q.k)
        when 'list' then (select jsonb_agg(v order by id desc) from kv_list where k = q.k) end))
      from jsonb_to_recordset(c->'keys') q(k text, t text));
  when 'ready' then
    insert into kv (k, v) values ('_ready', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')) on conflict do nothing;
    return 'null';
  else raise exception 'unknown op %', op;
  end case;
end $$;

revoke all on public.kv, public.kv_hash, public.kv_set, public.kv_list from public, anon, authenticated;
revoke all on sequence public.kv_ver from public, anon, authenticated;
revoke all on function public.kv_run(jsonb) from public, anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on public.kv, public.kv_hash, public.kv_set, public.kv_list to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function public.kv_run(jsonb) to service_role;
notify pgrst, 'reload schema';
