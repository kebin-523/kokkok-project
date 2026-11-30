-- 화면 5 (코스 칸) — 2026-12-01 결정 반영
-- - 칸 추가·삭제·순서 변경·접기/펼치기는 제안자만, 시간 확정 뒤에만 (DB.md 10장 #5 초안)
-- - 칸 이름 최대 10자 (DB.md 10장 #15)
-- - 접어둔 칸은 보기만. 제안자가 "코스에 넣기"로 표시 칸으로 옮길 수 있다 (DB.md 10장 #8)
-- - 확정 관련 컬럼(confirmed_place_id, confirmed_at)은 confirm_slot 함수로만 바꾼다 (화면 7)

alter table public.course_slots
  add constraint course_slots_name_length check (char_length(trim(name)) between 1 and 10);

-- 시간이 확정됐는지
create function public.is_room_time_confirmed(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rooms where id = rid and confirmed_date is not null);
$$;
revoke execute on function public.is_room_time_confirmed(uuid) from public, anon;
grant execute on function public.is_room_time_confirmed(uuid) to authenticated;

-- 칸 추가: 제안자, 시간 확정 후, 직접 만드는 칸(custom)만
create policy "course_slots: 제안자 칸 추가" on public.course_slots
  for insert to authenticated
  with check (
    public.is_room_host(room_id)
    and public.is_room_time_confirmed(room_id)
    and kind = 'custom'
    and confirmed_place_id is null
    and confirmed_at is null
  );

-- 칸 수정(이름·순서·접기·소요 시간): 제안자, 시간 확정 후
revoke update on public.course_slots from authenticated, anon;
grant update (name, position, is_folded, duration_minutes) on public.course_slots to authenticated;
create policy "course_slots: 제안자 칸 수정" on public.course_slots
  for update to authenticated
  using (public.is_room_host(room_id) and public.is_room_time_confirmed(room_id))
  with check (public.is_room_host(room_id) and public.is_room_time_confirmed(room_id));

-- 칸 삭제: 제안자, 시간 확정 후 (후보·콕도 함께 지워진다)
create policy "course_slots: 제안자 칸 삭제" on public.course_slots
  for delete to authenticated
  using (public.is_room_host(room_id) and public.is_room_time_confirmed(room_id));

-- 장소 후보 읽기: 방 참여자 (화면 5 후보 수, 화면 6~8)
create policy "places: 방 참여자 읽기" on public.places
  for select to authenticated using (public.is_room_member(room_id));

-- 칸 순서 한 칸 옮기기: 같은 목록(표시 칸끼리)에서 바로 앞/뒤 칸과 자리를 바꾼다
create function public.move_course_slot(p_slot_id uuid, p_direction int)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_slot public.course_slots%rowtype;
  v_other public.course_slots%rowtype;
begin
  if p_direction not in (-1, 1) then
    raise exception 'invalid_direction' using errcode = '22023';
  end if;
  select * into v_slot from public.course_slots where id = p_slot_id;
  if not found then
    raise exception 'slot_not_found' using errcode = 'P0002';
  end if;
  if not public.is_room_host(v_slot.room_id) then
    raise exception 'not_host' using errcode = '42501';
  end if;
  if not public.is_room_time_confirmed(v_slot.room_id) then
    raise exception 'time_not_confirmed' using errcode = '22023';
  end if;

  select * into v_other from public.course_slots
  where room_id = v_slot.room_id and is_folded = v_slot.is_folded and id <> v_slot.id
    and case when p_direction < 0
             then (position, created_at) < (v_slot.position, v_slot.created_at)
             else (position, created_at) > (v_slot.position, v_slot.created_at) end
  order by
    case when p_direction < 0 then position end desc,
    case when p_direction < 0 then created_at end desc,
    case when p_direction > 0 then position end asc,
    case when p_direction > 0 then created_at end asc
  limit 1;
  if not found then
    return; -- 이미 맨 앞/맨 뒤
  end if;

  -- 위치가 같을 수도 있어서(겹침 허용) 바꾼 뒤에도 순서가 확실히 바뀌게 한다
  if v_other.position = v_slot.position then
    update public.course_slots set position = v_slot.position + p_direction where id = v_slot.id;
  else
    update public.course_slots set position = v_other.position where id = v_slot.id;
    update public.course_slots set position = v_slot.position where id = v_other.id;
  end if;
end;
$$;
revoke execute on function public.move_course_slot(uuid, int) from public, anon;
grant execute on function public.move_course_slot(uuid, int) to authenticated;
