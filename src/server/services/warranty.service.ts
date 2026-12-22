/** Bảo hành phía khách — FE-46 (Bảo hành của tôi), FE-50 (tra cứu). docs/03 mục 6. */
import "server-only";
import { db } from "@/server/db";

export type WarrantyStatus = "ACTIVE" | "EXPIRED" | "VOID";

function addMonths(d: Date, m: number) {
  const r = new Date(d);
  r.setMonth(r.getMonth() + m);
  return r;
}

const statusOf = (w: { isVoid: boolean; endDate: Date }, now = new Date()): WarrantyStatus => (w.isVoid ? "VOID" : w.endDate < now ? "EXPIRED" : "ACTIVE");

/** Tra cứu theo serial/IMEI — chỉ trả thông tin không nhạy cảm (không tên/điện thoại khách) */
export async function lookupWarrantyBySerial(serial: string) {
  const s = await db.serialNumber.findUnique({
    where: { serial: serial.trim().toUpperCase() },
    include: {
      variant: { select: { name: true, product: { select: { name: true, warrantyMonths: true } } } },
      warranty: { include: { tickets: { orderBy: { createdAt: "desc" }, select: { code: true, status: true, createdAt: true, resolution: true } } } },
    },
  });
  if (!s) return null;
  const w = s.warranty;
  return {
    serial: s.serial,
    productName: s.variant.product.name,
    variantName: s.variant.name,
    sold: s.status === "SOLD" || !!w,
    warranty: w ? { startDate: w.startDate, endDate: w.endDate, status: statusOf(w), tickets: w.tickets } : null,
  };
}

/** Mọi sản phẩm đã mua (đơn hoàn thành): theo serial nếu có, không thì theo đơn */
export async function listMyWarranties(userId: string) {
  const orders = await db.order.findMany({
    where: { userId, status: { in: ["COMPLETED", "RETURNED"] }, deliveredAt: { not: null } },
    orderBy: { deliveredAt: "desc" },
    include: {
      items: {
        include: {
          warranties: { include: { serial: { select: { serial: true } }, tickets: { orderBy: { createdAt: "desc" }, take: 1, select: { code: true, status: true } } } },
        },
      },
    },
  });
  const now = new Date();
  const rows: {
    key: string;
    orderCode: string;
    productName: string;
    variantName: string;
    serial: string | null;
    startDate: Date;
    endDate: Date;
    status: WarrantyStatus;
    latestTicket: { code: string; status: string } | null;
  }[] = [];
  for (const o of orders) {
    for (const it of o.items) {
      if (it.warrantyMonths <= 0) continue;
      if (it.warranties.length) {
        for (const w of it.warranties) {
          rows.push({ key: w.id, orderCode: o.code, productName: it.productName, variantName: it.variantName, serial: w.serial.serial, startDate: w.startDate, endDate: w.endDate, status: statusOf(w, now), latestTicket: w.tickets[0] ?? null });
        }
      } else {
        const remain = it.quantity - it.returnedQuantity;
        if (remain <= 0) continue;
        const end = addMonths(o.deliveredAt!, it.warrantyMonths);
        rows.push({ key: it.id, orderCode: o.code, productName: it.productName, variantName: `${it.variantName} × ${remain}`, serial: null, startDate: o.deliveredAt!, endDate: end, status: end < now ? "EXPIRED" : "ACTIVE", latestTicket: null });
      }
    }
  }
  return rows;
}
