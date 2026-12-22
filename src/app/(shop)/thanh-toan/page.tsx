import type { Metadata } from "next";
import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { CheckoutForm } from "@/components/shop/checkout/CheckoutForm";
import { getCurrentUser } from "@/server/auth/session";
import { listAddresses } from "@/server/services/address.service";
import { getSetting } from "@/server/services/settings.service";
import { onlinePaymentAvailable } from "@/server/payments";

export const metadata: Metadata = { title: "Thanh toán", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <div className="container-page space-y-4 py-6">
      <h1 className="text-2xl font-bold">Thanh toán</h1>
      <Suspense
        fallback={
          <div className="grid place-items-center py-24">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </div>
        }
      >
        <CheckoutLoader />
      </Suspense>
    </div>
  );
}

async function CheckoutLoader() {
  const [user, shipping, payment] = await Promise.all([getCurrentUser(), getSetting("shipping"), getSetting("payment")]);
  const addresses = user ? await listAddresses(user.id) : [];
  return (
    <CheckoutForm
      user={user ? { name: user.name, email: user.email, phone: user.phone } : null}
      addresses={addresses}
      expressSurcharge={shipping.expressSurcharge}
      codMaxAmount={payment.cod.maxOrderAmount}
      enabledPayments={[
        ...(payment.cod.enabled ? (["COD"] as const) : []),
        ...(payment.bankTransfer.enabled ? (["BANK_TRANSFER"] as const) : []),
        ...(payment.vnpay.enabled && onlinePaymentAvailable("VNPAY") ? (["VNPAY"] as const) : []),
        ...(payment.momo.enabled && onlinePaymentAvailable("MOMO") ? (["MOMO"] as const) : []),
      ]}
    />
  );
}
