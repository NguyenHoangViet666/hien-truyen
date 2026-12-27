import type { Metadata } from "next";
import Link from "next/link";
import { TopicForm } from "@/components/forum";
import { BOARD_KEYS, isBoard } from "@/lib/domain/forum";
import { isStaff } from "@/lib/domain/roles";
import { storyBySlug } from "@/lib/services/catalog";
import { shelfOf } from "@/lib/services/library";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Mở chủ đề" };
export default async function NewTopic({ searchParams }: PageProps<"/dien-dan/moi">) {
  const p = await searchParams, slug = typeof p.truyen === "string" ? p.truyen : "";
  const u = await requireUser(`/dien-dan/moi${slug ? `?truyen=${encodeURIComponent(slug)}` : ""}`), boards = BOARD_KEYS.filter((b) => b !== "thong-bao" || isStaff(u.role));
  const [shelf, here] = await Promise.all([shelfOf(u.id), slug ? storyBySlug(slug) : null]);
  const stories = [...(here && !shelf.some((s) => s.slug === here.slug) ? [here] : []), ...shelf].map((s) => ({ slug: s.slug, title: s.title }));
  return <div className="in pg"><p className="crumb"><Link href="/dien-dan">Diễn đàn</Link></p><h1 style={{ marginBottom: 26 }}>Mở chủ đề</h1><TopicForm boards={boards} stories={stories} start={{ board: isBoard(p.muc) && boards.includes(p.muc) ? p.muc : "truyen", storySlug: here?.slug ?? "" }} /></div>;
}
