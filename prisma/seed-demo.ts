/**
 * Nạp THÊM dữ liệu demo số lượng lớn (khách hàng, ~12 tháng đơn hàng, đánh giá, hỏi đáp, đổi trả, bảo hành…)
 * để dashboard, báo cáo và các trang quản trị trông như shop đang hoạt động thật.
 *
 * Chạy SAU seed cơ bản:   npm run db:seed && npm run db:seed:demo
 * (hoặc npm run db:reset && npm run db:seed:demo)
 *
 * Dữ liệu được ghi thẳng vào DB nhưng giữ đúng các ràng buộc nghiệp vụ:
 * - Tồn kho: hàng đã giao được bù bằng các phiếu nhập hằng tháng → tồn kho cuối khớp lịch sử biến động,
 *   số serial IN_STOCK = tồn kho; đơn PENDING/CONFIRMED giữ hàng (reserved).
 * - Serial/IMEI đã bán gắn vào đơn, đơn hoàn thành có phiếu bảo hành; giá tính bằng lib/pricing (cùng logic checkout).
 * - Đổi trả hoàn tất: nhập lại kho / ghi lỗi, vô hiệu bảo hành, hoàn tiền, cập nhật trạng thái thanh toán.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import units from "../data/vn-units.json";
import { priceOrder, type VoucherRule } from "../src/lib/pricing";
import { refundForLine } from "../src/lib/return-state";
import { DEFAULT_SETTINGS } from "../src/lib/settings";
import { slugify } from "../src/lib/text";
import { createPrismaClient } from "../src/server/db/client";
import { SEED_PASSWORD } from "./seed/content";

if (process.env.NODE_ENV === "production") {
  console.error("Không chạy seed demo trên production.");
  process.exit(1);
}

const db = createPrismaClient();

// ───────── Ngẫu nhiên cố định ─────────
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(8_888);
const randInt = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const pick = <T>(a: readonly T[]): T => a[Math.floor(rand() * a.length)];
const chance = (p: number) => rand() < p;
function weighted<T>(items: readonly T[], weight: (t: T) => number): T {
  const total = items.reduce((s, x) => s + weight(x), 0);
  let r = rand() * total;
  for (const x of items) if ((r -= weight(x)) <= 0) return x;
  return items[items.length - 1];
}

// ───────── Thời gian ─────────
const NOW = Date.now();
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const DAYS_BACK = 365;
const vnYmd = (t: number) => new Date(t + 7 * HOUR).toISOString().slice(2, 10).replace(/-/g, "");
const addMonths = (t: number, m: number) => {
  const d = new Date(t);
  d.setMonth(d.getMonth() + m);
  return d.getTime();
};
const monthStart = (t: number) => {
  const d = new Date(t + 7 * HOUR);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1, 1) - 7 * HOUR + 8 * HOUR; // 08:00 giờ VN ngày 1
};

/** Mã theo ngày: PREFIX + YYMMDD + số thứ tự 4 chữ số (giống code thật) */
const daySeq = new Map<string, number>();
function dailyCode(prefix: string, t: number) {
  const key = prefix + vnYmd(t);
  const n = (daySeq.get(key) ?? 0) + 1;
  daySeq.set(key, n);
  return `${key}${String(n).padStart(4, "0")}`;
}
const ORDER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const usedOrderCodes = new Set<string>();
function orderCode(t: number) {
  for (;;) {
    const c = `SN${vnYmd(t)}${Array.from({ length: 5 }, () => pick([...ORDER_ALPHABET])).join("")}`;
    if (!usedOrderCodes.has(c)) {
      usedOrderCodes.add(c);
      return c;
    }
  }
}
const usedSerials = new Set<string>();
function luhn(body: string) {
  let sum = 0;
  for (let i = 0; i < body.length; i++) {
    let d = Number(body[body.length - 1 - i]);
    if (i % 2 === 0) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return String((10 - (sum % 10)) % 10);
}
function newSerial(isPhone: boolean) {
  for (;;) {
    let s: string;
    if (isPhone) {
      const body = `35${Array.from({ length: 12 }, () => randInt(0, 9)).join("")}`;
      s = body + luhn(body);
    } else s = `DM${Array.from({ length: 10 }, () => pick([..."ABCDEFGHJKLMNPQRSTUVWXYZ0123456789"])).join("")}`;
    if (!usedSerials.has(s)) {
      usedSerials.add(s);
      return s;
    }
  }
}

async function createManyChunked<T>(fn: (data: T[]) => Promise<unknown>, rows: T[], size = 400) {
  for (let i = 0; i < rows.length; i += size) await fn(rows.slice(i, i + size));
}

// ───────── Dữ liệu mẫu tiếng Việt ─────────
const HO = ["Nguyễn", "Trần", "Lê", "Phạm", "Hoàng", "Huỳnh", "Phan", "Vũ", "Võ", "Đặng", "Bùi", "Đỗ", "Hồ", "Ngô", "Dương", "Lý", "Đinh", "Trịnh", "Mai", "Tô"];
const DEM = ["Văn", "Thị", "Minh", "Hoàng", "Ngọc", "Thanh", "Đức", "Quang", "Thu", "Hải", "Gia", "Bảo", "Anh", "Khánh", "Phương", "Hữu", "Xuân", "Kim"];
const TEN = ["An", "Bình", "Chi", "Dũng", "Giang", "Hà", "Hiếu", "Hùng", "Huy", "Lan", "Linh", "Long", "Mai", "Nam", "Ngân", "Nhung", "Phong", "Phúc", "Quân", "Quỳnh", "Sơn", "Tâm", "Thảo", "Trang", "Trung", "Tuấn", "Uyên", "Vy", "Yến", "Khoa", "Đạt", "Hạnh", "Tú", "Thịnh", "Vân", "Duy", "Hương", "My"];
const STREETS = ["Lê Lợi", "Nguyễn Huệ", "Trần Hưng Đạo", "Hai Bà Trưng", "Lý Thường Kiệt", "Nguyễn Trãi", "Điện Biên Phủ", "Phan Đình Phùng", "Lê Duẩn", "Võ Văn Tần", "Cách Mạng Tháng Tám", "Hoàng Diệu", "Quang Trung", "Bạch Đằng", "Nguyễn Văn Cừ", "Láng Hạ", "Cầu Giấy", "Xuân Thủy", "Kim Mã", "Pasteur"];
const PROVINCES = units as { code: string; name: string; wards: { code: string; name: string }[] }[];
const BIG_CITIES = ["01", "79", "48", "31", "92"]; // HN, HCM, Đà Nẵng, Hải Phòng, Cần Thơ

const fullName = () => `${pick(HO)} ${pick(DEM)} ${pick(TEN)}`;
const phone = () => `${pick(["090", "091", "093", "094", "096", "097", "098", "032", "033", "035", "038", "070", "077", "079", "083", "085"])}${String(randInt(0, 9_999_999)).padStart(7, "0")}`;
function address(name = fullName(), ph = phone()) {
  const p = chance(0.65) ? PROVINCES.find((x) => x.code === pick(BIG_CITIES)) ?? pick(PROVINCES) : pick(PROVINCES);
  const w = pick(p.wards);
  return { fullName: name, phone: ph, provinceCode: p.code, provinceName: p.name, wardCode: w.code, wardName: w.name, street: `${randInt(1, 399)} ${pick(STREETS)}` };
}

const REVIEW_TEXT: Record<number, string[]> = {
  5: ["Máy đẹp, chạy mượt, giao hàng nhanh. Rất hài lòng!", "Hàng chính hãng, đóng gói cẩn thận, nhân viên tư vấn nhiệt tình.", "Pin trâu, màn hình đẹp, đáng đồng tiền.", "Mua lần thứ hai ở shop, vẫn uy tín như mọi khi.", "Giao trong ngày, kiểm tra IMEI chuẩn, 10 điểm.", "Sản phẩm y như mô tả, giá tốt hơn chỗ khác."],
  4: ["Sản phẩm tốt, chỉ có giao hàng hơi chậm một chút.", "Dùng ổn, máy hơi nóng khi chơi game lâu.", "Chất lượng tốt nhưng hộp hơi móp nhẹ.", "Hài lòng, mong shop có thêm quà tặng kèm."],
  3: ["Tạm ổn so với giá tiền.", "Dùng được, pin không như kỳ vọng.", "Sản phẩm bình thường, shop tư vấn nhiệt tình."],
  2: ["Giao hàng trễ hai ngày, máy thì dùng tạm được.", "Phụ kiện đi kèm hơi kém."],
  1: ["Máy bị lỗi loa sau một tuần, đang chờ bảo hành.", "Không hài lòng về thời gian giao hàng."],
};
const REPLIES = ["Cảm ơn bạn đã tin tưởng ShopNow!", "ShopNow cảm ơn đánh giá của bạn, hẹn gặp lại bạn lần sau ạ.", "Rất xin lỗi vì trải nghiệm chưa tốt, bộ phận CSKH sẽ liên hệ hỗ trợ bạn ngay."];
const QUESTIONS = ["Máy có hỗ trợ 2 SIM không shop?", "Sản phẩm có trả góp 0% không ạ?", "Bảo hành chính hãng bao lâu vậy shop?", "Hàng có sẵn ở chi nhánh Hà Nội không?", "Máy này có sạc nhanh không?", "Có tặng kèm ốp lưng không ạ?", "Bản quốc tế hay bản Việt Nam vậy shop?", "Giao hàng về tỉnh mất mấy ngày?"];
const ANSWERS = ["Dạ có ạ, bạn yên tâm nhé.", "Dạ sản phẩm được bảo hành chính hãng 12 tháng tại trung tâm ủy quyền ạ.", "Dạ shop hỗ trợ trả góp 0% kỳ hạn 3–6 tháng qua công ty tài chính ạ.", "Dạ hàng chính hãng Việt Nam, đầy đủ hóa đơn ạ.", "Dạ giao tiêu chuẩn 2–4 ngày, nội thành 1–2 ngày ạ."];
const ISSUES = ["Máy không lên nguồn", "Loa ngoài bị rè", "Màn hình xuất hiện điểm chết", "Pin tụt nhanh bất thường", "Không nhận sạc", "Camera sau bị mờ", "Cổng tai nghe chập chờn", "Bàn phím liệt vài phím"];
const CANCEL_REASONS = ["Khách đổi ý, không muốn mua nữa", "Khách đặt nhầm phiên bản", "Quá hạn thanh toán", "Tìm được giá tốt hơn", "Không liên hệ được khách"];
const RETURN_REASONS = ["Sản phẩm lỗi do nhà sản xuất", "Giao sai sản phẩm / sai phiên bản", "Sản phẩm không đúng mô tả", "Thiếu phụ kiện / quà tặng"];
const CARRIERS = ["GHN", "GHTK", "Viettel Post", "J&T Express"];

type VariantRow = {
  id: string;
  sku: string;
  name: string;
  price: number;
  costPrice: number;
  stock: number;
  reserved: number;
  productId: string;
  productName: string;
  warrantyMonths: number;
  trackSerial: boolean;
  categoryId: string;
  root: string;
  image: string | null;
};

async function main() {
  console.time("seed-demo");
  if (await db.user.findFirst({ where: { email: { endsWith: "@demo.shopnow.local" } } })) {
    console.error("Dữ liệu demo đã được nạp. Chạy lại `npm run db:seed` (xóa dữ liệu) rồi mới chạy seed demo.");
    process.exit(1);
  }

  const staff = Object.fromEntries((await db.user.findMany({ where: { role: { not: "CUSTOMER" } }, select: { email: true, id: true } })).map((u) => [u.email.split("@")[0], u.id]));
  const salesIds = [staff.sales, staff.manager].filter(Boolean);
  const warehouseId = staff.warehouse ?? staff.superadmin;

  // ── Danh mục gốc của từng danh mục (để chọn sản phẩm theo độ phổ biến) ──
  const cats = await db.category.findMany({ select: { id: true, parentId: true, slug: true } });
  const parent = new Map(cats.map((c) => [c.id, c.parentId]));
  const slugOf = new Map(cats.map((c) => [c.id, c.slug]));
  const rootSlug = (id: string) => {
    let cur = id;
    while (parent.get(cur)) cur = parent.get(cur)!;
    return slugOf.get(cur) ?? "";
  };
  const ancestors = (id: string) => {
    const out: string[] = [];
    for (let cur: string | null | undefined = id; cur && out.length < 5; cur = parent.get(cur)) out.push(cur);
    return out;
  };

  const variants: VariantRow[] = (
    await db.productVariant.findMany({
      where: { isActive: true, product: { status: "ACTIVE", deletedAt: null, preorder: false } },
      include: { product: { select: { name: true, warrantyMonths: true, trackSerial: true, categoryId: true, images: { where: { isPrimary: true }, take: 1, select: { url: true } } } } },
    })
  ).map((v) => ({
    id: v.id,
    sku: v.sku,
    name: v.name,
    price: v.price,
    costPrice: v.costPrice ?? Math.round(v.price * 0.82),
    stock: v.stock,
    reserved: v.reserved,
    productId: v.productId,
    productName: v.product.name,
    warrantyMonths: v.product.warrantyMonths,
    trackSerial: v.product.trackSerial,
    categoryId: v.product.categoryId,
    root: rootSlug(v.product.categoryId),
    image: v.imageUrl ?? v.product.images[0]?.url ?? null,
  }));
  const ROOT_WEIGHT: Record<string, number> = { "dien-thoai": 3.2, "phu-kien": 3, "tai-nghe": 2, laptop: 1.4, "may-tinh-bang": 1, "dong-ho": 1 };
  const variantWeight = (v: VariantRow) => (ROOT_WEIGHT[v.root] ?? 1) / (1 + v.price / 25_000_000);
  const isPhone = (v: VariantRow) => v.root === "dien-thoai" || v.root === "may-tinh-bang";

  // ── Khách hàng ──
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);
  type Customer = { id: string; name: string; email: string; phone: string; createdAt: number; addresses: ReturnType<typeof address>[] };
  const customers: Customer[] = [];
  const N_CUSTOMERS = 350;
  for (let i = 1; i <= N_CUSTOMERS; i++) {
    const name = fullName();
    const ph = phone();
    const email = `${slugify(name).replace(/-/g, ".")}.${i}@demo.shopnow.local`;
    const createdAt = NOW - Math.floor(Math.pow(rand(), 0.8) * (DAYS_BACK + 60) * DAY) - randInt(1, 20) * HOUR;
    const addrs = [address(name, ph), ...(chance(0.3) ? [address(name, ph)] : [])];
    customers.push({ id: randomUUID(), name, email, phone: ph, createdAt, addresses: addrs });
  }
  await createManyChunked((data) => db.user.createMany({ data }), customers.map((c, i) => ({
    id: c.id,
    email: c.email,
    name: c.name,
    phone: c.phone,
    role: "CUSTOMER",
    status: i % 97 === 0 ? "BLOCKED" : "ACTIVE",
    passwordHash,
    emailVerifiedAt: chance(0.85) ? new Date(c.createdAt + HOUR) : null,
    gender: chance(0.5) ? "MALE" : "FEMALE",
    createdAt: new Date(c.createdAt),
  })));
  await createManyChunked((data) => db.address.createMany({ data }), customers.flatMap((c) => c.addresses.map((a, j) => ({ userId: c.id, ...a, isDefault: j === 0, createdAt: new Date(c.createdAt) }))));
  // Khách mẫu có sẵn cũng mua hàng
  for (const u of await db.user.findMany({ where: { email: { in: ["khachhang@shopnow.local", "khachhang2@shopnow.local"] } }, include: { addresses: true } })) {
    const addrs = u.addresses.length ? u.addresses.map(({ fullName: f, phone: p, provinceCode, provinceName, wardCode, wardName, street }) => ({ fullName: f, phone: p, provinceCode, provinceName, wardCode, wardName, street })) : [address(u.name, u.phone ?? phone())];
    customers.push({ id: u.id, name: u.name, email: u.email, phone: u.phone ?? addrs[0].phone, createdAt: NOW - DAYS_BACK * DAY, addresses: addrs });
  }

  // ── Voucher: lùi ngày bắt đầu để áp được cho đơn cũ ──
  await db.voucher.updateMany({ data: { startsAt: new Date(NOW - (DAYS_BACK + 30) * DAY) } });
  const vouchers = (await db.voucher.findMany()).map((v) => ({
    id: v.id,
    limit: v.usageLimit,
    used: v.usedCount,
    rule: { code: v.code, type: v.type, value: v.value, maxDiscount: v.maxDiscount, minOrderValue: v.minOrderValue, scope: v.scope, scopeIds: JSON.parse(v.scopeIds), applyToSaleItems: v.applyToSaleItems } as VoucherRule,
  }));

  // ── Lùi phiếu nhập tồn đầu kỳ về trước giai đoạn demo ──
  const openingAt = new Date(NOW - (DAYS_BACK + 40) * DAY);
  await db.stockReceipt.updateMany({ where: { code: "PN-SEED-0001" }, data: { createdAt: openingAt, confirmedAt: openingAt } });
  await db.stockMovement.updateMany({ where: { refType: "RECEIPT" }, data: { createdAt: openingAt } });
  await db.serialNumber.updateMany({ data: { createdAt: openingAt } });

  // ───────── Sinh đơn hàng ─────────
  const shipping = DEFAULT_SETTINGS.shipping;
  const avail = new Map(variants.map((v) => [v.id, v.stock - v.reserved]));
  const reservedAdd = new Map<string, number>();

  type Item = { id: string; v: VariantRow; qty: number; unitPrice: number; lineTotal: number; discountAllocated: number; serials: string[]; returned: number };
  type Ord = {
    id: string;
    code: string;
    createdAt: number;
    customer: Customer | null;
    email: string;
    addr: ReturnType<typeof address>;
    status: string;
    paymentMethod: string;
    paymentStatus: string;
    shippingMethod: "STANDARD" | "EXPRESS";
    items: Item[];
    subtotal: number;
    voucherDiscount: number;
    shippingFee: number;
    total: number;
    voucherId: string | null;
    voucherCode: string | null;
    confirmedAt?: number;
    shippedAt?: number;
    deliveredAt?: number;
    cancelledAt?: number;
    cancelReason?: string;
    failedAt?: number;
    carrier?: string;
    trackingCode?: string;
    note?: string;
  };
  const orders: Ord[] = [];
  const N_ORDERS = 2600;

  for (let n = 0; n < N_ORDERS; n++) {
    // Đơn gần đây nhiều hơn (shop đang tăng trưởng); cuối tuần đông hơn
    let createdAt = NOW - Math.floor(Math.pow(rand(), 1.5) * DAYS_BACK * DAY);
    const dow = new Date(createdAt + 7 * HOUR).getUTCDay();
    if ((dow === 0 || dow === 6) === false && chance(0.15)) createdAt -= DAY; // dồn bớt sang cuối tuần
    const d = new Date(createdAt + 7 * HOUR);
    createdAt = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), randInt(1, 15), randInt(0, 59)) - 0; // 08:00–22:59 giờ VN
    if (createdAt > NOW - 10 * 60_000) createdAt = NOW - randInt(10, 300) * 60_000;
    const ageDays = (NOW - createdAt) / DAY;

    const eligible = customers.filter((c) => c.createdAt < createdAt);
    const customer = eligible.length && chance(0.8) ? pick(eligible) : null;
    const addr = customer ? pick(customer.addresses) : address();
    const email = customer?.email ?? `${slugify(addr.fullName).replace(/-/g, "")}${randInt(10, 999)}@gmail.com`;

    // Trạng thái theo tuổi đơn
    let status: string;
    const r = rand();
    if (ageDays >= 10) status = r < 0.85 ? "COMPLETED" : "CANCELLED";
    else if (ageDays >= 3) status = r < 0.6 ? "COMPLETED" : r < 0.75 ? "SHIPPING" : r < 0.88 ? "CANCELLED" : r < 0.94 ? "DELIVERY_FAILED" : "CONFIRMED";
    else status = r < 0.35 ? "PENDING" : r < 0.6 ? "CONFIRMED" : r < 0.8 ? "SHIPPING" : r < 0.9 ? "COMPLETED" : "CANCELLED";
    const holdsStock = status === "PENDING" || status === "CONFIRMED";

    // Dòng hàng
    const lines: { v: VariantRow; qty: number }[] = [];
    const nLines = weighted([1, 2, 3], (k) => (k === 1 ? 70 : k === 2 ? 23 : 7));
    for (let k = 0; k < nLines; k++) {
      for (let tries = 0; tries < 8; tries++) {
        const v = weighted(variants, variantWeight);
        if (lines.some((l) => l.v.id === v.id)) continue;
        const qty = v.price < 2_000_000 && chance(0.25) ? 2 : 1;
        if (holdsStock && (avail.get(v.id) ?? 0) < qty) continue;
        lines.push({ v, qty });
        break;
      }
    }
    if (!lines.length) continue;
    // Phụ kiện thường mua kèm điện thoại
    if (lines[0].v.root === "dien-thoai" && chance(0.25)) {
      const acc = weighted(variants.filter((x) => x.root === "phu-kien"), variantWeight);
      if (!lines.some((l) => l.v.id === acc.id) && (!holdsStock || (avail.get(acc.id) ?? 0) >= 1)) lines.push({ v: acc, qty: 1 });
    }

    const shippingMethod = chance(0.15) ? "EXPRESS" : "STANDARD";
    // Voucher (~18% đơn)
    let voucher = chance(0.18) ? pick(vouchers) : null;
    if (voucher && voucher.limit !== null && voucher.used >= voucher.limit) voucher = null;
    const priceLines = lines.map((l) => ({ key: l.v.id, unitPrice: l.v.price, quantity: l.qty, productId: l.v.productId, categoryIds: ancestors(l.v.categoryId) }));
    let pricing = priceOrder({ lines: priceLines, shipping: { settings: shipping, provinceCode: addr.provinceCode, method: shippingMethod }, voucher: voucher?.rule });
    if (pricing.voucherError) {
      voucher = null;
      pricing = priceOrder({ lines: priceLines, shipping: { settings: shipping, provinceCode: addr.provinceCode, method: shippingMethod } });
    }
    if (voucher) voucher.used++;

    let paymentMethod = weighted(["COD", "BANK_TRANSFER", "VNPAY", "MOMO"] as const, (m) => ({ COD: 48, BANK_TRANSFER: 14, VNPAY: 26, MOMO: 12 })[m]);
    if (paymentMethod === "COD" && pricing.total > DEFAULT_SETTINGS.payment.cod.maxOrderAmount) paymentMethod = "BANK_TRANSFER";

    for (const l of lines) if (holdsStock) {
      avail.set(l.v.id, avail.get(l.v.id)! - l.qty);
      reservedAdd.set(l.v.id, (reservedAdd.get(l.v.id) ?? 0) + l.qty);
    }

    const o: Ord = {
      id: randomUUID(),
      code: orderCode(createdAt),
      createdAt,
      customer,
      email,
      addr,
      status,
      paymentMethod,
      paymentStatus: "UNPAID",
      shippingMethod,
      items: lines.map((l, i) => ({ id: randomUUID(), v: l.v, qty: l.qty, unitPrice: l.v.price, lineTotal: pricing.lines[i].lineTotal, discountAllocated: pricing.lines[i].discountAllocated, serials: [], returned: 0 })),
      subtotal: pricing.subtotal,
      voucherDiscount: pricing.voucherDiscount,
      shippingFee: pricing.shippingFee,
      total: pricing.total,
      voucherId: voucher?.id ?? null,
      voucherCode: voucher?.rule.code ?? null,
      note: chance(0.12) ? pick(["Giao giờ hành chính", "Gọi trước khi giao", "Giao buổi tối giúp em", "Xuất hóa đơn công ty"]) : undefined,
    };

    // Mốc thời gian
    const online = paymentMethod !== "COD";
    const t1 = createdAt + randInt(20, 360) * 60_000;
    const t2 = t1 + randInt(3, 30) * HOUR;
    const t3 = t2 + randInt(20, 96) * HOUR;
    if (status !== "PENDING" && status !== "CANCELLED") o.confirmedAt = t1;
    if (["SHIPPING", "DELIVERY_FAILED", "COMPLETED"].includes(status)) {
      o.shippedAt = Math.min(t2, NOW - HOUR);
      o.carrier = pick(CARRIERS);
      o.trackingCode = `${o.carrier.replace(/\W/g, "").slice(0, 3).toUpperCase()}${randInt(100_000_000, 999_999_999)}`;
    }
    if (status === "COMPLETED") {
      o.deliveredAt = Math.min(t3, NOW - 30 * 60_000);
      if (o.deliveredAt <= o.shippedAt!) o.deliveredAt = o.shippedAt! + 20 * 60_000;
    }
    if (status === "DELIVERY_FAILED") o.failedAt = Math.min(t3, NOW - 20 * 60_000);
    if (status === "CANCELLED") {
      o.cancelledAt = Math.min(createdAt + randInt(1, 30) * HOUR, NOW - 5 * 60_000);
      o.cancelReason = online && chance(0.5) ? "Quá hạn thanh toán" : pick(CANCEL_REASONS);
    }
    // Thanh toán
    if (status === "COMPLETED") o.paymentStatus = "PAID";
    else if (online && status !== "CANCELLED") o.paymentStatus = status === "PENDING" && ageDays < 1 && chance(0.5) ? "UNPAID" : "PAID";
    orders.push(o);
  }
  orders.sort((a, b) => a.createdAt - b.createdAt);

  // ───────── Serial cho hàng đã xuất kho + phiếu nhập bù hằng tháng ─────────
  type Mv = { variantId: string; type: string; quantity: number; t: number; refType: string; refId: string; createdById: string | null };
  const movements: Mv[] = [];
  const serialRows: { id: string; serial: string; variantId: string; status: string; receiptId: string; createdAt: Date }[] = [];
  const receiptsByMonth = new Map<number, { id: string; code: string; at: number; qty: Map<string, number>; serials: Map<string, string[]> }>();
  const orderItemSerials: { orderItemId: string; serialId: string }[] = [];
  const serialById = new Map<string, { v: VariantRow; serial: string }>();

  for (const o of orders) {
    if (!o.shippedAt) continue;
    const m = monthStart(o.shippedAt);
    let rc = receiptsByMonth.get(m);
    if (!rc) receiptsByMonth.set(m, (rc = { id: randomUUID(), code: "", at: m, qty: new Map(), serials: new Map() }));
    rc.at = Math.min(rc.at, o.shippedAt - 2 * HOUR); // hàng phải về kho trước lần xuất đầu tiên trong tháng
    for (const it of o.items) {
      rc.qty.set(it.v.id, (rc.qty.get(it.v.id) ?? 0) + it.qty);
      movements.push({ variantId: it.v.id, type: "SALE", quantity: -it.qty, t: o.shippedAt, refType: "ORDER", refId: o.id, createdById: warehouseId });
      if (it.v.trackSerial) {
        for (let k = 0; k < it.qty; k++) {
          const id = randomUUID();
          const serial = newSerial(isPhone(it.v));
          serialRows.push({ id, serial, variantId: it.v.id, status: "SOLD", receiptId: rc.id, createdAt: new Date(0) });
          serialById.set(id, { v: it.v, serial });
          it.serials.push(id);
          orderItemSerials.push({ orderItemId: it.id, serialId: id });
          rc.serials.set(it.v.id, [...(rc.serials.get(it.v.id) ?? []), serial]);
        }
      }
    }
  }
  const suppliers = await Promise.all(
    ["Công ty TNHH Phân phối Di Động Việt", "Công ty CP Thế Giới Số", "Nhà phân phối Synnex FPT", "Công ty TNHH Digiworld", "Công ty CP Petrosetco"].map((name, i) =>
      db.supplier.create({ data: { name, phone: `028${String(3800_0000 + i * 1111).slice(0, 8)}`, email: `kinhdoanh${i + 1}@nhaphanphoi.demo`, address: pick(["Q.1, TP.HCM", "Q. Cầu Giấy, Hà Nội", "Q. Tân Bình, TP.HCM"]) } }),
    ),
  );
  const receipts = [...receiptsByMonth.values()];
  for (const rc of receipts) rc.code = dailyCode("PN", rc.at);
  const receiptAt = new Map(receipts.map((rc) => [rc.id, rc.at]));
  for (const s of serialRows) s.createdAt = new Date(receiptAt.get(s.receiptId)!);
  for (const rc of receipts) {
    await db.stockReceipt.create({
      data: {
        id: rc.id,
        code: rc.code,
        type: "IMPORT",
        status: "CONFIRMED",
        supplierId: pick(suppliers).id,
        note: `Nhập hàng tháng ${new Date(rc.at + 7 * HOUR).toISOString().slice(5, 7)}/${new Date(rc.at + 7 * HOUR).toISOString().slice(0, 4)}`,
        createdById: warehouseId,
        createdAt: new Date(rc.at - DAY),
        confirmedAt: new Date(rc.at),
        items: {
          create: [...rc.qty].map(([variantId, quantity]) => {
            const v = variants.find((x) => x.id === variantId)!;
            return { variantId, quantity, unitCost: v.costPrice, serials: rc.serials.has(variantId) ? JSON.stringify(rc.serials.get(variantId)) : null };
          }),
        },
      },
    });
    for (const [variantId, quantity] of rc.qty) movements.push({ variantId, type: "IMPORT", quantity, t: rc.at, refType: "RECEIPT", refId: rc.id, createdById: warehouseId });
  }
  await createManyChunked((data) => db.serialNumber.createMany({ data }), serialRows);

  // ───────── Ghi đơn hàng ─────────
  const shippingJson = (o: Ord) => JSON.stringify(o.addr);
  await createManyChunked((data) => db.order.createMany({ data }), orders.map((o) => ({
    id: o.id,
    code: o.code,
    type: "NORMAL",
    userId: o.customer?.id ?? null,
    email: o.email,
    status: o.status,
    paymentStatus: o.paymentStatus,
    paymentMethod: o.paymentMethod,
    shippingMethod: o.shippingMethod,
    shippingAddress: shippingJson(o),
    shippingPhone: o.addr.phone,
    subtotal: o.subtotal,
    voucherDiscount: o.voucherDiscount,
    shippingFee: o.shippingFee,
    total: o.total,
    voucherId: o.voucherId,
    voucherCode: o.voucherCode,
    customerNote: o.note ?? null,
    carrier: o.carrier ?? null,
    trackingCode: o.trackingCode ?? null,
    cancelReason: o.cancelReason ?? null,
    paymentDueAt: o.paymentMethod === "COD" ? null : new Date(o.createdAt + 24 * HOUR),
    confirmedAt: o.confirmedAt ? new Date(o.confirmedAt) : null,
    shippedAt: o.shippedAt ? new Date(o.shippedAt) : null,
    deliveredAt: o.deliveredAt ? new Date(o.deliveredAt) : null,
    cancelledAt: o.cancelledAt ? new Date(o.cancelledAt) : null,
    createdAt: new Date(o.createdAt),
    updatedAt: new Date(o.deliveredAt ?? o.cancelledAt ?? o.failedAt ?? o.shippedAt ?? o.confirmedAt ?? o.createdAt),
  })));
  await createManyChunked((data) => db.orderItem.createMany({ data }), orders.flatMap((o) => o.items.map((it) => ({
    id: it.id,
    orderId: o.id,
    variantId: it.v.id,
    productId: it.v.productId,
    productName: it.v.productName,
    variantName: it.v.name,
    sku: it.v.sku,
    imageUrl: it.v.image,
    unitPrice: it.unitPrice,
    quantity: it.qty,
    lineTotal: it.lineTotal,
    discountAllocated: it.discountAllocated,
    warrantyMonths: it.v.warrantyMonths,
  }))));
  await createManyChunked((data) => db.orderItemSerial.createMany({ data }), orderItemSerials);

  // Lịch sử trạng thái
  const hist: { orderId: string; fromStatus: string | null; toStatus: string; note: string | null; actorId: string | null; createdAt: Date }[] = [];
  for (const o of orders) {
    const staffId = pick(salesIds);
    hist.push({ orderId: o.id, fromStatus: null, toStatus: "PENDING", note: "Đặt hàng thành công", actorId: o.customer?.id ?? null, createdAt: new Date(o.createdAt) });
    if (o.status === "CANCELLED") {
      hist.push({ orderId: o.id, fromStatus: "PENDING", toStatus: "CANCELLED", note: `Lý do: ${o.cancelReason}`, actorId: o.cancelReason === "Quá hạn thanh toán" ? null : staffId, createdAt: new Date(o.cancelledAt!) });
      continue;
    }
    if (o.confirmedAt) hist.push({ orderId: o.id, fromStatus: "PENDING", toStatus: "CONFIRMED", note: null, actorId: staffId, createdAt: new Date(o.confirmedAt) });
    if (o.shippedAt) hist.push({ orderId: o.id, fromStatus: "CONFIRMED", toStatus: "SHIPPING", note: `${o.carrier} ${o.trackingCode}`, actorId: warehouseId, createdAt: new Date(o.shippedAt) });
    if (o.failedAt) hist.push({ orderId: o.id, fromStatus: "SHIPPING", toStatus: "DELIVERY_FAILED", note: "Giao thất bại: Không liên lạc được người nhận", actorId: warehouseId, createdAt: new Date(o.failedAt) });
    if (o.deliveredAt) hist.push({ orderId: o.id, fromStatus: "SHIPPING", toStatus: "COMPLETED", note: null, actorId: warehouseId, createdAt: new Date(o.deliveredAt) });
  }
  await createManyChunked((data) => db.orderStatusHistory.createMany({ data }), hist);

  // Thanh toán
  const payments: { orderId: string; method: string; amount: number; status: string; providerTxnId: string | null; paidAt: Date | null; createdAt: Date }[] = [];
  for (const o of orders) {
    if (o.paymentMethod === "COD") {
      if (o.deliveredAt) payments.push({ orderId: o.id, method: "COD", amount: o.total, status: "SUCCESS", providerTxnId: null, paidAt: new Date(o.deliveredAt), createdAt: new Date(o.deliveredAt) });
      continue;
    }
    const paidAt = o.createdAt + randInt(2, 40) * 60_000;
    if (o.paymentStatus === "PAID") {
      if (o.paymentMethod !== "BANK_TRANSFER" && chance(0.08)) payments.push({ orderId: o.id, method: o.paymentMethod, amount: o.total, status: "FAILED", providerTxnId: null, paidAt: null, createdAt: new Date(o.createdAt + 60_000) });
      payments.push({ orderId: o.id, method: o.paymentMethod, amount: o.total, status: "SUCCESS", providerTxnId: o.paymentMethod === "BANK_TRANSFER" ? null : `${o.paymentMethod}-${randomUUID().slice(0, 12)}`, paidAt: new Date(paidAt), createdAt: new Date(paidAt) });
    } else if (o.paymentMethod !== "BANK_TRANSFER" && chance(0.6)) {
      payments.push({ orderId: o.id, method: o.paymentMethod, amount: o.total, status: chance(0.5) ? "FAILED" : "PENDING", providerTxnId: null, paidAt: null, createdAt: new Date(o.createdAt + 60_000) });
    }
  }
  await createManyChunked((data) => db.payment.createMany({ data }), payments);

  // Lượt dùng voucher
  await createManyChunked((data) => db.voucherUsage.createMany({ data }), orders.filter((o) => o.voucherId && o.status !== "CANCELLED").map((o) => ({ voucherId: o.voucherId!, userId: o.customer?.id ?? null, orderId: o.id, phone: o.addr.phone, discount: o.voucherDiscount, createdAt: new Date(o.createdAt) })));
  for (const v of vouchers) await db.voucher.update({ where: { id: v.id }, data: { usedCount: await db.voucherUsage.count({ where: { voucherId: v.id } }) } });

  // Bảo hành cho đơn đã giao
  const warranties: { id: string; serialId: string; orderItemId: string; productName: string; startDate: Date; endDate: Date; isVoid: boolean }[] = [];
  const warrantyBySerial = new Map<string, (typeof warranties)[number]>();
  for (const o of orders) {
    if (!o.deliveredAt) continue;
    for (const it of o.items) for (const s of it.serials) {
      const w = { id: randomUUID(), serialId: s, orderItemId: it.id, productName: it.v.productName, startDate: new Date(o.deliveredAt), endDate: new Date(addMonths(o.deliveredAt, it.v.warrantyMonths)), isVoid: false };
      warranties.push(w);
      warrantyBySerial.set(s, w);
    }
  }

  // ───────── Đổi trả ─────────
  const restock = new Map<string, number>();
  const returnRows: { id: string; code: string; orderId: string; userId: string; type: string; status: string; reason: string; description: string | null; rejectReason: string | null; createdAt: Date; updatedAt: Date }[] = [];
  const returnItems: { returnId: string; orderItemId: string; quantity: number; serialId: string | null; condition: string | null }[] = [];
  const refunds: { orderId: string; returnRequestId: string; amount: number; method: string; note: string | null; createdById: string; createdAt: Date }[] = [];
  const serialStatus = new Map<string, string>();
  const unlinkSerials: string[] = [];
  const returnedOrders = new Set<string>();
  const candidates = orders.filter((o) => o.deliveredAt && o.customer && o.items.length);
  const N_RETURNS = Math.min(90, Math.floor(candidates.length * 0.04));
  for (let k = 0; k < N_RETURNS; k++) {
    const o = pick(candidates);
    if (returnedOrders.has(o.id)) continue;
    returnedOrders.add(o.id);
    const it = pick(o.items);
    const at = Math.min(o.deliveredAt! + randInt(6, 140) * HOUR, NOW - HOUR);
    const age = (NOW - at) / DAY;
    const status = age < 2 ? pick(["REQUESTED", "REQUESTED", "APPROVED"]) : age < 5 ? pick(["APPROVED", "RECEIVED", "COMPLETED", "REJECTED"]) : weighted(["COMPLETED", "REJECTED", "CANCELLED"], (s) => (s === "COMPLETED" ? 70 : s === "REJECTED" ? 22 : 8));
    const type = chance(0.75) ? "REFUND" : "EXCHANGE";
    // Đơn đổi hàng hoàn tất cần tạo đơn mới → demo chỉ để EXCHANGE ở trạng thái chưa hoàn tất
    const finalStatus = type === "EXCHANGE" && status === "COMPLETED" ? "REJECTED" : status;
    const id = randomUUID();
    const serialId = it.serials[0] ?? null;
    returnRows.push({
      id,
      code: dailyCode("DT", at),
      orderId: o.id,
      userId: o.customer!.id,
      type,
      status: finalStatus,
      reason: pick(RETURN_REASONS),
      description: chance(0.6) ? pick(["Máy bị lỗi sau 2 ngày sử dụng", "Hộp thiếu cáp sạc", "Màu không đúng như đơn đặt", "Màn hình có vết trầy"]) : null,
      rejectReason: finalStatus === "REJECTED" ? pick(["Sản phẩm có dấu hiệu va đập, rơi vỡ do người dùng", "Quá thời hạn đổi trả", "Không phát hiện lỗi như mô tả"]) : null,
      createdAt: new Date(at),
      updatedAt: new Date(Math.min(at + randInt(4, 48) * HOUR, NOW)),
    });
    const received = finalStatus === "RECEIVED" || finalStatus === "COMPLETED";
    const condition = received ? (chance(0.6) ? "RESTOCK" : "DEFECTIVE") : null;
    returnItems.push({ returnId: id, orderItemId: it.id, quantity: 1, serialId, condition });
    if (received) {
      it.returned += 1;
      if (condition === "RESTOCK") {
        restock.set(it.v.id, (restock.get(it.v.id) ?? 0) + 1);
        movements.push({ variantId: it.v.id, type: "RETURN", quantity: 1, t: at + 2 * DAY < NOW ? at + 2 * DAY : NOW - HOUR, refType: "RETURN", refId: id, createdById: warehouseId });
      }
      if (serialId) {
        serialStatus.set(serialId, condition === "RESTOCK" ? "IN_STOCK" : "DEFECTIVE");
        const w = warrantyBySerial.get(serialId);
        if (w) w.isVoid = true;
        unlinkSerials.push(serialId);
      }
    }
    if (finalStatus === "COMPLETED") {
      const amount = refundForLine({ unitPrice: it.unitPrice, quantity: it.qty, discountAllocated: it.discountAllocated }, 1);
      refunds.push({ orderId: o.id, returnRequestId: id, amount, method: o.paymentMethod === "VNPAY" || o.paymentMethod === "MOMO" ? "GATEWAY" : pick(["BANK_TRANSFER", "CASH"]), note: null, createdById: pick(salesIds), createdAt: new Date(Math.min(at + 3 * DAY, NOW - 30 * 60_000)) });
    }
  }
  await createManyChunked((data) => db.warranty.createMany({ data }), warranties);
  await createManyChunked((data) => db.returnRequest.createMany({ data }), returnRows);
  await createManyChunked((data) => db.returnItem.createMany({ data }), returnItems);
  await createManyChunked((data) => db.refund.createMany({ data }), refunds);
  for (const [id, status] of serialStatus) await db.serialNumber.update({ where: { id }, data: { status } });
  if (unlinkSerials.length) await db.orderItemSerial.deleteMany({ where: { serialId: { in: unlinkSerials } } });
  for (const o of orders) {
    const changed = o.items.filter((i) => i.returned > 0);
    for (const i of changed) await db.orderItem.update({ where: { id: i.id }, data: { returnedQuantity: i.returned } });
    const refunded = refunds.filter((r) => r.orderId === o.id).reduce((s, r) => s + r.amount, 0);
    if (refunded > 0) {
      const all = o.items.every((i) => i.returned >= i.qty);
      await db.order.update({ where: { id: o.id }, data: { paymentStatus: refunded >= o.total ? "REFUNDED" : "PARTIALLY_REFUNDED", ...(all && { status: "RETURNED" }) } });
      if (all) await db.orderStatusHistory.create({ data: { orderId: o.id, fromStatus: "COMPLETED", toStatus: "RETURNED", note: "Khách trả toàn bộ sản phẩm", actorId: pick(salesIds), createdAt: refunds.find((r) => r.orderId === o.id)!.createdAt } });
    }
  }

  // ───────── Biến động kho (tính tồn sau mỗi lần) + cập nhật tồn/giữ hàng ─────────
  const running = new Map(variants.map((v) => [v.id, v.stock]));
  movements.sort((a, b) => a.t - b.t || (a.type === "IMPORT" ? -1 : 1));
  const mvRows = movements.map((m) => {
    const after = running.get(m.variantId)! + m.quantity;
    running.set(m.variantId, after);
    return { variantId: m.variantId, type: m.type, quantity: m.quantity, stockAfter: after, refType: m.refType, refId: m.refId, createdById: m.createdById, createdAt: new Date(m.t) };
  });
  await createManyChunked((data) => db.stockMovement.createMany({ data }), mvRows);
  for (const v of variants) {
    const add = restock.get(v.id) ?? 0;
    const res = reservedAdd.get(v.id) ?? 0;
    if (add || res) await db.productVariant.update({ where: { id: v.id }, data: { stock: v.stock + add, reserved: v.reserved + res } });
  }

  // Đã bán
  const sold = new Map<string, number>();
  for (const o of orders) if (o.deliveredAt) for (const it of o.items) sold.set(it.v.productId, (sold.get(it.v.productId) ?? 0) + it.qty);
  for (const [productId, n] of sold) await db.product.update({ where: { id: productId }, data: { soldCount: { increment: n } } });

  // ───────── Đánh giá ─────────
  const reviews: { productId: string; userId: string; orderItemId: string; rating: number; content: string; status: string; reply: string | null; repliedAt: Date | null; createdAt: Date }[] = [];
  for (const o of orders) {
    if (!o.deliveredAt || !o.customer) continue;
    for (const it of o.items) {
      if (!chance(0.42)) continue;
      const rating = weighted([5, 4, 3, 2, 1], (s) => ({ 5: 58, 4: 26, 3: 9, 2: 4, 1: 3 })[s]!);
      const at = Math.min(o.deliveredAt + randInt(4, 240) * HOUR, NOW - 10 * 60_000);
      const status = NOW - at < 2 * DAY && chance(0.6) ? "PENDING" : chance(0.04) ? "HIDDEN" : "APPROVED";
      const reply = status === "APPROVED" && (rating <= 3 || chance(0.2)) ? (rating <= 2 ? REPLIES[2] : pick(REPLIES.slice(0, 2))) : null;
      reviews.push({ productId: it.v.productId, userId: o.customer.id, orderItemId: it.id, rating, content: pick(REVIEW_TEXT[rating]), status, reply, repliedAt: reply ? new Date(Math.min(at + 6 * HOUR, NOW)) : null, createdAt: new Date(at) });
    }
  }
  await createManyChunked((data) => db.review.createMany({ data }), reviews);
  const agg = await db.review.groupBy({ by: ["productId"], where: { status: "APPROVED" }, _avg: { rating: true }, _count: { _all: true } });
  for (const a of agg) await db.product.update({ where: { id: a.productId }, data: { ratingAvg: Math.round((a._avg.rating ?? 0) * 10) / 10, ratingCount: a._count._all } });

  // ───────── Hỏi đáp, yêu thích ─────────
  const productIds = [...new Set(variants.map((v) => v.productId))];
  const questions = Array.from({ length: 260 }, () => {
    const at = NOW - randInt(1, DAYS_BACK * 24) * HOUR;
    const answered = NOW - at > DAY ? chance(0.9) : chance(0.3);
    return {
      productId: pick(productIds),
      userId: pick(customers).id,
      content: pick(QUESTIONS),
      status: answered ? "ANSWERED" : chance(0.05) ? "HIDDEN" : "PENDING",
      answer: answered ? pick(ANSWERS) : null,
      answeredById: answered ? pick(salesIds) : null,
      answeredAt: answered ? new Date(Math.min(at + randInt(1, 20) * HOUR, NOW)) : null,
      createdAt: new Date(at),
    };
  });
  await createManyChunked((data) => db.question.createMany({ data }), questions);
  const wish = new Set<string>();
  const wishlist: { userId: string; productId: string; createdAt: Date }[] = [];
  for (let k = 0; k < 900; k++) {
    const u = pick(customers).id;
    const p = weighted(variants, variantWeight).productId;
    if (wish.has(u + p)) continue;
    wish.add(u + p);
    wishlist.push({ userId: u, productId: p, createdAt: new Date(NOW - randInt(1, 200) * DAY) });
  }
  await createManyChunked((data) => db.wishlist.createMany({ data }), wishlist);

  // ───────── Phiếu bảo hành ─────────
  const activeW = warranties.filter((w) => !w.isVoid && NOW - w.startDate.getTime() > 7 * DAY);
  const ticketHist: { ticketId: string; fromStatus: string | null; toStatus: string; note: string | null; actorId: string; createdAt: Date }[] = [];
  const TICKET_FLOW = ["RECEIVED", "PROCESSING", "WAITING_PARTS", "DONE", "RETURNED"];
  const ticketSerials = new Set<string>();
  for (let k = 0; k < 70 && activeW.length; k++) {
    const w = pick(activeW);
    if (ticketSerials.has(w.serialId)) continue;
    ticketSerials.add(w.serialId);
    const o = orders.find((x) => x.items.some((i) => i.id === w.orderItemId))!;
    const at = Math.min(w.startDate.getTime() + randInt(5, 200) * DAY, NOW - randInt(2, 72) * HOUR);
    const age = (NOW - at) / DAY;
    const idx = age > 20 ? 4 : age > 10 ? pick([3, 4]) : age > 3 ? pick([1, 2, 3]) : pick([0, 1]);
    const rejected = idx === 4 && chance(0.1);
    const finalStatus = rejected ? "REJECTED" : TICKET_FLOW[idx];
    const id = randomUUID();
    const actor = pick([warehouseId, ...salesIds]);
    await db.warrantyTicket.create({
      data: {
        id,
        code: dailyCode("BH", at),
        warrantyId: w.id,
        serial: serialById.get(w.serialId)!.serial,
        customerName: o.addr.fullName,
        customerPhone: o.addr.phone,
        issue: pick(ISSUES),
        deviceCondition: pick(["Máy trầy nhẹ cạnh viền", "Ngoại hình đẹp", "Màn hình có vết xước nhỏ"]),
        accessories: pick(["Chỉ có máy", "Máy + cáp sạc", "Máy + hộp + sạc"]),
        status: finalStatus,
        resolution: idx >= 3 && !rejected ? "REPAIR" : null,
        expectedReturnAt: new Date(at + 7 * DAY),
        createdById: actor,
        createdAt: new Date(at),
        updatedAt: new Date(Math.min(at + idx * 2 * DAY, NOW)),
      },
    });
    const flow = rejected ? ["RECEIVED", "PROCESSING", "REJECTED"] : TICKET_FLOW.slice(0, idx + 1);
    flow.forEach((s, j) => ticketHist.push({ ticketId: id, fromStatus: j ? flow[j - 1] : null, toStatus: s, note: s === "REJECTED" ? "Lỗi do người dùng (vào nước), không thuộc diện bảo hành" : s === "DONE" ? "Đã thay linh kiện" : null, actorId: actor, createdAt: new Date(Math.min(at + j * 2 * DAY, NOW - 60_000)) }));
  }
  await createManyChunked((data) => db.warrantyTicketHistory.createMany({ data }), ticketHist);

  // ───────── Trả góp, liên hệ, thông báo ─────────
  const instRates = DEFAULT_SETTINGS.installment.termRates;
  await db.installmentRequest.createMany({
    data: Array.from({ length: 90 }, () => {
      const v = weighted(variants.filter((x) => x.price >= 5_000_000), variantWeight);
      const months = Number(pick(Object.keys(instRates)));
      const down = Math.floor((v.price * pick([0, 10, 20, 30, 40, 50])) / 100);
      const at = NOW - randInt(1, 120 * 24) * HOUR;
      const age = (NOW - at) / DAY;
      const status = age < 1 ? "NEW" : age < 3 ? pick(["NEW", "CONTACTED"]) : weighted(["APPROVED", "REJECTED", "CONTACTED"], (s) => (s === "APPROVED" ? 55 : s === "REJECTED" ? 35 : 10));
      return {
        fullName: fullName(),
        phone: phone(),
        idNumber: chance(0.5) ? String(randInt(1, 99)).padStart(3, "0") + String(randInt(0, 999_999_999)).padStart(9, "0") : null,
        variantId: v.id,
        price: v.price,
        downPayment: down,
        termMonths: months,
        monthlyEstimate: Math.ceil(((v.price - down) * (1 + instRates[String(months)])) / months),
        status,
        note: status === "APPROVED" ? "Duyệt qua Home Credit, đã lên đơn" : status === "REJECTED" ? pick(["Không đủ điều kiện tín dụng", "Khách đổi ý"]) : null,
        handledById: status === "NEW" ? null : pick(salesIds),
        createdAt: new Date(at),
      };
    }),
  });
  await db.contactMessage.createMany({
    data: Array.from({ length: 70 }, () => {
      const name = fullName();
      const at = NOW - randInt(1, 180 * 24) * HOUR;
      return {
        name,
        email: `${slugify(name).replace(/-/g, "")}${randInt(1, 99)}@gmail.com`,
        phone: chance(0.6) ? phone() : null,
        subject: pick(["Hỏi về chính sách bảo hành", "Đặt hàng số lượng lớn cho công ty", "Góp ý về dịch vụ giao hàng", "Hỏi tình trạng đơn hàng", "Hợp tác kinh doanh", "Xuất hóa đơn VAT"]),
        message: pick(["Cho mình hỏi shop có giao hàng ngoài giờ hành chính không?", "Công ty mình cần mua 20 laptop, shop báo giá giúp mình nhé.", "Đơn của mình giao chậm hơn dự kiến, nhờ shop kiểm tra giúp.", "Mình cần xuất hóa đơn VAT cho đơn đã đặt tuần trước."]),
        status: (NOW - at) / DAY < 2 ? "NEW" : pick(["DONE", "DONE", "IN_PROGRESS"]),
        createdAt: new Date(at),
      };
    }),
  });
  const notes: { userId: string; type: string; title: string; body: string; link: string; readAt: Date | null; createdAt: Date }[] = [];
  const MSG: Record<string, string> = { CONFIRMED: "Đơn hàng đã được xác nhận và đang được chuẩn bị.", SHIPPING: "Đơn hàng đang được giao tới bạn.", COMPLETED: "Đơn hàng đã giao thành công. Cảm ơn bạn đã mua sắm!", CANCELLED: "Đơn hàng đã bị hủy.", DELIVERY_FAILED: "Giao hàng không thành công, shop sẽ liên hệ lại với bạn." };
  for (const h of hist) {
    const o = orders.find((x) => x.id === h.orderId)!;
    if (!o.customer || !MSG[h.toStatus] || NOW - h.createdAt.getTime() > 45 * DAY) continue;
    notes.push({ userId: o.customer.id, type: "ORDER", title: `Đơn hàng ${o.code}`, body: MSG[h.toStatus], link: `/tai-khoan/don-hang/${o.code}`, readAt: NOW - h.createdAt.getTime() > 3 * DAY ? new Date(h.createdAt.getTime() + HOUR) : null, createdAt: h.createdAt });
  }
  await createManyChunked((data) => db.notification.createMany({ data }), notes);

  // ───────── Tổng kết ─────────
  const revenue = orders.filter((o) => o.deliveredAt).reduce((s, o) => s + o.total, 0) - refunds.reduce((s, r) => s + r.amount, 0);
  const byStatus = orders.reduce<Record<string, number>>((m, o) => ((m[o.status] = (m[o.status] ?? 0) + 1), m), {});
  console.log(`✔ ${N_CUSTOMERS} khách hàng mới (mật khẩu ${SEED_PASSWORD}, email *@demo.shopnow.local)`);
  console.log(`✔ ${orders.length} đơn hàng trong ${DAYS_BACK} ngày:`, byStatus);
  console.log(`✔ Doanh thu thuần ≈ ${revenue.toLocaleString("vi-VN")}₫`);
  console.log(`✔ ${receipts.length} phiếu nhập, ${serialRows.length} serial/IMEI đã bán, ${warranties.length} phiếu bảo hành điện tử, ${mvRows.length} biến động kho`);
  console.log(`✔ ${reviews.length} đánh giá, ${questions.length} câu hỏi, ${wishlist.length} lượt yêu thích, ${returnRows.length} yêu cầu đổi trả, ${refunds.length} lần hoàn tiền`);
  console.log(`✔ ${ticketSerials.size} phiếu sửa chữa bảo hành, 90 yêu cầu trả góp, 70 tin nhắn liên hệ, ${notes.length} thông báo`);
  console.timeEnd("seed-demo");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
