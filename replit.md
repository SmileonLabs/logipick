# 로지픽 (Logipick)

B2B 기업 구매 대행 및 후불 여신 정산 서비스 MVP 웹앱. 한국어 UI, 모든 응답 한국어.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — API 서버 (port 5000 → proxy: /api)
- `pnpm --filter @workspace/logipick run dev` — 프론트엔드 (port 24255 → proxy: /)
- `pnpm run typecheck` — 전체 타입 검사
- `pnpm --filter @workspace/api-server run test` — API 통합 테스트 (vitest + supertest, 실제 dev DB 연동). 테스트 파일: `sourcing.test.ts`(주문 연동 소싱), `orders.test.ts`(여신 차감·취소/검수 복원·동시성·CANCELLED terminal), `review.test.ts`(이상 지출 검수: FLAGGED 판정·진행 가드·권한/교차회사·승인/거절 결과), `agent.test.ts`(AI 구매 사원 승인 발주·여신 차감·동시 승인), `admin.test.ts`(검수 대기 가시화: `/admin/stats.flaggedCount`·`/admin/orders?review=FLAGGED`가 FLAGGED·미취소만 집계/반환 — 거절(CANCELLED)·정상·승인 제외), `ai.test.ts`(`classifySpending` fail-open 단위 테스트: OpenAI throw/이상 응답/무키 시 NORMAL 폴백, `vi.mock("openai")`+`vi.hoisted`). `classifySpending`/`searchNaverShopping`은 모킹(env에 키 존재 → 실호출 방지). DB 픽스처 공유라 직렬 실행(`fileParallelism:false`).
- `pnpm run build` — 전체 빌드
- `pnpm --filter @workspace/api-spec run codegen` — OpenAPI → React Query 훅 + Zod 스키마 재생성
- `pnpm --filter @workspace/db run push` — DB 스키마 변경 적용 (dev only)
- `pnpm --filter @workspace/db run seed` — 카탈로그 시드 / `run seed-agent-demo [회사명]` — AI 구매 사원 데모 반복구매 이력(멱등)
- 필수 환경 변수: `DATABASE_URL` (PostgreSQL), `SESSION_SECRET` (쿠키 서명). 선택: `OPENAI_API_KEY`(AI 기능, 없으면 fail-open), `NAVER_CLIENT_ID`/`NAVER_CLIENT_SECRET`(소싱 검색, 없으면 503).

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 18 + Vite + Tailwind CSS v4 + shadcn/ui + wouter (라우팅) + TanStack Query
- API: Express 5 / DB: PostgreSQL + Drizzle ORM / Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec) / Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI 스펙 (single source of truth); `lib/api-client-react/src/generated/` — Orval 생성 훅 & Zod 스키마
- `lib/db/src/schema/` — Drizzle 스키마. 주요 테이블/컬럼:
  - companies, users(`departmentId` nullable FK), orders(`departmentId` nullable, `reviewStatus`/`flagReason`)
  - order_items(+nullable `sourced{Cost,Url,Title,Mall,At}` = 주문 연동 소싱 기록)
  - products(`images text[]`, `options jsonb`=`ProductOption[]{label,price}`, `specs jsonb`=`ProductSpec[]{label,value}`, `externalUrl` unique)
  - categories, events, departments(unique(companyId,name)), department_budgets(period 'YYYY-MM'+amount, unique(departmentId,period))
  - sourcing_records(keyword/lowest*/spread*/results jsonb), agent_proposals(PROPOSED/APPROVED/DISMISSED, dedupeKey, meta jsonb)
