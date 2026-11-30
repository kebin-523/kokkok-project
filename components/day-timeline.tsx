"use client";

// 화면 8. 타임라인 + 지도 — PRD 7-4, DESIGN 8장 화면 8
import { useCallback, useEffect, useMemo, useState } from "react";
import { CircleCheck, Link as LinkIcon, Minus, Navigation, Plus } from "lucide-react";
import { CourseMap } from "@/components/course-map";
import { fetchCourse, setSlotDuration, type CourseData } from "@/lib/course";
import { formatKoreanDate, formatKoreanTime } from "@/lib/date";
import { safeUrl } from "@/lib/places";
import type { Participant, Room } from "@/lib/room";
import {
  DURATION_MAX,
  DURATION_MIN,
  DURATION_STEP,
  buildTimeline,
  directionsUrl,
  formatDuration,
  formatRange,
  itemState,
  timelinePhase,
  type ItemState,
} from "@/lib/timeline";

const TICK_MS = 30_000; // "지금 갈 곳"을 30초마다 다시 계산

export function DayTimeline({
  room,
  me,
  onToast,
}: {
  room: Room;
  me: Participant;
  onToast: (message: string) => void;
}) {
  const isHost = me.role === "host";
  const [course, setCourse] = useState<CourseData | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [busySlot, setBusySlot] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  const reload = useCallback(async () => {
    try {
      setCourse(await fetchCourse(room.id));
    } catch (err) {
      console.error("[timeline] load", err);
      setLoadError(true);
    }
  }, [room.id]);

  useEffect(() => {
    let active = true;
    fetchCourse(room.id)
      .then((c) => active && setCourse(c))
      .catch((err) => {
        console.error("[timeline] load", err);
        if (active) setLoadError(true);
      });
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [room.id]);

  const items = useMemo(() => (course ? buildTimeline(room, course) : []), [room, course]);
  const states = useMemo<ItemState[]>(() => items.map((_, i) => itemState(items, i, now)), [items, now]);
  const phase = timelinePhase(items, now);
  const nowIndex = states.indexOf("now");

  async function changeDuration(slotId: string, minutes: number) {
    setBusySlot(slotId);
    try {
      await setSlotDuration(slotId, minutes);
      await reload();
    } catch (err) {
      console.error("[timeline] duration", err);
      onToast("소요 시간을 바꾸지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setBusySlot(null);
    }
  }

  if (loadError) {
    return (
      <p role="alert" className="px-gutter pt-6 text-body2 text-error">
        코스를 불러오지 못했어요. 화면을 다시 열어 주세요.
      </p>
    );
  }
  if (!course) {
    return (
      <p role="status" className="px-gutter pt-6 text-body2 text-text-tertiary">
        코스를 불러오고 있어요
      </p>
    );
  }

  return (
    <section aria-labelledby="timeline-title" className="flex flex-col">
      <CourseMap items={items} states={states} />

      <div className="flex flex-col gap-4 px-gutter pt-6 pb-10">
        <div className="flex flex-col gap-1">
          <h2 id="timeline-title" className="text-title1">
            {room.confirmed_date ? formatKoreanDate(room.confirmed_date) : ""} 코스
          </h2>
          {/* 첫 칸 시작 전 / 마지막 칸 끝난 뒤 안내 (2026-12-01 결정 · DESIGN 12장 #5) */}
          <p className="text-body2 text-text-secondary">
            {phase === "before" && room.confirmed_date && room.confirmed_start_time
              ? `${formatKoreanDate(room.confirmed_date)} ${formatKoreanTime(room.confirmed_start_time)}에 시작해요`
              : phase === "after"
                ? "오늘 코스가 끝났어요"
                : "지금 갈 곳을 보여 드려요"}
          </p>
        </div>

        <ol className="flex flex-col">
          {items.map((item, i) => {
            const state = states[i];
            const isLast = i === items.length - 1;
            // 지금 갈 곳까지의 선은 --purple-500, 나머지는 --color-border (DESIGN 8장)
            const lineDone = nowIndex >= 0 && i < nowIndex;
            const nav = item.place ? directionsUrl(item.place) : null;
            const link = item.place?.source === "link" ? safeUrl(item.place.external_url) : null;
            const emphasized = state === "now";
            const target = nav ?? link;
            return (
              <li key={item.slot.id} className="relative flex gap-3 pb-4 last:pb-0">
                {/* 세로선 */}
                {!isLast && (
                  <span
                    aria-hidden
                    className={`absolute top-6 bottom-0 left-3 w-0 border-l-2 ${lineDone ? "border-purple-500" : "border-border"}`}
                  />
                )}
                <span
                  aria-hidden
                  className={`relative z-10 mt-4 flex size-6 shrink-0 items-center justify-center rounded-full text-caption font-semibold tabular-nums ${
                    state === "past" ? "bg-gray-300 text-gray-900" : "bg-primary text-white"
                  }`}
                >
                  {i + 1}
                </span>

                <article
                  aria-current={emphasized ? "step" : undefined}
                  className={[
                    "flex min-w-0 flex-1 flex-col gap-2 rounded-lg p-4",
                    emphasized && "bg-primary text-white shadow-float",
                    state === "next" && "bg-primary-subtle ring-2 ring-purple-500",
                    state === "upcoming" && "bg-surface shadow-card",
                    state === "past" && "bg-surface opacity-45 shadow-card",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    {emphasized && (
                      <span className="rounded-full bg-white px-2 text-caption font-semibold text-primary">지금</span>
                    )}
                    {state === "next" && (
                      <span className="rounded-full bg-primary px-2 text-caption font-semibold text-white">다음</span>
                    )}
                    <span
                      className={`flex items-center gap-1 text-body2 tabular-nums ${emphasized ? "text-white" : "text-text-secondary"}`}
                    >
                      {state === "past" && <CircleCheck size={16} aria-hidden />}
                      {formatRange(item.start, item.end)}
                      {state === "past" && <span className="sr-only">(지난 칸)</span>}
                    </span>
                  </div>
                  <span className={`text-caption ${emphasized ? "text-white" : "text-text-tertiary"}`}>
                    {item.slot.name} · {formatDuration(item.slot.duration_minutes)}
                  </span>
                  <h3 className="text-title2 break-words">{item.place?.name ?? "장소 미정"}</h3>

                  {target && (emphasized || state === "next") && (
                    <a
                      href={target}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`flex h-touch items-center justify-center gap-2 self-start rounded-md px-4 text-body2 font-semibold ${
                        emphasized ? "bg-white text-primary" : "bg-primary-subtle text-primary"
                      }`}
                    >
                      {nav ? <Navigation size={20} aria-hidden /> : <LinkIcon size={20} aria-hidden />}
                      {nav ? "길찾기" : "링크 열기"}
                    </a>
                  )}

                  {isHost && state !== "past" && (
                    <div className="flex items-center gap-2" role="group" aria-label={`${item.slot.name} 소요 시간`}>
                      <button
                        type="button"
                        aria-label="30분 줄이기"
                        disabled={busySlot !== null || item.slot.duration_minutes <= DURATION_MIN}
                        onClick={() => changeDuration(item.slot.id, item.slot.duration_minutes - DURATION_STEP)}
                        className={`flex size-touch items-center justify-center rounded-full border disabled:opacity-40 ${
                          emphasized ? "border-white text-white" : "border-border text-text-secondary"
                        }`}
                      >
                        <Minus size={20} aria-hidden />
                      </button>
                      <span className={`text-caption tabular-nums ${emphasized ? "text-white" : "text-text-secondary"}`}>
                        {formatDuration(item.slot.duration_minutes)}
                      </span>
                      <button
                        type="button"
                        aria-label="30분 늘리기"
                        disabled={busySlot !== null || item.slot.duration_minutes >= DURATION_MAX}
                        onClick={() => changeDuration(item.slot.id, item.slot.duration_minutes + DURATION_STEP)}
                        className={`flex size-touch items-center justify-center rounded-full border disabled:opacity-40 ${
                          emphasized ? "border-white text-white" : "border-border text-text-secondary"
                        }`}
                      >
                        <Plus size={20} aria-hidden />
                      </button>
                    </div>
                  )}
                </article>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
