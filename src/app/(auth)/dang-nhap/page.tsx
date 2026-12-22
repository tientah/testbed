import type { Metadata } from "next";
import { Suspense } from "react";
import { features } from "@/env";
import { LoginForm } from "@/components/auth/LoginForm";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = { title: "Đăng nhập" };

export default function LoginPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Đăng nhập</CardTitle>
        <CardDescription>Đăng nhập để theo dõi đơn hàng và nhận ưu đãi.</CardDescription>
      </CardHeader>
      <CardContent>
        <Suspense>
          <LoginForm google={features.google} />
        </Suspense>
      </CardContent>
    </Card>
  );
}
