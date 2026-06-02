import { useParams, Link } from "wouter";
import { useState } from "react";
import {
  useListCategories,
  useListProducts,
  getListCategoriesQueryKey,
  getListProductsQueryKey,
  type ListProductsSort,
} from "@workspace/api-client-react";
import { Loader2, Search, SlidersHorizontal, PackageOpen } from "lucide-react";
import ProductCard from "@/components/ProductCard";

const SORT_OPTIONS: { value: ListProductsSort; label: string }[] = [
  { value: "popular", label: "인기순" },
  { value: "rating", label: "평점순" },
  { value: "price_asc", label: "낮은가격순" },
  { value: "price_desc", label: "높은가격순" },
  { value: "newest", label: "최신순" },
];

export default function CategoryPage() {
  const params = useParams();
  const slug = params.slug as string | undefined;

  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [sort, setSort] = useState<ListProductsSort>("popular");

  const { data: categories } = useListCategories({ query: { queryKey: getListCategoriesQueryKey() } });
  const current = categories?.find((c) => c.slug === slug);

  const queryParams = {
    ...(slug ? { categorySlug: slug } : {}),
    ...(search ? { search } : {}),
    sort,
  };
  const { data: products, isLoading } = useListProducts(queryParams, {
    query: { queryKey: getListProductsQueryKey(queryParams) },
  });

  return (
    <div className="bg-gray-50 min-h-full pb-10">
      {/* Header */}
      <div className="bg-white px-4 sm:px-6 pt-4 pb-4 shadow-sm">
        <div className="max-w-5xl mx-auto">
          {/* Category tabs */}
          <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 scrollbar-hide">
            <Link
              href="/category/all"
              className={`shrink-0 px-3 py-1.5 rounded-full text-sm font-medium border ${
                !current ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-600 border-gray-200"
              }`}
            >
              전체
            </Link>
            {(categories ?? []).map((c) => (
              <Link
                key={c.id}
                href={`/category/${c.slug}`}
                data-testid={`tab-category-${c.slug}`}
                className={`shrink-0 px-3 py-1.5 rounded-full text-sm font-medium border ${
                  current?.slug === c.slug
                    ? "bg-[#03C75A] text-white border-[#03C75A]"
                    : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
                }`}
              >
                {c.icon} {c.name}
              </Link>
            ))}
          </div>

          {/* Search */}
          <form
            onSubmit={(e) => { e.preventDefault(); setSearch(searchInput.trim()); }}
            className="relative mt-3"
          >
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              data-testid="input-search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="상품명 또는 브랜드 검색"
              className="w-full pl-9 pr-4 h-11 rounded-xl bg-gray-50 border border-gray-200 text-sm focus:bg-white focus:outline-none focus:border-[#03C75A]"
            />
          </form>
        </div>
      </div>

      {/* Sort + count */}
      <div className="px-4 sm:px-6 pt-4">
        <div className="max-w-5xl mx-auto">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h1 className="text-lg font-bold text-gray-900">
                {current ? `${current.icon} ${current.name}` : search ? `"${search}" 검색결과` : "전체 상품"}
              </h1>
              <p className="text-xs text-gray-400 mt-0.5">{products?.length ?? 0}개 상품</p>
            </div>
            <div className="flex items-center gap-1.5 text-gray-500">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <select
                data-testid="select-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value as ListProductsSort)}
                className="text-sm bg-transparent focus:outline-none cursor-pointer"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
          </div>

          {isLoading ? (
            <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-gray-300" /></div>
          ) : (products ?? []).length === 0 ? (
            <div className="text-center py-20 text-gray-400">
              <PackageOpen className="w-12 h-12 mx-auto mb-3 text-gray-200" />
              <p className="text-sm">조건에 맞는 상품이 없습니다</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {(products ?? []).map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
