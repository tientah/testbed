import { readUpload } from "@/server/storage";

const TYPES: Record<string, string> = { webp: "image/webp", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };

/** Phục vụ ảnh đã upload (tên file ngẫu nhiên, không đổi nội dung → cache lâu) */
export async function GET(_req: Request, { params }: RouteContext<"/uploads/[...path]">) {
  const { path } = await params;
  const type = TYPES[path.at(-1)?.split(".").pop()?.toLowerCase() ?? ""];
  const data = type ? await readUpload(path) : null;
  if (!data) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
