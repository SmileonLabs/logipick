import { Router } from "express";
import { requireAuth } from "../lib/session";
import { calculateLogipickPrice } from "../lib/margin";
import { ExtractProductInfoBody } from "@workspace/api-zod";

const router = Router();

// Mock product data pool for realistic responses
const MOCK_PRODUCTS = [
  {
    productName: "3M 스카치 투명 테이프 (대용량 10롤 세트)",
    originalPrice: 18500,
    imageUrl: "https://images.unsplash.com/photo-1586495777744-4e6b0c9b6b3e?w=400&q=80",
  },
  {
    productName: "모나미 볼펜 153 (검정, 20개입)",
    originalPrice: 9900,
    imageUrl: "https://images.unsplash.com/photo-1585336261022-680e295ce3fe?w=400&q=80",
  },
  {
    productName: "삼성전자 A4 복사용지 (80g, 500매)",
    originalPrice: 25000,
    imageUrl: "https://images.unsplash.com/photo-1481253127861-534498168948?w=400&q=80",
  },
  {
    productName: "알파 포스트잇 메모지 (75x75mm, 노랑 100매)",
    originalPrice: 4500,
    imageUrl: "https://images.unsplash.com/photo-1607434472257-d9f8e57a643d?w=400&q=80",
  },
  {
    productName: "링크 USB 허브 (4포트, USB 3.0)",
    originalPrice: 32000,
    imageUrl: "https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80",
  },
];

function detectSource(url: string): "COUPANG" | "NAVER" {
  if (url.includes("coupang.com")) return "COUPANG";
  if (url.includes("smartstore.naver.com") || url.includes("shopping.naver.com")) return "NAVER";
  // Default to COUPANG for unknown URLs
  return url.length % 2 === 0 ? "COUPANG" : "NAVER";
}

function mockExtractProduct(url: string) {
  // TODO: 실제 크롤러 연동 시 이 함수를 교체하세요.
  // - 쿠팡: Playwright/Puppeteer로 https://www.coupang.com/vp/products/{id} 파싱
  // - 네이버: smartstore.naver.com API 또는 Playwright로 파싱
  // - 반환값: { productName, originalPrice, imageUrl, optionInfo }
  // - 크롤링 실패 시 null 반환 → 404 응답
  const idx = url.length % MOCK_PRODUCTS.length;
  return MOCK_PRODUCTS[idx];
}

router.post("/products/extract", requireAuth, async (req, res) => {
  const parsed = ExtractProductInfoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "URL이 필요합니다" });
    return;
  }

  const { url, optionInfo } = parsed.data;

  const mock = mockExtractProduct(url);
  if (!mock) {
    res.status(400).json({ error: "지원하지 않는 URL입니다" });
    return;
  }

  const source = detectSource(url);
  const logipickPrice = calculateLogipickPrice(mock.originalPrice);

  res.json({
    productName: mock.productName,
    originalPrice: mock.originalPrice,
    logipickPrice,
    source,
    imageUrl: mock.imageUrl,
    optionInfo: optionInfo || null,
  });
});

export default router;
