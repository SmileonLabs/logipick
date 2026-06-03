# 로지픽 (Logipick)

B2B 기업 구매 대행 및 후불 여신 정산 서비스 MVP 웹앱.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — API 서버 실행 (port 5000 → proxy: /api)
- `pnpm --filter @workspace/logipick run dev` — 프론트엔드 개발 서버 (port 24255 → proxy: /)
- `pnpm run typecheck` — 전체 타입 검사
- `pnpm --filter @workspace/api-server run test` — API 통합 테스트 (vitest + supertest, DB 연동). `sourcing.test.ts`(주문 연동 소싱 불변식) + `orders.test.ts`(여신 차감·취소/검수 복원·동시성·CANCELLED terminal) + `review.test.ts`(이상 지출 검수: 생성 시 FLAGGED 판정·FLAGGED 진행 가드·검수 대상/권한/교차회사 가드). `classifySpending`/`searchNaverShopping`은 모킹(env에 키 존재 → 실호출 방지). DB 픽스처 공유라 직렬 실행(`fileParallelism:false`).
- `pnpm run build` — 전체 빌드
- `pnpm --filter @workspace/api-spec run codegen` — OpenAPI → React Query 훅 + Zod 스키마 재생성
- `pnpm --filter @workspace/db run push` — DB 스키마 변경 적용 (dev only)
- 필수 환경 변수: `DATABASE_URL` (PostgreSQL), `SESSION_SECRET` (쿠키 서명)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 18 + Vite + Tailwind CSS v4 + shadcn/ui + wouter (라우팅) + TanStack Query
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI 스펙 (single source of truth)
- `lib/api-client-react/src/generated/` — Orval 생성 훅 & Zod 스키마
- `lib/db/src/schema/` — Drizzle ORM 스키마 (companies, users[`departmentId` nullable FK], orders[`departmentId` nullable FK, `reviewStatus`/`flagReason`], order_items[+nullable `sourcedCost`/`sourcedUrl`/`sourcedTitle`/`sourcedMall`/`sourcedAt` = 주문 연동 소싱 기록], categories, products[`images text[]`, `options jsonb` = `ProductOption[]{label,price}`, `specs jsonb` = `ProductSpec[]{label,value}`], events, departments[unique(companyId,name)], department_budgets[period 'YYYY-MM' + amount, unique(departmentId,period)], sourcing_records[keyword/lowest*/spread*/results jsonb=`NaverShoppingItem[]`])
- `artifacts/api-server/src/lib/ai.ts` — OpenAI 클라이언트 + `classifySpending`(이상 지출 탐색) + `phraseBudgetSuggestion`(예산 제안 문장) + `recommendAlternatives`(대체 상품 유사도 매칭, AI 반환 id 검증·dedup·최대3개·reason≤120자). 전부 fail-open(키 없음/오류 시 안전 기본값/`[]`). model gpt-4o-mini.
- `artifacts/api-server/src/lib/burnRate.ts` — 부서 예산 Burn Rate **결정론적** 계산(`analyzeBurnRate`). 수치는 전부 여기서, AI는 표현만.
- `artifacts/api-server/src/routes/departments.ts` — GET /departments/insights, PATCH /departments/:id/budget (requireCompanyManager).
- `artifacts/api-server/src/lib/purchaseInsights.ts` — AI 구매 사원 **결정론적** 재주문 분석(`analyzeReorderCandidates`). 회사 COMPLETED 주문을 originalUrl로 그룹 → ≥2회 구매면 평균 주기(cadence) 계산 → `daysSinceLast ≥ cadence×0.8`이면 후보(긴급도 OVERDUE: 이미 소진예상일 지남 / DUE_SOON: 임박). 수치는 전부 여기서, AI는 표현만.
- `artifacts/api-server/src/lib/order.ts` — `createOrderAtomic`(회사행 FOR UPDATE + 여신검증 + 상대SQL 차감 + throw{httpStatus,body}). orders.ts POST와 agent approve가 공유 — 여신·5% 마진 로직 단일 소스.
- `artifacts/api-server/src/routes/agent.ts` — GET /agent/proposals(PROPOSED 우선), POST /agent/run(분석→제안 생성, 이미 PROPOSED인 동일 originalUrl 건너뜀), POST /agent/proposals/:id/approve(→createOrderAtomic 발주·APPROVED), POST /agent/proposals/:id/dismiss(DISMISSED) (전부 requireCompanyManager, 회사 스코프).
- `artifacts/logipick/src/pages/AgentProcurement.tsx` — AI 구매 사원 페이지(`/agent`, ADMIN nav). deep-blue 헤더 + 「지금 점검」 버튼 + 재주문 결의서 카드(긴급도 배지·주기·소진예상·예상결제액·AI 결의서 문장) + 승인하고 발주/반려 + 처리된 제안 이력. Dashboard에 ADMIN 전용 제안 N건 배너.
- `lib/db/src/seedAgentDemo.ts` — AI 구매 사원 데모 반복구매 이력 시드(멱등, order_number 'AGNT-%'). 실행: `pnpm --filter @workspace/db run seed-agent-demo [회사명]`. 여신 미차감(과거 정산 완료 가정).
- `artifacts/api-server/src/lib/naverShopping.ts` — 네이버 쇼핑 검색 클라이언트(`searchNaverShopping`). shop.json fetch → `<b>`/엔티티 제거 + lprice→number + 가격 오름차순 정렬 + 최저가. 자격 없음/오류 시 **명시적 에러**(`NaverShoppingError` httpStatus, 랜덤 fallback 없음). sort=sim 고정(asc는 무관 저가 노이즈).
- `artifacts/api-server/src/routes/sourcing.ts` — GET /sourcing/search(미저장 미리보기), GET/POST /sourcing/records, **GET /sourcing/pending-items**(PENDING 주문 상품 목록), **POST /sourcing/items/:itemId/source**(주문 상품에 공급처·원가 기록), **GET /sourcing/margin-report**(소싱 결과 집계 — 절감액·실마진율·커버리지·월별 추이, companyId/period 필터) (전부 requireSuperAdmin — 로지픽 운영 기능).
- `artifacts/logipick/src/pages/AdminSourcing.tsx` — 소싱·최저가 비교 페이지(`/admin/sourcing`, AdminLayout nav). **3탭**: 「구매 예정 주문」(기본) = PENDING 주문 상품 목록 + 행별 「소싱」 → 모달(상품명으로 네이버 검색 → 결과 선택 시 같은 상품 공급처·원가 기록, 절감/실마진 표시); 「직접 검색」 = 기존 키워드 검색 → 최저가 카드 + 결과 표 + 소싱 기록 저장/목록; 「마진 리포트」 = 요약 카드(절감액·실마진율·커버리지·실마진총액) + **월별 추이 그래프(recharts ComposedChart: 절감액 막대(음수 빨강)+실마진 라인(좌 won축)+커버리지% 라인(우 %축, 점선))** + 월별 추이 표 + 기업/월 필터.
- `artifacts/logipick/src/pages/AdminDashboard.tsx` — 운영 현황(SUPER_ADMIN 첫 화면). 상태별 주문 카드 + **이번 달 소싱 절감 요약 섹션**(이번 달 절감액·실마진율·커버리지 카드, sourcedItems>0일 때만, `/admin/sourcing?tab=report` 마진 리포트 링크). margin-report 훅은 **현재월 `{period:'YYYY-MM'}` 키**로 호출(이번 달만; 마진 리포트 탭 무필터 캐시와 분리).
- `artifacts/logipick/src/pages/BudgetInsights.tsx` — 부서 예산 현황 페이지(`/budget`, ADMIN 전용 nav). 상태별 카드 + AI 제안 + 한도 조정 다이얼로그.
- `lib/db/src/seed.ts` — 카탈로그 시드 (카테고리/상품/이벤트). 실행: `pnpm --filter @workspace/db run seed`
- `artifacts/api-server/src/routes/` — Express 라우트 (auth, dashboard, orders, products, catalog, admin)
- `artifacts/api-server/src/lib/` — session, margin, orderNumber 유틸리티
- `artifacts/logipick/public/catalog/` — 시드 상품 이미지 (`{slug}_1..6.jpg`)
- `artifacts/logipick/src/pages/` — 모든 프론트엔드 페이지 (스토어프론트 Home/Category/ProductDetail/Cart + Import + Admin* + 공개 마케팅 `Landing.tsx`)
- `artifacts/logipick/src/pages/Landing.tsx` — 공개 마케팅 랜딩 페이지 (`/landing`, AuthGuard 밖). deep-blue/mint 핀테크 컨셉, framer-motion 스크롤 리빌. 북마크릿 PC 설치(`BookmarkletButton`) + 모바일 PWA 공유 사용법 설명 + **AI 에이전트 섹션(재무 가드너=이상지출탐지/번레이트, 스마트 소싱=최저가비교/대체상품추천)** + `/login` CTA. 백엔드 호출 없음(순수 프레젠테이션).
- `artifacts/logipick/src/components/BookmarkletButton.tsx` — 북마크릿 `javascript:` 코드 **단일 소스** + 드래그 설치 버튼(`className`/`children` 스타일 가능). href는 mount 시 `setAttribute`로 주입(React sanitize 우회). Import 페이지와 랜딩 페이지가 공유.
- `artifacts/logipick/src/pages/Import.tsx` — 상품 가져오기 수신 페이지 (북마크릿 `#data=` / 공유·붙여넣기 `?url`/`?text` 처리 + 미리보기 + 북마크릿 설치 카드)
- `artifacts/logipick/public/manifest.webmanifest`, `public/sw.js`, `public/icon-{192,512}.png` — PWA (설치 + Web Share Target)
- `artifacts/logipick/src/context/CartContext.tsx` — 장바구니 클라이언트 상태 (localStorage, key 기반 식별)
- `artifacts/logipick/src/lib/format.ts` — formatWon, assetUrl (상대 경로에 BASE_URL prepend)
- `artifacts/logipick/src/components/` — Layout, AdminLayout, ProductCard, shadcn/ui 컴포넌트

