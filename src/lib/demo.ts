/** Tài khoản do scripts/seed.ts tạo. Nút vào nhanh chỉ hiện khi DEMO_LOGIN=1. */
export const DEMO = {
  "doc-gia": { email: "docgia@hientruyen.test", label: "Vào vai độc giả" },
  "tac-gia": { email: "tacgia@hientruyen.test", label: "Vào vai tác giả" },
  "kiem-duyet": { email: "kiemduyet@hientruyen.test", label: "Vào vai kiểm duyệt" },
  "quan-tri": { email: "quantri@hientruyen.test", label: "Vào vai quản trị" },
} as const;
export const DEMO_PASSWORD = "hientruyen123";
export const isDemoEmail = (email: string) => Object.values(DEMO).some((d) => d.email === email);
export const demoOn = () => process.env.DEMO_LOGIN === "1";
