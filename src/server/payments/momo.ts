/** MoMo — API v2 "captureWallet" (sandbox: https://test-payment.momo.vn). Chữ ký HMAC-SHA256. */
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/env";
import type { CreatePaymentInput, GatewayResult, PaymentProvider } from "./types";

const sign = (raw: string) => createHmac("sha256", env.MOMO_SECRET_KEY!).update(raw).digest("hex");

/** Chuỗi ký của IPN / redirect theo tài liệu MoMo (thứ tự alphabet cố định) */
export function momoResultSignature(p: Record<string, string>) {
  const keys = ["amount", "extraData", "message", "orderId", "orderInfo", "orderType", "partnerCode", "payType", "requestId", "responseTime", "resultCode", "transId"];
  return sign(`accessKey=${env.MOMO_ACCESS_KEY}&` + keys.map((k) => `${k}=${p[k] ?? ""}`).join("&"));
}

export const momo: PaymentProvider = {
  method: "MOMO",
  async createPaymentUrl(i: CreatePaymentInput) {
    const body = {
      partnerCode: env.MOMO_PARTNER_CODE!,
      requestId: `${i.paymentId}-${Date.now()}`,
      amount: i.amount,
      orderId: i.paymentId,
      orderInfo: `Thanh toan don hang ${i.orderCode}`,
      redirectUrl: i.returnUrl,
      ipnUrl: i.ipnUrl,
      requestType: "captureWallet",
      extraData: "",
      lang: "vi",
    };
    const raw = `accessKey=${env.MOMO_ACCESS_KEY}&amount=${body.amount}&extraData=${body.extraData}&ipnUrl=${body.ipnUrl}&orderId=${body.orderId}&orderInfo=${body.orderInfo}&partnerCode=${body.partnerCode}&redirectUrl=${body.redirectUrl}&requestId=${body.requestId}&requestType=${body.requestType}`;
    const res = await fetch(env.MOMO_ENDPOINT ?? "https://test-payment.momo.vn/v2/gateway/api/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...body, signature: sign(raw) }),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json()) as { resultCode: number; payUrl?: string; message?: string };
    if (json.resultCode !== 0 || !json.payUrl) throw new Error(`MoMo từ chối tạo giao dịch: ${json.message ?? json.resultCode}`);
    return json.payUrl;
  },
  verify(p) {
    const given = p.signature ?? "";
    const expected = momoResultSignature(p);
    if (given.length !== expected.length || !timingSafeEqual(Buffer.from(given), Buffer.from(expected))) return null;
    return {
      paymentId: p.orderId,
      amount: Number(p.amount),
      success: p.resultCode === "0",
      providerTxnId: p.transId ? `MOMO-${p.transId}` : null,
      raw: p,
    } satisfies GatewayResult;
  },
};