- `lib/db/src/seed.ts`, `seedAgentDemo.ts` — 시드 스크립트
- **API server** (`artifacts/api-server/src/`):
  - `lib/ai.ts` — OpenAI 클라이언트(gpt-4o-mini) + `classifySpending`(이상지출) + `phraseBudgetSuggestion` + `phraseProcurementProposal` + `recommendAlternatives`. 전부 fail-open(키 없음/오류 시 안전 기본값/`[]`).
  - `lib/order.ts` — `createOrderAtomic`(회사행 FOR UPDATE + 여신검증 + 상대SQL 차감 + throw{httpStatus,body}). orders POST·agent approve 공유 = 여신·5% 마진 단일 소스.
  - `lib/burnRate.ts` — 부서 예산 Burn Rate 결정론적 계산(`analyzeBurnRate`).
  - `lib/purchaseInsights.ts` — 재주문 후보 결정론적 분석(`analyzeReorderCandidates`: COMPLETED 주문 originalUrl 그룹 → ≥2회 평균주기 → `daysSinceLast≥cadence×0.8`이면 후보, 긴급도 OVERDUE/DUE_SOON).
  - `lib/naverShopping.ts` — 네이버 쇼핑 검색(`searchNaverShopping`, sort=sim 고정, 자격 없음/오류 시 명시적 `NaverShoppingError`).
  - `lib/` 기타 — session, margin, orderNumber, password, productExtract.
  - `routes/` — auth, dashboard, orders, products, catalog, admin, departments, agent, sourcing.
- **Frontend** (`artifacts/logipick/src/`):
  - `pages/` — 스토어프론트(Home/Category/ProductDetail/Cart), Import, Dashboard, 정산/설정, Landing(공개 마케팅), Admin*(AdminDashboard/AdminSourcing/Catalog 등), AgentProcurement(`/agent`), BudgetInsights(`/budget`).
  - `pages/AdminSourcing.tsx` — 3탭: 「구매 예정 주문」(PENDING 주문 상품 소싱)/「직접 검색」(키워드 최저가)/「마진 리포트」(요약 카드 + recharts ComposedChart 월별 추이). 탭 초기값은 URL `?tab=`에서.
  - `pages/AdminDashboard.tsx` — 운영 현황(SUPER_ADMIN 첫 화면). 상단에 검수 대기 배너(`stats.flaggedCount`>0 시, `/admin/orders?review=FLAGGED` 이동, 0건이면 숨김). 상태별 주문 카드 + 이번 달 소싱 절감 요약(margin-report `{period}` 호출). 소싱 실적 카드(절감액·실마진율·커버리지)에 비교 기준 월 선택(`recentPeriods(6)` 드롭다운 → 선택 월 period로 별도 캐시키 margin-report 조회) + 각 카드 DeltaBadge(▲/▼, 비교 월 데이터 없으면 생략). 실적 0건 시 빈 상태 안내 카드는 `pending-items`로 '지금 소싱 가능한 주문 N건'(미소싱 distinct orderId) 표시.
  - `components/BookmarkletButton.tsx` — 북마크릿 `javascript:` 코드 단일 소스 + 드래그 설치 버튼(href는 mount 시 `setAttribute` 주입).
  - `context/CartContext.tsx` — 장바구니(localStorage, key 기반); `lib/format.ts` — formatWon, assetUrl.
  - `public/` — catalog 시드 이미지, PWA(`manifest.webmanifest`/`sw.js`/icons), `import-scraper.js`(북마크릿 동적 파서).

## Architecture decisions

