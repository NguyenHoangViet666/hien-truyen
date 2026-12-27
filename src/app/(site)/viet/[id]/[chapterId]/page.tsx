import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Editor } from "@/components/studio";
import { myChapter, myStory } from "@/lib/services/studio";
import { requireAuthor } from "@/lib/session";

export const metadata: Metadata = { title: "Viết chương" };
export default async function EditChapter({ params }: PageProps<"/viet/[id]/[chapterId]">) {
  const { id, chapterId } = await params, u = await requireAuthor(`/viet/${id}/${chapterId}`);
  const c = /^\d{1,9}$/.test(chapterId) ? await myChapter(u, Number(chapterId)) : null;
  if (!c || String(c.storyId) !== id) notFound();
  const s = await myStory(u, c.storyId);
  return <div className="in pg"><p style={{ maxWidth: 820, margin: "0 auto 14px" }}><Link href={`/viet/${c.storyId}`}>{c.storyTitle}</Link>, chương {c.position}</p><Editor key={c.id} chapter={{ id: c.id, title: c.title, body: c.body, rev: c.rev, status: c.status }} canPublish={c.position === (s?.chapterCount ?? 0) + 1} publicUrl={`/truyen/${c.slug}/${c.position}`} /></div>;
}
