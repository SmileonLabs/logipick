import { useGetAdminOrder, useUpdateAdminOrderStatus, getGetAdminOrderQueryKey, getGetAdminStatsQueryKey, getListAdminOrdersQueryKey } from "@workspace/api-client-react";
import { useRoute, Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ArrowLeft, Building2, User, Check, X, AlertTriangle, ShieldCheck } from "lucide-react";

const FLOW = ["PENDING", "PURCHASING", "SHIPPING", "COMPLETED"] as const;
const STATUS_LABEL: Record<string, string> = {
  PENDING: "승인대기",
  PURCHASING: "구매중",
  SHIPPING: "배송중",
  COMPLETED: "완료",
  CANCELLED: "취소",
};
const NEXT_ACTION: Record<string, { next: string; label: string }> = {
  PENDING: { next: "PURCHASING", label: "구매 시작 (승인)" },
  PURCHASING: { next: "SHIPPING", label: "배송 시작" },
  SHIPPING: { next: "COMPLETED", label: "배송 완료 처리" },
};

function formatKRW(n: number) {
  return `${n.toLocaleString("ko-KR")}원`;
}
function formatDateTime(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export default function AdminOrderDetail() {
  const [, params] = useRoute("/admin/orders/:id");
  const id = Number(params?.id);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: order, isLoading } = useGetAdminOrder(id, {
    query: { enabled: !Number.isNaN(id), queryKey: getGetAdminOrderQueryKey(id) },
  });
  const updateStatus = useUpdateAdminOrderStatus();

  function changeStatus(next: string, confirmMsg: string) {
    if (!window.confirm(confirmMsg)) return;
    updateStatus.mutate(
      { id, data: { status: next as any } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetAdminOrderQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getGetAdminStatsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListAdminOrdersQueryKey(), exact: false });
          toast({ title: "상태가 변경되었습니다", description: `→ ${STATUS_LABEL[next]}` });
        },
        onError: () => toast({ title: "상태 변경 실패", variant: "destructive" }),
      }
    );
  }

  if (isLoading || !order) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const isCancelled = order.status === "CANCELLED";
  const isCompleted = order.status === "COMPLETED";
  const isFlagged = order.reviewStatus === "FLAGGED";
  const action = NEXT_ACTION[order.status];
  const currentIdx = FLOW.indexOf(order.status as (typeof FLOW)[number]);

  return (
    <div className="min-h-full bg-gray-50 pb-8">
      <div className="bg-white px-4 md:px-8 py-3 border-b border-gray-100 sticky top-0 z-10 flex items-center gap-3">
        <Link href="/admin/orders" data-testid="link-back" className="p-1.5 -ml-1.5 rounded-md text-gray-500 hover:bg-gray-100">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="min-w-0">
          <p className="font-bold text-gray-900 text-sm truncate">{order.orderNumber}</p>
          <p className="text-xs text-gray-400">{formatDateTime(order.createdAt)}</p>
        </div>
      </div>

      <div className="px-4 md:px-8 py-4 max-w-3xl space-y-4">
        {/* Status tracker */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
          {isCancelled ? (
            <div className="flex items-center gap-2 text-rose-600">
              <X className="w-5 h-5" />
              <span className="font-semibold">취소된 주문</span>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              {FLOW.map((s, i) => (
                <div key={s} className="flex-1 flex flex-col items-center relative">
                  {i > 0 && (
                    <div className={`absolute top-3 right-1/2 w-full h-0.5 ${i <= currentIdx ? "bg-primary" : "bg-gray-200"}`} />
                  )}
                  <div
                    className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center ${
                      i <= currentIdx ? "bg-primary text-primary-foreground" : "bg-gray-200 text-gray-400"
                    }`}
                  >
                    {i < currentIdx ? <Check className="w-3.5 h-3.5" /> : <span className="text-[10px] font-bold">{i + 1}</span>}
                  </div>
                  <span className={`text-[11px] mt-1.5 ${i <= currentIdx ? "text-primary font-medium" : "text-gray-400"}`}>
                    {STATUS_LABEL[s]}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 이상 지출 검수 상태 */}
        {isFlagged && (
          <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4" data-testid="banner-flagged">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-rose-700">이상 지출로 보류된 주문</p>
                <p className="text-xs text-rose-600/90 mt-0.5">
                  고객사 구매팀장의 검수 승인 전까지 구매를 진행할 수 없습니다.
                </p>
                {order.flagReason && (
                  <p className="text-xs text-rose-700 mt-2 whitespace-pre-line bg-white/60 rounded-lg px-3 py-2">
                    {order.flagReason}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
        {order.reviewStatus === "APPROVED" && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 flex items-start gap-2.5" data-testid="banner-approved">
            <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-emerald-700">검수 승인된 주문</p>
              <p className="text-xs text-emerald-600/90 mt-0.5">고객사 구매팀장이 정상 지출로 승인했습니다.</p>
            </div>
          </div>
        )}

        {/* Action buttons */}
        {!isCancelled && !isCompleted && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 space-y-2.5">
            {action && !isFlagged && (
              <button
                data-testid="button-advance"
                onClick={() => changeStatus(action.next, `${action.label} 하시겠습니까?`)}
                disabled={updateStatus.isPending}
                className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-semibold text-sm active:scale-[0.99] transition-transform disabled:opacity-60"
              >
                {updateStatus.isPending ? "처리 중..." : action.label}
              </button>
            )}
            {action && isFlagged && (
              <p className="text-xs text-rose-500 text-center py-2">검수 승인 후 진행할 수 있습니다</p>
            )}
            <button
              data-testid="button-cancel"
              onClick={() => changeStatus("CANCELLED", "주문을 취소하시겠습니까? 여신 한도가 복원됩니다.")}
              disabled={updateStatus.isPending}
              className="w-full py-3 rounded-xl border border-rose-200 text-rose-600 font-medium text-sm active:scale-[0.99] transition-transform disabled:opacity-60"
            >
              주문 취소 (여신 복원)
            </button>
          </div>
        )}

        {/* Company & user */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Building2 className="w-4.5 h-4.5 text-primary" />
            </div>
            <div className="min-w-0">
              <p className="font-semibold text-gray-900 text-sm">{order.companyDetail?.name ?? order.company?.name ?? "-"}</p>
              {order.companyDetail && (
                <p className="text-xs text-gray-400">
                  사업자 {order.companyDetail.businessNumber} · 잔여여신 {formatKRW(order.companyDetail.availableCredit)}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3 pt-3 border-t border-gray-100">
            <div className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
              <User className="w-4.5 h-4.5 text-gray-500" />
            </div>
            <div className="min-w-0">
              <p className="font-medium text-gray-900 text-sm">{order.user?.name ?? "-"}</p>
              <p className="text-xs text-gray-400">{order.user?.email ?? ""}</p>
            </div>
          </div>
        </div>

        {/* Items */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100">
            <h2 className="text-sm font-semibold text-gray-900">주문 상품 {order.items.length}건</h2>
          </div>
          <div className="divide-y divide-gray-100">
            {order.items.map((item) => (
              <div key={item.id} className="flex gap-3 p-4">
                {item.imageUrl ? (
                  <img src={item.imageUrl} alt={item.productName} className="w-16 h-16 rounded-xl object-cover bg-gray-100 shrink-0" />
                ) : (
                  <div className="w-16 h-16 rounded-xl bg-gray-100 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <span className="inline-block text-[10px] font-semibold text-gray-500 bg-gray-100 rounded px-1.5 py-0.5 mb-1">
                    {item.source}
                  </span>
                  <p className="text-sm text-gray-900 line-clamp-2">{item.productName}</p>
                  {item.optionInfo && <p className="text-xs text-gray-400 mt-0.5">{item.optionInfo}</p>}
                  <p className="text-xs text-gray-500 mt-1">
                    {formatKRW(item.logipickPrice)} × {item.quantity}개
                  </p>
                  {item.sourcedCost != null ? (
                    <div className="mt-2 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5" data-testid={`item-sourced-${item.id}`}>
                      <p className="text-[11px] text-emerald-700 line-clamp-1">
                        소싱 공급처: {item.sourcedTitle}
                        {item.sourcedMall ? ` · ${item.sourcedMall}` : ""}
                      </p>
                      <div className="flex items-center gap-x-3 flex-wrap text-[11px] mt-0.5">
                        <span className="text-emerald-700 font-medium">소싱 원가 {formatKRW(item.sourcedCost)}</span>
                        <span className={item.originalPrice - item.sourcedCost > 0 ? "text-emerald-700" : "text-rose-600"}>
                          {item.originalPrice - item.sourcedCost > 0 ? "절감 " : "역마진 "}
                          {formatKRW(Math.abs(item.originalPrice - item.sourcedCost))}/개
                        </span>
                        <span className="text-gray-700 font-medium">
                          실마진 {formatKRW(item.logipickPrice - item.sourcedCost)}/개
                        </span>
                        {item.sourcedUrl && (
                          <a
                            href={item.sourcedUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-700 underline"
                          >
                            공급처 보기
                          </a>
                        )}
                      </div>
                    </div>
                  ) : (
                    order.status === "PENDING" && (
                      <Link
                        href="/admin/sourcing"
                        className="inline-block mt-1.5 text-[11px] text-primary hover:underline"
                        data-testid={`link-source-${item.id}`}
                      >
                        소싱하기 →
                      </Link>
                    )
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="px-5 py-4 border-t border-gray-100 space-y-1.5">
            <div className="flex justify-between text-xs text-gray-500">
              <span>상품 원가 합계</span>
              <span>{formatKRW(order.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-gray-900">
              <span>로지픽 결제금액</span>
              <span>{formatKRW(order.logipickAmount)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
