import {
  useListAdminOrders,
  useListAdminCompanies,
  useReviewAdminOrder,
  getListAdminCompaniesQueryKey,
  getListAdminOrdersQueryKey,
  getGetAdminStatsQueryKey,
  type ListAdminOrdersParams,
  type ListAdminOrdersStatus,
} from "@workspace/api-client-react";
import { Link, useSearch, useLocation } from "wouter";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ChevronRight, Package, AlertTriangle, CheckCircle, XCircle } from "lucide-react";

const STATUS_META: Record<string, { label: string; dot: string; text: string }> = {
  PENDING: { label: "승인대기", dot: "bg-amber-500", text: "text-amber-600" },
  PURCHASING: { label: "구매중", dot: "bg-blue-500", text: "text-blue-600" },
  SHIPPING: { label: "배송중", dot: "bg-violet-500", text: "text-violet-600" },
  COMPLETED: { label: "완료", dot: "bg-emerald-500", text: "text-emerald-600" },
  CANCELLED: { label: "취소", dot: "bg-rose-500", text: "text-rose-600" },
};

const FILTERS = [
  { value: "", label: "전체" },
  { value: "FLAGGED", label: "검수 대기", review: true },
  { value: "PENDING", label: "승인대기" },
  { value: "PURCHASING", label: "구매중" },
  { value: "SHIPPING", label: "배송중" },
  { value: "COMPLETED", label: "완료" },
  { value: "CANCELLED", label: "취소" },
];

function formatKRW(n: number) {
  return `${n.toLocaleString("ko-KR")}원`;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;
}

interface InlineReviewActionsProps {
  orderId: number;
  queryParams: ListAdminOrdersParams;
}

function InlineReviewActions({ orderId, queryParams }: InlineReviewActionsProps) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { mutate, isPending } = useReviewAdminOrder();
  const [pendingDecision, setPendingDecision] = useState<"APPROVE" | "REJECT" | null>(null);
  const [confirmingReject, setConfirmingReject] = useState(false);

  function submitReview(decision: "APPROVE" | "REJECT") {
    setPendingDecision(decision);
    setConfirmingReject(false);
    mutate(
      { id: orderId, data: { decision } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAdminOrdersQueryKey(queryParams) });
          queryClient.invalidateQueries({ queryKey: getGetAdminStatsQueryKey() });
          if (decision === "APPROVE") {
            toast({ title: "주문이 승인되었습니다", description: "이상 지출 보류가 해제되어 진행 가능합니다." });
          } else {
            toast({ title: "주문이 거절되었습니다", description: "주문이 취소되고 여신 한도가 복원되었습니다." });
          }
        },
        onError: () => {
          toast({ title: "검수 처리에 실패했습니다", variant: "destructive" });
        },
        onSettled: () => {
          setPendingDecision(null);
        },
      }
    );
  }

  function handleClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
  }

  if (confirmingReject) {
    return (
      <div
        className="px-4 pb-3 pt-2 border-t border-rose-100 bg-rose-50/60"
        onClick={handleClick}
      >
        <p className="text-[11px] text-rose-700 font-medium mb-2">
          거절하면 주문이 즉시 취소되고 여신이 복원됩니다. 계속할까요?
        </p>
        <div className="flex gap-2">
          <button
            data-testid={`reject-confirm-${orderId}`}
            disabled={isPending}
            onClick={() => submitReview("REJECT")}
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-rose-500 text-white text-xs font-semibold hover:bg-rose-600 active:bg-rose-700 disabled:opacity-50 transition-colors"
          >
            {isPending && pendingDecision === "REJECT" ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <XCircle className="w-3.5 h-3.5" />
            )}
            거절 확인
          </button>
          <button
            data-testid={`reject-cancel-${orderId}`}
            disabled={isPending}
            onClick={(e) => { handleClick(e); setConfirmingReject(false); }}
            className="flex-1 flex items-center justify-center py-1.5 rounded-lg bg-white text-gray-600 text-xs font-semibold border border-gray-200 hover:bg-gray-50 disabled:opacity-50 transition-colors"
          >
            취소
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="px-4 pb-3 pt-1 flex gap-2 border-t border-rose-50"
      onClick={handleClick}
    >
      <button
        data-testid={`approve-${orderId}`}
        disabled={isPending}
        onClick={(e) => { handleClick(e); submitReview("APPROVE"); }}
        className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 active:bg-emerald-200 disabled:opacity-50 transition-colors"
      >
        {isPending && pendingDecision === "APPROVE" ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <CheckCircle className="w-3.5 h-3.5" />
        )}
        승인
      </button>
      <button
        data-testid={`reject-${orderId}`}
        disabled={isPending}
        onClick={(e) => { handleClick(e); setConfirmingReject(true); }}
        className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 active:bg-rose-200 disabled:opacity-50 transition-colors"
      >
        <XCircle className="w-3.5 h-3.5" />
        거절
      </button>
    </div>
  );
}

