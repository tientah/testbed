import type { MetadataRoute } from "next";
import { env } from "@/env";

export default function robots(): MetadataRoute.Robots {
  const base = env.APP_URL.replace(/\/$/, "");
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/tai-khoan", "/gio-hang", "/thanh-toan", "/dat-hang-thanh-cong", "/in", "/so-sanh", "/tim-kiem"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
