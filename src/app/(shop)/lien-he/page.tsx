import type { Metadata } from "next";
import { Mail, MapPin, Phone } from "lucide-react";
import { ContactForm } from "@/components/shop/ContactForm";
import { getSetting } from "@/server/services/settings.service";

export const metadata: Metadata = { title: "Liên hệ", description: "Liên hệ ShopNow: hotline, email, địa chỉ cửa hàng và form gửi tin nhắn." };

export default async function ContactPage() {
  const shop = await getSetting("shop");
  return (
    <div className="container-page grid gap-6 py-8 lg:grid-cols-[1fr_2fr]">
      <section className="space-y-3">
        <h1 className="text-2xl font-bold">Liên hệ</h1>
        <p className="flex items-start gap-2"><MapPin className="mt-0.5 size-5 text-primary" aria-hidden /> {shop.address}</p>
        <p className="flex items-center gap-2"><Phone className="size-5 text-primary" aria-hidden /> <a href={`tel:${shop.hotline.replace(/\s/g, "")}`} className="hover:underline">{shop.hotline}</a></p>
        <p className="flex items-center gap-2"><Mail className="size-5 text-primary" aria-hidden /> <a href={`mailto:${shop.email}`} className="hover:underline">{shop.email}</a></p>
        <p className="text-sm text-muted-foreground">Giờ làm việc: 8:00 – 21:00 tất cả các ngày.</p>
      </section>
      <section className="rounded-xl border bg-card p-4 sm:p-6" aria-label="Gửi tin nhắn">
        <ContactForm />
      </section>
    </div>
  );
}
