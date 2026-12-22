/** Nhãn hiển thị cho các giá trị enum ở trang admin */
export const MOVEMENT_LABELS: Record<string, string> = {
  IMPORT: "Nhập kho",
  SALE: "Xuất bán",
  CANCEL_RETURN: "Hoàn về (hủy đơn)",
  RETURN: "Khách trả hàng",
  ADJUSTMENT: "Điều chỉnh",
};
export const RECEIPT_TYPE_LABELS: Record<string, string> = { IMPORT: "Phiếu nhập", ADJUSTMENT: "Phiếu điều chỉnh" };
export const SERIAL_STATUS_LABELS: Record<string, string> = {
  IN_STOCK: "Trong kho",
  RESERVED: "Đang giữ",
  SOLD: "Đã bán",
  RETURNED: "Khách trả",
  DEFECTIVE: "Lỗi / hỏng",
};
export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  COD: "COD",
  BANK_TRANSFER: "Chuyển khoản",
  VNPAY: "VNPay",
  MOMO: "MoMo",
};
export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  UNPAID: "Chưa thanh toán",
  PAID: "Đã thanh toán",
  FAILED: "Thất bại",
  PARTIALLY_REFUNDED: "Hoàn một phần",
  REFUNDED: "Đã hoàn tiền",
};
export const ORDER_STATUS_TONES: Record<string, "gray" | "blue" | "green" | "amber" | "red" | "indigo" | "orange"> = {
  PENDING: "amber",
  CONFIRMED: "blue",
  SHIPPING: "indigo",
  DELIVERY_FAILED: "orange",
  COMPLETED: "green",
  CANCELLED: "gray",
  RETURNED: "gray",
};
