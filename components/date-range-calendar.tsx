"use client";

// 날짜 후보 범위를 달력 한 장에서 고르는 입력 (화면 1).
// 첫 탭 = 시작 날짜, 두 번째 탭 = 끝 날짜. 범위가 다 골라진 뒤 다시 누르면 새로 고른다.
// 날짜는 'YYYY-MM-DD' 문자열(한국 시간 기준)로만 다룬다.

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, daysInclusive, formatKoreanDate } from "@/lib/date";

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

type Props = {
  /** 오류 시 포커스를 옮길 수 있도록 지금 탭으로 갈 수 있는 날짜 버튼에 붙는 id */
  id: string;
  today: string;
  start: string;
  end: string;
  maxDays: number;
  invalid?: boolean;
  describedBy?: string;
  onChange: (start: string, end: string) => void;
};

function ymd(y: number, m: number, d: number) {
  // m은 0부터 시작
  return new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
}

function monthOf(date: string) {
  const [y, m] = date.split("-").map(Number);
  return { y, m: m - 1 };
}

function shiftMonth(view: { y: number; m: number }, delta: number) {
  const d = new Date(Date.UTC(view.y, view.m + delta, 1));
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
}

/** 달력 한 장의 칸들. 1일 앞쪽 빈칸은 null */
function monthCells(view: { y: number; m: number }): (string | null)[] {
  const firstWeekday = new Date(Date.UTC(view.y, view.m, 1)).getUTCDay();
  const days = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const cells: (string | null)[] = Array(firstWeekday).fill(null);
  for (let d = 1; d <= days; d++) cells.push(ymd(view.y, view.m, d));
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function DateRangeCalendar({ id, today, start, end, maxDays, invalid, describedBy, onChange }: Props) {
  const [view, setView] = useState(() => monthOf(start || today));
  const [focused, setFocused] = useState(start || today);
  const gridRef = useRef<HTMLDivElement>(null);
  // 키보드로 옮긴 날짜 — 렌더(달 넘김 포함)가 끝난 뒤 그 버튼으로 포커스한다
  const pendingFocus = useRef<string | null>(null);

  useEffect(() => {
    const date = pendingFocus.current;
    if (!date) return;
    pendingFocus.current = null;
    gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${date}"]`)?.focus();
  });

  // 시작만 골라진 상태 = 끝 날짜를 고르는 중
  const pickingEnd = Boolean(start) && !end;
  const lastSelectable = pickingEnd ? addDays(start, maxDays - 1) : null;

  function isDisabled(date: string) {
    if (date < today) return true;
    // 끝을 고르는 중엔 시작 이전 날짜는 '새 시작'으로 받아 주고, 최대 일수를 넘는 뒤쪽만 막는다
    if (lastSelectable && date > lastSelectable) return true;
    return false;
  }

  function select(date: string) {
    if (isDisabled(date)) return;
    if (!pickingEnd) onChange(date, "");
    else if (date < start) onChange(date, "");
    else onChange(start, date);
    setFocused(date);
  }

  const todayMonth = monthOf(today);
  const canGoPrev = view.y > todayMonth.y || (view.y === todayMonth.y && view.m > todayMonth.m);

  function moveFocus(date: string) {
    if (date < today) date = today;
    pendingFocus.current = date;
    setFocused(date);
    const target = monthOf(date);
    if (target.y !== view.y || target.m !== view.m) setView(target);
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, date: string) {
    const step: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key in step) {
      e.preventDefault();
      moveFocus(addDays(date, step[e.key]));
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      const [y, m, d] = date.split("-").map(Number);
      const next = shiftMonth({ y, m: m - 1 }, e.key === "PageUp" ? -1 : 1);
      const lastDay = new Date(Date.UTC(next.y, next.m + 1, 0)).getUTCDate();
      moveFocus(ymd(next.y, next.m, Math.min(d, lastDay)));
    }
  }

  const cells = monthCells(view);
  // 지금 보이는 달에 포커스 날짜가 없으면 첫 선택 가능한 날짜가 탭 대상이 된다
  const visible = cells.filter((c): c is string => c !== null);
  const tabTarget = visible.includes(focused)
    ? focused
    : (visible.find((c) => !isDisabled(c)) ?? visible[0]);

  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));

  const rangeEnd = end || null;
  const hasRange = Boolean(start && rangeEnd && rangeEnd !== start);

  return (
    <div
      className={[
        // 좌우 여백은 2만 — 375px 화면에서도 날짜 칸이 터치 최소 44px을 넘게
        "rounded-lg bg-surface px-2 py-4 shadow-card",
        invalid ? "ring-2 ring-error" : "",
      ].join(" ")}
    >
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setView(shiftMonth(view, -1))}
          disabled={!canGoPrev}
          aria-label="이전 달"
          className="flex size-touch items-center justify-center rounded-full text-text-secondary active:bg-gray-100 disabled:text-text-disabled"
        >
          <ChevronLeft size={20} aria-hidden />
        </button>
        <h3 aria-live="polite" className="text-title2 tabular-nums">
          {view.y}년 {view.m + 1}월
        </h3>
        <button
          type="button"
          onClick={() => setView(shiftMonth(view, 1))}
          aria-label="다음 달"
          className="flex size-touch items-center justify-center rounded-full text-text-secondary active:bg-gray-100"
        >
          <ChevronRight size={20} aria-hidden />
        </button>
      </div>

      <div
        ref={gridRef}
        role="grid"
        aria-label={`${view.y}년 ${view.m + 1}월`}
        aria-describedby={describedBy}
        className="flex flex-col gap-1"
      >
        <div role="row" className="grid grid-cols-7">
          {WEEKDAYS.map((w) => (
            <span
              key={w}
              role="columnheader"
              className="flex h-8 items-center justify-center text-caption text-text-tertiary"
            >
              {w}
            </span>
          ))}
        </div>

        {weeks.map((week, wi) => (
          <div key={wi} role="row" className="grid grid-cols-7">
            {week.map((date, di) => {
              if (!date) return <span key={di} role="gridcell" />;

              const isStart = date === start;
              const isEnd = date === rangeEnd;
              const isEndpoint = isStart || isEnd;
              const inside = hasRange && date > start && date < rangeEnd!;
              const disabled = isDisabled(date);
              const isToday = date === today;
              const day = Number(date.slice(8));

              const label = [
                formatKoreanDate(date),
                isToday ? "오늘" : "",
                isStart ? "시작 날짜" : "",
                isEnd ? "끝 날짜" : "",
              ]
                .filter(Boolean)
                .join(", ");

              return (
                <div key={date} role="gridcell" className="relative flex h-touch items-center justify-center">
                  {/* 범위 띠 — 시작/끝 칸은 안쪽 절반만 칠한다 */}
                  {(inside || (hasRange && isStart) || (hasRange && isEnd)) && (
                    <span
                      aria-hidden
                      className={[
                        "absolute inset-y-0 bg-primary-subtle",
                        inside ? "inset-x-0" : isStart ? "right-0 left-1/2" : "right-1/2 left-0",
                      ].join(" ")}
                    />
                  )}
                  <button
                    type="button"
                    data-date={date}
                    tabIndex={date === tabTarget ? 0 : -1}
                    id={date === tabTarget ? id : undefined}
                    disabled={disabled}
                    aria-pressed={isEndpoint}
                    aria-label={label}
                    onClick={() => select(date)}
                    onKeyDown={(e) => onKeyDown(e, date)}
                    onFocus={() => setFocused(date)}
                    className={[
                      "relative flex size-touch items-center justify-center rounded-full text-body1 tabular-nums",
                      isEndpoint
                        ? "bg-primary font-bold text-on-primary"
                        : disabled
                          ? "text-text-disabled"
                          : "text-text-primary active:bg-purple-100",
                      // 오늘은 색이 아니라 밑줄로 표시 (색만으로 상태 구분 금지)
                      isToday && !isEndpoint ? "font-bold underline underline-offset-4" : "",
                    ].join(" ")}
                  >
                    {day}
                  </button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** 선택 요약 문구 */
export function rangeSummary(start: string, end: string, maxDays: number) {
  if (start && end) return `${formatKoreanDate(start)} ~ ${formatKoreanDate(end)}, ${daysInclusive(start, end)}일`;
  if (start) return `${formatKoreanDate(start)}부터, 끝 날짜를 골라 주세요`;
  return `시작 날짜와 끝 날짜를 차례로 눌러 주세요. 최대 ${maxDays}일까지 고를 수 있어요`;
}
