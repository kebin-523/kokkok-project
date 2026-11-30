import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "콕콕",
  description: "함께 정한 약속이 그대로 당일 코스가 돼요",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full">
      <body className="min-h-full">
        {/* 모바일 우선: 콘텐츠 최대 폭 480px 가운데 정렬 (DESIGN 4-2) */}
        <div className="mx-auto min-h-full w-full max-w-layout bg-surface">{children}</div>
      </body>
    </html>
  );
}
