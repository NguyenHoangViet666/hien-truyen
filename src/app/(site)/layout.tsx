import Link from "next/link";
import { Bell } from "@/components/bell";
import { Logo } from "@/components/bits";
import { unseenCount } from "@/lib/services/notify";
import { currentUser } from "@/lib/session";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  return (
    <>
      <header className="nav"><div className="in"><Logo />
        <Link href="/kho">Kho truyện</Link><Link href="/tu">Tủ của tôi</Link><Link href="/viet">Viết truyện</Link>
        {u?.role === "admin" && <Link href="/quan-tri">Quản trị</Link>}
        {u ? <><Bell initial={await unseenCount(u.id)} /><Link className="acc me" href="/tai-khoan" aria-label={`Tài khoản ${u.name}`}><span>{u.name}</span></Link></> : <Link className="acc" href="/dang-nhap">Đăng nhập</Link>}
      </div></header>
      <main>{children}</main>
      <footer><div className="in"><Logo /><p>Nơi đọc và viết truyện chữ tiếng Việt.</p></div></footer>
    </>
  );
}
