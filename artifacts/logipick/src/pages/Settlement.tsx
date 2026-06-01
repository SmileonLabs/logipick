import { useState } from "react";
import { useGetMonthlyStatement, getGetMonthlyStatementQueryKey, useGetMe, getGetMeQueryKey } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { FileText, ChevronLeft, ChevronRight } from "lucide-react";

function formatWon(n: number) {
  return `${n.toLocaleString("ko-KR")}`;
}

function getMonthStr(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

const STATUS_LABEL: Record<string, string> = {
  PENDING: "승인대기",
  PURCHASING: "구매중",
  SHIPPING: "배송중",
  COMPLETED: "완료",
  CANCELLED: "취소",
};

export default function SettlementPage() {
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const month = getMonthStr(currentDate);

  const { data: statement, isLoading } = useGetMonthlyStatement(
    { month },
    { query: { queryKey: getGetMonthlyStatementQueryKey({ month }) } }
  );
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });

  function prevMonth() {
    setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  }
  function nextMonth() {
    setCurrentDate((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));
  }

  const vat = Math.round((statement?.totalAmount ?? 0) * 0.1);
  const totalWithVat = (statement?.totalAmount ?? 0) + vat;

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">정산</h1>
        <p className="text-muted-foreground text-sm mt-1">월별 구매 내역과 세금계산서를 확인하세요</p>
      </div>

      {/* Month selector */}
      <div className="flex items-center gap-3 mb-8">
        <button
          data-testid="button-prev-month"
          onClick={prevMonth}
          className="w-8 h-8 rounded-lg border border-border flex items-center justify-center hover:bg-muted transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <span className="text-lg font-semibold text-foreground min-w-32 text-center" data-testid="text-current-month">
          {currentDate.getFullYear()}년 {currentDate.getMonth() + 1}월
        </span>
        <button
          data-testid="button-next-month"
          onClick={nextMonth}
          className="w-8 h-8 rounded-lg border border-border flex items-center justify-center hover:bg-muted transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-48 w-full rounded-xl" />
        </div>
      ) : (
        <>
          {/* Tax invoice */}
          <div className="rounded-xl border-2 border-border bg-card overflow-hidden mb-6 print:shadow-none">
            {/* Invoice header */}
            <div className="bg-primary text-primary-foreground px-8 py-5">
              <div className="flex items-center gap-3">
                <FileText className="w-5 h-5" />
                <div>
                  <h2 className="text-lg font-bold tracking-tight">세금계산서 (모의)</h2>
                  <p className="text-primary-foreground/70 text-xs mt-0.5">Tax Invoice — for reference only</p>
                </div>
              </div>
            </div>

            <div className="p-8">
              {/* Parties */}
              <div className="grid grid-cols-2 gap-8 mb-8 pb-8 border-b border-border">
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">공급자 (Supplier)</p>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex gap-2">
                      <span className="text-muted-foreground w-20 shrink-0">상호</span>
                      <span className="font-semibold text-foreground">로지픽 주식회사</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-muted-foreground w-20 shrink-0">사업자번호</span>
                      <span className="text-foreground">000-00-00000</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-muted-foreground w-20 shrink-0">대표자</span>
                      <span className="text-foreground">로지픽 대표</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-muted-foreground w-20 shrink-0">사업장</span>
                      <span className="text-foreground">서울특별시 강남구</span>
                    </div>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">공급받는자 (Buyer)</p>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex gap-2">
                      <span className="text-muted-foreground w-20 shrink-0">상호</span>
                      <span className="font-semibold text-foreground" data-testid="text-company-name">
                        {isLoading ? <Skeleton className="h-4 w-32" /> : statement?.companyName ?? me?.company?.name}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-muted-foreground w-20 shrink-0">사업자번호</span>
                      <span className="text-foreground" data-testid="text-business-number">
                        {statement?.businessNumber ?? me?.company?.businessNumber ?? "-"}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-muted-foreground w-20 shrink-0">작성일</span>
                      <span className="text-foreground">{new Date().toLocaleDateString("ko-KR")}</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-muted-foreground w-20 shrink-0">정산월</span>
                      <span className="text-foreground">{currentDate.getFullYear()}년 {currentDate.getMonth() + 1}월</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Amount summary */}
              <div className="grid grid-cols-4 gap-4 mb-8 pb-8 border-b border-border">
                <div className="text-center p-4 rounded-lg bg-muted/50">
                  <p className="text-xs text-muted-foreground mb-1">공급가액</p>
                  <p className="font-bold text-foreground" data-testid="text-supply-amount">
                    {formatWon(statement?.totalAmount ?? 0)}원
                  </p>
                </div>
                <div className="text-center p-4 rounded-lg bg-muted/50">
                  <p className="text-xs text-muted-foreground mb-1">세액 (10%)</p>
                  <p className="font-bold text-foreground" data-testid="text-vat-amount">
                    {formatWon(vat)}원
                  </p>
                </div>
                <div className="text-center p-4 rounded-lg bg-muted/50">
                  <p className="text-xs text-muted-foreground mb-1">수수료</p>
                  <p className="font-bold text-foreground" data-testid="text-margin-amount">
                    {formatWon(statement?.marginAmount ?? 0)}원
                  </p>
                </div>
                <div className="text-center p-4 rounded-lg bg-primary/10 border border-primary/20">
                  <p className="text-xs font-semibold text-primary mb-1">합계 금액</p>
                  <p className="font-bold text-primary" data-testid="text-total-with-vat">
                    {formatWon(totalWithVat)}원
                  </p>
                </div>
              </div>

              {/* Order list */}
              {statement?.orders && statement.orders.length > 0 ? (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                    품목 내역 ({statement.orders.length}건)
                  </p>
                  <div className="rounded-lg border border-border overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-muted/50 text-muted-foreground text-xs">
                          <th className="text-left px-4 py-2.5 font-medium">주문번호</th>
                          <th className="text-left px-4 py-2.5 font-medium">주문일</th>
                          <th className="text-left px-4 py-2.5 font-medium">상태</th>
                          <th className="text-right px-4 py-2.5 font-medium">금액</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {statement.orders.map((order) => (
                          <tr key={order.id} data-testid={`row-statement-${order.id}`} className="hover:bg-muted/20 transition-colors">
                            <td className="px-4 py-3 font-mono text-xs">{order.orderNumber}</td>
                            <td className="px-4 py-3 text-muted-foreground text-xs">
                              {new Date(order.createdAt).toLocaleDateString("ko-KR")}
                            </td>
                            <td className="px-4 py-3">
                              <span className="text-xs text-muted-foreground">
                                {STATUS_LABEL[order.status]}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right font-medium">
                              {formatWon(order.logipickAmount)}원
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-border bg-muted/30">
                          <td colSpan={3} className="px-4 py-3 font-semibold text-sm">합계</td>
                          <td className="px-4 py-3 text-right font-bold">{formatWon(statement.totalAmount)}원</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <FileText className="w-10 h-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">해당 월에 정산 내역이 없습니다</p>
                </div>
              )}
            </div>
          </div>

          <p className="text-xs text-muted-foreground text-center">
            본 세금계산서는 참고용 모의 문서입니다. 실제 세금계산서는 별도 발행됩니다.
          </p>
        </>
      )}
    </div>
  );
}
