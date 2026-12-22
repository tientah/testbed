# 06 — Kiến trúc và quy ước code

## 1. Kiến trúc tổng thể

```mermaid
flowchart LR
    subgraph Client[Trình duyệt]
        SF[Storefront]
        AD[Admin]
    end

    subgraph Next[Next.js app]
        RSC[Server Components<br/>trang hiển thị]
        API[Route Handlers<br/>/api/**]
        MW[Middleware<br/>chặn /admin, cookie giỏ]
        SVC[Services<br/>logic nghiệp vụ]
        LIB[Lib thuần<br/>pricing, state machine, slug]
        REPO[Prisma Client]
    end

    DB[(SQLite<br/>dev.db)]
    FS[[public/uploads]]
    MAIL[SMTP<br/>Mailpit khi dev]
    PAY[VNPay / MoMo<br/>sandbox]

    SF --> MW --> RSC
    AD --> MW
    SF -- fetch --> API
    AD -- fetch --> API
    RSC --> SVC
    API --> SVC
    SVC --> LIB
    SVC --> REPO --> DB
    SVC --> FS
    SVC --> MAIL
    SVC <--> PAY
```

### Các tầng

| Tầng | Trách nhiệm | Không được làm |
|---|---|---|
| **app/** (trang, layout, route handler) | Định tuyến, render, đọc request, gọi service, trả response | Chứa logic nghiệp vụ, gọi Prisma trực tiếp |
| **server/services/** | Logic nghiệp vụ, transaction, kiểm tra quyền chi tiết, gửi email | Biết về `Request`/`Response` |
| **lib/** (thuần) | Hàm thuần: tính tiền, máy trạng thái, định dạng, chuẩn hóa chuỗi | Gọi database, gọi mạng |
| **server/db.ts** | Một instance Prisma Client dùng chung | |
| **components/** | UI | Gọi Prisma, import code từ `server/` |

Quy tắc import: `components` → `lib`; `app` → `server`, `components`, `lib`; `server` → `lib`. Có rule ESLint (`no-restricted-imports`) chặn client component import `server/`, và file trong `server/` có dòng `import 'server-only'`.

## 2. Cấu trúc thư mục

```
shopnow/
├── docs/                          # Tài liệu (thư mục này)
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   ├── seed.ts                    # Gọi các file seed bên dưới
│   ├── seed/                      # Dữ liệu mẫu: danh mục, thông số, sản phẩm, user…
│   └── dev.db                     # (gitignore)
├── public/
│   └── uploads/                   # Ảnh upload (gitignore, trừ .gitkeep)
├── data/
│   └── vn-units.json              # Tỉnh/thành, phường/xã
├── scripts/                       # Script tiện ích (dọn giỏ cũ, chuyển DB…)
├── src/
│   ├── app/
│   │   ├── (shop)/                # Storefront — layout có header/footer
│   │   │   ├── page.tsx                      # Trang chủ
│   │   │   ├── danh-muc/[slug]/page.tsx
│   │   │   ├── thuong-hieu/[slug]/page.tsx
│   │   │   ├── san-pham/[slug]/page.tsx
│   │   │   ├── tim-kiem/page.tsx
│   │   │   ├── so-sanh/page.tsx
│   │   │   ├── gio-hang/page.tsx
│   │   │   ├── thanh-toan/page.tsx
│   │   │   ├── thanh-toan/ket-qua/page.tsx
│   │   │   ├── dat-hang-thanh-cong/[code]/page.tsx
│   │   │   ├── tra-cuu-don-hang/page.tsx
│   │   │   ├── bao-hanh/page.tsx
│   │   │   ├── tra-gop/page.tsx
│   │   │   ├── trang/[slug]/page.tsx          # Trang tĩnh
│   │   │   ├── lien-he/page.tsx
│   │   │   └── tai-khoan/                     # Cần đăng nhập
│   │   │       ├── page.tsx                   # Hồ sơ
│   │   │       ├── dia-chi/  don-hang/  don-hang/[code]/
│   │   │       ├── yeu-thich/  doi-tra/  bao-hanh/  thong-bao/
│   │   ├── (auth)/                # Layout tối giản
│   │   │   ├── dang-nhap/  dang-ky/  quen-mat-khau/  dat-lai-mat-khau/  xac-thuc-email/
│   │   ├── admin/                 # Layout có sidebar
│   │   │   ├── page.tsx           # Dashboard
│   │   │   ├── san-pham/  danh-muc/  thuong-hieu/  thong-so/
│   │   │   ├── kho/  phieu-nhap/  serial/
│   │   │   ├── don-hang/  doi-tra/  bao-hanh/
│   │   │   ├── khach-hang/
│   │   │   ├── banner/  voucher/  flash-sale/  combo/  tra-gop/
│   │   │   ├── danh-gia/  hoi-dap/  trang/  lien-he/
│   │   │   ├── bao-cao/  cai-dat/  nhan-vien/  nhat-ky/
│   │   ├── api/                   # Route handlers (xem 05-api.md)
│   │   ├── sitemap.ts
│   │   ├── robots.ts
│   │   └── layout.tsx
│   ├── components/
│   │   ├── ui/                    # shadcn/ui
│   │   ├── shop/                  # ProductCard, VariantPicker, CompareBar, CartDrawer…
│   │   ├── admin/                 # DataTable, StatusBadge, ImageUploader, SpecForm…
│   │   └── common/                # Price, Pagination, RichText, Breadcrumb…
│   ├── server/
│   │   ├── db.ts
│   │   ├── auth/                  # Cấu hình Auth.js, requireUser(), requirePermission()
│   │   ├── services/              # product.service.ts, cart.service.ts, order.service.ts, …
│   │   ├── payments/              # vnpay.ts, momo.ts (cùng interface PaymentProvider)
│   │   ├── mail/                  # mailer.ts + templates/ (React Email)
│   │   ├── storage/               # Interface Storage + LocalStorage (sau này S3Storage)
│   │   ├── jobs/                  # expire-orders.ts, cleanup-carts.ts
│   │   └── http.ts                # Hàm bọc route handler: bắt lỗi, trả JSON chuẩn
│   ├── lib/
│   │   ├── pricing.ts             # Tính tiền (thuần)
│   │   ├── order-state.ts         # Máy trạng thái đơn, đổi trả, bảo hành
│   │   ├── constants.ts           # Hằng số trạng thái
│   │   ├── validators/            # Zod schema dùng chung client/server
│   │   ├── text.ts                # removeVietnameseTones(), slugify()
│   │   ├── format.ts              # formatVND(), formatDate()
│   │   └── errors.ts              # AppError và mã lỗi
│   ├── hooks/                     # useCart, useCompare, useDebounce…
│   └── proxy.ts                   # Next.js 16: "middleware" đã đổi tên thành "proxy"
├── tests/
│   ├── unit/                      # Vitest: pricing, order-state, text…
│   ├── integration/               # Vitest + SQLite test DB: services
│   └── e2e/                       # Playwright
├── .env.example
├── package.json
└── README.md
```

> URL storefront dùng **tiếng Việt không dấu** (`/san-pham`, `/gio-hang`) để thân thiện với SEO và người dùng. API và code dùng tiếng Anh.

## 3. Các thành phần quan trọng

### 3.1. Xử lý lỗi thống nhất

```ts
// lib/errors.ts
export class AppError extends Error {
  constructor(public code: ErrorCode, message: string, public status = 400, public details?: unknown) {
    super(message);
  }
}

// server/http.ts — bọc mọi route handler
export const handler = (fn) => async (req, ctx) => {
  try {
    return Response.json({ data: await fn(req, ctx) });
  } catch (e) {
    if (e instanceof AppError) return Response.json({ error: { code: e.code, message: e.message, details: e.details } }, { status: e.status });
    if (e instanceof ZodError) return Response.json({ error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ', details: e.flatten() } }, { status: 400 });
    logger.error(e);
    return Response.json({ error: { code: 'INTERNAL_ERROR', message: 'Đã có lỗi xảy ra' } }, { status: 500 });
  }
};
```

### 3.2. Phân quyền

```ts
// lib/permissions.ts (thuần) + server/auth/session.ts
const ROLE_PERMISSIONS: Record<Role, Permission[]> = { SUPER_ADMIN: [...], MANAGER: [...], ... };

export async function requirePermission(p: Permission) {
  const user = await requireUser();          // 401 nếu chưa đăng nhập
  if (!ROLE_PERMISSIONS[user.role].includes(p)) throw new AppError('FORBIDDEN', '...', 403);
  return user;
}
```

- `proxy.ts` chặn sớm `/admin/**` với khách hàng (chỉ để UX tốt hơn).
- **Mỗi route handler và mỗi service ghi dữ liệu đều tự kiểm tra quyền**. Không dựa vào proxy.
- Giao diện admin ẩn menu và nút theo quyền, nhưng đó chỉ là hiển thị, không thay cho kiểm tra ở server.

### 3.3. Máy trạng thái

```ts
// lib/order-state.ts
const TRANSITIONS: Record<OrderStatus, { to: OrderStatus; permission: Permission | 'CUSTOMER' }[]> = {
  PENDING:   [{ to: 'CONFIRMED', permission: 'order:manage' }, { to: 'CANCELLED', permission: 'order:manage' }, { to: 'CANCELLED', permission: 'CUSTOMER' }],
  CONFIRMED: [{ to: 'SHIPPING', permission: 'order:ship' }, ...],
  ...
};
export function canTransition(from, to, actor): boolean { ... }
export function nextStatuses(from, actor): OrderStatus[] { ... }  // UI dùng để hiện nút
```

Đổi trả và phiếu bảo hành dùng cùng cách làm.

### 3.4. Thanh toán

```ts
interface PaymentProvider {
  createPaymentUrl(order: Order, payment: Payment, returnUrl: string): Promise<string>;
  verifyIpn(params: Record<string, string>): { valid: boolean; orderCode: string; amount: number; success: boolean; txnId: string; raw: unknown };
}
```
`VnpayProvider` và `MomoProvider` hiện thực interface này. `payment.service.ts` không phụ thuộc vào cổng cụ thể nào.

### 3.5. Lưu file

```ts
interface Storage {
  put(file: Buffer, opts: { folder: string; ext: string }): Promise<{ url: string; key: string }>;
  delete(key: string): Promise<void>;
}
```
- Dùng `LocalStorage` ghi vào `public/uploads/<folder>/<yyyy>/<mm>/<uuid>.webp`.
- Xử lý ảnh bằng `sharp`: kiểm tra định dạng thật, resize về tối đa 1600px, chuyển sang webp, xóa metadata EXIF.

### 3.6. Email

- `mailer.send(template, to, data)`, template viết bằng React Email.
- Khi dev: gửi tới Mailpit (`localhost:1025`, xem thư ở `localhost:8025`). Không có SMTP thì log nội dung email ra console.
- Gửi email **sau khi transaction commit**. Gửi lỗi thì chỉ log, không làm hỏng thao tác chính.

### 3.7. Job định kỳ

| Job | Chu kỳ | Việc |
|---|---|---|
| `expire-orders` | 10 phút | Hủy đơn online quá hạn thanh toán |
| `cleanup-carts` | 1 ngày | Xóa giỏ khách vãng lai không hoạt động > 30 ngày |
| `cleanup-tokens` | 1 ngày | Xóa idempotency key, token, rate limit đã hết hạn |

Mỗi job là một hàm trong `server/jobs/`, gọi được qua `POST /api/cron/<job>` (header `x-cron-secret`) hoặc `npm run job <tên>`. Khi dev có thể bật `node-cron` trong process riêng bằng `npm run jobs`.

## 4. Quản lý trạng thái phía client

| Loại dữ liệu | Cách làm |
|---|---|
| Dữ liệu trang (sản phẩm, danh mục) | Server Components, cache bằng `revalidateTag` khi admin sửa |
| Giỏ hàng, mini-cart | React context `CartProvider` (số trên icon, mở drawer); trang giỏ/checkout gọi `/api/cart*` và hiển thị kết quả server trả về (giá luôn tính ở server) |
| Danh sách so sánh | `localStorage` + Zustand |
| Bộ lọc, phân trang | Query string trên URL |
| Form | React Hook Form + Zod |
| Bảng admin | TanStack Table + TanStack Query, phân trang ở server |

## 4b. Ghi chú theo phiên bản thư viện (cập nhật khi code GĐ1)

| Thư viện | Phiên bản | Lưu ý |
|---|---|---|
| Next.js | 16.5 | `middleware.ts` → `proxy.ts`. Bật **Cache Components** (`cacheComponents: true`): dữ liệu dùng chung (danh mục, cài đặt) dùng `"use cache"` + `cacheTag()`; phần đọc cookie/phiên phải nằm trong `<Suspense>`. Admin sửa dữ liệu thì gọi `revalidateTag(tag, "max")` |
| Prisma | 7.10 | Cấu hình ở `prisma.config.ts`. Client sinh ra ở `src/generated/prisma`, kết nối SQLite qua driver adapter `@prisma/adapter-better-sqlite3`. App import `db` từ `@/server/db`; seed và test dùng `createPrismaClient()` trong `@/server/db/client` (không có `server-only`) |
| Auth.js | 5.0 beta | Phiên JWT. `auth.config.ts` không import DB để proxy dùng được |
| Zod | 4 | `z.email()`, `z.url()`, `z.flattenError()` |
| shadcn/ui | radix-nova | Component ở `src/components/ui` |

Component có lấy dữ liệu từ server (Header, Footer, UserMenu) nằm trong `src/app/(shop)/_components/`. ESLint chặn `src/components` và `src/lib` import `@/server/*`.

## 5. Biến môi trường

```bash
# .env.example
DATABASE_URL="file:./dev.db"

AUTH_SECRET=""                     # openssl rand -base64 32
AUTH_URL="http://localhost:3000"
AUTH_GOOGLE_ID=""
AUTH_GOOGLE_SECRET=""

APP_URL="http://localhost:3000"

SMTP_HOST="localhost"
SMTP_PORT="1025"
SMTP_USER=""
SMTP_PASS=""
MAIL_FROM="ShopNow <no-reply@shopnow.local>"

VNPAY_TMN_CODE=""
VNPAY_HASH_SECRET=""
VNPAY_URL="https://sandbox.vnpayment.vn/paymentv2/vpcpay.html"

MOMO_PARTNER_CODE=""
MOMO_ACCESS_KEY=""
MOMO_SECRET_KEY=""
MOMO_ENDPOINT="https://test-payment.momo.vn/v2/gateway/api/create"

CRON_SECRET=""
```

Biến môi trường được validate bằng Zod khi khởi động (`src/env.ts`). Thiếu biến bắt buộc thì app báo lỗi rõ ràng và dừng. Các biến VNPay, MoMo, Google, SMTP là **tùy chọn**: thiếu thì tính năng tương ứng tự tắt.

## 6. Lệnh npm

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy dev server |
| `npm run build` / `npm start` | Build và chạy production |
| `npm run db:migrate` | `prisma migrate dev` |
| `npm run db:seed` | Nạp dữ liệu mẫu |
| `npm run db:reset` | Xóa DB, migrate lại, seed lại |
| `npm run db:studio` | Mở Prisma Studio |
| `npm run lint` / `npm run typecheck` | |
| `npm test` | Unit + integration (Vitest) |
| `npm run test:e2e` | Playwright |
| `npm run jobs` | Chạy các job định kỳ (dev) |

**Chạy lần đầu:**
```bash
cp .env.example .env
npm install
npm run db:reset
npm run dev
```

## 7. Quy ước code

- **TypeScript strict**, không dùng `any` (ngoại trừ có comment giải thích).
- **Đặt tên:** file `kebab-case.ts`, component `PascalCase.tsx`, service `xxx.service.ts`, hàm `camelCase`, hằng số `UPPER_SNAKE_CASE`.
- **Ngôn ngữ:** code, tên biến, commit message bằng tiếng Anh. Nội dung hiển thị cho người dùng bằng tiếng Việt, gom trong `src/lib/messages.ts` để dễ sửa.
- **Validate:** mọi input từ bên ngoài (body, query, params, IPN, file import) phải qua Zod.
- **Transaction:** thao tác ghi nhiều bảng dùng `prisma.$transaction(async (tx) => ...)`. Service nhận `tx` làm tham số tùy chọn để ghép được trong transaction lớn hơn.
- **Không tin client:** giá, tồn kho, quyền, tổng tiền luôn tính lại ở server.
- **Không log dữ liệu nhạy cảm:** mật khẩu, token, khóa bí mật của cổng thanh toán.
- **Git:** nhánh `main` luôn chạy được. Mỗi tính năng một nhánh `feat/<mã-chức-năng>-<tên>` (vd `feat/FE-30-cart`). Commit theo Conventional Commits.

## 8. Kiểm thử

| Loại | Công cụ | Phạm vi bắt buộc |
|---|---|---|
| Unit | Vitest | `pricing.ts` (mọi loại voucher, flash sale, combo, phí ship, làm tròn), `order-state.ts`, `text.ts`, phân bổ giảm giá |
| Integration | Vitest + SQLite riêng (`test.db`, reset mỗi file test) | Checkout (đủ hàng, hết hàng, đặt đồng thời cùng biến thể cuối cùng, voucher hết lượt), hủy đơn hoàn kho, giao hàng gán serial, IPN (chữ ký sai, gọi trùng), đổi trả hoàn tiền, phân quyền |
| E2E | Playwright | Khách: tìm → lọc → xem → thêm giỏ → checkout COD → xem đơn. Admin: xác nhận → giao (chọn serial) → hoàn thành → tra bảo hành theo serial |

## 9. Định hướng khi lên production

| Hạng mục | Hiện tại | Production |
|---|---|---|
| Database | SQLite | PostgreSQL |
| Ảnh | `public/uploads` | S3 / Cloudinary + CDN |
| Rate limit, cache | Bảng `RateLimit` | Redis |
| Job | `node-cron` / gọi tay | Cron của nền tảng hosting hoặc queue (BullMQ) |
| Email | Mailpit | SES / Resend / SMTP thật |
| Thanh toán | Sandbox | Khóa thật, IPN qua HTTPS |
| Chạy app | `npm run dev` | Docker hoặc Vercel |
| Giám sát | Console log | Sentry + log có cấu trúc |
