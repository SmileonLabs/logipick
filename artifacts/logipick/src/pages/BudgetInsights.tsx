import { useState } from "react";
import {
  useGetDepartmentInsights,
  getGetDepartmentInsightsQueryKey,
  useUpdateDepartmentBudget,
  type DepartmentInsight,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { PiggyBank, TrendingUp, AlertTriangle, CheckCircle2, Sparkles, Loader2, CalendarClock } from "lucide-react";

function formatWon(amount: number) {
  return `${Math.round(amount).toLocaleString("ko-KR")}원`;
}

const STATUS_META: Record<
  DepartmentInsight["status"],
  { label: string; badge: string; accent: string; Icon: typeof AlertTriangle }
> = {
  EXCEEDED: { label: "예산 초과", badge: "bg-red-100 text-red-700", accent: "border-l-red-500", Icon: AlertTriangle },
  AT_RISK: { label: "소진 위험", badge: "bg-amber-100 text-amber-700", accent: "border-l-amber-500", Icon: TrendingUp },
  NO_BUDGET: { label: "예산 미설정", badge: "bg-gray-200 text-gray-700", accent: "border-l-gray-400", Icon: PiggyBank },
  ON_TRACK: { label: "안정", badge: "bg-green-100 text-green-700", accent: "border-l-green-500", Icon: CheckCircle2 },
};

export default function BudgetInsights() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: insights, isLoading } = useGetDepartmentInsights({
    query: { queryKey: getGetDepartmentInsightsQueryKey() },
  });
  const updateBudget = useUpdateDepartmentBudget();

  const [editing, setEditing] = useState<DepartmentInsight | null>(null);
  const [amount, setAmount] = useState("");

  function openEdit(insight: DepartmentInsight) {
    setEditing(insight);
    setAmount(String(insight.recommendedLimit ?? insight.budgetAmount ?? ""));
  }

  function handleSave() {
    if (!editing) return;
    const value = Number(amount.replace(/[^0-9]/g, ""));
    if (!(value > 0)) {
      toast({ title: "예산 한도를 올바르게 입력하세요", variant: "destructive" });
      return;
    }
    updateBudget.mutate(
      { id: editing.departmentId, data: { amount: value } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetDepartmentInsightsQueryKey() });
          toast({ title: `${editing.departmentName} 예산 한도가 ${formatWon(value)}(으)로 조정되었습니다` });
          setEditing(null);
        },
        onError: () => {
          toast({ title: "예산 조정에 실패했습니다", variant: "destructive" });
        },
      }
    );
  }

  const period = insights?.[0]?.period;

  return (
    <div className="bg-gray-50 min-h-full">
      {/* Header */}
      <div className="bg-primary px-4 sm:px-6 pt-6 pb-10">
        <div className="flex items-center gap-2 text-primary-foreground/70 text-xs mb-1">
          <PiggyBank className="w-4 h-4" />
          부서 예산 · Burn Rate 분석
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-white">부서별 예산 소진 현황</h1>
        <p className="text-primary-foreground/70 text-sm mt-1">
          {period ? `${period} 기준 · ` : ""}현재 소비 속도로 예산 소진 시점을 예측하고 한도 조정을 제안합니다.
        </p>
      </div>

      <div className="-mt-5 px-4 sm:px-6 space-y-3 pb-8 max-w-2xl mx-auto">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-white rounded-2xl shadow-sm p-5">
              <Skeleton className="h-5 w-32 mb-3" />
              <Skeleton className="h-4 w-full mb-2" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))
        ) : insights && insights.length > 0 ? (
          insights.map((insight) => {
            const meta = STATUS_META[insight.status];
            const usedPct =
              insight.budgetAmount && insight.budgetAmount > 0
                ? Math.min(100, Math.round((insight.currentMonthSpend / insight.budgetAmount) * 100))
                : 0;
            return (
              <div
                key={insight.departmentId}
                data-testid={`card-department-${insight.departmentId}`}
                className={`bg-white rounded-2xl shadow-sm p-5 border-l-4 ${meta.accent}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-gray-900 truncate">{insight.departmentName}</h2>
                      <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${meta.badge}`}>
                        <meta.Icon className="w-3 h-3" />
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">
                      이번 달 소비 {formatWon(insight.currentMonthSpend)}
                      {insight.budgetAmount != null ? ` / 한도 ${formatWon(insight.budgetAmount)}` : " · 한도 미설정"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={insight.status === "ON_TRACK" ? "outline" : "default"}
                    onClick={() => openEdit(insight)}
                    data-testid={`button-adjust-${insight.departmentId}`}
                  >
                    한도 조정
                  </Button>
                </div>

                {/* Progress */}
                {insight.budgetAmount != null && (
                  <div className="mt-3">
                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          insight.status === "EXCEEDED"
                            ? "bg-red-500"
                            : insight.status === "AT_RISK"
                            ? "bg-amber-400"
                            : "bg-green-500"
                        }`}
                        style={{ width: `${usedPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-gray-400 mt-1">예산의 {usedPct}% 사용</p>
                  </div>
                )}

                {/* Metrics */}
                <div className="grid grid-cols-3 gap-2 mt-4">
                  <Metric label="일평균 소비" value={formatWon(insight.dailyBurnRate)} />
                  <Metric label="예상 월 소비" value={formatWon(insight.projectedMonthlySpend)} />
                  <Metric
                    label="소진 예상"
                    value={
                      insight.status === "EXCEEDED"
                        ? "초과됨"
                        : insight.exhaustionDate
                        ? new Date(insight.exhaustionDate).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })
                        : "—"
                    }
                    Icon={CalendarClock}
                  />
                </div>

                {/* AI suggestion */}
                <div className="mt-4 flex gap-2 rounded-xl bg-primary/5 px-3 py-2.5">
                  <Sparkles className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-sm text-gray-700 leading-relaxed" data-testid={`text-suggestion-${insight.departmentId}`}>
                      {insight.suggestion}
                    </p>
                    {insight.recommendedLimit != null && (
                      <button
                        onClick={() => openEdit(insight)}
                        className="text-xs font-semibold text-primary mt-1 hover:underline"
                      >
                        추천 한도 {formatWon(insight.recommendedLimit)} 적용 →
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="bg-white rounded-2xl shadow-sm py-16 text-center">
            <PiggyBank className="w-10 h-10 mx-auto mb-3 text-gray-300" />
            <p className="text-sm text-gray-400">등록된 부서가 없습니다</p>
          </div>
        )}
      </div>

      {/* Adjust dialog */}
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing?.departmentName} 예산 한도 조정</DialogTitle>
            <DialogDescription>
              {editing?.recommendedLimit != null
                ? `현재 소비 속도 기준 추천 한도는 ${formatWon(editing.recommendedLimit)}입니다.`
                : "이번 달 예산 한도를 설정합니다."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-700">월 예산 한도 (원)</label>
            <Input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="numeric"
              placeholder="예: 1500000"
              data-testid="input-budget-amount"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)} disabled={updateBudget.isPending}>
              취소
            </Button>
            <Button onClick={handleSave} disabled={updateBudget.isPending} data-testid="button-save-budget">
              {updateBudget.isPending && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
              저장
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
