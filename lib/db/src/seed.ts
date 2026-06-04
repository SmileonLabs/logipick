import { db, pool } from "./index";
import { categoriesTable, productsTable, eventsTable } from "./schema";
import type { ProductSource } from "./schema";

type SeedProduct = {
  name: string;
  brand: string;
  price: number;
  rating: string;
  reviewCount: number;
  img: number;
  discountRate?: number;
  isFeatured?: boolean;
  isNew?: boolean;
};

type SeedCategory = {
  name: string;
  slug: string;
  icon: string;
  products: SeedProduct[];
};

const CATEGORIES: SeedCategory[] = [
  {
    name: "사무용품",
    slug: "office",
    icon: "📎",
    products: [
      { name: "프리미엄 A4 복사용지 2500매 (1박스)", brand: "더블에이", price: 23900, rating: "4.8", reviewCount: 15420, img: 1, isFeatured: true },
      { name: "모나미 153 볼펜 흑색 12자루", brand: "모나미", price: 4200, rating: "4.9", reviewCount: 8830, img: 2 },
      { name: "3단 서류 정리함 데스크 오거나이저", brand: "오피스데포", price: 18900, rating: "4.6", reviewCount: 2140, img: 3, discountRate: 15 },
      { name: "포스트잇 노트 큐브 654 5색 세트", brand: "3M", price: 9800, rating: "4.7", reviewCount: 5610, img: 4, isNew: true },
      { name: "documents 클리어파일 A4 40매 10개입", brand: "코멕스", price: 12500, rating: "4.5", reviewCount: 1320, img: 5 },
      { name: "전동 연필깎이 자동 사무용", brand: "딜리", price: 27000, rating: "4.4", reviewCount: 980, img: 6, discountRate: 20 },
    ],
  },
  {
    name: "전자기기",
    slug: "electronics",
    icon: "💻",
    products: [
      { name: "무선 키보드 마우스 콤보 세트", brand: "로지텍", price: 49000, rating: "4.7", reviewCount: 12300, img: 1, isFeatured: true },
      { name: "27인치 QHD 사무용 모니터", brand: "삼성", price: 239000, rating: "4.8", reviewCount: 4520, img: 2, isFeatured: true },
      { name: "USB-C 멀티허브 7in1 도킹스테이션", brand: "벨킨", price: 38900, rating: "4.6", reviewCount: 3310, img: 3, discountRate: 10 },
      { name: "노이즈캔슬링 화상회의 헤드셋", brand: "젠하이저", price: 89000, rating: "4.7", reviewCount: 2180, img: 4, isNew: true },
      { name: "웹캠 풀HD 1080p 회의용", brand: "로지텍", price: 54000, rating: "4.5", reviewCount: 1760, img: 5 },
      { name: "고속 충전 멀티탭 USB 6구", brand: "코드킹", price: 21900, rating: "4.6", reviewCount: 6240, img: 6, discountRate: 25 },
    ],
  },
  {
    name: "가전",
    slug: "appliances",
    icon: "🔌",
    products: [
      { name: "사무실 캡슐 커피머신", brand: "네스프레소", price: 159000, rating: "4.8", reviewCount: 8910, img: 1, isFeatured: true },
      { name: "미니 정수기 냉온수 사무용", brand: "코웨이", price: 289000, rating: "4.7", reviewCount: 2240, img: 2 },
      { name: "초고속 전기포트 1.7L", brand: "테팔", price: 32900, rating: "4.6", reviewCount: 11200, img: 3, discountRate: 15 },
      { name: "공기청정기 30평형 사무실용", brand: "LG", price: 349000, rating: "4.9", reviewCount: 3450, img: 4, isFeatured: true },
      { name: "전자레인지 23L 사무실 탕비실용", brand: "삼성", price: 89000, rating: "4.5", reviewCount: 1980, img: 5, isNew: true },
      { name: "탁상용 미니 가습기 USB", brand: "샤오미", price: 24900, rating: "4.4", reviewCount: 7320, img: 6, discountRate: 30 },
    ],
  },
  {
    name: "생활용품",
    slug: "living",
    icon: "🧴",
    products: [
      { name: "고급 핸드타월 페이퍼타월 6롤", brand: "크리넥스", price: 16900, rating: "4.7", reviewCount: 9210, img: 1 },
      { name: "물티슈 캡형 100매 10팩", brand: "마이비데", price: 13900, rating: "4.6", reviewCount: 14300, img: 2, isFeatured: true },
      { name: "종이컵 6.5oz 1000개입 업소용", brand: "휴비스", price: 18500, rating: "4.5", reviewCount: 3120, img: 3 },
      { name: "다용도 수납 정리 바구니 5종", brand: "리빙박스", price: 22000, rating: "4.4", reviewCount: 1540, img: 4, discountRate: 10 },
      { name: "사무실 슬리퍼 논슬립 5켤레", brand: "코지", price: 19900, rating: "4.3", reviewCount: 870, img: 5, isNew: true },
      { name: "방향제 디퓨저 대용량 리필세트", brand: "쟌느", price: 27900, rating: "4.6", reviewCount: 4210, img: 6, discountRate: 20 },
    ],
  },
  {
    name: "식음료",
    slug: "food",
    icon: "☕",
    products: [
      { name: "맥심 모카골드 커피믹스 200개입", brand: "동서식품", price: 24900, rating: "4.9", reviewCount: 28400, img: 1, isFeatured: true },
      { name: "생수 2L 12병 사무실 비치용", brand: "삼다수", price: 11900, rating: "4.8", reviewCount: 19200, img: 2 },
      { name: "녹차 티백 100개입 탕비실용", brand: "오설록", price: 15900, rating: "4.7", reviewCount: 3340, img: 3, discountRate: 15 },
      { name: "초코파이 정 대용량 30개입", brand: "오리온", price: 12900, rating: "4.6", reviewCount: 8820, img: 4 },
      { name: "캔커피 라떼 240ml 30캔", brand: "스타벅스", price: 33900, rating: "4.7", reviewCount: 5610, img: 5, isNew: true },
      { name: "견과류 믹스넛 소포장 30봉", brand: "머거본", price: 18900, rating: "4.5", reviewCount: 6730, img: 6, discountRate: 25 },
    ],
  },
  {
    name: "가구/인테리어",
    slug: "furniture",
    icon: "🪑",
    products: [
      { name: "인체공학 메쉬 사무용 의자", brand: "시디즈", price: 219000, rating: "4.8", reviewCount: 6240, img: 1, isFeatured: true },
      { name: "높이조절 전동 스탠딩 책상", brand: "데스커", price: 389000, rating: "4.9", reviewCount: 2180, img: 2, isFeatured: true },
      { name: "철제 4단 서랍장 사무용 캐비닛", brand: "퍼스맥스", price: 98000, rating: "4.5", reviewCount: 1120, img: 3, discountRate: 10 },
      { name: "회의용 테이블 6인용 1800", brand: "리바트", price: 259000, rating: "4.6", reviewCount: 740, img: 4 },
      { name: "파티션 책상 가림막 3p 세트", brand: "오피스원", price: 67000, rating: "4.4", reviewCount: 1340, img: 5, isNew: true },
      { name: "LED 모니터 받침대 수납형", brand: "삼익", price: 34900, rating: "4.6", reviewCount: 2910, img: 6, discountRate: 20 },
    ],
  },
  {
    name: "청소/위생",
    slug: "cleaning",
    icon: "🧹",
    products: [
      { name: "다목적 세정제 대용량 4L 2개", brand: "홈스타", price: 17900, rating: "4.7", reviewCount: 5420, img: 1 },
      { name: "무선 핸디 청소기 사무실용", brand: "다이슨", price: 159000, rating: "4.8", reviewCount: 3210, img: 2, isFeatured: true },
      { name: "손소독제 500ml 펌프형 10개", brand: "애경", price: 29900, rating: "4.6", reviewCount: 11400, img: 3, discountRate: 15 },
      { name: "종량제 쓰레기봉투 50L 100매", brand: "크린랲", price: 21900, rating: "4.5", reviewCount: 2230, img: 4 },
      { name: "초극세사 청소포 클리너 20매", brand: "3M", price: 9900, rating: "4.4", reviewCount: 1870, img: 5, isNew: true },
      { name: "자동 손소독기 비접촉 디스펜서", brand: "오아", price: 39900, rating: "4.6", reviewCount: 4120, img: 6, discountRate: 30 },
    ],
  },
  {
    name: "안전/산업",
    slug: "safety",
    icon: "🦺",
    products: [
      { name: "안전장갑 코팅 작업용 10켤레", brand: "3M", price: 14900, rating: "4.7", reviewCount: 6320, img: 1 },
      { name: "KF94 산업용 방진마스크 50매", brand: "유한킴벌리", price: 22900, rating: "4.8", reviewCount: 18200, img: 2, isFeatured: true },
      { name: "안전모 경량 작업용 헬멧", brand: "성안세이프", price: 12900, rating: "4.5", reviewCount: 1420, img: 3, discountRate: 10 },
      { name: "구급함 사무실용 비치 세트", brand: "녹십자", price: 34900, rating: "4.6", reviewCount: 980, img: 4 },
      { name: "형광 안전조끼 메쉬 5벌", brand: "세이프티", price: 19900, rating: "4.4", reviewCount: 760, img: 5, isNew: true },
      { name: "소화기 3.3kg 분말 가정/사무실용", brand: "한국소방", price: 18900, rating: "4.7", reviewCount: 3340, img: 6, discountRate: 15 },
    ],
  },
];