export default function AdminOrders() {
  const search = useSearch();
  const [, navigate] = useLocation();
  const status = new URLSearchParams(search).get("status") ?? "";
  const review = new URLSearchParams(search).get("review") ?? "";
  const [companyId, setCompanyId] = useState<string>("");

  const queryParams: ListAdminOrdersParams = {
    status: status ? (status as ListAdminOrdersStatus) : undefined,
    review: review === "FLAGGED" ? "FLAGGED" : undefined,
    companyId: companyId ? Number(companyId) : undefined,
  };

  function applyFilter(f: (typeof FILTERS)[number]) {
    const sp = new URLSearchParams(search);
    sp.delete("status");
    sp.delete("review");
    if ("review" in f && f.review) sp.set("review", "FLAGGED");
    else if (f.value) sp.set("status", f.value);
    const qs = sp.toString();
    navigate(`/admin/orders${qs ? `?${qs}` : ""}`);
  }

  function isActive(f: (typeof FILTERS)[number]) {
    if ("review" in f && f.review) return review === "FLAGGED";
    return review === "" && status === f.value;
  }

  const { data: companies } = useListAdminCompanies({ query: { queryKey: getListAdminCompaniesQueryKey() } });
  const { data: orders, isLoading } = useListAdminOrders(queryParams);

  return (
    <div className="min-h-full bg-gray-50">
      <div className="bg-white px-4 md:px-8 pt-5 pb-3 border-b border-gray-100 sticky top-0 z-10">
        <h1 className="text-lg md:text-xl font-bold text-gray-900 mb-3">주문 처리</h1>
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1 pb-1">
          {FILTERS.map((f) => {
            const active = isActive(f);
            const isReview = "review" in f && f.review;
            return (
              <button
                key={f.value}
                data-testid={`filter-${f.value || "all"}`}
                onClick={() => applyFilter(f)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  active
                    ? isReview
                      ? "bg-rose-500 text-white"
                      : "bg-primary text-primary-foreground"
                    : isReview
                      ? "bg-rose-50 text-rose-600"
                      : "bg-gray-100 text-gray-600"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
        <div className="mt-2">
          <select
            data-testid="select-company"
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
            className="w-full md:w-64 text-sm rounded-lg border border-gray-200 px-3 py-2 bg-white text-gray-700"
          >
            <option value="">전체 회사</option>
            {companies
              ?.filter((c) => c.name !== "로지픽 운영팀")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </select>
        </div>
      </div>

      <div className="px-4 md:px-8 py-4 max-w-4xl space-y-3">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : !orders || orders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            {review === "FLAGGED" ? (
              <>
                <CheckCircle className="w-10 h-10 text-emerald-300 mb-3" />
                <p className="text-gray-700 text-sm font-medium">검수 대기 주문이 없습니다</p>
                <p className="text-gray-400 text-xs mt-1">모든 이상 지출 보류 주문이 처리되었습니다.</p>
              </>
            ) : (
              <>
                <Package className="w-10 h-10 text-gray-300 mb-3" />
                <p className="text-gray-500 text-sm">해당 조건의 주문이 없습니다</p>
              </>
            )}
          </div>
        ) : (
          orders.map((o) => {
            const meta = STATUS_META[o.status];
            // 인라인 검수 액션은 FLAGGED이면서 아직 취소되지 않은 주문에만 표시
            const canReview = o.reviewStatus === "FLAGGED" && o.status !== "CANCELLED";
            return (
              <Link
                key={o.id}
                href={`/admin/orders/${o.id}`}
                data-testid={`order-${o.id}`}
                className="block bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden active:scale-[0.99] transition-transform"
              >
                <div className="flex items-center gap-2 px-4 pt-3">
                  <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                  <span className={`text-xs font-semibold ${meta.text}`}>{meta.label}</span>
                  {o.reviewStatus === "FLAGGED" && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                      <AlertTriangle className="w-3 h-3" /> 이상 지출
                    </span>
                  )}
                  <span className="text-xs text-gray-400 ml-auto">{formatDate(o.createdAt)}</span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-gray-900 text-sm truncate">{o.company?.name ?? "-"}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {o.orderNumber} · {o.user?.name ?? "-"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-3">
                    <span className="font-bold text-gray-900 text-sm">{formatKRW(o.logipickAmount)}</span>
                    <ChevronRight className="w-4 h-4 text-gray-300" />
                  </div>
                </div>
                {canReview && o.flagReason && (
                  <div className="px-4 pb-2">
                    <p className="text-[11px] text-rose-500 bg-rose-50 rounded px-2 py-1 line-clamp-2">
                      {o.flagReason}
                    </p>
                  </div>
                )}
                {canReview && <InlineReviewActions orderId={o.id} queryParams={queryParams} />}
              </Link>
            );
          })
        )}
      </div>
    </div>
  );
}
