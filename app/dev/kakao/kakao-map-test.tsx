"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CircleCheck, CircleAlert, CircleDashed, MapPin, Search, Trash2, ChevronDown } from "lucide-react";
import { loadKakaoMaps } from "@/lib/kakao/load-sdk";
import type { KakaoPlace, PlaceSearchResult } from "@/lib/kakao/types";

type SearchMode = "rest" | "sdk";
type PinMode = "custom" | "default";
type CheckState = "idle" | "pass" | "fail";

// 지도 첫 화면 중심 (서울시청 부근). 장소를 고르면 고른 장소가 다 보이게 범위를 다시 잡는다.
const DEFAULT_CENTER = { lat: 37.5665, lng: 126.978 };
const MAX_SELECTED = 6;

// 토큰 값을 CSS 변수에서 읽어 온다 (SDK 선 색은 CSS 변수를 직접 못 받기 때문)
function readToken(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function hasCoreFields(p: KakaoPlace) {
  return Boolean(p.place_name && (p.road_address_name || p.address_name) && p.x && p.y);
}

export function KakaoMapTest() {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<kakao.maps.Map | null>(null);
  const layersRef = useRef<{ setMap(map: kakao.maps.Map | null): void }[]>([]);

  const [sdkState, setSdkState] = useState<CheckState>("idle");
  const [sdkError, setSdkError] = useState("");

  const [mode, setMode] = useState<SearchMode>("rest");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [results, setResults] = useState<KakaoPlace[] | null>(null);
  const [fieldState, setFieldState] = useState<Record<SearchMode, CheckState>>({ rest: "idle", sdk: "idle" });

  const [selected, setSelected] = useState<KakaoPlace[]>([]);
  const [pinMode, setPinMode] = useState<PinMode>("custom");
  const [nowIndex, setNowIndex] = useState(0);
  const [drawState, setDrawState] = useState<CheckState>("idle");
  const [drawError, setDrawError] = useState("");

  // 1) SDK 불러오기 + 지도 만들기
  useEffect(() => {
    let cancelled = false;
    loadKakaoMaps()
      .then((k) => {
        if (cancelled || !mapEl.current || mapRef.current) return;
        mapRef.current = new k.maps.Map(mapEl.current, {
          center: new k.maps.LatLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng),
          level: 5,
        });
        setSdkState("pass");
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setSdkState("fail");
        setSdkError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 2) 고른 장소를 핀 + 선으로 그리기. 장소·핀 모양·"지금" 위치가 바뀔 때 버튼 처리에서 부른다.
  function drawOnMap(next: { selected?: KakaoPlace[]; pinMode?: PinMode; nowIndex?: number }) {
    const map = mapRef.current;
    if (!map) return;
    const k = window.kakao;
    const places = next.selected ?? selected;
    const mode = next.pinMode ?? pinMode;
    const now = next.nowIndex ?? nowIndex;

    layersRef.current.forEach((l) => l.setMap(null));
    layersRef.current = [];
    if (places.length === 0) {
      setDrawState("idle");
      return;
    }

    try {
      const path = places.map((p) => new k.maps.LatLng(Number(p.y), Number(p.x)));

      // 핀 사이를 순서대로 잇는 선: --purple-500 (DESIGN 8장 화면 8)
      if (path.length > 1) {
        const line = new k.maps.Polyline({
          map,
          path,
          strokeWeight: 4,
          strokeColor: readToken("--purple-500"),
          strokeOpacity: 1,
        });
        layersRef.current.push(line);
      }

      path.forEach((position, i) => {
        if (mode === "default") {
          layersRef.current.push(new k.maps.Marker({ map, position, title: places[i].place_name }));
          return;
        }
        // 커스텀 핀: 순서 번호가 들어간 원. 지금 갈 곳은 한 단계 크게, 지난 장소는 회색.
        const state = i < now ? "past" : i === now ? "now" : "next";
        const el = document.createElement("div");
        el.textContent = String(i + 1);
        el.setAttribute("aria-label", `${i + 1}번째 장소 ${places[i].place_name}`);
        el.className = [
          "flex items-center justify-center rounded-full border-2 border-white shadow-float font-semibold tabular-nums",
          state === "now" && "size-10 bg-primary text-on-primary text-body1",
          state === "next" && "size-8 bg-primary text-on-primary text-body2",
          // TODO(확인 필요): 지난 핀(--gray-300) 위 숫자 색. 흰 글자는 대비가 낮아 임시로 gray-900 사용
          state === "past" && "size-8 bg-gray-300 text-gray-900 text-body2",
        ]
          .filter(Boolean)
          .join(" ");
        layersRef.current.push(
          new k.maps.CustomOverlay({ map, position, content: el, xAnchor: 0.5, yAnchor: 0.5, zIndex: state === "now" ? 3 : 1 }),
        );
      });

      if (path.length === 1) {
        map.setCenter(path[0]);
      } else {
        const bounds = new k.maps.LatLngBounds();
        path.forEach((p) => bounds.extend(p));
        map.setBounds(bounds);
      }
      setDrawState(path.length > 1 ? "pass" : "idle");
      setDrawError("");
    } catch (e) {
      setDrawState("fail");
      setDrawError(e instanceof Error ? e.message : "지도에 그리지 못했어요.");
    }
  }

  async function searchRest(q: string): Promise<KakaoPlace[]> {
    const res = await fetch(`/api/places/search?${new URLSearchParams({ query: q })}`);
    const data = (await res.json()) as PlaceSearchResult;
    if (!data.ok) throw new Error(data.message);
    return data.places;
  }

  function searchSdk(q: string): Promise<KakaoPlace[]> {
    return new Promise((resolve, reject) => {
      if (sdkState !== "pass") {
        reject(new Error("지도 SDK를 먼저 불러와야 해요. 위의 SDK 항목을 확인해 주세요."));
        return;
      }
      const k = window.kakao;
      new k.maps.services.Places().keywordSearch(q, (data, status) => {
        if (status === k.maps.services.Status.OK) resolve(data as KakaoPlace[]);
        else if (status === k.maps.services.Status.ZERO_RESULT) resolve([]);
        else reject(new Error("장소를 찾지 못했어요. 잠시 후 다시 시도해 주세요."));
      });
    });
  }

  async function onSearch(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) {
      setSearchError("검색할 장소 이름을 입력해 주세요.");
      return;
    }
    setSearching(true);
    setSearchError("");
    try {
      const places = mode === "rest" ? await searchRest(q) : await searchSdk(q);
      setResults(places);
      if (places.length > 0) {
        setFieldState((s) => ({ ...s, [mode]: places.every(hasCoreFields) ? "pass" : "fail" }));
      }
    } catch (err) {
      setResults(null);
      setFieldState((s) => ({ ...s, [mode]: "fail" }));
      setSearchError(err instanceof Error ? err.message : "장소를 찾지 못했어요.");
    } finally {
      setSearching(false);
    }
  }

  function addPlace(p: KakaoPlace) {
    if (selected.some((x) => x.id === p.id) || selected.length >= MAX_SELECTED) return;
    const next = [...selected, p];
    setSelected(next);
    drawOnMap({ selected: next });
  }

  function removePlace(id: string) {
    const next = selected.filter((x) => x.id !== id);
    setSelected(next);
    setNowIndex(0);
    drawOnMap({ selected: next, nowIndex: 0 });
  }

  function changePinMode(next: PinMode) {
    setPinMode(next);
    drawOnMap({ pinMode: next });
  }

  function changeNowIndex(next: number) {
    setNowIndex(next);
    drawOnMap({ nowIndex: next });
  }

  const checks: { label: string; state: CheckState; detail?: string }[] = [
    { label: "지도 SDK 불러오기 (JavaScript 키)", state: sdkState, detail: sdkError },
    { label: "장소 검색 · 서버(REST 키): 장소명·주소·좌표", state: fieldState.rest },
    { label: "장소 검색 · 브라우저(SDK): 장소명·주소·좌표", state: fieldState.sdk },
    { label: "핀과 선 그리기 (2곳 이상 추가)", state: drawState, detail: drawError },
  ];

  return (
    <main className="flex flex-col gap-8 px-gutter pt-6 pb-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-title1">카카오맵 연결 테스트</h1>
        <p className="text-body2 text-text-secondary">
          장소 검색으로 장소명·주소·좌표를 받을 수 있는지, 지도에 핀과 선을 원하는 모양으로 그릴 수 있는지 확인해요.
          확인이 끝나면 화면 1부터 만들어요.
        </p>
      </header>

      <section aria-labelledby="checks-title" className="flex flex-col gap-3">
        <h2 id="checks-title" className="text-title2">확인 결과</h2>
        <ul className="flex flex-col gap-2">
          {checks.map((c) => (
            <li key={c.label} className="flex items-start gap-2 text-body2">
              <StatusIcon state={c.state} />
              <div className="flex flex-col">
                <span className={c.state === "pass" ? "font-semibold" : undefined}>
                  {c.label} · {c.state === "pass" ? "성공" : c.state === "fail" ? "실패" : "아직 안 해봤어요"}
                </span>
                {c.state === "fail" && c.detail && <span className="text-caption text-error">{c.detail}</span>}
              </div>
            </li>
          ))}
        </ul>
        <p className="text-caption text-text-tertiary">
          핀 모양·선 색이 디자인대로 보이는지는 눈으로 확인해 주세요. 보라색 번호 핀, 보라색 선, 지금 갈 곳은 더 큰 핀, 지난 장소는 회색 핀이에요.
        </p>
      </section>

      <section aria-labelledby="search-title" className="flex flex-col gap-3">
        <h2 id="search-title" className="text-title2">1. 장소 검색</h2>

        <div role="group" aria-label="검색 방식" className="flex gap-2">
          {(
            [
              ["rest", "서버 (REST 키)"],
              ["sdk", "브라우저 (SDK)"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => setMode(value)}
              className={`min-h-touch rounded-full border px-4 text-body2 ${
                mode === value
                  ? "border-primary bg-primary-subtle font-semibold text-primary"
                  : "border-border bg-surface text-text-secondary"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={onSearch} className="flex gap-2">
          <label className="flex min-h-touch flex-1 items-center gap-2 rounded-md border border-border bg-surface px-3 focus-within:border-primary">
            <Search size={20} aria-hidden className="text-text-tertiary" />
            <span className="sr-only">장소 이름</span>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="예: 성수 카페"
              className="w-full bg-transparent text-body1 outline-none placeholder:text-text-disabled"
              enterKeyHint="search"
            />
          </label>
          <button
            type="submit"
            disabled={searching}
            className="min-h-touch rounded-md bg-primary px-4 text-body2 font-semibold text-on-primary active:bg-primary-pressed disabled:bg-disabled-bg disabled:text-text-disabled"
          >
            {searching ? "찾는 중" : "검색"}
          </button>
        </form>

        {searchError && (
          <p role="alert" className="flex items-center gap-1 text-body2 text-error">
            <CircleAlert size={16} aria-hidden />
            {searchError}
          </p>
        )}

        {results && results.length === 0 && (
          <p className="text-body2 text-text-secondary">검색 결과가 없어요. 다른 이름으로 찾아보세요.</p>
        )}

        {results && results.length > 0 && (
          <ul className="flex flex-col gap-3">
            {results.map((p) => {
              const added = selected.some((x) => x.id === p.id);
              return (
                <li key={p.id} className="flex flex-col gap-2 rounded-lg bg-surface p-4 shadow-card">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="text-body1 font-semibold">{p.place_name}</span>
                      <span className="text-body2 text-text-secondary">{p.road_address_name || p.address_name}</span>
                      <span className="text-caption text-text-tertiary">{p.category_name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => addPlace(p)}
                      disabled={added || selected.length >= MAX_SELECTED}
                      className="min-h-touch shrink-0 rounded-md bg-primary-subtle px-3 text-body2 font-semibold text-primary disabled:bg-disabled-bg disabled:text-text-disabled"
                    >
                      {added ? "추가됨" : "지도에 추가"}
                    </button>
                  </div>
                  <details className="group text-caption text-text-tertiary">
                    <summary className="flex min-h-touch cursor-pointer list-none items-center gap-1">
                      <ChevronDown size={16} aria-hidden className="transition-transform group-open:rotate-180" />
                      받은 값 전체 보기
                    </summary>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 tabular-nums">
                      {Object.entries(p).map(([key, value]) => (
                        <div key={key} className="contents">
                          <dt className="font-semibold">{key}</dt>
                          <dd className="break-all">{String(value) || "(비어 있음)"}</dd>
                        </div>
                      ))}
                    </dl>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="map-title" className="flex flex-col gap-3">
        <h2 id="map-title" className="text-title2">2. 지도 핀 · 선</h2>

        <div role="group" aria-label="핀 모양" className="flex gap-2">
          {(
            [
              ["custom", "번호 핀 (직접 만든 모양)"],
              ["default", "카카오 기본 핀"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={pinMode === value}
              onClick={() => changePinMode(value)}
              className={`min-h-touch rounded-full border px-4 text-body2 ${
                pinMode === value
                  ? "border-primary bg-primary-subtle font-semibold text-primary"
                  : "border-border bg-surface text-text-secondary"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* 화면 8 기준: 지도는 화면 높이의 약 40% (DESIGN 8장) */}
        <div
          ref={mapEl}
          role="region"
          aria-label="테스트 지도"
          className="w-full overflow-hidden rounded-lg bg-gray-100"
          style={{ height: "40dvh" }}
        >
          {sdkState === "fail" && (
            <p className="flex h-full items-center justify-center p-4 text-center text-body2 text-text-secondary">
              지도를 불러오지 못했어요. 위의 확인 결과를 봐 주세요.
            </p>
          )}
        </div>

        {selected.length === 0 ? (
          <p className="text-body2 text-text-secondary">검색 결과에서 장소를 2곳 이상 추가하면 핀과 선이 그려져요.</p>
        ) : (
          <ol className="flex flex-col gap-2">
            {selected.map((p, i) => (
              <li key={p.id} className="flex items-center gap-2 rounded-lg border border-border bg-surface p-2 pl-3">
                <MapPin size={20} aria-hidden className="shrink-0 text-primary" />
                <span className="w-6 shrink-0 text-body2 font-semibold tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-body2">{p.place_name}</span>
                <button
                  type="button"
                  aria-pressed={nowIndex === i}
                  onClick={() => changeNowIndex(i)}
                  className={`min-h-touch shrink-0 rounded-full px-3 text-caption ${
                    nowIndex === i ? "bg-primary font-semibold text-on-primary" : "bg-gray-100 text-text-secondary"
                  }`}
                >
                  {nowIndex === i ? "지금" : "지금으로"}
                </button>
                <button
                  type="button"
                  onClick={() => removePlace(p.id)}
                  aria-label={`${p.place_name} 빼기`}
                  className="flex size-touch shrink-0 items-center justify-center rounded-md text-text-tertiary"
                >
                  <Trash2 size={20} aria-hidden />
                </button>
              </li>
            ))}
          </ol>
        )}
      </section>
    </main>
  );
}

function StatusIcon({ state }: { state: CheckState }) {
  if (state === "pass") return <CircleCheck size={20} aria-hidden className="shrink-0 text-success" />;
  if (state === "fail") return <CircleAlert size={20} aria-hidden className="shrink-0 text-error" />;
  return <CircleDashed size={20} aria-hidden className="shrink-0 text-text-disabled" />;
}
