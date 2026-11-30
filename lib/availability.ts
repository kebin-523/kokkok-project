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

export type AvailabilityRow = { participant_id: string; date: string; chip: PartChip };

/** 방 전체 가능 시간 (방 참여자만 읽을 수 있음 · 화면 4 히트맵) */
export async function fetchRoomAvailabilities(roomId: string): Promise<AvailabilityRow[]> {
  const { data, error } = await getSupabase()
    .from("availabilities")
    .select("participant_id, date, chip")
    .eq("room_id", roomId)
    .returns<AvailabilityRow[]>();
  if (error) throw error;
  return data ?? [];
}

/**
 * 날짜 × chip별 가능한 참여자 id 목록. 하루 종일은 그날 오전·오후·저녁이 다 있는 사람 (DB.md 6장)
 * 키: 'YYYY-MM-DD|chip'
 */
export function availableByCell(rows: AvailabilityRow[]): Map<string, Set<string>> {
  const cells = new Map<string, Set<string>>();
  const add = (key: string, pid: string) => {
    if (!cells.has(key)) cells.set(key, new Set());
    cells.get(key)!.add(pid);
  };
  rows.forEach((r) => add(`${r.date}|${r.chip}`, r.participant_id));

  const dates = new Set(rows.map((r) => r.date));
  dates.forEach((date) => {
    const parts = PART_CHIPS.map((c) => cells.get(`${date}|${c}`) ?? new Set<string>());
    parts[0].forEach((pid) => {
      if (parts.every((set) => set.has(pid))) add(`${date}|all_day`, pid);
    });
  });
  return cells;
}
