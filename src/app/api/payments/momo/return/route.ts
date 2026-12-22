import { redirect } from "next/navigation";
import { orderCodeOfPayment } from "@/server/services/payment.service";

export async function GET(req: Request) {
  const code = await orderCodeOfPayment(new URL(req.url).searchParams.get("orderId"));
  redirect(code ? `/dat-hang-thanh-cong/${code}?tu=cong-thanh-toan` : "/");
}
