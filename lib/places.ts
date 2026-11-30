// 장소 후보 (화면 6). 카카오 응답 → places 컬럼 연결은 DB.md 3-5 표를 따른다.
import type { KakaoPlace, PlaceSearchResult } from "@/lib/kakao/types";
import { ensureSignedIn, getSupabase } from "@/lib/supabase/client";

export const LINK_PLACE_NAME_MAX = 30; // 2026-12-01 결정

export type Place = {
  id: string;
  slot_id: string;
  proposed_by: string;
  source: "search" | "link";
  name: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  external_place_id: string | null;
  external_url: string | null;
  created_at: string;
};

export const PLACE_COLUMNS =
  "id, slot_id, proposed_by, source, name, address, lat, lng, external_place_id, external_url, created_at";

/** http(s) 링크만 화면에서 연다 (DB에서도 같은 검사) */
export function safeUrl(url: string | null): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export function linkDomain(url: string | null): string {
  const safe = safeUrl(url);
  return safe ? new URL(safe).hostname.replace(/^www\./, "") : "";
}

/** 장소 검색 (서버 /api/places/search). 로그인 토큰을 함께 보내야 서버가 검색해 준다. */
export async function searchPlaces(query: string): Promise<KakaoPlace[]> {
  await ensureSignedIn();
  const { data: auth } = await getSupabase().auth.getSession();
  const res = await fetch(`/api/places/search?${new URLSearchParams({ query })}`, {
    headers: auth.session ? { Authorization: `Bearer ${auth.session.access_token}` } : {},
  });
  const data = (await res.json()) as PlaceSearchResult;
  if (!data.ok) throw new Error(data.message);
  return data.places;
}

export async function proposeSearchPlace(roomId: string, slotId: string, me: string, p: KakaoPlace) {
  const { error } = await getSupabase().from("places").insert({
    room_id: roomId,
    slot_id: slotId,
    proposed_by: me,
    source: "search",
    name: p.place_name,
    address: p.road_address_name || p.address_name || null,
    lat: Number(p.y),
    lng: Number(p.x),
    external_place_id: p.id,
    external_url: safeUrl(p.place_url),
  });
  if (error) throw error;
}

export async function proposeLinkPlace(roomId: string, slotId: string, me: string, name: string, url: string) {
  const { error } = await getSupabase().from("places").insert({
    room_id: roomId,
    slot_id: slotId,
    proposed_by: me,
    source: "link",
    name: name.trim(),
    external_url: url.trim(),
  });
  if (error) throw error;
}

export async function deletePlace(placeId: string) {
  const { error } = await getSupabase().from("places").delete().eq("id", placeId);
  if (error) throw error;
}
