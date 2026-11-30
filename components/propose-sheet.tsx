"use client";

// 화면 6. 후보 추가 (전원) — PRD 7-3, DESIGN 7-3 장소 검색
// 메인: 장소명 검색 → 결과 선택 / 서브: 링크 붙여넣기 + 장소명 입력
import { useState, type FormEvent } from "react";
import { Check, CircleAlert, Search } from "lucide-react";
import { BottomSheet } from "@/components/bottom-sheet";
import { Button } from "@/components/button";
import { errorMessage } from "@/lib/errors";
import type { KakaoPlace } from "@/lib/kakao/types";
import { LINK_PLACE_NAME_MAX, proposeLinkPlace, proposeSearchPlace, safeUrl, searchPlaces } from "@/lib/places";

type Tab = "search" | "link";

const inputClass = (invalid: boolean) =>
  [
    "h-control-l w-full rounded-md border bg-surface px-4 text-body1 outline-none placeholder:text-text-disabled",
    invalid ? "border-2 border-error" : "border-border focus:border-2 focus:border-purple-500",
  ].join(" ");

export function ProposeSheet({
  roomId,
  slotId,
  slotName,
  myId,
  existingKakaoIds,
  onClose,
  onProposed,
}: {
  roomId: string;
  slotId: string;
  slotName: string;
  myId: string;
  existingKakaoIds: Set<string>;
  onClose: () => void;
  onProposed: () => Promise<void>;
}) {
  const [tab, setTab] = useState<Tab>("search");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<KakaoPlace[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState<KakaoPlace | null>(null);
  const [linkName, setLinkName] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return setError("찾을 장소 이름을 입력해 주세요");
    setSearching(true);
    setError("");
    setPicked(null);
    try {
      setResults(await searchPlaces(q));
    } catch (err) {
      setResults(null);
      setError(errorMessage(err) || "장소를 찾지 못했어요. 잠시 후 다시 시도해 주세요");
    } finally {
      setSearching(false);
    }
  }

  async function submit() {
    setError("");
    if (tab === "search") {
      if (!picked) return setError("검색 결과에서 장소를 골라 주세요");
    } else {
      if (!linkName.trim()) return setError("장소 이름을 입력해 주세요");
      if (linkName.trim().length > LINK_PLACE_NAME_MAX)
        return setError(`장소 이름은 ${LINK_PLACE_NAME_MAX}자까지 쓸 수 있어요`);
      if (!safeUrl(linkUrl.trim())) return setError("http:// 또는 https://로 시작하는 링크를 붙여 넣어 주세요");
    }
    setSaving(true);
    try {
      if (tab === "search" && picked) await proposeSearchPlace(roomId, slotId, myId, picked);
      else await proposeLinkPlace(roomId, slotId, myId, linkName, linkUrl);
      await onProposed();
    } catch (err) {
      console.error("[propose]", err);
      const msg = errorMessage(err);
      setError(
        msg.includes("places_slot_external_place_key")
          ? "이미 후보에 있는 곳이에요. 콕으로 응원해 주세요"
          : msg.includes("row-level security")
            ? "이 칸에는 지금 제안할 수 없어요. 화면을 다시 열어 주세요"
            : "제안하지 못했어요. 잠시 후 다시 시도해 주세요",
      );
      setSaving(false);
    }
  }

  return (
    <BottomSheet
      title={`${slotName}에 장소 제안하기`}
      onClose={onClose}
      footer={
        <Button type="button" className="w-full" loading={saving} onClick={submit}>
          제안하기
        </Button>
      }
    >
      <div className="flex flex-col gap-4">
        <div role="tablist" aria-label="제안 방법" className="flex rounded-md bg-gray-100 p-1">
          {(
            [
              ["search", "장소 검색"],
              ["link", "링크 붙여넣기"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => {
                setTab(value);
                setError("");
              }}
              className={`min-h-touch flex-1 rounded-sm text-body2 ${
                tab === value ? "bg-surface font-semibold text-primary shadow-card" : "text-text-secondary"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "search" ? (
          <div className="flex flex-col gap-3">
            <form onSubmit={onSearch} role="search" className="flex gap-2">
              <label className="flex h-control-l flex-1 items-center gap-2 rounded-md border border-border bg-surface px-3 focus-within:border-2 focus-within:border-purple-500">
                <Search size={20} aria-hidden className="shrink-0 text-text-tertiary" />
                <span className="sr-only">장소 이름</span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="예: 성수 카페"
                  enterKeyHint="search"
                  autoComplete="off"
                  className="w-full bg-transparent text-body1 outline-none placeholder:text-text-disabled"
                />
              </label>
              <Button type="submit" variant="secondary" size="l" loading={searching} className="shrink-0">
                검색
              </Button>
            </form>

            {results && results.length === 0 && (
              <p className="text-body2 text-text-secondary">검색 결과가 없어요. 다른 이름으로 찾아보세요.</p>
            )}
            {results && results.length > 0 && (
              <ul aria-label="검색 결과" className="flex flex-col">
                {results.map((p) => {
                  const already = existingKakaoIds.has(p.id);
                  const selected = picked?.id === p.id;
                  return (
                    <li key={p.id} className="border-b border-border last:border-b-0">
                      <button
                        type="button"
                        disabled={already}
                        aria-pressed={selected}
                        onClick={() => setPicked(p)}
                        className={`flex w-full items-start gap-2 rounded-md px-2 py-3 text-left ${
                          selected ? "bg-primary-subtle" : ""
                        } disabled:cursor-not-allowed`}
                      >
                        <span className="flex min-w-0 flex-1 flex-col gap-1">
                          <span
                            className={`text-body1 font-semibold ${already ? "text-text-disabled" : selected ? "text-primary" : ""}`}
                          >
                            {p.place_name}
                          </span>
                          <span className="text-body2 text-text-tertiary">{p.road_address_name || p.address_name}</span>
                          {already && <span className="text-caption text-text-tertiary">이미 후보에 있어요</span>}
                        </span>
                        {selected && <Check size={20} aria-hidden className="shrink-0 text-primary" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <label htmlFor="field-link-name" className="text-body2 font-semibold">
                  장소 이름
                </label>
                <span className="text-caption text-text-tertiary tabular-nums">
                  {linkName.trim().length}/{LINK_PLACE_NAME_MAX}
                </span>
              </div>
              <input
                id="field-link-name"
                value={linkName}
                onChange={(e) => setLinkName(e.target.value)}
                maxLength={LINK_PLACE_NAME_MAX}
                placeholder="예: 성수 루프탑 바"
                autoComplete="off"
                className={inputClass(false)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="field-link-url" className="text-body2 font-semibold">
                링크
              </label>
              <input
                id="field-link-url"
                type="url"
                inputMode="url"
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://"
                autoComplete="off"
                className={inputClass(false)}
              />
              <p className="text-caption text-text-tertiary">링크로 추가한 곳은 지도에 표시되지 않아요</p>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="flex items-start gap-1 text-body2 text-error">
            <CircleAlert size={16} aria-hidden className="shrink-0" />
            {error}
          </p>
        )}
      </div>
    </BottomSheet>
  );
}
