"use client";

// 토스트 (DESIGN 7-8): 하단 고정 버튼 위 가운데, 2.5초 후 사라짐
import { useCallback, useRef, useState } from "react";

const TOAST_MS = 2500;

export function useToast() {
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((text: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage(text);
    timer.current = setTimeout(() => setMessage(""), TOAST_MS);
  }, []);

  return { message, show };
}

export function Toast({ message }: { message: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--spacing-control-l)+var(--space-6)+env(safe-area-inset-bottom))] z-20 flex justify-center px-gutter"
    >
      {message && (
        <p className="rounded-md bg-gray-900 px-4 py-3 text-body2 text-white shadow-float">{message}</p>
      )}
    </div>
  );
}
