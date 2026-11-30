"use client";

// 장소 후보 카드 (DESIGN 7-4) + 투표자 줄(7-9 겹쳐 놓기) + 콕 버튼(7-10)
import { useEffect, useRef, useState } from "react";
import { CircleCheck, Link as LinkIcon, MapPin, Trash2 } from "lucide-react";
import { CharacterSticker } from "@/components/character-sticker";
import { linkDomain, safeUrl, type Place } from "@/lib/places";
import type { Participant } from "@/lib/room";

const BUBBLE_MS = 1500; // 닉네임 말풍선 1.5초 (DESIGN 7-9)
const MAX_VOTER_STICKERS = 4; // 투표자 줄 최대 4개 + "+N" (DESIGN 7-9)

export type CardState = "open" | "confirmed" | "not-chosen";

export function PlaceCard({
  place,
  proposer,
  canDelete,
  onDelete,
  me,
  voters,
  votedByMe,
  state,
  canVote,
  stampMine,
  voteBusy,
  onToggleVote,
  onShowVoters,
  selected = false,
  onSelect,
}: {
  place: Place;
  proposer: Participant | undefined;
  canDelete: boolean;
  onDelete: () => void;
  me: Participant;
  /** 콕한 사람들 (내 스티커가 맨 앞, 나머지는 먼저 콕한 순) */
  voters: Participant[];
  votedByMe: boolean;
  state: CardState;
  /** 접지 않고 확정 안 된 칸일 때만 콕할 수 있다 */
  canVote: boolean;
  /** 방금 콕했으면 내 스티커를 찍힘 모션으로 */
  stampMine: boolean;
  voteBusy: boolean;
  onToggleVote: () => void;
  onShowVoters: () => void;
  /** 위쪽 지도에서 이 장소 핀을 강조 중 */
  selected?: boolean;
  /** 지도에 핀이 있을 때만 준다. 카드(버튼·링크 밖)를 누르면 핀을 강조한다 */
  onSelect?: () => void;
}) {
  const url = safeUrl(place.external_url);
  const shown = voters.slice(0, MAX_VOTER_STICKERS);
  const more = voters.length - shown.length;

  const frame =
    state === "confirmed"
      ? "ring-2 ring-primary"
      : state === "not-chosen"
        ? "opacity-50"
        : votedByMe
          ? "place-card--voted"
          : "";

  return (
    <article
      id={`place-card-${place.id}`}
      // 카드 어디를 눌러도 핀 강조 (안쪽 버튼·링크는 각자 동작). 키보드·스크린리더는 장소명 버튼으로 같은 동작
      onClick={
        onSelect
          ? (e) => {
              if (!(e.target as HTMLElement).closest("button, a")) onSelect();
            }
          : undefined
      }
      className={[
        "flex flex-col gap-3 rounded-lg p-4 shadow-card",
        selected ? "bg-primary-subtle" : "bg-surface",
        onSelect ? "cursor-pointer" : "",
        frame,
      ].join(" ")}
    >
      {state === "confirmed" && (
        <span className="flex items-center gap-1 self-start rounded-full bg-primary px-2 py-1 text-caption font-semibold text-white">
          <CircleCheck size={16} aria-hidden />
          확정
        </span>
      )}
      <div className="flex items-start gap-3">
        {proposer && <ProposerSticker proposer={proposer} />}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h4 className="text-title2 break-words">
            {onSelect ? (
              <button
                type="button"
                aria-pressed={selected}
                aria-label={`${place.name} 지도에서 보기`}
                onClick={onSelect}
                className="text-left"
              >
                {place.name}
              </button>
            ) : (
              place.name
            )}
          </h4>
          {place.source === "search" ? (
            <p className="flex items-start gap-1 text-body2 text-text-tertiary">
              <MapPin size={16} aria-hidden className="shrink-0" />
              {url ? (
                <a href={url} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:underline">
                  {place.address ?? "카카오맵에서 보기"}
                </a>
              ) : (
                (place.address ?? "")
              )}
            </p>
          ) : (
            <>
              <p className="flex items-center gap-1 text-body2 text-text-tertiary">
                <LinkIcon size={16} aria-hidden className="shrink-0" />
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer" className="truncate underline underline-offset-2">
                    {linkDomain(url)}
                  </a>
                ) : (
                  "링크"
                )}
              </p>
              <p className="text-caption text-text-tertiary">링크로 추가한 곳은 지도에 표시되지 않아요</p>
            </>
          )}
          {selected && (
            <p className="flex items-center gap-1 text-caption font-semibold text-primary">
              <MapPin size={16} aria-hidden className="shrink-0" />
              지도에서 보는 중
            </p>
          )}
        </div>
        {canDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={`${place.name} 후보 지우기`}
            className="-mt-2 -mr-2 flex size-touch shrink-0 items-center justify-center rounded-md text-text-tertiary"
          >
            <Trash2 size={20} aria-hidden />
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        {voters.length === 0 ? (
          <p className="text-caption text-text-tertiary">아직 콕한 사람이 없어요</p>
        ) : (
          <button
            type="button"
            onClick={onShowVoters}
            aria-label={`콕한 사람 ${voters.length}명 보기`}
            className="-ml-1 flex min-h-touch items-center gap-2 rounded-md pl-1"
          >
            <span className="flex items-center">
              {shown.map((p, i) => (
                <CharacterSticker
                  key={p.id}
                  characterId={p.character_id}
                  participantId={p.id}
                  nickname={p.nickname}
                  size="s"
                  stamp={stampMine && p.id === me.id}
                  className={i > 0 ? "-ml-2" : ""}
                />
              ))}
              {more > 0 && (
                <span className="-ml-2 flex size-sticker-s items-center justify-center rounded-full border-2 border-white bg-gray-100 text-caption text-text-secondary tabular-nums">
                  +{more}
                </span>
              )}
            </span>
            <span className="text-caption text-text-secondary tabular-nums">{voters.length}명</span>
          </button>
        )}
        <KokButton me={me} pressed={votedByMe} disabled={!canVote || voteBusy} onClick={onToggleVote} />
      </div>
    </article>
  );
}

