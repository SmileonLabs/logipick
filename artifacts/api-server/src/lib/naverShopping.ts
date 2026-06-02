import type { NaverShoppingItem } from "@workspace/db";

const NAVER_SHOP_URL = "https://openapi.naver.com/v1/search/shop.json";

export class NaverShoppingError extends Error {
  httpStatus: number;
  constructor(message: string, httpStatus = 502) {
    super(message);
    this.name = "NaverShoppingError";
    this.httpStatus = httpStatus;
  }
}

function stripTags(s: string): string {
  return s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
}

export type NaverSearchResult = {
  query: string;
  total: number;
  results: NaverShoppingItem[];
  lowest: NaverShoppingItem | null;
};

// 네이버 쇼핑 검색 API 호출 → 정규화 + 가격 오름차순 정렬. 최저가는 results[0].
// 자격 없거나 API 오류 시 명시적 에러(랜덤 fallback 없음).
export async function searchNaverShopping(query: string, display = 20): Promise<NaverSearchResult> {
  const clientId = process.env.NAVER_CLIENT_ID;
  const clientSecret = process.env.NAVER_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new NaverShoppingError("네이버 쇼핑 API 자격이 설정되지 않았습니다 (NAVER_CLIENT_ID/SECRET).", 503);
  }

  const trimmed = query.trim();
  if (!trimmed) {
    throw new NaverShoppingError("검색어를 입력해주세요.", 400);
  }

  const url = new URL(NAVER_SHOP_URL);
  url.searchParams.set("query", trimmed);
  url.searchParams.set("display", String(Math.min(Math.max(display, 1), 40)));
  // 정렬은 'sim'(정확도) — 'asc'(가격순)는 인쇄대행 등 무관 저가 노이즈가 섞임. 관련 상품 중 최저가를 직접 계산.
  url.searchParams.set("sort", "sim");

  let res: Response;
  try {
    res = await fetch(url, {
      headers: {
        "X-Naver-Client-Id": clientId,
        "X-Naver-Client-Secret": clientSecret,
      },
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new NaverShoppingError("네이버 쇼핑 API 호출에 실패했습니다.", 502);
  }

  if (!res.ok) {
    if (res.status === 401 || res.status === 403) {
      throw new NaverShoppingError("네이버 쇼핑 API 자격이 올바르지 않습니다.", 502);
    }
    if (res.status === 429) {
      throw new NaverShoppingError("네이버 쇼핑 API 호출 한도를 초과했습니다.", 502);
    }
    throw new NaverShoppingError(`네이버 쇼핑 API 오류 (${res.status}).`, 502);
  }

  const data = (await res.json()) as {
    total?: number;
    items?: Array<{
      title?: string;
      lprice?: string;
      mallName?: string;
      link?: string;
      image?: string;
      brand?: string;
      maker?: string;
    }>;
  };

  const results: NaverShoppingItem[] = (data.items ?? [])
    .map((i) => ({
      title: stripTags(i.title ?? ""),
      price: parseInt(i.lprice ?? "0", 10),
      mallName: (i.mallName ?? "").trim(),
      link: (i.link ?? "").trim(),
      image: (i.image ?? "").trim(),
      brand: (i.brand ?? "").trim(),
      maker: (i.maker ?? "").trim(),
    }))
    .filter((i) => i.title && Number.isFinite(i.price) && i.price > 0)
    .sort((a, b) => a.price - b.price);

  return {
    query: trimmed,
    total: data.total ?? results.length,
    results,
    lowest: results[0] ?? null,
  };
}
