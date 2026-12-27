import { describe, expect, it } from "vitest";
import { swapTarget, whyNotPublish, whyNotUnpublish, type ChapterSlot } from "@/lib/domain/chapters";
import { coverTitle, countWords, paragraphs, plain, slugify, excerpt, spoilers } from "@/lib/domain/text";
import { parsePrefs, resumeAt, DEFAULT_PREFS } from "@/lib/domain/reader";
import { safeNext } from "@/lib/domain/text";
import { finishRate, ticks, versus } from "@/lib/domain/chart";
import { lastDays, timeLabel } from "@/lib/domain/time";

describe("chữ", () => {
  it("bỏ dấu, kể cả đ", () => expect(plain("Đường Tới Hải Đăng")).toBe("duong toi hai dang"));
  it("slug không rỗng", () => { expect(slugify("Cáo trắng, nhà số 7!")).toBe("cao-trang-nha-so-7"); expect(slugify("無限")).toBe("truyen"); });
  it("đoạn văn và số từ", () => { expect(paragraphs("a\r\n\n  b ")).toEqual(["a", "b"]); expect(countWords("  một hai\nba ")).toBe(3); });
  it("tên trên bìa giữ đủ chữ và vừa khung", () => {
    for (const t of ["Mưa", "Chuyến tàu cuối đến ga Mùa Hạ", "Quán phở của tôi mở cửa sang dị giới", "Supercalifragilisticexpialidocious", "Một cái tên truyện dài gần chạm trần tám mươi ký tự để thử xem bìa có vỡ không"]) {
      const { lines, size } = coverTitle(t);
      expect(lines.join(" ")).toBe(t);
      expect(lines.length).toBeLessThanOrEqual(4);
      expect(size).toBeGreaterThanOrEqual(13);
      expect(Math.max(...lines.map((l) => l.length)) * size * 0.55).toBeLessThanOrEqual(258);
    }
  });
});

describe("giờ đăng theo giờ Việt Nam", () => {
  const now = new Date("2026-12-27T01:00:00Z"); // 8 giờ sáng ở Việt Nam
  it("tính ngày theo Việt Nam, không theo UTC", () => {
    expect(timeLabel(new Date("2026-12-26T17:30:00Z"), now)).toBe("00:30 hôm nay");
    expect(timeLabel(new Date("2026-12-26T16:30:00Z"), now)).toBe("Hôm qua");
    expect(timeLabel(new Date("2026-12-23T05:00:00Z"), now)).toBe("4 ngày trước");
    expect(timeLabel(new Date("2026-03-01T05:00:00Z"), now)).toBe("01/03/2026");
  });
});

describe("thứ tự chương", () => {
  const all: ChapterSlot[] = [{ id: 1, position: 1, status: "published" }, { id: 2, position: 2, status: "published" }, { id: 3, position: 3, status: "draft" }, { id: 4, position: 4, status: "draft" }];
  it("chỉ đăng được chương kế tiếp và có chữ", () => {
    expect(whyNotPublish(all, 3, "chữ")).toBeNull();
    expect(whyNotPublish(all, 3, "  ")).toMatch(/chưa có chữ/);
    expect(whyNotPublish(all, 4, "chữ")).toMatch(/chương 3 trước/);
    expect(whyNotPublish(all, 2, "chữ")).toMatch(/đã đăng/);
    expect(whyNotPublish(all, 9, "chữ")).toMatch(/Không tìm thấy/);
  });
  it("chỉ gỡ được chương đăng gần nhất", () => { expect(whyNotUnpublish(all, 2)).toBeNull(); expect(whyNotUnpublish(all, 1)).toMatch(/gần nhất/); expect(whyNotUnpublish(all, 3)).toMatch(/chưa đăng/); });
  it("chỉ đổi chỗ hai bản nháp", () => { expect(swapTarget(all, 4, -1)?.id).toBe(3); expect(swapTarget(all, 3, -1)).toBeNull(); expect(swapTarget(all, 4, 1)).toBeNull(); });
});

describe("trang đọc", () => {
  it("cookie hỏng hoặc lạ thì về mặc định", () => {
    expect(parsePrefs()).toEqual(DEFAULT_PREFS); expect(parsePrefs("{hỏng")).toEqual(DEFAULT_PREFS); expect(parsePrefs("null")).toEqual(DEFAULT_PREFS);
    expect(parsePrefs('{"fs":999,"lh":9,"ff":"x","n":"\\"><script>"}')).toEqual(DEFAULT_PREFS); expect(parsePrefs('{"fs":22,"n":"dem"}')).toMatchObject({ fs: 22, n: "dem" });
  });
  it("đọc xong thì mời chương kế, chưa có thì ở lại", () => {
    expect(resumeAt({ position: 1, percent: 100, chapterCount: 2 })).toBe(2); expect(resumeAt({ position: 2, percent: 100, chapterCount: 2 })).toBe(2); expect(resumeAt({ position: 1, percent: 40, chapterCount: 2 })).toBe(1);
  });
  it("chỉ quay lại đường dẫn trong web", () => {
    expect(safeNext("/tu?a=1")).toBe("/tu?a=1");
    for (const bad of ["//evil.vn", "/\\evil.vn", "https://evil.vn", "javascript:alert(1)", "", undefined, ["/a"]]) expect(safeNext(bad)).toBe("/");
  });
});

describe("biểu đồ", () => {
  it("mốc trục tròn số và phủ hết", () => {
    expect(ticks(0)).toEqual([0, 1]); expect(ticks(3)).toEqual([0, 1, 2, 3]); expect(ticks(87)).toEqual([0, 50, 100]);
    for (const m of [1, 7, 19, 101, 999, 12345]) { const t = ticks(m); expect(t.at(-1)).toBeGreaterThanOrEqual(m); expect(t.length).toBeLessThanOrEqual(6); expect(t.every(Number.isInteger)).toBe(true); }
  });
  it("các ngày tính theo Việt Nam", () => expect(lastDays(3, new Date("2026-12-31T18:00:00Z"))).toEqual(["2026-12-30", "2026-12-31", "2027-01-01"]));
  it("so với kỳ trước", () => expect([[5, 0], [52, 1], [150, 100], [80, 100], [100, 100], [570, 100]].map(([a, b]) => versus(a!, b!, "7 ngày"))).toEqual(["Chưa có số liệu 7 ngày trước đó", "7 ngày trước đó có 1", "Tăng 50% so với 7 ngày trước đó", "Giảm 20% so với 7 ngày trước đó", "Bằng 7 ngày trước đó", "Gấp 5,7 lần 7 ngày trước đó"]));
  it("tỉ lệ đọc hết", () => { expect(finishRate({ views: 0, finishes: 0 })).toBeNull(); expect(finishRate({ views: 3, finishes: 1 })).toBe(33); expect(finishRate({ views: 1, finishes: 4 })).toBe(100); });
});

describe("chỗ tiết lộ nội dung", () => {
  it("tách phần cần che", () => {
    expect(spoilers("Hóa ra ||bác diệc|| lái tàu")).toEqual([{ text: "Hóa ra ", hide: false }, { text: "bác diệc", hide: true }, { text: " lái tàu", hide: false }]);
    expect(spoilers("a || b")).toEqual([{ text: "a || b", hide: false }]); expect(spoilers("||||")).toEqual([{ text: "||||", hide: false }]);
  });
  it("trích ngắn không làm lộ", () => { expect(excerpt("Kết:\n||cả hai chết||", 50)).toBe("Kết: (đã che)"); expect(excerpt("một hai ba bốn", 8)).toBe("một hai…"); });
});
