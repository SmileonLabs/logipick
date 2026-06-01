import { useState } from "react";
import { useExtractProductInfo, useCreateOrder, getListOrdersQueryKey, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Plus, Trash2, ExternalLink, AlertCircle, ShoppingCart } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type ExtractedItem = {
  productName: string;
  originalPrice: number;
  logipickPrice: number;
  source: "COUPANG" | "NAVER";
  imageUrl: string;
  optionInfo: string | null;
  url: string;
  quantity: number;
};

function formatWon(n: number) {
  return `₩${n.toLocaleString("ko-KR")}`;
}

export default function NewOrderPage() {
  const [url, setUrl] = useState("");
  const [optionInfo, setOptionInfo] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [items, setItems] = useState<ExtractedItem[]>([]);
  const [extractError, setExtractError] = useState("");
  const [creditError, setCreditError] = useState("");

  const extractProduct = useExtractProductInfo();
  const createOrder = useCreateOrder();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  function handleExtract() {
    if (!url.trim()) {
      setExtractError("URL을 입력하세요");
      return;
    }
    setExtractError("");

    extractProduct.mutate(
      { data: { url: url.trim(), quantity, optionInfo: optionInfo || undefined } },
      {
        onSuccess: (data) => {
          setItems((prev) => [
            ...prev,
            { ...data, url: url.trim(), quantity, optionInfo: data.optionInfo ?? null },
          ]);
          setUrl("");
          setOptionInfo("");
          setQuantity(1);
        },
        onError: () => {
          setExtractError("상품 정보를 가져올 수 없습니다. URL을 확인하세요.");
        },
      }
    );
  }

  function removeItem(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  function updateQty(idx: number, qty: number) {
    if (qty < 1) return;
    setItems((prev) => prev.map((item, i) => (i === idx ? { ...item, quantity: qty } : item)));
  }

  const totalAmount = items.reduce((s, i) => s + i.originalPrice * i.quantity, 0);
  const logipickTotal = items.reduce((s, i) => s + i.logipickPrice * i.quantity, 0);
  const marginTotal = logipickTotal - totalAmount;

  function handleSubmit() {
    if (items.length === 0) return;
    setCreditError("");

    createOrder.mutate(
      {
        data: {
          items: items.map((item) => ({
            productName: item.productName,
            quantity: item.quantity,
            source: item.source,
            originalUrl: item.url,
            originalPrice: item.originalPrice,
            imageUrl: item.imageUrl,
            optionInfo: item.optionInfo || undefined,
          })),
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          toast({ title: "주문이 신청되었습니다", description: "승인 대기 중입니다." });
          setLocation("/orders");
        },
        onError: (err: any) => {
          const data = err?.data as any;
          if (data?.error === "여신 한도 초과") {
            setCreditError(data.message ?? "여신 한도가 부족합니다.");
          } else {
            toast({ title: "주문 실패", description: "주문 처리 중 오류가 발생했습니다.", variant: "destructive" });
          }
        },
      }
    );
  }

  return (
    <div className="p-4 sm:p-6 md:p-8 max-w-3xl mx-auto">
      <div className="mb-5 sm:mb-8">
        <h1 className="text-xl sm:text-2xl font-bold text-foreground">주문 신청</h1>
        <p className="text-muted-foreground text-sm mt-1">쿠팡 또는 네이버 상품 URL을 입력하세요</p>
      </div>

      {/* URL input card */}
      <div className="rounded-xl border border-border bg-card p-4 sm:p-6 mb-4 sm:mb-6">
        <h2 className="font-semibold text-foreground mb-3 sm:mb-4 text-sm sm:text-base">상품 URL 입력</h2>
        <div className="space-y-3">
          <div>
            <Label htmlFor="url" className="text-sm mb-1.5 block">상품 URL</Label>
            <Input
              id="url"
              data-testid="input-product-url"
              placeholder="쿠팡 또는 네이버 상품 URL"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleExtract()}
              className="text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="option" className="text-sm mb-1.5 block">옵션 (선택)</Label>
              <Input
                id="option"
                data-testid="input-option-info"
                placeholder="예: 블랙, XL"
                value={optionInfo}
                onChange={(e) => setOptionInfo(e.target.value)}
                className="text-sm"
              />
            </div>
            <div>
              <Label htmlFor="qty" className="text-sm mb-1.5 block">수량</Label>
              <Input
                id="qty"
                data-testid="input-quantity"
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                className="text-sm"
              />
            </div>
          </div>
          {extractError && (
            <p className="text-sm text-destructive flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 shrink-0" /> {extractError}
            </p>
          )}
          <Button
            data-testid="button-extract"
            onClick={handleExtract}
            disabled={extractProduct.isPending}
            className="w-full"
            variant="secondary"
          >
            {extractProduct.isPending ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> 가져오는 중...</>
            ) : (
              <><Plus className="w-4 h-4 mr-2" /> 상품 추가</>
            )}
          </Button>
        </div>
      </div>

      {/* Item list */}
      {items.length > 0 && (
        <div className="space-y-3 mb-4 sm:mb-6">
          <h2 className="font-semibold text-foreground text-sm sm:text-base">주문 목록 ({items.length}개)</h2>
          {items.map((item, idx) => (
            <div
              key={idx}
              data-testid={`card-product-${idx}`}
              className="rounded-xl border border-border bg-card p-3 sm:p-4 flex gap-3 sm:gap-4"
            >
              {item.imageUrl && (
                <img
                  src={item.imageUrl}
                  alt={item.productName}
                  className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg object-cover shrink-0 bg-muted"
                />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${
                        item.source === "COUPANG"
                          ? "bg-orange-100 text-orange-700"
                          : "bg-green-100 text-green-700"
                      }`}>
                        {item.source === "COUPANG" ? "쿠팡" : "네이버"}
                      </span>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <p className="text-sm font-medium text-foreground line-clamp-2">{item.productName}</p>
                    {item.optionInfo && (
                      <p className="text-xs text-muted-foreground mt-0.5">{item.optionInfo}</p>
                    )}
                  </div>
                  <button
                    onClick={() => removeItem(idx)}
                    className="text-muted-foreground hover:text-destructive transition-colors shrink-0 p-0.5"
                    data-testid={`button-remove-${idx}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between mt-2 sm:mt-3">
                  <div className="flex items-center gap-1">
                    <button
                      className="w-7 h-7 rounded border border-border text-sm flex items-center justify-center hover:bg-muted active:bg-muted"
                      onClick={() => updateQty(idx, item.quantity - 1)}
                    >-</button>
                    <span className="w-7 text-center text-sm font-medium">{item.quantity}</span>
                    <button
                      className="w-7 h-7 rounded border border-border text-sm flex items-center justify-center hover:bg-muted active:bg-muted"
                      onClick={() => updateQty(idx, item.quantity + 1)}
                    >+</button>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground line-through">{formatWon(item.originalPrice * item.quantity)}</p>
                    <p className="text-sm font-semibold text-foreground">{formatWon(item.logipickPrice * item.quantity)}</p>
                    <p className="text-xs text-muted-foreground">수수료 5% 포함</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Order summary */}
      {items.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-4 sm:p-6">
          <h2 className="font-semibold text-foreground mb-3 sm:mb-4 text-sm sm:text-base">주문 요약</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-muted-foreground">
              <span>상품 금액 합계</span>
              <span>{formatWon(totalAmount)}</span>
            </div>
            <div className="flex justify-between text-muted-foreground">
              <span>로지픽 수수료 (5%)</span>
              <span>{formatWon(marginTotal)}</span>
            </div>
            <div className="border-t border-border pt-2 flex justify-between font-semibold text-foreground">
              <span>청구 금액</span>
              <span data-testid="text-order-total">{formatWon(logipickTotal)}</span>
            </div>
          </div>

          {creditError && (
            <div className="mt-3 sm:mt-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p>{creditError}</p>
            </div>
          )}

          <Button
            data-testid="button-submit-order"
            className="w-full mt-3 sm:mt-4"
            onClick={handleSubmit}
            disabled={createOrder.isPending || items.length === 0}
          >
            {createOrder.isPending ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> 주문 처리 중...</>
            ) : (
              <><ShoppingCart className="w-4 h-4 mr-2" /> 주문 신청하기</>
            )}
          </Button>
        </div>
      )}

      {items.length === 0 && !extractProduct.isPending && (
        <div className="text-center py-12 sm:py-16 text-muted-foreground">
          <ShoppingCart className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-sm">위에서 상품 URL을 입력해 주세요</p>
        </div>
      )}
    </div>
  );
}
