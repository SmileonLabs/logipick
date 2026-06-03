import { useState } from "react";
import {
  useGetAdminStats,
  getGetAdminStatsQueryKey,
  useGetSourcingMarginReport,
  getGetSourcingMarginReportQueryKey,
  useGetPendingSourcingItems,
  getGetPendingSourcingItemsQueryKey,
} from "@workspace/api-client-react";
import { Link } from "wouter";
import {
  Loader2,
  Package,
  Building2,
  Clock,
  ShoppingBag,
  Truck,
  CheckCircle2,
  XCircle,
  ChevronRight,
  PiggyBank,
  Percent,
  Gauge,
  Search,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
} from "lucide-react";
import { formatWon } from "@/lib/format";

function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function previousPeriod(): string {
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
}

// 비교 기준으로 고를 수 있는 최근 N개월(이번 달 제외). 최신 → 과거 순.
function recentPeriods(count: number): string[] {
  const now = new Date();
  const out: string[] = [];
  for (let i = 1; i <= count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

// "2026-05" → "5월" (연도 표시용).
function periodMonthLabel(period: string): string {
  const month = Number(period.split("-")[1]);
  return `${month}월`;
}

// 몇 개월 전인지 라벨 — "지난달 (5월)", "2개월 전 (4월)", …
function periodLabel(period: string, index: number): string {
  const monthLabel = periodMonthLabel(period);
  if (index === 0) return `지난달 (${monthLabel})`;
  if (index === 1) return `2개월 전 (${monthLabel})`;
  if (index === 2) return `3개월 전 (${monthLabel})`;
  return `${index + 1}개월 전 (${monthLabel})`;
}

// 지난달 대비 증감 배지. 지난달 데이터(prev)가 없으면 null.
function DeltaBadge({
  current,
  previous,
  format,
}: {
  current: number;
  previous: number | null;
  format: (v: number) => string;
}) {
  if (previous === null) return null;
  const diff = current - previous;
  const rounded = Math.round(diff * 10) / 10;
  if (rounded === 0) {
    return <span className="inline-flex items-center text-[11px] font-medium text-gray-400 mt-1">전월과 동일</span>;
  }
  const up = rounded > 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-semibold mt-1 ${
        up ? "text-emerald-600" : "text-rose-500"
      }`}
    >
      {up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
      {format(Math.abs(rounded))}
    </span>
  );
}

export default function AdminDashboard() {
  const { data: stats, isLoading } = useGetAdminStats({ query: { queryKey: getGetAdminStatsQueryKey() } });
  const period = currentPeriod();
  const marginParams = { period };
  const { data: margin } = useGetSourcingMarginReport(marginParams, {
    query: { queryKey: getGetSourcingMarginReportQueryKey(marginParams) },
  });
  // 운영자가 고른 비교 기준 월(기본=지난달). 선택 월마다 별도 캐시 키로 조회.
  const [comparePeriod, setComparePeriod] = useState(previousPeriod());
  const compareOptions = recentPeriods(6);
  const prevParams = { period: comparePeriod };
  const { data: prevMargin } = useGetSourcingMarginReport(prevParams, {
    query: { queryKey: getGetSourcingMarginReportQueryKey(prevParams) },
  });
  // 지금 소싱 가능한(아직 소싱 안 한) 주문 수 — 빈 상태 안내 카드용.
  const { data: pendingItems } = useGetPendingSourcingItems({
    query: { queryKey: getGetPendingSourcingItemsQueryKey() },
  });
  const sourceableOrderCount = pendingItems
    ? new Set(pendingItems.filter((it) => !it.sourcedAt).map((it) => it.orderId)).size
    : 0;

  if (isLoading || !stats) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const statusCards = [
    { key: "pending", label: "승인 대기", count: stats.pendingCount, icon: Clock, color: "text-amber-600", bg: "bg-amber-50" },
    { key: "purchasing", label: "구매 중", count: stats.purchasingCount, icon: ShoppingBag, color: "text-blue-600", bg: "bg-blue-50" },
    { key: "shipping", label: "배송 중", count: stats.shippingCount, icon: Truck, color: "text-violet-600", bg: "bg-violet-50" },
    { key: "completed", label: "완료", count: stats.completedCount, icon: CheckCircle2, color: "text-emerald-600", bg: "bg-emerald-50" },
    { key: "cancelled", label: "취소", count: stats.cancelledCount, icon: XCircle, color: "text-rose-600", bg: "bg-rose-50" },
  ];

  return (
    <div className="min-h-full bg-gray-50">
      <div className="bg-gradient-to-br from-primary to-primary/80 px-4 md:px-8 pt-6 pb-8">
        <h1 className="text-xl md:text-2xl font-bold text-primary-foreground">운영 현황</h1>
        <p className="text-primary-foreground/70 text-sm mt-1">전체 회사 주문을 처리하고 관리하세요</p>
        <div className="grid grid-cols-2 gap-3 mt-5">
          <div className="bg-primary-foreground/10 backdrop-blur rounded-2xl px-4 py-4">
            <div className="flex items-center gap-2 text-primary-foreground/70 text-xs mb-1">
              <Package className="w-3.5 h-3.5" /> 전체 주문
            </div>
            <p className="text-2xl font-bold text-primary-foreground">{stats.totalOrders.toLocaleString("ko-KR")}</p>
          </div>
          <div className="bg-primary-foreground/10 backdrop-blur rounded-2xl px-4 py-4">
            <div className="flex items-center gap-2 text-primary-foreground/70 text-xs mb-1">
              <Building2 className="w-3.5 h-3.5" /> 등록 회사
            </div>
            <p className="text-2xl font-bold text-primary-foreground">{stats.totalCompanies.toLocaleString("ko-KR")}</p>
          </div>
        </div>
      </div>

      <div className="px-4 md:px-8 py-6 max-w-4xl">
        {stats.flaggedCount > 0 && (
          <Link
            href="/admin/orders?review=FLAGGED"
            data-testid="banner-pending-review"
            className="flex items-center justify-between bg-rose-50 border border-rose-200 rounded-2xl px-4 py-4 mb-5 active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
              </div>
              <div>
                <p className="font-semibold text-rose-900 text-sm">검수 대기 주문 {stats.flaggedCount}건</p>
                <p className="text-rose-700 text-xs">이상 지출로 보류된 주문을 확인하고 승인 또는 거절하세요</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-rose-500" />
          </Link>
        )}

        {stats.pendingCount > 0 && (
          <Link
            href="/admin/orders?status=PENDING"
            data-testid="link-pending-action"
            className="flex items-center justify-between bg-amber-50 border border-amber-200 rounded-2xl px-4 py-4 mb-5 active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
                <Clock className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <p className="font-semibold text-amber-900 text-sm">처리가 필요한 주문 {stats.pendingCount}건</p>
                <p className="text-amber-700 text-xs">승인 대기 중인 주문을 확인하세요</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-amber-500" />
          </Link>
        )}

        {margin && margin.sourcedItems > 0 ? (
          <div className="mb-5">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-gray-500">이번 달 소싱 절감 현황</h2>
              <Link
                href="/admin/sourcing?tab=report"
                data-testid="link-sourcing-report"
                className="text-xs font-medium text-primary inline-flex items-center gap-0.5 hover:underline"
              >
                마진 리포트 <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="flex items-center gap-1.5 mb-3 text-xs text-gray-500">
              <span>비교 기준</span>
              <select
                data-testid="select-compare-period"
                value={comparePeriod}
                onChange={(e) => setComparePeriod(e.target.value)}
                className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs font-medium text-gray-700 focus:border-primary focus:outline-none"
              >
                {compareOptions.map((p, i) => (
                  <option key={p} value={p}>
                    {periodLabel(p, i)}
                  </option>
                ))}
              </select>
              <span className="text-gray-400">대비 증감</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div data-testid="dash-savings" className="bg-white rounded-2xl shadow-sm border border-gray-100 px-4 py-4">
                <div className="w-9 h-9 rounded-full bg-emerald-50 flex items-center justify-center mb-2">
                  <PiggyBank className="w-4.5 h-4.5 text-emerald-600" />
                </div>
                <p className={`text-xl font-bold ${margin.totalSavings >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                  {margin.totalSavings < 0 ? "−" : ""}
                  {formatWon(Math.abs(margin.totalSavings))}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">총 소싱 절감액</p>
                <div data-testid="dash-savings-delta">
                  <DeltaBadge
                    current={margin.totalSavings}
                    previous={prevMargin && prevMargin.sourcedItems > 0 ? prevMargin.totalSavings : null}
                    format={(v) => formatWon(v)}
                  />
                </div>
              </div>
              <div data-testid="dash-margin-rate" className="bg-white rounded-2xl shadow-sm border border-gray-100 px-4 py-4">
                <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center mb-2">
                  <Percent className="w-4.5 h-4.5 text-blue-600" />
                </div>
                <p className="text-xl font-bold text-gray-900">{margin.sourcedMarginRate.toFixed(1)}%</p>
                <p className="text-xs text-gray-500 mt-0.5">실마진율 (기본 {margin.baseMarginRate.toFixed(1)}%)</p>
                <div data-testid="dash-margin-rate-delta">
                  <DeltaBadge
                    current={margin.sourcedMarginRate}
                    previous={prevMargin && prevMargin.sourcedItems > 0 ? prevMargin.sourcedMarginRate : null}
                    format={(v) => `${v.toFixed(1)}%p`}
                  />
                </div>
              </div>
              <div data-testid="dash-coverage" className="bg-white rounded-2xl shadow-sm border border-gray-100 px-4 py-4">
                <div className="w-9 h-9 rounded-full bg-violet-50 flex items-center justify-center mb-2">
                  <Gauge className="w-4.5 h-4.5 text-violet-600" />
                </div>
                <p className="text-xl font-bold text-gray-900">{margin.coverageRate.toFixed(1)}%</p>
                <p className="text-xs text-gray-500 mt-0.5">소싱 커버리지</p>
                <div data-testid="dash-coverage-delta">
                  <DeltaBadge
                    current={margin.coverageRate}
                    previous={prevMargin && prevMargin.sourcedItems > 0 ? prevMargin.coverageRate : null}
                    format={(v) => `${v.toFixed(1)}%p`}
                  />
                </div>
              </div>
            </div>
          </div>
        ) : (
          <Link
            href="/admin/sourcing"
            data-testid="dash-sourcing-empty"
            className="flex items-center justify-between bg-white border border-dashed border-gray-300 rounded-2xl px-4 py-4 mb-5 active:scale-[0.99] transition-transform"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
                <Search className="w-5 h-5 text-gray-500" />
              </div>
              <div>
                <p className="font-semibold text-gray-900 text-sm">
                  {sourceableOrderCount > 0
                    ? `지금 소싱 가능한 주문 ${sourceableOrderCount}건`
                    : "이번 달 아직 소싱한 주문이 없습니다"}
                </p>
                <p className="text-gray-500 text-xs">더 싼 공급처를 찾아 마진을 개선해 보세요</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-400" />
          </Link>
        )}

        <h2 className="text-sm font-semibold text-gray-500 mb-3">상태별 주문</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {statusCards.map(({ key, label, count, icon: Icon, color, bg }) => (
            <Link
              key={key}
              href={`/admin/orders?status=${key.toUpperCase()}`}
              data-testid={`stat-${key}`}
              className="bg-white rounded-2xl shadow-sm border border-gray-100 px-4 py-4 active:scale-[0.98] transition-transform block"
            >
              <div className={`w-9 h-9 rounded-full ${bg} flex items-center justify-center mb-2`}>
                <Icon className={`w-4.5 h-4.5 ${color}`} />
              </div>
              <p className="text-2xl font-bold text-gray-900">{count}</p>
              <p className="text-xs text-gray-500 mt-0.5">{label}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
