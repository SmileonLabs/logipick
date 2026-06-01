import { Router } from "express";
import { requireAuth } from "../lib/session";
import { calculateLogipickPrice } from "../lib/margin";
import { extractProduct, ProductExtractError } from "../lib/productExtract";
import { ExtractProductInfoBody } from "@workspace/api-zod";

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

export default router;
