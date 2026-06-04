import { useParams, useLocation, Link } from "wouter";
import { useEffect, useMemo, useState } from "react";
import {
  useGetProduct,
  getGetProductQueryKey,
  useGetProductAlternatives,
  getGetProductAlternativesQueryKey,
} from "@workspace/api-client-react";
import { Loader2, Star, Minus, Plus, ShoppingCart, ExternalLink, ChevronLeft, Check, Sparkles, TrendingDown } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatWon, assetUrl } from "@/lib/format";
import ProductCard from "@/components/ProductCard";
import { useToast } from "@/hooks/use-toast";

export default function ProductDetailPage() {
  const params = useParams();
  const id = Number(params.id);
  const [, setLocation] = useLocation();
  const { addItem } = useCart();
  const { toast } = useToast();
  const [qty, setQty] = useState(1);
  const [activeImg, setActiveImg] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState(0);

  const { data: product, isLoading, isError } = useGetProduct(id, {
    query: { queryKey: getGetProductQueryKey(id), enabled: Number.isInteger(id) },
  });

  const { data: altData, isLoading: altLoading } = useGetProductAlternatives(id, {
    query: { queryKey: getGetProductAlternativesQueryKey(id), enabled: Number.isInteger(id) },
  });

  // 메인 이미지 + 추가 이미지 합쳐 중복 제거 (갤러리/상세 이미지 소스).
  const gallery = useMemo(() => {
    if (!product) return [];
    const all = [product.imageUrl, ...(product.images ?? [])].filter(
      (u): u is string => typeof u === "string" && u.length > 0,
    );
    return Array.from(new Set(all));
  }, [product]);

  useEffect(() => {
    setActiveImg(0);
    setSelectedOpt(0);
  }, [id]);

  if (isLoading) {
    return <div className="flex justify-center py-24"><Loader2 className="w-7 h-7 animate-spin text-gray-300" /></div>;
  }
  if (isError || !product) {
    return (
      <div className="text-center py-24 text-gray-400">
        <p className="text-sm">상품을 찾을 수 없습니다</p>
        <Link href="/" className="text-[#03C75A] text-sm mt-2 inline-block">홈으로</Link>
      </div>
    );
  }

  const options = product.options ?? [];
  const hasOptions = options.length > 0;
  const optIdx = hasOptions ? Math.min(selectedOpt, options.length - 1) : 0;
  const selectedOption = hasOptions ? options[optIdx] : null;
  const unitLogipick = selectedOption ? Math.ceil(selectedOption.price * 1.05) : product.logipickPrice;

  function handleAddToCart() {
    addItem(product!, qty, selectedOption ? { label: selectedOption.label, price: selectedOption.price } : undefined);
    toast({
      title: "장바구니에 담았습니다",
      description: `${product!.name}${selectedOption ? ` · ${selectedOption.label}` : ""} ${qty}개`,
    });
  }

  function handleBuyNow() {
    addItem(product!, qty, selectedOption ? { label: selectedOption.label, price: selectedOption.price } : undefined);
    setLocation("/cart");
  }

  return (
    <div className="bg-gray-50 min-h-full pb-28">
      <div className="max-w-4xl mx-auto">
        {/* Back */}
        <div className="px-4 sm:px-6 pt-4">
          <button onClick={() => window.history.back()} className="flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700">
            <ChevronLeft className="w-4 h-4" /> 뒤로
          </button>
        </div>

        <div className="md:flex md:gap-8 px-4 sm:px-6 pt-3">
          {/* Image gallery */}
          <div className="md:w-1/2">
            <div className="aspect-square rounded-2xl overflow-hidden bg-white border border-gray-100">
              <img
                src={assetUrl(gallery[activeImg] ?? product.imageUrl)}
                alt={product.name}
                className="w-full h-full object-cover"
                data-testid="img-product-main"
              />
            </div>
            {gallery.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                {gallery.map((src, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImg(i)}
                    data-testid={`button-thumb-${i}`}
                    className={`w-16 h-16 rounded-lg overflow-hidden shrink-0 border-2 transition-colors ${
                      i === activeImg ? "border-[#03C75A]" : "border-gray-100 hover:border-gray-200"
                    }`}
                  >
                    <img src={assetUrl(src)} alt={`${product.name} ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="md:w-1/2 mt-4 md:mt-0">
            <div className="flex items-center gap-2 mb-2">
              <span className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                product.source === "COUPANG" ? "bg-orange-100 text-orange-600" : "bg-green-100 text-green-600"
              }`}>
                {product.source === "COUPANG" ? "쿠팡" : "네이버"}
              </span>
              {product.brand && <span className="text-sm text-gray-500">{product.brand}</span>}
              {product.isNew && <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#03C75A] text-white">NEW</span>}
            </div>

            <h1 className="text-xl font-bold text-gray-900 leading-snug">{product.name}</h1>

            <div className="flex items-center gap-1 mt-2 text-sm">
              <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
              <span className="font-semibold text-gray-800">{product.rating.toFixed(1)}</span>
              <span className="text-gray-400">리뷰 {product.reviewCount.toLocaleString("ko-KR")}개</span>
            </div>

            <div className="mt-4 pt-4 border-t border-gray-100">
              {product.discountRate > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-red-500 font-bold text-lg">{product.discountRate}%</span>
                  <span className="text-sm text-gray-300 line-through">{formatWon(product.price)}</span>
                </div>
              )}
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-2xl font-extrabold text-gray-900">{formatWon(unitLogipick)}</span>
                <span className="text-xs text-gray-400">(로지픽 수수료 5% 포함)</span>
              </div>
            </div>

            {/* 구매 옵션 */}
            {hasOptions && (
              <div className="mt-5" data-testid="section-options">
                <span className="text-sm text-gray-600 block mb-2">구매 옵션</span>
                <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                  {options.map((opt, i) => (
                    <button
                      key={i}
                      onClick={() => setSelectedOpt(i)}
                      data-testid={`button-option-${i}`}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                        i === optIdx ? "border-[#03C75A] bg-[#03C75A]/5" : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <span className="text-sm text-gray-800 line-clamp-1">{opt.label}</span>
                      <span className="text-sm font-bold text-gray-900 shrink-0">{formatWon(Math.ceil(opt.price * 1.05))}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {product.description && (
              <p className="mt-4 text-sm text-gray-600 leading-relaxed">{product.description}</p>
            )}

            <a
              href={product.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600"
            >
              원본 상품 페이지 <ExternalLink className="w-3 h-3" />
            </a>

            {/* Qty */}
            <div className="mt-5 flex items-center gap-3">
              <span className="text-sm text-gray-600">수량</span>
              <div className="flex items-center border border-gray-200 rounded-lg">
                <button onClick={() => setQty(Math.max(1, qty - 1))} className="w-9 h-9 flex items-center justify-center text-gray-600 hover:bg-gray-50">
                  <Minus className="w-4 h-4" />
                </button>
                <span data-testid="text-qty" className="w-10 text-center text-sm font-bold">{qty}</span>
                <button onClick={() => setQty(qty + 1)} className="w-9 h-9 flex items-center justify-center text-gray-600 hover:bg-gray-50">
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <span className="ml-auto text-sm text-gray-500">
                합계 <span className="font-bold text-gray-900">{formatWon(unitLogipick * qty)}</span>
              </span>
            </div>
          </div>
        </div>

        {/* 상세정보 (stacked detail images) */}
        {gallery.length > 1 && (
          <div className="px-4 sm:px-6 pt-8" data-testid="section-detail-images">
            <h2 className="text-lg font-bold text-gray-900 mb-3">상세정보</h2>
            <div className="bg-white rounded-2xl overflow-hidden border border-gray-100">
              {gallery.map((src, i) => (
                <img
                  key={i}
                  src={assetUrl(src)}
                  alt={`${product.name} 상세 ${i + 1}`}
                  loading="lazy"
                  className="w-full block"
                />
              ))}
            </div>
          </div>
        )}

        {/* 필수 표기 정보 (spec table) */}
        {product.specs && product.specs.length > 0 && (
          <div className="px-4 sm:px-6 pt-8" data-testid="section-specs">
            <h2 className="text-lg font-bold text-gray-900 mb-3">필수 표기 정보</h2>
            <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden">
              <table className="w-full text-sm">
                <tbody>
                  {product.specs.map((sp, i) => (
                    <tr key={i} className="border-b border-gray-50 last:border-0">
                      <th className="bg-gray-50 text-left font-medium text-gray-600 align-top px-4 py-3 w-28 sm:w-44">
                        {sp.label}
                      </th>
                      <td className="text-gray-800 px-4 py-3 align-top whitespace-pre-line break-words">{sp.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* AI 대체 상품 추천 */}
        {(altLoading || altData) && (
          <div className="px-4 sm:px-6 pt-8" data-testid="section-alternatives">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-5 h-5 text-violet-500" />
              <h2 className="text-lg font-bold text-gray-900">대체 상품 추천</h2>
              {altData && altData.alternatives.length > 0 && (
                <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${
                  altData.aiPowered
                    ? "bg-violet-50 text-violet-600"
                    : "bg-gray-100 text-gray-500"
                }`}>
                  {altData.aiPowered ? "AI 추천" : "유사 상품"}
                </span>
              )}
            </div>
            {altLoading ? (
              <div className="flex items-center gap-2 text-sm text-gray-400 py-6">
                <Loader2 className="w-4 h-4 animate-spin" /> 대체 상품을 찾는 중...
              </div>
            ) : altData && altData.alternatives.length === 0 ? (
              <div className="flex items-center justify-center py-8 text-sm text-gray-400" data-testid="alternatives-empty">
                현재 추천 가능한 대체 상품이 없습니다.
              </div>
            ) : (
              <div className="space-y-2.5">
                {altData!.alternatives.map((alt) => (
                  <div
                    key={alt.product.id}
                    data-testid={`alt-${alt.product.id}`}
                    className="flex items-center gap-3 p-2.5 rounded-2xl border border-gray-100 hover:border-violet-200 hover:bg-violet-50/30 transition-colors"
                  >
                    <Link
                      href={`/product/${alt.product.id}`}
                      className="flex items-center gap-3 flex-1 min-w-0"
                    >
                      <img
                        src={assetUrl(alt.product.imageUrl)}
                        alt={alt.product.name}
                        className="w-16 h-16 rounded-xl object-cover bg-gray-50 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-900 line-clamp-1">{alt.product.name}</p>
                        <p className="text-xs text-violet-600 line-clamp-1 mt-0.5">{alt.reason}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-sm font-bold text-gray-900">{formatWon(alt.product.logipickPrice)}</span>
                          {alt.cheaper && alt.priceDiff > 0 && (
                            <span className="text-[11px] font-semibold text-emerald-600 inline-flex items-center gap-0.5">
                              <TrendingDown className="w-3 h-3" />
                              {alt.priceDiffRate}% 저렴
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>
                    <button
                      data-testid={`alt-add-cart-${alt.product.id}`}
                      onClick={() => {
                        addItem(alt.product, 1);
                        toast({
                          title: "장바구니에 담았습니다",
                          description: alt.product.name,
                        });
                      }}
                      className="shrink-0 h-9 px-3 rounded-xl border border-[#03C75A] text-[#03C75A] text-xs font-bold flex items-center gap-1 hover:bg-[#03C75A]/5 active:scale-[0.97] transition-all"
                    >
                      <ShoppingCart className="w-3.5 h-3.5" /> 담기
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Related */}
        {product.related.length > 0 && (
          <div className="px-4 sm:px-6 pt-8">
            <h2 className="text-lg font-bold text-gray-900 mb-3">함께 보면 좋은 상품</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {product.related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Sticky CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-gray-100 shadow-lg px-4 sm:px-6 py-3">
        <div className="max-w-4xl mx-auto flex gap-2">
          <button
            data-testid="button-add-cart"
            onClick={handleAddToCart}
            className="flex-1 h-12 rounded-2xl border-2 border-[#03C75A] text-[#03C75A] font-bold flex items-center justify-center gap-2 hover:bg-[#03C75A]/5 active:scale-[0.98] transition-all"
          >
            <ShoppingCart className="w-5 h-5" /> 장바구니
          </button>
          <button
            data-testid="button-buy-now"
            onClick={handleBuyNow}
            className="flex-1 h-12 rounded-2xl bg-[#03C75A] text-white font-bold flex items-center justify-center gap-2 hover:bg-[#02b350] active:scale-[0.98] transition-all"
          >
            <Check className="w-5 h-5" /> 바로 주문
          </button>
        </div>
      </div>
    </div>
  );
}
