import "server-only";
import { env, features } from "@/env";
import { momo } from "./momo";
import type { PaymentProvider } from "./types";
import { vnpay } from "./vnpay";

/** Cổng thật nếu đã cấu hình khóa; null nếu chưa (dev dùng trang giả lập) */
export function getProvider(method: string): PaymentProvider | null {
  if (method === "VNPAY" && features.vnpay) return vnpay;
  if (method === "MOMO" && features.momo) return momo;
  return null;
}

/** Cho phép giả lập kết quả thanh toán: môi trường dev/test, hoặc bật rõ ràng PAYMENT_SIMULATION=true để demo */
export const allowPaymentSimulation = () => env.NODE_ENV !== "production" || env.PAYMENT_SIMULATION === "true";

/** Phương thức online dùng được không (có khóa cổng thật hoặc được giả lập) */
export const onlinePaymentAvailable = (method: string) => !!getProvider(method) || allowPaymentSimulation();

export const ONLINE_METHODS = ["VNPAY", "MOMO"] as const;
