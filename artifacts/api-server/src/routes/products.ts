import { Router } from "express";
import { requireAuth } from "../lib/session";
import { calculateLogipickPrice } from "../lib/margin";
import { extractProduct, detectSource, ProductExtractError } from "../lib/productExtract";
import { ExtractProductInfoBody, ImportProductDataBody } from "@workspace/api-zod";

const router = Router();

router.post("/products/extract", requireAuth, async (req, res) => {
  const parsed = ExtractProductInfoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "URL이 필요합니다" });
    return;
  }

  const { url, optionInfo } = parsed.data;

  try {
    const product = await extractProduct(url);
    const logipickPrice = calculateLogipickPrice(product.originalPrice);

    res.json({
      productName: product.productName,
      originalPrice: product.originalPrice,
      logipickPrice,
      source: product.source,
      imageUrl: product.imageUrl,
      optionInfo: optionInfo || null,
    });
  } catch (err) {
    if (err instanceof ProductExtractError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "상품 추출 중 예기치 못한 오류");
    res.status(500).json({ error: "상품 정보를 가져오는 중 오류가 발생했습니다" });
  }
});

// 북마클릿/공유로 클라이언트가 직접 추출한 상품 데이터를 받아 검증 후 가져오기.
// 서버 fetch 없이(봇차단 회피) 호스트 허용목록·가격 검증 + 5% 마진 계산만 수행.
router.post("/products/import", requireAuth, (req, res) => {
  const parsed = ImportProductDataBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "상품 데이터가 올바르지 않습니다" });
    return;
  }

  const { productName, originalPrice, imageUrl, source, url, optionInfo } = parsed.data;

  const detected = detectSource(url);
  if (!detected) {
    res.status(400).json({ error: "쿠팡 또는 네이버 상품 URL만 지원합니다" });
    return;
  }
  if (detected !== source) {
    res.status(400).json({ error: "상품 출처가 URL과 일치하지 않습니다" });
    return;
  }

  const logipickPrice = calculateLogipickPrice(originalPrice);

  res.json({
    productName,
    originalPrice,
    logipickPrice,
    source: detected,
    imageUrl: imageUrl ?? "",
    optionInfo: optionInfo ?? null,
  });
});

export default router;
