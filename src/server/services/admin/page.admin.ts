/** Trang tĩnh (AD-72) và tin nhắn liên hệ (AD-73) */
import "server-only";
import { AppError } from "@/lib/errors";
import type { PageInput } from "@/lib/validators/content";
import { audit, type Actor } from "@/server/audit";
import { db } from "@/server/db";
import { queueMail } from "@/server/mailer";
import { simpleMail } from "@/server/mail-templates";
import { sanitizeRichText } from "@/server/sanitize";
import { getSetting } from "@/server/services/settings.service";

export const listPages = () => db.page.findMany({ orderBy: { slug: "asc" }, select: { id: true, slug: true, title: true, isPublished: true, updatedAt: true } });
export const getPage = (id: string) => db.page.findUnique({ where: { id } });

export async function savePage(id: string | null, input: PageInput, actor: Actor) {
  const dup = await db.page.findFirst({ where: { slug: input.slug, ...(id ? { id: { not: id } } : {}) }, select: { id: true } });
  if (dup) throw new AppError("CONFLICT", "Slug đã được dùng", { field: "slug" });
  const data = { ...input, content: sanitizeRichText(input.content), metaTitle: input.metaTitle || null, metaDescription: input.metaDescription || null };
  return db.$transaction(async (tx) => {
    const before = id ? await tx.page.findUnique({ where: { id }, select: { slug: true, title: true, isPublished: true } }) : null;
    if (id && !before) throw new AppError("NOT_FOUND", "Không tìm thấy trang");
    const p = id ? await tx.page.update({ where: { id }, data }) : await tx.page.create({ data });
    await audit(tx, actor, id ? "page.update" : "page.create", "Page", p.id, { before, after: { slug: p.slug, title: p.title, isPublished: p.isPublished } });
    return { id: p.id };
  });
}

export async function deletePage(id: string, actor: Actor) {
  await db.$transaction(async (tx) => {
    const p = await tx.page.findUnique({ where: { id } });
    if (!p) throw new AppError("NOT_FOUND", "Không tìm thấy trang");
    await tx.page.delete({ where: { id } });
    await audit(tx, actor, "page.delete", "Page", id, { before: { slug: p.slug, title: p.title } });
  });
}

// ── Liên hệ ──

export async function createContact(input: { name: string; email: string; phone?: string; subject: string; message: string }) {
  const m = await db.contactMessage.create({ data: { name: input.name, email: input.email, phone: input.phone || null, subject: input.subject, message: input.message }, select: { id: true } });
  const shop = await getSetting("shop");
  if (shop.email) queueMail(simpleMail(shop.email, `[Liên hệ] ${input.subject}`, [`Từ: ${input.name} <${input.email}> ${input.phone ?? ""}`, input.message], { label: "Mở trong trang quản trị", path: "/admin/lien-he" }));
  return m;
}

export async function listContacts(q: { status?: string; q?: string; page?: number }) {
  const pageSize = 20;
  const page = Math.max(1, q.page ?? 1);
  const where = { ...(q.status ? { status: q.status } : {}), ...(q.q ? { OR: [{ email: { contains: q.q } }, { name: { contains: q.q } }, { subject: { contains: q.q } }] } : {}) };
  const [total, items] = await Promise.all([db.contactMessage.count({ where }), db.contactMessage.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize })]);
  return { items, total, page, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
}

export async function setContactStatus(id: string, status: string, actor: Actor) {
  await db.$transaction(async (tx) => {
    const m = await tx.contactMessage.findUnique({ where: { id } });
    if (!m) throw new AppError("NOT_FOUND", "Không tìm thấy tin nhắn");
    await tx.contactMessage.update({ where: { id }, data: { status } });
    await audit(tx, actor, "contact.status", "ContactMessage", id, { before: { status: m.status }, after: { status } });
  });
}
