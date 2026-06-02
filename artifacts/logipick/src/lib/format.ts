export function formatWon(n: number): string {
  return `${Math.round(n).toLocaleString("ko-KR")}원`;
}

export function assetUrl(path: string): string {
  if (/^https?:\/\//.test(path) || path.startsWith("data:")) return path;
  const base = import.meta.env.BASE_URL;
  const clean = path.replace(/^\//, "");
  return `${base}${clean}`;
}
