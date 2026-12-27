/**
 * Luật thứ tự chương: số chương là vị trí trong truyện, và các chương đã đăng luôn liền nhau từ chương 1.
 * Nhờ vậy link chương đã đăng không bao giờ đổi số.
 */
export type ChapterSlot = { id: number; position: number; status: "draft" | "published" };

const published = (all: ChapterSlot[]) => all.filter((c) => c.status === "published").length;

export function whyNotPublish(all: ChapterSlot[], id: number, body: string): string | null {
  const c = all.find((x) => x.id === id);
  if (!c) return "Không tìm thấy chương này";
  if (c.status === "published") return "Chương này đã đăng rồi";
  if (!body.trim()) return "Chương chưa có chữ nào, viết rồi hẵng đăng";
  const next = published(all) + 1;
  if (c.position !== next) return `Đăng chương ${next} trước, rồi mới tới chương ${c.position}`;
  return null;
}

export function whyNotUnpublish(all: ChapterSlot[], id: number): string | null {
  const c = all.find((x) => x.id === id);
  if (!c) return "Không tìm thấy chương này";
  if (c.status !== "published") return "Chương này chưa đăng";
  if (c.position !== published(all)) return "Chỉ gỡ được chương mới đăng gần nhất";
  return null;
}

/** Đổi chỗ một bản nháp với bản nháp liền kề. Trả về null nếu không đổi được. */
export function swapTarget(all: ChapterSlot[], id: number, dir: -1 | 1): ChapterSlot | null {
  const c = all.find((x) => x.id === id);
  const t = c && all.find((x) => x.position === c.position + dir);
  return c && t && c.status === "draft" && t.status === "draft" ? t : null;
}
