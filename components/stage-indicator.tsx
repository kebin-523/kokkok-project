// 현재 단계 표시 (DESIGN 7-7): 시간 정하기 → 장소 정하기 → 당일 코스
import { CircleCheck } from "lucide-react";
import { STAGES, type Stage } from "@/lib/room";

export function StageIndicator({ current }: { current: Stage }) {
  const currentIndex = STAGES.findIndex((s) => s.id === current);
  return (
    <nav aria-label="진행 단계">
      <ol className="flex border-b border-border">
        {STAGES.map((stage, i) => {
          const state = i < currentIndex ? "done" : i === currentIndex ? "current" : "todo";
          return (
            <li
              key={stage.id}
              aria-current={state === "current" ? "step" : undefined}
              className={[
                "-mb-px flex min-h-touch flex-1 items-center justify-center gap-1 border-b-2 text-body2",
                state === "current" && "border-primary font-semibold text-primary",
                state === "done" && "border-transparent text-text-secondary",
                state === "todo" && "border-transparent text-text-disabled",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {state === "done" && <CircleCheck size={16} aria-hidden />}
              {stage.label}
              {state === "done" && <span className="sr-only">(완료)</span>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
