"use client";

// 카카오 지도를 한 번 만들어 돌려준다 (화면 5~7 후보 지도 · 화면 8 코스 지도 공통)
import { useEffect, useState, type RefObject } from "react";
import { loadKakaoMaps } from "@/lib/kakao/load-sdk";

/** 장소가 없을 때 보여줄 기본 중심 (서울시청) */
const DEFAULT_CENTER = { lat: 37.5665, lng: 126.978 };
const DEFAULT_LEVEL = 5;

export function useKakaoMap(el: RefObject<HTMLDivElement | null>) {
  const [map, setMap] = useState<kakao.maps.Map | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    loadKakaoMaps()
      .then((k) => {
        if (!active || !el.current) return;
        setMap(
          new k.maps.Map(el.current, {
            center: new k.maps.LatLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng),
            level: DEFAULT_LEVEL,
          }),
        );
      })
      .catch((err) => {
        console.error("[map] load", err);
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [el]);

  return { map, failed };
}

/** 점들이 한 화면에 다 들어오게 맞춘다. 하나면 그 점을 가운데로 */
export function fitPoints(map: kakao.maps.Map, points: { lat: number; lng: number }[]) {
  const k = window.kakao;
  if (points.length === 0) return;
  if (points.length === 1) {
    map.setCenter(new k.maps.LatLng(points[0].lat, points[0].lng));
    return;
  }
  const bounds = new k.maps.LatLngBounds();
  points.forEach((p) => bounds.extend(new k.maps.LatLng(p.lat, p.lng)));
  map.setBounds(bounds);
}

/** 움직임 줄이기 설정이면 지도 이동 애니메이션을 끈다 (DESIGN 10장) */
export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
