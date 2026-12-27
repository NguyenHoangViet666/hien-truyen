import { z } from "zod";
import { UserError } from "@/lib/errors";
import { countRead, saveProgress } from "@/lib/services/library";
import { currentUser } from "@/lib/session";

const chapterId = z.number().int().positive();
const input = z.discriminatedUnion("viec", [
  z.object({ viec: z.enum(["mo", "xong"]), chapterId }),
  z.object({ viec: z.literal("cho-doc"), chapterId, percent: z.number().min(0).max(100) }),
]);

/** Trang đọc gọi vào đây khi mở chương, khi đọc tới cuối, và để lưu chỗ đang đọc. */
export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json")) return new Response(null, { status: 415 });
  const v = input.safeParse(await req.json().catch(() => null));
  if (!v.success) return new Response(null, { status: 400 });
  const u = await currentUser();
  try {
    if (v.data.viec !== "cho-doc") await countRead(v.data.chapterId, v.data.viec === "mo" ? "views" : "finishes", u?.id);
    else if (!u) return new Response(null, { status: 401 });
    else await saveProgress(u.id, v.data.chapterId, Math.round(v.data.percent));
  } catch (e) {
    if (e instanceof UserError) return new Response(null, { status: 404 });
    throw e;
  }
  return new Response(null, { status: 204 });
}
