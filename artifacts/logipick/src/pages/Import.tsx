import { useEffect, useRef, useState } from "react";
import { useLocation, Link } from "wouter";
import {
  useImportProductData,
  useExtractProductInfo,
  type ExtractedProduct,
  type ImportProductInputSource,
} from "@workspace/api-client-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Loader2,
  Search,
  AlertCircle,
  ShoppingCart,
  DownloadCloud,
  Smartphone,
  MousePointerClick,
  CheckCircle2,
  Star,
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
  url: string;
  brand: string | null;
  description: string | null;
  rating: number | null;
  reviewCount: number | null;
};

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
  const [quantity, setQuantity] = useState(1);
  const [optionInfo, setOptionInfo] = useState("");
  const [selectedOpt, setSelectedOpt] = useState(0);
  const [error, setError] = useState("");

  const [pasteUrl, setPasteUrl] = useState("");
  const ranIncoming = useRef(false);

  function setPreviewFromExtracted(e: ExtractedProduct, url: string) {
    setPreview({
      id: e.id ?? null,
      productName: e.productName,
      originalPrice: e.originalPrice,
      logipickPrice: e.logipickPrice,
      source: e.source as ImportProductInputSource,
      imageUrl: e.imageUrl ?? null,
      images: e.images ?? [],
      options: e.options ?? [],
      url,
      brand: e.brand ?? null,
      description: e.description ?? null,
      rating: e.rating ?? null,
      reviewCount: e.reviewCount ?? null,
    });
    setSelectedOpt(0);
  }

  function importFromUrl(rawUrl: string) {
    const trimmed = rawUrl.trim();
    const host = hostOf(trimmed);
    if (!host || !SUPPORTED_HOST.test(host)) {
      setError("쿠팡 또는 네이버 상품 URL만 지원합니다");
      return;
    }
    setError("");
    extractInfo.mutate(
      { data: { url: trimmed } },
      {
        onSuccess: (data) => setPreviewFromExtracted(data, trimmed),
        onError: () =>
          setError("상품 정보를 가져오지 못했습니다. URL을 확인하거나, 데스크톱에서는 '담기 버튼'을 사용해보세요."),
      },
    );
  }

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
        { data: { productName, originalPrice, imageUrl, images, options, source, url, brand, description, rating, reviewCount } },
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
    toast({ title: "장바구니에 담았습니다", description: `${preview.productName}${sel ? ` · ${sel.label}` : ""}` });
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
        <h1 className="text-lg font-bold text-gray-900">상품 가져오기</h1>
        <p className="text-sm text-gray-500 mt-1">
          쿠팡·네이버에서 보고 있는 상품을 로지픽 장바구니로 가져옵니다.
        </p>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-4 space-y-4">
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
            <div className="px-4 pt-4 pb-2 flex items-center gap-1.5 text-[#03C75A] text-sm font-semibold">
              <CheckCircle2 className="w-4 h-4" /> 가져온 상품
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

            {preview.id != null && (
              <div className="px-4 pb-3">
                <Link
                  href={`/product/${preview.id}`}
                  data-testid="link-import-detail"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-[#03C75A] hover:underline"
                >
                  상품 상세 페이지 보기 →
                </Link>
              </div>
            )}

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

        {/* Manual paste */}
        <div className="bg-white rounded-2xl shadow-sm p-4">
          <p className="text-sm font-semibold text-gray-800 mb-2">URL 붙여넣기</p>
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <Input
                data-testid="input-paste-url"
                placeholder="쿠팡 / 네이버 상품 URL"
                value={pasteUrl}
                onChange={(e) => setPasteUrl(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && pasteUrl.trim() && importFromUrl(pasteUrl)}
                className="pl-9 border-gray-200 bg-gray-50 focus:bg-white text-sm h-11 rounded-xl"
              />
            </div>
            <button
              data-testid="button-paste-import"
              onClick={() => pasteUrl.trim() && importFromUrl(pasteUrl)}
              disabled={busy || !pasteUrl.trim()}
              className="px-4 h-11 rounded-xl bg-gray-900 text-white text-sm font-semibold shrink-0 hover:bg-gray-800 active:scale-95 transition-all disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : "가져오기"}
            </button>
          </div>
          <p className="text-[11px] text-gray-400 mt-2">
            모바일은 쿠팡·네이버 앱의 <b>공유</b> → 로지픽으로 보내거나, 위에 URL을 붙여넣으세요.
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
          <ol className="text-xs text-gray-500 space-y-1.5 list-decimal list-inside">
            <li>홈 화면에 로지픽을 설치하세요 (브라우저 메뉴 → 홈 화면에 추가).</li>
            <li>쿠팡·네이버 앱/웹에서 상품의 <b>공유</b> 버튼을 누르세요.</li>
            <li>공유 대상에서 <b>로지픽</b>을 선택하면 자동으로 가져옵니다. (Android/Chrome)</li>
            <li>iOS 등 미지원 환경은 공유 → URL 복사 후 위 입력창에 붙여넣으세요.</li>
          </ol>
        </div>
      </div>
    </div>
  );
}

