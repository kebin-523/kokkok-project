-- 화면 6 (장소 후보 추가) — 2026-12-01 결정 반영
-- - 방 참여자 누구나, 시간 확정 후, 접지 않고 확정 안 된 칸에만 제안 (DB.md 7-2, 10장 #8)
-- - 같은 칸에 같은 카카오 장소(external_place_id)는 한 번만 (DB.md 10장 #13)
-- - 후보 삭제는 제안한 사람 또는 방 제안자, 칸 확정 전에만. 지우면 콕도 함께 지워진다 (DB.md 10장 #13)
-- - 링크로 추가할 때 입력하는 장소명은 최대 30자, 링크는 http(s)만 (검색 후보의 place_url도 같은 검사)

alter table public.places
  add constraint places_link_name_length check (source = 'search' or char_length(trim(name)) <= 30),
  -- 화면에서 링크로 여는 값이라 검색·링크 모두 http(s)만 받는다
  add constraint places_external_url_http check (external_url is null or external_url ~* '^https?://'),
  add constraint places_link_needs_url check (source = 'search' or external_url is not null);

create unique index places_slot_external_place_key
  on public.places (slot_id, external_place_id) where external_place_id is not null;

-- 이 방에서 내 참여자 id
create function public.my_participant_id(rid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.participants where room_id = rid and user_id = auth.uid();
$$;
revoke execute on function public.my_participant_id(uuid) from public, anon;
grant execute on function public.my_participant_id(uuid) to authenticated;

-- 칸이 후보를 받을 수 있는 상태인지: 같은 방, 시간 확정 후, 접지 않음, 칸 미확정
create function public.slot_accepts_places(sid uuid, rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.course_slots s
    join public.rooms r on r.id = s.room_id
    where s.id = sid and s.room_id = rid
      and r.confirmed_date is not null
      and not s.is_folded
      and s.confirmed_place_id is null
  );
$$;
revoke execute on function public.slot_accepts_places(uuid, uuid) from public, anon;
grant execute on function public.slot_accepts_places(uuid, uuid) to authenticated;

create policy "places: 방 참여자 제안" on public.places
  for insert to authenticated
  with check (
    proposed_by = public.my_participant_id(room_id)
    and public.slot_accepts_places(slot_id, room_id)
  );

create policy "places: 제안한 사람·제안자 삭제 (칸 확정 전)" on public.places
  for delete to authenticated
  using (
    (proposed_by = public.my_participant_id(room_id) or public.is_room_host(room_id))
    and exists (select 1 from public.course_slots s where s.id = slot_id and s.confirmed_place_id is null)
  );
