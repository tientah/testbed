/** Template email — HTML đơn giản, inline style để hiển thị tốt trên mọi trình đọc mail. */
import "server-only";
import { env } from "@/env";
import { formatDateTime, formatVND } from "@/lib/format";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export const absUrl = (p: string) => new URL(p, env.APP_URL).toString();

function layout(title: string, body: string, cta?: { label: string; href: string }) {
  return `<!doctype html><html lang="vi"><body style="margin:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#111">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fff;border-radius:12px;overflow:hidden">
<tr><td style="background:#2563eb;color:#fff;padding:16px 24px;font-size:20px;font-weight:bold">ShopNow</td></tr>
<tr><td style="padding:24px"><h1 style="font-size:18px;margin:0 0 12px">${esc(title)}</h1>${body}
${cta ? `<p style="margin:24px 0"><a href="${cta.href}" style="background:#2563eb;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">${esc(cta.label)}</a></p><p style="font-size:12px;color:#666">Hoặc mở liên kết: ${cta.href}</p>` : ""}
</td></tr>
<tr><td style="padding:16px 24px;font-size:12px;color:#888;border-top:1px solid #eee">Email tự động từ ShopNow, vui lòng không trả lời email này.</td></tr>
</table></td></tr></table></body></html>`;
}
const p = (t: string) => `<p style="margin:0 0 10px;line-height:1.5">${t}</p>`;

export function verifyEmailMail(to: string, name: string, token: string) {
  const href = absUrl(`/xac-thuc-email?token=${token}`);
  return { to, subject: "Xác thực địa chỉ email của bạn", html: layout("Xác thực email", p(`Chào ${esc(name)},`) + p("Bấm nút bên dưới để xác thực email. Liên kết có hiệu lực trong 24 giờ."), { label: "Xác thực email", href }) };
}

export function resetPasswordMail(to: string, name: string, token: string) {
  const href = absUrl(`/dat-lai-mat-khau?token=${token}`);
  return {
    to,
    subject: "Đặt lại mật khẩu ShopNow",
    html: layout("Đặt lại mật khẩu", p(`Chào ${esc(name)},`) + p("Bạn (hoặc ai đó) vừa yêu cầu đặt lại mật khẩu. Liên kết có hiệu lực trong 30 phút và chỉ dùng được một lần.") + p("Nếu không phải bạn, hãy bỏ qua email này."), { label: "Đặt mật khẩu mới", href }),
  };
}

export type OrderMailData = {
  code: string;
  email: string;
  name: string;
  status: string;
  statusLabel: string;
  total: number;
  createdAt: Date;
  paymentMethod: string;
  items: { productName: string; variantName: string; quantity: number; lineTotal: number }[];
  trackingCode: string | null;
  carrier: string | null;
  cancelReason: string | null;
  bank?: { bankName: string; accountNumber: string; accountName: string } | null;
};

export function orderMail(o: OrderMailData, event: "PLACED" | "STATUS" | "PAID") {
  const rows = o.items
    .map((i) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${esc(i.productName)} <span style="color:#666">(${esc(i.variantName)}) × ${i.quantity}</span></td><td align="right" style="border-bottom:1px solid #eee">${formatVND(i.lineTotal)}</td></tr>`)
    .join("");
  const table = `<table width="100%" style="font-size:14px;margin:12px 0">${rows}<tr><td style="padding-top:8px"><b>Tổng cộng</b></td><td align="right"><b>${formatVND(o.total)}</b></td></tr></table>`;
  const title =
    event === "PLACED" ? `Đặt hàng thành công — đơn ${o.code}` : event === "PAID" ? `Đã nhận thanh toán đơn ${o.code}` : `Đơn ${o.code}: ${o.statusLabel}`;
  let body = p(`Chào ${esc(o.name)},`);
  if (event === "PLACED") body += p(`Cảm ơn bạn đã đặt hàng lúc ${formatDateTime(o.createdAt)}. Chúng tôi sẽ liên hệ xác nhận sớm.`);
  if (event === "PAID") body += p("Chúng tôi đã nhận được thanh toán cho đơn hàng của bạn.");
  if (event === "STATUS") body += p(`Đơn hàng của bạn đã chuyển sang trạng thái <b>${esc(o.statusLabel)}</b>.`);
  if (o.status === "SHIPPING" && o.trackingCode) body += p(`Đơn vị vận chuyển: <b>${esc(o.carrier ?? "")}</b>, mã vận đơn: <b>${esc(o.trackingCode)}</b>.`);
  if (o.status === "CANCELLED" && o.cancelReason) body += p(`Lý do: ${esc(o.cancelReason)}`);
  if (event === "PLACED" && o.paymentMethod === "BANK_TRANSFER" && o.bank) {
    body += p(`Vui lòng chuyển khoản <b>${formatVND(o.total)}</b> tới ${esc(o.bank.bankName)} — STK <b>${esc(o.bank.accountNumber)}</b> (${esc(o.bank.accountName)}), nội dung <b>${o.code}</b>.`);
  }
  body += table;
  return { to: o.email, subject: title, html: layout(title, body, { label: "Xem đơn hàng", href: absUrl(`/tra-cuu-don-hang?code=${o.code}`) }) };
}

export function simpleMail(to: string, subject: string, lines: string[], cta?: { label: string; path: string }) {
  return { to, subject, html: layout(subject, lines.map((l) => p(esc(l))).join(""), cta ? { label: cta.label, href: absUrl(cta.path) } : undefined) };
}
