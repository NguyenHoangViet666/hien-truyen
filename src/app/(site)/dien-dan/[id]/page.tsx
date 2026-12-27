import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Cover } from "@/components/cover";
import { Pager } from "@/components/desk";
import { Face } from "@/components/face";
import { PostForm, PostTools } from "@/components/forum";
import { TopicDesk } from "@/components/moderate";
import { Prose } from "@/components/prose";
import type { Role } from "@/lib/db/schema";
import { BOARDS, POSTS_PER_PAGE, postUrl, topicUrl } from "@/lib/domain/forum";
import { isStaff, ROLES } from "@/lib/domain/roles";
import { excerpt } from "@/lib/domain/text";
import { timeLabel } from "@/lib/domain/time";
import { postsOf, topicById } from "@/lib/services/forum";
import { currentUser } from "@/lib/session";

/** Địa chỉ dạng /dien-dan/12-ten-chu-de, chỉ con số ở đầu là quan trọng. */
const load = cache(async (param: string) => { const n = /^(\d{1,9})(-|$)/.exec(param)?.[1]; return n ? topicById(Number(n)) : null; });
export async function generateMetadata({ params }: PageProps<"/dien-dan/[id]">): Promise<Metadata> {
  const t = await load((await params).id);
  return t ? { title: t.title, description: excerpt(t.body, 160) } : {};
}

type Voice = { userId: number; name: string; role: Role; createdAt: Date; editedAt: Date | null };
export default async function TopicPage({ params, searchParams }: PageProps<"/dien-dan/[id]">) {
  const [{ id }, sp, u] = await Promise.all([params, searchParams, currentUser()]), t = await load(id);
  if (!t) notFound();
  const pages = Math.max(1, Math.ceil(t.replyCount / POSTS_PER_PAGE)), page = Math.min(pages, Math.max(1, Number.parseInt(String(sp.trang)) || 1));
  const posts = await postsOf(t.id, page), now = new Date(), staff = isStaff(u?.role), here = topicUrl(t);
  const by = (p: Voice) => <header><Face id={p.userId} /><b>{p.name}</b>{p.userId === t.storyAuthorId ? <em>Tác giả truyện này</em> : isStaff(p.role) ? <em>{ROLES[p.role]}</em> : null}<time dateTime={p.createdAt.toISOString()}>{timeLabel(p.createdAt, now)}{p.editedAt ? ", đã sửa" : ""}</time></header>;
  return (
    <div className="in pg tw"><div>
      <p className="crumb"><Link href="/dien-dan">Diễn đàn</Link><Link href={`/dien-dan?muc=${t.board}`}>{BOARDS[t.board].name}</Link></p>
      <h1>{t.title}</h1>{(t.pinned || t.closed) && <p className="bs">{t.pinned && <span className="bdg pin">Ghim</span>}{t.closed && <span className="bdg">Đã đóng</span>}</p>}
      {staff && <TopicDesk id={t.id} pinned={t.pinned} closed={t.closed} board={t.board} />}
      {page === 1 && <article className="po op">{by(t)}<Prose text={t.body} />{u && <PostTools id={t.id} title={t.title} body={t.body} own={u.id === t.userId && !t.closed} staff={staff} canDelete={t.replyCount === 0} />}</article>}
      <h2>{t.replyCount ? `${t.replyCount} trả lời` : "Chưa ai trả lời"}</h2>
      {posts.map((p) => <article className="po" key={p.id} id={`bai-${p.id}`}>{by(p)}{p.quote && <blockquote><Link href={Math.ceil(p.quoteNth / POSTS_PER_PAGE) === page ? `#bai-${p.quoteId}` : postUrl(t, { id: p.quoteId!, nth: p.quoteNth })}>{p.quoteName}</Link> {excerpt(p.quote, 140)}</blockquote>}<Prose text={p.body} />{u && <PostTools id={p.id} body={p.body} own={u.id === p.userId} staff={staff} replyIn={t.closed ? undefined : t.id} />}</article>)}
      <Pager page={page} pages={pages} note={`${t.replyCount} trả lời`} url={(n) => (n > 1 ? `${here}?trang=${n}` : here)} />
      {t.closed ? <p className="empty">Chủ đề đã đóng, đọc được chứ không trả lời thêm.</p> : u ? <section className="say"><h2>Viết trả lời</h2><PostForm topicId={t.id} /></section> : <p className="empty"><Link href={`/dang-nhap?tiep=${encodeURIComponent(here)}`}>Đăng nhập</Link> để trả lời.</p>}
    </div>
    {t.story && t.scene && <aside><Link href={`/truyen/${t.slug}`}><Cover title={t.story} scene={t.scene} /></Link><p>Đang bàn về truyện <strong>{t.story}</strong></p><Link className="b" href={`/truyen/${t.slug}`}>Xem truyện</Link></aside>}</div>
  );
}
