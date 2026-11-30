// 고정 기준값 — DB.md 4장과 DB 함수(supabase/migrations)에 같은 값을 쓴다. 바꾸려면 PRD부터 고친다.

/** 약속 이름 최대 글자 수 (2026-12-01 결정) */
export const ROOM_NAME_MAX = 20;
/** 닉네임 최대 글자 수 (2026-12-01 결정) */
export const NICKNAME_MAX = 10;
/** 날짜 후보 범위 최대 일수, 시작·끝 포함 (2026-12-01 결정) */
export const DATE_RANGE_MAX_DAYS = 14;

/** chip 시간 범위 (DB.md 4-1) */
export const TIME_CHIPS = [
  { id: "all_day", label: "하루 종일", start: "10:00", end: "22:00" },
  { id: "morning", label: "오전", start: "10:00", end: "13:00" },
  { id: "afternoon", label: "오후", start: "13:00", end: "18:00" },
  { id: "evening", label: "저녁", start: "18:00", end: "22:00" },
] as const;
export type TimeChip = (typeof TIME_CHIPS)[number]["id"];

/** 칸별 기본 소요 시간(분) (DB.md 4-3) */
export const SLOT_DEFAULT_MINUTES = {
  lunch: 60,
  cafe: 90,
  shopping: 120,
  dinner: 120,
  custom: 60,
} as const;
export type SlotKind = keyof typeof SLOT_DEFAULT_MINUTES;

/** 캐릭터 id 12종 (DB.md 4-4 · DESIGN 7-9) — 그림은 public/characters/{id}.svg (kokkok-characters 원본 그대로) */
export const CHARACTER_IDS = [
  "red-circle",
  "red-diamond",
  "orange-squircle",
  "orange-triangle",
  "yellow-hex",
  "yellow-drop",
  "green-arch",
  "green-trapezoid",
  "sky-octagon",
  "sky-capsule",
  "pink-clover",
  "pink-leaf",
] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

/** 시작 시간 세부 조정 단위(분): chip 범위 안, chip 끝 시각 제외 (2026-12-01 결정 · DB.md 10장 #17) */
export const START_TIME_STEP_MINUTES = 30;

/**
 * 코스 칸 기준표 (DB.md 4-2 · PRD 7-3 초안). 확정 chip별로 표시할 기본 칸과 순서.
 * DB 함수 confirm_time과 같은 값이다. 나머지 기본 칸은 접어둔다.
 */
export const COURSE_TEMPLATE: Record<TimeChip, SlotKind[]> = {
  all_day: ["lunch", "cafe", "shopping", "dinner"],
  morning: ["cafe", "lunch"],
  afternoon: ["cafe", "shopping"],
  evening: ["dinner", "cafe"],
};
