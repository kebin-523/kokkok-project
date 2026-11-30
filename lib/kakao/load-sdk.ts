// 카카오맵 JavaScript SDK를 한 번만 불러온다.
// - 스크립트 주소: //dapi.kakao.com/v2/maps/sdk.js?appkey=...&libraries=services (공식 가이드)
// - 동적으로 넣을 때는 autoload=false 후 kakao.maps.load(callback) (SDK 타입 정의의 설명 기준)
// - JavaScript 키는 카카오 개발자 콘솔에 등록한 도메인에서만 동작한다.

const SDK_URL = "https://dapi.kakao.com/v2/maps/sdk.js";

let loading: Promise<typeof kakao> | null = null;

export function loadKakaoMaps(): Promise<typeof kakao> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("브라우저에서만 불러올 수 있어요."));
  }
  if (loading) return loading;

  const appKey = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;
  if (!appKey) {
    return Promise.reject(new Error("NEXT_PUBLIC_KAKAO_JS_KEY가 설정되지 않았어요."));
  }

  loading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `${SDK_URL}?${new URLSearchParams({ appkey: appKey, autoload: "false", libraries: "services" })}`;
    script.async = true;
    script.onload = () => {
      if (!window.kakao?.maps) {
        reject(new Error("SDK 스크립트는 받았지만 kakao.maps가 없어요. 키·도메인 등록을 확인해 주세요."));
        return;
      }
      window.kakao.maps.load(() => resolve(window.kakao));
    };
    script.onerror = () => {
      loading = null;
      reject(new Error("SDK 스크립트를 받지 못했어요. 키, 도메인 등록, 카카오맵 사용 설정을 확인해 주세요."));
    };
    document.head.appendChild(script);
  });

  return loading;
}
