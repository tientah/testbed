import Link from "next/link";
import { Logo } from "@/components/common/Logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <Logo />
      <p className="text-6xl font-bold text-primary">404</p>
      <h1 className="text-xl font-semibold">Không tìm thấy trang</h1>
      <p className="max-w-md text-muted-foreground">
        Trang bạn tìm không tồn tại hoặc đang được xây dựng.
      </p>
      <Button asChild size="lg">
        <Link href="/">Về trang chủ</Link>
      </Button>
    </main>
  );
}
