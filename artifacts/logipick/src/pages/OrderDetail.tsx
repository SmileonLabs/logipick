import { useRoute, Link } from "wouter";
import {
  useGetOrder,
  useUpdateOrderStatus,
  useReviewOrder,
  useGetMe,
  getGetMeQueryKey,
  getGetOrderQueryKey,
  getListOrdersQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, ExternalLink, CheckCircle, Clock, Truck, ShoppingBag, XCircle, AlertTriangle, ShieldCheck } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const STATUS_STEPS = [
  { value: "PENDING",    label: "승인대기", icon: Clock },
  { value: "PURCHASING", label: "구매중",   icon: ShoppingBag },
  { value: "SHIPPING",   label: "배송중",   icon: Truck },
  { value: "COMPLETED",  label: "완료",     icon: CheckCircle },
];

const STATUS_COLOR: Record<string, { text: string; bg: string }> = {
  PENDING:    { text: "text-amber-700",  bg: "bg-amber-50" },
  PURCHASING: { text: "text-blue-700",   bg: "bg-blue-50" },
  SHIPPING:   { text: "text-indigo-700", bg: "bg-indigo-50" },
  COMPLETED:  { text: "text-green-700",  bg: "bg-green-50" },
  CANCELLED:  { text: "text-gray-500",   bg: "bg-gray-100" },
};

function formatWon(n: number) {
  return `${n.toLocaleString("ko-KR")}원`;
}

