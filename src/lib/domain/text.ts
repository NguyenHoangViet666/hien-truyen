/** Bỏ dấu tiếng Việt và viết thường, dùng để tìm kiếm và tạo slug. */
export const plain = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");

export const slugify = (s: string) =>
  plain(s).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "truyen";

/** Mỗi dòng không trống là một đoạn văn. */
export const paragraphs = (body: string) => body.split(/\r?\n/).map((p) => p.trim()).filter(Boolean);

export const countWords = (body: string) => body.split(/\s+/).filter(Boolean).length;

export const readingMinutes = (words: number) => Math.max(1, Math.round(words / 220));

/** Chia tên truyện thành ít dòng nhất mà bìa còn đọc được. Càng nhiều dòng chữ càng nhỏ, để không đè lên tranh. */
export function coverTitle(title: string): { lines: string[]; size: number } {
  const words = title.trim().split(/\s+/);
  const want = Math.min(4, words.length, Math.max(1, Math.ceil(title.length / 13)));
  const fit = (max: number) => {
    const lines: string[] = [];
    for (const w of words) {
      const last = lines.at(-1);
      if (last !== undefined && last.length + 1 + w.length <= max) lines[lines.length - 1] = `${last} ${w}`;
      else lines.push(w);
    }
    return lines;
  };
  let max = Math.max(...words.map((w) => w.length));
  while (fit(max).length > want) max++;
  const lines = fit(max);
  const longest = Math.max(...lines.map((l) => l.length));
  return { lines, size: Math.floor(Math.min([34, 34, 28, 23][lines.length - 1]!, 258 / (longest * 0.55))) };
}

/** Chỉ cho quay lại đường dẫn trong web này sau khi đăng nhập. */
export const safeNext = (v: unknown) => (typeof v === "string" && /^\/(?![/\\])[^\\\s]*$/.test(v) ? v : "/");

/** Đoạn kẹp giữa hai cặp gạch đứng ||như này|| là chỗ tiết lộ nội dung, phải bấm mới thấy. */
export const spoilers = (line: string): { text: string; hide: boolean }[] =>
  line.split(/\|\|(.+?)\|\|/).map((text, i) => ({ text, hide: i % 2 === 1 })).filter((p) => p.text);

/** Trích ngắn cho thông báo và danh sách, chỗ tiết lộ nội dung thì che đi. */
export const excerpt = (body: string, max: number) => {
  const s = body.replace(/\|\|.+?\|\|/gs, "(đã che)").replace(/\s+/g, " ").trim();
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`;
};
