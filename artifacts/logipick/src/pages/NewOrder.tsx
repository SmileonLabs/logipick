import { useState } from "react";
import {
  useExtractProductInfo,
  useCreateOrder,
  getListOrdersQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Plus, Trash2, ExternalLink, AlertCircle, ShoppingCart, Search } from "lucide-react";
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
  return `${n.toLocaleString("ko-KR")}원`;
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
    const trimmed = url.trim();
    if (!trimmed) { setExtractError("URL을 입력하세요"); return; }
    let host = "";
    try {
      host = new URL(trimmed).hostname;
    } catch {
      setExtractError("올바른 URL 형식이 아닙니다");
      return;
    }
    if (!/(^|\.)(coupang\.com|naver\.com)$/.test(host)) {
      setExtractError("쿠팡 또는 네이버 상품 URL만 지원합니다");
      return;
    }
    if (items.some((it) => it.url === trimmed)) {
      setExtractError("이미 추가된 상품입니다");
      return;
    }
    setExtractError("");
    extractProduct.mutate(
      { data: { url: trimmed, quantity, optionInfo: optionInfo || undefined } },
      {
        onSuccess: (data) => {
          setItems((prev) => [...prev, { ...data, url: trimmed, quantity, optionInfo: data.optionInfo ?? null }]);
          setUrl(""); setOptionInfo(""); setQuantity(1);
        },
        onError: () => setExtractError("상품 정보를 가져올 수 없습니다. URL을 확인하세요."),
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
    <div className="bg-gray-50 min-h-full pb-28">
      {/* URL search section */}
      <div className="bg-white px-4 sm:px-6 pt-4 pb-5 shadow-sm">
        <h1 className="text-lg font-bold text-gray-900 mb-4">상품 주문 신청</h1>

        {/* URL input */}
        <div className="flex gap-2 mb-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <Input
              data-testid="input-product-url"
              placeholder="쿠팡 / 네이버 상품 URL 입력"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleExtract()}
              className="pl-9 border-gray-200 bg-gray-50 focus:bg-white text-sm h-11 rounded-xl"
            />
          </div>
          <button
            data-testid="button-extract"
            onClick={handleExtract}
            disabled={extractProduct.isPending}
            className="px-4 h-11 rounded-xl bg-primary text-primary-foreground text-sm font-semibold flex items-center gap-1.5 shrink-0 hover:bg-primary/90 active:scale-95 transition-all disabled:opacity-50"
          >
            {extractProduct.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            추가
          </button>
        </div>

        {/* Option + qty */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <Label htmlFor="option" className="text-xs text-gray-500 mb-1 block">옵션 (선택)</Label>
            <Input
              id="option"
              data-testid="input-option-info"
              placeholder="예: 블랙, XL"
              value={optionInfo}
              onChange={(e) => setOptionInfo(e.target.value)}
              className="border-gray-200 bg-gray-50 text-sm h-10 rounded-xl"
            />
          </div>
          <div>
            <Label htmlFor="qty" className="text-xs text-gray-500 mb-1 block">수량</Label>
            <Input
              id="qty"
              data-testid="input-quantity"
              type="number"
              min={1}
              value={quantity}
              onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
              className="border-gray-200 bg-gray-50 text-sm h-10 rounded-xl"
            />
          </div>
        </div>

        {extractError && (
          <p className="text-sm text-red-500 flex items-center gap-1.5 mt-2">
            <AlertCircle className="w-4 h-4 shrink-0" /> {extractError}
          </p>
        )}

        {/* Supported sites */}
        <div className="flex gap-2 mt-3">
          <span className="text-[11px] px-2 py-1 rounded-full bg-orange-50 text-orange-500 font-medium">쿠팡 지원</span>
          <span className="text-[11px] px-2 py-1 rounded-full bg-green-50 text-green-500 font-medium">네이버쇼핑 지원</span>
        </div>
      </div>

      {/* Cart items */}
      <div className="px-4 sm:px-6 pt-4 max-w-2xl mx-auto">
        {items.length > 0 ? (
          <>
            <p className="text-sm font-semibold text-gray-700 mb-3">담은 상품 {items.length}개</p>
            <div className="space-y-3">
              {items.map((item, idx) => (
                <div
                  key={idx}
                  data-testid={`card-product-${idx}`}
                  className="bg-white rounded-2xl shadow-sm overflow-hidden"
                >
                  <div className="flex gap-3 p-4">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.productName}
                        className="w-20 h-20 rounded-xl object-cover shrink-0 bg-gray-100"
                      />
                    ) : (
                      <div className="w-20 h-20 rounded-xl bg-gray-100 shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <div className="flex items-center gap-1.5">
                          <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                            item.source === "COUPANG" ? "bg-orange-100 text-orange-600" : "bg-green-100 text-green-600"
                          }`}>
                            {item.source === "COUPANG" ? "쿠팡" : "네이버"}
                          </span>
                          <a href={item.url} target="_blank" rel="noopener noreferrer"
                            className="text-gray-400 hover:text-gray-600">
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                        <button
                          onClick={() => removeItem(idx)}
                          data-testid={`button-remove-${idx}`}
                          className="text-gray-300 hover:text-red-400 transition-colors p-0.5"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <p className="text-sm font-medium text-gray-900 line-clamp-2 mb-1">{item.productName}</p>
                      {item.optionInfo && (
                        <p className="text-xs text-gray-400">{item.optionInfo}</p>
                      )}
                    </div>
                  </div>

                  {/* Price + qty bar */}
                  <div className="border-t border-gray-50 px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => updateQty(idx, item.quantity - 1)}
                        className="w-8 h-8 rounded-full border border-gray-200 text-gray-600 flex items-center justify-center hover:bg-gray-50 active:bg-gray-100 text-lg font-light"
                      >−</button>
                      <span className="w-8 text-center text-sm font-bold text-gray-900">{item.quantity}</span>
                      <button
                        onClick={() => updateQty(idx, item.quantity + 1)}
                        className="w-8 h-8 rounded-full border border-gray-200 text-gray-600 flex items-center justify-center hover:bg-gray-50 active:bg-gray-100 text-lg font-light"
                      >+</button>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-300 line-through">{formatWon(item.originalPrice * item.quantity)}</p>
                      <p className="text-base font-bold text-primary">{formatWon(item.logipickPrice * item.quantity)}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : !extractProduct.isPending ? (
          <div className="text-center py-16 text-gray-400">
            <ShoppingCart className="w-12 h-12 mx-auto mb-3 text-gray-200" />
            <p className="text-sm">상품 URL을 입력해 장바구니에 담으세요</p>
          </div>
        ) : null}
      </div>

      {/* ── Fixed bottom order summary + CTA ── */}
      {items.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-100 shadow-lg px-4 sm:px-6 pb-safe pt-3">
          {/* Mini summary */}
          <div className="flex items-center justify-between mb-2 text-sm">
            <div className="flex gap-3 text-gray-500 text-xs">
              <span>상품 {formatWon(totalAmount)}</span>
              <span className="text-gray-200">|</span>
              <span>수수료 {formatWon(marginTotal)}</span>
            </div>
            <div className="text-right">
              <span className="text-xs text-gray-500">청구금액 </span>
              <span className="font-bold text-gray-900 text-base" data-testid="text-order-total">
                {formatWon(logipickTotal)}
              </span>
            </div>
          </div>

          {creditError && (
            <div className="mb-2 px-3 py-2 rounded-xl bg-red-50 text-red-500 text-xs flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              {creditError}
            </div>
          )}

          <button
            data-testid="button-submit-order"
            onClick={handleSubmit}
            disabled={createOrder.isPending || items.length === 0}
            className="w-full h-12 rounded-2xl bg-primary text-primary-foreground font-bold text-base flex items-center justify-center gap-2 hover:bg-primary/90 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {createOrder.isPending ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> 처리 중...</>
            ) : (
              <><ShoppingCart className="w-5 h-5" /> {items.length}개 주문 신청하기</>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
