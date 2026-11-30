"use client";

// 화면 3. 가능한 시간 선택 (전원) — PRD 7-2, DESIGN 7-2 Chip
import { useEffect, useState } from "react";
import { Check, CircleCheck, Users } from "lucide-react";
import { BottomBar } from "@/components/bottom-bar";
import { Button } from "@/components/button";
import { TIME_CHIPS } from "@/lib/constants";
import { formatKoreanDate } from "@/lib/date";
import {
  PART_CHIPS,
  datesInRange,
  fetchMyAvailability,
  saveAvailability,
  slotKey,
  type PartChip,
} from "@/lib/availability";
import type { Participant, Room } from "@/lib/room";

type ChipId = (typeof TIME_CHIPS)[number]["id"];

// 시간 범위 안내 (예: 오전 10–13시). 값은 lib/constants.ts (DB.md 4-1)
const hour = (hhmm: string) => Number(hhmm.slice(0, 2));
const RANGES = TIME_CHIPS.filter((c) => c.id !== "all_day").map((c) => ({
  label: c.label,
  time: `${hour(c.start)}–${hour(c.end)}시`,
}));

function sameSet(a: Set<string>, b: Set<string>) {
  return a.size === b.size && [...a].every((k) => b.has(k));
}

export function AvailabilityPicker({
  room,
  me,
  participants,
  onSaved,
  onToast,
}: {
  room: Room;
  me: Participant;
  participants: Participant[];
  onSaved: () => Promise<void>;
  onToast: (message: string) => void;
}) {
  const dates = datesInRange(room.date_start, room.date_end);
  const [saved, setSaved] = useState<Set<string> | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetchMyAvailability(me.id)
      .then((set) => {
        if (!active) return;
        setSaved(set);
        setSelected(new Set(set));
      })
      .catch((err) => {
        console.error("[availability] load", err);
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [me.id]);

  const submittedBefore = Boolean(me.availability_submitted_at);
  const submittedCount = participants.filter((p) => p.availability_submitted_at).length;
  const changed = saved ? !sameSet(saved, selected) : false;

  function isOn(date: string, chip: ChipId) {
    if (chip === "all_day") return PART_CHIPS.every((c) => selected.has(slotKey(date, c)));
    return selected.has(slotKey(date, chip));
  }

  function toggle(date: string, chip: ChipId) {
    const next = new Set(selected);
    if (chip === "all_day") {
      // 하루 종일 = 오전·오후·저녁 전체 선택/해제 바로가기
      const allOn = isOn(date, "all_day");
      PART_CHIPS.forEach((c) => (allOn ? next.delete(slotKey(date, c)) : next.add(slotKey(date, c))));
    } else {
      const key = slotKey(date, chip as PartChip);
      if (next.has(key)) next.delete(key);
      else next.add(key);
    }
    setSelected(next);
  }

  async function submit() {
    setSaving(true);
    try {
      await saveAvailability(room.id, selected);
      setSaved(new Set(selected));
      onToast(submittedBefore ? "가능한 시간을 저장했어요" : "가능한 시간을 제출했어요");
      await onSaved();
    } catch (err) {
      console.error("[availability] save", err);
      onToast("저장하지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setSaving(false);
    }
  }

  if (loadError) {
    return (
      <p role="alert" className="px-gutter pt-6 text-body2 text-error">
        내가 고른 시간을 불러오지 못했어요. 화면을 다시 열어 주세요.
      </p>
    );
  }

  return (
    <>
      <section aria-labelledby="availability-title" className="flex flex-1 flex-col gap-6 px-gutter pt-6 pb-8">
        {/* 위계: 제목+할 일(한 덩어리) → 참고 정보(옅은 상자) → 진행 상황(목록 머리줄) → 날짜 목록 */}
        <div className="flex flex-col gap-1">
          <h2 id="availability-title" className="text-title1">
            언제 만날 수 있어요?
          </h2>
          <p className="text-body2 text-text-secondary">되는 시간을 날짜마다 모두 골라 주세요.</p>
        </div>

        {/* 참고 정보: 시간대 이름은 굵게, 시각은 연하게 — 표처럼 읽힌다 */}
        <dl
          aria-label="시간대 안내"
          className="flex flex-wrap justify-center gap-x-4 rounded-md bg-gray-50 px-3 py-2 text-caption tabular-nums"
        >
          {RANGES.map((r) => (
            <div key={r.label} className="flex gap-1">
              <dt className="font-semibold text-text-secondary">{r.label}</dt>
              <dd className="text-text-tertiary">{r.time}</dd>
            </div>
          ))}
        </dl>

        <div className="flex flex-col">
          {/* 진행 상황: 날짜 목록의 머리줄. 숫자만 진하게, 제출 여부는 아이콘+글자로 */}
          <div className="flex min-h-touch items-center justify-between gap-2 border-b border-border">
            <p className="flex items-center gap-1 text-caption text-text-tertiary tabular-nums">
              <Users size={16} aria-hidden className="shrink-0" />
              참여자
              <span className="text-body2 font-semibold text-text-primary">
                {submittedCount}/{participants.length}명
              </span>
            </p>
            {submittedBefore && (
              <p className="flex items-center gap-1 text-caption font-semibold text-success">
                <CircleCheck size={16} aria-hidden className="shrink-0" />
                제출했어요
              </p>
            )}
          </div>

        <ul className="flex flex-col">
          {dates.map((date) => {
            const labelId = `date-${date}`;
            return (
              <li key={date} className="flex flex-col gap-1 border-b border-border py-3 last:border-b-0">
                <span id={labelId} className="text-body2 font-semibold tabular-nums">
                  {formatKoreanDate(date)}
                </span>
                <div role="group" aria-labelledby={labelId} className="flex flex-wrap gap-x-1">
                  {TIME_CHIPS.map((chip) => {
                    const on = isOn(date, chip.id);
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        aria-pressed={on}
                        disabled={!saved}
                        onClick={() => toggle(date, chip.id)}
                        className="group flex min-h-touch items-center rounded-full"
                      >
                        <span
                          className={[
                            // 여백 상하 space-2, 좌우 space-3 (DESIGN 7-2). 누르는 영역은 바깥 버튼(min-h-touch)으로 44px 확보
                            "flex items-center gap-1 rounded-full border px-3 py-2 text-body2",
                            on
                              ? "border-purple-500 bg-primary-subtle font-semibold text-primary"
                              : "border-border bg-white font-medium text-text-secondary",
                            "group-disabled:border-transparent group-disabled:bg-disabled-bg group-disabled:text-text-disabled",
                          ].join(" ")}
                        >
                          {on && <Check size={16} aria-hidden />}
                          {chip.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
        </div>
      </section>

      <BottomBar>
        <Button
          type="button"
          className="w-full"
          loading={saving}
          disabled={!saved || (submittedBefore && !changed)}
          onClick={submit}
        >
          {submittedBefore ? "저장하기" : "제출하기"}
        </Button>
      </BottomBar>
    </>
  );
}
