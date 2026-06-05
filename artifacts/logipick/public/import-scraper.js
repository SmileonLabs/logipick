// Logipick import parser. Loaded dynamically by the bookmarklet so parsing fixes
// take effect WITHOUT users re-installing the bookmarklet (where the host site CSP allows it).
window.__logipickImport = function(IMPORT_URL, go){
if(!go)go=function(dt){window.open(IMPORT_URL+'#data='+encodeURIComponent(dt),'_blank');};
function m(p){var e=document.querySelector('meta[property="'+p+'"],meta[name="'+p+'"]');return e?e.content:null}
function B(b){if(!b)return null;if(typeof b==='string')return b;if(b.name)return b.name;return null}
function T(s){try{var e=document.querySelector(s);return e?e.textContent.trim():null}catch(e){return null}}
function A(u){try{return new URL(u,location.href).href}catch(e){return null}}
function L(){var s=document.querySelectorAll('script[type="application/ld+json"]');for(var i=0;i<s.length;i++){try{var d=JSON.parse(s[i].textContent);var a=Array.isArray(d)?d:[d];if(d&&d['@graph'])a=a.concat(d['@graph']);for(var j=0;j<a.length;j++){var c=a[j];if(!c)continue;var t=c['@type'];var p=t==='Product'||(Array.isArray(t)&&t.indexOf('Product')>=0);if(!p)continue;var pr=null;if(c.offers){var o=Array.isArray(c.offers)?c.offers[0]:c.offers;if(o)pr=o.price}var ims=[];if(c.image){if(Array.isArray(c.image)){for(var k=0;k<c.image.length;k++)ims.push(c.image[k])}else ims.push(c.image)}var rt=null,rc=null;if(c.aggregateRating){rt=c.aggregateRating.ratingValue;rc=c.aggregateRating.reviewCount||c.aggregateRating.ratingCount}return{name:c.name,price:pr,images:ims,brand:B(c.brand),desc:c.description||null,rating:rt,reviewCount:rc}}}catch(e){}}return null}
var h=location.hostname;
var src=/(^|\.)coupang\.com$/.test(h)?'COUPANG':(/(^|\.)naver\.com$/.test(h)?'NAVER':null);
if(!src){alert('쿠팡 또는 네이버 상품 페이지에서 실행해주세요');return}
var l=L()||{};
var n=l.name||m('og:title')||document.title;
var pr=l.price||m('product:price:amount')||m('og:price:amount');
pr=pr?parseInt(String(pr).replace(/[^0-9]/g,''),10):0;
if(!pr&&src==='NAVER'){try{var nd=window.__NEXT_DATA__;if(nd){var ns=JSON.stringify(nd);var nm=ns.match(/"salePrice"\s*:\s*(\d+)/)||ns.match(/"discountedSalePrice"\s*:\s*(\d+)/)||ns.match(/"representativePrice"[^}]*"price"\s*:\s*(\d+)/)||ns.match(/"minPrice"\s*:\s*(\d+)/);if(nm){var nv=parseInt(nm[1],10);if(nv>100)pr=nv}}}catch(e2){}if(!pr){var pEls=['[class*="salePrice"] strong','[class*="salePrice"] em','[class*="price_area"] strong','._2-I8 strong','[class*="Price"] strong','[class*="price"] strong'];for(var pei=0;pei<pEls.length&&!pr;pei++){try{var pEl=document.querySelector(pEls[pei]);if(pEl){var ptxt=pEl.textContent.replace(/[^0-9]/g,'');if(ptxt){var pv=parseInt(ptxt,10);if(pv>100&&pv<100000000)pr=pv}}}catch(e3){}}}}
if(!n||!pr){alert('상품 정보를 찾지 못했습니다');return}
var br=l.brand||m('product:brand')||null;
var ds=l.desc||m('og:description')||m('description')||null;
var rt=l.rating!=null?parseFloat(l.rating):null;
var rc=l.reviewCount!=null?parseInt(String(l.reviewCount).replace(/[^0-9]/g,''),10):null;
var imgs=[];
function add(u){if(!u)return;u=A(u);if(u&&u.indexOf('http')===0&&imgs.indexOf(u)<0)imgs.push(u)}
if(l.images)for(var x=0;x<l.images.length;x++)add(l.images[x]);
add(m('og:image'));
try{
if(src==='COUPANG'){
if(rt==null||isNaN(rt)){var rs=document.querySelector('.rating-star-num,.rds-rating__star-fill');if(rs&&rs.style&&rs.style.width){var w=parseFloat(rs.style.width);if(!isNaN(w))rt=Math.round(w/2)/10}}
if(rc==null||isNaN(rc)){var rcn=T('.count')||T('.prod-buy-header__sub-title');if(rcn){var cd=rcn.replace(/[^0-9]/g,'');if(cd)rc=parseInt(cd,10)}}
if(!br)br=T('.prod-brand-name')||T('a.prod-brand-name');
var gi=document.querySelectorAll('.prod-image__items img,.prod-image__detail img,.product-detail-content-inside img,.product-detail-content img,.vendor-item img,div[class*="subType-IMAGE"] img');
for(var g=0;g<gi.length;g++){add(gi[g].getAttribute('src')||gi[g].getAttribute('data-src')||gi[g].getAttribute('data-original'))}
}else{
var ni=document.querySelectorAll('.se-main-container img,.detail_area img,div[class*="detailContent"] img,div[class*="se_component"] img');
for(var g2=0;g2<ni.length;g2++){add(ni[g2].getAttribute('src')||ni[g2].getAttribute('data-src')||ni[g2].getAttribute('data-lazy-src'))}
}
}catch(e){}
imgs=imgs.slice(0,30);
var opts=[];
function pnum(s){if(!s)return 0;var mm=String(s).match(/[0-9][0-9,]*\s*원/);if(!mm)return 0;var d=mm[0].replace(/[^0-9]/g,'');return d?parseInt(d,10):0}
function tnorm(s){return String(s||'').replace(/\s+/g,' ').trim()}
function clab(s){if(!s)return '';return String(s).replace(/\(?\s*[+]?\s*[0-9][0-9,]*\s*원\s*\)?/g,'').replace(/품절|재고\s*없음|일시품절|sold\s*out/gi,'').replace(/\s+/g,' ').trim()}
function isPh(s){s=tnorm(s);if(!s)return true;if(/^(옵션|상품|구매)/.test(s))return true;if(/선택(해\s*주세요|하세요)?$/.test(s))return true;return false}
function vlabel(t){t=tnorm(t);var idx=t.search(/[0-9][0-9,]*\s*원/);var pre=idx>0?t.slice(0,idx):'';pre=pre.replace(/한\s*달간[\s\S]*?구매했어요/g,'').replace(/\d+개\s*사면[\s\S]*?절약/g,'').replace(/\([^)]*\)/g,'').replace(/로켓\S*|무료배송|품절|일시품절|재고\s*없음|sold\s*out|베스트|best/gi,'').replace(/\s+/g,' ').trim();if(pre&&pre.length<=60)return pre;var qm=t.match(/\d[\d,]*\s*(개|매|팩|세트|입|장|병|포|정|구|회|호|색|컬러|ml|리터|g|그램|kg)/i);return qm?qm[0].replace(/\s+/g,''):(pre?pre.slice(0,60):'')}
function priceRow(el){var c=el;for(var d=0;d<6&&c;d++){c=c.parentElement;if(!c)break;var tx=tnorm(c.textContent);if(/[0-9][0-9,]*\s*원/.test(tx)&&tx.length<200)return c}return null}
function addOpt(lab,p){lab=clab(lab);if(!lab||isPh(lab))return;if(lab.length>120)lab=lab.slice(0,120);if(!(p>0))return;for(var i=0;i<opts.length;i++){if(opts[i].label===lab)return}opts.push({label:lab,price:p})}
try{
var osel=document.querySelectorAll('.prod-option select,select.prod-option__select-box,select[class*="option" i],select[name*="option" i],select[id*="option" i]');
for(var si=0;si<osel.length&&opts.length<50;si++){var oo=osel[si].options||[];for(var oi=0;oi<oo.length&&opts.length<50;oi++){var o=oo[oi];if(o.disabled)continue;var ov=(o.value==null?'':String(o.value));if(ov===''||ov==='0')continue;var ot=o.textContent||'';if(isPh(ot))continue;addOpt(vlabel(ot)||ot,pnum(ot)||pr)}}
var rad=document.querySelectorAll('input[type="radio"]');
for(var qi=0;qi<rad.length&&opts.length<50;qi++){var row=priceRow(rad[qi]);if(!row)continue;var full=tnorm(row.textContent);if(/품절|일시품절|sold\s*out/i.test(full))continue;var rprice=pnum(full);if(!rprice)continue;var rlab=vlabel(full);if(!rlab)continue;if(/배송|정기|결제|혜택|보험|기부|쿠폰|적립|카드|할부|포인트|멤버십|동의|선물포장|봉투/.test(rlab))continue;addOpt(rlab,rprice)}
var ounit=document.querySelectorAll('li.prod-option__unit,li[class*="option__unit"]');
for(var ui=0;ui<ounit.length&&opts.length<50;ui++){var ut=ounit[ui].textContent||'';if(isPh(ut))continue;addOpt(vlabel(ut)||ut,pnum(ut)||pr)}
var orow=document.querySelectorAll('[class*="option" i] li,[role="option"],[class*="OptionItem"],[class*="optionItem"]');
for(var ri=0;ri<orow.length&&opts.length<50;ri++){var el=orow[ri];if(el.querySelector&&el.querySelector('li'))continue;var rt2=el.textContent||'';var rp=pnum(rt2);if(!rp)continue;addOpt(vlabel(rt2)||rt2,rp)}
}catch(e){}
opts=opts.slice(0,50);
var specs=[];
function aspec(la,va){la=tnorm(la);va=tnorm(va);if(!la||!va||la===va)return;if(la.length>80)return;for(var i=0;i<specs.length;i++){if(specs[i].label===la)return}specs.push({label:la,value:va.slice(0,600)})}
try{
var SK=/품목|제품명|중량|용량|매수|크기|제조연월|제조국|제조사|수입자|원산지|소재|성분|재질|주의사항|품질보증|효과|효능|사용기한|구성|색상|모델|인증|용도|규격|단위|보관|화학물질|전화번호|상담/;
var tbs=document.querySelectorAll('table');
for(var ti2=0;ti2<tbs.length&&specs.length<60;ti2++){var tb=tbs[ti2];if(!SK.test(tnorm(tb.textContent)))continue;var trs2=tb.querySelectorAll('tr');for(var tj=0;tj<trs2.length&&specs.length<60;tj++){var cs=trs2[tj].querySelectorAll('th,td');for(var cj=0;cj+1<cs.length;cj+=2){var la=tnorm(cs[cj].textContent);var va=tnorm(cs[cj+1].textContent);if(!la||!va)continue;if(SK.test(la)||la.length<=22)aspec(la,va)}}}
}catch(e){}
specs=specs.slice(0,60);
var im=imgs[0]||m('og:image')||'';
var pl={productName:n,originalPrice:pr,imageUrl:im,images:imgs,options:opts,specs:specs,source:src,url:location.href,brand:br,description:ds,rating:(rt!=null&&!isNaN(rt))?rt:null,reviewCount:(rc!=null&&!isNaN(rc))?rc:null};
var dt=btoa(unescape(encodeURIComponent(JSON.stringify(pl))));
go(dt)
};
