"use client";

import { use, useCallback, useEffect, useState, type FormEvent } from "react";
import { Calendar, ChevronDown, ChevronUp, CircleAlert, Link as LinkIcon } from "lucide-react";
import { BottomBar } from "@/components/bottom-bar";
import { Button } from "@/components/button";
import { AvailabilityPicker } from "@/components/availability-picker";
import { CharacterSheet } from "@/components/character-sheet";
import { CourseBoard } from "@/components/course-board";
import { DayTimeline } from "@/components/day-timeline";
import { CharacterSticker } from "@/components/character-sticker";
import { ParticipantList } from "@/components/participant-list";
import { StageIndicator } from "@/components/stage-indicator";
import { TimeHeatmap } from "@/components/time-heatmap";
import { Toast, useToast } from "@/components/toast";
import { NICKNAME_MAX, type CharacterId } from "@/lib/constants";
import { formatKoreanDate } from "@/lib/date";
import {
  currentStage,
  fetchRoom,
  joinRoom,
  updateMyCharacter,
  type Participant,
  type Room,
  type SlotSummary,
} from "@/lib/room";
import { ensureSignedIn } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/errors";

const NICKNAME_STORAGE_KEY = "kokkok:nickname";

type State =
  | { kind: "loading" }
  | { kind: "not-found" }
  | { kind: "error" }
  | { kind: "ready"; room: Room; participants: Participant[]; slots: SlotSummary[]; userId: string };

