import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppError } from "@/lib/errors";
import { formatDate, formatDateTime } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";
import { WARRANTY_TICKET_LABELS } from "@/lib/warranty-state";
import { requireAdminPage } from "@/server/auth/session";
import { getTicket } from "@/server/services/admin/warranty.admin";
import { getSetting } from "@/server/services/settings.service";

export const metadata: Metadata = { title: "Biên nhận bảo hành" };

export default async function PrintTicketPage({ params }: PageProps<"/in/bao-hanh/[id]">) {
  const { id } = await params;
  const user = await requireAdminPage(`/in/bao-hanh/${id}`);
  if (!hasPermission(user.role, "warranty:view")) notFound();
  const [t, shop] = await Promise.all([
    getTicket(id).catch((e) => {
      if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
      throw e;
    }),
    getSetting("shop"),
  ]);
  const w = t.warranty;
  const row = "grid grid-cols-[170px_1fr] border-b border-dashed py-1.5";
  return (
    <article className="mx-auto max-w-[190mm] p-6 text-sm">
      <header className="flex justify-between border-b-2 border-black pb-3">
        <div>
          <p className="text-lg font-bold">{shop.name}</p>
          <p>{shop.address}</p>
          <p>Hotline: {shop.hotline}</p>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold">BIÊN NHẬN BẢO HÀNH</p>
          <p>Số: <strong>{t.code}</strong></p>
          <p>Ngày nhận: {formatDateTime(t.createdAt)}</p>
        </div>
      </header>
      <section className="mt-4">
        <div className={row}><span>Khách hàng</span><strong>{t.customerName} — {t.customerPhone}</strong></div>
        <div className={row}><span>Sản phẩm</span><span>{w ? `${w.serial.variant.product.name} (${w.serial.variant.name})` : "—"}</span></div>
        <div className={row}><span>Serial / IMEI</span><span className="font-mono">{t.serial}</span></div>
        <div className={row}><span>Bảo hành</span><span>{w ? `Đến ${formatDate(w.endDate)}` : "Không có"} — {t.isPaid ? "Sửa chữa có phí" : "Miễn phí trong bảo hành"}</span></div>
        <div className={row}><span>Lỗi khách báo</span><span className="whitespace-pre-wrap">{t.issue}</span></div>
        <div className={row}><span>Tình trạng ngoại quan</span><span>{t.deviceCondition ?? "—"}</span></div>
        <div className={row}><span>Phụ kiện kèm theo</span><span>{t.accessories ?? "Không"}</span></div>
        <div className={row}><span>Ngày hẹn trả</span><span>{t.expectedReturnAt ? formatDate(t.expectedReturnAt) : "Sẽ liên hệ"}</span></div>
        <div className={row}><span>Trạng thái</span><span>{WARRANTY_TICKET_LABELS[t.status]}</span></div>
      </section>
      <p className="mt-4 text-xs">
        Quý khách vui lòng giữ biên nhận để nhận lại máy. Tra cứu tiến độ tại website mục &quot;Tra cứu bảo hành&quot; bằng serial/IMEI. Shop không chịu trách nhiệm dữ liệu trong máy — vui lòng sao lưu trước khi gửi.
      </p>
      <footer className="mt-10 grid grid-cols-2 text-center">
        <div><p className="font-semibold">Khách hàng</p><p className="text-xs">(Ký, ghi rõ họ tên)</p></div>
        <div><p className="font-semibold">Nhân viên tiếp nhận</p><p className="mt-14">{t.createdBy.name}</p></div>
      </footer>
    </article>
  );
}
