-- Full schema. RLS is on for every table; the browser only reaches data through security definer functions.
create extension if not exists pgcrypto with schema extensions;
create table if not exists public.portal_state  (id int primary key, data jsonb not null, updated_at timestamptz not null default now()); -- الحالة العامة (قراءة للجميع)
create table if not exists public.portal_codes  (hash text primary key, role text not null, name text); -- الأدوار: teacher / staff / principal / raid
create table if not exists public.portal_private(id int primary key, data jsonb not null);           -- {schedule, plan, wait, activity}
create table if not exists public.portal_duty   (id bigserial primary key, day date not null, period int not null, absent text, cover text not null, cls text, created_at timestamptz default now());
create table if not exists public.portal_photos (id bigserial primary key, act text not null, img text not null, created_at timestamptz default now()); -- صور base64 مصغّرة
create table if not exists public.portal_subs   (endpoint text primary key, name text, sub jsonb not null); -- اشتراكات Web Push
create table if not exists public.portal_cfg    (k text primary key, v text not null);               -- vapid_priv
alter table public.portal_state enable row level security;
alter table public.portal_codes enable row level security;  alter table public.portal_private enable row level security;
alter table public.portal_duty enable row level security;   alter table public.portal_photos enable row level security;
alter table public.portal_subs enable row level security;   alter table public.portal_cfg enable row level security;
drop policy if exists portal_read on public.portal_state;
create policy portal_read on public.portal_state for select using (true);

-- الرموز: تُدخل هكذا (لا تحفظ الرموز الصريحة في المستودع)
-- insert into portal_codes(hash,role,name) values (extensions.crypt('<CODE>', extensions.gen_salt('bf',6)),'principal','مدير المدرسة');

-- حدّ المحاولات: 20 رمزًا خاطئًا من نفس العنوان خلال 10 دقائق توقف كل الدوال لذلك العنوان (كل الدوال تمر عبر portal_who)
create table if not exists public.portal_fail (ip text not null, ts timestamptz not null default now());
create index if not exists portal_fail_ip_ts on public.portal_fail(ip, ts);
alter table public.portal_fail enable row level security;
create or replace function public.portal_who(p_code text, out o_role text, out o_name text) language plpgsql security definer set search_path = public, extensions as $f$
declare hd json := nullif(current_setting('request.headers', true),'')::json;
  v_ip text := coalesce(hd->>'cf-connecting-ip', nullif(trim(split_part(hd->>'x-forwarded-for',',',1)),''), '?');
begin
  if coalesce(p_code,'') = '' then return; end if;
  if (select count(*) from portal_fail f where f.ip = v_ip and f.ts > now() - interval '10 minutes') >= 20 then raise exception 'too many attempts'; end if;
  select c.role, c.name into o_role, o_name from portal_codes c where c.hash = crypt(p_code, c.hash) limit 1;
  if o_role is null then insert into portal_fail(ip) values (v_ip); delete from portal_fail where ts < now() - interval '1 day'; end if;
end $f$;
-- الحالة الكاملة (كل الأنشطة وتقاريرها) في portal_private id=2 ولها رقم نسخة rev؛ الصف العام portal_state فيه المنشور فقط وبلا نصوص التقارير
create or replace function public.portal_view(d jsonb, p_all boolean) returns jsonb language sql immutable as $f$
select (d - 'rev') || jsonb_build_object('acts', coalesce((select jsonb_agg((a - 'rep') || case when a->'rep'->>'done' = '1' then jsonb_build_object('rep', jsonb_build_object('done',1)) else '{}'::jsonb end order by i)
  from jsonb_array_elements(case when jsonb_typeof(d->'acts')='array' then d->'acts' else '[]'::jsonb end) with ordinality x(a,i) where p_all or a->>'pub' = '1'), '[]'::jsonb)) $f$;
revoke all on function public.portal_view(jsonb,boolean) from public, anon, authenticated;
insert into public.portal_private(id,data) select 2, data from public.portal_state where id=1 on conflict (id) do nothing;
-- يعيد null إذا كانت نسخة المتصفح أقدم من المحفوظة (جهاز آخر حفظ بعدها)، حتى لا تُمسح تعديلات أحدث
create or replace function public.portal_save(p_pass text, p_data jsonb) returns boolean language plpgsql security definer set search_path = public, extensions as $f$
declare cur jsonb; r int;
begin if octet_length(p_data::text) > 400000 then return false; end if;
  if (select o_role from portal_who(p_pass)) is distinct from 'raid' then perform pg_sleep(1); return false; end if;
  select data into cur from portal_private where id = 2 for update; r := coalesce((cur->>'rev')::int, 0);
  if coalesce((p_data->>'rev')::int, 0) <> r then return null; end if;
  update portal_private set data = p_data || jsonb_build_object('rev', r + 1) where id = 2;
  update portal_state set data = portal_view(p_data, false), updated_at = now() where id = 1; return true; end $f$;
