"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Calendar, CircleAlert, Link as LinkIcon } from "lucide-react";
import { Button, buttonClass } from "@/components/button";
import { CharacterSticker } from "@/components/character-sticker";
import { Toast, useToast } from "@/components/toast";
import { DATE_RANGE_MAX_DAYS, NICKNAME_MAX, ROOM_NAME_MAX, type CharacterId } from "@/lib/constants";
import { addDays, daysInclusive, formatKoreanDate } from "@/lib/date";
import { ensureSignedIn, getSupabase } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/errors";

type Created = {
  roomId: string;
  participantId: string;
  characterId: CharacterId;
  name: string;
  nickname: string;
  dateStart: string;
  dateEnd: string;
};

type Errors = Partial<Record<"name" | "dates" | "nickname" | "form", string>>;

function validate(name: string, start: string, end: string, nickname: string, today: string): Errors {
  const errors: Errors = {};
  if (!name.trim()) errors.name = "약속 이름을 입력해 주세요";
  else if (name.trim().length > ROOM_NAME_MAX) errors.name = `약속 이름은 ${ROOM_NAME_MAX}자까지 쓸 수 있어요`;

  if (!start || !end) errors.dates = "날짜 후보를 골라 주세요";
  else if (start < today) errors.dates = "오늘 이후 날짜를 골라 주세요";
  else if (end < start) errors.dates = "끝 날짜를 시작 날짜 뒤로 골라 주세요";
  else if (daysInclusive(start, end) > DATE_RANGE_MAX_DAYS)
    errors.dates = `날짜 후보는 ${DATE_RANGE_MAX_DAYS}일까지 고를 수 있어요`;

  if (!nickname.trim()) errors.nickname = "닉네임을 입력해 주세요";
  else if (nickname.trim().length > NICKNAME_MAX) errors.nickname = `닉네임은 ${NICKNAME_MAX}자까지 쓸 수 있어요`;
  return errors;
}

export function CreateRoom({ today }: { today: string }) {
  const [name, setName] = useState("");
  const [dateStart, setDateStart] = useState("");
  const [dateEnd, setDateEnd] = useState("");
  const [nickname, setNickname] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<Created | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const found = validate(name, dateStart, dateEnd, nickname, today);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // 첫 번째 오류 칸으로 포커스
      const first = (["name", "dates", "nickname"] as const).find((k) => found[k]);
      if (first) document.getElementById(`field-${first}`)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await ensureSignedIn();
      const { data, error } = await getSupabase()
        .rpc("create_room", {
          p_name: name.trim(),
          p_date_start: dateStart,
          p_date_end: dateEnd,
          p_nickname: nickname.trim(),
        })
        .single<{ room_id: string; participant_id: string; character_id: CharacterId }>();
      if (error || !data) throw error ?? new Error("no data");

      try {
        // 다음에 다른 방에 들어갈 때 닉네임을 미리 채워 두려고 기억한다
        localStorage.setItem("kokkok:nickname", nickname.trim());
      } catch {
        // 저장 못 해도 방 만들기는 성공이라 넘어간다
      }

      setCreated({
        roomId: data.room_id,
        participantId: data.participant_id,
        characterId: data.character_id,
        name: name.trim(),
        nickname: nickname.trim(),
        dateStart,
        dateEnd,
      });
      window.scrollTo({ top: 0 });
    } catch (err) {
      const message = errorMessage(err);
      console.error("[create_room]", err);
      setErrors({
        form: message.includes("date_in_past")
          ? "오늘 이후 날짜를 골라 주세요"
          : "방을 만들지 못했어요. 잠시 후 다시 시도해 주세요",
      });
    } finally {
      setSubmitting(false);
    }
  }

  if (created) return <RoomCreated created={created} />;

  const rangeDays = dateStart && dateEnd && dateEnd >= dateStart ? daysInclusive(dateStart, dateEnd) : 0;

  return (
    <form onSubmit={onSubmit} noValidate className="flex min-h-dvh flex-col">
      <div className="flex flex-1 flex-col gap-8 px-gutter pt-10 pb-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-title1">어떤 약속을 잡을까요?</h1>
          <p className="text-body2 text-text-secondary">
            방을 만들어 링크를 보내면, 다 같이 날짜와 장소를 콕 찍어 정해요.
          </p>
        </header>

        <Field
          id="field-name"
          label="약속 이름"
          error={errors.name}
          counter={`${name.trim().length}/${ROOM_NAME_MAX}`}
        >
          {(describedBy) => (
            <input
              id="field-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={ROOM_NAME_MAX}
              placeholder="예: 성수 카페 투어"
              autoComplete="off"
              enterKeyHint="next"
              aria-invalid={Boolean(errors.name)}
              aria-describedby={describedBy}
              className={inputClass(Boolean(errors.name))}
            />
          )}
        </Field>

        <fieldset className="flex flex-col gap-2" aria-describedby="dates-help">
          <legend className="mb-2 text-body2 font-semibold">날짜 후보</legend>
          <div className="grid grid-cols-2 gap-2">
            <DateInput
              id="field-dates"
              label="시작"
              value={dateStart}
              min={today}
              invalid={Boolean(errors.dates)}
              onChange={(v) => {
                setDateStart(v);
                // 시작을 바꾸면 끝 날짜가 범위를 벗어나지 않게 맞춘다
                if (dateEnd && (dateEnd < v || daysInclusive(v, dateEnd) > DATE_RANGE_MAX_DAYS)) setDateEnd("");
              }}
            />
            <DateInput
              id="field-dates-end"
              label="끝"
              value={dateEnd}
              min={dateStart || today}
              max={dateStart ? addDays(dateStart, DATE_RANGE_MAX_DAYS - 1) : undefined}
              invalid={Boolean(errors.dates)}
              onChange={setDateEnd}
            />
          </div>
          {errors.dates ? (
            <ErrorText id="dates-help">{errors.dates}</ErrorText>
          ) : (
            <p id="dates-help" className="text-caption text-text-tertiary tabular-nums">
              {rangeDays > 0
                ? `${formatKoreanDate(dateStart)} ~ ${formatKoreanDate(dateEnd)}, ${rangeDays}일`
                : `최대 ${DATE_RANGE_MAX_DAYS}일까지 고를 수 있어요`}
            </p>
          )}
        </fieldset>

        <Field
          id="field-nickname"
          label="내 닉네임"
          hint="친구들에게 보이는 이름이에요"
          error={errors.nickname}
          counter={`${nickname.trim().length}/${NICKNAME_MAX}`}
        >
          {(describedBy) => (
            <input
              id="field-nickname"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              maxLength={NICKNAME_MAX}
              placeholder="예: 민지"
              autoComplete="nickname"
              enterKeyHint="done"
              aria-invalid={Boolean(errors.nickname)}
              aria-describedby={describedBy}
              className={inputClass(Boolean(errors.nickname))}
            />
          )}
        </Field>

        {errors.form && (
          <p role="alert" className="flex items-start gap-2 text-body2 text-error">
            <CircleAlert size={20} aria-hidden className="shrink-0" />
            {errors.form}
          </p>
        )}
      </div>

      <BottomBar>
        <Button type="submit" loading={submitting} className="w-full">
          약속 만들기
        </Button>
      </BottomBar>
    </form>
  );
}

