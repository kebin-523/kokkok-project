import type { ReactNode } from "react";

// 하단 고정 버튼 영역 (DESIGN 4-2): L 버튼 + 위아래 space-3 + iOS 홈 바 영역
export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 bg-surface px-gutter pt-3 pb-[calc(var(--space-3)+env(safe-area-inset-bottom))] shadow-float">
      {children}
    </div>
  );
}
