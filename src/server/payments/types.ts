/** Interface chung cho cổng thanh toán online — docs/03 mục 3 */
export type CreatePaymentInput = {
  /** Payment.id — dùng làm mã giao dịch phía shop (txnRef / orderId) */
  paymentId: string;
  orderCode: string;
  amount: number;
  ip: string;
  returnUrl: string;
  ipnUrl: string;
};

export type GatewayResult = {
  paymentId: string;
  amount: number;
  success: boolean;
  providerTxnId: string | null;
  raw: Record<string, unknown>;
};

export interface PaymentProvider {
  readonly method: "VNPAY" | "MOMO";
  /** URL chuyển khách sang trang thanh toán */
  createPaymentUrl(input: CreatePaymentInput): Promise<string>;
  /** Kiểm tra chữ ký callback; sai chữ ký → null */
  verify(params: Record<string, string>): GatewayResult | null;
}
