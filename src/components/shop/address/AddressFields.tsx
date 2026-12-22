"use client";

import { useEffect, useState } from "react";
import { FormField } from "@/components/auth/FormField";
import { Label } from "@/components/ui/label";
import type { AddressInput } from "@/lib/validators/address";

type Unit = { code: string; name: string };

export type AddressDraft = AddressInput;
export const EMPTY_ADDRESS: AddressDraft = { fullName: "", phone: "", provinceCode: "", wardCode: "", street: "" };

const wardCache = new Map<string, Unit[]>();
let provinceCache: Unit[] | null = null;

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url);
  const j = (await r.json()) as { data: T };
  return j.data;
}

const selectCls =
  "h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive disabled:opacity-50";

/**
 * Nhóm trường địa chỉ: họ tên, SĐT, tỉnh/thành (34), phường/xã, số nhà.
 * Danh sách đơn vị hành chính tải từ /api/locations.
 */
export function AddressFields({
  idPrefix,
  value,
  onChange,
  errors,
}: {
  idPrefix: string;
  value: AddressDraft;
  onChange: (v: AddressDraft) => void;
  errors: Record<string, string>;
}) {
  const [provinces, setProvinces] = useState<Unit[]>(provinceCache ?? []);
  // Tải xong phường/xã của tỉnh nào thì lưu theo mã tỉnh đó
  const [, setLoadedProvince] = useState<string | null>(null);
  const wards = wardCache.get(value.provinceCode) ?? [];

  useEffect(() => {
    if (provinceCache) return;
    getJson<Unit[]>("/api/locations/provinces").then((p) => {
      provinceCache = p;
      setProvinces(p);
    });
  }, []);

  useEffect(() => {
    const code = value.provinceCode;
    if (!code || wardCache.has(code)) return;
    getJson<Unit[]>(`/api/locations/provinces/${code}/wards`).then((w) => {
      wardCache.set(code, w);
      setLoadedProvince(code);
    });
  }, [value.provinceCode]);

  const set = <K extends keyof AddressDraft>(k: K, v: AddressDraft[K]) => onChange({ ...value, [k]: v });
  const id = (k: string) => `${idPrefix}-${k}`;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField
        id={id("fullName")}
        label="Họ tên người nhận"
        autoComplete="name"
        value={value.fullName}
        onChange={(e) => set("fullName", e.target.value)}
        error={errors.fullName}
      />
      <FormField
        id={id("phone")}
        label="Số điện thoại"
        type="tel"
        autoComplete="tel"
        inputMode="tel"
        value={value.phone}
        onChange={(e) => set("phone", e.target.value)}
        error={errors.phone}
      />
      <div className="space-y-1.5">
        <Label htmlFor={id("province")}>Tỉnh / Thành phố</Label>
        <select
          id={id("province")}
          className={selectCls}
          value={value.provinceCode}
          aria-invalid={!!errors.provinceCode}
          onChange={(e) => onChange({ ...value, provinceCode: e.target.value, wardCode: "" })}
        >
          <option value="">— Chọn tỉnh / thành phố —</option>
          {provinces.map((p) => (
            <option key={p.code} value={p.code}>
              {p.name}
            </option>
          ))}
        </select>
        {errors.provinceCode && <p className="text-sm text-destructive">{errors.provinceCode}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={id("ward")}>Phường / Xã</Label>
        <select
          id={id("ward")}
          className={selectCls}
          value={value.wardCode}
          disabled={!value.provinceCode}
          aria-invalid={!!errors.wardCode}
          onChange={(e) => set("wardCode", e.target.value)}
        >
          <option value="">— Chọn phường / xã —</option>
          {wards.map((w) => (
            <option key={w.code} value={w.code}>
              {w.name}
            </option>
          ))}
        </select>
        {errors.wardCode && <p className="text-sm text-destructive">{errors.wardCode}</p>}
      </div>
      <div className="sm:col-span-2">
        <FormField
          id={id("street")}
          label="Số nhà, tên đường"
          autoComplete="street-address"
          value={value.street}
          onChange={(e) => set("street", e.target.value)}
          error={errors.street}
        />
      </div>
    </div>
  );
}
