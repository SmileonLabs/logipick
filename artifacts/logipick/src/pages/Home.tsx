import { Link } from "wouter";
import { useState } from "react";
import {
  useListCategories,
  useListProducts,
  useListEvents,
  getListCategoriesQueryKey,
  getListProductsQueryKey,
  getListEventsQueryKey,
} from "@workspace/api-client-react";
import { Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import ProductCard from "@/components/ProductCard";

export default function HomePage() {
  const { data: categories } = useListCategories({ query: { queryKey: getListCategoriesQueryKey() } });
  const { data: events } = useListEvents({ query: { queryKey: getListEventsQueryKey() } });
  const { data: featured, isLoading: loadingFeatured } = useListProducts(
    { featured: true, limit: 8 },
    { query: { queryKey: getListProductsQueryKey({ featured: true, limit: 8 }) } },
  );
  const { data: newProducts } = useListProducts(
    { isNew: true, limit: 8 },
    { query: { queryKey: getListProductsQueryKey({ isNew: true, limit: 8 }) } },
  );
  const { data: deals } = useListProducts(
    { onSale: true, sort: "rating", limit: 8 },
    { query: { queryKey: getListProductsQueryKey({ onSale: true, sort: "rating", limit: 8 }) } },
  );

  const [bannerIdx, setBannerIdx] = useState(0);
  const banners = events ?? [];
  const activeBanner = banners[bannerIdx];

  return (
    <div className="bg-gray-50 min-h-full pb-10">
      {/* Event banner carousel */}
      {activeBanner && (
        <div className="px-4 sm:px-6 pt-4">
          <div className="max-w-5xl mx-auto">
            <Link
              href={activeBanner.linkUrl ?? "#"}
              data-testid="banner-event"
              className="relative block rounded-2xl overflow-hidden h-36 sm:h-44"
              style={{ backgroundColor: activeBanner.bgColor }}
            >
              <div className="absolute inset-0 flex flex-col justify-center px-6 sm:px-10 text-white">
                <p className="text-xl sm:text-2xl font-extrabold mb-1">{activeBanner.title}</p>
                {activeBanner.subtitle && (
                  <p className="text-sm sm:text-base text-white/90">{activeBanner.subtitle}</p>
                )}
              </div>
              {banners.length > 1 && (
                <>
                  <button
                    onClick={(e) => { e.preventDefault(); setBannerIdx((bannerIdx - 1 + banners.length) % banners.length); }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/20 hover:bg-black/30 flex items-center justify-center"
                    aria-label="이전 배너"
                  >
                    <ChevronLeft className="w-5 h-5 text-white" />
                  </button>
                  <button
                    onClick={(e) => { e.preventDefault(); setBannerIdx((bannerIdx + 1) % banners.length); }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/20 hover:bg-black/30 flex items-center justify-center"
                    aria-label="다음 배너"
                  >
                    <ChevronRight className="w-5 h-5 text-white" />
                  </button>
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                    {banners.map((b, i) => (
                      <span
                        key={b.id}
                        className={`w-1.5 h-1.5 rounded-full ${i === bannerIdx ? "bg-white" : "bg-white/40"}`}
                      />
                    ))}
                  </div>
                </>
              )}
            </Link>
          </div>
        </div>
      )}

      {/* Categories */}
      <div className="px-4 sm:px-6 pt-5">
        <div className="max-w-5xl mx-auto">
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
            {(categories ?? []).map((c) => (
              <Link
                key={c.id}
                href={`/category/${c.slug}`}
                data-testid={`category-${c.slug}`}
                className="flex flex-col items-center gap-1.5 py-3 rounded-xl bg-white border border-gray-100 hover:border-[#03C75A]/40 hover:shadow-sm transition-all"
              >
                <span className="text-2xl">{c.icon ?? "📦"}</span>
                <span className="text-[11px] sm:text-xs font-medium text-gray-700 text-center leading-tight">{c.name}</span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Featured */}
      <Section title="로지픽 추천" subtitle="MD가 엄선한 B2B 인기 상품" to="/category/office">
        {loadingFeatured ? (
          <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-gray-300" /></div>
        ) : (
          <ProductGrid products={featured ?? []} />
        )}
      </Section>

      {/* Deals */}
      {(deals ?? []).length > 0 && (
        <Section title="🔥 특가 할인" subtitle="지금 할인 중인 상품">
          <ProductGrid products={deals ?? []} />
        </Section>
      )}

      {/* New */}
      {(newProducts ?? []).length > 0 && (
        <Section title="🆕 신상품" subtitle="새로 입점한 상품">
          <ProductGrid products={newProducts ?? []} />
        </Section>
      )}
    </div>
  );
}

function Section({ title, subtitle, to, children }: { title: string; subtitle?: string; to?: string; children: React.ReactNode }) {
  return (
    <section className="px-4 sm:px-6 pt-6">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-end justify-between mb-3">
          <div>
            <h2 className="text-lg font-bold text-gray-900">{title}</h2>
            {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
          </div>
          {to && (
            <Link href={to} className="text-xs text-gray-400 hover:text-gray-600 flex items-center">
              더보기 <ChevronRight className="w-3 h-3" />
            </Link>
          )}
        </div>
        {children}
      </div>
    </section>
  );
}

function ProductGrid({ products }: { products: { id: number }[] & any }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {products.map((p: any) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
