// 부서 예산 소진 속도(Burn Rate) 결정론적 분석.
// LLM은 제안 "문장"만 생성하고, 모든 수치는 여기서 결정론적으로 계산한다.

export type DepartmentStatus = "NO_BUDGET" | "ON_TRACK" | "AT_RISK" | "EXCEEDED";

export interface BurnRateInput {
  departmentId: number;
  departmentName: string;
  budgetAmount: number | null; // 이번 달 한도 (없으면 null)
  currentMonthSpend: number; // 이번 달 누적 소비 (취소 제외)
  windowSpend: number; // 최근 WINDOW_DAYS 일간 소비 (취소 제외)
  now: Date;
}

export interface BurnRateResult {
  departmentId: number;
  departmentName: string;
  period: string; // YYYY-MM
  budgetAmount: number | null;
  currentMonthSpend: number;
  dailyBurnRate: number;
  projectedMonthlySpend: number;
  daysUntilExhaustion: number | null;
  exhaustionDate: string | null; // ISO date (YYYY-MM-DD)
  status: DepartmentStatus;
  recommendedLimit: number | null;
}

export const WINDOW_DAYS = 90;

function roundUpTo(value: number, unit: number): number {
  return Math.ceil(value / unit) * unit;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * 부서별 소비 수치로 Burn Rate / 소진 예상일 / 추천 한도 / 상태를 계산.
 * - 일평균 소비 = 최근 90일 소비 / 90 (변동성 완화).
 * - 예상 월 소비 = 일평균 × 이번 달 일수.
 * - 소진 예상일 = 오늘 + floor(잔여예산 / 일평균).
 * - 상태: 예산없음 / 초과 / 위험(이번달 안에 소진) / 안정.
 * - 추천 한도 = roundUp(예상 월 소비 × 1.1, 10,000) (위험·초과·예산없음일 때만).
 */
export function analyzeBurnRate(input: BurnRateInput): BurnRateResult {
  const { now } = input;
  const year = now.getFullYear();
  const month = now.getMonth(); // 0-based
  const period = `${year}-${String(month + 1).padStart(2, "0")}`;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const endOfMonth = new Date(year, month, daysInMonth);

  const dailyBurnRate = input.windowSpend / WINDOW_DAYS;
  const projectedMonthlySpend = Math.round(dailyBurnRate * daysInMonth);

  let status: DepartmentStatus;
  let daysUntilExhaustion: number | null = null;
  let exhaustionDate: string | null = null;
  let recommendedLimit: number | null = null;

  if (input.budgetAmount == null) {
    status = "NO_BUDGET";
    recommendedLimit = roundUpTo(projectedMonthlySpend * 1.1, 10000);
  } else {
    const remaining = input.budgetAmount - input.currentMonthSpend;
    if (remaining <= 0) {
      status = "EXCEEDED";
      daysUntilExhaustion = 0;
      exhaustionDate = toIsoDate(now);
      recommendedLimit = roundUpTo(projectedMonthlySpend * 1.1, 10000);
    } else if (dailyBurnRate > 0) {
      daysUntilExhaustion = Math.floor(remaining / dailyBurnRate);
      const exhaust = new Date(year, month, now.getDate() + daysUntilExhaustion);
      exhaustionDate = toIsoDate(exhaust);
      if (exhaust <= endOfMonth) {
        status = "AT_RISK";
        recommendedLimit = roundUpTo(projectedMonthlySpend * 1.1, 10000);
      } else {
        status = "ON_TRACK";
      }
    } else {
      status = "ON_TRACK";
    }
  }

  return {
    departmentId: input.departmentId,
    departmentName: input.departmentName,
    period,
    budgetAmount: input.budgetAmount,
    currentMonthSpend: Math.round(input.currentMonthSpend),
    dailyBurnRate: Math.round(dailyBurnRate),
    projectedMonthlySpend,
    daysUntilExhaustion,
    exhaustionDate,
    status,
    recommendedLimit,
  };
}
