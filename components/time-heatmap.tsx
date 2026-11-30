"use client";

// 화면 4. 겹치는 시간 확인 + 확정 (제안자) — PRD 7-2, DESIGN 8장 화면 4
import { useEffect, useState } from "react";
import { Check, ChevronDown, ChevronUp, CircleAlert, Link as LinkIcon, Users } from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { CharacterSticker } from "@/components/character-sticker";
import { START_TIME_STEP_MINUTES, TIME_CHIPS, type TimeChip } from "@/lib/constants";
import { formatKoreanDate, formatKoreanTime, formatShortDate, timeOptions } from "@/lib/date";
import { availableByCell, datesInRange, fetchRoomAvailabilities, type AvailabilityRow } from "@/lib/availability";
import { errorMessage } from "@/lib/errors";
import { confirmTime, type Participant, type Room } from "@/lib/room";

type Cell = { date: string; chip: TimeChip };

/** 범례 색 띠: 0명 → 전원 (cellTone과 같은 순서·같은 토큰) */
const LEGEND_STEPS = ["bg-gray-100", "bg-purple-100", "bg-purple-200", "bg-purple-300", "bg-purple-400", "bg-purple-600"];

/** 가능 인원 ÷ 전체 참여자 비율에 따른 칸 색 (DESIGN 8장 화면 4 표) */
function cellTone(count: number, total: number) {
  if (count === 0 || total === 0) return "bg-gray-100 text-text-disabled";
  const ratio = count / total;
  if (ratio >= 1) return "bg-purple-600 font-semibold text-white";
  if (ratio > 0.75) return "bg-purple-400 text-gray-900";
  if (ratio > 0.5) return "bg-purple-300 text-gray-900";
  if (ratio > 0.25) return "bg-purple-200 text-gray-900";
  return "bg-purple-100 text-gray-900";
}

/**
 * 추천 후보 순서 (2026-12-01 결정 · DESIGN 8장 화면 4)
 * 되는 인원 많은 순 → 같으면 하루 종일 > 오후 > 저녁 > 오전 → 같으면 날짜가 빠른 순
 */
const CHIP_PRIORITY: Record<TimeChip, number> = { all_day: 0, afternoon: 1, evening: 2, morning: 3 };
const MAX_CANDIDATES = 3; // 추천 1개 + 다른 후보 최대 2개
const MAX_CARD_STICKERS = 4; // 카드 오른쪽 캐릭터는 최대 4개 + "+N" (DESIGN 7-9 겹쳐 놓기와 같은 규칙)

type Candidate = Cell & { count: number };

function rankCandidates(cells: Map<string, Set<string>>, dates: string[]): Candidate[] {
  const list: Candidate[] = [];
  dates.forEach((date) =>
    TIME_CHIPS.forEach((chip) => {
      const count = cells.get(`${date}|${chip.id}`)?.size ?? 0;
      if (count > 0) list.push({ date, chip: chip.id, count });
    }),
  );
  return list
    .sort(
      (a, b) =>
        b.count - a.count || CHIP_PRIORITY[a.chip] - CHIP_PRIORITY[b.chip] || a.date.localeCompare(b.date),
    )
    .slice(0, MAX_CANDIDATES);
}

const chipLabel = (id: TimeChip) => TIME_CHIPS.find((c) => c.id === id)!.label;