function BookmarkletCard() {
  const linkRef = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    const base = import.meta.env.BASE_URL; // ends with "/"
    const importUrl = `${window.location.origin}${base}import`;
    const scraperUrl = `${window.location.origin}${base}import-scraper.js`;
    const code = "(function(){\nvar IMPORT=\"__IMPORT_URL__\";\nvar SRC=\"__SCRAPER_URL__\";\nvar done=false;\nfunction run(){try{if(window.__logipickImport){window.__logipickImport(IMPORT);return true}}catch(e){}return false}\nfunction fb(){var IMPORT_URL=IMPORT;\nfunction m(p){var e=document.querySelector('meta[property=\"'+p+'\"],meta[name=\"'+p+'\"]');return e?e.content:null}\nfunction B(b){if(!b)return null;if(typeof b==='string')return b;if(b.name)return b.name;return null}\nfunction T(s){try{var e=document.querySelector(s);return e?e.textContent.trim():null}catch(e){return null}}\nfunction A(u){try{return new URL(u,location.href).href}catch(e){return null}}\nfunction L(){var s=document.querySelectorAll('script[type=\"application/ld+json\"]');for(var i=0;i<s.length;i++){try{var d=JSON.parse(s[i].textContent);var a=Array.isArray(d)?d:[d];if(d&&d['@graph'])a=a.concat(d['@graph']);for(var j=0;j<a.length;j++){var c=a[j];if(!c)continue;var t=c['@type'];var p=t==='Product'||(Array.isArray(t)&&t.indexOf('Product')>=0);if(!p)continue;var pr=null;if(c.offers){var o=Array.isArray(c.offers)?c.offers[0]:c.offers;if(o)pr=o.price}var ims=[];if(c.image){if(Array.isArray(c.image)){for(var k=0;k<c.image.length;k++)ims.push(c.image[k])}else ims.push(c.image)}var rt=null,rc=null;if(c.aggregateRating){rt=c.aggregateRating.ratingValue;rc=c.aggregateRating.reviewCount||c.aggregateRating.ratingCount}return{name:c.name,price:pr,images:ims,brand:B(c.brand),desc:c.description||null,rating:rt,reviewCount:rc}}}catch(e){}}return null}\nvar h=location.hostname;\nvar src=/(^|\\.)coupang\\.com$/.test(h)?'COUPANG':(/(^|\\.)naver\\.com$/.test(h)?'NAVER':null);\nif(!src){alert('쿠팡 또는 네이버 상품 페이지에서 실행해주세요');return}\nvar l=L()||{};\nvar n=l.name||m('og:title')||document.title;\nvar pr=l.price||m('product:price:amount')||m('og:price:amount');\npr=pr?parseInt(String(pr).replace(/[^0-9]/g,''),10):0;\nif(!n||!pr){alert('상품 정보를 찾지 못했습니다');return}\nvar br=l.brand||m('product:brand')||null;\nvar ds=l.desc||m('og:description')||m('description')||null;\nvar rt=l.rating!=null?parseFloat(l.rating):null;\nvar rc=l.reviewCount!=null?parseInt(String(l.reviewCount).replace(/[^0-9]/g,''),10):null;\nvar imgs=[];\nfunction add(u){if(!u)return;u=A(u);if(u&&u.indexOf('http')===0&&imgs.indexOf(u)<0)imgs.push(u)}\nif(l.images)for(var x=0;x<l.images.length;x++)add(l.images[x]);\nadd(m('og:image'));\ntry{\nif(src==='COUPANG'){\nif(rt==null||isNaN(rt)){var rs=document.querySelector('.rating-star-num,.rds-rating__star-fill');if(rs&&rs.style&&rs.style.width){var w=parseFloat(rs.style.width);if(!isNaN(w))rt=Math.round(w/2)/10}}\nif(rc==null||isNaN(rc)){var rcn=T('.count')||T('.prod-buy-header__sub-title');if(rcn){var cd=rcn.replace(/[^0-9]/g,'');if(cd)rc=parseInt(cd,10)}}\nif(!br)br=T('.prod-brand-name')||T('a.prod-brand-name');\nvar gi=document.querySelectorAll('.prod-image__items img,.prod-image__detail img,.product-detail-content-inside img,.product-detail-content img,.vendor-item img,div[class*=\"subType-IMAGE\"] img');\nfor(var g=0;g<gi.length;g++){add(gi[g].getAttribute('src')||gi[g].getAttribute('data-src')||gi[g].getAttribute('data-original'))}\n}else{\nvar ni=document.querySelectorAll('.se-main-container img,.detail_area img,div[class*=\"detailContent\"] img,div[class*=\"se_component\"] img');\nfor(var g2=0;g2<ni.length;g2++){add(ni[g2].getAttribute('src')||ni[g2].getAttribute('data-src')||ni[g2].getAttribute('data-lazy-src'))}\n}\n}catch(e){}\nimgs=imgs.slice(0,30);\nvar opts=[];\nfunction pnum(s){if(!s)return 0;var mm=String(s).match(/[0-9][0-9,]*\\s*원/);if(!mm)return 0;var d=mm[0].replace(/[^0-9]/g,'');return d?parseInt(d,10):0}\nfunction clab(s){if(!s)return '';return String(s).replace(/\\(?\\s*[+]?\\s*[0-9][0-9,]*\\s*원\\s*\\)?/g,'').replace(/품절|재고\\s*없음|일시품절|sold\\s*out/gi,'').replace(/\\s+/g,' ').trim()}\nfunction isPh(s){s=(s||'').trim();if(!s)return true;if(/^(옵션|상품|구매)/.test(s))return true;if(/선택(해\\s*주세요|하세요)?$/.test(s))return true;return false}\nfunction addOpt(lab,p){lab=clab(lab);if(!lab||isPh(lab))return;if(lab.length>120)lab=lab.slice(0,120);if(!(p>0))return;for(var i=0;i<opts.length;i++){if(opts[i].label===lab)return}opts.push({label:lab,price:p})}\ntry{\nvar osel=document.querySelectorAll('.prod-option select,select.prod-option__select-box,select[class*=\"option\" i],select[name*=\"option\" i],select[id*=\"option\" i]');\nfor(var si=0;si<osel.length&&opts.length<50;si++){var oo=osel[si].options||[];for(var oi=0;oi<oo.length&&opts.length<50;oi++){var o=oo[oi];if(o.disabled)continue;var ov=(o.value==null?'':String(o.value));if(ov===''||ov==='0')continue;var ot=o.textContent||'';if(isPh(ot))continue;addOpt(ot,pnum(ot)||pr)}}\nvar ounit=document.querySelectorAll('li.prod-option__unit,li[class*=\"option__unit\"]');\nfor(var ui=0;ui<ounit.length&&opts.length<50;ui++){var ut=ounit[ui].textContent||'';addOpt(ut,pnum(ut)||pr)}\nvar orow=document.querySelectorAll('[class*=\"option\" i] li,[role=\"option\"],[class*=\"OptionItem\"],[class*=\"optionItem\"]');\nfor(var ri=0;ri<orow.length&&opts.length<50;ri++){var el=orow[ri];if(el.querySelector&&el.querySelector('li'))continue;var rt2=el.textContent||'';var rp=pnum(rt2);if(!rp)continue;addOpt(rt2,rp)}\n}catch(e){}\nopts=opts.slice(0,50);\nvar im=imgs[0]||m('og:image')||'';\nvar pl={productName:n,originalPrice:pr,imageUrl:im,images:imgs,options:opts,source:src,url:location.href,brand:br,description:ds,rating:(rt!=null&&!isNaN(rt))?rt:null,reviewCount:(rc!=null&&!isNaN(rc))?rc:null};\nvar dt=btoa(unescape(encodeURIComponent(JSON.stringify(pl))));\nwindow.open(IMPORT_URL+'#data='+encodeURIComponent(dt),'_blank')\n}\nvar s=document.createElement('script');\ns.src=SRC+(SRC.indexOf('?')<0?'?v=':'&v=')+Date.now();\ns.onload=function(){if(done)return;done=true;if(!run())fb()};\ns.onerror=function(){if(done)return;done=true;fb()};\n(document.head||document.documentElement).appendChild(s);\nsetTimeout(function(){if(done)return;done=true;if(!run())fb()},3500)\n})();\n".replace("__IMPORT_URL__", importUrl).replace("__SCRAPER_URL__", scraperUrl);
    const href = "javascript:" + encodeURIComponent(code);
    if (linkRef.current) {
      // Set via DOM to bypass React's javascript: href sanitization.
      linkRef.current.setAttribute("href", href);
    }
  }, []);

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
      <a
        ref={linkRef}
        data-testid="bookmarklet-link"
        href="#"
        onClick={(e) => e.preventDefault()}
        draggable
        className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-[#03C75A] text-white text-sm font-bold cursor-grab active:cursor-grabbing select-none"
      >
        <MousePointerClick className="w-4 h-4" /> 로지픽에 담기
      </a>
      <p className="text-[11px] text-gray-400 mt-2">
        클릭이 아니라 <b>드래그</b>해서 북마크바에 놓아야 합니다.
      </p>
      <p className="text-[11px] text-amber-600 mt-1">
        이미 설치하셨다면 <b>기존 북마크를 지우고 다시 설치</b>해 주세요. 이후에는 가져오기 로직이
        개선되어도 <b>다시 설치할 필요 없이</b> 자동으로 최신 방식이 적용됩니다.
      </p>
    </div>
  );
}
