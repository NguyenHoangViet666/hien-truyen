import type { Metadata } from "next";
import Link from "next/link";
import { Edge } from "@/components/bits";
import { Cover } from "@/components/cover";
import { Prose } from "@/components/prose";
import { TopicList } from "@/components/topics";
import { CoverMaker, ReadingSample } from "@/components/try";
import { paragraphs } from "@/lib/domain/text";
import { timeLabel } from "@/lib/domain/time";
import { chapterBody, featuredStory, latestChapters, searchStories, storyBySlug } from "@/lib/services/catalog";
import { liveTopics } from "@/lib/services/forum";

export const metadata: Metadata = { title: "Giới thiệu", description: "Hiên Truyện là chỗ đọc và viết truyện chữ tiếng Việt." };
const STOPS = ["Ngăn kéo", "Lên kệ", "Tới tay độc giả", "Ra hiên"];
const RULES = [
  ["Chê truyện thì được, chê người thì không.", "Nhân vật dở cứ nói là dở. Người viết và người đọc thì để yên."],
  ["Biết trước kết cục thì che lại rồi hãy nói.", "Ô viết ở diễn đàn có nút che. Ai muốn biết sẽ tự bấm."],
  ["Không rao bán, không nhờ cày lượt đọc.", "Giới thiệu truyện của mình một lần ở mục Bàn truyện là đủ."],
  ["Chỉ đăng truyện của mình.", "Truyện dịch, truyện chép lại của người khác đều bị ẩn."],
];

export default async function About() {
  const [top, fresh, kho, talk] = await Promise.all([featuredStory(), latestChapters(3), searchStories({}, 1), liveTopics(3)]), now = new Date();
  const first = top && (await storyBySlug(top.slug))?.chapters[0], lines = first ? paragraphs((await chapterBody(first.id)) ?? "").slice(0, 5) : [];
  return (
    <>
      <section className="porch big"><div className="in"><div className="tx"><h1>Ngồi xuống đây, có truyện đọc</h1><p>Hiên Truyện là chỗ đọc và viết truyện chữ tiếng Việt. Tác giả đăng từng chương, độc giả theo từng chương, rồi cả hai ra hiên cãi nhau xem nhân vật nào đáng bị mắng.</p>
        <div className="row"><Link className="b" href="/kho">Xem kho truyện</Link><Link className="b w" href="/viet">Viết truyện</Link></div></div><img src="/art/hien.svg" alt="Cáo trắng, con diệc, người máy và cái nồi ngồi uống trà dưới mái hiên" width="640" height="360" /></div><Edge fill="var(--bg)" /></section>

      <div className="line">
        <div className="in"><h2>Một chương đi qua bốn ga</h2></div>
        <nav className="rail" aria-label="Bốn ga"><div className="in"><div className="tk"><img src="/art/tau-nho.svg" alt="" width="330" height="96" /></div><ol>{STOPS.map((s, i) => <li key={s}><a href={`#ga-${i + 1}`}>{s}</a></li>)}</ol></div></nav>
        <section id="ga-1" className="in stop"><div><h3>Ngăn kéo</h3><p>Viết nháp ở bàn viết, gõ tới đâu lưu tới đó. Chưa bấm đăng thì chỉ mình bạn thấy. Bìa chọn từ tám tranh giấy cắt, tên truyện tự xuống dòng cho vừa.</p></div><CoverMaker /></section>
        <section id="ga-2" className="in stop"><div><h3>Lên kệ</h3><p>Bấm đăng là chương lên trang chủ, chuông reo cho mọi người đang cất truyện trong tủ. Chương ra đúng thứ tự, nên mục lục không bao giờ thủng một lỗ ở giữa.</p></div>
          {fresh.length > 0 && <ul className="tb">{fresh.map((c) => <li key={c.id}><Cover title={c.title} scene={c.scene} /><div className="g"><strong><Link href={`/truyen/${c.slug}/${c.chapterCount}`}>{c.chapterTitle}</Link></strong><small>Chương {c.chapterCount}, {c.title}</small></div><small>{timeLabel(c.publishedAt!, now)}</small></li>)}</ul>}</section>
        <section id="ga-3" className="in stop"><div><h3>Tới tay độc giả</h3><p>Đọc không cần tài khoản. Đăng nhập thì mở máy nào cũng về đúng chỗ đang đọc dở. Cỡ chữ và màu nền chỉnh theo mắt bạn, thử luôn ở đây.</p></div>{first && lines.length > 0 && <ReadingSample title={first.title} lines={lines} />}</section>
        <section id="ga-4" className="in stop"><div><h3>Ra hiên</h3><p>Bình luận ngay dưới chương, hoặc mở chủ đề ở diễn đàn. Lỡ biết trước chuyện gì thì che lại, như thế này:</p><blockquote className="sm2"><Prose text="Bát phở ngon nhất là bát ||không phải trả tiền||." /></blockquote></div>{talk.length > 0 && <TopicList items={talk} now={now} />}</section>
      </div>

      <Edge fill="var(--sun)" />
      <section className="rules" id="noi-quy"><div className="in"><h2>Nội quy dưới hiên</h2><ul>{RULES.map(([a, b]) => <li key={a}><h3>{a}</h3><p>{b}</p></li>)}</ul>
        <p className="how">Thấy bài phạm quy thì bấm Báo cáo. Người kiểm duyệt đọc từng báo cáo một. Bài bị ẩn thì người viết nhận được lý do, và lần ẩn nào cũng vào nhật ký.</p></div></section>
      <section className="shelf end"><div className="in"><h2>{kho.total ? `Trên kệ đang có ${kho.total} truyện` : "Kệ đang trống"}</h2><p>Đọc, viết, bình luận đều miễn phí.</p><div className="row"><Link className="b" href={top ? `/truyen/${top.slug}/1` : "/viet"}>{top ? "Đọc thử một chương" : "Viết truyện đầu tiên"}</Link><Link className="b w" href="/dang-ky">Tạo tài khoản</Link></div></div></section>
    </>
  );
}
