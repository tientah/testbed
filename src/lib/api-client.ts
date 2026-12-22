/** Gọi API từ client: trả `data`, hoặc ném ApiError với code/message/details từ server. */
export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export async function api<T>(url: string, init?: Omit<RequestInit, "body"> & { body?: unknown }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });
  const json = (await res.json().catch(() => null)) as { data?: T; error?: { code: string; message: string; details?: unknown } } | null;
  if (!res.ok || !json || json.error) {
    throw new ApiError(
      json?.error?.code ?? "INTERNAL_ERROR",
      json?.error?.message ?? "Đã có lỗi xảy ra, vui lòng thử lại",
      res.status,
      json?.error?.details,
    );
  }
  return json.data as T;
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Đã có lỗi xảy ra, vui lòng thử lại");
