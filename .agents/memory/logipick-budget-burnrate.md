---
name: Logipick 부서 예산 Burn Rate
description: How department budget burn-rate analysis is split between deterministic math and AI phrasing, and the manager-approval (no auto-adjust) constraint.
---

부서별 예산 소진 속도(Burn Rate) 분석 기능.

**핵심 분리 (반드시 유지):** 모든 *수치*는 `lib/burnRate.ts`의 `analyzeBurnRate()`에서 **결정론적**으로 계산한다. LLM(gpt-4o-mini, `lib/ai.ts`의 `phraseBudgetSuggestion`)은 사람이 읽는 *제안 문장만* 생성하고, AI 미설정/오류 시 템플릿으로 **fail-open**한다. 수치를 AI가 만들게 하지 말 것.

**Why:** 재무 판단 근거가 흔들리면 안 되므로 숫자는 검증 가능해야 하고, AI는 표현만 담당. fail-open이라 OPENAI_API_KEY 없어도 기능은 동작(템플릿 문장).

**한도 조정 = 수동 승인 (자동조정 없음):** 제안은 추천 한도(`recommendedLimit`)만 제시하고, 실제 적용은 매니저가 PATCH `/departments/:id/budget`로 직접 승인. 사용자 명시 결정.

**Burn-rate 공식:** dailyBurn = 최근 90일 소비(CANCELLED 제외)/90; projected = dailyBurn × 그 달 일수; remaining = budget − 이번달소비; 상태: budget 없으면 NO_BUDGET, remaining≤0이면 EXCEEDED, 오늘+floor(remaining/dailyBurn)이 월말 이내면 AT_RISK, else ON_TRACK. recommendedLimit = ceil(projected×1.1/10000)×10000 (EXCEEDED/AT_RISK/NO_BUDGET일 때만).

**멀티테넌트 스코프 (architect가 잡은 버그):** insights의 budget 조회는 반드시 회사 소속 부서로 스코프해야 함(period만으로 조회 금지) — `inArray(departmentId, 회사부서ids)`. PATCH는 dept.companyId===session 검증 후 upsert. **period는 현재 달만 허용**(다른 period 받으면 400) — 반환 인사이트가 이번 달 소진 분석이라 불일치 방지.

**스코프/권한:** `requireCompanyManager`(ADMIN/SUPER_ADMIN). 프론트 `/budget` nav는 role==="ADMIN"에게만(Layout). SUPER_ADMIN은 AdminLayout이라 안 보임(의도됨). orders.departmentId는 POST /orders 생성 시 주문자 user.departmentId에서 채움(미배정이면 null → 집계 제외).

**How to apply:** 새 재무 분석 기능도 같은 패턴 — 수치 결정론적 + AI는 표현만 + 회사 스코프 필수 + 변경은 수동 승인.
