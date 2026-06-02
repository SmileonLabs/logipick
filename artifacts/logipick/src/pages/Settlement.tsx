import { useState } from "react";
import {
  useGetMonthlyStatement,
  getGetMonthlyStatementQueryKey,
  useGetMe,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight, FileText, TrendingUp, Printer } from "lucide-react";

function formatWon(n: number) {
  return `${n.toLocaleString("ko-KR")}원`;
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

const STATUS_COLOR: Record<string, string> = {
  PENDING: "text-amber-600",
  PURCHASING: "text-blue-600",
  SHIPPING: "text-indigo-600",
  COMPLETED: "text-green-600",
  CANCELLED: "text-gray-400",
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
    <div className="bg-gray-50 min-h-full">
      {/* Header */}
      <div className="bg-white border-b border-gray-100 px-4 sm:px-6 py-4">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-lg font-bold text-gray-900">정산 내역</h1>
          <button
            data-testid="button-export-statement"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 text-xs font-medium text-primary px-3 py-1.5 rounded-lg border border-primary/20 hover:bg-primary/5 transition-colors print:hidden"
          >
            <Printer className="w-3.5 h-3.5" /> 내보내기
          </button>
        </div>

        {/* Month navigation */}
        <div className="flex items-center justify-between">
          <button
            data-testid="button-prev-month"
            onClick={prevMonth}
            className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 active:scale-95 transition-all"
          >
            <ChevronLeft className="w-4 h-4 text-gray-600" />
          </button>
          <span className="text-base font-bold text-gray-900" data-testid="text-current-month">
            {currentDate.getFullYear()}년 {currentDate.getMonth() + 1}월
          </span>
          <button
            data-testid="button-next-month"
            onClick={nextMonth}
            className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 active:scale-95 transition-all"
          >
            <ChevronRight className="w-4 h-4 text-gray-600" />
          </button>
        </div>
      </div>

      <div className="px-4 sm:px-6 py-4 max-w-2xl mx-auto space-y-3">
        {isLoading ? (
          <>
            <Skeleton className="h-40 w-full rounded-2xl" />
            <Skeleton className="h-32 w-full rounded-2xl" />
            <Skeleton className="h-64 w-full rounded-2xl" />
          </>
        ) : (
          <>
            {/* Total amount hero */}
            <div className="bg-primary rounded-2xl px-5 py-5 text-white">
              <div className="flex items-center gap-2 mb-1">
                <TrendingUp className="w-4 h-4 text-primary-foreground/70" />
                <p className="text-sm text-primary-foreground/70">이번 달 총 결제 예정</p>
              </div>
              <p className="text-3xl font-bold mb-1" data-testid="text-total-with-vat">
                {formatWon(totalWithVat)}
              </p>
              <p className="text-xs text-primary-foreground/60">VAT 포함 · {currentDate.getMonth() + 1}월분</p>
            </div>

            {/* Amount breakdown */}
            <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-50">
                <p className="text-sm font-semibold text-gray-800">금액 상세</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-gray-50">
                <AmountCell label="공급가액" value={formatWon(statement?.totalAmount ?? 0)} testId="text-supply-amount" />
                <AmountCell label="세액 (10%)" value={formatWon(vat)} testId="text-vat-amount" />
                <AmountCell label="수수료 (5%)" value={formatWon(statement?.marginAmount ?? 0)} testId="text-margin-amount" />
                <AmountCell label="합계" value={formatWon(totalWithVat)} testId="" highlight />
              </div>
            </div>

            {/* Party info */}
            <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-gray-50 flex items-center gap-2">
                <FileText className="w-4 h-4 text-gray-400" />
                <p className="text-sm font-semibold text-gray-800">세금계산서 정보 (모의)</p>
              </div>
              <div className="divide-y divide-gray-50">
                <PartySection
                  title="공급자"
                  rows={[
                    { label: "상호", value: "로지픽 주식회사", bold: true },
                    { label: "사업자번호", value: "000-00-00000" },
                    { label: "사업장", value: "서울특별시 강남구" },
                  ]}
                />
                <PartySection
                  title="공급받는자"
                  rows={[
                    {
                      label: "상호",
                      value: statement?.companyName ?? me?.company?.name ?? "-",
                      bold: true,
                      testId: "text-company-name",
                    },
                    {
                      label: "사업자번호",
                      value: statement?.businessNumber ?? me?.company?.businessNumber ?? "-",
                      testId: "text-business-number",
                    },
                    { label: "정산월", value: `${currentDate.getFullYear()}년 ${currentDate.getMonth() + 1}월` },
                  ]}
                />
              </div>
            </div>

            {/* Order list */}
            {statement?.orders && statement.orders.length > 0 ? (
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-50">
                  <p className="text-sm font-semibold text-gray-800">품목 내역 ({statement.orders.length}건)</p>
                </div>
                <div className="divide-y divide-gray-50">
                  {statement.orders.map((order) => (
                    <div
                      key={order.id}
                      data-testid={`row-statement-${order.id}`}
                      className="px-4 py-3 flex items-center gap-3"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-mono text-gray-500 truncate">{order.orderNumber}</p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {new Date(order.createdAt).toLocaleDateString("ko-KR")}
                        </p>
                      </div>
                      <span className={`text-xs font-medium ${STATUS_COLOR[order.status]}`}>
                        {STATUS_LABEL[order.status]}
                      </span>
                      <p className="font-bold text-sm text-gray-900 shrink-0 ml-2">
                        {formatWon(order.logipickAmount)}
                      </p>
                    </div>
                  ))}
                </div>
                {/* Total */}
                <div className="border-t-2 border-gray-100 px-4 py-3 flex justify-between items-center bg-gray-50">
                  <p className="text-sm font-semibold text-gray-700">합계</p>
                  <p className="font-bold text-primary">{formatWon(statement.totalAmount)}</p>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-sm py-16 text-center">
                <FileText className="w-10 h-10 mx-auto mb-3 text-gray-200" />
                <p className="text-sm text-gray-400">해당 월에 정산 내역이 없습니다</p>
              </div>
            )}

            <p className="text-xs text-gray-400 text-center pb-2">
              본 문서는 참고용 모의 세금계산서입니다
            </p>
          </>
        )}
      </div>
    </div>
  );
}

function AmountCell({
  label, value, testId, highlight,
}: { label: string; value: string; testId: string; highlight?: boolean }) {
  return (
    <div className={`px-4 py-4 text-center ${highlight ? "bg-primary/5" : ""}`}>
      <p className={`text-xs mb-1 ${highlight ? "text-primary font-semibold" : "text-gray-500"}`}>{label}</p>
      <p
        className={`text-sm font-bold ${highlight ? "text-primary" : "text-gray-900"}`}
        data-testid={testId || undefined}
      >
        {value}
      </p>
    </div>
  );
}

function PartySection({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; value: string; bold?: boolean; testId?: string }[];
}) {
  return (
    <div className="px-4 py-3">
      <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">{title}</p>
      <div className="space-y-1.5">
        {rows.map((row) => (
          <div key={row.label} className="flex gap-2 text-sm">
            <span className="text-gray-400 w-20 shrink-0 text-xs">{row.label}</span>
            <span
              className={`text-xs ${row.bold ? "font-semibold text-gray-900" : "text-gray-700"}`}
              data-testid={row.testId}
            >
              {row.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
