import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm, DemoBox } from "@/components/client";
import { DEMO, demoOn } from "@/lib/demo";
import { safeNext } from "@/lib/domain/text";

export const metadata: Metadata = { title: "Đăng nhập" };
export default async function Page({ searchParams }: PageProps<"/dang-nhap">) {
  const next = safeNext((await searchParams).tiep);
  return (
    <div className="in pg auth"><div><h1>Đăng nhập</h1><p className="lead">Để giữ tủ truyện và chỗ đang đọc trên mọi máy.</p><AuthForm mode="in" next={next} /><p style={{ marginTop: 22 }}>Chưa có tài khoản? <Link href={`/dang-ky?tiep=${encodeURIComponent(next)}`}>Đăng ký</Link></p></div>
      {demoOn() && <DemoBox next={next} roles={Object.entries(DEMO).map(([key, d]) => ({ key, label: d.label }))} />}</div>
  );
}
