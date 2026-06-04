import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { DeltaBadge } from "./DeltaBadge";

const wonFormat = (v: number) => `${v.toLocaleString("ko-KR")}원`;
const rateFormat = (v: number) => `${v.toFixed(1)}%p`;

describe("DeltaBadge", () => {
  describe("지난달 데이터 없음 (previous === null)", () => {
    it("배지를 렌더링하지 않는다", () => {
      const { container } = render(
        <DeltaBadge current={100} previous={null} format={wonFormat} />,
      );
      expect(container).toBeEmptyDOMElement();
    });

    it("sourcedItems === 0 인 경우 배지 없음 — 절감액 카드", () => {
      const prevMargin = { sourcedItems: 0, totalSavings: 50000 };
      const previous =
        prevMargin.sourcedItems > 0 ? prevMargin.totalSavings : null;
      const { container } = render(
        <DeltaBadge current={80000} previous={previous} format={wonFormat} />,
      );
      expect(container).toBeEmptyDOMElement();
    });

    it("sourcedItems === 0 인 경우 배지 없음 — 실마진율 카드", () => {
      const prevMargin = { sourcedItems: 0, sourcedMarginRate: 8.5 };
      const previous =
        prevMargin.sourcedItems > 0 ? prevMargin.sourcedMarginRate : null;
      const { container } = render(
        <DeltaBadge current={10.2} previous={previous} format={rateFormat} />,
      );
      expect(container).toBeEmptyDOMElement();
    });

    it("sourcedItems === 0 인 경우 배지 없음 — 커버리지 카드", () => {
      const prevMargin = { sourcedItems: 0, coverageRate: 60.0 };
      const previous =
        prevMargin.sourcedItems > 0 ? prevMargin.coverageRate : null;
      const { container } = render(
        <DeltaBadge current={75.0} previous={previous} format={rateFormat} />,
      );
      expect(container).toBeEmptyDOMElement();
    });
  });

  describe("지난달 데이터 있음 (sourcedItems > 0)", () => {
    it("양수 증가 시 배지가 렌더링된다 — 절감액 카드", () => {
      const prevMargin = { sourcedItems: 3, totalSavings: 50000 };
      const previous =
        prevMargin.sourcedItems > 0 ? prevMargin.totalSavings : null;
      render(
        <DeltaBadge
          current={80000}
          previous={previous}
          format={wonFormat}
          testId="dash-savings-delta"
        />,
      );
      expect(screen.getByTestId("dash-savings-delta")).toBeInTheDocument();
      expect(screen.getByTestId("dash-savings-delta")).toHaveTextContent(
        "30,000원",
      );
    });

    it("양수 증가 시 배지가 렌더링된다 — 실마진율 카드", () => {
      const prevMargin = { sourcedItems: 5, sourcedMarginRate: 8.5 };
      const previous =
        prevMargin.sourcedItems > 0 ? prevMargin.sourcedMarginRate : null;
      render(
        <DeltaBadge
          current={10.2}
          previous={previous}
          format={rateFormat}
          testId="dash-margin-rate-delta"
        />,
      );
      expect(
        screen.getByTestId("dash-margin-rate-delta"),
      ).toBeInTheDocument();
      expect(
        screen.getByTestId("dash-margin-rate-delta"),
      ).toHaveTextContent("1.7%p");
    });

    it("양수 증가 시 배지가 렌더링된다 — 커버리지 카드", () => {
      const prevMargin = { sourcedItems: 2, coverageRate: 60.0 };
      const previous =
        prevMargin.sourcedItems > 0 ? prevMargin.coverageRate : null;
      render(
        <DeltaBadge
          current={75.0}
          previous={previous}
          format={rateFormat}
          testId="dash-coverage-delta"
        />,
      );
      expect(screen.getByTestId("dash-coverage-delta")).toBeInTheDocument();
      expect(screen.getByTestId("dash-coverage-delta")).toHaveTextContent(
        "15.0%p",
      );
    });

    it("음수 감소 시에도 배지가 렌더링된다", () => {
      render(
        <DeltaBadge
          current={40000}
          previous={80000}
          format={wonFormat}
          testId="dash-savings-delta"
        />,
      );
      expect(screen.getByTestId("dash-savings-delta")).toBeInTheDocument();
      expect(screen.getByTestId("dash-savings-delta")).toHaveTextContent(
        "40,000원",
      );
    });

    it("전월과 동일한 경우 '전월과 동일' 텍스트를 표시한다", () => {
      render(
        <DeltaBadge
          current={50000}
          previous={50000}
          format={wonFormat}
          testId="dash-savings-delta"
        />,
      );
      expect(screen.getByTestId("dash-savings-delta")).toHaveTextContent(
        "전월과 동일",
      );
    });
  });

  describe("실마진율 %p 단위 포맷", () => {
    it("차이가 양수이면 X.X%p 형태로 표시된다", () => {
      render(
        <DeltaBadge
          current={12.3}
          previous={10.0}
          format={rateFormat}
          testId="margin-rate-badge"
        />,
      );
      expect(screen.getByTestId("margin-rate-badge")).toHaveTextContent(
        "2.3%p",
      );
    });

    it("차이가 음수이면 절댓값 X.X%p 형태로 표시된다", () => {
      render(
        <DeltaBadge
          current={8.0}
          previous={10.5}
          format={rateFormat}
          testId="margin-rate-badge"
        />,
      );
      expect(screen.getByTestId("margin-rate-badge")).toHaveTextContent(
        "2.5%p",
      );
    });

    it("소수점 반올림 후 0이면 '전월과 동일'을 표시한다", () => {
      render(
        <DeltaBadge
          current={10.04}
          previous={10.0}
          format={rateFormat}
          testId="margin-rate-badge"
        />,
      );
      expect(screen.getByTestId("margin-rate-badge")).toHaveTextContent(
        "전월과 동일",
      );
    });
  });
});
