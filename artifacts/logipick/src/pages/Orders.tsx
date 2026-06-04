import { useState } from "react";
import { useListOrders, getListOrdersQueryKey, ListOrdersStatus } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronRight, Package, AlertTriangle, ShieldCheck } from "lucide-react";

const STATUSES: { value: ListOrdersStatus | undefined; label: string }[] = [
  { value: undefined, label: "전체" },
  { value: "PENDING", label: "승인대기" },
  { value: "PURCHASING", label: "구매중" },
  { value: "SHIPPING", label: "배송중" },
  { value: "COMPLETED", label: "완료" },
  { value: "CANCELLED", label: "취소" },
];

const STATUS_COLOR: Record<string, { text: string; bg: string; dot: string }> = {
  PENDING:    { text: "text-amber-700",  bg: "bg-amber-50",   dot: "bg-amber-400" },
  PURCHASING: { text: "text-blue-700",   bg: "bg-blue-50",    dot: "bg-blue-400" },
  SHIPPING:   { text: "text-indigo-700", bg: "bg-indigo-50",  dot: "bg-indigo-400" },
  COMPLETED:  { text: "text-green-700",  bg: "bg-green-50",   dot: "bg-green-400" },
  CANCELLED:  { text: "text-gray-500",   bg: "bg-gray-100",   dot: "bg-gray-400" },
};

function formatWon(n: number) {
  return `${n.toLocaleString("ko-KR")}원`;
}

export default function OrdersPage() {
  const [activeStatus, setActiveStatus] = useState<ListOrdersStatus | undefined>(undefined);

  const params = activeStatus ? { status: activeStatus } : {};
  const { data: orders, isLoading } = useListOrders(params, {
    query: { queryKey: getListOrdersQueryKey(params) },
  });

  return (
    <div className="bg-gray-50 min-h-full">
      {/* Header */}
      <div className="bg-white px-4 sm:px-6 pt-4 pb-0 border-b border-gray-100">
        <h1 className="text-lg font-bold text-gray-900 mb-3">주문 내역</h1>

        {/* Status filter chips */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-3">
          {STATUSES.map(({ value, label }) => (
            <button
              key={label}
              data-testid={`tab-status-${label}`}
              onClick={() => setActiveStatus(value as ListOrdersStatus | undefined)}
              className={`px-3.5 py-1.5 rounded-full text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                activeStatus === value
                  ? "bg-primary text-primary-foreground"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Order list */}
      <div className="px-4 sm:px-6 py-4 space-y-3 max-w-2xl mx-auto">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl p-4 shadow-sm">
              <div className="flex gap-3 items-start">
                <Skeleton className="w-16 h-16 rounded-xl shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-4 w-24" />
                </div>
                <Skeleton className="h-5 w-16 rounded-full shrink-0" />
              </div>
            </div>
          ))
        ) : orders?.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-sm py-20 text-center">
            <Package className="w-12 h-12 mx-auto mb-3 text-gray-200" />
            <p className="text-sm text-gray-400">해당 상태의 주문이 없습니다</p>
          </div>
        ) : (
          orders?.map((order) => {
            const sc = STATUS_COLOR[order.status] ?? STATUS_COLOR.CANCELLED;
            const label = STATUSES.find((s) => s.value === order.status)?.label ?? order.status;

            return (
              <Link
                href={`/orders/${order.id}`}
                key={order.id}
                data-testid={`row-order-${order.id}`}
                className="block bg-white rounded-2xl shadow-sm overflow-hidden hover:shadow-md active:scale-[0.99] transition-all"
              >
                {/* Status bar */}
                <div className={`px-4 py-2 flex items-center justify-between ${sc.bg}`}>
                  <div className="flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${sc.dot}`} />
                    <span className={`text-xs font-semibold ${sc.text}`}>{label}</span>
                  </div>
                  <span className="text-xs text-gray-400">
                    {new Date(order.createdAt).toLocaleDateString("ko-KR")}
                  </span>
                </div>

                {/* Content */}
                <div className="px-4 py-3 flex items-center gap-3">
                  <div className="w-14 h-14 rounded-xl bg-gray-100 flex items-center justify-center shrink-0 overflow-hidden">
                    {order.items?.[0]?.imageUrl ? (
                      <img src={order.items[0].imageUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <Package className="w-6 h-6 text-gray-300" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-400 font-mono mb-0.5">{order.orderNumber}</p>
                    <p className="text-sm font-medium text-gray-900 line-clamp-1">
                      {order.items?.[0]?.productName ?? "상품 구매 대행"}
                      {(order.items?.length ?? 0) > 1 && (
                        <span className="text-xs text-gray-400 font-normal ml-1">외 {order.items!.length - 1}건</span>
                      )}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">{order.user?.name ?? "-"}</p>
                    {order.reviewStatus === "FLAGGED" && (
                      <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                        <AlertTriangle className="w-3 h-3" />
                        이상 지출 보류
                      </span>
                    )}
                    {order.reviewStatus === "APPROVED" && (
                      <span className="inline-flex items-center gap-1 mt-1 text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                        <ShieldCheck className="w-3 h-3" />
                        검수 승인
                      </span>
                    )}
                    <p className="text-base font-bold text-gray-900 mt-1">{formatWon(order.logipickAmount)}</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
                </div>
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
