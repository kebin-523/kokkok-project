// 코스 칸 (화면 5). 편집은 제안자만, 시간 확정 뒤에만 (DB RLS로도 막음)
import { SLOT_DEFAULT_MINUTES, type SlotKind } from "@/lib/constants";
import { PLACE_COLUMNS, type Place } from "@/lib/places";
import { getSupabase } from "@/lib/supabase/client";

export const SLOT_NAME_MAX = 10; // 2026-12-01 결정 (DB.md 10장 #15)

export type CourseSlot = {
  id: string;
  kind: SlotKind;
  name: string;
  position: number;
  is_folded: boolean;
  duration_minutes: number;
  confirmed_place_id: string | null;
  created_at: string;
};

export type CourseData = {
  visible: CourseSlot[];
  folded: CourseSlot[];
  /** 칸 id → 후보 목록 (먼저 제안한 순) */
  places: Map<string, Place[]>;
  /** 후보 id → 콕 목록 (먼저 콕한 순) */
  votes: Map<string, Vote[]>;
};

const byOrder = (a: CourseSlot, b: CourseSlot) => a.position - b.position || a.created_at.localeCompare(b.created_at);

export async function fetchCourse(roomId: string): Promise<CourseData> {
  const supabase = getSupabase();
  const [slotsRes, placesRes, votes] = await Promise.all([
    supabase
      .from("course_slots")
      .select("id, kind, name, position, is_folded, duration_minutes, confirmed_place_id, created_at")
      .eq("room_id", roomId)
      .returns<CourseSlot[]>(),
    supabase
      .from("places")
      .select(PLACE_COLUMNS)
      .eq("room_id", roomId)
      .order("created_at", { ascending: true })
      .returns<Place[]>(),
    fetchVotes(roomId),
  ]);
  if (slotsRes.error) throw slotsRes.error;
  if (placesRes.error) throw placesRes.error;
  const slots = slotsRes.data ?? [];
  const places = new Map<string, Place[]>();
  (placesRes.data ?? []).forEach((p) => places.set(p.slot_id, [...(places.get(p.slot_id) ?? []), p]));
  return {
    visible: slots.filter((s) => !s.is_folded).sort(byOrder),
    folded: slots.filter((s) => s.is_folded).sort(byOrder),
    places,
    votes,
  };
}

/** 표시 칸 맨 뒤 다음 위치 */
function nextPosition(course: CourseData) {
  const all = [...course.visible, ...course.folded];
  return all.length ? Math.max(...all.map((s) => s.position)) + 1 : 0;
}

export async function addSlot(roomId: string, course: CourseData, name: string) {
  const { error } = await getSupabase().from("course_slots").insert({
    room_id: roomId,
    kind: "custom",
    name: name.trim(),
    position: nextPosition(course),
    duration_minutes: SLOT_DEFAULT_MINUTES.custom,
  });
  if (error) throw error;
}

export async function deleteSlot(slotId: string) {
  const { error } = await getSupabase().from("course_slots").delete().eq("id", slotId);
  if (error) throw error;
}

/** 접어둔 칸 → 코스에 넣기(표시 칸 맨 뒤) / 표시 칸 → 접어두기 */
export async function setSlotFolded(slotId: string, course: CourseData, folded: boolean) {
  const { error } = await getSupabase()
    .from("course_slots")
    .update({ is_folded: folded, position: nextPosition(course) })
    .eq("id", slotId);
  if (error) throw error;
}

export async function moveSlot(slotId: string, direction: -1 | 1) {
  const { error } = await getSupabase().rpc("move_course_slot", { p_slot_id: slotId, p_direction: direction });
  if (error) throw error;
}

export type Vote = { place_id: string; participant_id: string; created_at: string };

export async function fetchVotes(roomId: string): Promise<Map<string, Vote[]>> {
  const { data, error } = await getSupabase()
    .from("votes")
    .select("place_id, participant_id, created_at")
    .eq("room_id", roomId)
    .order("created_at", { ascending: true })
    .returns<Vote[]>();
  if (error) throw error;
  const map = new Map<string, Vote[]>();
  (data ?? []).forEach((v) => map.set(v.place_id, [...(map.get(v.place_id) ?? []), v]));
  return map;
}

export async function addVote(roomId: string, placeId: string, participantId: string) {
  const { error } = await getSupabase()
    .from("votes")
    .insert({ room_id: roomId, place_id: placeId, participant_id: participantId });
  if (error) throw error;
}

export async function removeVote(placeId: string, participantId: string) {
  const { error } = await getSupabase()
    .from("votes")
    .delete()
    .eq("place_id", placeId)
    .eq("participant_id", participantId);
  if (error) throw error;
}

export async function confirmSlot(slotId: string, placeId: string) {
  const { error } = await getSupabase().rpc("confirm_slot", { p_slot_id: slotId, p_place_id: placeId });
  if (error) throw error;
}

export async function unconfirmSlot(slotId: string) {
  const { error } = await getSupabase().rpc("unconfirm_slot", { p_slot_id: slotId });
  if (error) throw error;
}

export async function setSlotDuration(slotId: string, minutes: number) {
  const { error } = await getSupabase().from("course_slots").update({ duration_minutes: minutes }).eq("id", slotId);
  if (error) throw error;
}
