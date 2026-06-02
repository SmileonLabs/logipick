import { Link } from "wouter";
import { Star, Plus, Check } from "lucide-react";
import { useState } from "react";
import type { Product } from "@workspace/api-client-react";
import { useCart } from "@/context/CartContext";
import { formatWon, assetUrl } from "@/lib/format";

export default function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart();
  const [added, setAdded] = useState(false);

  function handleAdd(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    addItem(product, 1);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1200);
  }

  return (
    <Link
      href={`/product/${product.id}`}
      data-testid={`card-product-${product.id}`}
      className="group block bg-white rounded-xl overflow-hidden border border-gray-100 hover:shadow-md transition-shadow"
    >
      <div className="relative aspect-square bg-gray-50 overflow-hidden">
        <img
          src={assetUrl(product.imageUrl)}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute top-2 left-2 flex flex-col gap-1">
          {product.isNew && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#03C75A] text-white">NEW</span>
          )}
          {product.discountRate > 0 && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-500 text-white">
              {product.discountRate}%
            </span>
          )}
        </div>
        <button
          onClick={handleAdd}
          data-testid={`button-add-cart-${product.id}`}
          aria-label="장바구니 담기"
          className={`absolute bottom-2 right-2 w-9 h-9 rounded-full flex items-center justify-center shadow-md transition-all active:scale-90 ${
            added ? "bg-[#03C75A] text-white" : "bg-white text-gray-700 hover:bg-gray-50"
          }`}
        >
          {added ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
        </button>
      </div>

      <div className="p-3">
        <div className="flex items-center gap-1 mb-1">
          <span
            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
              product.source === "COUPANG" ? "bg-orange-100 text-orange-600" : "bg-green-100 text-green-600"
            }`}
          >
            {product.source === "COUPANG" ? "쿠팡" : "네이버"}
          </span>
          {product.brand && <span className="text-[11px] text-gray-400 truncate">{product.brand}</span>}
        </div>
        <p className="text-sm text-gray-800 line-clamp-2 leading-snug min-h-[2.5rem]">{product.name}</p>
        <div className="mt-1.5 flex items-baseline gap-1">
          {product.discountRate > 0 && (
            <span className="text-xs text-red-500 font-bold">{product.discountRate}%</span>
          )}
          <span className="text-base font-extrabold text-gray-900">{formatWon(product.logipickPrice)}</span>
        </div>
        <div className="mt-1 flex items-center gap-1 text-[11px] text-gray-400">
          <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
          <span className="text-gray-600 font-medium">{product.rating.toFixed(1)}</span>
          <span>리뷰 {product.reviewCount.toLocaleString("ko-KR")}</span>
        </div>
      </div>
    </Link>
  );
}
