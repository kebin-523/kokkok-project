"use client";

// 화면 5~7. 코스 칸 + 후보 + 콕 + 칸별 확정 — PRD 7-3, DESIGN 7-4·7-5·7-10
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  CircleAlert,
  CircleCheck,
  Clock,
  GripVertical,
  Plus,
  Trash2,
} from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { CharacterSticker } from "@/components/character-sticker";
import {
  SLOT_NAME_MAX,
  addSlot,
  addVote,
  confirmSlot,
  deleteSlot,
  fetchCourse,
  moveSlot,
  removeVote,
  setSlotFolded,
  unconfirmSlot,
  type CourseData,
  type CourseSlot,
  type Vote,
} from "@/lib/course";
import { formatKoreanDate, formatKoreanTime } from "@/lib/date";
import { deletePlace, linkDomain, type Place } from "@/lib/places";
import type { Participant, Room } from "@/lib/room";
import { PlaceCard, type CardState } from "@/components/place-card";
import { ProposeSheet } from "@/components/propose-sheet";
import { CandidateMap, type CandidatePin } from "@/components/candidate-map";
import { prefersReducedMotion } from "@/lib/kakao/use-kakao-map";
import { SLOT_STYLE } from "@/lib/slot-style";

export function CourseBoard({
  room,
  me,
  participants,
  onToast,
  onChanged,
  showMap = false,
}: {
  room: Room;
  me: Participant;
  participants: Participant[];
  onToast: (message: string) => void;
  /** 칸 확정처럼 방 단계가 바뀔 수 있는 변경 뒤에 방 전체를 다시 불러온다 */
  onChanged: () => Promise<void>;
  /** 장소 정하기 단계에서만 위쪽에 후보 지도를 고정해 보여준다 (당일 코스 단계는 코스 지도가 따로 있음) */
  showMap?: boolean;
}) {
  const isHost = me.role === "host";
  const [votingIds, setVotingIds] = useState<Set<string>>(new Set());
  const [stampPlaceId, setStampPlaceId] = useState<string | null>(null);
  const [votersOf, setVotersOf] = useState<Place | null>(null);
  const [confirming, setConfirming] = useState<CourseSlot | null>(null);
  const [proposing, setProposing] = useState<CourseSlot | null>(null);
  const [deletingPlace, setDeletingPlace] = useState<Place | null>(null);
  const [course, setCourse] = useState<CourseData | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [foldedOpen, setFoldedOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<CourseSlot | null>(null);
  const [pickedPlaceId, setPickedPlaceId] = useState<string | null>(null);

  // 지도 핀: 표시 칸의 좌표 있는 후보. 확정된 칸은 확정 장소만
  const pins = useMemo<CandidatePin[]>(() => {
    if (!course) return [];
    return course.visible.flatMap((slot) =>
      (course.places.get(slot.id) ?? [])
        .filter((p) => p.lat != null && p.lng != null)
        .filter((p) => !slot.confirmed_place_id || p.id === slot.confirmed_place_id)
        .map((p) => ({
          id: p.id,
          name: p.name,
          lat: p.lat!,
          lng: p.lng!,
          kind: slot.kind,
          slotName: slot.name,
          confirmed: p.id === slot.confirmed_place_id,
        })),
    );
  }, [course]);
  const mapPlaceIds = useMemo(() => new Set(showMap ? pins.map((p) => p.id) : []), [pins, showMap]);
  // 고른 장소가 지워졌거나 지도에서 빠지면 선택도 없는 것으로 본다
  const selectedPlaceId = pickedPlaceId && mapPlaceIds.has(pickedPlaceId) ? pickedPlaceId : null;

  // 카드 → 핀: 같은 카드를 다시 누르면 선택을 풀고 전체 보기로
  const selectFromCard = useCallback((id: string) => setPickedPlaceId((cur) => (cur === id ? null : id)), []);
  // 핀 → 카드: 그 카드로 스크롤
  const selectFromPin = useCallback((id: string) => {
    setPickedPlaceId(id);
    document
      .getElementById(`place-card-${id}`)
      ?.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, []);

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
      await onChanged();
      if (done) onToast(done);
    } catch (err) {
      console.error("[course] edit", err);
      onToast("바꾸지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setBusy(false);
    }
  }

  const byId = new Map(participants.map((p) => [p.id, p]));

  /** 투표자 목록: 내 스티커를 맨 앞, 나머지는 먼저 콕한 순 (DESIGN 7-9) */
  function votersFor(placeId: string): Participant[] {
    const list = (course?.votes.get(placeId) ?? [])
      .map((v) => byId.get(v.participant_id))
      .filter((p): p is Participant => Boolean(p));
    return [...list.filter((p) => p.id === me.id), ...list.filter((p) => p.id !== me.id)];
  }

  // 콕 / 콕 취소: 화면을 먼저 바꾸고 저장한다. 실패하면 되돌린다
  async function toggleVote(place: Place) {
    if (!course || votingIds.has(place.id)) return;
    const current = course.votes.get(place.id) ?? [];
    const mine = current.some((v) => v.participant_id === me.id);
    const next: Vote[] = mine
      ? current.filter((v) => v.participant_id !== me.id)
      : [...current, { place_id: place.id, participant_id: me.id, created_at: new Date().toISOString() }];
    const apply = (list: Vote[]) =>
      setCourse((c) => (c ? { ...c, votes: new Map(c.votes).set(place.id, list) } : c));

    apply(next);
    setStampPlaceId(mine ? null : place.id);
    setVotingIds((s) => new Set(s).add(place.id));
    try {
      if (mine) await removeVote(place.id, me.id);
      else await addVote(room.id, place.id, me.id);
    } catch (err) {
      console.error("[course] vote", err);
      apply(current);
      onToast(mine ? "콕을 취소하지 못했어요. 다시 시도해 주세요" : "콕하지 못했어요. 다시 시도해 주세요");
      void reload();
    } finally {
      setVotingIds((s) => {
        const n = new Set(s);
        n.delete(place.id);
        return n;
      });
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
    <>
      {showMap && <CandidateMap pins={pins} selectedId={selectedPlaceId} onSelect={selectFromPin} />}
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
          <p className="text-body2 text-text-secondary">
            칸마다 가고 싶은 곳을 제안하고 콕 찍어요.{showMap && " 카드를 누르면 지도에서 위치를 볼 수 있어요."}
          </p>
          {course && course.visible.length > 0 && (
            <p className="text-caption text-text-tertiary tabular-nums">
              확정한 칸 {course.visible.filter((s) => s.confirmed_place_id).length}/{course.visible.length}
            </p>
          )}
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
              // 칸끼리는 구분선으로 나눠, 어느 버튼·카드가 어느 칸 것인지 분명하게 (DESIGN 7-5)
              <ol className="flex flex-col">
                {course.visible.map((slot, i) => (
                  <li key={slot.id} className="border-t border-border py-6 first:border-t-0 first:pt-0 last:pb-0">

                    <SlotSection
                      slot={slot}
                      places={course.places.get(slot.id) ?? []}
                      participants={participants}
                      myId={me.id}
                      me={me}
                      votersFor={votersFor}
                      votingIds={votingIds}
                      stampPlaceId={stampPlaceId}
                      onToggleVote={toggleVote}
                      onShowVoters={setVotersOf}
                      onConfirm={() => setConfirming(slot)}
                      onUnconfirm={() => run(() => unconfirmSlot(slot.id), "확정을 취소했어요")}
                      onPropose={() => setProposing(slot)}
                      onDeletePlace={setDeletingPlace}
                      isHost={isHost}
                      reordering={reordering}
                      busy={busy}
                      isFirst={i === 0}
                      isLast={i === course.visible.length - 1}
                      onStartReorder={() => setReordering(true)}
                      onMove={(dir) => run(() => moveSlot(slot.id, dir), "")}
                      onFold={() => run(() => setSlotFolded(slot.id, course, true), "칸을 접어 뒀어요")}
                      onDelete={() => setDeleting(slot)}
                      mapPlaceIds={mapPlaceIds}
                      selectedPlaceId={selectedPlaceId}
                      onSelectPlace={selectFromCard}
                    />
                  </li>
                ))}
              </ol>
            )}

            {/* 코스 전체에 대한 동작이라 칸 안 "장소 제안하기"(퍼플 글자 버튼)와 모양·문구를 다르게: 점선 상자 + 회색 글자 */}
            {isHost && !reordering && (
              <button
                type="button"
                onClick={() => setAdding(true)}
                className="flex min-h-control-l w-full items-center justify-center gap-1 rounded-lg border border-dashed border-border text-body2 font-semibold text-text-secondary active:bg-gray-100"
              >
                <Plus size={20} aria-hidden />
                코스에 칸 추가
              </button>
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

        {proposing && (
          <ProposeSheet
            roomId={room.id}
            slotId={proposing.id}
            slotName={proposing.name}
            myId={me.id}
            existingKakaoIds={
              new Set(
                (course?.places.get(proposing.id) ?? [])
                  .map((p) => p.external_place_id)
                  .filter((id): id is string => Boolean(id)),
              )
            }
            onClose={() => setProposing(null)}
            onProposed={async () => {
              setProposing(null);
              await reload();
              onToast("후보를 제안했어요");
            }}
          />
        )}

        {votersOf && (
          <BottomSheet title={`콕한 사람 ${votersFor(votersOf.id).length}명`} onClose={() => setVotersOf(null)}>
            <ul className="flex flex-col gap-3">
              {votersFor(votersOf.id).map((p) => (
                <li key={p.id} className="flex items-center gap-3 text-body1">
                  <CharacterSticker characterId={p.character_id} participantId={p.id} nickname={p.nickname} size="m" />
                  {p.nickname}
                  {p.id === me.id && (
                    <span className="rounded-full bg-primary-subtle px-2 text-caption text-primary">나</span>
                  )}
                </li>
              ))}
            </ul>
          </BottomSheet>
        )}

        {confirming && course && (
          <ConfirmSlotSheet
            slot={confirming}
            places={course.places.get(confirming.id) ?? []}
            votersOf={votersFor}
            busy={busy}
            onClose={() => setConfirming(null)}
            onConfirm={(placeId) =>
              run(async () => {
                await confirmSlot(confirming.id, placeId);
                setConfirming(null);
              }, "칸을 확정했어요")
            }
          />
        )}

        {deletingPlace && (
          <BottomSheet
            title="후보를 지울까요?"
            onClose={() => setDeletingPlace(null)}
            footer={
              <Button
                type="button"
                className="w-full"
                loading={busy}
                onClick={() =>
                  run(async () => {
                    await deletePlace(deletingPlace.id);
                    setDeletingPlace(null);
                  }, "후보를 지웠어요")
                }
              >
                지우기
              </Button>
            }
          >
            <p className="text-body2 text-text-secondary">
              &lsquo;{deletingPlace.name}&rsquo; 후보와 이 후보에 찍힌 콕이 함께 지워져요.
            </p>
          </BottomSheet>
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
    </>
  );
}

function SlotSection({
  slot,
  isHost,
  reordering,
  busy,
  isFirst,
  isLast,
  onStartReorder,
  onMove,
  onFold,
  onDelete,
  places,
  participants,
  myId,
  me,
  votersFor,
  votingIds,
  stampPlaceId,
  onPropose,
  onDeletePlace,
  onToggleVote,
  onShowVoters,
  onConfirm,
  onUnconfirm,
  mapPlaceIds,
  selectedPlaceId,
  onSelectPlace,
}: {
  slot: CourseSlot;
  isHost: boolean;
  reordering: boolean;
  busy: boolean;
  isFirst: boolean;
  isLast: boolean;
  onStartReorder: () => void;
  onMove: (dir: -1 | 1) => void;
  onFold: () => void;
  onDelete: () => void;
  places: Place[];
  participants: Participant[];
  myId: string;
  me: Participant;
  votersFor: (placeId: string) => Participant[];
  votingIds: Set<string>;
  stampPlaceId: string | null;
  onPropose: () => void;
  onDeletePlace: (place: Place) => void;
  onToggleVote: (place: Place) => void;
  onShowVoters: (place: Place) => void;
  onConfirm: () => void;
  onUnconfirm: () => void;
  /** 위쪽 지도에 핀이 있는 후보 */
  mapPlaceIds: Set<string>;
  selectedPlaceId: string | null;
  onSelectPlace: (placeId: string) => void;
}) {
  const { Icon: SlotIcon, text: slotText } = SLOT_STYLE[slot.kind];
  const iconButton = "flex size-touch shrink-0 items-center justify-center rounded-md text-text-tertiary disabled:text-text-disabled";
  const confirmed = Boolean(slot.confirmed_place_id);
  const cardState = (place: Place): CardState =>
    !confirmed ? "open" : place.id === slot.confirmed_place_id ? "confirmed" : "not-chosen";
  // 확정된 칸은 확정 장소를 맨 위로
  const ordered = confirmed
    ? [
        ...places.filter((p) => p.id === slot.confirmed_place_id),
        ...places.filter((p) => p.id !== slot.confirmed_place_id),
      ]
    : places;

  return (
    <section aria-label={`${slot.name} 칸`} className="flex flex-col gap-3">
      <header className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-baseline gap-2">
            {/* 지도 핀과 같은 칸 아이콘·색으로 카드와 핀을 짝짓는다 */}
            <SlotIcon size={20} aria-hidden className={`shrink-0 self-center ${slotText}`} />
            <h3 className="truncate text-title2">{slot.name}</h3>
            {confirmed ? (
              <span className="flex shrink-0 items-center gap-1 self-center text-caption font-semibold text-primary">
                <CircleCheck size={16} aria-hidden />
                확정
              </span>
            ) : (
              <span className="shrink-0 text-caption text-text-tertiary tabular-nums">후보 {places.length}곳</span>
            )}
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
        </div>
      </header>

      {!reordering && (
        <div className="flex flex-col gap-3">
          {places.length === 0 ? (
            <p className="text-body2 text-text-tertiary">아직 후보가 없어요. 가고 싶은 곳을 제안해 보세요</p>
          ) : (
            <ul className="flex w-full flex-col gap-3">
              {ordered.map((place) => {
                const voters = votersFor(place.id);
                return (
                  <li key={place.id}>
                    <PlaceCard
                      place={place}
                      proposer={participants.find((p) => p.id === place.proposed_by)}
                      canDelete={!confirmed && (isHost || place.proposed_by === myId)}
                      onDelete={() => onDeletePlace(place)}
                      me={me}
                      voters={voters}
                      votedByMe={voters.some((p) => p.id === me.id)}
                      state={cardState(place)}
                      canVote={!confirmed}
                      stampMine={stampPlaceId === place.id}
                      voteBusy={votingIds.has(place.id)}
                      onToggleVote={() => onToggleVote(place)}
                      onShowVoters={() => onShowVoters(place)}
                      selected={selectedPlaceId === place.id}
                      onSelect={mapPlaceIds.has(place.id) ? () => onSelectPlace(place.id) : undefined}
                    />
                  </li>
                );
              })}
            </ul>
          )}
          {/*
            칸 마무리 줄: 후보를 다 보고 난 자리에서 이 칸에 할 일을 고른다.
            왼쪽 = 누구나(장소 제안하기), 오른쪽 = 제안자만(이 칸 확정하기 / 확정 취소) (DESIGN 7-5)
          */}
          {(!confirmed || isHost) && (
            <div className="flex items-center justify-between gap-2">
              {!confirmed ? (
                <Button type="button" variant="ghost" size="m" className="-ml-4" onClick={onPropose}>
                  <Plus size={20} aria-hidden />
                  장소 제안하기
                </Button>
              ) : (
                <span />
              )}
              {/* 칸 확정은 제안자만, 후보가 있을 때만. 동점이면 제안자가 골라 정한다 (PRD 7-3) */}
              {isHost &&
                places.length > 0 &&
                (confirmed ? (
                  <Button type="button" variant="ghost" size="m" className="-mr-4" disabled={busy} onClick={onUnconfirm}>
                    확정 취소
                  </Button>
                ) : (
                  <Button type="button" variant="secondary" size="m" disabled={busy} onClick={onConfirm}>
                    <CircleCheck size={20} aria-hidden />이 칸 확정하기
                  </Button>
                ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/** 칸 확정 시트: 콕 많은 순으로 후보를 보여주고 제안자가 하나를 고른다 */
const MAX_SHEET_STICKERS = 3; // 시트 한 줄에 들어가도록 투표자 스티커 최대 3개 + "+N"

function ConfirmSlotSheet({
  slot,
  places,
  votersOf,
  busy,
  onClose,
  onConfirm,
}: {
  slot: CourseSlot;
  places: Place[];
  /** 콕한 사람 (내 스티커가 맨 앞) */
  votersOf: (placeId: string) => Participant[];
  busy: boolean;
  onClose: () => void;
  onConfirm: (placeId: string) => void;
}) {
  const count = (id: string) => votersOf(id).length;
  const ranked = [...places].sort((a, b) => count(b.id) - count(a.id));
  const top = ranked.length ? count(ranked[0].id) : 0;
  const tied = ranked.filter((p) => count(p.id) === top).length > 1;
  // 1등이 하나면 미리 골라 두고, 동점이면 비워 둬 제안자가 직접 고르게 한다 (고를 때까지 확정하기 비활성)
  const [picked, setPicked] = useState(tied ? "" : (ranked[0]?.id ?? ""));

  return (
    <BottomSheet
      title={`${slot.name} 칸을 어디로 정할까요?`}
      onClose={onClose}
      footer={
        <Button type="button" className="w-full" loading={busy} disabled={!picked} onClick={() => onConfirm(picked)}>
          확정하기
        </Button>
      }
    >
      {/*
        위계: 안내(왜 이 순서인지) → 후보 목록(어디 ↔ 몇 명이 콕했나) → 확정 뒤 일어나는 일(연하게)
        후보 줄: 왼쪽 선택 표시 · 가운데 장소명+주소 · 오른쪽 투표자 스티커+인원 (콕 수가 고르는 근거라 오른쪽 끝에 맞춰 비교)
      */}
      <div className="flex flex-col gap-4">
        <p className="text-body2 text-text-secondary">
          {tied ? "콕 수가 같은 곳이 있어요. 한 곳을 골라 주세요." : "콕이 가장 많은 곳을 골라 뒀어요."}
        </p>
        <ul role="radiogroup" aria-label="확정할 장소" className="flex flex-col gap-2">
          {ranked.map((p) => {
            const on = picked === p.id;
            const voters = votersOf(p.id);
            const shown = voters.slice(0, MAX_SHEET_STICKERS);
            const more = voters.length - shown.length;
            const sub = p.source === "search" ? p.address : p.external_url ? linkDomain(p.external_url) : null;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setPicked(p.id)}
                  className={`flex w-full items-center gap-3 rounded-md border p-3 text-left ${
                    on ? "border-purple-500 bg-primary-subtle ring-1 ring-purple-500" : "border-border bg-surface"
                  }`}
                >
                  {/* 선택 표시: 고르면 체크, 아니면 빈 원 (색만으로 구분하지 않음) */}
                  {on ? (
                    <CircleCheck size={20} aria-hidden className="shrink-0 text-primary" />
                  ) : (
                    <span aria-hidden className="size-5 shrink-0 rounded-full border-2 border-border" />
                  )}
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={`text-body1 font-semibold break-words ${on ? "text-primary" : ""}`}>{p.name}</span>
                    {sub && <span className="truncate text-caption text-text-tertiary">{sub}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    {voters.length > 0 && (
                      <span className="flex items-center" aria-hidden>
                        {shown.map((v, i) => (
                          <CharacterSticker
                            key={v.id}
                            characterId={v.character_id}
                            participantId={v.id}
                            nickname=""
                            size="s"
                            className={i > 0 ? "-ml-2" : ""}
                          />
                        ))}
                        {more > 0 && (
                          <span className="-ml-2 flex size-sticker-s items-center justify-center rounded-full border-2 border-white bg-gray-100 text-caption text-text-secondary tabular-nums">
                            +{more}
                          </span>
                        )}
                      </span>
                    )}
                    <span
                      className={`text-body2 tabular-nums ${voters.length > 0 ? "font-semibold text-text-primary" : "text-text-tertiary"}`}
                    >
                      콕 {voters.length}명
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-caption text-text-tertiary">
          확정하면 이 칸의 제안과 콕이 멈춰요. 제안자는 확정을 취소할 수 있어요.
        </p>
      </div>
    </BottomSheet>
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
      title="코스에 칸 추가"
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
