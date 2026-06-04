import { Link, useLocation } from "wouter";
import { useState } from "react";
import {
  useCreateOrder,
  getListOrdersQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2, ShoppingCart, Loader2, AlertCircle, Minus, Plus, ExternalLink } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatWon, assetUrl } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";

export default function CartPage() {
  const { items, subtotal, logipickTotal, marginTotal, updateQty, removeItem, clear } = useCart();
  const createOrder = useCreateOrder();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [creditError, setCreditError] = useState("");

  function handleSubmit() {
    if (items.length === 0) return;
    setCreditError("");
    createOrder.mutate(
      {
        data: {
          items: items.map((item) => ({
            productName: item.name,
            quantity: item.quantity,
            source: item.source,
            originalUrl: item.externalUrl,
            originalPrice: item.price,
            imageUrl: item.imageUrl.startsWith("http") ? item.imageUrl : assetUrl(item.imageUrl),
            optionInfo: item.optionInfo || item.brand || undefined,
          })),
        },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListOrdersQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          clear();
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
      },
    );
  }

  if (items.length === 0) {
    return (
      <div className="bg-gray-50 min-h-full flex flex-col items-center justify-center py-24 text-gray-400">
        <ShoppingCart className="w-14 h-14 mb-4 text-gray-200" />
        <p className="text-sm mb-6">장바구니가 비어 있습니다</p>
        <div className="flex gap-3">
          <a
            href="https://www.coupang.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-5 h-11 rounded-xl bg-orange-50 border border-orange-200 text-orange-700 font-semibold text-sm hover:bg-orange-100 transition-colors"
          >
            🛒 쿠팡
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href="https://shopping.naver.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-5 h-11 rounded-xl bg-green-50 border border-green-200 text-green-700 font-semibold text-sm hover:bg-green-100 transition-colors"
          >
            🟢 네이버쇼핑
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gray-50 min-h-full pb-40">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-5">
        <h1 className="text-lg font-bold text-gray-900 mb-4">장바구니 {items.length}개</h1>

        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.key} data-testid={`cart-item-${item.key}`} className="bg-white rounded-2xl shadow-sm overflow-hidden">
              <div className="flex gap-3 p-4">
                {item.productId != null ? (
                  <Link href={`/product/${item.productId}`} className="shrink-0" data-testid={`link-cart-image-${item.key}`}>
                    <img src={assetUrl(item.imageUrl)} alt={item.name} className="w-20 h-20 rounded-xl object-cover bg-gray-100" />
                  </Link>
                ) : (
                  <img src={assetUrl(item.imageUrl)} alt={item.name} className="w-20 h-20 rounded-xl object-cover shrink-0 bg-gray-100" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                      item.source === "COUPANG" ? "bg-orange-100 text-orange-600" : "bg-green-100 text-green-600"
                    }`}>
                      {item.source === "COUPANG" ? "쿠팡" : "네이버"}
                    </span>
                    <button
                      onClick={() => removeItem(item.key)}
                      data-testid={`button-remove-${item.key}`}
                      className="text-gray-300 hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {item.productId != null ? (
                    <Link href={`/product/${item.productId}`} data-testid={`link-cart-name-${item.key}`}>
                      <p className="text-sm font-medium text-gray-900 line-clamp-2 mt-1 hover:text-[#03C75A] transition-colors">{item.name}</p>
                    </Link>
                  ) : (
                    <p className="text-sm font-medium text-gray-900 line-clamp-2 mt-1">{item.name}</p>
                  )}
                  {item.optionInfo && <p className="text-xs text-[#03C75A] font-medium mt-0.5">{item.optionInfo}</p>}
                  {item.brand && <p className="text-xs text-gray-400 mt-0.5">{item.brand}</p>}
                </div>
              </div>
              <div className="border-t border-gray-50 px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button onClick={() => updateQty(item.key, item.quantity - 1)} className="w-8 h-8 rounded-full border border-gray-200 text-gray-600 flex items-center justify-center hover:bg-gray-50">
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-bold text-gray-900">{item.quantity}</span>
                  <button onClick={() => updateQty(item.key, item.quantity + 1)} className="w-8 h-8 rounded-full border border-gray-200 text-gray-600 flex items-center justify-center hover:bg-gray-50">
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="text-right">
                  {item.price !== item.logipickPrice && (
                    <p className="text-xs text-gray-300 line-through">{formatWon(item.price * item.quantity)}</p>
                  )}
                  <p className="text-base font-bold text-gray-900">{formatWon(item.logipickPrice * item.quantity)}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Fixed summary + CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-100 shadow-lg px-4 sm:px-6 pt-3 pb-3">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-2 text-sm">
            <div className="flex gap-3 text-gray-500 text-xs">
              <span>상품 {formatWon(subtotal)}</span>
              <span className="text-gray-200">|</span>
              <span>수수료 {formatWon(marginTotal)}</span>
            </div>
            <div className="text-right">
              <span className="text-xs text-gray-500">청구금액 </span>
              <span className="font-bold text-gray-900 text-base" data-testid="text-cart-total">{formatWon(logipickTotal)}</span>
            </div>
          </div>

          {creditError && (
            <div className="mb-2 px-3 py-2 rounded-xl bg-red-50 text-red-500 text-xs flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              {creditError}
            </div>
          )}

          <button
            data-testid="button-checkout"
            onClick={handleSubmit}
            disabled={createOrder.isPending}
            className="w-full h-12 rounded-2xl bg-[#03C75A] text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-[#02b350] active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {createOrder.isPending ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> 처리 중...</>
            ) : (
              <><ShoppingCart className="w-5 h-5" /> 여신으로 주문하기</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