export function TimeHeatmap({
  room,
  me,
  participants,
  onConfirmed,
  onToast,
  onGoMine,
}: {
  room: Room;
  me: Participant;
  participants: Participant[];
  onConfirmed: () => Promise<void>;
  onToast: (message: string) => void;
  /** 내 시간 탭으로 이동 */
  onGoMine: () => void;
}) {
  const [rows, setRows] = useState<AvailabilityRow[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [selected, setSelected] = useState<Cell | null>(null);
  const [showOthers, setShowOthers] = useState(false);

  useEffect(() => {
    let active = true;
    fetchRoomAvailabilities(room.id)
      .then((data) => active && setRows(data))
      .catch((err) => {
        console.error("[heatmap] load", err);
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
    // 참여자 목록을 다시 불러오면(화면에 돌아올 때 등) 가능 시간도 다시 불러온다
  }, [room.id, participants]);

  if (loadError) {
    return (
      <p role="alert" className="px-gutter pt-6 text-body2 text-error">
        겹치는 시간을 불러오지 못했어요. 화면을 다시 열어 주세요.
      </p>
    );
  }

  const total = participants.length; // 분모는 전체 참여자 (2026-12-01 결정 · DB.md 10장 #12)
  const cells = rows ? availableByCell(rows) : new Map<string, Set<string>>();
  // 범례 숫자 예시: 실제 표에서 가장 많이 겹친 칸의 인원 (예: 1/2)
  const maxCount = Math.max(0, ...[...cells.values()].map((set) => set.size));
  const dates = datesInRange(room.date_start, room.date_end);
  const notSubmitted = participants.filter((p) => !p.availability_submitted_at);
  const submittedCount = total - notSubmitted.length;
  const iHaveNotSubmitted = !me.availability_submitted_at;

  const candidates = rows ? rankCandidates(cells, dates) : [];
  const [top, ...others] = candidates;
  const topKey = top ? `${top.date}|${top.chip}` : null;
  // 아무도 안 냈으면 빈 화면, 절반 미만이 냈으면 "아직 이르다" 안내 (2026-12-01 결정)
  const nobody = rows !== null && submittedCount === 0;
  const tooEarly = !nobody && submittedCount * 2 < total;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/r/${room.id}`);
      onToast("링크를 복사했어요");
    } catch {
      onToast("복사하지 못했어요. 주소창의 링크를 복사해 주세요");
    }
  }

  return (
    <section aria-labelledby="heatmap-title" className="flex flex-col gap-6 px-gutter pt-6 pb-10">
      {/* 위계: 제목+할 일 → (안내) → 추천 후보 → 참고 정보 → 진행 상황 → 표 */}
      <div className="flex flex-col gap-1">
        <h2 id="heatmap-title" className="text-title1">
          언제가 제일 많이 겹칠까요?
        </h2>
        <p className="text-body2 text-text-secondary">
          {nobody ? "시간이 모이면 여기서 정할 수 있어요." : "추천 시간을 고르거나, 표에서 칸을 눌러 정해요."}
        </p>
      </div>

      {nobody ? (
        // 빈 화면: 아직 아무도 시간을 안 냈을 때 — 표 대신 다음 행동을 안내
        <div className="flex flex-col items-start gap-3 rounded-lg border border-dashed border-border p-4">
          <p className="text-body1 font-semibold">아직 아무도 시간을 안 냈어요</p>
          <p className="text-body2 text-text-secondary">링크를 보내 친구들을 불러 주세요.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" size="m" onClick={copyLink}>
              <LinkIcon size={20} aria-hidden />
              링크 복사
            </Button>
            {iHaveNotSubmitted && (
              <Button type="button" variant="ghost" size="m" onClick={onGoMine}>
                내 시간 내기
              </Button>
            )}
          </div>
        </div>
      ) : (
        <>
          {tooEarly && (
            // 아직 이르다: 절반 미만이 냈을 때. 확정은 막지 않고 기다리기를 권한다
            <div role="note" className="flex items-start gap-3 rounded-md bg-gray-50 p-3">
              <CircleAlert size={20} aria-hidden className="shrink-0 text-text-tertiary" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="text-body2 text-text-secondary">
                  아직 {notSubmitted.length}명이 시간을 안 냈어요
                  <span className="text-text-tertiary"> ({notSubmitted.map((p) => p.nickname).join(", ")})</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" size="m" onClick={copyLink}>
                    <LinkIcon size={20} aria-hidden />
                    링크 다시 보내기
                  </Button>
                  {iHaveNotSubmitted && (
                    <Button type="button" variant="ghost" size="m" onClick={onGoMine}>
                      내 시간 내기
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}

          {top && (
            <RecommendCard
              candidate={top}
              total={total}
              participants={participants}
              available={cells.get(`${top.date}|${top.chip}`) ?? new Set()}
              onPick={() => setSelected({ date: top.date, chip: top.chip })}
            />
          )}

          {others.length > 0 && (
            <div className="-mt-3 flex flex-col">
              <button
                type="button"
                aria-expanded={showOthers}
                aria-controls="other-candidates"
                onClick={() => setShowOthers((v) => !v)}
                className="flex min-h-touch items-center gap-1 self-start text-body2 text-text-secondary"
              >
                다른 후보 {others.length}개 {showOthers ? "접기" : "보기"}
                {showOthers ? <ChevronUp size={20} aria-hidden /> : <ChevronDown size={20} aria-hidden />}
              </button>
              {showOthers && (
                <ul id="other-candidates" className="flex flex-col">
                  {others.map((c) => (
                    <li
                      key={`${c.date}|${c.chip}`}
                      className="flex items-center justify-between gap-2 border-b border-border py-1 last:border-b-0"
                    >
                      <span className="flex flex-col">
                        <span className="text-body2 font-semibold tabular-nums">
                          {formatKoreanDate(c.date)} {chipLabel(c.chip)}
                        </span>
                        <span className="text-caption text-text-tertiary tabular-nums">
                          {total}명 중 {c.count}명이 돼요
                        </span>
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="m"
                        onClick={() => setSelected({ date: c.date, chip: c.chip })}
                      >
                        고르기
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* 참고 정보: "진할수록 많다"를 실제 칸 색 띠로 보여주고, 숫자의 뜻을 짧게 */}
          <div
            aria-label="칸 읽는 법"
            className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-md bg-gray-50 px-3 py-2 text-caption tabular-nums"
          >
            <p className="flex items-center gap-1 text-text-tertiary">
              적음
              <span aria-hidden className="flex gap-1">
                {LEGEND_STEPS.map((tone) => (
                  // 12px 견본에 --radius-sm(8px)을 주면 동그라미가 돼 표 칸과 모양이 달라진다. 더 작은 모서리 토큰이 없어 모서리 없는 네모로
                  <span key={tone} className={`size-3 ${tone}`} />
                ))}
              </span>
              많음
              <span className="sr-only">: 칸이 진할수록 되는 사람이 많아요</span>
            </p>
            <p className="flex gap-1">
              <span className="font-semibold text-text-secondary">
                {maxCount}/{total}
              </span>
              <span className="text-text-tertiary">= 되는 사람/전체</span>
            </p>
          </div>

          <div className="flex flex-col">
            {/* 진행 상황: 표의 머리줄. 숫자만 진하게. 안 낸 사람은 "아직 이르다" 안내가 없을 때만 여기서 알린다 */}
            <div className="flex flex-col justify-center gap-1 border-b border-border py-2">
              <p className="flex items-center gap-1 text-caption text-text-tertiary tabular-nums">
                <Users size={16} aria-hidden className="shrink-0" />
                참여자
                <span className="text-body2 font-semibold text-text-primary">
                  {submittedCount}/{total}명
                </span>
                제출
              </p>
              {!tooEarly && notSubmitted.length > 0 && (
                <p className="text-caption text-text-tertiary">
                  아직 안 낸 사람: {notSubmitted.map((p) => p.nickname).join(", ")}
                </p>
              )}
            </div>

            <table
              className="w-full table-fixed border-separate border-spacing-1 tabular-nums"
              aria-describedby="heatmap-title"
            >
              {/* 날짜 열 1/4, chip 4열은 남은 폭을 똑같이 나눈다 */}
              <colgroup>
                <col className="w-1/4" />
                <col />
                <col />
                <col />
                <col />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col" className="sr-only">
                    날짜
                  </th>
                  {TIME_CHIPS.map((chip) => (
                    <th key={chip.id} scope="col" className="pb-1 text-caption font-medium text-text-tertiary">
                      {chip.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dates.map((date) => (
                  <tr key={date}>
                    <th scope="row" className="pr-1 text-left text-body2 font-semibold whitespace-nowrap">
                      {formatShortDate(date)}
                    </th>
                    {TIME_CHIPS.map((chip) => {
                      const count = cells.get(`${date}|${chip.id}`)?.size ?? 0;
                      const isSelected = selected?.date === date && selected.chip === chip.id;
                      const isTop = topKey === `${date}|${chip.id}`;
                      return (
                        <td key={chip.id} className="p-0">
                          <button
                            type="button"
                            disabled={!rows}
                            aria-pressed={isSelected}
                            aria-label={`${formatKoreanDate(date)} ${chip.label}, ${total}명 중 ${count}명 가능${isTop ? ", 추천" : ""}`}
                            onClick={() => setSelected({ date, chip: chip.id })}
                            className={[
                              "flex min-h-touch w-full flex-col items-center justify-center rounded-sm text-body2",
                              rows ? cellTone(count, total) : "bg-gray-100 text-text-disabled",
                              isSelected && "ring-2 ring-gray-900",
                            ]
                              .filter(Boolean)
                              .join(" ")}
                          >
                            {/* 추천 칸은 색만이 아니라 글자로도 표시 (DESIGN 0장 규칙 8) */}
                            {isTop && <span className="text-caption font-semibold">추천</span>}
                            {count}/{total}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {selected && (
        <ConfirmSheet
          room={room}
          cell={selected}
          participants={participants}
          available={cells.get(`${selected.date}|${selected.chip}`) ?? new Set()}
          onClose={() => setSelected(null)}
          onConfirmed={async () => {
            setSelected(null);
            onToast("시간을 확정했어요");
            await onConfirmed();
          }}
          onError={onToast}
        />
      )}
    </section>
  );
}

/** 추천 후보 카드: 가장 많이 겹치는 시간. 버튼은 바로 확정하지 않고 확정 시트(시작 시간 고르기)를 연다 */
function RecommendCard({
  candidate,
  total,
  participants,
  available,
  onPick,
}: {
  candidate: Candidate;
  total: number;
  participants: Participant[];
  available: Set<string>;
  onPick: () => void;
}) {
  const yes = participants.filter((p) => available.has(p.id));
  const no = participants.filter((p) => !available.has(p.id));
  return (
    <section aria-labelledby="recommend-title" className="flex flex-col gap-3 rounded-lg bg-surface p-4 shadow-card ring-2 ring-purple-200">
      {/*
        위계: ① 언제(날짜·시간대) → ② 누가 올 수 있나(되는 사람 + 안 되는 사람을 위아래로 붙여 한 덩어리) → ③ 정하기
        "되는 사람" 줄은 카드 폭을 다 쓰고, 버튼은 "안 되는 사람" 줄 오른쪽 = 카드 오른쪽 아래 모서리를 잡는다.
        오른쪽 위는 여백으로 둔다.
      */}
      <div className="flex flex-col items-start gap-2">
        <span className="rounded-full bg-primary-subtle px-2 py-1 text-caption font-semibold text-primary">추천</span>
        <h3 id="recommend-title" className="text-title2 tabular-nums">
          {formatKoreanDate(candidate.date)} {chipLabel(candidate.chip)}
        </h3>
      </div>
      <div className="flex flex-col gap-1">
        <p className="flex items-center gap-2 text-body2 text-text-secondary tabular-nums">
          <span className="flex shrink-0 items-center" aria-hidden>
            {yes.slice(0, MAX_CARD_STICKERS).map((p, i) => (
              <CharacterSticker
                key={p.id}
                characterId={p.character_id}
                participantId={p.id}
                nickname=""
                size="s"
                className={i > 0 ? "-ml-2" : ""}
              />
            ))}
            {yes.length > MAX_CARD_STICKERS && (
              <span className="-ml-2 flex size-sticker-s items-center justify-center rounded-full border-2 border-white bg-gray-100 text-caption text-text-secondary tabular-nums">
                +{yes.length - MAX_CARD_STICKERS}
              </span>
            )}
          </span>
          {/* 문장을 한 덩어리로 묶어야 flex 간격이 "2명"과 "이" 사이에 끼지 않는다 */}
          <span>
            {total}명 중 <span className="font-semibold text-text-primary">{candidate.count}명</span>이 돼요
            <span className="sr-only"> ({yes.map((p) => p.nickname).join(", ")})</span>
          </span>
        </p>
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-caption text-text-tertiary">
            {no.length > 0 ? `안 되는 사람: ${no.map((p) => p.nickname).join(", ")}` : "모두 돼요"}
          </p>
          {/* 카드 안 버튼은 M — 정보보다 먼저 눈에 들어오지 않게. 화면의 유일한 Primary는 유지 */}
          <Button type="button" size="m" className="shrink-0" onClick={onPick}>
            이 시간으로 정하기
          </Button>
        </div>
      </div>
    </section>
  );
}

function ConfirmSheet({
  room,
  cell,
  participants,
  available,
  onClose,
  onConfirmed,
  onError,
}: {
  room: Room;
  cell: Cell;
  participants: Participant[];
  available: Set<string>;
  onClose: () => void;
  onConfirmed: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const chip = TIME_CHIPS.find((c) => c.id === cell.chip)!;
  const options = timeOptions(chip.start, chip.end, START_TIME_STEP_MINUTES);
  const [startTime, setStartTime] = useState<string>(chip.start);
  const [saving, setSaving] = useState(false);
  const yes = participants.filter((p) => available.has(p.id));
  const no = participants.filter((p) => !available.has(p.id));

  async function confirm() {
    setSaving(true);
    try {
      await confirmTime(room.id, cell.date, cell.chip, startTime);
      await onConfirmed();
    } catch (err) {
      console.error("[heatmap] confirm", err);
      onError(
        errorMessage(err).includes("already_confirmed")
          ? "이미 시간이 확정됐어요. 화면을 다시 열어 주세요"
          : "확정하지 못했어요. 잠시 후 다시 시도해 주세요",
      );
      setSaving(false);
    }
  }

  return (
    <BottomSheet
      title="이 시간으로 정할까요?"
      onClose={onClose}
      footer={
        <Button type="button" className="w-full" loading={saving} onClick={confirm}>
          확정하기
        </Button>
      }
    >
      <div className="flex flex-col gap-6">
        {/* 위계: 언제(제목2) + 사람 정보 한 덩어리(왼쪽) ↔ 되는 사람 캐릭터 M(오른쪽) → 시작 시간 → 확정 안내 */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-title2 tabular-nums">
              {formatKoreanDate(cell.date)} {chip.label}
            </p>
            <p className="text-body2 text-text-secondary tabular-nums">
              {participants.length}명 중 <span className="font-semibold text-text-primary">{yes.length}명</span>이 돼요
              {yes.length > 0 && <span className="sr-only"> ({yes.map((p) => p.nickname).join(", ")})</span>}
            </p>
            <p className="text-caption text-text-tertiary">
              {no.length > 0 ? `안 되는 사람: ${no.map((p) => p.nickname).join(", ")}` : "모두 돼요"}
            </p>
          </div>
          {yes.length > 0 && (
            <span className="flex shrink-0 items-center" aria-hidden>
              {yes.slice(0, MAX_CARD_STICKERS).map((p, i) => (
                <CharacterSticker
                  key={p.id}
                  characterId={p.character_id}
                  participantId={p.id}
                  nickname=""
                  size="m"
                  className={i > 0 ? "-ml-2" : ""}
                />
              ))}
              {yes.length > MAX_CARD_STICKERS && (
                <span className="-ml-2 flex size-sticker-m items-center justify-center rounded-full border-2 border-white bg-gray-100 text-caption text-text-secondary tabular-nums">
                  +{yes.length - MAX_CARD_STICKERS}
                </span>
              )}
            </span>
          )}
        </div>

        {/* 시작 시간: 가로 한 줄 chip, 넘치면 가로 스크롤 (2026-12-01 변경 · DESIGN 7-2 Chip 모양) */}
        <div className="flex flex-col gap-2">
          <span id="start-time-label" className="text-body2 font-semibold">
            시작 시간
          </span>
          {/* 시트 양 끝까지 펼쳐 스크롤하고, 오른쪽에 반쯤 걸친 chip으로 더 있다는 걸 보여준다 */}
          <div
            role="radiogroup"
            aria-labelledby="start-time-label"
            className="no-scrollbar -mx-gutter flex gap-1 overflow-x-auto px-gutter"
          >
            {options.map((t) => {
              const on = startTime === t;
              return (
                <button
                  key={t}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setStartTime(t)}
                  className="group flex min-h-touch shrink-0 items-center rounded-full"
                >
                  <span
                    className={[
                      "flex items-center gap-1 rounded-full border px-3 py-2 text-body2 whitespace-nowrap tabular-nums",
                      on
                        ? "border-purple-500 bg-primary-subtle font-semibold text-primary"
                        : "border-border bg-white font-medium text-text-secondary",
                    ].join(" ")}
                  >
                    {on && <Check size={16} aria-hidden />}
                    {formatKoreanTime(t)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-caption text-text-secondary">
          확정하면 다시 바꿀 수 없어요. 확정한 시간에 맞춰 코스 칸이 정해져요.
        </p>
      </div>
    </BottomSheet>
  );
}