/** "콕" 투표 버튼 (DESIGN 7-10). 찍으면 버튼 안에 내 캐릭터가 붙어 색만으로 상태를 구분하지 않는다 */
function KokButton({
  me,
  pressed,
  disabled,
  onClick,
}: {
  me: Participant;
  pressed: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={pressed ? "콕 취소하기" : "이 장소 콕 찍기"}
      disabled={disabled}
      onClick={onClick}
      className={[
        "flex h-touch min-w-kok-min shrink-0 items-center justify-center gap-1 rounded-full border px-4 text-body2 font-semibold",
        pressed ? "border-purple-500 bg-primary-subtle text-primary" : "border-border bg-white text-text-secondary",
        "disabled:cursor-not-allowed disabled:border-transparent disabled:bg-disabled-bg disabled:text-text-disabled",
      ].join(" ")}
    >
      {pressed && <CharacterSticker characterId={me.character_id} participantId={me.id} nickname="" size="s" />}콕
    </button>
  );
}

/** 제안자 캐릭터. 닉네임 글자는 늘 보이지 않고, 누르면 1.5초 말풍선 (DESIGN 7-4, 7-9) */
function ProposerSticker({ proposer }: { proposer: Participant }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function show() {
    if (timer.current) clearTimeout(timer.current);
    setOpen(true);
    timer.current = setTimeout(() => setOpen(false), BUBBLE_MS);
  }

  return (
    <button
      type="button"
      onClick={show}
      aria-label={`제안한 사람: ${proposer.nickname}`}
      className="relative -m-1 flex size-touch shrink-0 items-center justify-center rounded-full"
    >
      <CharacterSticker
        characterId={proposer.character_id}
        participantId={proposer.id}
        nickname={proposer.nickname}
        size="m"
      />
      {open && (
        <span
          role="status"
          className="absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 rounded-sm bg-gray-900 px-2 py-1 text-caption whitespace-nowrap text-white"
        >
          {proposer.nickname}
        </span>
      )}
    </button>
  );
}
