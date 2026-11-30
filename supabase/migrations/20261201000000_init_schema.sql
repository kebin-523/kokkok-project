-- 콕콕 초기 스키마 (DB.md 9장 SQL 초안 기준)
-- 반영한 결정 (2026-12-01): 약속 이름 20자, 닉네임 10자, 날짜 범위 최대 14일, 제안자 닉네임은 방 만들 때 입력
-- RLS는 모든 테이블에 켠다. 정책은 화면을 만들 때마다 필요한 것만 추가한다. (정책이 없으면 아무도 접근 못 함)

-- ===== 값 목록 =====
create type public.time_chip as enum ('all_day', 'morning', 'afternoon', 'evening');
create type public.slot_kind as enum ('lunch', 'cafe', 'shopping', 'dinner', 'custom');
create type public.place_source as enum ('search', 'link');
create type public.participant_role as enum ('host', 'guest');

-- ===== rooms: 약속 방 =====
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 20),
  date_start date not null,
  date_end date not null,
  confirmed_date date,
  confirmed_chip public.time_chip,
  confirmed_start_time time,
  confirmed_at timestamptz,
  created_by uuid not null default auth.uid() references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (date_end >= date_start),
  check (date_end - date_start <= 13), -- 최대 14일 (시작·끝 포함)
  check (
    (confirmed_date is null) = (confirmed_chip is null)
    and (confirmed_chip is null) = (confirmed_start_time is null)
  ),
  check (confirmed_date is null or confirmed_date between date_start and date_end)
);

-- ===== participants: 참여자 =====
create table public.participants (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nickname text not null check (char_length(trim(nickname)) between 1 and 10),
  character_id text not null check (character_id in (
    'red-circle', 'red-diamond', 'orange-squircle', 'orange-triangle',
    'yellow-hex', 'yellow-drop', 'green-arch', 'green-trapezoid',
    'sky-octagon', 'sky-capsule', 'pink-clover', 'pink-leaf'
  )),
  role public.participant_role not null default 'guest',
  availability_submitted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (room_id, user_id)
);
create unique index participants_one_host_per_room
  on public.participants (room_id) where role = 'host';
create index participants_user_idx on public.participants (user_id);

-- ===== availabilities: 날짜별 가능 시간 chip =====
create table public.availabilities (
  participant_id uuid not null references public.participants(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  date date not null,
  chip public.time_chip not null,
  created_at timestamptz not null default now(),
  primary key (participant_id, date, chip)
);
create index availabilities_room_idx on public.availabilities (room_id);

-- ===== course_slots: 코스 칸 =====
create table public.course_slots (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  kind public.slot_kind not null,
  name text not null check (char_length(trim(name)) > 0),
  position int not null,
  is_folded boolean not null default false,
  duration_minutes int not null check (duration_minutes > 0),
  confirmed_place_id uuid,          -- places 생성 후 외래키 추가
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
create index course_slots_room_idx on public.course_slots (room_id, position);

-- ===== places: 장소 후보 =====
create table public.places (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  slot_id uuid not null references public.course_slots(id) on delete cascade,
  proposed_by uuid not null references public.participants(id) on delete cascade,
  source public.place_source not null,
  name text not null check (char_length(trim(name)) > 0),
  address text,
  lat double precision,
  lng double precision,
  external_place_id text,           -- 카카오 응답 id (DB.md 3-5 연결표)
  external_url text,                -- 카카오 place_url 또는 붙여넣은 링크
  created_at timestamptz not null default now(),
  check (source = 'link' or (lat is not null and lng is not null))
);
create index places_slot_idx on public.places (slot_id);
create index places_room_idx on public.places (room_id);

alter table public.course_slots
  add constraint course_slots_confirmed_place_fk
  foreign key (confirmed_place_id) references public.places(id) on delete set null;

-- ===== votes: 콕 =====
create table public.votes (
  place_id uuid not null references public.places(id) on delete cascade,
  participant_id uuid not null references public.participants(id) on delete cascade,
  room_id uuid not null references public.rooms(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (place_id, participant_id)
);
create index votes_room_idx on public.votes (room_id);

-- ===== RLS 켜기 (모든 테이블) =====
alter table public.rooms enable row level security;
alter table public.participants enable row level security;
alter table public.availabilities enable row level security;
alter table public.course_slots enable row level security;
alter table public.places enable row level security;
alter table public.votes enable row level security;

-- ===== 도우미 함수 =====
create function public.is_room_member(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.participants where room_id = rid and user_id = auth.uid()
  );
$$;

create function public.is_room_host(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.participants
    where room_id = rid and user_id = auth.uid() and role = 'host'
  );
$$;

-- ===== RLS 정책: 화면 1~2에 필요한 읽기 (DB.md 7-2) =====
-- 입장 화면에서 아직 참여하지 않은 사람도 방 이름·참여자 목록을 봐야 해서 로그인한 누구나 읽기
create policy "rooms: 로그인한 누구나 읽기" on public.rooms
  for select to authenticated using (true);

create policy "participants: 로그인한 누구나 읽기" on public.participants
  for select to authenticated using (true);

create policy "course_slots: 방 참여자 읽기" on public.course_slots
  for select to authenticated using (public.is_room_member(room_id));

-- ===== create_room: 방 + 제안자 + 기본 코스 칸 4개를 한 번에 만든다 (DB.md 5장) =====
-- 기본 칸 이름·순서·소요 시간은 DB.md 4-2(하루 종일 순서), 4-3 값이며 lib/constants.ts와 같아야 한다.
create function public.create_room(
  p_name text,
  p_date_start date,
  p_date_end date,
  p_nickname text
) returns table (room_id uuid, participant_id uuid, character_id text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_room_id uuid;
  v_participant_id uuid;
  v_character text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if p_date_start < v_today then
    raise exception 'date_in_past' using errcode = '22023';
  end if;

  insert into public.rooms (name, date_start, date_end, created_by)
  values (trim(p_name), p_date_start, p_date_end, v_uid)
  returning id into v_room_id;

  -- 첫 참여자라 12종 중 아무거나 무작위 (DESIGN 7-9 배정 규칙)
  v_character := (array[
    'red-circle', 'red-diamond', 'orange-squircle', 'orange-triangle',
    'yellow-hex', 'yellow-drop', 'green-arch', 'green-trapezoid',
    'sky-octagon', 'sky-capsule', 'pink-clover', 'pink-leaf'
  ])[1 + floor(random() * 12)::int];

  insert into public.participants (room_id, user_id, nickname, character_id, role)
  values (v_room_id, v_uid, trim(p_nickname), v_character, 'host')
  returning id into v_participant_id;

  insert into public.course_slots (room_id, kind, name, position, duration_minutes) values
    (v_room_id, 'lunch',    '점심', 0, 60),
    (v_room_id, 'cafe',     '카페', 1, 90),
    (v_room_id, 'shopping', '쇼핑', 2, 120),
    (v_room_id, 'dinner',   '저녁', 3, 120);

  return query select v_room_id, v_participant_id, v_character;
end;
$$;

-- 익명 키(anon)로는 부를 수 없고, 로그인(익명 로그인 포함)한 사용자만 부른다
revoke execute on function public.create_room(text, date, date, text) from public, anon;
grant execute on function public.create_room(text, date, date, text) to authenticated;
revoke execute on function public.is_room_member(uuid) from public, anon;
revoke execute on function public.is_room_host(uuid) from public, anon;
grant execute on function public.is_room_member(uuid) to authenticated;
grant execute on function public.is_room_host(uuid) to authenticated;
