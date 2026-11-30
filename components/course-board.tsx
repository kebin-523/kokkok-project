"use client";

// 화면 5. 코스 칸 — PRD 7-3, DESIGN 7-5 CourseSlot
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  Clock,
  GripVertical,
  Plus,
  Trash2,
} from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import {
  SLOT_NAME_MAX,
  addSlot,
  deleteSlot,
  fetchCourse,
  moveSlot,
  setSlotFolded,
  type CourseData,
  type CourseSlot,
} from "@/lib/course";
import { formatKoreanDate, formatKoreanTime } from "@/lib/date";
import type { Room } from "@/lib/room";

export function CourseBoard({
  room,
  isHost,
  onToast,
}: {
  room: Room;
  isHost: boolean;
  onToast: (message: string) => void;
}) {
  const [course, setCourse] = useState<CourseData | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [foldedOpen, setFoldedOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<CourseSlot | null>(null);

  const reload = useCallback(async () => {
    try {
      setCourse(await fetchCourse(room.id));
    } catch (err) {
      console.error("[course] load", err);
      setLoadError(true);
    }
  }, [room.id]);

  useEffect(() => {
    let active = true;
    fetchCourse(room.id)
      .then((data) => active && setCourse(data))
      .catch((err) => {
        console.error("[course] load", err);
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [room.id]);

  // 편집 동작 공통: 실행 → 다시 불러오기 → 토스트
  async function run(action: () => Promise<void>, done: string) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      await reload();
      if (done) onToast(done);
    } catch (err) {
      console.error("[course] edit", err);
      onToast("바꾸지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setBusy(false);
    }
  }

  if (loadError) {
    return (
      <p role="alert" className="px-gutter pt-6 text-body2 text-error">
        코스 칸을 불러오지 못했어요. 화면을 다시 열어 주세요.
      </p>
    );
  }

  return (
    <section aria-labelledby="course-title" className="flex flex-col gap-6 px-gutter pt-6 pb-10">
      <div className="flex flex-col gap-2">
        <h2 id="course-title" className="text-title1">
          어디로 갈까요?
        </h2>
        {room.confirmed_date && room.confirmed_start_time && (
          <p className="flex items-center gap-1 text-body2 font-semibold tabular-nums">
            <Clock size={16} aria-hidden className="shrink-0 text-primary" />
            {formatKoreanDate(room.confirmed_date)} {formatKoreanTime(room.confirmed_start_time)}부터
          </p>
        )}
        <p className="text-body2 text-text-secondary">칸마다 가고 싶은 곳을 제안하고 콕 찍어요.</p>
      </div>

      {reordering && (
        <div className="flex items-center justify-between gap-2 rounded-md bg-primary-subtle px-4 py-2">
          <p className="text-body2 text-primary">위·아래 버튼으로 순서를 바꿔요</p>
          <Button type="button" variant="ghost" size="m" onClick={() => setReordering(false)}>
            다 했어요
          </Button>
        </div>
      )}

      {!course ? (
        <p role="status" className="text-body2 text-text-tertiary">
          코스 칸을 불러오고 있어요
        </p>
      ) : (
        <>
          {course.visible.length === 0 ? (
            <p className="text-body2 text-text-secondary">
              코스 칸이 없어요. {isHost ? "칸을 추가해 주세요." : "제안자가 칸을 추가하면 보여요."}
            </p>
          ) : (
            <ol className="flex flex-col gap-6">
              {course.visible.map((slot, i) => (
                <li key={slot.id}>
                  <SlotSection
                    slot={slot}
                    count={course.placeCount.get(slot.id) ?? 0}
                    isHost={isHost}
                    reordering={reordering}
                    busy={busy}
                    isFirst={i === 0}
                    isLast={i === course.visible.length - 1}
                    onStartReorder={() => setReordering(true)}
                    onMove={(dir) => run(() => moveSlot(slot.id, dir), "")}
                    onFold={() => run(() => setSlotFolded(slot.id, course, true), "칸을 접어 뒀어요")}
                    onDelete={() => setDeleting(slot)}
                  />
                </li>
              ))}
            </ol>
          )}

          {isHost && !reordering && (
            <Button type="button" variant="ghost" size="m" className="self-start" onClick={() => setAdding(true)}>
              <Plus size={20} aria-hidden />칸 추가
            </Button>
          )}

          {course.folded.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              <button
                type="button"
                aria-expanded={foldedOpen}
                aria-controls="folded-slots"
                onClick={() => setFoldedOpen((v) => !v)}
                className="flex min-h-touch items-center justify-between text-body2 text-text-secondary"
              >
                <span>
                  시간대에 맞지 않는 칸 {course.folded.length}개 · {foldedOpen ? "접기" : "펼치기"}
                </span>
                {foldedOpen ? <ChevronUp size={20} aria-hidden /> : <ChevronDown size={20} aria-hidden />}
              </button>
              {foldedOpen && (
                <ul id="folded-slots" className="flex flex-col gap-2">
                  {course.folded.map((slot) => (
                    <li key={slot.id} className="flex items-center justify-between gap-2 rounded-lg bg-gray-50 p-4">
                      <div className="flex flex-col">
                        <span className="text-title2 text-text-tertiary">{slot.name}</span>
                        <span className="text-caption text-text-tertiary">접어 둔 칸에는 장소를 제안할 수 없어요</span>
                      </div>
                      {isHost && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="m"
                          disabled={busy}
                          onClick={() => run(() => setSlotFolded(slot.id, course, false), "코스에 넣었어요")}
                          className="shrink-0"
                        >
                          코스에 넣기
                        </Button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}

      {adding && course && (
        <AddSlotSheet
          onClose={() => setAdding(false)}
          onAdd={(name) =>
            run(async () => {
              await addSlot(room.id, course, name);
              setAdding(false);
            }, "칸을 추가했어요")
          }
          busy={busy}
        />
      )}

      {deleting && (
        <BottomSheet
          title={`'${deleting.name}' 칸을 지울까요?`}
          onClose={() => setDeleting(null)}
          footer={
            <Button
              type="button"
              className="w-full"
              loading={busy}
              onClick={() =>
                run(async () => {
                  await deleteSlot(deleting.id);
                  setDeleting(null);
                }, "칸을 지웠어요")
              }
            >
              지우기
            </Button>
          }
        >
          <p className="text-body2 text-text-secondary">이 칸의 장소 후보와 콕도 함께 지워져요.</p>
        </BottomSheet>
      )}
    </section>
  );
}

function SlotSection({
  slot,
  count,
  isHost,
  reordering,
  busy,
  isFirst,
  isLast,
  onStartReorder,
  onMove,
  onFold,
  onDelete,
}: {
  slot: CourseSlot;
  count: number;
  isHost: boolean;
  reordering: boolean;
  busy: boolean;
  isFirst: boolean;
  isLast: boolean;
  onStartReorder: () => void;
  onMove: (dir: -1 | 1) => void;
  onFold: () => void;
  onDelete: () => void;
}) {
  const iconButton = "flex size-touch shrink-0 items-center justify-center rounded-md text-text-tertiary disabled:text-text-disabled";
  return (
    <section aria-label={`${slot.name} 칸`} className="flex flex-col gap-3">
      <header className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <h3 className="truncate text-title2">{slot.name}</h3>
          <span className="shrink-0 text-caption text-text-tertiary tabular-nums">후보 {count}곳</span>
        </div>
        {isHost &&
          (reordering ? (
            <div className="flex items-center">
              <button
                type="button"
                className={iconButton}
                aria-label={`${slot.name} 칸 위로`}
                disabled={busy || isFirst}
                onClick={() => onMove(-1)}
              >
                <ArrowUp size={20} aria-hidden />
              </button>
              <button
                type="button"
                className={iconButton}
                aria-label={`${slot.name} 칸 아래로`}
                disabled={busy || isLast}
                onClick={() => onMove(1)}
              >
                <ArrowDown size={20} aria-hidden />
              </button>
              <Button type="button" variant="ghost" size="m" disabled={busy} onClick={onFold}>
                접기
              </Button>
            </div>
          ) : (
            <div className="flex items-center">
              <button type="button" className={iconButton} aria-label="칸 순서 바꾸기" onClick={onStartReorder}>
                <GripVertical size={20} aria-hidden />
              </button>
              <button type="button" className={iconButton} aria-label={`${slot.name} 칸 지우기`} onClick={onDelete}>
                <Trash2 size={20} aria-hidden />
              </button>
            </div>
          ))}
      </header>

      {!reordering && (
        <div className="flex flex-col items-start gap-2 rounded-lg border border-dashed border-border p-4">
          {count === 0 && (
            <p className="text-body2 text-text-secondary">아직 후보가 없어요. 가고 싶은 곳을 제안해 보세요</p>
          )}
          {/* TODO: 화면 6 (후보 추가)에서 연결. 그 전까지는 누를 수 없게 둔다 */}
          <Button type="button" variant="ghost" size="m" disabled className="-ml-4">
            <Plus size={20} aria-hidden />
            장소 제안하기
          </Button>
        </div>
      )}
    </section>
  );
}

function AddSlotSheet({
  onClose,
  onAdd,
  busy,
}: {
  onClose: () => void;
  onAdd: (name: string) => void;
  busy: boolean;
}) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");

  function submit(e?: FormEvent) {
    e?.preventDefault();
    const value = name.trim();
    if (!value) return setError("칸 이름을 입력해 주세요");
    if (value.length > SLOT_NAME_MAX) return setError(`칸 이름은 ${SLOT_NAME_MAX}자까지 쓸 수 있어요`);
    setError("");
    onAdd(value);
  }

  return (
    <BottomSheet
      title="칸 추가"
      onClose={onClose}
      footer={
        <Button type="button" className="w-full" loading={busy} onClick={() => submit()}>
          추가하기
        </Button>
      }
    >
      <form onSubmit={submit} noValidate className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <label htmlFor="field-slot-name" className="text-body2 font-semibold">
            칸 이름
          </label>
          <span className="text-caption text-text-tertiary tabular-nums">
            {name.trim().length}/{SLOT_NAME_MAX}
          </span>
        </div>
        <input
          id="field-slot-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={SLOT_NAME_MAX}
          placeholder="예: 산책"
          autoComplete="off"
          enterKeyHint="done"
          aria-invalid={Boolean(error)}
          aria-describedby="slot-name-help"
          className={[
            "h-control-l w-full rounded-md border bg-surface px-4 text-body1 outline-none placeholder:text-text-disabled",
            error ? "border-2 border-error" : "border-border focus:border-2 focus:border-purple-500",
          ].join(" ")}
        />
        {error ? (
          <p id="slot-name-help" className="flex items-center gap-1 text-caption text-error">
            <CircleAlert size={16} aria-hidden className="shrink-0" />
            {error}
          </p>
        ) : (
          <p id="slot-name-help" className="text-caption text-text-tertiary">
            코스 맨 뒤에 추가돼요. 기본 소요 시간은 1시간이에요.
          </p>
        )}
      </form>
    </BottomSheet>
  );
}
