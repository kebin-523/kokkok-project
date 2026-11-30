// 캐릭터 스티커 (DESIGN 7-9). 그림은 kokkok-characters 원본 SVG를 그대로 쓴다 (public/characters).
import type { CharacterId } from "@/lib/constants";

type Size = "s" | "m" | "l";

const SIZE_CLASS: Record<Size, string> = {
  s: "size-sticker-s border-2",
  m: "size-sticker-m border-2",
  l: "size-sticker-l border-3",
};

/** 참여자 id로 -6°~6° 기울기를 계산한다. 같은 id면 항상 같은 값 (DB.md 6장) */
export function stickerTilt(participantId: string): number {
  let hash = 0;
  for (let i = 0; i < participantId.length; i++) {
    hash = (hash * 31 + participantId.charCodeAt(i)) | 0;
  }
  return (Math.abs(hash) % 13) - 6;
}

export function CharacterSticker({
  characterId,
  participantId,
  nickname,
  size = "m",
  stamp = false,
  className = "",
}: {
  characterId: CharacterId;
  participantId: string;
  nickname: string;
  size?: Size;
  /** 콕 찍힘 모션으로 등장 (DESIGN 7-11) */
  stamp?: boolean;
  className?: string;
}) {
  const tilt = `${stickerTilt(participantId)}deg`;
  return (
    <span
      role="img"
      aria-label={nickname || undefined}
      aria-hidden={nickname ? undefined : true}
      className={`inline-block shrink-0 overflow-hidden rounded-full border-white bg-gray-900 shadow-card ${SIZE_CLASS[size]} ${stamp ? "sticker--stamp" : ""} ${className}`}
      style={{ transform: `rotate(${tilt})`, ["--sticker-tilt" as string]: tilt }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- 작은 SVG라 최적화 불필요 */}
      <img src={`/characters/${characterId}.svg`} alt="" className="block size-full" draggable={false} />
    </span>
  );
}