function RoomCreated({ created }: { created: Created }) {
  const toast = useToast();
  const link = `${window.location.origin}/r/${created.roomId}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      toast.show("링크를 복사했어요");
    } catch {
      toast.show("복사하지 못했어요. 링크를 길게 눌러 복사해 주세요");
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="flex flex-1 flex-col gap-8 px-gutter pt-10 pb-8">
        <header className="flex flex-col items-start gap-4">
          <CharacterSticker
            characterId={created.characterId}
            participantId={created.participantId}
            nickname={created.nickname}
            size="l"
          />
          <div className="flex flex-col gap-2">
            <h1 className="text-title1">약속 방을 만들었어요</h1>
            <p className="text-body2 text-text-secondary">
              {created.nickname}님의 캐릭터예요. 링크를 보내서 친구들을 불러 주세요.
            </p>
          </div>
        </header>

        <section aria-label="만든 약속" className="flex flex-col gap-4 rounded-lg bg-surface p-4 shadow-card">
          <div className="flex flex-col gap-1">
            <h2 className="text-title2">{created.name}</h2>
            <p className="flex items-center gap-1 text-body2 text-text-secondary tabular-nums">
              <Calendar size={16} aria-hidden className="shrink-0" />
              {formatKoreanDate(created.dateStart)} ~ {formatKoreanDate(created.dateEnd)}
            </p>
          </div>
          <p className="rounded-sm bg-gray-50 p-3 text-body2 break-all text-text-secondary">{link}</p>
          <Button type="button" variant="secondary" size="m" onClick={copyLink}>
            <LinkIcon size={20} aria-hidden />
            링크 복사
          </Button>
        </section>
      </div>

      <BottomBar>
        {/* TODO(확인 필요): /r/{id} 방 화면은 화면 2에서 만든다. 지금은 열면 404 */}
        <a href={`/r/${created.roomId}`} className={buttonClass("primary", "l", "w-full")}>
          방으로 가기
        </a>
      </BottomBar>
      <Toast message={toast.message} />
    </div>
  );
}

// ===== 작은 조각들 =====

function inputClass(invalid: boolean) {
  return [
    "h-control-l w-full rounded-md border bg-surface px-4 text-body1 outline-none",
    "placeholder:text-text-disabled",
    invalid ? "border-2 border-error" : "border-border focus:border-2 focus:border-purple-500",
  ].join(" ");
}

function Field({
  id,
  label,
  hint,
  error,
  counter,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  counter?: string;
  children: (describedBy: string) => ReactNode;
}) {
  const helpId = useId();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-body2 font-semibold">
          {label}
        </label>
        {counter && <span className="text-caption text-text-tertiary tabular-nums">{counter}</span>}
      </div>
      {children(helpId)}
      {error ? (
        <ErrorText id={helpId}>{error}</ErrorText>
      ) : (
        hint && (
          <p id={helpId} className="text-caption text-text-tertiary">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

function DateInput({
  id,
  label,
  value,
  min,
  max,
  invalid,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  min?: string;
  max?: string;
  invalid: boolean;
  onChange: (v: string) => void;
}) {
  return (
    <label htmlFor={id} className="flex flex-col gap-1">
      <span className="text-caption text-text-tertiary">{label}</span>
      <input
        id={id}
        type="date"
        value={value}
        min={min}
        max={max}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={invalid}
        aria-describedby="dates-help"
        className={`${inputClass(invalid)} tabular-nums`}
      />
    </label>
  );
}

function ErrorText({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="flex items-center gap-1 text-caption text-error">
      <CircleAlert size={16} aria-hidden className="shrink-0" />
      {children}
    </p>
  );
}

function BottomBar({ children }: { children: ReactNode }) {
  // 하단 고정 버튼 영역 (DESIGN 4-2): L 버튼 + 위아래 space-3 + iOS 홈 바 영역
  return (
    <div className="sticky bottom-0 z-10 bg-surface px-gutter pt-3 pb-[calc(var(--space-3)+env(safe-area-inset-bottom))] shadow-float">
      {children}
    </div>
  );
}