create or replace function public.portal_duties(p_code text) returns jsonb language plpgsql security definer set search_path = public, extensions as $f$
declare w record; d date := (now() at time zone 'Asia/Riyadh')::date;
begin select * into w from portal_who(p_code); if w.o_role is null then return null; end if;
return coalesce((select jsonb_agg(to_jsonb(x) order by x.day,x.period) from portal_duty x where x.day>=d and (w.o_role in ('principal','raid') or x.cover=w.o_name)),'[]'::jsonb); end $f$;
-- ما يراه كل دور من البيانات الخاصة: المعلم صفوفه فقط، المدير الجدول والانتظار، الرائد كل شيء، والرمز المشترك (staff) لا شيء
create or replace function public.portal_data_for(p_role text, p_name text) returns jsonb language sql stable security definer set search_path = public as $f$
select case p_role
 when 'raid' then d
 when 'principal' then jsonb_build_object('schedule', d->'schedule', 'wait', d->'wait')
 when 'teacher' then jsonb_build_object(
  'schedule', coalesce((select jsonb_agg(e order by i) from jsonb_array_elements(d->'schedule') with ordinality x(e,i) where e->>2 = p_name),'[]'::jsonb),
  'activity', coalesce((select jsonb_agg(e order by i) from jsonb_array_elements(d->'activity') with ordinality x(e,i) where e->>3 = p_name),'[]'::jsonb),
  'plan',     coalesce((select jsonb_agg(e order by i) from jsonb_array_elements(d->'plan') with ordinality x(e,i) where e->>7 = p_name),'[]'::jsonb),
  'wait',     coalesce((select jsonb_object_agg(t.key, t.value) from jsonb_each(d->'wait') t where t.value #>> '{}' = p_name),'{}'::jsonb))
 end from (select data d from portal_private where id=1) s $f$;
revoke all on function public.portal_data_for(text,text) from public, anon, authenticated;
create or replace function public.portal_login(p_code text) returns jsonb language plpgsql security definer set search_path = public, extensions as $f$
declare w record;
begin select * into w from portal_who(p_code); if w.o_role is null then perform pg_sleep(1); return null; end if;
return jsonb_build_object('role',w.o_role,'name',w.o_name,'data',portal_data_for(w.o_role,w.o_name),'duties',portal_duties(p_code),
  'state',case when w.o_role='raid' then (select data from portal_private where id=2) when w.o_role in ('teacher','principal') then portal_view((select data from portal_private where id=2),true) end); end $f$;
create or replace function public.portal_assign(p_code text,p_day date,p_period int,p_absent text,p_cover text,p_cls text) returns bigint language plpgsql security definer set search_path = public, extensions as $f$
declare w record; r bigint;
begin select * into w from portal_who(p_code); if w.o_role is null or w.o_role not in ('principal','raid') then return null; end if;
insert into portal_duty(day,period,absent,cover,cls) values (p_day,p_period,p_absent,p_cover,p_cls) returning id into r; return r; end $f$;
create or replace function public.portal_unassign(p_code text,p_id bigint) returns boolean language plpgsql security definer set search_path = public, extensions as $f$
declare w record;
begin select * into w from portal_who(p_code); if w.o_role is null or w.o_role not in ('principal','raid') then return false; end if;
delete from portal_duty where id=p_id; return true; end $f$;
create or replace function public.portal_private_set(p_code text,p_data jsonb) returns boolean language plpgsql security definer set search_path = public, extensions as $f$
declare w record;
begin select * into w from portal_who(p_code); if w.o_role is distinct from 'raid' then return false; end if;
update portal_private set data=p_data where id=1; return true; end $f$;
create or replace function public.portal_photo_add(p_code text,p_act text,p_img text) returns bigint language plpgsql security definer set search_path = public, extensions as $f$
declare w record; r bigint;
begin select * into w from portal_who(p_code); if w.o_role is distinct from 'raid' or length(p_img)>600000 then return null; end if;
insert into portal_photos(act,img) values (p_act,p_img) returning id into r; return r; end $f$;
create or replace function public.portal_photo_del(p_code text,p_id bigint) returns boolean language plpgsql security definer set search_path = public, extensions as $f$
declare w record;
begin select * into w from portal_who(p_code); if w.o_role is distinct from 'raid' then return false; end if;
delete from portal_photos where id=p_id; return true; end $f$;
create or replace function public.portal_photos_get(p_code text,p_act text) returns jsonb language plpgsql security definer set search_path = public, extensions as $f$
declare w record; pub boolean;
begin select * into w from portal_who(coalesce(p_code,''));
select exists(select 1 from portal_state s, jsonb_array_elements(coalesce(s.data->'acts','[]'::jsonb)) a where s.id=1 and a->>'id'=p_act and (a->>'pub')::int=1) into pub;
if w.o_role is null and not pub then return '[]'::jsonb; end if;
return coalesce((select jsonb_agg(jsonb_build_object('id',id,'img',img) order by id) from portal_photos where act=p_act),'[]'::jsonb); end $f$;
create or replace function public.portal_sub(p_code text,p_sub jsonb) returns boolean language plpgsql security definer set search_path = public, extensions as $f$
declare w record;
begin select * into w from portal_who(p_code); if w.o_role is null or w.o_role = 'staff' then return false; end if;
-- المعلم يشترك باسمه فقط، حتى لا تصله إشعارات غيره؛ الرائد يختار اسمه
insert into portal_subs(endpoint,name,sub) values (p_sub->>'endpoint',case when w.o_role='raid' then coalesce(nullif(p_sub->>'who',''),w.o_name) else w.o_name end,p_sub - 'who') on conflict (endpoint) do update set name=excluded.name, sub=excluded.sub; return true; end $f$;
revoke all on function public.portal_who(text) from public, anon, authenticated;
revoke all on function public.portal_save(text, jsonb) from public;
grant execute on function public.portal_save(text,jsonb), public.portal_login(text), public.portal_duties(text), public.portal_assign(text,date,int,text,text,text), public.portal_unassign(text,bigint), public.portal_private_set(text,jsonb), public.portal_photo_add(text,text,text), public.portal_photo_del(text,bigint), public.portal_photos_get(text,text), public.portal_sub(text,jsonb) to anon, authenticated;
