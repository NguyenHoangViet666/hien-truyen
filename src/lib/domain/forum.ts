import { slugify } from "./text";

export const BOARDS = {
  truyen: { name: "Bàn truyện", note: "Đoán cốt truyện, bênh nhân vật, cãi nhau có văn hóa." },
  "tim-truyen": { name: "Tìm truyện", note: "Tả truyện bạn thèm đọc, có người chỉ cho." },
  viet: { name: "Góc viết", note: "Hỏi nghề, nhờ đọc nháp, than bí chương." },
  "gop-y": { name: "Góp ý", note: "Báo lỗi và xin thêm chức năng cho Hiên Truyện." },
  "thong-bao": { name: "Thông báo", note: "Tin từ ban quản trị." },
} as const;
export type Board = keyof typeof BOARDS;
export const BOARD_KEYS = Object.keys(BOARDS) as Board[];
export const isBoard = (s: unknown): s is Board => typeof s === "string" && Object.hasOwn(BOARDS, s);

export const REASONS = {
  spam: "Quảng cáo, spam", "xuc-pham": "Xúc phạm người khác", "tiet-lo": "Tiết lộ nội dung mà không che", khac: "Không phù hợp",
} as const;
export type Reason = keyof typeof REASONS;
export const REASON_KEYS = Object.keys(REASONS) as Reason[];

/** Việc ghi vào nhật ký kiểm duyệt. */
export const LOG = {
  an: "Ẩn nội dung", hien: "Hiện lại nội dung", "bo-qua": "Bỏ qua báo cáo", "cam-viet": "Tạm ngưng quyền viết", "cho-viet": "Trả lại quyền viết",
  ghim: "Ghim chủ đề", "bo-ghim": "Bỏ ghim chủ đề", dong: "Đóng chủ đề", mo: "Mở lại chủ đề", "chuyen-muc": "Chuyển mục",
  "an-truyen": "Ẩn truyện", "hien-truyen": "Hiện lại truyện", "dau-trang": "Đưa truyện lên đầu trang chủ",
  "khoa-tk": "Khóa tài khoản", "mo-tk": "Mở khóa tài khoản", "doi-vai": "Đổi vai",
} as const;
export type LogAction = keyof typeof LOG;
export const LOG_KEYS = Object.keys(LOG) as LogAction[];

export const POSTS_PER_PAGE = 20;
export const topicUrl = (t: { id: number; title: string }) => `/dien-dan/${t.id}-${slugify(t.title)}`;
/** nth: trả lời thứ mấy trong chủ đề, để mở đúng trang chứa nó. */
export const postUrl = (t: { id: number; title: string }, post: { id: number; nth: number }) => {
  const page = Math.max(1, Math.ceil(post.nth / POSTS_PER_PAGE));
  return `${topicUrl(t)}${page > 1 ? `?trang=${page}` : ""}#bai-${post.id}`;
};
