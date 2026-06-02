import { useState } from "react";
import {
  useSearchSourcing,
  useListSourcingRecords,
  useCreateSourcingRecord,
  getListSourcingRecordsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatWon } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { Search, Loader2, ExternalLink, TrendingDown, TrendingUp, Save, History } from "lucide-react";

export default function AdminSourcingPage() {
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
    <div className="max-w-5xl mx-auto px-4 md:px-8 py-6 md:py-8 space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-foreground tracking-tight flex items-center gap-2">
          <Search className="w-5 h-5 text-primary" />
          소싱 · 최저가 비교
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          네이버 쇼핑에서 키워드 최저가를 검색하고 소싱 기록으로 저장합니다. 자동 발주는 하지 않습니다.
        </p>
      </div>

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
