import { vnpay } from "@/server/payments/vnpay";
import { features } from "@/env";
import { applyGatewayResult } from "@/server/services/payment.service";

/** GET /api/payments/vnpay/ipn — VNPay gọi server-to-server. Phản hồi theo đặc tả RspCode của VNPay. */
export async function GET(req: Request) {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  if (!features.vnpay) return Response.json({ RspCode: "99", Message: "Not configured" });
  const r = vnpay.verify(params);
  if (!r) {
    console.warn("[vnpay] IPN sai chữ ký", params.vnp_TxnRef);
    return Response.json({ RspCode: "97", Message: "Invalid signature" });
  }
  const { result } = await applyGatewayResult(r);
  const map = { OK: ["00", "Confirm Success"], NOT_FOUND: ["01", "Order not found"], ALREADY: ["02", "Order already confirmed"], AMOUNT_MISMATCH: ["04", "Invalid amount"] } as const;
  const [RspCode, Message] = map[result];
  return Response.json({ RspCode, Message });
}
