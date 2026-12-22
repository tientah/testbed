import { features } from "@/env";
import { momo } from "@/server/payments/momo";
import { applyGatewayResult } from "@/server/services/payment.service";

/** POST /api/payments/momo/ipn — MoMo gọi server-to-server (JSON). Trả 204 khi đã nhận. */
export async function POST(req: Request) {
  if (!features.momo) return new Response(null, { status: 404 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return new Response(null, { status: 400 });
  const params = Object.fromEntries(Object.entries(body).map(([k, v]) => [k, String(v ?? "")]));
  const r = momo.verify(params);
  if (!r) {
    console.warn("[momo] IPN sai chữ ký", params.orderId);
    return new Response(null, { status: 400 });
  }
  await applyGatewayResult(r);
  return new Response(null, { status: 204 });
}
