import { useEffect, useRef, useState } from "react";
import { useLocation, Link } from "wouter";
import BookmarkletButton from "@/components/BookmarkletButton";
import {
  useImportProductData,
  useExtractProductInfo,
  useCompareProductPrices,
  getCompareProductPricesQueryKey,
  type ExtractedProduct,
  type ImportProductInputSource,
  type PriceCompareItem,
} from "@workspace/api-client-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Loader2,
  AlertCircle,
  ShoppingCart,
  DownloadCloud,
  Smartphone,
  MousePointerClick,
  CheckCircle2,
  Star,
  ExternalLink,
  Download,
  Plus,
  ClipboardCheck,
  Link2,
  ChevronDown,
  X,
  ArrowLeft,
  Clock,
  History,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { formatWon } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";

type Preview = {
  id: number | null;
  productName: string;
  originalPrice: number;
  logipickPrice: number;
  source: ImportProductInputSource;
  imageUrl: string | null;
  images: string[];
  options: { label: string; price: number }[];
  specs: { label: string; value: string }[];
  url: string;
  brand: string | null;
  description: string | null;
  rating: number | null;
  reviewCount: number | null;
};

// ─── Import Drafts ────────────────────────────────────────────────────────────
const DRAFT_KEY = "logipick_import_drafts";
const MAX_DRAFTS = 30;

type ImportDraft = {
  draftId: string;
  importedAt: string;
  preview: Preview;
};

function draftLoad(): ImportDraft[] {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as ImportDraft[]) : [];
  } catch {
    return [];
  }
}

function draftUpsert(preview: Preview): ImportDraft[] {
  const drafts = draftLoad();
  const idx = drafts.findIndex((d) => d.draftId === preview.url);
  const entry: ImportDraft = { draftId: preview.url, importedAt: new Date().toISOString(), preview };
  if (idx >= 0) {
    drafts[idx] = entry;
  } else {
    drafts.unshift(entry);
    if (drafts.length > MAX_DRAFTS) drafts.length = MAX_DRAFTS;
  }
  localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
  return drafts;
}

function draftRemove(draftId: string): ImportDraft[] {
  const drafts = draftLoad().filter((d) => d.draftId !== draftId);
  localStorage.setItem(DRAFT_KEY, JSON.stringify(drafts));
  return drafts;
}

function draftClear(): void {
  localStorage.removeItem(DRAFT_KEY);
}

