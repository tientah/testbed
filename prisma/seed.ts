/**
 * Nạp dữ liệu mẫu — NF-10.
 * Chạy: npm run db:seed (hoặc npm run db:reset để tạo lại DB từ đầu).
 * Seed XÓA TOÀN BỘ dữ liệu hiện có trước khi nạp, nên bị chặn khi NODE_ENV=production.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { DEFAULT_SETTINGS } from "../src/lib/settings";
import { buildSearchText, slugify } from "../src/lib/text";
import { createPrismaClient, type DbClient } from "../src/server/db/client";
import { BRANDS, CATEGORIES, type CategoryKey, type SpecSeed } from "./seed/catalog";
import { PAGES, SEED_PASSWORD, USERS } from "./seed/content";
import { PRODUCTS, type OptionValueSeed, type ProductSeed } from "./seed/products";

if (process.env.NODE_ENV === "production") {
  console.error("Không chạy seed trên production (seed xóa toàn bộ dữ liệu).");
  process.exit(1);
}

const db = createPrismaClient();

// PRNG cố định để mỗi lần seed ra cùng một bộ dữ liệu
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261210);
const randInt = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

/** Giá gốc "đẹp", kết thúc bằng 90.000: 22.388.800 → 22.390.000 */
const roundPrice = (n: number) => Math.ceil(n / 100_000) * 100_000 - 10_000;

function luhnCheckDigit(digits: string) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 0) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return String((10 - (sum % 10)) % 10);
}

const usedSerials = new Set<string>();
function makeSerial(kind: "imei" | "sn", prefix: string) {
  for (;;) {
    let s: string;
    if (kind === "imei") {
      const body = `35${Array.from({ length: 12 }, () => randInt(0, 9)).join("")}`;
      s = body + luhnCheckDigit(body);
    } else {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789";
      s = prefix + Array.from({ length: 10 }, () => chars[randInt(0, chars.length - 1)]).join("");
    }
    if (!usedSerials.has(s)) {
      usedSerials.add(s);
      return s;
    }
  }
}

function cartesian<T>(lists: T[][]): T[][] {
  return lists.reduce<T[][]>((acc, list) => acc.flatMap((combo) => list.map((item) => [...combo, item])), [[]]);
}

function pickStock() {
  const r = rand();
  if (r < 0.1) return 0; // hết hàng
  if (r < 0.25) return randInt(1, 5); // sắp hết
  return randInt(6, 30);
}

async function wipe(db: DbClient) {
  // Thứ tự: bảng con trước, bảng cha sau
  const order = [
    "auditLog", "notification", "contactMessage", "page", "setting", "idempotencyKey", "rateLimit",
    "question", "review", "installmentRequest", "banner", "comboItem", "combo", "flashSaleItem", "flashSale",
    "warrantyTicketHistory", "warrantyTicket", "warranty",
    "returnItem", "refund", "voucherUsage", "payment", "orderStatusHistory", "orderItemSerial", "orderItem",
    "order", "returnRequest", "voucher",
    "cartItem", "cart", "wishlist",
    "stockMovement", "serialNumber", "stockReceiptItem", "stockReceipt", "supplier",
    "variantOptionValue", "productVariant", "productOptionValue", "productOption", "productSpecValue",
    "productImage", "product", "specDefinition", "specGroup", "category", "brand",
    "address", "passwordResetToken", "emailVerificationToken", "account", "user",
  ] as const;
  for (const model of order) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await (db as any)[model].deleteMany();
  }
}

