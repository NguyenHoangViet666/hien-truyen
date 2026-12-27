import Link from "next/link";
import { Logo } from "@/components/bits";
import { currentUser } from "@/lib/session";
import { signOut } from "../actions";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const u = await currentUser();
  return (
    <>
      <header className="nav"><div className="in"><Logo />
        <Link href="/kho">Kho truyện</Link><Link href="/tu">Tủ của tôi</Link><Link href="/viet">Viết truyện</Link>
        {u?.role === "admin" && <Link href="/quan-tri">Quản trị</Link>}
        {u ? <form className="acc" action={signOut}><button title={u.name}>Đăng xuất</button></form> : <Link className="acc" href="/dang-nhap">Đăng nhập</Link>}
      </div></header>
      <main>{children}</main>
      <footer><div className="in"><Logo /><p>Nơi đọc và viết truyện chữ tiếng Việt.</p></div></footer>
    </>
  );
}
