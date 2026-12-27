import { unseenCount } from "@/lib/services/notify";
import { currentUser } from "@/lib/session";

/** Số thông báo chưa xem, để cái chuông cập nhật mỗi khi chuyển trang. */
export async function GET() {
  const u = await currentUser();
  return Response.json({ n: u ? await unseenCount(u.id) : 0 }, { headers: { "Cache-Control": "no-store" } });
}
