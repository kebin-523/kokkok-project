"use client";

// 바텀시트 (DESIGN 5-1 바텀시트 상단 --radius-lg, 5-2 --shadow-float)
// 브라우저 기본 모달(<dialog>)을 써서 포커스 가두기와 Esc 닫기를 맡긴다. 열 때만 그린다.
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function BottomSheet({
  title,
  onClose,
  children,
  footer,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onCancel={onClose}
      className="m-0 mt-auto w-full max-w-none bg-transparent p-0 backdrop:bg-gray-900/40"
    >
      <div className="mx-auto flex max-h-[85dvh] w-full max-w-layout flex-col rounded-t-lg bg-surface shadow-float">
        <header className="flex items-center justify-between gap-2 px-gutter pt-4">
          <h2 className="text-title2">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="flex size-touch shrink-0 items-center justify-center rounded-md text-text-tertiary"
          >
            <X size={20} aria-hidden />
          </button>
        </header>
        <div className="overflow-y-auto px-gutter py-4">{children}</div>
        {footer && (
          <div className="px-gutter pt-3 pb-[calc(var(--space-3)+env(safe-area-inset-bottom))] shadow-float">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}
