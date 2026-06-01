export const LOGIPICK_MARGIN_RATE = 0.05;

export function calculateLogipickPrice(originalPrice: number): number {
  return Math.ceil(originalPrice * (1 + LOGIPICK_MARGIN_RATE));
}

export function calculateOrderLogipickTotal(items: { originalPrice: number; quantity: number }[]): number {
  return items.reduce((sum, item) => {
    return sum + calculateLogipickPrice(item.originalPrice) * item.quantity;
  }, 0);
}

export function calculateOrderOriginalTotal(items: { originalPrice: number; quantity: number }[]): number {
  return items.reduce((sum, item) => sum + item.originalPrice * item.quantity, 0);
}
