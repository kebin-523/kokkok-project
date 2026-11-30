-- 화면 8 (타임라인) — 2026-12-01 결정 반영
-- 칸별 소요 시간은 제안자가 30분 단위, 30분~4시간 사이로 바꿀 수 있다 (PRD 7-4)
-- 수정 권한(제안자, 시간 확정 후)은 20261201040000_course_slots_edit.sql의 정책을 그대로 쓴다
alter table public.course_slots
  add constraint course_slots_duration_range check (
    duration_minutes between 30 and 240 and duration_minutes % 30 = 0
  );