const EVENTS = [
  {
    title: "신규 입점 기념 특가전",
    subtitle: "사무용품 전 품목 최대 30% 할인",
    bgColor: "#03C75A",
    linkUrl: "/category/office",
    sortOrder: 1,
  },
  {
    title: "후불 결제로 부담 없이",
    subtitle: "여신 한도로 먼저 받고 다음 달 정산",
    bgColor: "#2563EB",
    linkUrl: "/category/electronics",
    sortOrder: 2,
  },
  {
    title: "탕비실 채우기 기획전",
    subtitle: "커피 · 생수 · 간식 묶음 할인",
    bgColor: "#F59E0B",
    linkUrl: "/category/food",
    sortOrder: 3,
  },
];

async function seed() {
  console.log("🌱 카탈로그 시드 시작...");

  await db.delete(eventsTable);
  await db.delete(productsTable);
  await db.delete(categoriesTable);

  let sourceToggle = 0;
  for (let ci = 0; ci < CATEGORIES.length; ci++) {
    const c = CATEGORIES[ci];
    const [cat] = await db
      .insert(categoriesTable)
      .values({ name: c.name, slug: c.slug, icon: c.icon, sortOrder: ci })
      .returning();

    for (const p of c.products) {
      const source: ProductSource = sourceToggle++ % 2 === 0 ? "NAVER" : "COUPANG";
      const externalUrl =
        source === "NAVER"
          ? `https://smartstore.naver.com/logistore/products/${1000000 + sourceToggle}`
          : `https://www.coupang.com/vp/products/${2000000 + sourceToggle}`;
      await db.insert(productsTable).values({
        name: p.name,
        description: `${c.name} · ${p.brand} 정품. 로지픽이 선별한 B2B 추천 상품입니다.`,
        categoryId: cat.id,
        brand: p.brand,
        price: p.price.toString(),
        imageUrl: `catalog/${c.slug}_${p.img}.jpg`,
        source,
        externalUrl,
        rating: p.rating,
        reviewCount: p.reviewCount,
        discountRate: p.discountRate ?? 0,
        isFeatured: p.isFeatured ?? false,
        isNew: p.isNew ?? false,
        isActive: true,
      });
    }
  }

  for (const e of EVENTS) {
    await db.insert(eventsTable).values(e);
  }

  const allProducts = await db.select({ id: productsTable.id }).from(productsTable);

  console.log(`✅ 카테고리 ${CATEGORIES.length}개, 상품 ${allProducts.length}개, 이벤트 ${EVENTS.length}개 시드 완료`);
  await pool.end();
}

seed().catch((err) => {
  console.error("시드 실패:", err);
  process.exit(1);
});
