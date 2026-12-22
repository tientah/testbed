/** Máy trạng thái phiếu bảo hành — docs/03 mục 6.2 */
export const WARRANTY_TICKET_LABELS: Record<string, string> = {
  RECEIVED: "Đã tiếp nhận",
  PROCESSING: "Đang xử lý",
  WAITING_PARTS: "Chờ linh kiện",
  DONE: "Đã xử lý xong",
  REJECTED: "Từ chối bảo hành",
  RETURNED: "Đã trả máy",
};

const NEXT: Record<string, string[]> = {
  RECEIVED: ["PROCESSING", "REJECTED"],
  PROCESSING: ["WAITING_PARTS", "DONE"],
  WAITING_PARTS: ["PROCESSING"],
  DONE: ["RETURNED"],
  REJECTED: ["RETURNED"],
  RETURNED: [],
};

export const nextTicketStatuses = (from: string) => NEXT[from] ?? [];
export const canTicketTransition = (from: string, to: string) => nextTicketStatuses(from).includes(to);
