/** Danh mục hành chính (34 tỉnh/thành, phường/xã) — dữ liệu tĩnh data/vn-units.json */
import "server-only";
import units from "../../../data/vn-units.json";
import { AppError } from "@/lib/errors";

type Ward = { code: string; name: string };
type Province = { code: string; name: string; wards: Ward[] };

const PROVINCES = units as Province[];
const BY_CODE = new Map(PROVINCES.map((p) => [p.code, p]));

export function getProvinces(): { code: string; name: string }[] {
  return PROVINCES.map(({ code, name }) => ({ code, name }));
}

export function getWards(provinceCode: string): Ward[] | null {
  return BY_CODE.get(provinceCode)?.wards ?? null;
}

/** Kiểm tra mã tỉnh/phường và trả về tên — dùng khi lưu địa chỉ, tạo đơn */
export function resolveLocation(provinceCode: string, wardCode: string) {
  const province = BY_CODE.get(provinceCode);
  if (!province) throw new AppError("VALIDATION_ERROR", "Tỉnh/thành phố không hợp lệ", { field: "provinceCode" });
  const ward = province.wards.find((w) => w.code === wardCode);
  if (!ward) throw new AppError("VALIDATION_ERROR", "Phường/xã không hợp lệ", { field: "wardCode" });
  return { provinceCode, provinceName: province.name, wardCode, wardName: ward.name };
}
