import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import type { Product } from "@workspace/api-client-react";

export type CartItem = {
  key: string;
  kind: "catalog" | "imported";
  productId: number | null;
  name: string;
  brand: string | null;
  price: number;
  logipickPrice: number;
  imageUrl: string;
  source: Product["source"];
  externalUrl: string;
  optionInfo: string | null;
  quantity: number;
};

export type ImportedProduct = {
  name: string;
  price: number;
  logipickPrice: number;
  imageUrl: string;
  source: Product["source"];
  externalUrl: string;
  optionInfo?: string | null;
  productId?: number | null;
};

type CartContextValue = {
  items: CartItem[];
  count: number;
  subtotal: number;
  logipickTotal: number;
  marginTotal: number;
  addItem: (product: Product, quantity?: number, option?: { label: string; price: number }) => void;
  addImported: (product: ImportedProduct, quantity?: number) => void;
  removeItem: (key: string) => void;
  updateQty: (key: string, quantity: number) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

const STORAGE_KEY = "logipick_cart_v1";

// 마진 5% (서버 calculateLogipickPrice와 동일: 올림).
const MARGIN_RATE = 0.05;
function logipickOf(price: number): number {
  return Math.ceil(price * (1 + MARGIN_RATE));
}

function catalogKey(id: number, optionLabel?: string | null): string {
  const opt = (optionLabel ?? "").trim();
  return opt ? `catalog:${id}::${opt}` : `catalog:${id}`;
}

function importedKey(externalUrl: string, optionInfo?: string | null): string {
  return `imported:${externalUrl}::${(optionInfo ?? "").trim()}`;
}

// Migrates older cart entries (pre key/kind) to the current shape.
function loadCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((i) => i && typeof i.quantity === "number")
      .map((i): CartItem | null => {
        if (typeof i.key === "string" && (i.kind === "catalog" || i.kind === "imported")) {
          return {
            key: i.key,
            kind: i.kind,
            productId: typeof i.productId === "number" ? i.productId : null,
            name: String(i.name ?? ""),
            brand: i.brand ?? null,
            price: Number(i.price) || 0,
            logipickPrice: Number(i.logipickPrice) || 0,
            imageUrl: String(i.imageUrl ?? ""),
            source: i.source,
            externalUrl: String(i.externalUrl ?? ""),
            optionInfo: i.optionInfo ?? null,
            quantity: i.quantity,
          };
        }
        if (typeof i.productId === "number") {
          return {
            key: catalogKey(i.productId),
            kind: "catalog",
            productId: i.productId,
            name: String(i.name ?? ""),
            brand: i.brand ?? null,
            price: Number(i.price) || 0,
            logipickPrice: Number(i.logipickPrice) || 0,
            imageUrl: String(i.imageUrl ?? ""),
            source: i.source,
            externalUrl: String(i.externalUrl ?? ""),
            optionInfo: i.optionInfo ?? null,
            quantity: i.quantity,
          };
        }
        return null;
      })
      .filter((i): i is CartItem => i !== null);
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => loadCart());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      /* ignore quota errors */
    }
  }, [items]);

  const bump = useCallback((key: string, makeItem: () => CartItem, quantity: number) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key ? { ...i, quantity: i.quantity + quantity } : i,
        );
      }
      return [...prev, makeItem()];
    });
  }, []);

  const addItem = useCallback(
    (product: Product, quantity = 1, option?: { label: string; price: number }) => {
      const key = catalogKey(product.id, option?.label);
      bump(
        key,
        () => ({
          key,
          kind: "catalog",
          productId: product.id,
          name: product.name,
          brand: product.brand ?? null,
          price: option ? option.price : product.price,
          logipickPrice: option ? logipickOf(option.price) : product.logipickPrice,
          imageUrl: product.imageUrl,
          source: product.source,
          externalUrl: product.externalUrl,
          optionInfo: option ? option.label : null,
          quantity,
        }),
        quantity,
      );
    },
    [bump],
  );

  const addImported = useCallback(
    (product: ImportedProduct, quantity = 1) => {
      const key = importedKey(product.externalUrl, product.optionInfo);
      bump(
        key,
        () => ({
          key,
          kind: "imported",
          productId: product.productId ?? null,
          name: product.name,
          brand: null,
          price: product.price,
          logipickPrice: product.logipickPrice,
          imageUrl: product.imageUrl,
          source: product.source,
          externalUrl: product.externalUrl,
          optionInfo: product.optionInfo ?? null,
          quantity,
        }),
        quantity,
      );
    },
    [bump],
  );

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const updateQty = useCallback((key: string, quantity: number) => {
    if (quantity < 1) return;
    setItems((prev) => prev.map((i) => (i.key === key ? { ...i, quantity } : i)));
  }, []);

  const clear = useCallback(() => setItems([]), []);

  const count = items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const logipickTotal = items.reduce((s, i) => s + i.logipickPrice * i.quantity, 0);
  const marginTotal = logipickTotal - subtotal;

  return (
    <CartContext.Provider
      value={{ items, count, subtotal, logipickTotal, marginTotal, addItem, addImported, removeItem, updateQty, clear }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
