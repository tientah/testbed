"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { safeCallbackUrl } from "@/lib/safe-redirect";
import { loginSchema, type LoginInput } from "@/lib/validators/auth";
import { FormField } from "./FormField";

const ERROR_MESSAGES: Record<string, string> = {
  invalid: "Email hoặc mật khẩu không đúng",
  locked: "Bạn đã nhập sai quá nhiều lần. Tài khoản tạm khóa đăng nhập 15 phút.",
  blocked: "Tài khoản đã bị khóa. Vui lòng liên hệ ShopNow để được hỗ trợ.",
  rate_limited: "Bạn thử đăng nhập quá nhiều lần, vui lòng thử lại sau ít phút.",
  google_unverified: "Email Google này trùng với tài khoản chưa xác thực email. Hãy đăng nhập bằng mật khẩu trước để liên kết.",
  google_blocked: "Tài khoản đã bị khóa. Vui lòng liên hệ ShopNow để được hỗ trợ.",
  AccessDenied: "Không thể đăng nhập bằng Google.",
};

export function LoginForm({ google = false }: { google?: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = safeCallbackUrl(searchParams.get("callbackUrl"));
  const urlError = searchParams.get("error");
  const [formError, setFormError] = useState<string | null>(urlError ? (ERROR_MESSAGES[urlError] ?? "Đăng nhập không thành công") : null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  async function onSubmit(values: LoginInput) {
    setFormError(null);
    const res = await signIn("credentials", { ...values, redirect: false });
    if (!res || res.error) {
      setFormError(ERROR_MESSAGES[res?.code ?? ""] ?? "Đăng nhập không thành công, vui lòng thử lại");
      return;
    }
    router.replace(callbackUrl);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {formError && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      )}
      <FormField id="email" label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
      <FormField
        id="password"
        label="Mật khẩu"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register("password")}
      />
      <div className="-mt-2 text-right text-sm">
        <Link href="/quen-mat-khau" className="text-primary hover:underline">Quên mật khẩu?</Link>
      </div>
      <Button type="submit" size="lg" className="h-10 w-full" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="animate-spin" />}
        Đăng nhập
      </Button>
      {google && (
        <Button type="button" variant="outline" size="lg" className="h-10 w-full" onClick={() => signIn("google", { redirectTo: callbackUrl })}>
          Đăng nhập bằng Google
        </Button>
      )}
      <p className="text-center text-sm text-muted-foreground">
        Chưa có tài khoản?{" "}
        <Link
          href={callbackUrl === "/" ? "/dang-ky" : `/dang-ky?callbackUrl=${encodeURIComponent(callbackUrl)}`}
          className="font-medium text-primary hover:underline"
        >
          Đăng ký ngay
        </Link>
      </p>
    </form>
  );
}
