import { Logo } from "@/components/common/Logo";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center bg-surface px-4 py-12">
      <Logo className="mb-6" />
      <div className="w-full max-w-md">{children}</div>
    </main>
  );
}
