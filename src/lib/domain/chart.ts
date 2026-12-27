/** Các mốc trục dọc tròn số, luôn bắt đầu từ 0 và phủ hết giá trị lớn nhất. */
export function ticks(max: number, want = 4): number[] {
  const rough = Math.max(1, max) / want;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= rough)!);
  const top = Math.ceil(Math.max(1, max) / step);
  return Array.from({ length: top + 1 }, (_, i) => i * step);
}

/** Tỉ lệ đọc hết, null khi chưa có ai mở. */
export const finishRate = (r: { views: number; finishes: number }) =>
  r.views ? Math.min(100, Math.round((r.finishes / r.views) * 100)) : null;
