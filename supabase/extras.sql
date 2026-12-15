-- Run after schema.sql: WhatsApp wording, AI daily limit, backups and restore.

-- 1) principal's WhatsApp wording, shared across his devices and given to the AI helper
create or replace function public.portal_wa_set(p_code text, p_text text) returns boolean language plpgsql security definer set search_path = public, extensions as $f$
declare w record;
begin select * into w from portal_who(p_code); if w.o_role is null or w.o_role not in ('principal','raid') or length(p_text) > 600 then return false; end if;
insert into portal_cfg(k,v) values ('wa_tpl', p_text) on conflict (k) do update set v = excluded.v; return true; end $f$;
grant execute on function public.portal_wa_set(text,text) to anon, authenticated;

create or replace function public.portal_login(p_code text) returns jsonb language plpgsql security definer set search_path = public, extensions as $f$
declare w record;
begin select * into w from portal_who(p_code); if w.o_role is null then perform pg_sleep(1); return null; end if;
return jsonb_build_object('role',w.o_role,'name',w.o_name,'data',portal_data_for(w.o_role,w.o_name),'duties',portal_duties(p_code),
  'state',case when w.o_role='raid' then (select data from portal_private where id=2) when w.o_role in ('teacher','principal') then portal_view((select data from portal_private where id=2),true) end,
  'wa',case when w.o_role in ('principal','raid') then (select v from portal_cfg where k='wa_tpl') end); end $f$;

-- 2) AI helper: requests per day, counted only (no text is stored). Called by the edge function with the service role.
create table if not exists public.portal_ai_log (day date primary key, n int not null default 0);
alter table public.portal_ai_log enable row level security;
create or replace function public.portal_ai_tick(p_limit int) returns boolean language plpgsql security definer set search_path = public as $f$
declare c int; d date := (now() at time zone 'Asia/Riyadh')::date;
begin insert into portal_ai_log(day,n) values (d,1) on conflict (day) do update set n = portal_ai_log.n + 1 returning n into c; return c <= p_limit; end $f$;
revoke all on function public.portal_ai_tick(int) from public, anon, authenticated;

-- 3) backups of the full state: the previous version is kept on every save. Keeps the last 30 saves plus one a day for 90 days.
create table if not exists public.portal_backup (id bigserial primary key, at timestamptz not null default now(), rev int, data jsonb not null);
alter table public.portal_backup enable row level security;
create or replace function public.portal_keep(p_data jsonb, p_rev int) returns void language plpgsql security definer set search_path = public as $f$
begin if p_data is null or not (p_data ? 'reg') then return; end if;
insert into portal_backup(rev,data) values (p_rev,p_data);
delete from portal_backup b where b.id not in (select id from portal_backup order by id desc limit 30)
  and b.id not in (select distinct on ((at at time zone 'Asia/Riyadh')::date) id from portal_backup where at > now() - interval '90 days' order by (at at time zone 'Asia/Riyadh')::date, id desc); end $f$;
revoke all on function public.portal_keep(jsonb,int) from public, anon, authenticated;
create or replace function public.portal_save(p_pass text, p_data jsonb) returns boolean language plpgsql security definer set search_path = public, extensions as $f$
declare cur jsonb; r int;
begin if octet_length(p_data::text) > 400000 then return false; end if;
  if (select o_role from portal_who(p_pass)) is distinct from 'raid' then perform pg_sleep(1); return false; end if;
  select data into cur from portal_private where id = 2 for update; r := coalesce((cur->>'rev')::int, 0);
  if coalesce((p_data->>'rev')::int, 0) <> r then return null; end if;
  perform portal_keep(cur, r);
  update portal_private set data = p_data || jsonb_build_object('rev', r + 1) where id = 2;
  update portal_state set data = portal_view(p_data, false), updated_at = now() where id = 1; return true; end $f$;
create or replace function public.portal_backups(p_code text) returns jsonb language plpgsql security definer set search_path = public, extensions as $f$
begin if (select o_role from portal_who(p_code)) is distinct from 'raid' then return null; end if;
return coalesce((select jsonb_agg(jsonb_build_object('id',id,'at',to_char(at at time zone 'Asia/Riyadh','YYYY-MM-DD HH24:MI'),'rev',rev,
  'acts',jsonb_array_length(case when jsonb_typeof(data->'acts')='array' then data->'acts' else '[]'::jsonb end),
  'progs',(select count(*) from jsonb_each(coalesce(data->'reg','{}'::jsonb)) g, jsonb_each(g.value) p)) order by id desc) from portal_backup),'[]'::jsonb); end $f$;
-- restoring keeps the current state as a backup first, so a restore can itself be undone; rev moves forward so open devices cannot overwrite it
create or replace function public.portal_restore(p_code text, p_id bigint) returns jsonb language plpgsql security definer set search_path = public, extensions as $f$
declare cur jsonb; old jsonb; r int; nw jsonb;
begin if (select o_role from portal_who(p_code)) is distinct from 'raid' then return null; end if;
  select data into old from portal_backup where id = p_id; if old is null then return null; end if;
  select data into cur from portal_private where id = 2 for update; r := coalesce((cur->>'rev')::int, 0);
  perform portal_keep(cur, r); nw := (old - 'rev') || jsonb_build_object('rev', r + 1);
  update portal_private set data = nw where id = 2; update portal_state set data = portal_view(nw, false), updated_at = now() where id = 1; return nw; end $f$;
grant execute on function public.portal_backups(text), public.portal_restore(text,bigint) to anon, authenticated;

-- 4) (12 Nov 2026) visitors see the report details of published activities; the supervisor's name and photo ids stay private
create or replace function public.portal_view(d jsonb, p_all boolean) returns jsonb language sql immutable as $f$
select (d - 'rev') || jsonb_build_object('acts', coalesce((select jsonb_agg(case when p_all then a else (a - 'rep') || case when jsonb_typeof(a->'rep')='object' then jsonb_build_object('rep', (a->'rep') - 'sup' - 'ph' - 'hide' - 'up') else '{}'::jsonb end end order by i)
  from jsonb_array_elements(case when jsonb_typeof(d->'acts')='array' then d->'acts' else '[]'::jsonb end) with ordinality x(a,i) where p_all or a->>'pub' = '1'), '[]'::jsonb)) $f$;
update public.portal_state s set data = portal_view(p.data, false) from public.portal_private p where s.id=1 and p.id=2 and p.data ? 'reg';
