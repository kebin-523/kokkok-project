"use client";

// 캐릭터 바꾸기 바텀시트 (DESIGN 7-12)
import { useState } from "react";
import { Check } from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { CharacterSticker } from "@/components/character-sticker";
import { CHARACTER_IDS, type CharacterId } from "@/lib/constants";
import type { Participant } from "@/lib/room";

export function CharacterSheet({
  me,
  participants,
  saving,
  onClose,
  onSave,
}: {
  me: Participant;
  participants: Participant[];
  saving: boolean;
  onClose: () => void;
  onSave: (id: CharacterId) => void;
}) {
  const [picked, setPicked] = useState<CharacterId>(me.character_id);

  const usedBy = new Map(participants.filter((p) => p.id !== me.id).map((p) => [p.character_id, p.nickname]));
  // 12명이 넘으면 중복을 허용한다 (DESIGN 7-9) — 남은 캐릭터가 없으면 막지 않는다
  const allTaken = CHARACTER_IDS.every((id) => id === me.character_id || usedBy.has(id));

  return (
    <BottomSheet
      title="캐릭터 바꾸기"
      onClose={onClose}
      footer={
        <Button
          type="button"
          className="w-full"
          loading={saving}
          disabled={picked === me.character_id}
          onClick={() => onSave(picked)}
        >
          이 캐릭터로 하기
        </Button>
      }
    >
      <ul className="grid grid-cols-4 gap-x-2 gap-y-4">
        {CHARACTER_IDS.map((id) => {
          const owner = usedBy.get(id);
          const disabled = Boolean(owner) && !allTaken;
          const selected = picked === id;
          return (
            <li key={id}>
              <button
                type="button"
                disabled={disabled}
                aria-pressed={selected}
                aria-label={owner ? `${owner}님이 쓰는 캐릭터` : selected ? "내 캐릭터" : "이 캐릭터 고르기"}
                onClick={() => setPicked(id)}
                className="flex w-full flex-col items-center gap-1 rounded-md py-1 disabled:cursor-not-allowed"
              >
                <span
                  className={`relative rounded-full ${selected ? "ring-3 ring-primary ring-offset-2" : ""} ${disabled ? "opacity-40" : ""}`}
                >
                  <CharacterSticker characterId={id} participantId={id} nickname="" size="l" />
                  {selected && (
                    <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border-2 border-white bg-primary text-white">
                      <Check size={16} aria-hidden />
                    </span>
                  )}
                </span>
                <span
                  className={`w-full truncate text-center text-caption ${selected ? "font-semibold text-primary" : "text-text-tertiary"}`}
                >
                  {selected ? "내 캐릭터" : (owner ?? " ")}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </BottomSheet>
  );
}
