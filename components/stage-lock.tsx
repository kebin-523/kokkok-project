"use client";

// 단계 잠금 (DESIGN 7-6): 시간 확정 전에도 장소 단계를 숨기지 않고 흐리게 보여 준다
import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import { fetchCourse, type CourseSlot } from "@/lib/course";

export function StageLock({ roomId }: { roomId: string }) {
  const [slots, setSlots] = useState<CourseSlot[] | null>(null);

  useEffect(() => {
    let active = true;
    fetchCourse(roomId)
      .then((c) => active && setSlots(c.visible))
      .catch((err) => console.error("[stage-lock] load", err));
    return () => {
      active = false;
    };
  }, [roomId]);

  return (
    <section aria-labelledby="stage-lock-title" className="relative mx-gutter mb-8 border-t border-border pt-6">
      {/* 잠긴 장소 단계 미리보기: 투명도 0.4, 누를 수 없음 */}
      <div aria-hidden className="pointer-events-none flex flex-col gap-3 opacity-40 select-none">
        <p className="text-title2">어디로 갈까요?</p>
        {(slots ?? []).map((slot) => (
          <div key={slot.id} className="flex flex-col gap-2">
            <p className="text-body1 font-semibold">{slot.name}</p>
            <div className="h-control-l rounded-lg border border-dashed border-border" />
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center">
        <div className="flex items-start gap-3 rounded-lg bg-surface p-4 shadow-float">
          <Lock size={20} aria-hidden className="shrink-0 text-text-secondary" />
          <div className="flex flex-col gap-1">
            <h2 id="stage-lock-title" className="text-body1 font-semibold">
              약속 날짜를 정하고 있어요
            </h2>
            <p className="text-body2 text-text-secondary">날짜가 확정되면 장소를 제안할 수 있어요</p>
          </div>
        </div>
      </div>
    </section>
  );
}
