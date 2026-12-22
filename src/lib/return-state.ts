export const RETURN_STATUS_LABELS: Record<string, string> = {
  REQUESTED: "Chờ duyệt",
  APPROVED: "Đã duyệt — chờ nhận hàng",
  REJECTED: "Từ chối",
  RECEIVED: "Đã nhận hàng trả",
  COMPLETED: "Hoàn tất",
  CANCELLED: "Đã hủy",
};
export const RETURN_TYPE_LABELS: Record<string, string> = { EXCHANGE: "Đổi hàng", REFUND: "Trả hàng hoàn tiền" };
/** Yêu cầu còn "mở" — số lượng trong đó tạm khóa, không gửi yêu cầu khác cho cùng phần đó */
export const OPEN_RETURN_STATUSES = ["REQUESTED", "APPROVED", "RECEIVED"];

/** Tiền hoàn của một dòng: (đơn giá × SL trả) − phần giảm giá đã phân bổ tương ứng (docs/03 mục 5) */
export function refundForLine(line: { unitPrice: number; quantity: number; discountAllocated: number }, returnQty: number): number {
  return line.unitPrice * returnQty - Math.floor((line.discountAllocated * returnQty) / line.quantity);
}
