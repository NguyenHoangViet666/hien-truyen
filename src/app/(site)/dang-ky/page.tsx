import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/client";
import { safeNext } from "@/lib/domain/text";

export const metadata: Metadata = { title: "Đăng ký" };
export default async function Page({ searchParams }: PageProps<"/dang-ky">) {
  const next = safeNext((await searchParams).tiep);
  return <div className="in pg"><h1>Tạo tài khoản</h1><p className="lead">Một tài khoản để đọc, cất truyện và viết truyện.</p><AuthForm mode="up" next={next} /><p style={{ marginTop: 22 }}>Đã có tài khoản? <Link href={`/dang-nhap?tiep=${encodeURIComponent(next)}`}>Đăng nhập</Link></p></div>;
}
