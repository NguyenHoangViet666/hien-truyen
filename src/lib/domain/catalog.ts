export const GENRES = {
  "ky-ao": "Kỳ ảo", "phieu-luu": "Phiêu lưu", hai: "Hài", "di-gioi": "Dị giới", "doi-thuong": "Đời thường",
  "cong-so": "Công sở", "bi-an": "Bí ẩn", "vien-tuong": "Viễn tưởng", "tinh-cam": "Tình cảm", "kinh-di": "Kinh dị",
} as const;
export type Genre = keyof typeof GENRES;
export const GENRE_KEYS = Object.keys(GENRES) as Genre[];
export const isGenre = (s: unknown): s is Genre => typeof s === "string" && Object.hasOwn(GENRES, s);

/** Tranh giấy cắt dùng làm bìa. ink: màu chữ, band: màu nền trang truyện. */
export const SCENES = {
  ga: { name: "Đoàn tàu bên biển", ink: "#3a1730", band: "#a83a3a" },
  pho: { name: "Bát phở và rồng", ink: "#ffffff", band: "#17604f" },
  cao: { name: "Cáo trắng dưới ô", ink: "#ffffff", band: "#3c3277" },
  ma: { name: "Ma Vương cầm đơn", ink: "#3a1730", band: "#98304f" },
  rua: { name: "Hiệu sách trên lưng rùa", ink: "#12373b", band: "#1c6f78" },
  noi: { name: "Chiếc nồi cau có", ink: "#ffffff", band: "#5f3585" },
  sao: { name: "Hải đăng đêm sao", ink: "#ffe9a8", band: "#28497d" },
  hong: { name: "Người máy và cây hồng", ink: "#1d4a30", band: "#2e6b45" },
} as const;
export type Scene = keyof typeof SCENES;
export const SCENE_KEYS = Object.keys(SCENES) as Scene[];
