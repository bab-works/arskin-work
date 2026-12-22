-- 아르스킨 일간보고·공용 캘린더 읽기 사본(Supabase). 원본은 구글 시트, Apps Script가 저장할 때마다 여기에 같이 쓴다.
-- 테이블은 arskin 스키마(Data API에 노출 안 함), 화면·Apps Script는 public 의 함수로만 접근한다.
create schema if not exists arskin;
create table if not exists arskin.rows (
  who text not null, id text not null, date text not null,
  section text default '', col text default '', status text default '', body text default '',
  start_t text default '', end_t text default '', updated text default '', created text default '',
  completed text default '', origin text default '', ord text default '',
  primary key (who, id));
create index if not exists rows_who_date on arskin.rows (who, date);
create table if not exists arskin.sessions (token_hash text primary key, member text not null, whos text[] not null, expires timestamptz not null);
alter table arskin.rows enable row level security;
alter table arskin.sessions enable row level security;
revoke all on schema arskin from public, anon, authenticated;

-- 화면용: 세션 토큰으로 볼 수 있는 사람(who)의 기간 행
create or replace function public.arskin_rows(tok text, p_who text, p_from text, p_to text) returns setof json
language plpgsql security definer stable set search_path = '' as $$
declare w text[];
begin
  select s.whos into w from arskin.sessions s where s.token_hash = encode(sha256(convert_to(tok, 'UTF8')), 'hex') and s.expires > now();
  if w is null then raise exception 'session expired'; end if;
  if not (p_who = any(w)) then raise exception 'forbidden'; end if;
  return query select json_build_object('id', r.id, 'date', r.date, 'section', r.section, 'col', r.col, 'status', r.status, 'text', r.body,
    'start', r.start_t, 'end', r.end_t, 'updated', r.updated, 'created', r.created, 'completed', r.completed, 'origin', r.origin, 'order', r.ord)
    from arskin.rows r where r.who = p_who and r.date between p_from and p_to;
end $$;

-- Apps Script용(secret 키 = service_role만): 저장분 반영 {up:[행+who], del:[{who,id}]}
create or replace function public.arskin_put(p jsonb) returns void language sql security definer set search_path = '' as $$
  delete from arskin.rows r using jsonb_array_elements(coalesce(p->'del', '[]')) d where r.who = d->>'who' and r.id = d->>'id';
  insert into arskin.rows (who, id, date, section, col, status, body, start_t, end_t, updated, created, completed, origin, ord)
  select x->>'who', x->>'id', x->>'date', x->>'section', x->>'col', x->>'status', x->>'text', x->>'start', x->>'end', x->>'updated', x->>'created', x->>'completed', x->>'origin', x->>'order'
  from jsonb_array_elements(coalesce(p->'up', '[]')) x
  on conflict (who, id) do update set date = excluded.date, section = excluded.section, col = excluded.col, status = excluded.status, body = excluded.body,
    start_t = excluded.start_t, end_t = excluded.end_t, updated = excluded.updated, created = excluded.created, completed = excluded.completed, origin = excluded.origin, ord = excluded.ord;
$$;

-- Apps Script용: 한 사람의 기간을 시트 내용으로 통째로 맞춤(직접 시트 수정·자동 생성분 반영)
create or replace function public.arskin_sync(p_who text, p_from text, p_to text, p_rows jsonb) returns int language plpgsql security definer set search_path = '' as $$
begin
  delete from arskin.rows where who = p_who and date between p_from and p_to;
  perform public.arskin_put(jsonb_build_object('up', (select coalesce(jsonb_agg(x || jsonb_build_object('who', p_who)), '[]') from jsonb_array_elements(p_rows) x)));
  return jsonb_array_length(p_rows);
end $$;

-- Apps Script용: 접속 코드 확인 뒤 세션 발급(토큰 원문은 저장하지 않고 해시만)
create or replace function public.arskin_session(p_hash text, p_member text, p_whos text[], p_hours int) returns void language sql security definer set search_path = '' as $$
  delete from arskin.sessions where expires < now();
  insert into arskin.sessions values (p_hash, p_member, p_whos, now() + make_interval(hours => p_hours));
$$;

revoke all on function public.arskin_rows(text, text, text, text), public.arskin_put(jsonb), public.arskin_sync(text, text, text, jsonb), public.arskin_session(text, text, text[], int) from public, anon, authenticated;
grant execute on function public.arskin_rows(text, text, text, text) to anon, authenticated;
grant execute on function public.arskin_put(jsonb), public.arskin_sync(text, text, text, jsonb), public.arskin_session(text, text, text[], int) to service_role;

-- 콘텐츠 스튜디오: 화면에 보내던 묶음(content·calendar)을 통째로 보관. 저장 때마다·10분마다 Apps Script가 갱신
create table if not exists arskin.snaps (key text primary key, data jsonb not null, at timestamptz not null default now());
alter table arskin.snaps enable row level security;
create or replace function public.arskin_snap(tok text, p_key text) returns jsonb
language plpgsql security definer stable set search_path = '' as $$
declare w text[];
begin
  select s.whos into w from arskin.sessions s where s.token_hash = encode(sha256(convert_to(tok, 'UTF8')), 'hex') and s.expires > now();
  if w is null then raise exception 'session expired'; end if;
  if not ('content' = any(w)) then raise exception 'forbidden'; end if;
  return (select data from arskin.snaps where key = p_key);
end $$;
create or replace function public.arskin_snap_put(p_key text, p_data jsonb) returns void language sql security definer set search_path = '' as $$
  insert into arskin.snaps values (p_key, p_data, now()) on conflict (key) do update set data = excluded.data, at = now();
$$;
revoke all on function public.arskin_snap(text, text), public.arskin_snap_put(text, jsonb) from public, anon, authenticated;
grant execute on function public.arskin_snap(text, text) to anon, authenticated;
grant execute on function public.arskin_snap_put(text, jsonb) to service_role;
