// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import React from "react";
import { CartProvider, useCart } from "./CartContext";
import type { CartItem } from "./CartContext";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <CartProvider>{children}</CartProvider>
);

function makeProduct(overrides: Partial<{
  id: number; name: string; brand: string | null; price: number; logipickPrice: number;
  imageUrl: string; source: "COUPANG" | "NAVER" | "LOGIPICK"; externalUrl: string;
}> = {}) {
  return {
    id: 1,
    name: "A4 복사지 500매",
    brand: "더블에이",
    price: 10000,
    logipickPrice: 10500,
    imageUrl: "https://example.com/img.jpg",
    source: "NAVER" as const,
    externalUrl: "https://shopping.naver.com/a",
    ...overrides,
  };
}

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("CartContext — addItem (카탈로그 상품)", () => {
  it("상품 추가 시 items에 1개 생긴다", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    const product = makeProduct();
    act(() => result.current.addItem(product as never));

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].name).toBe("A4 복사지 500매");
    expect(result.current.items[0].quantity).toBe(1);
    expect(result.current.items[0].kind).toBe("catalog");
  });

  it("같은 상품을 두 번 추가하면 quantity가 더해진다", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    const product = makeProduct();
    act(() => {
      result.current.addItem(product as never, 2);
      result.current.addItem(product as never, 3);
    });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].quantity).toBe(5);
  });

  it("다른 상품은 별도 항목으로 추가된다", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addItem(makeProduct({ id: 1, externalUrl: "https://a.com/1" }) as never);
      result.current.addItem(makeProduct({ id: 2, externalUrl: "https://a.com/2" }) as never);
    });

    expect(result.current.items).toHaveLength(2);
  });

  it("옵션이 다르면 별도 항목으로 추가된다", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    const product = makeProduct();
    act(() => {
      result.current.addItem(product as never, 1, { label: "A4", price: 9000 });
      result.current.addItem(product as never, 1, { label: "A3", price: 13000 });
    });

    expect(result.current.items).toHaveLength(2);
  });
});

describe("CartContext — addImported (외부 상품)", () => {
  it("외부 상품 추가 시 kind=imported로 저장된다", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addImported({
        name: "쿠팡 마우스",
        price: 25000,
        logipickPrice: 26250,
        imageUrl: "https://img.coupang.com/m.jpg",
        source: "COUPANG",
        externalUrl: "https://www.coupang.com/vp/products/123",
      });
    });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].kind).toBe("imported");
    expect(result.current.items[0].name).toBe("쿠팡 마우스");
  });

  it("같은 externalUrl+옵션은 수량이 누적된다", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    const imported = {
      name: "쿠팡 마우스",
      price: 25000,
      logipickPrice: 26250,
      imageUrl: "https://img.coupang.com/m.jpg",
      source: "COUPANG" as const,
      externalUrl: "https://www.coupang.com/vp/products/123",
    };
    act(() => {
      result.current.addImported(imported, 1);
      result.current.addImported(imported, 2);
    });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].quantity).toBe(3);
  });
});

describe("CartContext — removeItem / updateQty / clear", () => {
  it("removeItem으로 항목을 삭제한다", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.addItem(makeProduct() as never));
    const key = result.current.items[0].key;
    act(() => result.current.removeItem(key));

    expect(result.current.items).toHaveLength(0);
  });

  it("updateQty로 수량을 변경한다", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.addItem(makeProduct() as never));
    const key = result.current.items[0].key;
    act(() => result.current.updateQty(key, 7));

    expect(result.current.items[0].quantity).toBe(7);
  });

  it("updateQty(key, 0)은 무시된다 (최소 1)", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => result.current.addItem(makeProduct() as never, 3));
    const key = result.current.items[0].key;
    act(() => result.current.updateQty(key, 0));

    expect(result.current.items[0].quantity).toBe(3);
  });

  it("clear() 후 items가 비어있다", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addItem(makeProduct({ id: 1, externalUrl: "https://a.com/1" }) as never);
      result.current.addItem(makeProduct({ id: 2, externalUrl: "https://a.com/2" }) as never);
    });
    act(() => result.current.clear());

    expect(result.current.items).toHaveLength(0);
    expect(result.current.count).toBe(0);
  });
});

