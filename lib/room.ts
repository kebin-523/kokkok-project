// 방·참여자 읽기와 현재 단계 계산
import type { CharacterId, TimeChip } from "@/lib/constants";
import { getSupabase } from "@/lib/supabase/client";

export type Room = {
  id: string;
  name: string;
  date_start: string;
  date_end: string;
  confirmed_date: string | null;
  confirmed_chip: TimeChip | null;
  confirmed_start_time: string | null;
};

export type Participant = {
  id: string;
  user_id: string;
  nickname: string;
  character_id: CharacterId;
  role: "host" | "guest";
  availability_submitted_at: string | null;
  created_at: string;
};

export type Stage = "time" | "place" | "day";

export const STAGES: { id: Stage; label: string }[] = [
  { id: "time", label: "시간 정하기" },
  { id: "place", label: "장소 정하기" },
  { id: "day", label: "당일 코스" },
];

/** 현재 단계는 저장하지 않고 계산한다 (DB.md 6장) */
/** 단계 계산에 필요한 칸 요약 */
export type SlotSummary = { is_folded: boolean; confirmed_place_id: string | null };

/**
 * 현재 단계는 저장하지 않고 계산한다 (DB.md 6장)
 * - 시간 미확정 → 시간 정하기
 * - 접지 않은 칸이 1개 이상이고 모두 확정 → 당일 코스 (2026-12-01 결정 · DB.md 10장 #10)
 * - 그 밖 → 장소 정하기
 */
export function currentStage(room: Room, slots: SlotSummary[]): Stage {
  if (!room.confirmed_date) return "time";
  const visible = slots.filter((s) => !s.is_folded);
  if (visible.length > 0 && visible.every((s) => s.confirmed_place_id)) return "day";
  return "place";
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function fetchRoom(
  roomId: string,
): Promise<{ room: Room; participants: Participant[]; slots: SlotSummary[] } | null> {
  if (!UUID_RE.test(roomId)) return null;
  const supabase = getSupabase();
  const [roomRes, peopleRes, slotsRes] = await Promise.all([
    supabase
      .from("rooms")
      .select("id, name, date_start, date_end, confirmed_date, confirmed_chip, confirmed_start_time")
      .eq("id", roomId)
      .maybeSingle<Room>(),
    supabase
      .from("participants")
      .select("id, user_id, nickname, character_id, role, availability_submitted_at, created_at")
      .eq("room_id", roomId)
      .order("created_at", { ascending: true })
      .returns<Participant[]>(),
    // 참여자가 아니면 RLS 때문에 빈 목록이 온다 (입장 전에는 단계 계산에 칸이 필요 없음)
    supabase.from("course_slots").select("is_folded, confirmed_place_id").eq("room_id", roomId).returns<SlotSummary[]>(),
  ]);
  if (roomRes.error) throw roomRes.error;
  if (peopleRes.error) throw peopleRes.error;
  if (slotsRes.error) throw slotsRes.error;
  if (!roomRes.data) return null;
  return { room: roomRes.data, participants: peopleRes.data ?? [], slots: slotsRes.data ?? [] };
}

export async function joinRoom(roomId: string, nickname: string) {
  const { data, error } = await getSupabase()
    .rpc("join_room", { p_room_id: roomId, p_nickname: nickname })
    .single<{ participant_id: string; character_id: CharacterId; already_joined: boolean }>();
  if (error) throw error;
  return data;
}

export async function updateMyCharacter(participantId: string, characterId: CharacterId) {
  const { error } = await getSupabase()
    .from("participants")
    .update({ character_id: characterId })
    .eq("id", participantId);
  if (error) throw error;
}

export async function confirmTime(roomId: string, date: string, chip: TimeChip, startTime: string) {
  const { error } = await getSupabase().rpc("confirm_time", {
    p_room_id: roomId,
    p_date: date,
    p_chip: chip,
    p_start_time: startTime,
  });
  if (error) throw error;
}
