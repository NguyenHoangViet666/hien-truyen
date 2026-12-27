import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/app/actions";
import { CloseOthers, PasswordForm, ProfileForm } from "@/components/account";
import { isShared } from "@/lib/services/account";
import { otherSessions } from "@/lib/services/auth";
import { authorPage } from "@/lib/services/catalog";
import { requireUser, sessionToken } from "@/lib/session";

export const metadata: Metadata = { title: "Tài khoản" };
export default async function Account() {
  const u = await requireUser("/tai-khoan"), shared = isShared(u);
  const [others, page] = await Promise.all([otherSessions(u.id, (await sessionToken())!), authorPage(u.id)]);
  return (
    <div className="in pg"><div className="hd"><h1>{u.name}</h1><div className="acts">{page && <Link className="sb" href={`/tac-gia/${u.id}`}>Trang tác giả</Link>}<form action={signOut}><button className="sb">Đăng xuất</button></form></div></div>
      <p className="lead">{u.email}</p>
      {shared ? <p className="empty">Đây là tài khoản mẫu nhiều người dùng chung, nên tên và mật khẩu được giữ nguyên. Muốn thử phần này thì <Link href="/dang-ky">tạo tài khoản riêng</Link>.</p> : <>
        <section><h2>Hồ sơ</h2><ProfileForm name={u.name} bio={u.bio} /></section>
        <section><h2>Mật khẩu</h2><PasswordForm /></section>
        <section><h2>Các máy khác</h2><p className="lead">{others ? `Tài khoản đang đăng nhập ở ${others} máy khác.` : "Chỉ có máy này đang đăng nhập."}</p>{others > 0 && <CloseOthers />}</section></>}
    </div>
  );
}
