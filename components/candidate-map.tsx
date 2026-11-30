"use client";

// 화면 5~7 위쪽 고정 지도: 표시 칸의 후보를 칸 종류별 핀으로 보여주고, 카드 ↔ 핀을 서로 강조한다 (DESIGN 8장 화면 5~7)
import { useEffect, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { CircleCheck } from "lucide-react";
import type { SlotKind } from "@/lib/constants";
import { fitPoints, prefersReducedMotion, useKakaoMap } from "@/lib/kakao/use-kakao-map";
import { SLOT_STYLE } from "@/lib/slot-style";

export type CandidatePin = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  kind: SlotKind;
  slotName: string;
  /** 칸에서 확정된 장소 */
  confirmed: boolean;
};

type Marker = { overlay: kakao.maps.CustomOverlay; root: Root };

export function CandidateMap({
  pins,
  selectedId,
  onSelect,
}: {
  pins: CandidatePin[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const { map, failed } = useKakaoMap(el);
  const markers = useRef<Map<string, Marker>>(new Map());
  const prevSelected = useRef<string | null>(null);
  // 핀 목록이 실제로 바뀔 때만 핀을 다시 만든다 (콕만 바뀌면 그대로)
  const pinsKey = pins.map((p) => `${p.id}@${p.lat},${p.lng}`).join("|");

  // 핀 만들기 · 전체가 보이게 맞추기
  useEffect(() => {
    if (!map) return;
    const k = window.kakao;
    const created = new Map<string, Marker>();
    pins.forEach((p) => {
      const node = document.createElement("div");
      const overlay = new k.maps.CustomOverlay({
        map,
        position: new k.maps.LatLng(p.lat, p.lng),
        content: node,
        xAnchor: 0.5,
        yAnchor: 0.5,
        clickable: true,
        zIndex: 1,
      });
      created.set(p.id, { overlay, root: createRoot(node) });
    });
    markers.current = created;
    fitPoints(map, pins);
    return () => {
      created.forEach(({ overlay, root }) => {
        overlay.setMap(null);
        // 렌더 중 동기 unmount 경고를 피하려고 다음 틱에 정리
        setTimeout(() => root.unmount(), 0);
      });
    };
    // pins 내용은 pinsKey로 비교한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, pinsKey]);

  // 핀 그리기 (선택 상태·확정 표시 반영)
  useEffect(() => {
    pins.forEach((p) => {
      const m = markers.current.get(p.id);
      if (!m) return;
      const selected = p.id === selectedId;
      m.overlay.setZIndex(selected ? 3 : p.confirmed ? 2 : 1);
      m.root.render(
        <Pin pin={p} selected={selected} dimmed={selectedId !== null && !selected} onSelect={() => onSelect(p.id)} />,
      );
    });
  }, [map, pins, selectedId, onSelect]);

  // 선택한 핀으로 이동, 선택을 풀면 전체 보기로
  useEffect(() => {
    if (!map) return;
    const k = window.kakao;
    const target = pins.find((p) => p.id === selectedId);
    if (target) {
      const pos = new k.maps.LatLng(target.lat, target.lng);
      if (prefersReducedMotion()) map.setCenter(pos);
      else map.panTo(pos);
    } else if (prevSelected.current) {
      fitPoints(map, pins);
    }
    prevSelected.current = target ? target.id : null;
    // 선택이 바뀔 때만 움직인다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, selectedId]);

  return (
    // 카드 목록을 내려도 보이도록 위에 고정. 높이는 화면의 약 30% (DESIGN 8장 화면 5~7)
    <div className="sticky top-0 z-20 w-full bg-gray-100 shadow-card" style={{ height: "30dvh" }}>
      <div ref={el} role="region" aria-label="후보 장소 지도" className="size-full" />
      {(failed || pins.length === 0) && (
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
          <span className="rounded-md bg-surface px-3 py-2 text-center text-body2 text-text-secondary shadow-card">
            {failed ? "지도를 불러오지 못했어요. 화면을 다시 열어 주세요." : "장소를 제안하면 여기에 핀이 찍혀요"}
          </span>
        </p>
      )}
    </div>
  );
}

/** 칸 종류 핀: 흰 아이콘 + 칸 색 원. 선택하면 한 단계 크게 + 장소명 말풍선, 나머지는 흐리게 */
function Pin({
  pin,
  selected,
  dimmed,
  onSelect,
}: {
  pin: CandidatePin;
  selected: boolean;
  dimmed: boolean;
  onSelect: () => void;
}) {
  const { Icon, bg } = SLOT_STYLE[pin.kind];
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${pin.slotName} 후보 ${pin.name}${pin.confirmed ? ", 확정" : ""}`}
      onClick={onSelect}
      className={`relative flex size-touch items-center justify-center rounded-full ${dimmed ? "opacity-50" : ""}`}
    >
      {selected && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 rounded-sm bg-gray-900 px-2 py-1 text-caption font-semibold whitespace-nowrap text-white">
          {pin.name}
        </span>
      )}
      <span
        className={[
          "flex items-center justify-center rounded-full border-2 border-white text-white shadow-float",
          bg,
          selected ? "size-10" : "size-8",
        ].join(" ")}
      >
        <Icon size={selected ? 20 : 16} aria-hidden />
      </span>
      {pin.confirmed && (
        <CircleCheck size={16} aria-hidden className="absolute right-0 bottom-0 rounded-full bg-primary text-white" />
      )}
    </button>
  );
}