## Architecture decisions

- **쿠키 기반 인증 (서명됨 + DB 재검증)**: `logipick_session` 쿠키 = `base64url(JSON{userId,companyId}).HMAC-SHA256(payload, SESSION_SECRET)`. 읽을 때 `timingSafeEqual`로 서명 검증 → 변조 거부. `SESSION_SECRET` 없으면 서버 시작 시 throw. `requireAuth`/`requireSuperAdmin`는 매 요청 DB에서 사용자 조회 → 없으면 401 (삭제·재배정 사용자 즉시 무효화). `companyId`는 쿠키가 아니라 **DB 레코드에서 도출**(회사 재배정 반영).
- **비밀번호 해싱**: bcryptjs (`lib/password.ts` hashPassword/verifyPassword). DB에는 bcrypt 해시만 저장 (평문 없음). 로그인 시 `verifyPassword`.
- **5% 마진**: 모든 주문에 로지픽 수수료 5% 자동 적용 (`lib/margin.ts`).
- **Contract-first API**: OpenAPI 스펙 먼저 작성 → Orval codegen → 프론트/백엔드 동기화.
- **실제 상품 추출**: `lib/productExtract.ts` — 쿠팡/네이버 URL을 실제 fetch 후 JSON-LD(`Product`) + OG/meta 태그 파싱. 실패 시 명시적 에러 (랜덤 fallback 없음). 라이브 사이트는 봇 차단(403/429) 시 명확한 에러 반환.
- **SSRF 방어 (추출)**: `new URL()` 파싱 → https 전용 → 호스트 정확 suffix 허용목록(`coupang.com`/`naver.com`) → 수동 리디렉션 루프(MAX 4, 매 hop 재검증).
- **여신 한도**: 주문 생성 시 `available_credit` 실시간 차감, 취소 시 복원. **CANCELLED는 terminal 상태** — 이미 취소된 주문의 상태 변경은 400 거부 (여신 중복 복원 방지, orders.ts + admin.ts 양쪽).
- **여신 정합성 = 원자적 트랜잭션**: 여신을 변경하는 모든 경로(POST /orders 생성, PATCH /orders/:id/status 취소, POST /orders/:id/review REJECT, admin PATCH 상태변경)는 `db.transaction`으로 감쌈. (1) 생성: 회사 행을 `.for("update")`로 잠가 동시 주문 간 여신 확인·차감 직렬화(초과 지출 방지). (2) 취소/검수: 주문 행을 `.for("update")`로 잠가 동시 상태 변경 직렬화 → 한 요청이 CANCELLED로 만들면 다른 동시 요청은 terminal 가드에서 400(중복 복원 방지). (3) 여신 증감은 read-modify-write 대신 **상대 SQL**(`sql\`${availableCredit} ± ${amount}\``)로 lost-update 경쟁 제거. 핸들러는 `throw { httpStatus, body }` → 트랜잭션 롤백 후 끝단 catch(`typeof e.httpStatus === "number"`)에서 응답. (동시 요청 2건 REJECT 테스트: 1건 성공·1건 400·복원 정확히 1회 검증됨.)
- **권한 (RBAC)**: `userRoleEnum`에 `SUPER_ADMIN` 포함. `requireSuperAdmin` 미들웨어가 DB에서 role 조회·검증. `/admin/*` 라우트 보호. `requireCompanyManager`(ADMIN/SUPER_ADMIN)는 회사 매니저 전용 라우트(부서 예산) 보호.
- **이상 지출 탐색 (AI 검수)**: orders에 `reviewStatus`(NORMAL/FLAGGED/APPROVED)+`flagReason`. POST /orders 생성 시 `classifySpending`(LLM, fail-open NORMAL)으로 사내 소모품 부적합 판정 → FLAGGED면 사유 저장(여신 차감·PENDING은 유지). 상태변경 가드(orders.ts+admin.ts): FLAGGED는 진행(PURCHASING+) 거부·CANCELLED만 허용. POST /orders/:id/review(ADMIN/SUPER_ADMIN, 같은 회사) {APPROVE→APPROVED | REJECT→CANCELLED+여신복원(원자적 tx)}.
- **AI 구매 사원 — 자율 재주문 제안 (결정론적 분석 + AI 표현, 수동 승인)**: `agent_proposals` 테이블(PROPOSED/APPROVED/DISMISSED, type REORDER, 단일 상품, `estimatedTotal`=고객가, `meta jsonb`=분석 수치 스냅샷, `linkedOrderId`). **수치는 전부 결정론적**(`lib/purchaseInsights.ts` `analyzeReorderCandidates`: COMPLETED 주문을 originalUrl로 그룹·≥2회·평균 주기·`daysSinceLast≥cadence×0.8`이면 후보). **LLM은 결의서 문장 표현만**(`ai.ts` `phraseProcurementProposal`, fail-open 템플릿). POST /agent/run은 후보 분석 후 **이미 PROPOSED인 동일 originalUrl 제안은 dedup**(중복 생성 방지) — 앱 레벨 체크 + **부분 유니크 인덱스**(`agent_proposals_pending_dedupe_idx` on (company_id, dedupe_key) WHERE status='PROPOSED') + `onConflictDoNothing`로 **동시 run 경쟁도 DB가 차단**(중복 PROPOSED 불가). 승인(approve)은 **`createOrderAtomic` 재사용** → 기존 여신·5% 마진·동시성 락 로직 그대로 발주(별도 여신 로직 없음). **동시 승인 방지**: approve는 PROPOSED→APPROVED **조건부 UPDATE로 제안을 먼저 선점**(0 rows면 400) 후 발주 → 이중 발주·이중 여신차감 불가. **발주 실패(여신 초과 등) 시에만 선점 복원**(주문 생성된 뒤의 오류는 절대 복원 안 함 — 주문은 이미 유효). **자동 발주 없음** — 매니저가 카드로 승인/반려 수동 결정. approve 후 새 PENDING 주문이 최근 구매로 잡혀 해당 상품은 다음 run에서 후보 제외(자연스러운 재제안 억제).
- **부서 예산 + Burn Rate (AI 제안, 수동 승인)**: `departments`+`users.departmentId`+`orders.departmentId`+`department_budgets`(period 'YYYY-MM'). **수치는 전부 결정론적**(`lib/burnRate.ts` `analyzeBurnRate`: 최근 90일 소비/90=일평균→월 예상→remaining≤0 EXCEEDED / 소진예상일≤월말 AT_RISK / else ON_TRACK / budget null NO_BUDGET; recommendedLimit=ceil(projected×1.1,1만)). **LLM은 제안 문장 표현만**(`phraseBudgetSuggestion`, fail-open 템플릿). GET /departments/insights(회사 부서로 스코프), PATCH /departments/:id/budget(같은 회사 검증+**현재 달만**+upsert). **자동 조정 없음** — 매니저가 다이얼로그로 수동 승인.
- **대체 상품 추천 (AI 유사도 + 결정론적 폴백)**: `GET /products/:id/alternatives`(catalog.ts, 공개 조회 — 기존 카탈로그 라우트와 동일하게 인증 없음). 같은 `categoryId`·`isActive`·자기제외 후보를 `reviewCount desc` 최대 25개 모아 `recommendAlternatives`(LLM)로 유사도 매칭(최대 3개). **AI가 `[]` 반환(키 없음/오류/적합 후보 없음)하면 결정론적 폴백** — 후보를 `logipickPrice` **오름차순** 정렬 후 기준가보다 싼 것 우선, 없으면 최저가 3개. 응답에 `aiPowered` 플래그(false=폴백). `priceDiff=기준가−대체가`(양수=대체가 저렴), `cheaper=대체<기준`, `priceDiffRate=priceDiff/기준가×100`(0.1 반올림). **주문/여신 로직과 완전 분리**(읽기 전용). 프론트 ProductDetail에 AI 배지 섹션(절감액 표시) → 클릭 시 해당 상품으로 이동.
- **네이버 쇼핑 최저가 소싱 (반자동, 자동발주 없음)**: `sourcing_records` 테이블 + `lib/naverShopping.ts` + `routes/sourcing.ts`(전부 requireSuperAdmin). GET /sourcing/search는 미저장 미리보기, POST /sourcing/records는 **서버가 키워드로 재검색**해 최저가·스프레드를 직접 계산·스냅샷 저장(**클라이언트 가격 불신**). 스프레드 = `catalogPrice − lowestPrice`(productId 지정 시 `catalogPrice = ceil(product.price×1.05)` = 자사 마진 포함가), spreadRate = spread/catalogPrice×100. 검색 정렬 sort=sim 고정(asc는 인쇄대행 등 무관 저가 노이즈) → 관련 상품 중 최저가 직접 계산. **주문/발주 로직과 완전 분리** — 매니저가 보고 판단만(자동 발주 없음). 자격(`NAVER_CLIENT_ID`/`NAVER_CLIENT_SECRET`) 없으면 503, 업스트림 오류 502.
- **주문 연동 소싱 (마진 개선, 고객 가격 불변)**: 운영자(SUPER_ADMIN)가 **PENDING 주문 상품**을 같은 상품의 더 싼 네이버 공급처로 소싱해 `order_items.sourced*`에 실제 원가·공급처를 기록 → 로지픽 실마진 개선. **고객 가격(`logipickPrice`)·여신·주문 상태는 절대 변경 안 함**(순수 내부 기록). GET /sourcing/pending-items(PENDING 주문 상품 조인 조회), POST /sourcing/items/:itemId/source(전부 requireSuperAdmin). POST는 **서버가 keyword로 네이버 재검색 → 선택 `link`를 결과에서 매칭 → 서버 가격으로 저장**(클라이언트 가격 불신). 가드: itemId `Number()` 정수검증(400), 주문 상품 없음 404, link 매칭 실패 400, **PENDING-only는 단일 원자적 UPDATE**(`exists` 서브쿼리로 주문 status='PENDING'일 때만 갱신 → 동시에 상태 변경 시 0 rows → 400)로 확인-후-갱신 경쟁 차단. 가격 단위는 단가: 절감/개 = `originalPrice − sourcedCost`, 실마진/개 = `logipickPrice − sourcedCost`. 응답·관리자 주문 상세는 **`AdminOrderItem` 스키마**(OrderItem + sourced 필드)로 노출, **고객용 `OrderItem`은 sourced 필드 없음**(스키마 분리). 상품 대체(substitution) 없음 — 같은 상품의 공급처만 교체.
- `/auth/me`는 `UserWithCompany` 직접 반환 (래핑 없음), `/auth/login`은 `AuthResponse { user }` 반환.
- **큐레이션 스토어프론트**: URL 붙여넣기 방식 대신 로지픽이 선별한 상품을 진열(네이버 쇼핑 스타일). `categories`/`products`/`events` 테이블. 공개 조회는 `routes/catalog.ts`(GET /categories, /products[필터·정렬·검색], /products/:id[연관상품], /events), 활성(`isActive`) 상품만 노출.
- **체크아웃 = 기존 주문 재사용**: 큐레이션 상품도 `source`+`externalUrl`+`price`를 저장 → 장바구니 체크아웃은 **백엔드 변경 없이** 기존 `POST /orders`(items[].originalPrice)로 제출. 5% 마진·여신 차감·CANCELLED terminal 로직이 한 곳(orders.ts)에 유지됨. `optionInfo`에 brand 전달.
- **관리자 카탈로그 CRUD (PATCH=전체 교체)**: `/admin/catalog/{products,categories,events}` (requireSuperAdmin). PATCH는 부분 갱신이 아니라 **전체 교체** — 보내지 않은 필드는 null/기본값으로 덮어씀(프론트 폼은 항상 전체 객체 전송). 무결성 가드: 상품 생성·수정 시 categoryId 존재 검증(400), 카테고리 slug 유니크 검증(생성·수정 양쪽, 400), 상품 남은 카테고리 삭제 거부(400).
- **상품 가져오기 (외부 → 장바구니)**: 사용자가 쿠팡/네이버에서 보던 상품을 로지픽 장바구니로 가져오기. (A) 데스크톱 **북마크릿** — 현재 페이지 DOM(JSON-LD `Product`/OG/meta) 스크랩(name/price/image + brand/description/rating/reviewCount) → `/import#data=<urlencoded base64 JSON>` 새 탭. (B) 모바일 **PWA Web Share Target**(Android/Chrome) + 수동 URL 붙여넣기 폴백(iOS).
  - **CSP 우회 (외부 사이트 보안정책 회피)**: 북마크릿은 쿠팡/네이버 페이지에서 로지픽 서버로 **직접 fetch/POST 하지 않음** — DOM만 긁어 `window.open('<importUrl>#data=<base64>')`로 새 탭을 열고, 실제 `POST /products/import`는 **same-origin인 로지픽 Import 페이지 안에서** 실행. 따라서 오픈마켓의 CSP `connect-src`/CORS에 걸리지 않음.
  - **동적 파서 로드 (재설치 불필요)**: 북마크릿은 파싱 로직을 하드코딩하지 않고, 로지픽 서버의 최신 파서(`public/import-scraper.js` → `window.__logipickImport(importUrl)`)를 `<script src=...?v=Date.now()>`로 **동적 주입**한 뒤 호출. 오픈마켓 DOM이 바뀌어도 **서버의 파서 파일만 고치면 사용자 재설치 없이** 즉시 반영. **CSP 폴백**: 외부 `<script src>` 주입은 대상 사이트 `script-src`에 막힐 수 있으므로(이건 window.open과 달리 CSP 적용 대상), `onerror`/타임아웃(3.5s) 시 **번들된 동일 파서(fallback)로 자동 강등** → 어디서나 동작 보장. 파서 본문은 단일 소스(`/tmp/gen_bookmarklet.cjs`가 `import-scraper.js`와 북마크릿 인라인 fallback을 같은 본문에서 생성)라 두 사본이 동기화됨. import-scraper.js는 `?v=` 캐시버스트로 항상 최신 fetch. 백엔드 주문 로직 무변경: 가져온 항목은 기존 `OrderItemInput`(items[].originalPrice)으로 매핑되어 기존 `POST /orders`(5% 마진·여신 차감) 재사용.
  - `POST /products/import` (requireAuth): 클라이언트가 이미 스크랩한 데이터 검증(**서버 fetch 없음**) + **카탈로그 적재**. `detectSource`로 url 호스트 검증 + source/url 일치 가드(400) + `calculateLogipickPrice`(5%) 서버 재계산. `ExtractedProduct` 형태 반환. `imageUrl` 누락 시 `""`로 정규화(스키마가 non-null string이라 null 금지).
  - **상세 정보 스크랩 (brand/description/rating/reviewCount)**: 북마크릿이 상품 페이지의 JSON-LD(`Product`의 `brand`/`description`/`aggregateRating`) + meta(`product:brand`/`og:description`) 까지 긁어 `#data=`에 실어 보냄 → import가 카탈로그에 함께 적재 → 상품 상세 페이지에 브랜드·별점·리뷰수·설명 표시(시드 상품과 동일한 모양). 서버는 외부 입력 방어로 정규화: brand 120자/description 2000자 컷, rating 0~5 클램프(numeric(2,1)이라 `toFixed(1)` 저장), reviewCount 0 이상 정수. 누락 필드는 null/0. 수동 붙여넣기 경로(`/products/extract`)도 동일 필드를 JSON-LD에서 추출. **discountRate는 스크랩 안 함**(쿠팡/네이버 JSON-LD에 정가가 없어 신뢰 불가, 0 유지). brand/description/rating/reviewCount는 **스크랩 필드**라 재import 시 갱신됨(name/price와 동일 취급).
  - **상세 이미지 갤러리 + 상세페이지 링크**: `products.images text[]`(기본 `'{}'`)에 추가 이미지 다수 저장. 북마크릿이 JSON-LD `image`(배열) + `og:image` + 쿠팡/네이버 갤러리·상세 DOM `img`(src/data-src)를 긁어 `images`로 전송 → import가 `cleanImages`(http(s) 전용·중복 제거·최대 30개·길이 컷)로 정규화 적재. 서버 fetch 경로(`/products/extract`)도 JSON-LD `image` 배열을 수집. `imageUrl`도 동일 검증(http(s) 아니면 `images[0]`로 폴백). import 응답에 upsert된 **`id` 반환**(`.returning`) → import 미리보기·장바구니 항목이 `productId`로 `/product/:id` 링크 가능. ProductDetail은 `imageUrl + images` 중복 제거 갤러리(썸네일 클릭) + 하단 「상세정보」 이미지 스택 렌더. CartContext `ImportedProduct.productId` 추가(주문 로직 무변경, 클라이언트 식별만). `images`는 **스크랩 필드**라 재import 시 갱신.
  - **구매 옵션 (수량/용량 변형 선택)**: 쿠팡/네이버의 「옵션 선택」(예: `1L × 1개 9,790원`, `1L × 2개 18,990원`)을 가져와 사용자가 옵션을 골라 주문. `products.options jsonb`(`ProductOption[]{label,price}`, 기본 `[]`)에 저장. 북마크릿이 쿠팡 native 옵션 select(`select.prod-option__select-box`/`select[class*=option]`/`.prod-option select`) + 변형 유닛(`li.prod-option__unit`) + 인라인 가격이 있는 옵션 행(`[class*=option] li`/`[role=option]`) + **라디오 버튼 「수량」 묶음할인 행**(`input[type=radio]` 스캔 → `priceRow()`로 가격 포함 조상 행 탐색)을 긁어 `options`로 전송. **쿠팡 「수량」은 `<select>`가 아니라 라디오 버튼 행**(예: `1개 4,300원`/`2개 8,340원 … 2개 사면 260원 절약`)이라 기존 select 셀렉터로 못 잡아 옵션이 비었음 → 라디오 행 스캔으로 해결. 라벨은 `vlabel()`로 추출(첫 `…원` 가격 앞 텍스트에서 사회적증거 `한 달간 N명…구매했어요`/절약문구 `N개 사면 …절약`/괄호/배지 제거, 실패 시 수량·변형 토큰 정규식 폴백). 라디오 행은 가격(`…원`) 필수 + 비옵션 라디오(`배송/정기/결제/혜택/보험/기부/쿠폰/적립/카드/할부/포인트/멤버십/동의/선물포장/봉투`) 라벨 거부로 오탐 방지. **쿠팡 변형 옵션은 옵션 텍스트에 가격이 없음**(예: `120매, 4개` — 선택 시 JS로 가격 로드) → 옵션 라벨만 캡처하고 가격은 **현재 표시가(base originalPrice)로 폴백**, 인라인 가격(`...원`)이 있으면 그 값 사용. placeholder(`옵션 선택`/`선택해주세요`)·품절·중복 라벨은 제외. 서버 `cleanOptions`로 정규화(label 1~120자 trim, 양수 정수 가격, label 중복 제거, 최대 50개) 후 적재. 서버 fetch 경로(`/products/extract`)는 옵션을 신뢰성 있게 못 긁어 `[]` 반환(북마크릿 전용). **옵션은 스크랩 필드**라 재import 시 갱신, admin CRUD는 `.set`/`.values`에서 options·images를 **생략**해 보존. 프론트: ProductDetail·Import 미리보기에 옵션 선택 UI → 선택 시 주문 가격=옵션 price, `optionInfo`=옵션 label, 표시가=`Math.ceil(price*1.05)`. 장바구니 key는 옵션 label 포함(catalog=`catalog:{id}::{label}`, imported=`imported:{url}::{label}`)이라 옵션별 별도 항목. 백엔드 주문 로직 무변경(기존 `originalPrice`+`optionInfo` 경로 재사용).
  - **필수 표기 정보 (상품상세 스펙 표)**: 쿠팡 「상품상세 → 필수 표기 정보」 표(품목 및 제품명·중량/용량/매수/크기·제조연월·수입자·사용상 주의사항·소비자상담 전화번호 등)를 가져와 상품 상세에 표시. `products.specs jsonb`(`ProductSpec[]{label,value}`, 기본 `[]`)에 저장. 북마크릿이 페이지의 모든 `<table>`을 순회하며 **스펙 키워드 정규식(`SK`)** 에 매칭되는 표만 골라(리뷰/QnA 표 제외), `<tr>`의 `th,td` 셀을 **2칸씩 label/value 페어**로 파싱(쿠팡 표는 4칸=2페어/행). label은 SK 매칭이거나 22자 이하인 셀만 채택(긴 법령 라벨 노이즈 컷). 서버 `cleanSpecs`로 정규화(label 1~80자·value 1~600자 trim, label 중복 제거, 최대 60개) 후 적재. 서버 fetch 경로(`/products/extract`)는 스펙을 못 긁어 `[]` 반환(북마크릿 전용, options와 동일). **specs는 스크랩 필드**라 재import 시 갱신, admin CRUD는 `.set`/`.values`에서 생략해 보존. 프론트: ProductDetail에 「필수 표기 정보」 표 + Import 미리보기에 목록 렌더. **주의: 쿠팡 상품상세는 lazy-load** — 사용자가 「상품상세」 탭/섹션까지 스크롤해 표가 DOM에 렌더된 뒤 북마크릿을 눌러야 스크랩됨(스크롤 전이면 specs 비어 있음).
  - **가져온 상품 카탈로그 적재 (북마크릿 → DB)**: import 시 `upsertImportedProduct`로 `products` 테이블에 즉시 활성(`isActive`) 상품으로 적재 → 스토어에 바로 노출. `products.externalUrl`에 **유니크 제약** + `INSERT ... ON CONFLICT (external_url) DO UPDATE`로 **원자적 dedup**: 이미 있으면 스크랩 정보(name/price/imageUrl/source)만 갱신하고 **관리자가 바꾼 categoryId/isActive 등은 보존**(관리자 후조치 존중). 없으면 자동 생성되는 `가져온 상품`(slug `imported`) 카테고리에 추가. import 호출 자체(미리보기 로드)가 적재를 트리거 — 장바구니 담기와 무관하게 쌓임. **인증된 모든 사용자(EMPLOYEE 포함)가 공유 카탈로그에 활성 상품을 추가**하는 구조 — 사용자 선택(즉시 노출 + 관리자 후조치)에 따른 의도된 동작.
  - 수동 붙여넣기/공유 url은 기존 `POST /products/extract`(실제 fetch + 파싱) 사용.