export function RoomView({ params }: { params: Promise<{ id: string }> }) {
  const { id: roomId } = use(params);
  const [state, setState] = useState<State>({ kind: "loading" });
  const [justJoined, setJustJoined] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [savingCharacter, setSavingCharacter] = useState(false);
  const [tab, setTab] = useState<"mine" | "overlap" | null>(null);
  const [showBoard, setShowBoard] = useState(false);
  const toast = useToast();

  const load = useCallback(async () => {
    try {
      const userId = await ensureSignedIn();
      const data = await fetchRoom(roomId);
      setState(data ? { kind: "ready", ...data, userId } : { kind: "not-found" });
    } catch (err) {
      console.error("[room] load", err);
      setState({ kind: "error" });
    }
  }, [roomId]);

  useEffect(() => {
    let active = true;
    // 처음 불러오기 + 다른 탭에서 돌아왔을 때 다시 불러오기
    // TODO(확인 필요): 실시간 반영 여부 (DB.md 8장). 정해지기 전까지는 화면에 돌아올 때 새로 불러온다
    const run = () => {
      if (active) void load();
    };
    run();
    const onVisible = () => document.visibilityState === "visible" && run();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  if (state.kind === "loading") {
    return (
      <p role="status" className="px-gutter pt-10 text-body2 text-text-tertiary">
        약속 방을 불러오고 있어요
      </p>
    );
  }
  if (state.kind === "not-found" || state.kind === "error") {
    return (
      <div className="flex min-h-dvh flex-col gap-4 px-gutter pt-10">
        <h1 className="text-title1">
          {state.kind === "not-found" ? "약속 방을 찾을 수 없어요" : "약속 방을 불러오지 못했어요"}
        </h1>
        <p className="text-body2 text-text-secondary">
          {state.kind === "not-found"
            ? "받은 링크가 맞는지 다시 확인해 주세요."
            : "인터넷 연결을 확인하고 다시 시도해 주세요."}
        </p>
        {state.kind === "error" && (
          <Button type="button" variant="secondary" size="m" onClick={() => void load()} className="self-start">
            다시 불러오기
          </Button>
        )}
      </div>
    );
  }

  const { room, participants, slots, userId } = state;
  const stage = currentStage(room, slots);
  const me = participants.find((p) => p.user_id === userId) ?? null;
  const isHost = me?.role === "host";
  // 제안자 탭: 직접 고르기 전에는 내 시간을 냈으면 겹치는 시간, 아니면 내 시간을 먼저 보여준다
  const hostTab = tab ?? (me?.availability_submitted_at ? "overlap" : "mine");

  async function saveCharacter(characterId: CharacterId) {
    if (!me) return;
    setSavingCharacter(true);
    try {
      await updateMyCharacter(me.id, characterId);
      await load();
      setSheetOpen(false);
      toast.show("캐릭터를 바꿨어요");
    } catch (err) {
      console.error("[room] character", err);
      toast.show("캐릭터를 바꾸지 못했어요. 다시 시도해 주세요");
    } finally {
      setSavingCharacter(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/r/${room.id}`);
      toast.show("링크를 복사했어요");
    } catch {
      toast.show("복사하지 못했어요. 주소창의 링크를 복사해 주세요");
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-col gap-4 px-gutter pt-8">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="text-display break-keep">{room.name}</h1>
            <p className="flex items-center gap-1 text-body2 text-text-secondary tabular-nums">
              <Calendar size={16} aria-hidden className="shrink-0" />
              {formatKoreanDate(room.date_start)} ~ {formatKoreanDate(room.date_end)}
            </p>
          </div>
          {me && (
            <Button type="button" variant="secondary" size="m" onClick={copyLink} className="shrink-0">
              <LinkIcon size={20} aria-hidden />
              링크 복사
            </Button>
          )}
        </div>
        <ParticipantList participants={participants} myId={me?.id ?? null} onEditMine={() => setSheetOpen(true)} />
      </header>

      {me ? (
        <>
          <div className="pt-2">
            <StageIndicator current={stage} />
          </div>
          <main className="flex flex-1 flex-col">
            {justJoined && (
              <section
                aria-label="내 캐릭터 안내"
                className="mx-gutter mt-6 flex items-center gap-4 rounded-lg bg-primary-subtle p-4"
              >
                <CharacterSticker characterId={me.character_id} participantId={me.id} nickname={me.nickname} size="l" />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="text-body1 font-semibold">내 캐릭터예요</p>
                  <p className="text-body2 text-text-secondary">콕 찍을 때 이 캐릭터가 붙어요.</p>
                </div>
                <Button type="button" variant="ghost" size="m" onClick={() => setSheetOpen(true)}>
                  바꾸기
                </Button>
              </section>
            )}

            {stage === "time" ? (
              <>
                {isHost && (
                  // 제안자만: 내 시간 고르기(화면 3) ↔ 겹치는 시간 보고 확정(화면 4)
                  <div role="tablist" aria-label="시간 정하기" className="mx-gutter mt-6 flex rounded-md bg-gray-100 p-1">
                    {(
                      [
                        ["mine", "내 시간"],
                        ["overlap", "겹치는 시간"],
                      ] as const
                    ).map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        role="tab"
                        id={`tab-${value}`}
                        aria-selected={hostTab === value}
                        aria-controls="time-panel"
                        onClick={() => setTab(value)}
                        className={`min-h-touch flex-1 rounded-sm text-body2 ${
                          hostTab === value
                            ? "bg-surface font-semibold text-primary shadow-card"
                            : "text-text-secondary"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                <div
                  id="time-panel"
                  role={isHost ? "tabpanel" : undefined}
                  aria-labelledby={isHost ? `tab-${hostTab}` : undefined}
                  className="flex flex-1 flex-col"
                >
                  {/* 시간 확정 전에는 시간 정하기만 보여준다. 장소 단계는 상단 단계 표시로만 알린다 (2026-12-01 결정) */}
                  {isHost && hostTab === "overlap" ? (
                    <TimeHeatmap
                      room={room}
                      me={me}
                      participants={participants}
                      onConfirmed={load}
                      onToast={toast.show}
                      onGoMine={() => setTab("mine")}
                    />
                  ) : (
                    <AvailabilityPicker
                      room={room}
                      me={me}
                      participants={participants}
                      onSaved={load}
                      onToast={toast.show}
                    />
                  )}
                </div>
              </>
            ) : (
              <>
                {stage === "day" && (
                  <>
                    <DayTimeline room={room} me={me} onToast={toast.show} />
                    {/* 당일 코스에서도 칸·후보를 다시 볼 수 있다 (제안자는 여기서 칸 확정을 취소할 수 있음) */}
                    <div className="border-t border-border px-gutter pt-4">
                      <button
                        type="button"
                        aria-expanded={showBoard}
                        aria-controls="course-board"
                        onClick={() => setShowBoard((v) => !v)}
                        className="flex min-h-touch w-full items-center justify-between text-body2 text-text-secondary"
                      >
                        칸과 후보 다시 보기
                        {showBoard ? <ChevronUp size={20} aria-hidden /> : <ChevronDown size={20} aria-hidden />}
                      </button>
                    </div>
                  </>
                )}
                {(stage === "place" || showBoard) && (
                  <div id="course-board">
                    <CourseBoard
                      room={room}
                      me={me}
                      participants={participants}
                      onToast={toast.show}
                      onChanged={load}
                      showMap={stage === "place"}
                    />
                  </div>
                )}
              </>
            )}
          </main>
          {sheetOpen && (
            <CharacterSheet
              me={me}
              participants={participants}
              saving={savingCharacter}
              onClose={() => setSheetOpen(false)}
              onSave={saveCharacter}
            />
          )}
        </>
      ) : (
        <JoinForm
          roomId={room.id}
          onJoined={async () => {
            await load();
            setJustJoined(true);
          }}
        />
      )}
      <Toast message={toast.message} />
    </div>
  );
}

function readSavedNickname() {
  try {
    return localStorage.getItem(NICKNAME_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function JoinForm({ roomId, onJoined }: { roomId: string; onJoined: () => Promise<void> }) {
  // 이 폼은 브라우저에서 방을 불러온 뒤에만 그려지므로 바로 저장된 닉네임을 읽어도 된다
  const [nickname, setNickname] = useState(readSavedNickname);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const value = nickname.trim();
    if (!value) {
      setError("닉네임을 입력해 주세요");
      document.getElementById("field-join-nickname")?.focus();
      return;
    }
    if (value.length > NICKNAME_MAX) {
      setError(`닉네임은 ${NICKNAME_MAX}자까지 쓸 수 있어요`);
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await joinRoom(roomId, value);
      try {
        localStorage.setItem(NICKNAME_STORAGE_KEY, value);
      } catch {
        // 저장 못 해도 입장은 성공이라 넘어간다
      }
      await onJoined();
    } catch (err) {
      const message = errorMessage(err);
      console.error("[room] join", err);
      setError(
        message.includes("nickname_taken")
          ? "이미 있는 닉네임이에요. 다른 닉네임을 입력해 주세요"
          : "들어가지 못했어요. 잠시 후 다시 시도해 주세요",
      );
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-6 px-gutter pt-8 pb-8">
        <div className="flex flex-col gap-2">
          <h2 className="text-title1">약속에 초대받았어요</h2>
          <p className="text-body2 text-text-secondary">
            회원가입 없이 닉네임만 정하면 들어갈 수 있어요. 이 브라우저는 다음에도 알아봐요.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="field-join-nickname" className="text-body2 font-semibold">
              내 닉네임
            </label>
            <span className="text-caption text-text-tertiary tabular-nums">
              {nickname.trim().length}/{NICKNAME_MAX}
            </span>
          </div>
          <input
            id="field-join-nickname"
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            maxLength={NICKNAME_MAX}
            placeholder="예: 민지"
            autoComplete="nickname"
            enterKeyHint="go"
            aria-invalid={Boolean(error)}
            aria-describedby="join-nickname-help"
            className={[
              "h-control-l w-full rounded-md border bg-surface px-4 text-body1 outline-none placeholder:text-text-disabled",
              error ? "border-2 border-error" : "border-border focus:border-2 focus:border-purple-500",
            ].join(" ")}
          />
          {error ? (
            <p id="join-nickname-help" className="flex items-center gap-1 text-caption text-error">
              <CircleAlert size={16} aria-hidden className="shrink-0" />
              {error}
            </p>
          ) : (
            <p id="join-nickname-help" className="text-caption text-text-tertiary">
              친구들에게 보이는 이름이에요
            </p>
          )}
        </div>
      </div>
      <BottomBar>
        <Button type="submit" loading={submitting} className="w-full">
          들어가기
        </Button>
      </BottomBar>
    </form>
  );
}
