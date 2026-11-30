-- 화면 3 (가능한 시간 선택) — 2026-12-01 결정 반영
-- `하루 종일`은 "오전·오후·저녁 전체 선택" 바로가기다. 저장은 오전·오후·저녁만 하고,
-- 하루 종일 가능 여부는 세 개가 다 있는지로 계산한다. (DB.md 3-3, DESIGN 12장 #6)

alter table public.availabilities
  add constraint availabilities_chip_not_all_day check (chip <> 'all_day');

-- 방 참여자는 같은 방의 가능 시간을 읽을 수 있다 (화면 4 히트맵). 쓰기는 save_availability 함수로만.
create policy "availabilities: 방 참여자 읽기" on public.availabilities
  for select to authenticated using (public.is_room_member(room_id));

-- 내 가능 시간을 통째로 바꾼다: 지우고 다시 저장 + 첫 제출 시각 기록 (DB.md 5장)
-- p_items 예: [{"date": "2026-12-05", "chip": "morning"}, ...]
create function public.save_availability(p_room_id uuid, p_items jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_participant_id uuid;
  v_room public.rooms%rowtype;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;

  select * into v_room from public.rooms where id = p_room_id;
  if not found then
    raise exception 'room_not_found' using errcode = 'P0002';
  end if;
  -- 시간이 확정된 뒤에는 바꿀 수 없다
  if v_room.confirmed_date is not null then
    raise exception 'time_confirmed' using errcode = '22023';
  end if;

  select id into v_participant_id from public.participants
  where room_id = p_room_id and user_id = v_uid;
  if not found then
    raise exception 'not_member' using errcode = '42501';
  end if;

  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array' then
    raise exception 'invalid_items' using errcode = '22023';
  end if;

  delete from public.availabilities where participant_id = v_participant_id;

  insert into public.availabilities (participant_id, room_id, date, chip)
  select distinct v_participant_id, p_room_id, (item ->> 'date')::date, (item ->> 'chip')::public.time_chip
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) as item;

  -- 방 날짜 범위 밖 날짜는 받지 않는다 (함수 전체가 취소된다)
  if exists (
    select 1 from public.availabilities
    where participant_id = v_participant_id
      and (date < v_room.date_start or date > v_room.date_end)
  ) then
    raise exception 'date_out_of_range' using errcode = '22023';
  end if;

  update public.participants
  set availability_submitted_at = coalesce(availability_submitted_at, now())
  where id = v_participant_id;
end;
$$;

revoke execute on function public.save_availability(uuid, jsonb) from public, anon;
grant execute on function public.save_availability(uuid, jsonb) to authenticated;
