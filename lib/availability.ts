// 가능 시간 (화면 3). `하루 종일`은 오전·오후·저녁 전체 선택 바로가기이고 저장하지 않는다 (2026-12-01 결정)
import { TIME_CHIPS } from "@/lib/constants";
import { addDays } from "@/lib/date";
import { getSupabase } from "@/lib/supabase/client";

/** 실제로 저장하는 chip (하루 종일 제외) */
export const PART_CHIPS = TIME_CHIPS.filter((c) => c.id !== "all_day").map((c) => c.id) as (
  | "morning"
  | "afternoon"
  | "evening"
)[];
export type PartChip = (typeof PART_CHIPS)[number];

/** 'YYYY-MM-DD|chip' 형태의 키 */
export const slotKey = (date: string, chip: PartChip) => `${date}|${chip}`;

export function datesInRange(start: string, end: string): string[] {
  const dates: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) dates.push(d);
  return dates;
}

export async function fetchMyAvailability(participantId: string): Promise<Set<string>> {
  const { data, error } = await getSupabase()
    .from("availabilities")
    .select("date, chip")
    .eq("participant_id", participantId)
    .returns<{ date: string; chip: PartChip }[]>();
  if (error) throw error;
  return new Set((data ?? []).map((r) => slotKey(r.date, r.chip)));
}

export async function saveAvailability(roomId: string, selected: Set<string>) {
  const items = [...selected].map((key) => {
    const [date, chip] = key.split("|");
    return { date, chip };
  });
  const { error } = await getSupabase().rpc("save_availability", { p_room_id: roomId, p_items: items });
  if (error) throw error;
}
