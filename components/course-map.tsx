"use client";

// 당일 코스 지도 (DESIGN 8장 화면 8 지도 핀)
// 번호 핀(커스텀 오버레이) + 순서대로 잇는 선(Polyline). 좌표가 없는 링크 후보는 지도에서 빠진다.
import { useEffect, useRef, useState } from "react";
import { loadKakaoMaps } from "@/lib/kakao/load-sdk";
import type { ItemState, TimelineItem } from "@/lib/timeline";

type Layer = { setMap(map: kakao.maps.Map | null): void };

function readToken(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export function CourseMap({ items, states }: { items: TimelineItem[]; states: ItemState[] }) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<kakao.maps.Map | null>(null);
  const layers = useRef<Layer[]>([]);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  // 지도 만들기 (한 번)
  useEffect(() => {
    let active = true;
    loadKakaoMaps()
      .then((k) => {
        if (!active || !el.current || mapRef.current) return;
        mapRef.current = new k.maps.Map(el.current, { center: new k.maps.LatLng(37.5665, 126.978), level: 5 });
        setReady(true);
      })
      .catch((err) => {
        console.error("[map] load", err);
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // 핀과 선 그리기 (외부 지도와 동기화)
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    const k = window.kakao;
    layers.current.forEach((l) => l.setMap(null));
    layers.current = [];

    const points = items
      .map((item, i) => ({ item, i, state: states[i] }))
      .filter(({ item }) => item.place?.lat != null && item.place?.lng != null);
    if (points.length === 0) return;

    const path = points.map(({ item }) => new k.maps.LatLng(item.place!.lat!, item.place!.lng!));
    if (path.length > 1) {
      layers.current.push(
        new k.maps.Polyline({ map, path, strokeWeight: 4, strokeColor: readToken("--purple-500"), strokeOpacity: 1 }),
      );
    }
    points.forEach(({ item, i, state }, idx) => {
      const pin = document.createElement("div");
      pin.textContent = String(i + 1);
      pin.setAttribute("aria-label", `${i + 1}번째 ${item.place!.name}`);
      pin.className = [
        "flex items-center justify-center rounded-full border-2 border-white shadow-float font-semibold tabular-nums",
        state === "now" && "size-10 bg-primary text-on-primary text-body1",
        (state === "next" || state === "upcoming") && "size-8 bg-primary text-on-primary text-body2",
        state === "past" && "size-8 bg-gray-300 text-gray-900 text-body2",
      ]
        .filter(Boolean)
        .join(" ");
      layers.current.push(
        new k.maps.CustomOverlay({
          map,
          position: path[idx],
          content: pin,
          xAnchor: 0.5,
          yAnchor: 0.5,
          zIndex: state === "now" ? 3 : 1,
        }),
      );
    });

    if (path.length === 1) map.setCenter(path[0]);
    else {
      const bounds = new k.maps.LatLngBounds();
      path.forEach((p) => bounds.extend(p));
      map.setBounds(bounds);
    }
  }, [ready, items, states]);

  const hasPoints = items.some((it) => it.place?.lat != null);

  return (
    // 지도는 화면 높이의 약 40% (DESIGN 8장 화면 8)
    <div className="relative w-full bg-gray-100" style={{ height: "40dvh" }}>
      <div ref={el} role="region" aria-label="코스 지도" className="size-full" />
      {(failed || !hasPoints) && (
        <p className="absolute inset-0 flex items-center justify-center p-4 text-center text-body2 text-text-secondary">
          {failed ? "지도를 불러오지 못했어요. 화면을 다시 열어 주세요." : "지도에 표시할 장소가 없어요."}
        </p>
      )}
    </div>
  );
}
