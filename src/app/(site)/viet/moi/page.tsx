import type { Metadata } from "next";
import { StoryForm } from "@/components/studio";
import { requireAuthor } from "@/lib/session";

export const metadata: Metadata = { title: "Truyện mới" };
export default async function NewStory() {
  await requireAuthor("/viet/moi");
  return <div className="in pg"><h1>Truyện mới</h1><p className="lead">Mọi thứ ở đây đều sửa lại được sau này. Truyện chỉ hiện ra khi bạn đăng chương đầu tiên.</p><StoryForm /></div>;
}
