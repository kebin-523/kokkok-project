"use client";

// 참여자 목록 (DESIGN 7-12): 캐릭터 M + 닉네임, 내 캐릭터에는 "나" 뱃지. 내 캐릭터를 누르면 캐릭터 바꾸기.
import { CharacterSticker } from "@/components/character-sticker";
import type { Participant } from "@/lib/room";

export function ParticipantList({
  participants,
  myId,
  onEditMine,
}: {
  participants: Participant[];
  myId: string | null;
  onEditMine?: () => void;
}) {
  // 내 캐릭터를 맨 앞에
  const ordered = [...participants].sort((a, b) => Number(b.id === myId) - Number(a.id === myId));

  return (
    <section aria-label={`참여자 ${participants.length}명`}>
      <ul className="-mx-gutter flex gap-1 overflow-x-auto px-gutter pb-1">
        {ordered.map((p) => {
          const mine = p.id === myId;
          const body = (
            <>
              <CharacterSticker characterId={p.character_id} participantId={p.id} nickname={p.nickname} size="m" />
              <span className="w-full truncate text-center text-caption text-text-secondary">{p.nickname}</span>
              {mine && (
                <span className="rounded-full bg-primary-subtle px-2 text-caption text-primary">나</span>
              )}
            </>
          );
          return (
            <li key={p.id} className="w-sticker-l shrink-0">
              {mine && onEditMine ? (
                <button
                  type="button"
                  onClick={onEditMine}
                  aria-label={`내 캐릭터 바꾸기, ${p.nickname}`}
                  className="flex w-full flex-col items-center gap-1 rounded-md py-2"
                >
                  {body}
                </button>
              ) : (
                <div className="flex flex-col items-center gap-1 py-2">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