function relTimeAgo(iso: string): string {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return "방금 전";
  if (diff < 3600) return `${Math.floor(diff / 60)}분 전`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}시간 전`;
  return `${Math.floor(diff / 86400)}일 전`;
}
// ─────────────────────────────────────────────────────────────────────────────

const SUPPORTED_HOST = /(^|\.)(coupang\.com|naver\.com)$/;

function hostOf(raw: string): string | null {
  try {
    return new URL(raw).hostname;
  } catch {
    return null;
  }
}

function firstUrlIn(text: string): string | null {
  const m = text.match(/https?:\/\/[^\s"']+/);
  return m ? m[0] : null;
}

function decodeHashData(): unknown | null {
  const hash = window.location.hash;
  if (!hash.startsWith("#")) return null;
  const params = new URLSearchParams(hash.slice(1));
  const data = params.get("data");
  if (!data) return null;
  try {
    const json = decodeURIComponent(escape(atob(decodeURIComponent(data))));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function clearLocationExtras() {
  // Strip hash/query so a refresh doesn't re-import.
  window.history.replaceState(null, "", window.location.pathname);
}

export default function ImportPage() {
  const { addImported } = useCart();
  const importData = useImportProductData();
  const extractInfo = useExtractProductInfo();
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const [preview, setPreview] = useState<Preview | null>(null);
  const [drafts, setDrafts] = useState<ImportDraft[]>(draftLoad);
  const [quantity, setQuantity] = useState(1);
  const [optionInfo, setOptionInfo] = useState("");
  const [selectedOpt, setSelectedOpt] = useState(0);
  const [error, setError] = useState("");
  const [clipboardCandidate, setClipboardCandidate] = useState<string | null>(null);
  const [pasteUrl, setPasteUrl] = useState("");
  const [showPaste, setShowPaste] = useState(false);
  const [compareIdx, setCompareIdx] = useState(-1); // -1 = 원본 상품, 0+ = Naver 비교 결과

  const ranIncoming = useRef(false);
  const lastClipChecked = useRef<string>("");

  // 가격 비교: 상품 미리보기가 뜨면 자동으로 네이버 쇼핑 검색 (fail-open).
  const compareParams = { keyword: preview?.productName ?? "" };
  const compareQuery = useCompareProductPrices(
    compareParams,
    { query: { queryKey: getCompareProductPricesQueryKey(compareParams), enabled: !!preview, staleTime: 1000 * 60 * 5, retry: false } },
  );

  function setPreviewFromExtracted(e: ExtractedProduct, url: string) {
    const newPreview: Preview = {
      id: e.id ?? null,
      productName: e.productName,
      originalPrice: e.originalPrice,
      logipickPrice: e.logipickPrice,
      source: e.source as ImportProductInputSource,
      imageUrl: e.imageUrl ?? null,
      images: e.images ?? [],
      options: e.options ?? [],
      specs: e.specs ?? [],
      url,
      brand: e.brand ?? null,
      description: e.description ?? null,
      rating: e.rating ?? null,
      reviewCount: e.reviewCount ?? null,
    };
    setPreview(newPreview);
    setSelectedOpt(0);
    setCompareIdx(-1);
    setDrafts(draftUpsert(newPreview));
  }

  function importFromUrl(rawUrl: string) {
    const trimmed = rawUrl.trim();
    const host = hostOf(trimmed);
    if (!host || !SUPPORTED_HOST.test(host)) {
      setError("쿠팡 또는 네이버 상품 URL만 지원합니다");
      return;
    }
    const isCoupang = /coupang\.com/.test(host);
    setError("");
    extractInfo.mutate(
      { data: { url: trimmed } },
      {
        onSuccess: (data) => setPreviewFromExtracted(data, trimmed),
        onError: () =>
          setError(
            isCoupang
              ? "쿠팡은 URL 붙여넣기를 지원하지 않습니다. PC 크롬에서 '담기 버튼'(북마크릿)을 사용해주세요."
              : "네이버 상품 정보를 가져오지 못했습니다. 사이트에서 자동 수집을 차단했을 수 있습니다. PC에서 '담기 버튼'(북마크릿)을 이용하거나, 네이버 상품 상세 페이지 URL이 맞는지 확인 후 다시 시도해주세요.",
          ),
      },
    );
  }

  // Clipboard auto-detection: when page becomes visible again, check for Coupang/Naver URLs.
  useEffect(() => {
    async function checkClipboard() {
      if (!navigator.clipboard?.readText) return;
      try {
        const text = await navigator.clipboard.readText();
        const candidate = firstUrlIn(text) || text.trim();
        if (candidate === lastClipChecked.current) return;
        lastClipChecked.current = candidate;
        const host = hostOf(candidate);
        if (host && SUPPORTED_HOST.test(host)) {
          setClipboardCandidate(candidate);
        }
      } catch {
        // Permission denied or not available — silent.
      }
    }
    const onVisibility = () => { if (document.visibilityState === "visible") checkClipboard(); };
    document.addEventListener("visibilitychange", onVisibility);
    checkClipboard();
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Handle incoming data from bookmarklet (#data=) or share target / paste (?url=/?text=).
  useEffect(() => {
    if (ranIncoming.current) return;
    ranIncoming.current = true;

    const hashData = decodeHashData();
    if (hashData && typeof hashData === "object") {
      const d = hashData as Record<string, unknown>;
      const url = typeof d.url === "string" ? d.url : "";
      const productName = typeof d.productName === "string" ? d.productName : "";
      const originalPrice = typeof d.originalPrice === "number" ? d.originalPrice : Number(d.originalPrice);
      const source = d.source === "COUPANG" || d.source === "NAVER" ? d.source : null;
      const imageUrl = typeof d.imageUrl === "string" ? d.imageUrl : null;
      const images = Array.isArray(d.images)
        ? d.images.filter((u): u is string => typeof u === "string")
        : [];
      const options = Array.isArray(d.options)
        ? d.options
            .filter(
              (o): o is { label: string; price: number } =>
                !!o && typeof o === "object" && typeof (o as { label?: unknown }).label === "string",
            )
            .map((o) => ({ label: o.label, price: Number((o as { price?: unknown }).price) || 0 }))
        : [];
      const specs = Array.isArray(d.specs)
        ? d.specs
            .filter(
              (sp): sp is { label: string; value: string } =>
                !!sp &&
                typeof sp === "object" &&
                typeof (sp as { label?: unknown }).label === "string" &&
                typeof (sp as { value?: unknown }).value === "string",
            )
            .map((sp) => ({ label: sp.label, value: sp.value }))
        : [];
      const brand = typeof d.brand === "string" ? d.brand : null;
      const description = typeof d.description === "string" ? d.description : null;
      const rating =
        typeof d.rating === "number" ? d.rating : d.rating != null && !isNaN(Number(d.rating)) ? Number(d.rating) : null;
      const reviewCount =
        typeof d.reviewCount === "number"
          ? d.reviewCount
          : d.reviewCount != null && !isNaN(Number(d.reviewCount))
            ? Number(d.reviewCount)
            : null;
      clearLocationExtras();
      if (!url || !productName || !originalPrice || !source) {
        setError("가져온 상품 정보가 올바르지 않습니다. 다시 시도해주세요.");
        return;
      }
      importData.mutate(
        { data: { productName, originalPrice, imageUrl, images, options, specs, source, url, brand, description, rating, reviewCount } },
        {
          onSuccess: (data) => setPreviewFromExtracted(data, url),
          onError: () => setError("상품 가져오기에 실패했습니다. 다시 시도해주세요."),
        },
      );
      return;
    }

    const search = new URLSearchParams(window.location.search);
    const shared = search.get("url") || search.get("shared") || search.get("text") || "";
    if (shared) {
      const candidate = firstUrlIn(shared) || shared;
      clearLocationExtras();
      importFromUrl(candidate);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleAddToCart() {
    if (!preview) return;
    const compareItems = compareQuery.data?.items ?? [];
    const altItem: PriceCompareItem | null = compareIdx >= 0 ? (compareItems[compareIdx] ?? null) : null;

    if (altItem) {
      // 네이버 비교 상품 선택 시
      addImported(
        {
          name: altItem.title,
          price: altItem.price,
          logipickPrice: altItem.logipickPrice,
          imageUrl: altItem.image,
          source: "NAVER",
          externalUrl: altItem.link,
          optionInfo: null,
          productId: null,
        },
        quantity,
      );
      toast({ title: "장바구니에 담았습니다", description: `${altItem.title} · ${altItem.mallName}` });
    } else {
      // 원본 상품 선택 시
      const opts = preview.options ?? [];
      const sel = opts.length > 0 ? opts[Math.min(selectedOpt, opts.length - 1)] : null;
      addImported(
        {
          name: preview.productName,
          price: sel ? sel.price : preview.originalPrice,
          logipickPrice: sel ? Math.ceil(sel.price * 1.05) : preview.logipickPrice,
          imageUrl: preview.imageUrl ?? "",
          source: preview.source,
          externalUrl: preview.url,
          optionInfo: sel ? sel.label : optionInfo.trim() || null,
          productId: preview.id,
        },
        quantity,
      );
      toast({ title: "장바구니에 담았습니다", description: preview.productName });
    }
    setLocation("/cart");
  }

  const busy = importData.isPending || extractInfo.isPending;

  const pOptions = preview?.options ?? [];
  const pHasOpt = pOptions.length > 0;
  const pIdx = pHasOpt ? Math.min(selectedOpt, pOptions.length - 1) : 0;
  const pSel = pHasOpt ? pOptions[pIdx] : null;
  const pUnitLogipick = pSel ? Math.ceil(pSel.price * 1.05) : preview?.logipickPrice ?? 0;
  const pUnitOriginal = pSel ? pSel.price : preview?.originalPrice ?? 0;

  return (
    <div className="bg-gray-50 min-h-full pb-28">
      <div className="bg-white px-4 sm:px-6 pt-5 pb-5 shadow-sm">
        <h1 className="text-lg font-bold text-gray-900">AI CART</h1>
        <p className="text-sm text-gray-500 mt-1">
          쿠팡·네이버 상품을 클릭 한 번으로 로지픽 장바구니에 담으세요.
        </p>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-4 space-y-4">
        {/* Clipboard detection banner */}
        {clipboardCandidate && !preview && !busy && (() => {
          const isCoupangClip = /coupang\.com/.test(clipboardCandidate);
          return (
            <div className={`bg-white rounded-2xl shadow-sm p-4 border-2 ${isCoupangClip ? "border-orange-400" : "border-[#03C75A]"}`}>
              <div className="flex items-start gap-3">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${isCoupangClip ? "bg-orange-50" : "bg-[#03C75A]/10"}`}>
                  <ClipboardCheck className={`w-5 h-5 ${isCoupangClip ? "text-orange-500" : "text-[#03C75A]"}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-800">
                    {isCoupangClip ? "쿠팡 URL 감지됨" : "네이버 URL 감지됨"}
                  </p>
                  <p className="text-[11px] text-gray-400 truncate mt-0.5">{clipboardCandidate}</p>
                  {isCoupangClip ? (
                    <p className="text-[11px] text-orange-600 mt-2">
                      쿠팡은 URL 붙여넣기를 지원하지 않습니다. PC 크롬에서 '담기 버튼'(북마크릿)을 사용해주세요.
                    </p>
                  ) : (
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={() => { importFromUrl(clipboardCandidate); setClipboardCandidate(null); }}
                        className="flex-1 h-9 rounded-xl bg-[#03C75A] text-white text-sm font-bold hover:bg-[#02b350] active:scale-[0.98] transition-all"
                      >
                        이 상품 가져오기
                      </button>
                    </div>
                  )}
                </div>
                <button
                  onClick={() => setClipboardCandidate(null)}
                  className="h-8 w-8 flex items-center justify-center rounded-xl border border-gray-200 text-gray-400 hover:bg-gray-50 transition-all shrink-0 mt-0.5"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })()}

        {/* Manual URL paste panel */}
        {!preview && (
          <div className="bg-white rounded-2xl shadow-sm">
            <button
              onClick={() => setShowPaste(!showPaste)}
              className="w-full flex items-center gap-2 px-4 py-3.5 text-sm text-gray-500 hover:text-gray-700 transition-colors"
            >
              <Link2 className="w-4 h-4 shrink-0" />
              <span>URL로 직접 가져오기</span>
              <ChevronDown className={`w-4 h-4 ml-auto transition-transform ${showPaste ? "rotate-180" : ""}`} />
            </button>
            {showPaste && (
              <div className="px-4 pb-4 flex gap-2">
                <Input
                  autoFocus
                  placeholder="https://www.coupang.com/vp/products/..."
                  value={pasteUrl}
                  onChange={(e) => setPasteUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && pasteUrl.trim()) {
                      importFromUrl(pasteUrl.trim());
                      setPasteUrl("");
                      setShowPaste(false);
                    }
                  }}
                  className="flex-1 text-sm h-10 rounded-xl border-gray-200"
                />
                <button
                  onClick={() => { if (pasteUrl.trim()) { importFromUrl(pasteUrl.trim()); setPasteUrl(""); setShowPaste(false); } }}
                  disabled={!pasteUrl.trim() || busy}
                  className="h-10 px-4 rounded-xl bg-[#03C75A] text-white text-sm font-bold disabled:opacity-40 hover:bg-[#02b350] active:scale-[0.98] transition-all shrink-0"
                >
                  가져오기
                </button>
              </div>
            )}
          </div>
        )}

        {/* Loading incoming */}
        {busy && !preview && (
          <div className="bg-white rounded-2xl shadow-sm p-8 text-center text-gray-500">
            <Loader2 className="w-8 h-8 mx-auto mb-3 animate-spin text-[#03C75A]" />
            <p className="text-sm">상품 정보를 가져오는 중...</p>
          </div>
        )}

        {/* Error */}
        {error && !preview && (
          <div className="bg-red-50 border border-red-100 rounded-2xl p-4 text-sm text-red-600 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Preview card */}
        {preview && (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden" data-testid="import-preview">
            <div className="px-4 pt-4 pb-2 flex items-center gap-2">
              <button
                onClick={() => { setPreview(null); setError(""); setShowPaste(false); }}
                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-100 text-gray-400 transition-colors shrink-0"
                title="목록으로"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <span className="flex items-center gap-1.5 text-[#03C75A] text-sm font-semibold">
                <CheckCircle2 className="w-4 h-4" /> 가져온 상품
              </span>
            </div>
            <div className="flex gap-3 px-4 pb-4">
              {preview.imageUrl ? (
                <img src={preview.imageUrl} alt={preview.productName} className="w-24 h-24 rounded-xl object-cover shrink-0 bg-gray-100" />
              ) : (
                <div className="w-24 h-24 rounded-xl bg-gray-100 shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                    preview.source === "COUPANG" ? "bg-orange-100 text-orange-600" : "bg-green-100 text-green-600"
                  }`}>
                    {preview.source === "COUPANG" ? "쿠팡" : "네이버"}
                  </span>
                  {preview.brand && <span className="text-[11px] text-gray-500">{preview.brand}</span>}
                </div>
                <p className="text-sm font-medium text-gray-900 line-clamp-2 mt-1">{preview.productName}</p>
                {preview.rating != null && preview.rating > 0 && (
                  <div className="flex items-center gap-1 mt-1 text-[11px]">
                    <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                    <span className="font-semibold text-gray-700">{preview.rating.toFixed(1)}</span>
                    {preview.reviewCount != null && preview.reviewCount > 0 && (
                      <span className="text-gray-400">리뷰 {preview.reviewCount.toLocaleString("ko-KR")}개</span>
                    )}
                  </div>
                )}
                <div className="mt-1">
                  {pUnitOriginal !== pUnitLogipick && (
                    <span className="text-xs text-gray-300 line-through mr-1.5">{formatWon(pUnitOriginal)}</span>
                  )}
                  <span className="text-base font-bold text-gray-900">{formatWon(pUnitLogipick)}</span>
                  <span className="text-[11px] text-gray-400 ml-1">(수수료 5% 포함)</span>
                </div>
              </div>
            </div>

            {preview.description && (
              <div className="px-4 pb-3 -mt-1">
                <p className="text-xs text-gray-500 leading-relaxed line-clamp-3">{preview.description}</p>
              </div>
            )}

            {preview.images.length > 1 && (
              <div className="px-4 pb-3 flex gap-2 overflow-x-auto">
                {preview.images.slice(0, 6).map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt={`${preview.productName} ${i + 1}`}
                    className="w-14 h-14 rounded-lg object-cover shrink-0 bg-gray-100 border border-gray-100"
                  />
                ))}
              </div>
            )}

            <div className="border-t border-gray-50 px-4 py-3 flex items-center gap-2">
              {preview.id != null && (
                <Link
                  href={`/product/${preview.id}`}
                  data-testid="link-import-detail"
                  className="flex-1 h-9 rounded-xl border border-[#03C75A] text-[#03C75A] text-sm font-semibold flex items-center justify-center gap-1 hover:bg-[#03C75A]/5 transition-colors"
                >
                  로지픽 상세보기
                </Link>
              )}
              <a
                href={preview.url}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="link-import-external"
                className="flex-1 h-9 rounded-xl border border-gray-200 text-gray-500 text-sm font-medium flex items-center justify-center gap-1 hover:bg-gray-50 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" /> 원본 보기
              </a>
            </div>

            {pHasOpt && (
              <div className="border-t border-gray-50 px-4 py-3" data-testid="section-import-options">
                <span className="text-xs text-gray-500 mb-2 block">구매 옵션</span>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {pOptions.map((opt, i) => (
                    <button
                      key={i}
                      onClick={() => setSelectedOpt(i)}
                      data-testid={`button-import-option-${i}`}
                      className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                        i === pIdx ? "border-[#03C75A] bg-[#03C75A]/5" : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <span className="text-sm text-gray-800 line-clamp-1">{opt.label}</span>
                      <span className="text-sm font-bold text-gray-900 shrink-0">{formatWon(Math.ceil(opt.price * 1.05))}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {preview.specs.length > 0 && (
              <div className="border-t border-gray-50 px-4 py-3" data-testid="section-import-specs">
                <span className="text-xs text-gray-500 mb-2 block">필수 표기 정보</span>
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                  {preview.specs.map((sp, i) => (
                    <div key={i} className="flex gap-2 text-xs">
                      <span className="text-gray-500 shrink-0 w-24 break-words">{sp.label}</span>
                      <span className="text-gray-800 break-words">{sp.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="border-t border-gray-50 px-4 py-3 grid grid-cols-2 gap-2">
              {!pHasOpt && (
                <div>
                  <Label htmlFor="opt" className="text-xs text-gray-500 mb-1 block">옵션 (선택)</Label>
                  <Input
                    id="opt"
                    data-testid="input-option"
                    placeholder="예: 블랙, XL"
                    value={optionInfo}
                    onChange={(e) => setOptionInfo(e.target.value)}
                    className="border-gray-200 bg-gray-50 text-sm h-10 rounded-xl"
                  />
                </div>
              )}
              <div className={pHasOpt ? "col-span-2" : ""}>
                <Label htmlFor="qty" className="text-xs text-gray-500 mb-1 block">수량</Label>
                <Input
                  id="qty"
                  data-testid="input-qty"
                  type="number"
                  min={1}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                  className="border-gray-200 bg-gray-50 text-sm h-10 rounded-xl"
                />
              </div>
            </div>

            <div className="px-4 pb-4">
              <button
                data-testid="button-add-to-cart"
                onClick={handleAddToCart}
                className="w-full h-12 rounded-2xl bg-[#03C75A] text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-[#02b350] active:scale-[0.98] transition-all"
              >
                <ShoppingCart className="w-5 h-5" /> 장바구니에 담기
              </button>
            </div>
          </div>
        )}

        {/* 가격 비교 섹션 — preview가 있을 때만 표시 */}
        {preview && (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <div className="px-4 pt-4 pb-2 flex items-center gap-2">
              <span className="text-sm font-semibold text-gray-800">가격 비교</span>
              {compareQuery.isFetching && <Loader2 className="w-3.5 h-3.5 animate-spin text-gray-400" />}
              {compareQuery.data?.available === false && (
                <span className="text-[11px] text-gray-400">(네이버 API 미설정)</span>
              )}
            </div>

            {/* 원본 상품 */}
            <button
              onClick={() => setCompareIdx(-1)}
              className={`w-full flex items-center gap-3 px-4 py-3 transition-colors text-left ${
                compareIdx === -1 ? "bg-[#03C75A]/5 border-l-2 border-[#03C75A]" : "hover:bg-gray-50"
              }`}
            >
              <div className="w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5
                  transition-colors"
                style={{ borderColor: compareIdx === -1 ? "#03C75A" : "#d1d5db" }}>
                {compareIdx === -1 && <div className="w-2 h-2 rounded-full bg-[#03C75A]" />}
              </div>
              {preview.imageUrl ? (
                <img src={preview.imageUrl} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0 bg-gray-100" />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-gray-100 shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                    preview.source === "COUPANG" ? "bg-orange-100 text-orange-600" : "bg-green-100 text-green-600"
                  }`}>
                    {preview.source === "COUPANG" ? "쿠팡" : "네이버"} · 현재 상품
                  </span>
                </div>
                <p className="text-xs text-gray-700 line-clamp-1">{preview.productName}</p>
              </div>
              <span className="text-sm font-bold text-gray-900 shrink-0">{formatWon(pUnitLogipick)}</span>
            </button>

            {/* 네이버 쇼핑 비교 결과 */}
            {compareQuery.isFetching && (
              <div className="px-4 py-3 text-xs text-gray-400 flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                네이버 쇼핑에서 가격 비교 중...
              </div>
            )}
            {!compareQuery.isFetching && compareQuery.data?.items.map((item, i) => {
              const cheaper = item.logipickPrice < pUnitLogipick;
              const diff = pUnitLogipick - item.logipickPrice;
              return (
                <button
                  key={i}
                  onClick={() => setCompareIdx(i)}
                  className={`w-full flex items-center gap-3 px-4 py-3 transition-colors text-left border-t border-gray-50 ${
                    compareIdx === i ? "bg-[#03C75A]/5 border-l-2 border-[#03C75A]" : "hover:bg-gray-50"
                  }`}
                >
                  <div className="w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 mt-0.5"
                    style={{ borderColor: compareIdx === i ? "#03C75A" : "#d1d5db" }}>
                    {compareIdx === i && <div className="w-2 h-2 rounded-full bg-[#03C75A]" />}
                  </div>
                  {item.image ? (
                    <img src={item.image} alt="" className="w-10 h-10 rounded-lg object-cover shrink-0 bg-gray-100" />
                  ) : (
                    <div className="w-10 h-10 rounded-lg bg-gray-100 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-green-100 text-green-600">
                        {item.mallName}
                      </span>
                      {cheaper && diff > 0 && (
                        <span className="text-[10px] font-bold text-red-500">
                          {formatWon(diff)} 저렴
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-700 line-clamp-1">{item.title}</p>
                  </div>
                  <span className={`text-sm font-bold shrink-0 ${cheaper ? "text-red-500" : "text-gray-900"}`}>
                    {formatWon(item.logipickPrice)}
                  </span>
                </button>
              );
            })}

            {!compareQuery.isFetching && compareQuery.data?.available && compareQuery.data.items.length === 0 && (
              <p className="px-4 pb-3 text-xs text-gray-400">비교 가능한 네이버 쇼핑 상품이 없습니다.</p>
            )}

            {compareIdx >= 0 && (
              <div className="px-4 py-2 bg-[#03C75A]/5 border-t border-[#03C75A]/20">
                <p className="text-xs text-[#03C75A] font-semibold">
                  ✓ 네이버 상품으로 장바구니에 담깁니다
                </p>
              </div>
            )}
          </div>
        )}

        {/* 가져온 상품 목록 (drafts) */}
        {!preview && drafts.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <div className="px-4 pt-4 pb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-gray-400" />
                <span className="text-sm font-semibold text-gray-800">가져온 상품 목록</span>
                <span className="bg-gray-100 text-gray-500 text-[11px] font-bold px-1.5 py-0.5 rounded-full">{drafts.length}</span>
              </div>
              <button
                onClick={() => { draftClear(); setDrafts([]); }}
                className="text-[11px] text-gray-400 hover:text-red-400 transition-colors px-1 py-0.5"
              >
                전체 삭제
              </button>
            </div>
            <div className="divide-y divide-gray-50">
              {drafts.map((d) => (
                <div
                  key={d.draftId}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors cursor-pointer group"
                  onClick={() => {
                    setPreview(d.preview);
                    setSelectedOpt(0);
                    setCompareIdx(-1);
                    setError("");
                  }}
                >
                  {d.preview.imageUrl ? (
                    <img
                      src={d.preview.imageUrl}
                      alt={d.preview.productName}
                      className="w-12 h-12 rounded-xl object-cover shrink-0 bg-gray-100"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-gray-100 shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                        d.preview.source === "COUPANG"
                          ? "bg-orange-100 text-orange-600"
                          : "bg-green-100 text-green-600"
                      }`}>
                        {d.preview.source === "COUPANG" ? "쿠팡" : "네이버"}
                      </span>
                      <span className="text-[10px] text-gray-400 flex items-center gap-0.5">
                        <Clock className="w-2.5 h-2.5" /> {relTimeAgo(d.importedAt)}
                      </span>
                    </div>
                    <p className="text-sm text-gray-800 font-medium line-clamp-1">{d.preview.productName}</p>
                    <p className="text-sm font-bold text-gray-900">{formatWon(d.preview.logipickPrice)}</p>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setDrafts(draftRemove(d.draftId));
                    }}
                    className="w-7 h-7 flex items-center justify-center rounded-lg opacity-0 group-hover:opacity-100 hover:bg-gray-100 text-gray-400 transition-all shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Coupang / Naver shortcuts */}
        <div className="bg-white rounded-2xl shadow-sm p-4">
          <p className="text-sm font-semibold text-gray-800 mb-3">쇼핑 바로가기</p>
          <div className="grid grid-cols-2 gap-3">
            <a
              href="https://www.coupang.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl border border-orange-200 bg-orange-50 hover:bg-orange-100 transition-colors"
            >
              <div className="flex items-center gap-2">
                <span className="text-xl">🛒</span>
                <span className="text-sm font-semibold text-orange-700">쿠팡</span>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-orange-400 shrink-0" />
            </a>
            <a
              href="https://shopping.naver.com"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl border border-green-200 bg-green-50 hover:bg-green-100 transition-colors"
            >
              <div className="flex items-center gap-2">
                <span className="text-xl">🟢</span>
                <span className="text-sm font-semibold text-green-700">네이버쇼핑</span>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-green-500 shrink-0" />
            </a>
          </div>
          <p className="text-[11px] text-gray-400 mt-2">
            원하는 상품 페이지에서 북마크 버튼을 누르면 바로 AI CART에 담깁니다.
          </p>
        </div>

        {/* Bookmarklet install (desktop) */}
        <BookmarkletCard />

        {/* Mobile share guide */}
        <div className="bg-white rounded-2xl shadow-sm p-4">
          <div className="flex items-center gap-2 mb-2">
            <Smartphone className="w-4 h-4 text-gray-500" />
            <p className="text-sm font-semibold text-gray-800">모바일에서 사용하기</p>
          </div>
          <div className="text-xs text-gray-500 space-y-2">
            <div className="bg-[#03C75A]/8 border border-[#03C75A]/20 rounded-xl p-3 text-gray-700">
              <b className="text-[#03C75A]">✓ 추천 방법 (iOS · Android 모두 작동)</b><br />
              쿠팡·네이버 앱에서 상품 URL을 <b>복사</b>한 뒤 로지픽으로 돌아오면,<br />
              화면 상단에 <b>「이 상품 가져오기」</b> 버튼이 자동으로 나타납니다.
            </div>
            <p className="font-semibold text-gray-600 pt-1">Android Chrome 브라우저에서 공유하기</p>
            <ol className="space-y-1 list-decimal list-inside">
              <li>Chrome으로 쿠팡·네이버 상품 페이지 접속</li>
              <li>브라우저 공유 버튼 → 공유 대상에서 <b>로지픽</b> 선택</li>
              <li>※ 로지픽이 홈 화면에 설치된 경우에만 목록에 표시됨</li>
            </ol>
          </div>
        </div>

        {/* PWA Install */}
        <PwaInstallCard />
      </div>
    </div>
  );
}

function PwaInstallCard() {
  const [installPrompt, setInstallPrompt] = useState<(Event & { prompt: () => Promise<void> }) | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => { e.preventDefault(); setInstallPrompt(e as Event & { prompt: () => Promise<void> }); };
    const doneHandler = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", doneHandler);
    return () => { window.removeEventListener("beforeinstallprompt", handler); window.removeEventListener("appinstalled", doneHandler); };
  }, []);

  return (
    <div className="bg-white rounded-2xl shadow-sm p-4">
      <div className="flex items-center gap-2 mb-3">
        <Download className="w-4 h-4 text-[#03C75A]" />
        <p className="text-sm font-semibold text-gray-800">로지픽 앱 설치</p>
      </div>

      {installed ? (
        <div className="flex items-center gap-2 text-sm text-[#03C75A] font-semibold py-2">
          <CheckCircle2 className="w-4 h-4" /> 설치 완료! 홈 화면에서 바로 실행하세요.
        </div>
      ) : installPrompt ? (
        <button
          onClick={async () => { await installPrompt.prompt(); setInstallPrompt(null); }}
          className="w-full flex items-center justify-center gap-2 h-10 rounded-xl bg-[#03C75A] text-white text-sm font-bold hover:bg-[#02b350] active:scale-[0.98] transition-all mb-3"
        >
          <Download className="w-4 h-4" /> 지금 바로 설치하기 (Android / PC)
        </button>
      ) : null}

      <div className="space-y-3">
        {/* Android */}
        <div className="rounded-xl border border-gray-100 p-3">
          <p className="text-xs font-semibold text-gray-700 mb-1.5">🤖 Android (크롬)</p>
          <ol className="text-[11px] text-gray-500 space-y-1 list-decimal list-inside">
            <li>크롬으로 로지픽 접속</li>
            <li>주소창 우측 설치(⊕) 아이콘 탭 또는 메뉴(⋮) → <b>앱 설치</b></li>
            <li>「설치」 버튼 탭 → 홈 화면에 아이콘 추가</li>
          </ol>
        </div>
        {/* iOS */}
        <div className="rounded-xl border border-gray-100 p-3">
          <p className="text-xs font-semibold text-gray-700 mb-1.5">🍎 iPhone / iPad (사파리)</p>
          <ol className="text-[11px] text-gray-500 space-y-1 list-decimal list-inside">
            <li>Safari로 로지픽 접속 (크롬·카카오 앱 불가)</li>
            <li>하단 공유 버튼 (□↑) 탭</li>
            <li><Plus className="inline w-3 h-3" /> <b>홈 화면에 추가</b> 선택 → 추가</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

function BookmarkletCard() {
  return (
    <div className="bg-white rounded-2xl shadow-sm p-4">
      <div className="flex items-center gap-2 mb-2">
        <DownloadCloud className="w-4 h-4 text-gray-500" />
        <p className="text-sm font-semibold text-gray-800">데스크톱: 담기 버튼 설치</p>
      </div>
      <p className="text-xs text-gray-500 mb-3">
        아래 버튼을 브라우저 <b>북마크바로 드래그</b>해 설치하세요. 쿠팡·네이버 상품 페이지에서
        클릭하면 그 상품을 바로 가져옵니다.
      </p>
      <BookmarkletButton className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-[#03C75A] text-white text-sm font-bold cursor-grab active:cursor-grabbing select-none">
        <MousePointerClick className="w-4 h-4" /> AI CART
      </BookmarkletButton>
      <p className="text-[11px] text-gray-400 mt-2">
        클릭이 아니라 <b>드래그</b>해서 북마크바에 놓아야 합니다.
      </p>
    </div>
  );
}
