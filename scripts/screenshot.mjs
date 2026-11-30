#!/usr/bin/env node
// 화면 디자인 기록용 스크린샷 (/design-log 스킬에서 사용)
//
// 사용법
//   node scripts/screenshot.mjs --screen 1
//   node scripts/screenshot.mjs --screen 4 --url /r/<방id>
//   node scripts/screenshot.mjs --login --url /r/<방id>     # 처음 한 번: 내 세션 저장
//   node scripts/screenshot.mjs --screen 7 --next-name       # 찍지 않고 다음 파일 경로만 출력
//                                                            # (playwright 플러그인으로 찍을 때 같은 이름 규칙을 쓰려고)
//
// - 375px 폭, 페이지 전체를 캡처해 docs/design-log/shots/화면N_YYYYMMDD_순번.png 로 저장한다.
// - 화면 3~8은 "내 익명 로그인 세션"(.playwright-profile/)으로 연다. 처음엔 --login으로 저장한다.
// - 화면 2(링크로 입장)는 참여 전 화면이라 세션 없이 새 브라우저로 연다. 아무것도 입력하지 않는다.
// - 개발 서버가 꺼져 있으면 "개발 서버를 켜주세요"라고 알리고 끝낸다.

import { existsSync, mkdirSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SHOTS_DIR = path.join(ROOT, "docs", "design-log", "shots");
const PROFILE_DIR = path.join(ROOT, ".playwright-profile");
const VIEWPORT = { width: 375, height: 812 };

// ---- 인자 ----
const args = process.argv.slice(2);
const get = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const has = (name) => args.includes(`--${name}`);

const base = (get("base") ?? "http://localhost:3000").replace(/\/$/, "");
const screen = Number(get("screen"));
// Windows Git Bash는 "/r/abc"를 "R:/abc"로 바꿔 넘기므로 되돌리고, 앞의 "/"가 없으면 붙인다
function normalizeUrlPath(raw) {
  if (!raw) return raw;
  const drive = raw.match(/^([A-Za-z]):[\\/](.*)$/);
  if (drive) return `/${drive[1].toLowerCase()}/${drive[2].replace(/\\/g, "/")}`;
  return raw.startsWith("/") ? raw : `/${raw}`;
}
const urlPath = normalizeUrlPath(get("url")) ?? (screen === 1 ? "/" : undefined);
const login = has("login");

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!login && !(screen >= 1 && screen <= 8)) fail("--screen 에 화면 번호(1~8)를 넣어 주세요. 예: --screen 4");

// ---- 다음 파일 이름만 알려주기 (캡처·서버 확인 없음) ----
if (has("next-name")) {
  console.log(path.relative(ROOT, nextShotPath()).split(path.sep).join("/"));
  process.exit(0);
}

if (!urlPath) fail("--url 에 방 주소를 넣어 주세요. 예: --url /r/<방id>");

// ---- 개발 서버 확인 ----
try {
  await fetch(base, { signal: AbortSignal.timeout(5000) });
} catch {
  fail(`개발 서버를 켜주세요 (npm run dev). ${base} 에 연결하지 못했어요.`);
}

const target = base + urlPath;

// ---- 세션 저장 모드 ----
if (login) {
  const ctx = await chromium.launchPersistentContext(PROFILE_DIR, { headless: false, viewport: VIEWPORT });
  const page = ctx.pages()[0] ?? (await ctx.newPage());
  await page.goto(target);
  console.log("브라우저 창에서 방에 들어간 뒤(제안자라면 방을 만든 그 세션으로), 창을 닫아 주세요.");
  await new Promise((resolve) => ctx.on("close", resolve));
  console.log(`세션을 저장했어요: ${path.relative(ROOT, PROFILE_DIR)}`);
  process.exit(0);
}

// ---- 화면별로 그 상태까지 가는 동작 (PRD 7장 화면 번호) ----
const ACTIONS = {
  3: async (page) => {
    const tab = page.getByRole("tab", { name: "내 시간" });
    if (await tab.count()) await tab.click();
  },
  4: async (page) => {
    const tab = page.getByRole("tab", { name: "겹치는 시간" });
    if (!(await tab.count())) fail("겹치는 시간 탭이 없어요. 시간 정하기 단계의 제안자 세션인지 확인해 주세요.");
    await tab.click();
    await page.waitForFunction(() => !document.querySelector("td button:disabled"), null, { timeout: 15000 });
  },
  6: async (page) => {
    const btn = page.getByRole("button", { name: "장소 제안하기" }).first();
    if (!(await btn.count())) fail("장소 제안하기 버튼이 없어요. 장소 정하기 단계인지 확인해 주세요.");
    await btn.click();
    await page.getByRole("dialog").waitFor();
  },
  8: async (page) => {
    await page.getByRole("region", { name: "코스 지도" }).waitFor({ timeout: 20000 });
    await page.waitForTimeout(3000); // 지도 타일·핀이 그려질 시간
  },
};

// ---- 저장 파일 이름: 화면N_YYYYMMDD_순번.png (한국 날짜) ----
function nextShotPath() {
  mkdirSync(SHOTS_DIR, { recursive: true });
  const ymd = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(new Date()).replaceAll("-", "");
  const prefix = `화면${screen}_${ymd}_`;
  const used = readdirSync(SHOTS_DIR)
    .filter((f) => f.startsWith(prefix) && f.endsWith(".png"))
    .map((f) => Number(f.slice(prefix.length, -4)))
    .filter(Number.isFinite);
  const seq = String((used.length ? Math.max(...used) : 0) + 1).padStart(2, "0");
  return path.join(SHOTS_DIR, `${prefix}${seq}.png`);
}

// ---- 캡처 ----
const freshContext = screen === 1 || screen === 2; // 화면 1·2는 세션 없이도 같은 화면
if (!freshContext && !existsSync(PROFILE_DIR)) {
  fail(`저장된 세션이 없어요. 먼저 실행해 주세요: node scripts/screenshot.mjs --login --url ${urlPath}`);
}

let browser;
let ctx;
if (freshContext) {
  browser = await chromium.launch();
  ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
} else {
  ctx = await chromium.launchPersistentContext(PROFILE_DIR, { viewport: VIEWPORT, deviceScaleFactor: 2 });
}

try {
  const page = await ctx.newPage();
  await page.goto(target, { waitUntil: "networkidle" });
  // 불러오는 중 문구가 사라질 때까지
  await page
    .waitForFunction(() => !/불러오고 있어요/.test(document.body.innerText), null, { timeout: 20000 })
    .catch(() => {});
  if (screen === 2 && (await page.getByText("약속에 초대받았어요").count()) === 0) {
    fail("입장 화면이 보이지 않아요. 방 주소를 확인해 주세요.");
  }
  await ACTIONS[screen]?.(page);
  // 개발 모드 표시(Next.js "N" 버튼)는 실제 화면이 아니므로 숨긴다
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await page.waitForTimeout(500);

  const out = nextShotPath();
  await page.screenshot({ path: out, fullPage: true });
  console.log(path.relative(ROOT, out).split(path.sep).join("/"));
} finally {
  await ctx.close();
  await browser?.close();
}
