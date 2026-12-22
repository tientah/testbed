/** VNPay — API v2.1.0 (sandbox: https://sandbox.vnpayment.vn). Chữ ký HMAC-SHA512 trên query đã sắp xếp. */
import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/env";
import type { CreatePaymentInput, GatewayResult, PaymentProvider } from "./types";

/** VNPay mã hóa giống application/x-www-form-urlencoded: khoảng trắng → "+" */
const enc = (v: string) => encodeURIComponent(v).replace(/%20/g, "+");

export function vnpSign(params: Record<string, string>, secret: string): string {
  const data = Object.keys(params)
    .filter((k) => k.startsWith("vnp_") && k !== "vnp_SecureHash" && k !== "vnp_SecureHashType" && params[k] !== "")
    .sort()
    .map((k) => `${enc(k)}=${enc(params[k])}`)
    .join("&");
  return createHmac("sha512", secret).update(Buffer.from(data, "utf-8")).digest("hex");
}

/** yyyyMMddHHmmss theo giờ VN */
function vnTime(d: Date) {
  return new Date(d.getTime() + 7 * 3600_000).toISOString().replace(/[-:T]/g, "").slice(0, 14);
}

export const vnpay: PaymentProvider = {
  method: "VNPAY",
  async createPaymentUrl(i: CreatePaymentInput) {
    const now = new Date();
    const params: Record<string, string> = {
      vnp_Version: "2.1.0",
      vnp_Command: "pay",
      vnp_TmnCode: env.VNPAY_TMN_CODE!,
      vnp_Amount: String(i.amount * 100),
      vnp_CurrCode: "VND",
      vnp_TxnRef: i.paymentId,
      vnp_OrderInfo: `Thanh toan don hang ${i.orderCode}`,
      vnp_OrderType: "other",
      vnp_Locale: "vn",
      vnp_ReturnUrl: i.returnUrl,
      vnp_IpAddr: i.ip,
      vnp_CreateDate: vnTime(now),
      vnp_ExpireDate: vnTime(new Date(now.getTime() + 15 * 60_000)),
    };
    const hash = vnpSign(params, env.VNPAY_HASH_SECRET!);
    const qs = Object.keys(params)
      .sort()
      .map((k) => `${enc(k)}=${enc(params[k])}`)
      .join("&");
    return `${env.VNPAY_URL ?? "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html"}?${qs}&vnp_SecureHash=${hash}`;
  },
  verify(p) {
    const given = p.vnp_SecureHash ?? "";
    const expected = vnpSign(p, env.VNPAY_HASH_SECRET!);
    if (given.length !== expected.length || !timingSafeEqual(Buffer.from(given.toLowerCase()), Buffer.from(expected))) return null;
    return {
      paymentId: p.vnp_TxnRef,
      amount: Math.round(Number(p.vnp_Amount) / 100),
      success: p.vnp_ResponseCode === "00" && p.vnp_TransactionStatus === "00",
      providerTxnId: p.vnp_TransactionNo ? `VNPAY-${p.vnp_TransactionNo}` : null,
      raw: p,
    } satisfies GatewayResult;
  },
};
