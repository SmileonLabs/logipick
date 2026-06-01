import { useState } from "react";
import { useListOrders, getListOrdersQueryKey, ListOrdersStatus } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowRight, Package } from "lucide-react";

const STATUSES: { value: ListOrdersStatus | undefined; label: string }[] = [
  { value: undefined, label: "전체" },
  { value: "PENDING", label: "승인대기" },
  { value: "PURCHASING", label: "구매중" },
  { value: "SHIPPING", label: "배송중" },
  { value: "COMPLETED", label: "완료" },
  { value: "CANCELLED", label: "취소" },
];

const STATUS_VARIANT: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  PURCHASING: "bg-blue-100 text-blue-800",
  SHIPPING: "bg-indigo-100 text-indigo-800",
  COMPLETED: "bg-green-100 text-green-800",
  CANCELLED: "bg-gray-100 text-gray-600",
};

function formatWon(n: number) {
  return `₩${n.toLocaleString("ko-KR")}`;
}

export default function OrdersPage() {
  const [activeStatus, setActiveStatus] = useState<ListOrdersStatus | undefined>(undefined);

  const params = activeStatus ? { status: activeStatus } : {};
  const { data: orders, isLoading } = useListOrders(params, {
    query: { queryKey: getListOrdersQueryKey(params) },
  });

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">주문 관리</h1>
        <p className="text-muted-foreground text-sm mt-1">신청한 주문의 현황을 확인하세요</p>
      </div>

      {/* Status tabs */}
      <div className="flex gap-1 mb-6 bg-muted p-1 rounded-lg w-fit flex-wrap">
        {STATUSES.map(({ value, label }) => (
          <button
            key={label}
            data-testid={`tab-status-${label}`}
            onClick={() => setActiveStatus(value as ListOrdersStatus | undefined)}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              activeStatus === value
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Order table */}
      <div className="rounded-xl border border-border bg-card overflow-hidden">
        <div className="hidden md:grid grid-cols-12 px-6 py-3 bg-muted/50 text-xs font-medium text-muted-foreground border-b border-border">
          <div className="col-span-3">주문번호</div>
          <div className="col-span-2">신청일</div>
          <div className="col-span-3">신청자</div>
          <div className="col-span-2 text-right">청구금액</div>
          <div className="col-span-2 text-right">상태</div>
        </div>

        <div className="divide-y divide-border">
          {isLoading
            ? Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="px-6 py-4 flex items-center gap-4">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-4 w-28 ml-auto" />
                  <Skeleton className="h-6 w-16 rounded-full" />
                </div>
              ))
            : orders?.length === 0 ? (
                <div className="py-20 text-center">
                  <Package className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
                  <p className="text-sm text-muted-foreground">해당 상태의 주문이 없습니다</p>
                </div>
              ) : (
                orders?.map((order) => (
                  <Link href={`/orders/${order.id}`} key={order.id}>
                    <a
                      data-testid={`row-order-${order.id}`}
                      className="grid grid-cols-12 px-6 py-4 hover:bg-muted/40 transition-colors items-center"
                    >
                      <div className="col-span-3">
                        <p className="text-sm font-medium text-foreground">{order.orderNumber}</p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-sm text-muted-foreground">
                          {new Date(order.createdAt).toLocaleDateString("ko-KR")}
                        </p>
                      </div>
                      <div className="col-span-3">
                        <p className="text-sm text-muted-foreground">{order.user?.name ?? "-"}</p>
                      </div>
                      <div className="col-span-2 text-right">
                        <p className="text-sm font-medium text-foreground">{formatWon(order.logipickAmount)}</p>
                        <p className="text-xs text-muted-foreground">(VAT 별도)</p>
                      </div>
                      <div className="col-span-2 flex items-center justify-end gap-2">
                        <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_VARIANT[order.status]}`}>
                          {STATUSES.find((s) => s.value === order.status)?.label ?? order.status}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                      </div>
                    </a>
                  </Link>
                ))
              )}
        </div>
      </div>
    </div>
  );
}
