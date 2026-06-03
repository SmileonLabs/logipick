import {
  useGetAdminStats,
  getGetAdminStatsQueryKey,
  useGetSourcingMarginReport,
  getGetSourcingMarginReportQueryKey,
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
} from "lucide-react";
import { formatWon } from "@/lib/format";

function currentPeriod(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export default function AdminDashboard() {
  const { data: stats, isLoading } = useGetAdminStats({ query: { queryKey: getGetAdminStatsQueryKey() } });
  const period = currentPeriod();
  const marginParams = { period };
  const { data: margin } = useGetSourcingMarginReport(marginParams, {
    query: { queryKey: getGetSourcingMarginReportQueryKey(marginParams) },
  });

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

        {margin && margin.sourcedItems > 0 && (
          <div className="mb-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-500">이번 달 소싱 절감 현황</h2>
              <Link
                href="/admin/sourcing?tab=report"
                data-testid="link-sourcing-report"
                className="text-xs font-medium text-primary inline-flex items-center gap-0.5 hover:underline"
              >
                마진 리포트 <ChevronRight className="w-3.5 h-3.5" />
              </Link>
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
              </div>
              <div data-testid="dash-margin-rate" className="bg-white rounded-2xl shadow-sm border border-gray-100 px-4 py-4">
                <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center mb-2">
                  <Percent className="w-4.5 h-4.5 text-blue-600" />
                </div>
                <p className="text-xl font-bold text-gray-900">{margin.sourcedMarginRate.toFixed(1)}%</p>
                <p className="text-xs text-gray-500 mt-0.5">실마진율 (기본 {margin.baseMarginRate.toFixed(1)}%)</p>
              </div>
              <div data-testid="dash-coverage" className="bg-white rounded-2xl shadow-sm border border-gray-100 px-4 py-4">
                <div className="w-9 h-9 rounded-full bg-violet-50 flex items-center justify-center mb-2">
                  <Gauge className="w-4.5 h-4.5 text-violet-600" />
                </div>
                <p className="text-xl font-bold text-gray-900">{margin.coverageRate.toFixed(1)}%</p>
                <p className="text-xs text-gray-500 mt-0.5">소싱 커버리지</p>
              </div>
            </div>
          </div>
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
