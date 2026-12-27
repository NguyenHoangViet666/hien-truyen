import Link from "next/link";
import { Bell } from "@/components/bell";
import { Logo } from "@/components/bits";
import { isStaff, ROLES } from "@/lib/domain/roles";
import { unseenCount } from "@/lib/services/notify";
import { currentUser } from "@/lib/session";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  return (
    <>
      <header className="nav"><div className="in"><Logo />
        <nav className="lk" aria-label="Chính"><Link href="/kho">Kho<span className="hm"> truyện</span></Link><Link href="/dien-dan">Diễn đàn</Link><Link href="/tu">Tủ<span className="hm"> của tôi</span></Link><Link href="/viet">Viết<span className="hm"> truyện</span></Link>
        {u ? isStaff(u.role) && <Link href={u.role === "admin" ? "/quan-tri" : "/kiem-duyet"}>{ROLES[u.role]}</Link> : <Link href="/gioi-thieu">Giới thiệu</Link>}</nav>
        {u ? <div className="us"><Bell initial={await unseenCount(u.id)} /><Link className="acc me" href="/tai-khoan" aria-label={`Tài khoản ${u.name}`}><span>{u.name}</span></Link></div> : <Link className="acc" href="/dang-nhap">Đăng nhập</Link>}
      </div></header>
      <main>{children}</main>
      <footer><div className="in"><Logo /><nav aria-label="Cuối trang"><Link href="/gioi-thieu">Giới thiệu</Link><Link href="/gioi-thieu#noi-quy">Nội quy</Link><Link href="/dien-dan?muc=gop-y">Góp ý</Link><a href="https://github.com/NguyenHoangViet666/hien-truyen">Mã nguồn</a></nav></div></footer>
    </>
  );
}