## Product

- **로그인**: 기업 계정 이메일/비밀번호 로그인
- **스토어프론트(홈 `/`)**: 이벤트 배너, 카테고리 그리드, 추천/신상품 진열 (네이버 쇼핑 스타일)
- **카테고리(`/category/:slug`)**: 상품 목록 + 검색 + 정렬, **상품 상세(`/product/:id`)**: 이미지/가격/평점/**AI 대체 상품 추천**(절감액 배지)/연관상품, **장바구니(`/cart`)**: 수량 조절 → 여신 한도 검증 후 주문 제출
- **현황/MY(`/dashboard`)**: 여신 한도 게이지, 이번 달 결제 예정액, 상태별 주문 카운트, 최근 주문 목록 (기존 대시보드 이동)
- **상품 가져오기(`/import`)**: 데스크톱 북마크릿(쿠팡/네이버 상품 페이지에서 클릭 → 새 탭으로 미리보기) + 모바일 공유(Web Share Target)/URL 붙여넣기 → 수량·옵션 지정 → 장바구니 담기. 인입 데이터 없으면 북마크릿 설치 카드 + 모바일 공유 가이드 표시.
- **주문 신청(레거시 `/order/new`)**: 쿠팡/네이버 URL 입력 → 상품 자동 추출 → 장바구니 → 주문 제출 (여신 한도 검증)
- **주문 관리**: 상태 필터(전체/승인대기/구매중/배송중/완료/취소), 주문 상세, 진행 상태 트래커, 취소 기능. **이상 지출 검수**: AI가 사내 부적합으로 FLAGGED한 주문에 배지+사유 표시(전사 가시성), 진행 차단. 구매팀장(ADMIN/SUPER_ADMIN)이 승인/거절(거절 시 여신 복원).
- **AI 구매 사원(`/agent`, ADMIN 전용)**: 「지금 점검」 → 반복구매 소모품의 소진 시점 분석 → 재주문 결의서 카드(긴급도 배지·구매 주기·소진 예상일·추천 수량·예상 결제액·AI 결의서 문장). 「승인하고 발주」 시 기존 여신·5% 마진 로직으로 즉시 발주, 「반려」로 무시. 처리된 제안 이력 표시. 현황(`/dashboard`)에 대기 제안 N건 배너. 자동 발주 없음.
- **부서 예산(`/budget`, ADMIN 전용)**: 부서별 예산 소진 현황 카드(EXCEEDED/AT_RISK/ON_TRACK/NO_BUDGET) + 일평균·월 예상 소비 + AI 제안 문장 + 추천 한도. 「한도 조정」 다이얼로그로 매니저가 수동 승인(자동 조정 없음).
- **정산**: 월별 세금계산서 모의 뷰 (공급가액/세액/수수료/합계), 월 이동 네비게이션
- **설정**: 비밀번호 변경 (현재 비밀번호 검증 → 신규 해시 저장)
- **관리자 운영 패널 (SUPER_ADMIN)**: 전체 통계, 기업 목록, 전 기업 주문 조회(상태/기업 필터), 주문 상세, 주문 상태 변경. 로그인 시 role에 따라 자동 라우팅(AdminLayout).
- **관리자 카탈로그 큐레이션 (SUPER_ADMIN)**: 상품/카테고리/이벤트 등록·수정·삭제 (Dialog 폼 + AlertDialog 삭제 확인 + toast). AdminLayout 네비에 상품 관리/카테고리/이벤트 추가.
- **관리자 소싱·최저가 비교 (SUPER_ADMIN, `/admin/sourcing`)**: 「구매 예정 주문」 탭 = PENDING 주문 상품을 행별 「소싱」 → 모달에서 같은 상품을 네이버 검색·선택 → 공급처·원가 기록(절감/실마진 표시, 고객 가격 불변). 「직접 검색」 탭 = 키워드로 네이버 쇼핑 최저가 검색 → 최저가 카드 + 결과 표 + 「소싱 기록 저장」(서버 재검색·스냅샷) + 소싱 기록 목록(스프레드 표시). 「마진 리포트」 탭 = 소싱 결과 집계(총 절감액·실마진율 vs 기본마진율·소싱 커버리지 카드 + **월별 추이 그래프**(절감액 막대·실마진 라인) + 월별 추이 표, 기업/월 필터). 관리자 운영 현황 첫 화면에도 **소싱 절감 요약 카드**(총 절감액·실마진율·커버리지 → 마진 리포트 링크). 관리자 주문 상세에도 소싱 공급처·실마진 표시. 자동 발주 없음(매니저 판단용).

## User preferences

_명시적으로 요청된 선호사항은 아직 없음._

## Gotchas

- API 서버 rebuild 후 재시작 필요 (dev 스크립트가 build → start 순서).
- `pnpm --filter @workspace/api-spec run codegen` 후 반드시 프론트엔드 타입체크 실행.
- `useGetMe` 훅은 `queryKey`를 반드시 명시해야 함 (`getGetMeQueryKey()` 사용).
- 프론트엔드 워크플로 재시작 시 60초 타임아웃 → `workflow_timeout: 90` 필요.
- 쿠키 서명 방식이라 `SESSION_SECRET` 변경/세션 포맷 변경 시 기존 로그인 쿠키 전부 무효화 → 재로그인 필요. `SESSION_SECRET` 미설정 시 api-server 시작 실패(throw).
- DB 비밀번호는 bcrypt 해시. 테스트 계정: `su@technosolution.kr`/`pass1234`(EMPLOYEE), `ops@logipick.kr`/`logipick1234`(SUPER_ADMIN). 새 계정 시드 시 평문 금지 → `hashPassword` 사용.
- TanStack Query 기본값에 `retryOnMount: false` 필수 — AuthGuard가 `/auth/me`(401 시 error) 관찰 + 자식이 같은 쿼리 재관찰 → 기본 `retryOnMount:true`면 무한 재요청 루프(로그인 페이지 진입 불가). `App.tsx` `queryClient` 참고.
- 북마크릿 설치 링크의 `href="javascript:..."`는 React가 sanitize로 제거함 → ref/`setAttribute`로 직접 설정해야 동작 (`components/BookmarkletButton.tsx`에 캡슐화됨. Import/Landing 페이지가 공유).
- **북마크릿 `javascript:` 코드 단일 소스 = `components/BookmarkletButton.tsx`의 `getBookmarkletHref()`** (예전엔 Import.tsx에 인라인). `/tmp/gen_bookmarklet.cjs`로 재생성 시 인라인 fallback 삽입 대상을 이 파일로 잡을 것. `import-scraper.js`와 본문 동기화 유지.
- **framer-motion 타입 함정**: variants/transition 객체를 변수로 빼면 `ease: "easeOut"`가 `string`으로 추론돼 `tsc` 실패(`Type 'string' is not assignable to type 'Easing'`). `ease: "easeOut" as const` 또는 객체를 `Variants`로 명시. (DESIGN 서브에이전트가 자주 유발 → 머지 후 typecheck 필수.)
- PWA Web Share Target은 Android/Chrome 전용(iOS Safari 미지원) → iOS는 URL 붙여넣기 폴백 사용. SW(`public/sw.js`)는 prod에서만 등록(`main.tsx`), `/api/`는 절대 캐시 안 함.
- 장바구니 식별은 key 기반: catalog=`catalog:{id}`(옵션 선택 시 `catalog:{id}::{label}`), imported=`imported:{url}::{optionInfo}`(옵션 다르면 별도 항목). localStorage `logipick_cart_v1` 구버전(productId)은 로드 시 key 도출 마이그레이션.
- `products.images`(text[], 기본 `'{}'`)·`products.options`(jsonb, 기본 `'[]'`)는 기본값이 있어 `drizzle-kit push`로 안전하게 추가됨(truncate 프롬프트 없음). **prod 배포 시 prod DB에도 동일 컬럼 적용 필요**.
- 네이버 쇼핑 소싱: `NAVER_CLIENT_ID`/`NAVER_CLIENT_SECRET` 필요(없으면 search/save 503). `sourcing_records` 테이블은 **prod 배포 시 prod DB에도 push 필요**. curl 검증 시 한글 검색어는 `--data-urlencode "query=..." -G`로 인코딩해야 함(미인코딩 시 400).
- 데이터가 있는 테이블에 유니크 제약 추가 시 `drizzle-kit push`는 "truncate?" 인터랙티브 프롬프트 → TTY 없으면 실패. 데이터가 이미 유니크하면 psql로 직접 `ALTER TABLE <t> ADD CONSTRAINT <t>_<col>_unique UNIQUE (<col>);`(drizzle 네이밍 규칙 그대로) 적용 → 이후 push는 "No changes detected". **prod 배포 시 prod DB에도 동일 제약 수동 적용 필요**(database 스킬 참고).

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