async function main() {
  console.time("seed");
  // Giữ journal_mode mặc định (DELETE). Không bật WAL: prisma migrate reset chỉ xóa file .db,
  // để lại file -wal/-shm → lần reset sau báo "database disk image is malformed".
  await db.$queryRawUnsafe("PRAGMA journal_mode = DELETE");
  await wipe(db);

  // ── Cài đặt, trang tĩnh ──
  await db.setting.createMany({
    data: Object.entries(DEFAULT_SETTINGS).map(([key, value]) => ({ key, value: JSON.stringify(value) })),
  });
  await db.page.createMany({ data: PAGES });

  // ── Người dùng ──
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12);
  const users: Record<string, string> = {};
  for (const u of USERS) {
    const created = await db.user.create({
      data: { ...u, status: u.status ?? "ACTIVE", passwordHash, emailVerifiedAt: new Date() },
    });
    users[u.email] = created.id;
  }
  await db.address.createMany({
    data: [
      { userId: users["khachhang@shopnow.local"], fullName: "Nguyễn Văn An", phone: "0912345678", provinceCode: "01", provinceName: "Thành phố Hà Nội", wardCode: "00004", wardName: "Phường Ba Đình", street: "12 Phố Điện Biên Phủ", isDefault: true },
      { userId: users["khachhang@shopnow.local"], fullName: "Nguyễn Văn An (công ty)", phone: "0912345678", provinceCode: "79", provinceName: "Thành phố Hồ Chí Minh", wardCode: "26740", wardName: "Phường Sài Gòn", street: "45 Lê Lợi" },
    ],
  });

  // ── Thương hiệu ──
  const brandIds: Record<string, string> = {};
  const brandCodes: Record<string, string> = {};
  for (const b of BRANDS) {
    const created = await db.brand.create({ data: { name: b.name, slug: slugify(b.name) } });
    brandIds[b.name] = created.id;
    brandCodes[b.name] = b.code;
  }

  // ── Danh mục + bộ thông số ──
  const rootIds = {} as Record<CategoryKey, string>;
  const subIds: Record<string, string> = {};
  const specsByCategory = {} as Record<CategoryKey, Map<string, { id: string; def: SpecSeed }>>;

  for (const [i, cat] of CATEGORIES.entries()) {
    const root = await db.category.create({
      data: { name: cat.name, slug: cat.slug, icon: cat.icon, imageUrl: cat.placeholder, sortOrder: i },
    });
    rootIds[cat.key] = root.id;

    for (const [j, child] of cat.children.entries()) {
      const sub = await db.category.create({ data: { ...child, parentId: root.id, sortOrder: j } });
      subIds[child.slug] = sub.id;
    }

    const specMap = new Map<string, { id: string; def: SpecSeed }>();
    for (const [g, group] of cat.specGroups.entries()) {
      const createdGroup = await db.specGroup.create({ data: { categoryId: root.id, name: group.name, sortOrder: g } });
      for (const [s, spec] of group.specs.entries()) {
        const created = await db.specDefinition.create({
          data: {
            groupId: createdGroup.id,
            key: spec.key,
            label: spec.label,
            type: spec.type,
            unit: spec.unit,
            options: spec.options ? JSON.stringify(spec.options) : null,
            filterable: spec.filterable ?? false,
            comparable: spec.comparable ?? true,
            sortOrder: s,
          },
        });
        specMap.set(spec.key, { id: created.id, def: spec });
      }
    }
    specsByCategory[cat.key] = specMap;
  }

  // ── Nhà cung cấp + phiếu nhập kho đầu kỳ ──
  const supplier = await db.supplier.create({
    data: { name: "Công ty Phân phối Công nghệ Mẫu", phone: "02400000000", note: "Dữ liệu mẫu" },
  });
  const receipt = await db.stockReceipt.create({
    data: {
      code: "PN-SEED-0001",
      type: "IMPORT",
      status: "CONFIRMED",
      supplierId: supplier.id,
      note: "Tồn kho đầu kỳ (dữ liệu mẫu)",
      createdById: users["warehouse@shopnow.local"],
      confirmedAt: new Date(),
    },
  });

  // ── Sản phẩm ──
  let variantCount = 0;
  let serialCount = 0;
  const now = Date.now();

  for (const [idx, p] of PRODUCTS.entries()) {
    const result = await createProduct(p, idx);
    variantCount += result.variants;
    serialCount += result.serials;
  }

  async function createProduct(p: ProductSeed, idx: number) {
    const catDef = CATEGORIES.find((c) => c.key === p.category)!;
    const categoryId = p.sub ? subIds[p.sub] : rootIds[p.category];
    if (!categoryId) throw new Error(`[${p.name}] Không tìm thấy danh mục con "${p.sub}"`);
    const brandId = brandIds[p.brand];
    if (!brandId) throw new Error(`[${p.name}] Không tìm thấy thương hiệu "${p.brand}"`);

    const trackSerial = p.trackSerial ?? true;
    const warrantyMonths = p.warrantyMonths ?? 12;
    const slug = slugify(p.name);
    const skuBase = `${brandCodes[p.brand]}${String(idx + 1).padStart(3, "0")}`;

    // Tổ hợp biến thể
    const options = p.options ?? [];
    const combos: OptionValueSeed[][] = options.length ? cartesian(options.map((o) => o.values)) : [[]];
    const variantsData = combos.map((combo, i) => {
      const price = p.price + combo.reduce((s, val) => s + (val.priceDelta ?? 0), 0);
      const compareAtPrice = p.markupPct ? roundPrice(price * (1 + p.markupPct / 100)) : null;
      const codes = combo.map((val) => slugify(val.value).replace(/-/g, "").toUpperCase().slice(0, 8));
      return {
        combo,
        sku: [skuBase, ...codes].join("-"),
        name: combo.length ? combo.map((val) => val.value).join(" / ") : "Mặc định",
        price,
        compareAtPrice,
        costPrice: Math.round((price * 0.85) / 1000) * 1000,
        stock: pickStock(),
        isDefault: i === 0,
      };
    });

    const activePrices = variantsData.map((v) => v.price);
    const product = await db.product.create({
      data: {
        name: p.name,
        slug,
        categoryId,
        brandId,
        shortDescription: p.short,
        description: `<p>${p.short}</p>\n<p>${p.name} chính hãng ${p.brand}, bảo hành ${warrantyMonths} tháng tại ShopNow. Đổi trả trong 7 ngày nếu có lỗi do nhà sản xuất.</p>`,
        keywords: p.keywords,
        searchText: buildSearchText([p.name, p.brand, catDef.name, p.keywords, ...variantsData.map((v) => v.sku)]),
        status: p.status ?? "ACTIVE",
        tags: JSON.stringify(p.tags ?? []),
        warrantyMonths,
        trackSerial,
        minPrice: Math.min(...activePrices),
        maxPrice: Math.max(...activePrices),
        isFeatured: p.featured ?? false,
        ratingAvg: Math.round((4 + rand()) * 10) / 10,
        ratingCount: randInt(0, 200),
        soldCount: randInt(0, 1500),
        // Lệch thời gian tạo để "Hàng mới" có thứ tự
        createdAt: new Date(now - (PRODUCTS.length - idx) * 3_600_000),
        images: {
          create: [{ url: catDef.placeholder, alt: p.name, isPrimary: true, sortOrder: 0 }],
        },
      },
    });

    // Trục biến thể và giá trị
    const valueIds = new Map<OptionValueSeed, string>();
    for (const [oi, opt] of options.entries()) {
      const option = await db.productOption.create({ data: { productId: product.id, name: opt.name, sortOrder: oi } });
      for (const [vi, val] of opt.values.entries()) {
        const created = await db.productOptionValue.create({
          data: { optionId: option.id, value: val.value, colorHex: val.colorHex, sortOrder: vi },
        });
        valueIds.set(val, created.id);
      }
    }

    // Thông số
    const specMap = specsByCategory[p.category];
    for (const [key, value] of Object.entries(p.specs)) {
      const spec = specMap.get(key);
      if (!spec) throw new Error(`[${p.name}] Thông số "${key}" không có trong danh mục ${catDef.name}`);
      const { type, options: allowed } = spec.def;
      if (type === "SELECT" && !allowed?.includes(String(value))) {
        throw new Error(`[${p.name}] "${value}" không thuộc danh sách lựa chọn của "${key}"`);
      }
      if (type === "NUMBER" && typeof value !== "number") throw new Error(`[${p.name}] "${key}" phải là số`);
      if (type === "BOOLEAN" && typeof value !== "boolean") throw new Error(`[${p.name}] "${key}" phải là true/false`);
      await db.productSpecValue.create({
        data: {
          productId: product.id,
          specId: spec.id,
          valueNumber: type === "NUMBER" ? (value as number) : null,
          valueText: type === "NUMBER" ? null : String(value),
        },
      });
    }

    // Biến thể + nhập kho đầu kỳ
    let serials = 0;
    for (const vd of variantsData) {
      const variant = await db.productVariant.create({
        data: {
          productId: product.id,
          sku: vd.sku,
          name: vd.name,
          price: vd.price,
          compareAtPrice: vd.compareAtPrice,
          costPrice: vd.costPrice,
          stock: vd.stock,
          isDefault: vd.isDefault,
          optionValues: { create: vd.combo.map((val) => ({ optionValueId: valueIds.get(val)! })) },
        },
      });
      if (vd.stock === 0) continue;

      await db.stockReceiptItem.create({
        data: { receiptId: receipt.id, variantId: variant.id, quantity: vd.stock, unitCost: vd.costPrice },
      });
      await db.stockMovement.create({
        data: {
          variantId: variant.id,
          type: "IMPORT",
          quantity: vd.stock,
          stockAfter: vd.stock,
          refType: "RECEIPT",
          refId: receipt.id,
          createdById: users["warehouse@shopnow.local"],
        },
      });
      if (trackSerial) {
        const kind = p.category === "phone" ? "imei" : "sn";
        await db.serialNumber.createMany({
          data: Array.from({ length: vd.stock }, () => ({
            serial: makeSerial(kind, brandCodes[p.brand].slice(0, 2)),
            variantId: variant.id,
            receiptId: receipt.id,
          })),
        });
        serials += vd.stock;
      }
    }
    return { variants: variantsData.length, serials };
  }

  // ── Voucher mẫu (GĐ4) ──
  const dayMs = 86_400_000;
  const vStart = new Date(Date.now() - dayMs);
  const vEnd = new Date(Date.now() + 90 * dayMs);
  await db.voucher.createMany({
    data: [
      { code: "TECH5", description: "Giảm 5% tối đa 500.000đ cho đơn từ 2 triệu", type: "PERCENT", value: 5, maxDiscount: 500_000, minOrderValue: 2_000_000, usageLimit: 1000, perUserLimit: 3, startsAt: vStart, endsAt: vEnd },
      { code: "GIAM200K", description: "Giảm 200.000đ cho đơn từ 5 triệu", type: "FIXED", value: 200_000, minOrderValue: 5_000_000, usageLimit: 200, perUserLimit: 1, startsAt: vStart, endsAt: vEnd },
      { code: "FREESHIP", description: "Miễn phí vận chuyển", type: "FREESHIP", value: 0, minOrderValue: 0, perUserLimit: 5, startsAt: vStart, endsAt: vEnd },
    ],
  });
  // ── Flash sale, combo, đặt trước (GĐ5) ──
  const byName = async (name: string) => db.product.findFirstOrThrow({ where: { name }, include: { variants: { orderBy: { price: "asc" } } } });
  const flashTargets = await Promise.all(["Samsung Galaxy A56 5G", "Xiaomi Redmi Note 14 Pro", "AirPods 4 có chống ồn", "Sạc dự phòng Anker 10000mAh 22.5W"].map(byName));
  await db.flashSale.create({
    data: {
      name: "Flash Sale cuối tuần",
      startsAt: new Date(Date.now() - 3_600_000),
      endsAt: new Date(Date.now() + 3 * dayMs),
      items: { create: flashTargets.map((p) => ({ variantId: p.variants[0].id, salePrice: Math.round((p.variants[0].price * 0.85) / 10_000) * 10_000, quota: 20 })) },
    },
  });
  const iphone = await byName("iPhone 16");
  const [case16, charger20] = await Promise.all([byName("Ốp lưng iPhone 16 MagSafe trong suốt"), byName("Củ sạc Apple USB-C 20W")]);
  await db.combo.create({
    data: { name: "Mua iPhone 16 kèm phụ kiện", mainProductId: iphone.id, items: { create: [{ productId: case16.id, discountAmount: 100_000 }, { productId: charger20.id, discountAmount: 150_000 }] } },
  });
  const fold = await byName("Samsung Galaxy Z Fold7");
  await db.product.update({ where: { id: fold.id }, data: { preorder: true, preorderEta: new Date(Date.now() + 14 * dayMs), preorderDepositType: "PERCENT", preorderDepositValue: 20 } });

  console.log(`✔ ${USERS.length} người dùng (mật khẩu: ${SEED_PASSWORD})`);
  console.log(`✔ ${BRANDS.length} thương hiệu, ${CATEGORIES.length} danh mục gốc`);
  console.log(`✔ ${PRODUCTS.length} sản phẩm, ${variantCount} biến thể, ${serialCount} serial/IMEI`);
  console.log(`✔ ${PAGES.length} trang tĩnh, cài đặt mặc định, 3 voucher (TECH5, GIAM200K, FREESHIP), 1 flash sale, 1 combo, 1 sản phẩm đặt trước (Galaxy Z Fold7)`);
  console.timeEnd("seed");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