- **쿠키 인증 (서명 + DB 재검증)**: `logipick_session` = `base64url(JSON{userId,companyId}).HMAC-SHA256`. `timingSafeEqual`로 검증 → 변조 거부. `SESSION_SECRET` 없으면 서버 시작 실패. `requireAuth`/`requireSuperAdmin`/`requireCompanyManager`는 매 요청 DB 조회(삭제·재배정 즉시 무효화). `companyId`는 쿠키가 아닌 **DB 레코드에서 도출**.
- **RBAC**: `userRoleEnum`에 SUPER_ADMIN 포함. `requireSuperAdmin`(/admin/*, 소싱), `requireCompanyManager`(ADMIN/SUPER_ADMIN — 부서 예산·AI 구매 사원). 미인증 401 / 권한 부족 403 / 회사 스코프 미스 404.
- **비밀번호 해싱**: bcryptjs(`lib/password.ts`). DB엔 해시만. 새 계정 시드도 `hashPassword` 사용(평문 금지).
- **5% 마진**: 모든 주문에 로지픽 수수료 5% 자동(`lib/margin.ts`).
- **Contract-first API**: OpenAPI 먼저 → Orval codegen → 프론트/백 동기화. `info.title` 변경 금지(생성 파일명 제어).
- **여신 정합성 = 원자적 트랜잭션**: 여신을 바꾸는 모든 경로(POST /orders, PATCH status 취소, review REJECT, admin status, agent approve)는 `db.transaction` + 회사/주문 행 `.for("update")` 락 + 여신 증감은 **상대 SQL**(`${availableCredit} ± ${amount}`, lost-update 제거). 핸들러는 `throw {httpStatus,body}` → 롤백 후 끝단 catch 응답. **CANCELLED는 terminal** — 취소된 주문 상태 변경 400(중복 복원 방지). 동시 생성은 회사행 락으로 직렬화(초과 지출 방지), 동시 취소/검수는 주문행 락 + terminal 가드로 1회만 복원.
- **이상 지출 탐색 (AI 검수)**: orders `reviewStatus`(NORMAL/FLAGGED/APPROVED)+`flagReason`. POST /orders 시 `classifySpending`(LLM, fail-open NORMAL) → FLAGGED면 사유 저장(여신 차감·PENDING 유지). FLAGGED는 진행(PURCHASING+) 거부·CANCELLED만 허용(orders.ts+admin.ts). POST /orders/:id/review(매니저, 같은 회사): APPROVE→APPROVED / REJECT→CANCELLED+여신복원(원자적). **검수 대기 가시화**: ADMIN은 일반 대시보드 배너(`dashboard/summary.pendingReviewCount`, 회사 스코프), SUPER_ADMIN은 AdminDashboard 배너(`admin/stats.flaggedCount`, 전 회사). 둘 다 검수 대기 주문 목록으로 이동. `GET /admin/orders?review=FLAGGED`로 FLAGGED만 필터(AdminOrders 「검수 대기」칩, status와 별개 URL 파라미터).
- **AI 구매 사원 (결정론적 분석 + AI 표현, 수동 승인)**: `agent_proposals`. 수치는 전부 `analyzeReorderCandidates`(결정론적), LLM은 결의서 문장만(`phraseProcurementProposal`, fail-open). POST /agent/run은 후보 분석 후 dedup(앱 체크 + 부분 유니크 인덱스 `agent_proposals_pending_dedupe_idx` WHERE status='PROPOSED' + `onConflictDoNothing` → 동시 run도 DB가 차단). 승인은 `createOrderAtomic` 재사용(여신·마진 단일 소스). **동시 승인 방지**: PROPOSED→APPROVED 조건부 UPDATE로 선점(0 rows면 400) 후 발주; **발주 실패 시에만 선점 복원**(주문 생성 후 오류는 복원 안 함). 자동 발주 없음.
- **부서 예산 + Burn Rate (AI 제안, 수동 승인)**: `departments`+`users.departmentId`+`orders.departmentId`+`department_budgets`. 수치 결정론적(`analyzeBurnRate`: 90일 소비/일평균→월 예상→EXCEEDED/AT_RISK/ON_TRACK/NO_BUDGET; recommendedLimit=ceil(projected×1.1,1만)). LLM은 문장만. GET /departments/insights, PATCH /departments/:id/budget(같은 회사+현재 달만+upsert). 자동 조정 없음.
- **대체 상품 추천 (AI 유사도 + 결정론적 폴백)**: GET /products/:id/alternatives(catalog.ts, 공개). 같은 categoryId·isActive 후보를 `recommendAlternatives`(LLM, 최대 3개)로 매칭, `[]`면 `logipickPrice` 오름차순 폴백(싼 것 우선). 응답에 `aiPowered` 플래그 + `priceDiff`/`cheaper`/`priceDiffRate`. 읽기 전용(주문/여신 무관).
- **네이버 쇼핑 최저가 소싱 (반자동, 자동발주 없음)**: `sourcing_records` + `naverShopping.ts` + `routes/sourcing.ts`(전부 requireSuperAdmin). GET /sourcing/search는 미저장 미리보기, POST /sourcing/records는 **서버가 키워드로 재검색**해 최저가·스프레드 직접 계산·스냅샷 저장(클라이언트 가격 불신). spread=`catalogPrice−lowestPrice`(productId 시 catalogPrice=ceil(price×1.05)). 자격 없으면 503, 업스트림 오류 502.
- **주문 연동 소싱 (마진 개선, 고객 가격 불변)**: 운영자가 **PENDING 주문 상품**을 같은 상품의 더 싼 네이버 공급처로 소싱 → `order_items.sourced*`에 원가·공급처 기록(고객가·여신·상태 절대 불변, 순수 내부 기록). GET /sourcing/pending-items, POST /sourcing/items/:itemId/source(서버 재검색 → 선택 link 매칭 → 서버 가격 저장). **PENDING-only는 단일 원자적 UPDATE**(`exists` 서브쿼리 → 상태 변경 시 0 rows → 400). 절감/개=`originalPrice−sourcedCost`, 실마진/개=`logipickPrice−sourcedCost`. 응답·관리자 상세는 `AdminOrderItem` 스키마(sourced 포함), **고객용 `OrderItem`은 sourced 없음**(스키마 분리). GET /sourcing/margin-report: 집계(절감액·실마진율·커버리지·월별 추이, companyId/period 필터).
- **마진 리포트 캐시 키 분리**: AdminDashboard는 `{period}`(이번 달) 키, 마진 리포트 탭은 무필터 `{}` 키 → 캐시 공유 안 함(의도된 분리).
- **큐레이션 스토어프론트**: 로지픽이 선별한 상품 진열. 공개 조회는 `routes/catalog.ts`(활성 상품만). 체크아웃은 기존 `POST /orders`(items[].originalPrice) 재사용 → 5% 마진·여신·CANCELLED terminal 단일 소스 유지.
- **관리자 카탈로그 CRUD (PATCH=전체 교체)**: `/admin/catalog/{products,categories,events}`(requireSuperAdmin). PATCH는 부분 갱신 아님 — 보내지 않은 필드는 null/기본값 덮어씀(폼은 항상 전체 전송). 단, `options`/`images`/`specs`는 `.set`/`.values`에서 생략해 보존(스크랩 필드). 무결성 가드: categoryId 존재(400), slug 유니크(400), 상품 남은 카테고리 삭제 거부(400).
- **상품 가져오기 (외부 → 카탈로그/장바구니)**: 쿠팡/네이버 상품을 로지픽으로 가져오기. (A) 데스크톱 **북마크릿**: 현재 페이지 DOM(JSON-LD `Product`/OG/meta/옵션 select·라디오·스펙 표·이미지)을 스크랩 → `window.open('/import#data=<base64>')`로 새 탭 → same-origin Import 페이지에서 `POST /products/import`(외부 사이트 CSP 회피). 파서는 서버 `import-scraper.js`를 동적 주입(재설치 불필요), CSP로 막히면 번들 fallback. (B) 모바일 **PWA Web Share Target**(Android) + URL 붙여넣기 폴백(iOS). `POST /products/import`(requireAuth): 서버 fetch 없이 클라 데이터 검증 + `upsertImportedProduct`(externalUrl ON CONFLICT DO UPDATE — 스크랩 필드만 갱신, 관리자 후조치 보존) + 5% 재계산. 수동 붙여넣기는 `POST /products/extract`(실제 fetch). 스크랩 세부(brand/rating/옵션/스펙/이미지)는 메모리 `coupang-naver-import-scrape.md`·`logipick-bookmarklet-options.md` 참고.
- **SSRF 방어 (추출)**: `new URL()` → https 전용 → 호스트 suffix 허용목록(coupang/naver) → 수동 리디렉션 루프(MAX 4, 매 hop 재검증).
- `/auth/me`는 `UserWithCompany` 직접 반환, `/auth/login`은 `AuthResponse { user }`.

## Product

- **로그인**: 기업 계정 이메일/비밀번호.
- **스토어프론트(`/`)**: 이벤트 배너·카테고리·진열. **카테고리/상품 상세**(이미지·평점·AI 대체 상품 추천·연관상품). **장바구니**: 수량 조절 → 여신 검증 후 주문.
- **현황/MY(`/dashboard`)**: 여신 게이지·이번 달 결제 예정액·상태별 주문·최근 주문. AI 구매 사원 대기 제안 N건 배너(ADMIN)·이상 지출 검수 대기 N건 배너(ADMIN, `pendingReviewCount`>0 시, /orders 이동). 둘 다 0건이면 숨김.
- **상품 가져오기(`/import`)**: 북마크릿/모바일 공유/URL 붙여넣기 → 수량·옵션 → 장바구니.
- **주문 관리**: 상태 필터·상세·진행 트래커·취소. 이상 지출 검수(FLAGGED 배지+사유, 진행 차단, 매니저 승인/거절).
- **AI 구매 사원(`/agent`, ADMIN)**: 「지금 점검」 → 재주문 결의서 카드(긴급도·주기·소진 예상·예상 결제액·AI 문장) → 승인하고 발주/반려. 자동 발주 없음.
- **부서 예산(`/budget`, ADMIN)**: 부서별 소진 현황 + AI 제안 + 한도 조정 다이얼로그(수동).
- **정산**: 월별 세금계산서 모의 뷰. **설정**: 비밀번호 변경.
- **관리자 운영 패널 (SUPER_ADMIN)**: 통계·기업 목록·전 기업 주문(필터/상세/상태 변경). 카탈로그 큐레이션(상품/카테고리/이벤트 CRUD). 소싱·최저가 비교(`/admin/sourcing` 3탭) + 운영 현황 첫 화면 소싱 절감 요약 카드. 로그인 시 role 자동 라우팅.

## User preferences

_명시적으로 요청된 선호사항은 아직 없음._

## Gotchas

- API 서버 rebuild 후 재시작 필요(dev = build → start). 프론트 워크플로 재시작은 `workflow_timeout: 90` 필요.
- codegen 후 반드시 프론트 타입체크 실행. `useGetMe`는 `queryKey` 명시 필수(`getGetMeQueryKey()`).
- TanStack Query `retryOnMount: false` 필수 — AuthGuard가 `/auth/me`(401) 관찰 + 자식 재관찰 → 기본값이면 무한 루프(로그인 진입 불가). `App.tsx` 참고.
- `SESSION_SECRET` 변경/세션 포맷 변경 시 기존 쿠키 전부 무효화 → 재로그인. 미설정 시 api-server 시작 실패.
- 테스트 계정 (개발): `admin@technosolution.kr`/`pass1234`(ADMIN), `su@technosolution.kr`/`pass1234`(EMPLOYEE), `ops@logipick.kr`/`logipick1234`(SUPER_ADMIN).
- 테스트 계정 (운영): `admin@technosolution.kr`/`admin1234`(ADMIN), `su@technosolution.kr`/`pass1234`(EMPLOYEE), `ops@logipick.kr`/`logipick1234`(SUPER_ADMIN). ← 운영 DB는 초기 시드 시 관리자 비밀번호가 `admin1234`로 설정됨.
- 북마크릿 `href="javascript:..."`는 React가 sanitize → `ref`/`setAttribute` 필요(`BookmarkletButton.tsx`에 캡슐화, Import/Landing 공유). 코드 단일 소스 = `getBookmarkletHref()`, `import-scraper.js`와 본문 동기화 유지.
- **framer-motion 타입 함정**: variants/transition을 변수로 빼면 `ease: "easeOut"`가 `string`으로 추론돼 tsc 실패 → `as const` 또는 `Variants` 명시. (DESIGN 서브에이전트가 자주 유발 → 머지 후 typecheck 필수.)
- PWA Web Share Target은 Android/Chrome 전용(iOS는 붙여넣기 폴백). SW는 prod에서만 등록, `/api/`는 캐시 금지.
- 장바구니 key: catalog=`catalog:{id}`(옵션 시 `::{label}`), imported=`imported:{url}::{optionInfo}`. 구버전(productId)은 로드 시 마이그레이션.
- `products.images`/`options`/`specs`는 기본값이 있어 `drizzle-kit push` 안전(truncate 프롬프트 없음).
- 네이버 소싱: 한글 검색어 curl은 `--data-urlencode "query=..." -G`로 인코딩(미인코딩 400).
- **데이터 있는 테이블에 유니크 제약 추가 시** `drizzle-kit push`가 "truncate?" 인터랙티브 프롬프트 → TTY 없으면 실패. 데이터가 유니크하면 psql로 `ALTER TABLE <t> ADD CONSTRAINT <t>_<col>_unique UNIQUE (<col>)` 직접 적용.
- **prod 배포 시**: 새 컬럼/테이블/유니크 제약(images/options/specs, sourcing_records, agent_proposals, externalUrl unique 등)을 prod DB에도 동일 적용 필요(database 스킬 참고).

## Pointers

- 워크스페이스 구조·TypeScript 설정·패키지 세부는 `pnpm-workspace` 스킬 참고.
