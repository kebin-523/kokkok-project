// 버튼 (DESIGN 7-1). 한 화면에 primary는 1개만 쓴다.
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "ghost";
type Size = "l" | "m";

const VARIANT: Record<Variant, string> = {
  primary: "bg-primary text-on-primary active:bg-primary-pressed",
  secondary: "bg-primary-subtle text-primary active:bg-purple-100",
  ghost: "bg-transparent text-text-secondary active:bg-gray-100",
};

const SIZE: Record<Size, string> = {
  l: "h-control-l text-body1",
  m: "h-touch text-body2",
};

export function buttonClass(variant: Variant = "primary", size: Size = "l", extra = "") {
  return [
    "inline-flex items-center justify-center gap-2 rounded-md px-4 font-semibold",
    "disabled:bg-disabled-bg disabled:text-text-disabled disabled:cursor-not-allowed",
    VARIANT[variant],
    SIZE[size],
    extra,
  ].join(" ");
}

export function Button({
  variant = "primary",
  size = "l",
  loading = false,
  className = "",
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      className={buttonClass(variant, size, `${loading ? "pointer-events-none" : ""} ${className}`)}
    >
      {loading ? (
        <>
          <span
            aria-hidden
            className="size-5 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
          <span className="sr-only">처리하는 중</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
