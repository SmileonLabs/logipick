import {
  useGetAgentProposals,
  getGetAgentProposalsQueryKey,
  useRunAgent,
  useApproveAgentProposal,
  useDismissAgentProposal,
  getGetMeQueryKey,
  type AgentProposal,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import {
  Bot,
  Sparkles,
  AlertTriangle,
  Clock,
  RefreshCw,
  Loader2,
  CheckCircle2,
  XCircle,
  Package,
  CalendarClock,
  Repeat,
} from "lucide-react";

function formatWon(amount: number) {
  return `${Math.round(amount).toLocaleString("ko-KR")}원`;
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
}

const URGENCY_META: Record<string, { label: string; badge: string; Icon: typeof AlertTriangle }> = {
  OVERDUE: { label: "소진 임박", badge: "bg-red-100 text-red-700", Icon: AlertTriangle },
  DUE_SOON: { label: "곧 소진", badge: "bg-amber-100 text-amber-700", Icon: Clock },
};

export default function AgentProcurement() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: proposals, isLoading } = useGetAgentProposals({
    query: { queryKey: getGetAgentProposalsQueryKey() },
  });
  const runAgent = useRunAgent();
  const approve = useApproveAgentProposal();
  const dismiss = useDismissAgentProposal();

  const pending = (proposals ?? []).filter((p) => p.status === "PROPOSED");
  const decided = (proposals ?? []).filter((p) => p.status !== "PROPOSED");

  function refresh() {
    queryClient.invalidateQueries({ queryKey: getGetAgentProposalsQueryKey() });
  }

  function handleRun() {
    runAgent.mutate(undefined, {
      onSuccess: (result) => {
        refresh();
        if (result.created.length > 0) {
          toast({ title: `재주문 제안 ${result.created.length}건이 도착했습니다` });
        } else if (result.candidatesFound > 0) {
          toast({ title: "이미 대기 중인 제안이 최신 상태입니다" });
        } else {
          toast({ title: "지금 재주문이 필요한 상품이 없습니다" });
        }
      },
      onError: () => toast({ title: "점검에 실패했습니다", variant: "destructive" }),
    });
  }

  function handleApprove(p: AgentProposal) {
    approve.mutate(
      { id: p.id },
      {
        onSuccess: () => {
          refresh();
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
          toast({ title: `${p.productName} 발주가 완료되었습니다` });
        },
        onError: () =>
          toast({
            title: "발주에 실패했습니다",
            description: "여신 한도를 확인해 주세요.",
            variant: "destructive",
          }),
      }
    );
  }

  function handleDismiss(p: AgentProposal) {
    dismiss.mutate(
      { id: p.id },
      {
        onSuccess: () => {
          refresh();
          toast({ title: "제안을 반려했습니다" });
        },
        onError: () => toast({ title: "반려에 실패했습니다", variant: "destructive" }),
      }
    );
  }

  const busyId = approve.isPending
    ? approve.variables?.id
    : dismiss.isPending
    ? dismiss.variables?.id
    : undefined;

  return (
    <div className="bg-gray-50 min-h-full">
      {/* Header */}
      <div className="bg-primary px-4 sm:px-6 pt-6 pb-10">
        <div className="flex items-center gap-2 text-primary-foreground/70 text-xs mb-1">
          <Bot className="w-4 h-4" />
          AI 구매 사원 · 자율 재주문
        </div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-white">재주문 결의서</h1>
            <p className="text-primary-foreground/70 text-sm mt-1 max-w-xl">
              과거 구매 주기를 분석해 곧 소진될 소모품의 재주문을 제안합니다. 승인하시면 기존 여신·마진
              규칙으로 즉시 발주됩니다. (자동 발주 없음)
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={handleRun}
            disabled={runAgent.isPending}
            data-testid="button-run-agent"
            className="shrink-0"
          >
            {runAgent.isPending ? (
              <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 mr-1.5" />
            )}
            지금 점검
          </Button>
        </div>
      </div>

      <div className="-mt-5 px-4 sm:px-6 space-y-3 pb-8 max-w-2xl mx-auto">
        {isLoading ? (
          Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl shadow-sm p-5">
              <Skeleton className="h-5 w-40 mb-3" />
              <Skeleton className="h-4 w-full mb-2" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))
        ) : pending.length > 0 ? (
          pending.map((p) => {
            const urgency = (p.meta?.urgency && URGENCY_META[p.meta.urgency]) || URGENCY_META.DUE_SOON;
            const busy = busyId === p.id;
            return (
              <div
                key={p.id}
                data-testid={`card-proposal-${p.id}`}
                className="bg-white rounded-2xl shadow-sm p-5 border-l-4 border-l-primary"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${urgency.badge}`}
                      >
                        <urgency.Icon className="w-3 h-3" />
                        {urgency.label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                        <Repeat className="w-3 h-3" />
                        {p.source === "COUPANG" ? "쿠팡" : "네이버"}
                      </span>
                    </div>
                    <h2 className="text-base font-bold text-gray-900 mt-1.5 truncate">{p.productName}</h2>
                  </div>
                </div>

                {/* AI reasoning */}
                <div className="mt-3 flex gap-2 rounded-xl bg-primary/5 px-3 py-2.5">
                  <Sparkles className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <p
                    className="text-sm text-gray-700 leading-relaxed"
                    data-testid={`text-reasoning-${p.id}`}
                  >
                    {p.reasoning}
                  </p>
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
                  <Metric label="추천 수량" value={`${p.quantity}개`} Icon={Package} />
                  <Metric
                    label="구매 주기"
                    value={p.meta ? `약 ${p.meta.cadenceDays}일` : "—"}
                    Icon={Repeat}
                  />
                  <Metric
                    label="소진 예상"
                    value={p.meta ? formatDate(p.meta.predictedRunoutAt) : "—"}
                    Icon={CalendarClock}
                  />
                  <Metric label="예상 결제액" value={formatWon(p.estimatedTotal)} />
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-2 mt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDismiss(p)}
                    disabled={busy}
                    data-testid={`button-dismiss-${p.id}`}
                  >
                    {busy && dismiss.isPending ? (
                      <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    ) : (
                      <XCircle className="w-4 h-4 mr-1.5" />
                    )}
                    반려
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleApprove(p)}
                    disabled={busy}
                    data-testid={`button-approve-${p.id}`}
                  >
                    {busy && approve.isPending ? (
                      <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 mr-1.5" />
                    )}
                    승인하고 발주
                  </Button>
                </div>
              </div>
            );
          })
        ) : (
          <div className="bg-white rounded-2xl shadow-sm py-16 text-center">
            <Bot className="w-10 h-10 mx-auto mb-3 text-gray-300" />
            <p className="text-sm text-gray-500 font-medium">대기 중인 재주문 제안이 없습니다</p>
            <p className="text-xs text-gray-400 mt-1">
              「지금 점검」을 눌러 재주문이 필요한 소모품을 분석하세요.
            </p>
          </div>
        )}

        {/* Decided history */}
        {decided.length > 0 && (
          <div className="pt-2">
            <h3 className="text-xs font-semibold text-gray-400 px-1 mb-2">처리된 제안</h3>
            <div className="space-y-2">
              {decided.map((p) => (
                <div
                  key={p.id}
                  data-testid={`card-decided-${p.id}`}
                  className="bg-white rounded-xl shadow-sm px-4 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-gray-800 truncate">{p.productName}</p>
                    <p className="text-[11px] text-gray-400">
                      {p.quantity}개 · {formatWon(p.estimatedTotal)}
                    </p>
                  </div>
                  {p.status === "APPROVED" ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-green-100 text-green-700 shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      발주됨
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 shrink-0">
                      <XCircle className="w-3 h-3" />
                      반려됨
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Metric({ label, value, Icon }: { label: string; value: string; Icon?: typeof CalendarClock }) {
  return (
    <div className="bg-gray-50 rounded-xl px-3 py-2.5">
      <p className="text-[11px] text-gray-500 flex items-center gap-1">
        {Icon && <Icon className="w-3 h-3" />}
        {label}
      </p>
      <p className="text-sm font-bold text-gray-900 mt-0.5">{value}</p>
    </div>
  );
}
