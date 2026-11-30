// 칸 종류별 아이콘·색 (DESIGN 2-6 칸 종류 색 · 6장 아이콘 · 2026-12-01 추가)
// 지도 핀(흰 아이콘 + 칸 색 배경)과 칸 헤더 아이콘에만 쓴다. 색만으로 구분하지 않도록 아이콘을 늘 함께 쓴다.
import { Coffee, MapPin, ShoppingBag, Utensils, Wine, type LucideIcon } from "lucide-react";
import type { SlotKind } from "@/lib/constants";

export const SLOT_STYLE: Record<SlotKind, { Icon: LucideIcon; bg: string; text: string }> = {
  lunch: { Icon: Utensils, bg: "bg-slot-lunch", text: "text-slot-lunch" },
  cafe: { Icon: Coffee, bg: "bg-slot-cafe", text: "text-slot-cafe" },
  shopping: { Icon: ShoppingBag, bg: "bg-slot-shopping", text: "text-slot-shopping" },
  dinner: { Icon: Wine, bg: "bg-slot-dinner", text: "text-slot-dinner" },
  // 직접 추가한 칸은 UI 퍼플 (흰 아이콘이 올라가므로 600)
  custom: { Icon: MapPin, bg: "bg-primary", text: "text-primary" },
};
