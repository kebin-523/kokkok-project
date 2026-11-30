// 당일 타임라인 계산 (화면 8). 저장하지 않고 계산한다 (DB.md 6장)
// - 확정 시작 시간부터 표시 칸의 소요 시간을 순서대로 더한다. 이동 시간은 계산하지 않는다 (PRD 7-4)
// - "지금 갈 곳"은 현재 한국 시각이 포함된 칸 (별도 저장 없음)
import type { CourseData, CourseSlot } from "@/lib/course";
import type { Place } from "@/lib/places";
import type { Room } from "@/lib/room";

export const DURATION_STEP = 30; // 소요 시간 조정 단위(분) · 2026-12-01 결정
export const DURATION_MIN = 30;
export const DURATION_MAX = 240;

export type ItemState = "past" | "now" | "next" | "upcoming";

export type TimelineItem = {
  slot: CourseSlot;
  place: Place | null;
  /** 한국 시간 기준 시각(epoch ms) */
  start: number;
  end: number;
};

export type TimelinePhase = "before" | "during" | "after";

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 'YYYY-MM-DD' + 'HH:MM(:SS)'를 한국 시간으로 해석한 epoch ms */
export function kstToEpoch(date: string, time: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  return Date.UTC(y, m - 1, d, hh, mm) - KST_OFFSET_MS;
}

/** epoch ms → 한국 시간 'HH:MM' */
export function epochToKstHHMM(ms: number): string {
  const d = new Date(ms + KST_OFFSET_MS);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/** 타임라인 대상: 접지 않은 칸 (당일 코스 단계에서는 모두 확정돼 있다 · DB.md 6장) */
export function buildTimeline(room: Room, course: CourseData): TimelineItem[] {
  if (!room.confirmed_date || !room.confirmed_start_time) return [];
  let cursor = kstToEpoch(room.confirmed_date, room.confirmed_start_time);
  return course.visible.map((slot) => {
    const place = (course.places.get(slot.id) ?? []).find((p) => p.id === slot.confirmed_place_id) ?? null;
    const start = cursor;
    const end = start + slot.duration_minutes * 60_000;
    cursor = end;
    return { slot, place, start, end };
  });
}

export function timelinePhase(items: TimelineItem[], now: number): TimelinePhase {
  if (items.length === 0 || now < items[0].start) return "before";
  if (now >= items[items.length - 1].end) return "after";
  return "during";
}

/** 칸 상태. 첫 칸 시작 전에는 첫 칸을 "다음 갈 곳"(next)으로 (2026-12-01 결정) */
export function itemState(items: TimelineItem[], index: number, now: number): ItemState {
  const item = items[index];
  if (now >= item.end) return "past";
  if (now >= item.start) return "now";
  if (index === 0 && timelinePhase(items, now) === "before") return "next";
  return "upcoming";
}

/** 오후 2:00–3:30 처럼 시작–종료를 짧게 */
export function formatRange(start: number, end: number): string {
  const part = (ms: number) => {
    const [h, m] = epochToKstHHMM(ms).split(":").map(Number);
    return { period: h < 12 ? "오전" : "오후", text: `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")}` };
  };
  const a = part(start);
  const b = part(end);
  return a.period === b.period ? `${a.period} ${a.text}–${b.text}` : `${a.period} ${a.text}–${b.period} ${b.text}`;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m}분`;
  return m ? `${h}시간 ${m}분` : `${h}시간`;
}

/** 길찾기 링크: 검색 후보는 카카오맵 길찾기(도착지=장소ID), 링크 후보는 붙여넣은 링크 */
export function directionsUrl(place: Place): string | null {
  if (place.source === "search" && place.external_place_id) {
    // 공식 가이드 "지도 URL": https://map.kakao.com/link/to/장소ID
    return `https://map.kakao.com/link/to/${encodeURIComponent(place.external_place_id)}`;
  }
  return null;
}
