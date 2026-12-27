export type ReaderPrefs = { fs: number; lh: number; ff: "co" | "khong"; n: "" | "giay" | "nang" | "bien" | "dem" };
export const DEFAULT_PREFS: ReaderPrefs = { fs: 19, lh: 1.8, ff: "co", n: "" };

/** Đọc cài đặt từ cookie, giá trị lạ thì về mặc định. */
export function parsePrefs(raw?: string): ReaderPrefs {
  try {
    const p = JSON.parse(raw ?? "") as Partial<ReaderPrefs>;
    return {
      fs: typeof p.fs === "number" && p.fs >= 15 && p.fs <= 28 ? Math.round(p.fs) : DEFAULT_PREFS.fs,
      lh: [1.6, 1.8, 2.05].includes(p.lh as number) ? p.lh! : DEFAULT_PREFS.lh,
      ff: p.ff === "khong" ? "khong" : "co",
      n: ["giay", "nang", "bien", "dem"].includes(p.n as string) ? p.n! : "",
    };
  } catch { return DEFAULT_PREFS; }
}

/** Từ mức này coi như đã đọc xong chương. */
export const DONE = 97;
/** Chương nên mở khi bấm đọc tiếp: xong chương cũ thì sang chương kế, nếu đã có. */
export const resumeAt = (p: { position: number; percent: number; chapterCount: number }) =>
  p.percent >= DONE && p.position < p.chapterCount ? p.position + 1 : p.position;