export default function OrderDetailPage() {
  const [, params] = useRoute("/orders/:id");
  const id = parseInt(params?.id ?? "0");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: order, isLoading } = useGetOrder(id, {
    query: { queryKey: getGetOrderQueryKey(id), enabled: !!id },
  });
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  const updateStatus = useUpdateOrderStatus();
  const reviewOrder = useReviewOrder();

  const canReview = me?.role === "ADMIN" || me?.role === "SUPER_ADMIN";

  function invalidateOrder() {
    queryClient.invalidateQueries({ queryKey: getGetOrderQueryKey(id) });
    queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
  }

  function handleCancel() {
    if (!window.confirm("주문을 취소하시겠습니까?")) return;
    updateStatus.mutate(
      { id, data: { status: "CANCELLED" } },
      {
        onSuccess: () => {
          invalidateOrder();
          toast({ title: "주문이 취소되었습니다", description: "여신 한도가 복원되었습니다." });
        },
      }
    );
  }

  function handleReview(decision: "APPROVE" | "REJECT") {
    const msg =
      decision === "APPROVE"
        ? "이 주문을 정상 지출로 승인하시겠습니까? 승인 후 구매가 진행됩니다."
        : "이 주문을 반려하시겠습니까? 주문이 취소되고 여신 한도가 복원됩니다.";
    if (!window.confirm(msg)) return;
    reviewOrder.mutate(
      { id, data: { decision } },
      {
        onSuccess: () => {
          invalidateOrder();
          toast({
            title: decision === "APPROVE" ? "검수 승인되었습니다" : "주문이 반려되었습니다",
            description:
              decision === "APPROVE"
                ? "정상 지출로 처리되어 구매가 진행됩니다."
                : "주문이 취소되고 여신 한도가 복원되었습니다.",
          });
        },
        onError: () => {
          toast({ title: "검수 처리에 실패했습니다", variant: "destructive" });
        },
      }
    );
  }

  const isCancelled = order?.status === "CANCELLED";
  const currentStep = STATUS_STEPS.findIndex((s) => s.value === order?.status);
  const sc = order ? (STATUS_COLOR[order.status] ?? STATUS_COLOR.CANCELLED) : { text: "", bg: "" };

  return (
    <div className="bg-gray-50 min-h-full">
      {/* Top nav */}
      <div className="bg-white border-b border-gray-100 px-4 py-3 flex items-center gap-3">
        <Link href="/orders" className="p-1 -ml-1 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="font-bold text-gray-900">주문 상세</h1>
      </div>

      {isLoading ? (
        <div className="p-4 space-y-3">
          <Skeleton className="h-28 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-48 w-full rounded-2xl" />
        </div>
      ) : !order ? (
        <div className="text-center py-20 px-4">
          <p className="text-gray-400 text-sm mb-4">주문을 찾을 수 없습니다</p>
          <Link href="/orders" className="inline-flex items-center gap-1.5 text-sm text-primary font-medium">
            <ArrowLeft className="w-4 h-4" /> 주문 목록으로
          </Link>
        </div>
      ) : (
        <div className="px-4 sm:px-6 py-4 max-w-2xl mx-auto space-y-3">
          {/* Order info card */}
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <div className={`px-4 py-3 ${sc.bg} flex items-center justify-between`}>
              <span className={`text-sm font-bold ${sc.text}`}>
                {isCancelled ? "취소된 주문" : (STATUS_STEPS.find((s) => s.value === order.status)?.label ?? order.status)}
              </span>
              <span className="text-xs text-gray-500">
                {new Date(order.createdAt).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}
              </span>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs text-gray-400 font-mono mb-0.5" data-testid="text-order-number">{order.orderNumber}</p>
              <p className="text-sm text-gray-600">{order.user?.name}</p>
            </div>
          </div>

          {/* 이상 지출 검수 배너 */}
          {order.reviewStatus === "FLAGGED" && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4" data-testid="banner-flagged">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-rose-700">이상 지출로 보류된 주문입니다</p>
                  <p className="text-xs text-rose-600/90 mt-0.5">
                    AI가 사내 소모품으로 보기 어려운 항목을 감지했습니다. 구매팀장 검수 승인 전까지 구매가 진행되지 않습니다.
                  </p>
                  {order.flagReason && (
                    <p className="text-xs text-rose-700 mt-2 whitespace-pre-line bg-white/60 rounded-lg px-3 py-2">
                      {order.flagReason}
                    </p>
                  )}
                </div>
              </div>
              {canReview && (
                <div className="flex gap-2 mt-3">
                  <button
                    data-testid="button-review-approve"
                    onClick={() => handleReview("APPROVE")}
                    disabled={reviewOrder.isPending}
                    className="flex-1 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-emerald-700 active:scale-[0.99] transition-all disabled:opacity-50"
                  >
                    <ShieldCheck className="w-4 h-4" /> 승인
                  </button>
                  <button
                    data-testid="button-review-reject"
                    onClick={() => handleReview("REJECT")}
                    disabled={reviewOrder.isPending}
                    className="flex-1 py-2.5 rounded-xl border border-rose-300 text-rose-600 text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-rose-100 active:scale-[0.99] transition-all disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4" /> 반려
                  </button>
                </div>
              )}
              {!canReview && (
                <p className="text-[11px] text-rose-500/80 mt-3">구매팀장(관리자)만 검수할 수 있습니다.</p>
              )}
            </div>
          )}

          {order.reviewStatus === "APPROVED" && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 flex items-start gap-2.5" data-testid="banner-approved">
              <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-emerald-700">검수 승인된 주문입니다</p>
                <p className="text-xs text-emerald-600/90 mt-0.5">
                  이상 지출로 감지되었으나 구매팀장 검수를 거쳐 정상 지출로 승인되었습니다.
                </p>
                {order.flagReason && (
                  <p className="text-xs text-emerald-700/80 mt-2 whitespace-pre-line bg-white/60 rounded-lg px-3 py-2">
                    {order.flagReason}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Progress tracker */}
          {!isCancelled && (
            <div className="bg-white rounded-2xl shadow-sm px-4 py-4">
              <p className="text-sm font-semibold text-gray-800 mb-4">배송 현황</p>
              <div className="flex items-center">
                {STATUS_STEPS.map((step, idx) => {
                  const isComplete = idx <= currentStep;
                  const isCurrent = idx === currentStep;
                  const Icon = step.icon;
                  return (
                    <div key={step.value} className="flex items-center flex-1 last:flex-none">
                      <div className="flex flex-col items-center gap-1">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                          isComplete ? "bg-primary text-primary-foreground" : "bg-gray-100 text-gray-400"
                        } ${isCurrent ? "ring-2 ring-primary/30 ring-offset-1" : ""}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className={`text-[10px] font-medium text-center leading-tight ${
                          isComplete ? "text-primary" : "text-gray-400"
                        }`}>{step.label}</span>
                      </div>
                      {idx < STATUS_STEPS.length - 1 && (
                        <div className={`flex-1 h-0.5 mx-1 mb-5 ${idx < currentStep ? "bg-primary" : "bg-gray-100"}`} />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Items */}
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-50">
              <p className="text-sm font-semibold text-gray-800">주문 상품 ({order.items?.length ?? 0}개)</p>
            </div>
            <div className="divide-y divide-gray-50">
              {order.items?.map((item) => (
                <div key={item.id} data-testid={`card-item-${item.id}`} className="p-4 flex gap-3">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.productName}
                      className="w-16 h-16 rounded-xl object-cover shrink-0 bg-gray-100"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-gray-100 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                        item.source === "COUPANG" ? "bg-orange-100 text-orange-600" : "bg-green-100 text-green-600"
                      }`}>
                        {item.source === "COUPANG" ? "쿠팡" : "네이버"}
                      </span>
                      <a href={item.originalUrl} target="_blank" rel="noopener noreferrer"
                        className="text-gray-400 hover:text-gray-600">
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <a href={item.originalUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-gray-900 line-clamp-2 hover:text-[#03C75A] transition-colors">{item.productName}</a>
                    {item.optionInfo && (
                      <p className="text-xs text-gray-400 mt-0.5">{item.optionInfo}</p>
                    )}
                    <div className="flex items-center justify-between mt-2">
                      <p className="text-xs text-gray-400">수량 {item.quantity}개</p>
                      <div className="text-right">
                        <p className="text-xs text-gray-300 line-through">{formatWon(item.originalPrice * item.quantity)}</p>
                        <p className="text-sm font-bold text-gray-900">{formatWon(item.logipickPrice * item.quantity)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Payment summary */}
          <div className="bg-white rounded-2xl shadow-sm px-4 py-4">
            <p className="text-sm font-semibold text-gray-800 mb-3">결제 정보</p>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">상품 금액</span>
                <span className="text-gray-800">{formatWon(order.totalAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">로지픽 수수료 (5%)</span>
                <span className="text-gray-800">{formatWon(order.logipickAmount - order.totalAmount)}</span>
              </div>
              <div className="border-t border-gray-100 pt-2.5 flex justify-between">
                <span className="font-semibold text-gray-900">청구 금액</span>
                <span className="font-bold text-primary text-base" data-testid="text-logipick-total">
                  {formatWon(order.logipickAmount)}
                </span>
              </div>
              <p className="text-xs text-gray-400 text-right">VAT 별도</p>
            </div>
          </div>

          {/* Cancel button */}
          {!isCancelled && order.status === "PENDING" && (
            <button
              data-testid="button-cancel-order"
              onClick={handleCancel}
              disabled={updateStatus.isPending}
              className="w-full py-3 rounded-2xl border border-red-200 text-red-500 text-sm font-medium flex items-center justify-center gap-2 hover:bg-red-50 active:bg-red-100 transition-colors disabled:opacity-50"
            >
              <XCircle className="w-4 h-4" />
              주문 취소
            </button>
          )}
        </div>
      )}
    </div>
  );
}
