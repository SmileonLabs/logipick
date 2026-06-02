import { Router } from "express";
import { db, categoriesTable, productsTable, eventsTable } from "@workspace/db";
import { eq, and, or, ilike, sql, asc, desc, ne } from "drizzle-orm";
import { calculateLogipickPrice } from "../lib/margin";

const router = Router();

type ProductRow = typeof productsTable.$inferSelect & {
  categoryName: string | null;
  categorySlug: string | null;
};

function serializeProduct(p: ProductRow) {
  const price = parseFloat(p.price);
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    categoryId: p.categoryId,
    categoryName: p.categoryName,
    categorySlug: p.categorySlug,
    brand: p.brand,
    price,
    logipickPrice: calculateLogipickPrice(price),
    imageUrl: p.imageUrl,
    images: p.images ?? [],
    options: p.options ?? [],
    specs: p.specs ?? [],
    source: p.source,
    externalUrl: p.externalUrl,
    rating: parseFloat(p.rating),
    reviewCount: p.reviewCount,
    discountRate: p.discountRate,
    isFeatured: p.isFeatured,
    isNew: p.isNew,
  };
}

router.get("/categories", async (_req, res) => {
  const rows = await db
    .select({
      id: categoriesTable.id,
      name: categoriesTable.name,
      slug: categoriesTable.slug,
      icon: categoriesTable.icon,
      sortOrder: categoriesTable.sortOrder,
      productCount: sql<number>`count(${productsTable.id})::int`,
    })
    .from(categoriesTable)
    .leftJoin(
      productsTable,
      and(eq(productsTable.categoryId, categoriesTable.id), eq(productsTable.isActive, true)),
    )
    .groupBy(categoriesTable.id)
    .orderBy(asc(categoriesTable.sortOrder), asc(categoriesTable.id));

  res.json(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      slug: r.slug,
      icon: r.icon,
      productCount: r.productCount,
    })),
  );
});

router.get("/products", async (req, res) => {
  const { categoryId, categorySlug, search, sort, featured, isNew, onSale, limit } = req.query;

  const conditions = [eq(productsTable.isActive, true)];

  if (typeof categoryId === "string" && categoryId.trim() !== "") {
    const id = Number(categoryId);
    if (Number.isInteger(id)) conditions.push(eq(productsTable.categoryId, id));
  }
  if (typeof categorySlug === "string" && categorySlug.trim() !== "") {
    conditions.push(eq(categoriesTable.slug, categorySlug));
  }
  if (typeof search === "string" && search.trim() !== "") {
    const term = `%${search.trim()}%`;
    conditions.push(
      or(ilike(productsTable.name, term), ilike(productsTable.brand, term))!,
    );
  }
  if (featured === "true") conditions.push(eq(productsTable.isFeatured, true));
  if (isNew === "true") conditions.push(eq(productsTable.isNew, true));
  if (onSale === "true") conditions.push(sql`${productsTable.discountRate} > 0`);

  let orderBy;
  switch (sort) {
    case "price_asc":
      orderBy = [asc(productsTable.price)];
      break;
    case "price_desc":
      orderBy = [desc(productsTable.price)];
      break;
    case "rating":
      orderBy = [desc(productsTable.rating), desc(productsTable.reviewCount)];
      break;
    case "newest":
      orderBy = [desc(productsTable.createdAt)];
      break;
    case "popular":
    default:
      orderBy = [desc(productsTable.reviewCount)];
      break;
  }

  const lim = typeof limit === "string" ? Number(limit) : NaN;

  let q = db
    .select({
      ...getProductColumns(),
      categoryName: categoriesTable.name,
      categorySlug: categoriesTable.slug,
    })
    .from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .where(and(...conditions))
    .orderBy(...orderBy)
    .$dynamic();

  if (Number.isInteger(lim) && lim > 0) q = q.limit(lim);

  const rows = await q;
  res.json(rows.map((r) => serializeProduct(r as ProductRow)));
});

router.get("/products/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(404).json({ error: "상품을 찾을 수 없습니다" });
    return;
  }

  const [row] = await db
    .select({
      ...getProductColumns(),
      categoryName: categoriesTable.name,
      categorySlug: categoriesTable.slug,
    })
    .from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .where(and(eq(productsTable.id, id), eq(productsTable.isActive, true)))
    .limit(1);

  if (!row) {
    res.status(404).json({ error: "상품을 찾을 수 없습니다" });
    return;
  }

  const relatedRows = await db
    .select({
      ...getProductColumns(),
      categoryName: categoriesTable.name,
      categorySlug: categoriesTable.slug,
    })
    .from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .where(
      and(
        eq(productsTable.categoryId, row.categoryId),
        eq(productsTable.isActive, true),
        ne(productsTable.id, id),
      ),
    )
    .orderBy(desc(productsTable.reviewCount))
    .limit(4);

  res.json({
    ...serializeProduct(row as ProductRow),
    related: relatedRows.map((r) => serializeProduct(r as ProductRow)),
  });
});

router.get("/events", async (_req, res) => {
  const rows = await db
    .select()
    .from(eventsTable)
    .where(eq(eventsTable.isActive, true))
    .orderBy(asc(eventsTable.sortOrder), asc(eventsTable.id));

  res.json(
    rows.map((e) => ({
      id: e.id,
      title: e.title,
      subtitle: e.subtitle,
      imageUrl: e.imageUrl,
      bgColor: e.bgColor,
      linkUrl: e.linkUrl,
    })),
  );
});

function getProductColumns() {
  return {
    id: productsTable.id,
    name: productsTable.name,
    description: productsTable.description,
    categoryId: productsTable.categoryId,
    brand: productsTable.brand,
    price: productsTable.price,
    imageUrl: productsTable.imageUrl,
    images: productsTable.images,
    options: productsTable.options,
    specs: productsTable.specs,
    source: productsTable.source,
    externalUrl: productsTable.externalUrl,
    rating: productsTable.rating,
    reviewCount: productsTable.reviewCount,
    discountRate: productsTable.discountRate,
    isFeatured: productsTable.isFeatured,
    isNew: productsTable.isNew,
    isActive: productsTable.isActive,
    createdAt: productsTable.createdAt,
    updatedAt: productsTable.updatedAt,
  };
}

export default router;
