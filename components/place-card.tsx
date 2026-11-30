"use client";

// 장소 후보 카드 (DESIGN 7-4). 투표자 줄과 "콕" 버튼은 화면 7에서 아래쪽에 붙는다.
import { useEffect, useRef, useState } from "react";
import { Link as LinkIcon, MapPin, Trash2 } from "lucide-react";
import { CharacterSticker } from "@/components/character-sticker";
import { linkDomain, safeUrl, type Place } from "@/lib/places";
import type { Participant } from "@/lib/room";

const BUBBLE_MS = 1500; // 닉네임 말풍선 1.5초 (DESIGN 7-9)

export function PlaceCard({
  place,
  proposer,
  canDelete,
  onDelete,
}: {
  place: Place;
  proposer: Participant | undefined;
  canDelete: boolean;
  onDelete: () => void;
}) {
  const url = safeUrl(place.external_url);

  return (
    <article className="flex flex-col gap-3 rounded-lg bg-surface p-4 shadow-card">
      <div className="flex items-start gap-3">
        {proposer && <ProposerSticker proposer={proposer} />}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h4 className="text-title2 break-words">{place.name}</h4>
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
    </article>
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
