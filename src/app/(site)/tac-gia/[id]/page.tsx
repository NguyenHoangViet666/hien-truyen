import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { Books } from "@/components/bits";
import { authorPage } from "@/lib/services/catalog";

const load = cache(async (id: string) => (/^\d{1,9}$/.test(id) ? authorPage(Number(id)) : null));
export async function generateMetadata({ params }: PageProps<"/tac-gia/[id]">): Promise<Metadata> {
  const a = await load((await params).id);
  return a ? { title: a.name, description: a.bio || `Truyện của ${a.name}` } : {};
}
export default async function AuthorPage({ params }: PageProps<"/tac-gia/[id]">) {
  const a = await load((await params).id);
  if (!a) notFound();
  return (
    <section className="shelf"><div className="in"><div className="who"><h1>{a.name}</h1>{a.bio && <p>{a.bio}</p>}</div><Books items={a.stories} extra={(b) => { const s = a.stories.find((x) => x.id === b.id)!; return <span>{s.chapterCount} chương, {s.finished ? "đã hoàn thành" : "đang ra"}</span>; }} author={false} /></div></section>
  );
}
