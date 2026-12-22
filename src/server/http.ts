/**
 * Bọc route handler: bắt lỗi và trả JSON theo định dạng chuẩn (docs/05-api.md mục 1.1).
 *
 *   export const POST = handler(async (req) => {
 *     const body = await parseBody(req, schema);
 *     return service.doSomething(body);        // → { "data": ... }
 *   });
 */
import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ZodError, z } from "zod";
import { AppError, ERROR_STATUS, isAppError } from "@/lib/errors";

type RouteContext<P> = { params: Promise<P> };

export function handler<P = Record<string, string>>(
  fn: (req: Request, ctx: RouteContext<P>) => Promise<unknown>,
) {
  return async (req: Request, ctx: RouteContext<P>): Promise<Response> => {
    try {
      const result = await fn(req, ctx);
      if (result instanceof Response) return result;
      return Response.json({ data: result ?? null });
    } catch (e) {
      // Lỗi nội bộ của Next (prerender bị ngắt, notFound, redirect…) phải được ném tiếp
      unstable_rethrow(e);
      return errorResponse(e);
    }
  };
}

export function errorResponse(e: unknown): Response {
  if (isAppError(e)) {
    const headers: HeadersInit = {};
    if (e.code === "RATE_LIMITED" && typeof e.details === "object" && e.details && "retryAfter" in e.details) {
      headers["Retry-After"] = String((e.details as { retryAfter: number }).retryAfter);
    }
    return Response.json(
      { error: { code: e.code, message: e.message, details: e.details } },
      { status: e.status, headers },
    );
  }
  if (e instanceof ZodError) {
    return Response.json(
      { error: { code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ", details: z.flattenError(e) } },
      { status: ERROR_STATUS.VALIDATION_ERROR },
    );
  }
  console.error("[api] Lỗi không mong muốn:", e);
  return Response.json(
    { error: { code: "INTERNAL_ERROR", message: "Đã có lỗi xảy ra, vui lòng thử lại sau" } },
    { status: ERROR_STATUS.INTERNAL_ERROR },
  );
}

export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new AppError("VALIDATION_ERROR", "Body không phải JSON hợp lệ");
  }
  return schema.parse(json);
}

export function parseQuery<T extends z.ZodType>(req: Request, schema: T): z.infer<T> {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  return schema.parse(params);
}

/** Lấy IP client (sau reverse proxy) */
export function getClientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}
