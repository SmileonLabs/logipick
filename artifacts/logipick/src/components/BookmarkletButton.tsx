import { useEffect, useRef } from "react";
import type { ReactNode } from "react";

// Builds the bookmarklet `javascript:` URL. Single source of truth for the
// thin-loader bookmarklet (loads /import-scraper.js dynamically, falls back to
// a bundled parser when the marketplace page CSP blocks the external script).
export function getBookmarkletHref(): string {
  const base = import.meta.env.BASE_URL; // ends with "/"
  const importUrl = `${window.location.origin}${base}import`;
  const scraperUrl = `${window.location.origin}${base}import-scraper.js`;
  const code = "(function(){\nvar IMPORT=\"__IMPORT_URL__\";\nvar SRC=\"__SCRAPER_URL__\";\nvar done=false;\nfunction run(){try{if(window.__logipickImport){window.__logipickImport(IMPORT);return true}}catch(e){}return false}\nfunction fb(){var IMPORT_URL=IMPORT;\nfunction m(p){var e=document.querySelector('meta[property=\"'+p+'\"],meta[name=\"'+p+'\"]');return e?e.content:null}\nfunction B(b){if(!b)return null;if(typeof b==='string')return b;if(b.name)return b.name;return null}\nfunction T(s){try{var e=document.querySelector(s);return e?e.textContent.trim():null}catch(e){return null}}\nfunction A(u){try{return new URL(u,location.href).href}catch(e){return null}}\nfunction L(){var s=document.querySelectorAll('script[type=\"application/ld+json\"]');for(var i=0;i<s.length;i++){try{var d=JSON.parse(s[i].textContent);var a=Array.isArray(d)?d:[d];if(d&&d['@graph'])a=a.concat(d['@graph']);for(var j=0;j<a.length;j++){var c=a[j];if(!c)continue;var t=c['@type'];var p=t==='Product'||(Array.isArray(t)&&t.indexOf('Product')>=0);if(!p)continue;var pr=null;if(c.offers){var o=Array.isArray(c.offers)?c.offers[0]:c.offers;if(o)pr=o.price}var ims=[];if(c.image){if(Array.isArray(c.image)){for(var k=0;k<c.image.length;k++)ims.push(c.image[k])}else ims.push(c.image)}var rt=null,rc=null;if(c.aggregateRating){rt=c.aggregateRating.ratingValue;rc=c.aggregateRating.reviewCount||c.aggregateRating.ratingCount}return{name:c.name,price:pr,images:ims,brand:B(c.brand),desc:c.description||null,rating:rt,reviewCount:rc}}}catch(e){}}return null}\nvar h=location.hostname;\nvar src=/(^|\\.)coupang\\.com$/.test(h)?'COUPANG':(/(^|\\.)naver\\.com$/.test(h)?'NAVER':null);\nif(!src){alert('쿠팡 또는 네이버 상품 페이지에서 실행해주세요');return}\nvar l=L()||{};\nvar n=l.name||m('og:title')||document.title;\nvar pr=l.price||m('product:price:amount')||m('og:price:amount');\npr=pr?parseInt(String(pr).replace(/[^0-9]/g,''),10):0;\nif(!n||!pr){alert('상품 정보를 찾지 못했습니다');return}\nvar br=l.brand||m('product:brand')||null;\nvar ds=l.desc||m('og:description')||m('description')||null;\nvar rt=l.rating!=null?parseFloat(l.rating):null;\nvar rc=l.reviewCount!=null?parseInt(String(l.reviewCount).replace(/[^0-9]/g,''),10):null;\nvar imgs=[];\nfunction add(u){if(!u)return;u=A(u);if(u&&u.indexOf('http')===0&&imgs.indexOf(u)<0)imgs.push(u)}\nif(l.images)for(var x=0;x<l.images.length;x++)add(l.images[x]);\nadd(m('og:image'));\ntry{\nif(src==='COUPANG'){\nif(rt==null||isNaN(rt)){var rs=document.querySelector('.rating-star-num,.rds-rating__star-fill');if(rs&&rs.style&&rs.style.width){var w=parseFloat(rs.style.width);if(!isNaN(w))rt=Math.round(w/2)/10}}\nif(rc==null||isNaN(rc)){var rcn=T('.count')||T('.prod-buy-header__sub-title');if(rcn){var cd=rcn.replace(/[^0-9]/g,'');if(cd)rc=parseInt(cd,10)}}\nif(!br)br=T('.prod-brand-name')||T('a.prod-brand-name');\nvar gi=document.querySelectorAll('.prod-image__items img,.prod-image__detail img,.product-detail-content-inside img,.product-detail-content img,.vendor-item img,div[class*=\"subType-IMAGE\"] img');\nfor(var g=0;g<gi.length;g++){add(gi[g].getAttribute('src')||gi[g].getAttribute('data-src')||gi[g].getAttribute('data-original'))}\n}else{\nvar ni=document.querySelectorAll('.se-main-container img,.detail_area img,div[class*=\"detailContent\"] img,div[class*=\"se_component\"] img');\nfor(var g2=0;g2<ni.length;g2++){add(ni[g2].getAttribute('src')||ni[g2].getAttribute('data-src')||ni[g2].getAttribute('data-lazy-src'))}\n}\n}catch(e){}\nimgs=imgs.slice(0,30);\nvar opts=[];\nfunction pnum(s){if(!s)return 0;var mm=String(s).match(/[0-9][0-9,]*\\s*원/);if(!mm)return 0;var d=mm[0].replace(/[^0-9]/g,'');return d?parseInt(d,10):0}\nfunction tnorm(s){return String(s||'').replace(/\\s+/g,' ').trim()}\nfunction clab(s){if(!s)return '';return String(s).replace(/\\(?\\s*[+]?\\s*[0-9][0-9,]*\\s*원\\s*\\)?/g,'').replace(/품절|재고\\s*없음|일시품절|sold\\s*out/gi,'').replace(/\\s+/g,' ').trim()}\nfunction isPh(s){s=tnorm(s);if(!s)return true;if(/^(옵션|상품|구매)/.test(s))return true;if(/선택(해\\s*주세요|하세요)?$/.test(s))return true;return false}\nfunction vlabel(t){t=tnorm(t);var idx=t.search(/[0-9][0-9,]*\\s*원/);var pre=idx>0?t.slice(0,idx):'';pre=pre.replace(/한\\s*달간[\\s\\S]*?구매했어요/g,'').replace(/\\d+개\\s*사면[\\s\\S]*?절약/g,'').replace(/\\([^)]*\\)/g,'').replace(/로켓\\S*|무료배송|품절|일시품절|재고\\s*없음|sold\\s*out|베스트|best/gi,'').replace(/\\s+/g,' ').trim();if(pre&&pre.length<=60)return pre;var qm=t.match(/\\d[\\d,]*\\s*(개|매|팩|세트|입|장|병|포|정|구|회|호|색|컬러|ml|리터|g|그램|kg)/i);return qm?qm[0].replace(/\\s+/g,''):(pre?pre.slice(0,60):'')}\nfunction priceRow(el){var c=el;for(var d=0;d<6&&c;d++){c=c.parentElement;if(!c)break;var tx=tnorm(c.textContent);if(/[0-9][0-9,]*\\s*원/.test(tx)&&tx.length<200)return c}return null}\nfunction addOpt(lab,p){lab=clab(lab);if(!lab||isPh(lab))return;if(lab.length>120)lab=lab.slice(0,120);if(!(p>0))return;for(var i=0;i<opts.length;i++){if(opts[i].label===lab)return}opts.push({label:lab,price:p})}\ntry{\nvar osel=document.querySelectorAll('.prod-option select,select.prod-option__select-box,select[class*=\"option\" i],select[name*=\"option\" i],select[id*=\"option\" i]');\nfor(var si=0;si<osel.length&&opts.length<50;si++){var oo=osel[si].options||[];for(var oi=0;oi<oo.length&&opts.length<50;oi++){var o=oo[oi];if(o.disabled)continue;var ov=(o.value==null?'':String(o.value));if(ov===''||ov==='0')continue;var ot=o.textContent||'';if(isPh(ot))continue;addOpt(vlabel(ot)||ot,pnum(ot)||pr)}}\nvar rad=document.querySelectorAll('input[type=\"radio\"]');\nfor(var qi=0;qi<rad.length&&opts.length<50;qi++){var row=priceRow(rad[qi]);if(!row)continue;var full=tnorm(row.textContent);if(/품절|일시품절|sold\\s*out/i.test(full))continue;var rprice=pnum(full);if(!rprice)continue;var rlab=vlabel(full);if(!rlab)continue;if(/배송|정기|결제|혜택|보험|기부|쿠폰|적립|카드|할부|포인트|멤버십|동의|선물포장|봉투/.test(rlab))continue;addOpt(rlab,rprice)}\nvar ounit=document.querySelectorAll('li.prod-option__unit,li[class*=\"option__unit\"]');\nfor(var ui=0;ui<ounit.length&&opts.length<50;ui++){var ut=ounit[ui].textContent||'';if(isPh(ut))continue;addOpt(vlabel(ut)||ut,pnum(ut)||pr)}\nvar orow=document.querySelectorAll('[class*=\"option\" i] li,[role=\"option\"],[class*=\"OptionItem\"],[class*=\"optionItem\"]');\nfor(var ri=0;ri<orow.length&&opts.length<50;ri++){var el=orow[ri];if(el.querySelector&&el.querySelector('li'))continue;var rt2=el.textContent||'';var rp=pnum(rt2);if(!rp)continue;addOpt(vlabel(rt2)||rt2,rp)}\n}catch(e){}\nopts=opts.slice(0,50);\nvar im=imgs[0]||m('og:image')||'';\nvar pl={productName:n,originalPrice:pr,imageUrl:im,images:imgs,options:opts,source:src,url:location.href,brand:br,description:ds,rating:(rt!=null&&!isNaN(rt))?rt:null,reviewCount:(rc!=null&&!isNaN(rc))?rc:null};\nvar dt=btoa(unescape(encodeURIComponent(JSON.stringify(pl))));\nwindow.open(IMPORT_URL+'#data='+encodeURIComponent(dt),'_blank')\n}\nvar s=document.createElement('script');\ns.src=SRC+(SRC.indexOf('?')<0?'?v=':'&v=')+Date.now();\ns.onload=function(){if(done)return;done=true;if(!run())fb()};\ns.onerror=function(){if(done)return;done=true;fb()};\n(document.head||document.documentElement).appendChild(s);\nsetTimeout(function(){if(done)return;done=true;if(!run())fb()},3500)\n})();\n".replace("__IMPORT_URL__", importUrl).replace("__SCRAPER_URL__", scraperUrl);
  return "javascript:" + encodeURIComponent(code);
}

/**
 * Drag-to-install bookmarklet button. The `javascript:` href is applied via
 * setAttribute on mount to bypass React's href sanitization. Fully styleable
 * via `className`; pass the visible label as `children`.
 */
export default function BookmarkletButton({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const linkRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (linkRef.current) {
      linkRef.current.setAttribute("href", getBookmarkletHref());
    }
  }, []);
  return (
    <a
      ref={linkRef}
      data-testid="bookmarklet-link"
      href="#"
      onClick={(e) => e.preventDefault()}
      draggable
      className={className}
    >
      {children}
    </a>
  );
}
