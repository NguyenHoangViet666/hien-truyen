const TZ = "Asia/Ho_Chi_Minh";
const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
const DAY = 86_400_000;

/** Giờ đăng theo giờ Việt Nam: "21:00 hôm nay", "Hôm qua", "12/03/2026". */
export function timeLabel(d: Date, now = new Date()): string {
  const diff = Math.round((Date.parse(day(now)) - Date.parse(day(d))) / DAY);
  if (diff <= 0) return `${new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(d)} hôm nay`;
  if (diff === 1) return "Hôm qua";
  if (diff < 7) return `${diff} ngày trước`;
  return new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}
