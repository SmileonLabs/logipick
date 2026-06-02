# 로지픽 (Logipick)

B2B 기업 구매 대행 및 후불 여신 정산 서비스 MVP 웹앱.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — API 서버 실행 (port 5000 → proxy: /api)
- `pnpm --filter @workspace/logipick run dev` — 프론트엔드 개발 서버 (port 24255 → proxy: /)
- `pnpm run typecheck` — 전체 타입 검사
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
- `lib/db/src/schema/` — Drizzle ORM 스키마 (companies, users, orders, order_items)
- `lib/db/src/seed.ts` — 카탈로그 시드 (카테고리/상품/이벤트). 실행: `pnpm --filter @workspace/db run seed`
- `artifacts/api-server/src/routes/` — Express 라우트 (auth, dashboard, orders, products, catalog, admin)
- `artifacts/api-server/src/lib/` — session, margin, orderNumber 유틸리티
- `artifacts/logipick/public/catalog/` — 시드 상품 이미지 (`{slug}_1..6.jpg`)
- `artifacts/logipick/src/pages/` — 모든 프론트엔드 페이지 (스토어프론트 Home/Category/ProductDetail/Cart + Admin*)
- `artifacts/logipick/src/context/CartContext.tsx` — 장바구니 클라이언트 상태 (localStorage)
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
- **권한 (RBAC)**: `userRoleEnum`에 `SUPER_ADMIN` 포함. `requireSuperAdmin` 미들웨어가 DB에서 role 조회·검증. `/admin/*` 라우트 보호.
- `/auth/me`는 `UserWithCompany` 직접 반환 (래핑 없음), `/auth/login`은 `AuthResponse { user }` 반환.
- **큐레이션 스토어프론트**: URL 붙여넣기 방식 대신 로지픽이 선별한 상품을 진열(네이버 쇼핑 스타일). `categories`/`products`/`events` 테이블. 공개 조회는 `routes/catalog.ts`(GET /categories, /products[필터·정렬·검색], /products/:id[연관상품], /events), 활성(`isActive`) 상품만 노출.
- **체크아웃 = 기존 주문 재사용**: 큐레이션 상품도 `source`+`externalUrl`+`price`를 저장 → 장바구니 체크아웃은 **백엔드 변경 없이** 기존 `POST /orders`(items[].originalPrice)로 제출. 5% 마진·여신 차감·CANCELLED terminal 로직이 한 곳(orders.ts)에 유지됨. `optionInfo`에 brand 전달.
- **관리자 카탈로그 CRUD (PATCH=전체 교체)**: `/admin/catalog/{products,categories,events}` (requireSuperAdmin). PATCH는 부분 갱신이 아니라 **전체 교체** — 보내지 않은 필드는 null/기본값으로 덮어씀(프론트 폼은 항상 전체 객체 전송). 무결성 가드: 상품 생성·수정 시 categoryId 존재 검증(400), 카테고리 slug 유니크 검증(생성·수정 양쪽, 400), 상품 남은 카테고리 삭제 거부(400).

## Product

- **로그인**: 기업 계정 이메일/비밀번호 로그인
- **스토어프론트(홈 `/`)**: 이벤트 배너, 카테고리 그리드, 추천/신상품 진열 (네이버 쇼핑 스타일)
- **카테고리(`/category/:slug`)**: 상품 목록 + 검색 + 정렬, **상품 상세(`/product/:id`)**: 이미지/가격/평점/연관상품, **장바구니(`/cart`)**: 수량 조절 → 여신 한도 검증 후 주문 제출
- **현황/MY(`/dashboard`)**: 여신 한도 게이지, 이번 달 결제 예정액, 상태별 주문 카운트, 최근 주문 목록 (기존 대시보드 이동)
- **주문 신청(레거시 `/order/new`)**: 쿠팡/네이버 URL 입력 → 상품 자동 추출 → 장바구니 → 주문 제출 (여신 한도 검증)
- **주문 관리**: 상태 필터(전체/승인대기/구매중/배송중/완료/취소), 주문 상세, 진행 상태 트래커, 취소 기능
- **정산**: 월별 세금계산서 모의 뷰 (공급가액/세액/수수료/합계), 월 이동 네비게이션
- **설정**: 비밀번호 변경 (현재 비밀번호 검증 → 신규 해시 저장)
- **관리자 운영 패널 (SUPER_ADMIN)**: 전체 통계, 기업 목록, 전 기업 주문 조회(상태/기업 필터), 주문 상세, 주문 상태 변경. 로그인 시 role에 따라 자동 라우팅(AdminLayout).
- **관리자 카탈로그 큐레이션 (SUPER_ADMIN)**: 상품/카테고리/이벤트 등록·수정·삭제 (Dialog 폼 + AlertDialog 삭제 확인 + toast). AdminLayout 네비에 상품 관리/카테고리/이벤트 추가.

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

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
