import { redirect } from "next/navigation";
import { orderCodeOfPayment } from "@/server/services/payment.service";

/** Khách được VNPay chuyển về — chỉ điều hướng; kết quả đọc từ DB (IPN) */
export async function GET(req: Request) {
  const code = await orderCodeOfPayment(new URL(req.url).searchParams.get("vnp_TxnRef"));
  redirect(code ? `/dat-hang-thanh-cong/${code}?tu=cong-thanh-toan` : "/");
}