describe("CartContext — 수치 계산 (count / subtotal / logipickTotal / marginTotal)", () => {
  it("count = 모든 아이템 수량 합계", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addItem(makeProduct({ id: 1, externalUrl: "https://a.com/1" }) as never, 2);
      result.current.addItem(makeProduct({ id: 2, externalUrl: "https://a.com/2" }) as never, 3);
    });

    expect(result.current.count).toBe(5);
  });

  it("subtotal = originalPrice × quantity 합산", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addItem(makeProduct({ id: 1, price: 10000, logipickPrice: 10500, externalUrl: "https://a.com/1" }) as never, 2);
      result.current.addItem(makeProduct({ id: 2, price: 20000, logipickPrice: 21000, externalUrl: "https://a.com/2" }) as never, 1);
    });

    expect(result.current.subtotal).toBe(40000);
  });

  it("logipickTotal = logipickPrice × quantity 합산", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addItem(makeProduct({ id: 1, price: 10000, logipickPrice: 10500, externalUrl: "https://a.com/1" }) as never, 2);
    });

    expect(result.current.logipickTotal).toBe(21000);
  });

  it("marginTotal = logipickTotal - subtotal (5% 마진)", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addItem(makeProduct({ id: 1, price: 10000, logipickPrice: 10500, externalUrl: "https://a.com/1" }) as never, 1);
    });

    expect(result.current.marginTotal).toBe(500);
  });

  it("옵션 선택 시 옵션 가격 기준으로 계산된다", () => {
    const { result } = renderHook(() => useCart(), { wrapper });
    act(() => {
      result.current.addItem(
        makeProduct({ price: 10000, logipickPrice: 10500 }) as never,
        2,
        { label: "대용량", price: 15000 },
      );
    });

    expect(result.current.items[0].price).toBe(15000);
    expect(result.current.items[0].logipickPrice).toBe(Math.ceil(15000 * 1.05));
    expect(result.current.subtotal).toBe(30000);
  });
});

describe("CartContext — localStorage 영속성", () => {
  it("아이템 추가 후 새 훅 인스턴스에서도 복원된다", () => {
    const { result: r1 } = renderHook(() => useCart(), { wrapper });
    act(() => r1.current.addItem(makeProduct() as never, 3));
    expect(r1.current.items).toHaveLength(1);

    const { result: r2 } = renderHook(() => useCart(), { wrapper });
    expect(r2.current.items).toHaveLength(1);
    expect(r2.current.items[0].quantity).toBe(3);
  });

  it("clear 후에는 빈 카트로 복원된다", () => {
    const { result: r1 } = renderHook(() => useCart(), { wrapper });
    act(() => {
      r1.current.addItem(makeProduct() as never);
      r1.current.clear();
    });

    const { result: r2 } = renderHook(() => useCart(), { wrapper });
    expect(r2.current.items).toHaveLength(0);
  });
});

describe("CartContext — 구버전 카트 데이터 마이그레이션", () => {
  it("key/kind 없이 productId만 있는 구버전 항목을 catalog 항목으로 마이그레이션한다", () => {
    const oldItems = [
      {
        productId: 42,
        name: "구버전 상품",
        brand: null,
        price: 5000,
        logipickPrice: 5250,
        imageUrl: "https://example.com/old.jpg",
        source: "NAVER",
        externalUrl: "https://shopping.naver.com/old",
        optionInfo: null,
        quantity: 1,
      },
    ];
    localStorage.setItem("logipick_cart_v1", JSON.stringify(oldItems));

    const { result } = renderHook(() => useCart(), { wrapper });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].kind).toBe("catalog");
    expect(result.current.items[0].productId).toBe(42);
  });

  it("quantity가 없는 잘못된 항목은 무시한다", () => {
    const badItems = [{ productId: 1, name: "broken" }];
    localStorage.setItem("logipick_cart_v1", JSON.stringify(badItems));

    const { result } = renderHook(() => useCart(), { wrapper });

    expect(result.current.items).toHaveLength(0);
  });
});
