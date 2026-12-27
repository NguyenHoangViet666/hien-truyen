import { z } from "zod";
import { UserError } from "@/lib/errors";
import { countView, saveProgress } from "@/lib/services/library";
import { currentUser } from "@/lib/session";

const input = z.object({ chapterId: z.number().int().positive(), percent: z.number().min(0).max(100).optional() });

/** Trang đọc gọi vào đây: không có percent là một lượt mở chương, có percent là lưu chỗ đang đọc. */
export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json")) return new Response(null, { status: 415 });
  const v = input.safeParse(await req.json().catch(() => null));
  if (!v.success) return new Response(null, { status: 400 });
  try {
    if (v.data.percent === undefined) await countView(v.data.chapterId);
    else {
      const u = await currentUser();
      if (!u) return new Response(null, { status: 401 });
      await saveProgress(u.id, v.data.chapterId, Math.round(v.data.percent));
    }
  } catch (e) {
    if (e instanceof UserError) return new Response(null, { status: 404 });
    throw e;
  }
  return new Response(null, { status: 204 });
}
