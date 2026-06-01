import { useGetDashboardSummary, useGetRecentOrders, getGetDashboardSummaryQueryKey, getGetRecentOrdersQueryKey } from "@workspace/api-client-react";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { ArrowRight, TrendingUp, Clock, Truck } from "lucide-react";

const STATUS_LABEL: Record<string, string> = {
  PENDING: "승인대기",
  PURCHASING: "구매중",
  SHIPPING: "배송중",
  COMPLETED: "완료",
  CANCELLED: "취소",
};

const STATUS_VARIANT: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  PURCHASING: "bg-blue-100 text-blue-800",
  SHIPPING: "bg-indigo-100 text-indigo-800",
  COMPLETED: "bg-green-100 text-green-800",
  CANCELLED: "bg-gray-100 text-gray-600",
};

function formatWon(amount: number) {
  return `₩${amount.toLocaleString("ko-KR")}`;
}

export default function DashboardPage() {
  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey() },
  });
  const { data: recentOrders, isLoading: ordersLoading } = useGetRecentOrders({
    query: { queryKey: getGetRecentOrdersQueryKey() },
  });

  const creditUsedPct = summary
    ? Math.round((summary.usedCredit / summary.creditLimit) * 100)
    : 0;

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-5xl mx-auto">
      <div className="mb-5 sm:mb-8">
        <h1 className="text-xl sm:text-2xl font-bold text-foreground">대시보드</h1>
        <p className="text-muted-foreground text-sm mt-1">기업 구매 현황을 한눈에 확인하세요</p>
      </div>

      {/* Credit + Month Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4 mb-4 sm:mb-6">
        {/* Credit limit card */}
        <div className="lg:col-span-2 rounded-xl border border-border bg-card p-4 sm:p-6">
          <div className="flex items-start justify-between mb-3 sm:mb-4">
            <div>
              <p className="text-xs sm:text-sm text-muted-foreground font-medium mb-0.5">여신 한도 현황</p>
              {summaryLoading ? (
                <Skeleton className="h-7 w-40 mt-1" />
              ) : (
                <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
                  <span className="text-xl sm:text-2xl font-bold text-foreground" data-testid="text-available-credit">
                    {formatWon(summary?.availableCredit ?? 0)}
                  </span>
                  <span className="text-sm text-muted-foreground">사용 가능</span>
                </div>
              )}
            </div>
            {!summaryLoading && (
              <span className={`text-xs sm:text-sm font-semibold px-2 sm:px-2.5 py-1 rounded-full shrink-0 ${
                creditUsedPct >= 80 ? "bg-red-100 text-red-700" :
                creditUsedPct >= 50 ? "bg-amber-100 text-amber-700" :
                "bg-green-100 text-green-700"
              }`}>
                {creditUsedPct}% 사용
              </span>
            )}
          </div>

          {summaryLoading ? (
            <Skeleton className="h-2.5 w-full rounded-full" />
          ) : (
            <>
              <Progress value={creditUsedPct} className="h-2 sm:h-2.5 mb-2 sm:mb-3" data-testid="progress-credit" />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>사용: {formatWon(summary?.usedCredit ?? 0)}</span>
                <span>한도: {formatWon(summary?.creditLimit ?? 0)}</span>
              </div>
            </>
          )}
        </div>

        {/* This month */}
        <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
          <div className="flex items-center gap-2 mb-2 sm:mb-4">
            <TrendingUp className="w-4 h-4 text-muted-foreground" />
            <p className="text-xs sm:text-sm text-muted-foreground font-medium">이번 달 결제 예정</p>
          </div>
          {summaryLoading ? (
            <Skeleton className="h-7 w-32 mt-1" />
          ) : (
            <p className="text-xl sm:text-2xl font-bold text-foreground" data-testid="text-monthly-amount">
              {formatWon(summary?.currentMonthAmount ?? 0)}
            </p>
          )}
          <p className="text-xs text-muted-foreground mt-1 sm:mt-2">VAT 별도 기준</p>
        </div>
      </div>

      {/* Status stats — 3 columns always, just tighter on mobile */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 mb-4 sm:mb-8">
        <StatCard
          icon={Clock}
          label="승인 대기"
          value={summary?.pendingCount ?? 0}
          loading={summaryLoading}
          color="amber"
        />
        <StatCard
          icon={TrendingUp}
          label="구매중"
          value={summary?.purchasingCount ?? 0}
          loading={summaryLoading}
          color="blue"
        />
        <StatCard
          icon={Truck}
          label="배송중"
          value={summary?.shippingCount ?? 0}
          loading={summaryLoading}
          color="indigo"
        />
      </div>

      {/* Recent orders */}
      <div className="rounded-xl border border-border bg-card">
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-border flex items-center justify-between">
          <h2 className="font-semibold text-foreground text-sm sm:text-base">최근 주문</h2>
          <Link href="/orders">
            <a className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors">
              전체 보기 <ArrowRight className="w-3 h-3" />
            </a>
          </Link>
        </div>
        <div className="divide-y divide-border">
          {ordersLoading
            ? Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between">
                  <div className="space-y-1.5">
                    <Skeleton className="h-4 w-32 sm:w-36" />
                    <Skeleton className="h-3 w-20 sm:w-24" />
                  </div>
                  <Skeleton className="h-6 w-16 rounded-full" />
                </div>
              ))
            : recentOrders?.length === 0 ? (
                <div className="px-4 py-10 text-center text-muted-foreground text-sm">
                  아직 주문이 없습니다
                </div>
              ) : (
                recentOrders?.map((order) => (
                  <Link href={`/orders/${order.id}`} key={order.id}>
                    <a
                      data-testid={`row-order-${order.id}`}
                      className="px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between hover:bg-muted/40 transition-colors cursor-pointer block"
                    >
                      <div className="min-w-0 mr-3">
                        <p className="text-sm font-medium text-foreground truncate">{order.orderNumber}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {new Date(order.createdAt).toLocaleDateString("ko-KR")} · {formatWon(order.logipickAmount)}
                        </p>
                      </div>
                      <span className={`text-xs font-medium px-2 sm:px-2.5 py-1 rounded-full shrink-0 ${STATUS_VARIANT[order.status]}`}>
                        {STATUS_LABEL[order.status]}
                      </span>
                    </a>
                  </Link>
                ))
              )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  loading,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: number;
  loading: boolean;
  color: "amber" | "blue" | "indigo";
}) {
  const colorMap = {
    amber: "text-amber-600 bg-amber-50",
    blue: "text-blue-600 bg-blue-50",
    indigo: "text-indigo-600 bg-indigo-50",
  };

  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-5">
      <div className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg ${colorMap[color]} flex items-center justify-center mb-2 sm:mb-3`}>
        <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
      </div>
      {loading ? (
        <Skeleton className="h-6 sm:h-7 w-10 sm:w-12 mb-1" />
      ) : (
        <p className="text-xl sm:text-2xl font-bold text-foreground">{value}</p>
      )}
      <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5 leading-tight">{label}</p>
    </div>
  );
}
