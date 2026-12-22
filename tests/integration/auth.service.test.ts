import { beforeEach, describe, expect, it } from "vitest";
import { AppError } from "@/lib/errors";
import { AuthFailure, registerCustomer, verifyCredentials } from "@/server/services/auth.service";
import { db, resetDb } from "./helpers";

const input = { name: "Nguyễn Văn Test", email: "test@example.com", phone: "0912345678", password: "matkhau123" };

async function expectFailure(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toBeInstanceOf(AuthFailure);
  await p.catch((e: AuthFailure) => expect(e.code).toBe(code));
}

describe("registerCustomer", () => {
  beforeEach(resetDb);

  it("tạo khách hàng, mật khẩu được hash", async () => {
    const user = await registerCustomer(input);
    const row = await db.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(row.role).toBe("CUSTOMER");
    expect(row.passwordHash).toBeTruthy();
    expect(row.passwordHash).not.toContain(input.password);
  });

  it("báo CONFLICT khi email đã tồn tại", async () => {
    await registerCustomer(input);
    await expect(registerCustomer(input)).rejects.toMatchObject({ code: "CONFLICT" } satisfies Partial<AppError>);
  });
});

describe("verifyCredentials", () => {
  beforeEach(async () => {
    await resetDb();
    await registerCustomer(input);
  });

  it("đăng nhập đúng trả về thông tin user", async () => {
    const user = await verifyCredentials(input.email, input.password, "1.1.1.1");
    expect(user).toMatchObject({ email: input.email, role: "CUSTOMER", sessionVersion: 0 });
  });

  it("sai mật khẩu / email không tồn tại → invalid (không phân biệt)", async () => {
    await expectFailure(verifyCredentials(input.email, "sai-mat-khau1", "1.1.1.1"), "invalid");
    await expectFailure(verifyCredentials("khongco@example.com", "x", "1.1.1.1"), "invalid");
  });

  it("sai 5 lần → khóa 15 phút, kể cả khi sau đó nhập đúng", async () => {
    for (let i = 0; i < 4; i++) {
      await expectFailure(verifyCredentials(input.email, "sai-mat-khau1", `2.2.2.${i}`), "invalid");
    }
    await expectFailure(verifyCredentials(input.email, "sai-mat-khau1", "2.2.2.9"), "locked");
    await expectFailure(verifyCredentials(input.email, input.password, "3.3.3.3"), "locked");

    const row = await db.user.findUniqueOrThrow({ where: { email: input.email } });
    const minutes = (row.lockedUntil!.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(14);
    expect(minutes).toBeLessThanOrEqual(15);
  });

  it("đăng nhập đúng thì reset bộ đếm sai", async () => {
    await expectFailure(verifyCredentials(input.email, "sai-mat-khau1", "4.4.4.4"), "invalid");
    await verifyCredentials(input.email, input.password, "4.4.4.4");
    const row = await db.user.findUniqueOrThrow({ where: { email: input.email } });
    expect(row.failedLoginCount).toBe(0);
  });

  it("hết thời gian khóa thì đăng nhập lại được", async () => {
    await db.user.update({ where: { email: input.email }, data: { lockedUntil: new Date(Date.now() - 1000) } });
    await expect(verifyCredentials(input.email, input.password, "5.5.5.5")).resolves.toBeTruthy();
  });

  it("tài khoản bị chặn → blocked (chỉ khi nhập đúng mật khẩu)", async () => {
    await db.user.update({ where: { email: input.email }, data: { status: "BLOCKED" } });
    await expectFailure(verifyCredentials(input.email, "sai-mat-khau1", "6.6.6.6"), "invalid");
    await expectFailure(verifyCredentials(input.email, input.password, "6.6.6.6"), "blocked");
  });

  it("rate limit theo IP: 10 lần thất bại thì chặn IP đó, IP khác không ảnh hưởng", async () => {
    for (let i = 0; i < 10; i++) {
      await expectFailure(verifyCredentials(`khongco${i}@example.com`, "x", "7.7.7.7"), "invalid");
    }
    await expectFailure(verifyCredentials(input.email, input.password, "7.7.7.7"), "rate_limited");
    await expect(verifyCredentials(input.email, input.password, "8.8.8.8")).resolves.toBeTruthy();
  });

  it("đăng nhập thành công không bị tính vào rate limit", async () => {
    for (let i = 0; i < 15; i++) {
      await verifyCredentials(input.email, input.password, "9.9.9.9");
    }
    await expect(verifyCredentials(input.email, input.password, "9.9.9.9")).resolves.toBeTruthy();
  });
});
