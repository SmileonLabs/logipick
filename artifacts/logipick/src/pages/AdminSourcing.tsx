import { useState } from "react";
import {
  useSearchSourcing,
  useListSourcingRecords,
  useCreateSourcingRecord,
  useGetPendingSourcingItems,
  useSourceOrderItem,
  getListSourcingRecordsQueryKey,
  getGetPendingSourcingItemsQueryKey,
} from "@workspace/api-client-react";
import type { PendingSourcingItem } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatWon } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import {
  Search,
  Loader2,
  ExternalLink,
  TrendingDown,
  TrendingUp,
  Save,
  History,
  PackageSearch,
  X,
  Check,
  ClipboardList,
} from "lucide-react";

type Tab = "pending" | "search";

export default function AdminSourcingPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("pending");
  const [sourcingItem, setSourcingItem] = useState<PendingSourcingItem | null>(null);

  return (
    <div className="max-w-5xl mx-auto px-4 md:px-8 py-6 md:py-8 space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-foreground tracking-tight flex items-center gap-2">
          <Search className="w-5 h-5 text-primary" />
          소싱 · 최저가 비교
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          구매 예정 주문의 상품을 같은 상품의 더 싼 공급처로 소싱해 로지픽 마진을 개선합니다. 고객 가격·여신은 변하지 않습니다.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        <button
          data-testid="tab-pending"
          onClick={() => setTab("pending")}
          className={`px-4 py-2 text-sm font-medium -mb-px border-b-2 transition-colors flex items-center gap-1.5 ${
            tab === "pending"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          구매 예정 주문
        </button>
        <button
          data-testid="tab-search"
          onClick={() => setTab("search")}
          className={`px-4 py-2 text-sm font-medium -mb-px border-b-2 transition-colors flex items-center gap-1.5 ${
            tab === "search"
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          }`}
        >
          <Search className="w-4 h-4" />
          직접 검색
        </button>
      </div>

      {tab === "pending" ? (
        <PendingTab onSource={setSourcingItem} />
      ) : (
        <KeywordSearchTab />
      )}

      {sourcingItem && (
        <SourcingModal
          item={sourcingItem}
          onClose={() => setSourcingItem(null)}
          onSourced={() => {
            queryClient.invalidateQueries({ queryKey: getGetPendingSourcingItemsQueryKey() });
            // 관리자 주문 상세/목록에도 소싱 정보가 반영되도록 무효화 (다음 방문 시 최신화).
            queryClient.invalidateQueries({
              predicate: (q) =>
                Array.isArray(q.queryKey) &&
                typeof q.queryKey[0] === "string" &&
                (q.queryKey[0] as string).includes("/admin/orders"),
            });
            setSourcingItem(null);
            toast({ title: "소싱 완료", description: "주문 상품에 공급처가 기록되었습니다." });
          }}
        />
      )}
    </div>
  );
}

// ── 구매 예정 주문 탭 ──
function PendingTab({ onSource }: { onSource: (item: PendingSourcingItem) => void }) {
  const pending = useGetPendingSourcingItems({
    query: { queryKey: getGetPendingSourcingItemsQueryKey() },
  });

  if (pending.isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground py-10 justify-center">
        <Loader2 className="w-4 h-4 animate-spin" /> 불러오는 중...
      </div>
    );
  }

  if (!pending.data || pending.data.length === 0) {
    return (
      <div className="rounded-md border border-border bg-muted/30 px-4 py-10 text-center text-sm text-muted-foreground">
        구매 예정(승인대기) 주문 상품이 없습니다.
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {pending.data.map((item) => {
        const currentMargin = item.logipickPrice - item.originalPrice;
        const sourced = item.sourcedCost != null;
        const sourcedMargin = sourced ? item.logipickPrice - item.sourcedCost! : null;
        const savings = sourced ? item.originalPrice - item.sourcedCost! : null;
        return (
          <div
            key={item.itemId}
            data-testid={`pending-item-${item.itemId}`}
            className="rounded-lg border border-border p-3 md:p-4 flex items-start gap-3"
          >
            {item.imageUrl ? (
              <img src={item.imageUrl} alt={item.productName} className="w-14 h-14 rounded-lg object-cover bg-muted shrink-0" />
            ) : (
              <div className="w-14 h-14 rounded-lg bg-muted shrink-0" />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] font-semibold text-muted-foreground bg-muted rounded px-1.5 py-0.5">
                  {item.source}
                </span>
                <span className="text-[11px] text-muted-foreground">{item.companyName ?? "-"}</span>
                <span className="text-[11px] text-muted-foreground">· {item.orderNumber}</span>
              </div>
              <p className="text-sm font-medium text-foreground line-clamp-2 mt-0.5">{item.productName}</p>
              {item.optionInfo && <p className="text-xs text-muted-foreground mt-0.5">{item.optionInfo}</p>}
              <div className="flex items-center gap-x-3 gap-y-0.5 flex-wrap text-xs text-muted-foreground mt-1">
                <span>원가 {formatWon(item.originalPrice)}</span>
                <span>판매가 {formatWon(item.logipickPrice)}</span>
                <span className="text-foreground">현재 마진 {formatWon(currentMargin)}</span>
                <span>×{item.quantity}개</span>
              </div>
              {sourced && (
                <div
                  data-testid={`pending-item-sourced-${item.itemId}`}
                  className="mt-2 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1.5"
                >
                  <p className="text-[11px] text-emerald-700 line-clamp-1">
                    소싱: {item.sourcedTitle}
                    {item.sourcedMall ? ` · ${item.sourcedMall}` : ""}
                  </p>
                  <div className="flex items-center gap-x-3 flex-wrap text-xs mt-0.5">
                    <span className="text-emerald-700 font-medium">소싱가 {formatWon(item.sourcedCost!)}</span>
                    <span className={savings! > 0 ? "text-emerald-700" : "text-destructive"}>
                      {savings! > 0 ? "절감 " : "역마진 "}
                      {formatWon(Math.abs(savings!))} /개
                    </span>
                    <span className="text-foreground font-medium">소싱 후 마진 {formatWon(sourcedMargin!)}</span>
                  </div>
                </div>
              )}
            </div>
            <button
              data-testid={`button-source-${item.itemId}`}
              onClick={() => onSource(item)}
              className="px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 shrink-0 flex items-center gap-1.5"
            >
              <PackageSearch className="w-3.5 h-3.5" />
              {sourced ? "재소싱" : "소싱"}
            </button>
          </div>
        );
      })}
    </div>
  );
}

// ── 소싱 모달 (특정 주문 상품을 네이버에서 검색·선택) ──
function SourcingModal({
  item,
  onClose,
  onSourced,
}: {
  item: PendingSourcingItem;
  onClose: () => void;
  onSourced: () => void;
}) {
  const { toast } = useToast();
  const [keyword, setKeyword] = useState(item.productName);
  const [submittedQuery, setSubmittedQuery] = useState(item.productName);

  const search = useSearchSourcing(
    { query: submittedQuery },
    {
      query: {
        enabled: submittedQuery.trim().length > 0,
        queryKey: ["sourcing", "modal-search", submittedQuery],
      },
    }
  );
  const sourceItem = useSourceOrderItem();

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSubmittedQuery(keyword.trim());
  }

  function handleSelect(link: string) {
    sourceItem.mutate(
      { itemId: item.itemId, data: { keyword: submittedQuery.trim(), link } },
      {
        onSuccess: onSourced,
        onError: () =>
          toast({
            title: "소싱 실패",
            description: "공급처를 기록하지 못했습니다. 다시 검색 후 선택해주세요.",
            variant: "destructive",
          }),
      }
    );
  }

  const result = search.data;

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/40 p-0 md:p-4" onClick={onClose}>
      <div
        className="bg-background w-full md:max-w-2xl md:rounded-2xl rounded-t-2xl shadow-xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-border flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-foreground line-clamp-1">{item.productName}</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              원가 {formatWon(item.originalPrice)} · 판매가 {formatWon(item.logipickPrice)} · 현재 마진{" "}
              {formatWon(item.logipickPrice - item.originalPrice)}
            </p>
          </div>
          <button data-testid="button-modal-close" onClick={onClose} className="p-1 -m-1 text-muted-foreground hover:text-foreground shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search */}
        <form onSubmit={handleSearch} className="flex gap-2 px-5 py-3 border-b border-border">
          <input
            data-testid="input-modal-keyword"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="검색어"
            className="flex-1 px-3 py-2 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
          />
          <button
            data-testid="button-modal-search"
            type="submit"
            disabled={!keyword.trim() || search.isFetching}
            className="px-4 py-2 rounded-md bg-foreground text-background text-sm font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5 shrink-0"
          >
            {search.isFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            검색
          </button>
        </form>

        {/* Results */}
        <div className="overflow-y-auto px-5 py-3 flex-1">
          {search.isError ? (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              검색에 실패했습니다. 키워드를 바꾸거나 잠시 후 다시 시도해주세요.
            </div>
          ) : search.isFetching ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-8 justify-center">
              <Loader2 className="w-4 h-4 animate-spin" /> 검색 중...
            </div>
          ) : !result || result.results.length === 0 ? (
            <div className="text-center text-sm text-muted-foreground py-8">검색 결과가 없습니다.</div>
          ) : (
            <div className="space-y-1.5">
              {result.results.map((r, i) => {
                const savings = item.originalPrice - r.price;
                const newMargin = item.logipickPrice - r.price;
                const cheaper = savings > 0;
                return (
                  <div
                    key={`${r.link}-${i}`}
                    data-testid={`modal-result-${i}`}
                    className="rounded-lg border border-border p-3 flex items-center gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-foreground line-clamp-1">{r.title}</p>
                      <div className="flex items-center gap-x-2.5 flex-wrap mt-0.5">
                        <span className="text-sm font-bold text-foreground">{formatWon(r.price)}</span>
                        <span className="text-[11px] text-muted-foreground">{r.mallName || "판매처 미상"}</span>
                        <span
                          className={`text-[11px] font-medium inline-flex items-center gap-0.5 ${
                            cheaper ? "text-emerald-600" : "text-destructive"
                          }`}
                        >
                          {cheaper ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
                          {cheaper ? "절감 " : "역마진 "}
                          {formatWon(Math.abs(savings))}
                        </span>
                        <span className="text-[11px] text-muted-foreground">→ 마진 {formatWon(newMargin)}</span>
                        {r.link && (
                          <a
                            href={r.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] text-primary inline-flex items-center gap-0.5 hover:underline"
                          >
                            보기 <ExternalLink className="w-2.5 h-2.5" />
                          </a>
                        )}
                      </div>
                    </div>
                    <button
                      data-testid={`button-select-${i}`}
                      onClick={() => handleSelect(r.link)}
                      disabled={sourceItem.isPending || !r.link}
                      className="px-3 py-1.5 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 disabled:opacity-50 shrink-0 flex items-center gap-1"
                    >
                      {sourceItem.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                      선택
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── 직접 검색 탭 (기존 키워드 검색 + 소싱 기록) ──
function KeywordSearchTab() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [keyword, setKeyword] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");

  const search = useSearchSourcing(
    { query: submittedQuery },
    { query: { enabled: submittedQuery.trim().length > 0, queryKey: ["sourcing", "search", submittedQuery] } }
  );
  const records = useListSourcingRecords({ query: { queryKey: getListSourcingRecordsQueryKey() } });
  const createRecord = useCreateSourcingRecord();

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setSubmittedQuery(keyword.trim());
  }

  function handleSave() {
    if (!submittedQuery.trim()) return;
    createRecord.mutate(
      { data: { keyword: submittedQuery.trim() } },
      {
        onSuccess: () => {
          toast({ title: "소싱 기록 저장됨", description: "최저가 스냅샷이 기록에 추가되었습니다." });
          queryClient.invalidateQueries({ queryKey: getListSourcingRecordsQueryKey() });
        },
        onError: () => {
          toast({ title: "저장 실패", description: "소싱 기록을 저장하지 못했습니다.", variant: "destructive" });
        },
      }
    );
  }

  const result = search.data;
  const searchError = search.isError;

  return (
    <div className="space-y-6">
      {/* Search */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          data-testid="input-sourcing-keyword"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="예: A4 복사용지 2500매"
          className="flex-1 px-3 py-2 rounded-md border border-input bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
        />
        <button
          data-testid="button-sourcing-search"
          type="submit"
          disabled={!keyword.trim() || search.isFetching}
          className="px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5 shrink-0"
        >
          {search.isFetching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
          검색
        </button>
      </form>

      {searchError && (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          검색에 실패했습니다. 키워드를 바꾸거나 잠시 후 다시 시도해주세요.
        </div>
      )}

      {/* Results */}
      {result && (
        <div className="space-y-4">
          {result.lowest ? (
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 md:p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-primary mb-1">최저가</p>
                  <p className="text-sm font-medium text-foreground line-clamp-2">{result.lowest.title}</p>
                  <p className="text-xs text-muted-foreground mt-1">{result.lowest.mallName || "판매처 미상"}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xl md:text-2xl font-bold text-foreground">{formatWon(result.lowest.price)}</p>
                  {result.lowest.link && (
                    <a
                      href={result.lowest.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-primary inline-flex items-center gap-1 mt-1 hover:underline"
                    >
                      상품 보기 <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3 flex-wrap">
                <p className="text-xs text-muted-foreground">
                  검색 결과 {result.results.length}건 · 네이버 전체 {result.total.toLocaleString()}건
                </p>
                <button
                  data-testid="button-sourcing-save"
                  onClick={handleSave}
                  disabled={createRecord.isPending}
                  className="px-3 py-1.5 rounded-md bg-foreground text-background text-xs font-medium hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5"
                >
                  {createRecord.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  소싱 기록 저장
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-md border border-border bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
              검색 결과가 없습니다.
            </div>
          )}

          {/* Results table */}
          {result.results.length > 0 && (
            <div className="rounded-lg border border-border overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th className="text-left font-medium px-3 py-2">상품</th>
                    <th className="text-left font-medium px-3 py-2 hidden md:table-cell">판매처</th>
                    <th className="text-right font-medium px-3 py-2">가격</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {result.results.map((item, i) => (
                    <tr key={`${item.link}-${i}`} className="hover:bg-muted/30">
                      <td className="px-3 py-2">
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-foreground hover:text-primary line-clamp-1"
                        >
                          {item.title}
                        </a>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground hidden md:table-cell">{item.mallName || "-"}</td>
                      <td className="px-3 py-2 text-right font-medium text-foreground whitespace-nowrap">
                        {formatWon(item.price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Records history */}
      <div className="pt-2">
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5 mb-3">
          <History className="w-4 h-4 text-muted-foreground" />
          소싱 기록
        </h2>
        {records.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground py-6 justify-center">
            <Loader2 className="w-4 h-4 animate-spin" /> 불러오는 중...
          </div>
        ) : !records.data || records.data.length === 0 ? (
          <div className="rounded-md border border-border bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
            아직 저장된 소싱 기록이 없습니다.
          </div>
        ) : (
          <div className="space-y-2">
            {records.data.map((rec) => (
              <div
                key={rec.id}
                data-testid={`record-${rec.id}`}
                className="rounded-lg border border-border p-3 md:p-4 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground">{rec.keyword}</p>
                  {rec.lowestTitle && (
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                      {rec.lowestTitle}
                      {rec.lowestMall ? ` · ${rec.lowestMall}` : ""}
                    </p>
                  )}
                  {rec.productName && (
                    <p className="text-xs text-primary mt-0.5">연결 상품: {rec.productName}</p>
                  )}
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {new Date(rec.createdAt).toLocaleString("ko-KR")} · 결과 {rec.resultCount}건
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-base font-bold text-foreground">{formatWon(rec.lowestPrice)}</p>
                  {rec.spread != null && rec.spreadRate != null && (
                    <p
                      className={`text-xs font-medium inline-flex items-center gap-0.5 mt-0.5 ${
                        rec.spread > 0 ? "text-emerald-600" : "text-destructive"
                      }`}
                    >
                      {rec.spread > 0 ? <TrendingDown className="w-3 h-3" /> : <TrendingUp className="w-3 h-3" />}
                      {rec.spread > 0 ? "절감 " : "역마진 "}
                      {formatWon(Math.abs(rec.spread))} ({Math.abs(rec.spreadRate).toFixed(1)}%)
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
