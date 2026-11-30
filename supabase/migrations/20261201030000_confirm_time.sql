-- 화면 4 (겹치는 시간 확인 + 확정) — 2026-12-01 결정 반영
-- 시작 시간 세부 조정: chip 범위 안, 30분 단위, chip 끝 시각은 고를 수 없음 (DB.md 10장 #17)
-- 확정은 제안자만, 한 번만 (확정 후 변경은 DB.md 10장 #6 결정 전까지 막는다)
-- 코스 칸 기준표(DB.md 4-2)에 따라 기본 칸의 접기·순서를 바꾼다. lib/constants.ts COURSE_TEMPLATE과 같아야 한다.

create function public.confirm_time(
  p_room_id uuid,
  p_date date,
  p_chip public.time_chip,
  p_start_time time
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room public.rooms%rowtype;
  v_chip_start time;
  v_chip_end time;
  v_visible public.slot_kind[];
  v_order public.slot_kind[] := array['lunch', 'cafe', 'shopping', 'dinner']::public.slot_kind[];
begin
  if auth.uid() is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not public.is_room_host(p_room_id) then
    raise exception 'not_host' using errcode = '42501';
  end if;

  select * into v_room from public.rooms where id = p_room_id for update;
  if v_room.confirmed_date is not null then
    raise exception 'already_confirmed' using errcode = '22023';
  end if;
  if p_date < v_room.date_start or p_date > v_room.date_end then
    raise exception 'date_out_of_range' using errcode = '22023';
  end if;

  -- chip 시간 범위 (DB.md 4-1)
  select s, e into v_chip_start, v_chip_end from (values
    ('all_day'::public.time_chip,   '10:00'::time, '22:00'::time),
    ('morning'::public.time_chip,   '10:00'::time, '13:00'::time),
    ('afternoon'::public.time_chip, '13:00'::time, '18:00'::time),
    ('evening'::public.time_chip,   '18:00'::time, '22:00'::time)
  ) as t(c, s, e) where c = p_chip;

  if p_start_time < v_chip_start or p_start_time >= v_chip_end
     or extract(minute from p_start_time)::int not in (0, 30)
     or extract(second from p_start_time) <> 0 then
    raise exception 'invalid_start_time' using errcode = '22023';
  end if;

  update public.rooms
  set confirmed_date = p_date,
      confirmed_chip = p_chip,
      confirmed_start_time = p_start_time,
      confirmed_at = now(),
      updated_at = now()
  where id = p_room_id;

  -- 코스 칸 기준표 (DB.md 4-2 · 초안): 표시할 칸을 이 순서로
  v_visible := case p_chip
    when 'all_day'   then array['lunch', 'cafe', 'shopping', 'dinner']::public.slot_kind[]
    when 'morning'   then array['cafe', 'lunch']::public.slot_kind[]
    when 'afternoon' then array['cafe', 'shopping']::public.slot_kind[]
    when 'evening'   then array['dinner', 'cafe']::public.slot_kind[]
  end;

  -- 표시 칸은 기준표 순서대로 앞에, 접는 칸은 기본 순서(점심·카페·쇼핑·저녁)대로 뒤에
  update public.course_slots s
  set is_folded = not (s.kind = any (v_visible)),
      position = case
        when s.kind = any (v_visible) then array_position(v_visible, s.kind) - 1
        else cardinality(v_visible) + array_position(v_order, s.kind) - 1
      end
  where s.room_id = p_room_id and s.kind <> 'custom';
end;
$$;

revoke execute on function public.confirm_time(uuid, date, public.time_chip, time) from public, anon;
grant execute on function public.confirm_time(uuid, date, public.time_chip, time) to authenticated;
