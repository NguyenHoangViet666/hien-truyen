const TZ = "Asia/Ho_Chi_Minh";
/** Ngày theo giờ Việt Nam, dạng 2026-12-27. */
export const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
const DAY = 86_400_000;

/** Giờ đăng theo giờ Việt Nam: "21:00 hôm nay", "Hôm qua", "12/03/2026". */
export function timeLabel(d: Date, now = new Date()): string {
  const diff = Math.round((Date.parse(day(now)) - Date.parse(day(d))) / DAY);
  if (diff <= 0) return `${new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(d)} hôm nay`;
  if (diff === 1) return "Hôm qua";
  if (diff < 7) return `${diff} ngày trước`;
  return new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" }).format(d);
}

/** "21:00 ngày 30/12/2026", theo giờ Việt Nam. */
export const dateTimeLabel = (d: Date) =>
  `${new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(d)} ngày ${day(d).split("-").reverse().join("/")}`;

/** 0 giờ Việt Nam của một ngày dạng 2026-12-27. */
export const dayStart = (d: string) => new Date(`${d}T00:00:00+07:00`);

/** n ngày gần nhất tính cả hôm nay, cũ trước mới sau. */
export const lastDays = (n: number, now = new Date()): string[] => {
  const today = Date.parse(day(now));
  return Array.from({ length: n }, (_, i) => new Date(today - (n - 1 - i) * DAY).toISOString().slice(0, 10));
};
