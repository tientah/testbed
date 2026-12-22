import { getCurrentUser } from "@/server/auth/session";
import { handler } from "@/server/http";
import { listNotifications } from "@/server/services/notification.service";

/** GET — chưa đăng nhập trả danh sách rỗng (để chuông không báo lỗi) */
export const GET = handler(async () => {
  const user = await getCurrentUser();
  return user ? listNotifications(user.id) : { items: [], unread: 0 };
});
