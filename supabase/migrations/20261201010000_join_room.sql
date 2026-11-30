-- 화면 2 (링크로 입장) — 2026-12-01 결정 반영
-- 1) 같은 방 닉네임 중복은 막는다 (DB.md 10장 #2)
-- 2) 입장은 join_room 함수로: 같은 방에서 쓰지 않는 캐릭터를 무작위 배정 (DESIGN 7-9)
-- 3) 본인 닉네임·캐릭터만 수정 가능 (DB.md 7-2)

-- 저장 전에 앞뒤 공백을 없애므로 trim 없이 그대로 비교한다
alter table public.participants
  add constraint participants_room_nickname_key unique (room_id, nickname);

create function public.join_room(p_room_id uuid, p_nickname text)
returns table (participant_id uuid, character_id text, already_joined boolean)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := auth.uid();
  v_nickname text := trim(p_nickname);
  v_existing public.participants%rowtype;
  v_character text;
  v_participant_id uuid;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not exists (select 1 from public.rooms where id = p_room_id) then
    raise exception 'room_not_found' using errcode = 'P0002';
  end if;

  -- 이미 이 브라우저로 참여했다면 그대로 돌려준다
  select * into v_existing from public.participants
  where room_id = p_room_id and user_id = v_uid;
  if found then
    return query select v_existing.id, v_existing.character_id, true;
    return;
  end if;

  if exists (select 1 from public.participants where room_id = p_room_id and nickname = v_nickname) then
    raise exception 'nickname_taken' using errcode = '23505';
  end if;

  -- 아직 아무도 안 쓰는 캐릭터 중 무작위. 12명이 넘으면 중복 허용 (DESIGN 7-9)
  select c into v_character
  from unnest(array[
    'red-circle', 'red-diamond', 'orange-squircle', 'orange-triangle',
    'yellow-hex', 'yellow-drop', 'green-arch', 'green-trapezoid',
    'sky-octagon', 'sky-capsule', 'pink-clover', 'pink-leaf'
  ]) as c
  order by (c in (select p.character_id from public.participants p where p.room_id = p_room_id)), random()
  limit 1;

  insert into public.participants (room_id, user_id, nickname, character_id, role)
  values (p_room_id, v_uid, v_nickname, v_character, 'guest')
  returning id into v_participant_id;

  return query select v_participant_id, v_character, false;
end;
$$;

revoke execute on function public.join_room(uuid, text) from public, anon;
grant execute on function public.join_room(uuid, text) to authenticated;

-- 본인 닉네임·캐릭터만 바꿀 수 있다. 다른 컬럼(role 등)은 수정 권한 자체를 주지 않는다.
revoke update on public.participants from authenticated, anon;
grant update (nickname, character_id) on public.participants to authenticated;

create policy "participants: 본인 닉네임·캐릭터 수정" on public.participants
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
