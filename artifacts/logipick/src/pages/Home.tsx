import {
  useGetDashboardSummary,
  useGetRecentOrders,
  getGetDashboardSummaryQueryKey,
  getGetRecentOrdersQueryKey,
  useGetMe,
  getGetMeQueryKey,
  useGetAgentProposals,
  getGetAgentProposalsQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import {
  ShoppingCart,
  ClipboardList,
  Receipt,
  ChevronRight,
  Package,
  Bot,
  AlertTriangle,
  DownloadCloud,
  LayoutDashboard,
  PiggyBank,
  Wallet,
} from "lucide-react";

const STATUS_LABEL: Record<string, string> = {
  PENDING: "승인대기",
  PURCHASING: "구매중",
  SHIPPING: "배송중",
  COMPLETED: "완료",
  CANCELLED: "취소",
};

const STATUS_COLOR: Record<string, string> = {
  PENDING: "text-amber-600 bg-amber-50",
  PURCHASING: "text-blue-600 bg-blue-50",
  SHIPPING: "text-indigo-600 bg-indigo-50",
  COMPLETED: "text-green-600 bg-green-50",
  CANCELLED: "text-gray-500 bg-gray-100",
};

function formatWon(amount: number) {
  return `${amount.toLocaleString("ko-KR")}원`;
}

export default function HomePage() {
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey() },
  });
  const { data: recentOrders, isLoading: ordersLoading } = useGetRecentOrders({
    query: { queryKey: getGetRecentOrdersQueryKey() },
  });
  const isManager = me?.role === "ADMIN";
  const { data: proposals } = useGetAgentProposals({
    query: { queryKey: getGetAgentProposalsQueryKey(), enabled: isManager },
  });
  const pendingProposalCount = (proposals ?? []).filter((p) => p.status === "PROPOSED").length;
  const pendingReviewCount = summary?.pendingReviewCount ?? 0;

  const creditUsedPct =
    summary && summary.creditLimit > 0
      ? Math.min(100, Math.round((summary.usedCredit / summary.creditLimit) * 100))
      : 0;

  const quickMenus = [
    { href: "/import", label: "AI CART", icon: DownloadCloud, color: "bg-[#03C75A]/10 text-[#03C75A]" },
    { href: "/cart", label: "장바구니", icon: ShoppingCart, color: "bg-blue-50 text-blue-600" },
    { href: "/orders", label: "주문 관리", icon: ClipboardList, color: "bg-indigo-50 text-indigo-600" },
    { href: "/dashboard", label: "현황", icon: LayoutDashboard, color: "bg-purple-50 text-purple-600" },
    { href: "/settlement", label: "정산", icon: Receipt, color: "bg-emerald-50 text-emerald-600" },
    ...(isManager
      ? [
          { href: "/agent", label: "AI 구매 사원", icon: Bot, color: "bg-amber-50 text-amber-600" },
          { href: "/budget", label: "부서 예산", icon: PiggyBank, color: "bg-rose-50 text-rose-600" },
        ]
      : []),
  ];

  return (
    <div className="bg-gray-50 min-h-full">
      {/* ── Hero credit banner ── */}
      <div className="bg-primary px-4 sm:px-6 pt-5 pb-10">
        <p className="text-primary-foreground/70 text-xs mb-0.5">
          {me?.company?.name ?? "로딩 중..."}
        </p>
        <p className="text-primary-foreground text-sm font-medium mb-4">
          안녕하세요, {me?.name ?? ""}님
        </p>

        <div className="bg-white/10 backdrop-blur rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-1">
            <p className="text-primary-foreground/70 text-xs">사용 가능한 여신 한도</p>
            <Wallet className="w-4 h-4 text-primary-foreground/40" />
          </div>
          {summaryLoading ? (
            <Skeleton className="h-8 w-44 bg-white/20 mb-3" />
          ) : (
            <p className="text-2xl sm:text-3xl font-bold text-white mb-3" data-testid="text-available-credit">
              {formatWon(summary?.availableCredit ?? 0)}
            </p>
          )}
          <div className="h-1.5 bg-white/20 rounded-full overflow-hidden mb-2">
            {!summaryLoading && (
              <div
                className={`h-full rounded-full transition-all ${
                  creditUsedPct >= 80
                    ? "bg-red-400"
                    : creditUsedPct >= 50
                    ? "bg-amber-300"
                    : "bg-green-300"
                }`}
                style={{ width: `${creditUsedPct}%` }}
                data-testid="progress-credit"
              />
            )}
          </div>
          <div className="flex justify-between text-xs text-primary-foreground/60">
            <span>사용 {formatWon(summary?.usedCredit ?? 0)}</span>
            <span>한도 {formatWon(summary?.creditLimit ?? 0)}</span>
          </div>
        </div>
      </div>

      <div className="-mt-5 px-4 sm:px-6 space-y-4 pb-6 max-w-2xl mx-auto">
        {/* ── AI 구매 사원 배너 (구매팀장 전용) ── */}
        {isManager && pendingProposalCount > 0 && (
          <Link
            href="/agent"
            data-testid="banner-agent-proposals"
            className="flex items-center gap-3 bg-white rounded-2xl shadow-sm p-4 border-l-4 border-l-primary hover:bg-gray-50 transition-colors"
          >
            <div className="w-11 h-11 rounded-2xl bg-primary/10 flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-primary" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-gray-900">
                AI 구매 사원이 재주문 {pendingProposalCount}건을 제안했어요
              </p>
              <p className="text-xs text-gray-500 mt-0.5">소진 임박 소모품을 확인하고 승인하세요</p>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
          </Link>
        )}

        {/* ── 이상 지출 검수 배너 (구매팀장 전용) ── */}
        {isManager && pendingReviewCount > 0 && (
          <Link
            href="/orders"
            data-testid="banner-pending-review"
            className="flex items-center gap-3 bg-white rounded-2xl shadow-sm p-4 border-l-4 border-l-red-500 hover:bg-gray-50 transition-colors"
          >
            <div className="w-11 h-11 rounded-2xl bg-red-50 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-red-500" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-gray-900">
                검수가 필요한 주문 {pendingReviewCount}건이 있어요
              </p>
              <p className="text-xs text-gray-500 mt-0.5">
                이상 지출로 표시된 주문을 확인하고 승인 또는 거절하세요
              </p>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
          </Link>
        )}

        {/* ── Quick menus ── */}
        <div className="bg-white rounded-2xl shadow-sm p-4">
          <div className={`grid gap-2 ${quickMenus.length > 5 ? "grid-cols-4" : "grid-cols-3 sm:grid-cols-5"}`}>
            {quickMenus.map(({ href, label, icon: Icon, color }) => (
              <Link
                key={href}
                href={href}
                className="flex flex-col items-center gap-2 py-3 rounded-xl hover:bg-gray-50 active:bg-gray-100 transition-colors"
              >
                <div className={`w-12 h-12 rounded-2xl ${color} flex items-center justify-center`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-xs font-medium text-gray-700 text-center leading-tight">{label}</span>
              </Link>
            ))}
          </div>
        </div>

        {/* ── Status summary ── */}
        <div className="bg-white rounded-2xl shadow-sm p-4">
          <p className="text-sm font-semibold text-gray-800 mb-3">진행 중인 주문</p>
          <div className="grid grid-cols-3 gap-2">
            <StatusChip
              label="승인대기"
              value={summary?.pendingCount ?? 0}
              loading={summaryLoading}
              color="text-amber-600"
              bg="bg-amber-50"
            />
            <StatusChip
              label="구매중"
              value={summary?.purchasingCount ?? 0}
              loading={summaryLoading}
              color="text-blue-600"
              bg="bg-blue-50"
            />
            <StatusChip
              label="배송중"
              value={summary?.shippingCount ?? 0}
              loading={summaryLoading}
              color="text-indigo-600"
              bg="bg-indigo-50"
            />
          </div>
        </div>

        {/* ── This month ── */}
        {!summaryLoading && (
          <div className="bg-white rounded-2xl shadow-sm px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-500">이번 달 결제 예정금액</p>
              <p className="text-base font-bold text-gray-900 mt-0.5" data-testid="text-monthly-amount">
                {formatWon(summary?.currentMonthAmount ?? 0)}
              </p>
            </div>
            <Link href="/settlement" className="text-xs text-primary font-medium flex items-center gap-0.5">
              정산 보기 <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

        {/* ── Recent orders ── */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
            <p className="text-sm font-semibold text-gray-800">최근 주문</p>
            <Link href="/orders" className="text-xs text-primary font-medium flex items-center gap-0.5">
              전체 보기 <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-gray-50">
            {ordersLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="px-4 py-3 flex gap-3 items-center">
                  <Skeleton className="w-12 h-12 rounded-xl shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                  <Skeleton className="h-5 w-14 rounded-full shrink-0" />
                </div>
              ))
            ) : recentOrders?.length === 0 ? (
              <div className="py-12 text-center">
                <Package className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                <p className="text-sm text-gray-400">아직 주문이 없습니다</p>
                <Link
                  href="/import"
                  className="mt-3 inline-flex items-center gap-1 text-xs text-primary font-medium"
                >
                  <DownloadCloud className="w-3.5 h-3.5" />
                  AI CART로 첫 주문 시작하기
                </Link>
              </div>
            ) : (
              recentOrders?.map((order) => (
                <Link
                  href={`/orders/${order.id}`}
                  key={order.id}
                  data-testid={`row-order-${order.id}`}
                  className="flex items-center px-4 py-3 gap-3 hover:bg-gray-50 active:bg-gray-100 transition-colors"
                >
                  <div className="w-11 h-11 rounded-xl bg-gray-100 flex items-center justify-center shrink-0">
                    <Package className="w-5 h-5 text-gray-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 font-mono truncate">{order.orderNumber}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {new Date(order.createdAt).toLocaleDateString("ko-KR")}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold text-gray-900">{formatWon(order.logipickAmount)}</p>
                    <span
                      className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full mt-0.5 ${STATUS_COLOR[order.status]}`}
                    >
                      {STATUS_LABEL[order.status]}
                    </span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusChip({
  label,
  value,
  loading,
  color,
  bg,
}: {
  label: string;
  value: number;
  loading: boolean;
  color: string;
  bg: string;
}) {
  return (
    <div className={`${bg} rounded-xl py-3 px-2 text-center`}>
      {loading ? (
        <Skeleton className="h-6 w-8 mx-auto mb-1" />
      ) : (
        <p className={`text-xl font-bold ${color}`}>{value}</p>
      )}
      <p className="text-xs text-gray-500 mt-0.5">{label}</p>
    </div>
  );
}
