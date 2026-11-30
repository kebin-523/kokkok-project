"use client";

// 화면 4. 겹치는 시간 확인 + 확정 (제안자) — PRD 7-2, DESIGN 8장 화면 4
import { useEffect, useState } from "react";
import { CircleAlert } from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { CharacterSticker } from "@/components/character-sticker";
import { START_TIME_STEP_MINUTES, TIME_CHIPS, type TimeChip } from "@/lib/constants";
import { formatKoreanDate, formatKoreanTime, formatShortDate, timeOptions } from "@/lib/date";
import { availableByCell, datesInRange, fetchRoomAvailabilities, type AvailabilityRow } from "@/lib/availability";
import { errorMessage } from "@/lib/errors";
import { confirmTime, type Participant, type Room } from "@/lib/room";

type Cell = { date: string; chip: TimeChip };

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

export function TimeHeatmap({
  room,
  participants,
  onConfirmed,
  onToast,
}: {
  room: Room;
  participants: Participant[];
  onConfirmed: () => Promise<void>;
  onToast: (message: string) => void;
}) {
  const [rows, setRows] = useState<AvailabilityRow[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [selected, setSelected] = useState<Cell | null>(null);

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
  const dates = datesInRange(room.date_start, room.date_end);
  const notSubmitted = participants.filter((p) => !p.availability_submitted_at);

  return (
    <section aria-labelledby="heatmap-title" className="flex flex-col gap-4 px-gutter pt-6 pb-10">
      <div className="flex flex-col gap-2">
        <h2 id="heatmap-title" className="text-title1">
          언제가 제일 많이 겹칠까요?
        </h2>
        <p className="text-body2 text-text-secondary">진할수록 되는 사람이 많아요. 칸을 눌러 시간을 정해요.</p>
        <p className="text-caption text-text-tertiary">칸 안 숫자는 되는 사람 / 전체 참여자예요.</p>
      </div>

      {notSubmitted.length > 0 && (
        <p className="flex items-start gap-1 text-body2 text-text-secondary">
          <CircleAlert size={16} aria-hidden className="shrink-0 text-text-tertiary" />
          아직 시간을 안 낸 사람: {notSubmitted.map((p) => p.nickname).join(", ")}
        </p>
      )}

      <table className="w-full table-fixed border-separate border-spacing-1 tabular-nums" aria-describedby="heatmap-title">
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
                return (
                  <td key={chip.id} className="p-0">
                    <button
                      type="button"
                      disabled={!rows}
                      aria-pressed={isSelected}
                      aria-label={`${formatKoreanDate(date)} ${chip.label}, ${total}명 중 ${count}명 가능`}
                      onClick={() => setSelected({ date, chip: chip.id })}
                      className={[
                        "flex min-h-touch w-full items-center justify-center rounded-sm text-body2",
                        rows ? cellTone(count, total) : "bg-gray-100 text-text-disabled",
                        isSelected && "ring-2 ring-gray-900",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      {count}/{total}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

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
        <div className="flex flex-col gap-1">
          <p className="text-title2 tabular-nums">
            {formatKoreanDate(cell.date)} {chip.label}
          </p>
          <p className="text-body2 text-text-secondary tabular-nums">
            {participants.length}명 중 {yes.length}명이 돼요
          </p>
        </div>

        {yes.length > 0 && (
          <ul aria-label="되는 사람" className="flex flex-wrap gap-x-3 gap-y-2">
            {yes.map((p) => (
              <li key={p.id} className="flex items-center gap-1 text-body2">
                <CharacterSticker characterId={p.character_id} participantId={p.id} nickname={p.nickname} size="s" />
                {p.nickname}
              </li>
            ))}
          </ul>
        )}
        {no.length > 0 && (
          <p className="text-caption text-text-tertiary">안 되는 사람: {no.map((p) => p.nickname).join(", ")}</p>
        )}

        <label className="flex flex-col gap-2">
          <span className="text-body2 font-semibold">시작 시간</span>
          <select
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="h-control-l w-full rounded-md border border-border bg-surface px-4 text-body1 tabular-nums outline-none focus:border-2 focus:border-purple-500"
          >
            {options.map((t) => (
              <option key={t} value={t}>
                {formatKoreanTime(t)}
              </option>
            ))}
          </select>
          <span className="text-caption text-text-tertiary">
            {chip.label} 시간대 안에서 30분 단위로 고를 수 있어요
          </span>
        </label>

        <p className="text-caption text-text-secondary">
          확정하면 다시 바꿀 수 없어요. 확정한 시간에 맞춰 코스 칸이 정해져요.
        </p>
      </div>
    </BottomSheet>
  );
}
