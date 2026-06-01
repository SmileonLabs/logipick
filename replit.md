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
- `artifacts/api-server/src/routes/` — Express 라우트 (auth, dashboard, orders, products)
- `artifacts/api-server/src/lib/` — session, margin, orderNumber 유틸리티
- `artifacts/logipick/src/pages/` — 모든 프론트엔드 페이지
- `artifacts/logipick/src/components/` — Layout, shadcn/ui 컴포넌트

## Architecture decisions

- **쿠키 기반 인증**: JWT 대신 `logipick_session` 쿠키 (base64 JSON `{userId, companyId}`). 서버 stateless.
- **5% 마진**: 모든 주문에 로지픽 수수료 5% 자동 적용 (`lib/margin.ts`).
- **Contract-first API**: OpenAPI 스펙 먼저 작성 → Orval codegen → 프론트/백엔드 동기화.
- **모의 상품 추출**: 쿠팡/네이버 URL 파싱 후 랜덤 상품명+가격+Unsplash 이미지 반환 (실제 크롤링 없음).
- **여신 한도**: 주문 생성 시 `available_credit` 실시간 차감, 취소 시 복원.
- `/auth/me`는 `UserWithCompany` 직접 반환 (래핑 없음), `/auth/login`은 `AuthResponse { user }` 반환.

## Product

- **로그인**: 기업 계정 이메일/비밀번호 로그인
- **대시보드**: 여신 한도 게이지, 이번 달 결제 예정액, 상태별 주문 카운트, 최근 주문 목록
- **주문 신청**: 쿠팡/네이버 URL 입력 → 상품 자동 추출 → 장바구니 → 주문 제출 (여신 한도 검증)
- **주문 관리**: 상태 필터(전체/승인대기/구매중/배송중/완료/취소), 주문 상세, 진행 상태 트래커, 취소 기능
- **정산**: 월별 세금계산서 모의 뷰 (공급가액/세액/수수료/합계), 월 이동 네비게이션

## User preferences

_명시적으로 요청된 선호사항은 아직 없음._

## Gotchas

- API 서버 rebuild 후 재시작 필요 (dev 스크립트가 build → start 순서).
- `pnpm --filter @workspace/api-spec run codegen` 후 반드시 프론트엔드 타입체크 실행.
- `useGetMe` 훅은 `queryKey`를 반드시 명시해야 함 (`getGetMeQueryKey()` 사용).
- 프론트엔드 워크플로 재시작 시 60초 타임아웃 → `workflow_timeout: 90` 필요.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
