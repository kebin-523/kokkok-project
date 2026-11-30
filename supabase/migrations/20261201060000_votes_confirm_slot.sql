-- 화면 7 (콕 + 칸별 확정) — 2026-12-01 결정 반영
-- - 콕: 방 참여자 본인, 접지 않고 확정 안 된 칸의 후보에만. 칸별 복수 투표, 마감 없음 (PRD 7-3)
-- - 칸 확정: 제안자만, 이 칸의 후보만 (confirm_slot)
-- - 칸 확정 취소: 제안자 가능 (unconfirm_slot · DB.md 10장 #7)

-- 콕을 받을 수 있는 후보인지: 같은 방, 접지 않은 칸, 칸 미확정
create function public.place_accepts_votes(pid uuid, rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.places p
    join public.course_slots s on s.id = p.slot_id
    where p.id = pid and p.room_id = rid
      and not s.is_folded
      and s.confirmed_place_id is null
  );
$$;
revoke execute on function public.place_accepts_votes(uuid, uuid) from public, anon;
grant execute on function public.place_accepts_votes(uuid, uuid) to authenticated;

create policy "votes: 방 참여자 읽기" on public.votes
  for select to authenticated using (public.is_room_member(room_id));

create policy "votes: 본인 콕 (칸 미확정)" on public.votes
  for insert to authenticated
  with check (
    participant_id = public.my_participant_id(room_id)
    and public.place_accepts_votes(place_id, room_id)
  );

create policy "votes: 본인 콕 취소 (칸 미확정)" on public.votes
  for delete to authenticated
  using (
    participant_id = public.my_participant_id(room_id)
    and public.place_accepts_votes(place_id, room_id)
  );

-- 칸 확정 (DB.md 5장): 제안자, 시간 확정 후, 접지 않은 칸, 이 칸의 후보만
create function public.confirm_slot(p_slot_id uuid, p_place_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_slot public.course_slots%rowtype;
begin
  select * into v_slot from public.course_slots where id = p_slot_id for update;
  if not found then
    raise exception 'slot_not_found' using errcode = 'P0002';
  end if;
  if not public.is_room_host(v_slot.room_id) then
    raise exception 'not_host' using errcode = '42501';
  end if;
  if not public.is_room_time_confirmed(v_slot.room_id) then
    raise exception 'time_not_confirmed' using errcode = '22023';
  end if;
  if v_slot.is_folded then
    raise exception 'slot_folded' using errcode = '22023';
  end if;
  if v_slot.confirmed_place_id is not null then
    raise exception 'already_confirmed' using errcode = '22023';
  end if;
  if not exists (select 1 from public.places where id = p_place_id and slot_id = p_slot_id) then
    raise exception 'place_not_in_slot' using errcode = '22023';
  end if;

  update public.course_slots
  set confirmed_place_id = p_place_id, confirmed_at = now()
  where id = p_slot_id;
end;
$$;
revoke execute on function public.confirm_slot(uuid, uuid) from public, anon;
grant execute on function public.confirm_slot(uuid, uuid) to authenticated;

-- 칸 확정 취소: 제안자. 취소하면 다시 제안·콕을 받는다
create function public.unconfirm_slot(p_slot_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_room_id uuid;
begin
  select room_id into v_room_id from public.course_slots where id = p_slot_id;
  if not found then
    raise exception 'slot_not_found' using errcode = 'P0002';
  end if;
  if not public.is_room_host(v_room_id) then
    raise exception 'not_host' using errcode = '42501';
  end if;
  update public.course_slots set confirmed_place_id = null, confirmed_at = null where id = p_slot_id;
end;
$$;
revoke execute on function public.unconfirm_slot(uuid) from public, anon;
grant execute on function public.unconfirm_slot(uuid) to authenticated;
