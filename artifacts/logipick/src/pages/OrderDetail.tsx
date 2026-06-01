import { useRoute, Link } from "wouter";
import { useGetOrder, useUpdateOrderStatus, getGetOrderQueryKey, getListOrdersQueryKey, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ArrowLeft, ExternalLink, CheckCircle, Clock, Truck, ShoppingBag, XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const STATUS_STEPS = [
  { value: "PENDING", label: "승인대기", icon: Clock },
  { value: "PURCHASING", label: "구매중", icon: ShoppingBag },
  { value: "SHIPPING", label: "배송중", icon: Truck },
  { value: "COMPLETED", label: "완료", icon: CheckCircle },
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

export default function OrderDetailPage() {
  const [, params] = useRoute("/orders/:id");
  const id = parseInt(params?.id ?? "0");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: order, isLoading } = useGetOrder(id, {
    query: { queryKey: getGetOrderQueryKey(id), enabled: !!id },
  });
  const updateStatus = useUpdateOrderStatus();

  function handleCancel() {
    if (!window.confirm("주문을 취소하시겠습니까?")) return;
    updateStatus.mutate(
      { id, data: { status: "CANCELLED" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetOrderQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          toast({ title: "주문이 취소되었습니다", description: "여신 한도가 복원되었습니다." });
        },
      }
    );
  }

  const isCancelled = order?.status === "CANCELLED";
  const currentStep = STATUS_STEPS.findIndex((s) => s.value === order?.status);

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-3xl mx-auto">
      <Link href="/orders">
        <a className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4 sm:mb-6 transition-colors w-fit">
          <ArrowLeft className="w-4 h-4" /> 주문 목록으로
        </a>
      </Link>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-7 w-56 sm:w-64" />
          <Skeleton className="h-28 sm:h-32 w-full rounded-xl" />
          <Skeleton className="h-40 sm:h-48 w-full rounded-xl" />
        </div>
      ) : !order ? (
        <div className="text-center py-20">
          <p className="text-muted-foreground">주문을 찾을 수 없습니다</p>
        </div>
      ) : (
        <>
          {/* Header */}
          <div className="flex items-start justify-between mb-4 sm:mb-6 gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <h1 className="text-lg sm:text-xl font-bold text-foreground font-mono" data-testid="text-order-number">
                  {order.orderNumber}
                </h1>
                {isCancelled ? (
                  <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-gray-100 text-gray-600">
                    취소됨
                  </span>
                ) : (
                  <span className={`text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_VARIANT[order.status]}`}>
                    {STATUS_STEPS.find((s) => s.value === order.status)?.label ?? order.status}
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {order.user?.name} · {new Date(order.createdAt).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}
              </p>
            </div>
            {!isCancelled && order.status === "PENDING" && (
              <Button
                data-testid="button-cancel-order"
                variant="outline"
                size="sm"
                className="text-destructive border-destructive/30 hover:bg-destructive/10 shrink-0"
                onClick={handleCancel}
                disabled={updateStatus.isPending}
              >
                <XCircle className="w-4 h-4 sm:mr-1.5" />
                <span className="hidden sm:inline">주문 취소</span>
              </Button>
            )}
          </div>

          {/* Progress tracker */}
          {!isCancelled && (
            <div className="rounded-xl border border-border bg-card p-4 sm:p-6 mb-3 sm:mb-4">
              <h2 className="font-semibold text-foreground mb-4 sm:mb-5 text-sm sm:text-base">배송 현황</h2>
              <div className="flex items-center">
                {STATUS_STEPS.map((step, idx) => {
                  const isComplete = idx <= currentStep;
                  const isCurrent = idx === currentStep;
                  const Icon = step.icon;
                  return (
                    <div key={step.value} className="flex items-center flex-1 last:flex-none">
                      <div className="flex flex-col items-center">
                        <div className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-colors ${
                          isComplete
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-muted-foreground"
                        } ${isCurrent ? "ring-2 ring-primary ring-offset-2" : ""}`}>
                          <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                        </div>
                        <span className={`text-[10px] sm:text-xs mt-1 sm:mt-1.5 font-medium text-center leading-tight ${isComplete ? "text-foreground" : "text-muted-foreground"}`}>
                          {step.label}
                        </span>
                      </div>
                      {idx < STATUS_STEPS.length - 1 && (
                        <div className={`flex-1 h-0.5 mx-1 sm:mx-2 -mt-4 sm:-mt-5 ${idx < currentStep ? "bg-primary" : "bg-border"}`} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Items */}
          <div className="rounded-xl border border-border bg-card mb-3 sm:mb-4">
            <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-border">
              <h2 className="font-semibold text-foreground text-sm sm:text-base">주문 상품 ({order.items?.length ?? 0}개)</h2>
            </div>
            <div className="divide-y divide-border">
              {order.items?.map((item) => (
                <div key={item.id} data-testid={`card-item-${item.id}`} className="p-3 sm:p-4 flex gap-3 sm:gap-4">
                  {item.imageUrl && (
                    <img
                      src={item.imageUrl}
                      alt={item.productName}
                      className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg object-cover shrink-0 bg-muted"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                          <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                            item.source === "COUPANG"
                              ? "bg-orange-100 text-orange-700"
                              : "bg-green-100 text-green-700"
                          }`}>
                            {item.source === "COUPANG" ? "쿠팡" : "네이버"}
                          </span>
                          <a
                            href={item.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-muted-foreground hover:text-foreground"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <p className="text-sm font-medium text-foreground line-clamp-2">{item.productName}</p>
                        {item.optionInfo && (
                          <p className="text-xs text-muted-foreground">{item.optionInfo}</p>
                        )}
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-semibold text-foreground">{formatWon(item.logipickPrice * item.quantity)}</p>
                        <p className="text-xs text-muted-foreground">수량: {item.quantity}개</p>
                        <p className="text-xs text-muted-foreground line-through">{formatWon(item.originalPrice * item.quantity)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Summary */}
          <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
            <h2 className="font-semibold text-foreground mb-3 sm:mb-4 text-sm sm:text-base">결제 요약</h2>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>상품 금액</span>
                <span>{formatWon(order.totalAmount)}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>로지픽 수수료 (5%)</span>
                <span>{formatWon(order.logipickAmount - order.totalAmount)}</span>
              </div>
              <div className="border-t border-border pt-2 flex justify-between font-semibold text-foreground">
                <span>청구 금액 (VAT 별도)</span>
                <span data-testid="text-logipick-total">{formatWon(order.logipickAmount)}</span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
