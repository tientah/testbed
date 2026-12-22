"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { KeyRound, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/auth/FormField";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api, errorMessage } from "@/lib/api-client";
import { ADMIN_ROLES, ROLE_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { fieldErrors } from "@/lib/form-errors";
import { staffCreateSchema } from "@/lib/validators/staff";
import { Pill, Table, Td, Th } from "../ui";

type Staff = { id: string; email: string; name: string; role: string; status: string; createdAt: Date | string };

export function StaffManager({ rows, meId }: { rows: Staff[]; meId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ email: "", name: "", role: "SALES", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  async function patch(id: string, body: Record<string, unknown>, msg: string) {
    try {
      await api(`/api/admin/staff/${id}`, { method: "PATCH", body });
      toast.success(msg);
      router.refresh();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <>
      <div className="mb-3 flex justify-end"><Button onClick={() => setOpen(true)}><Plus /> Thêm nhân viên</Button></div>
      <Table>
        <thead><tr><Th>Nhân viên</Th><Th>Vai trò</Th><Th>Trạng thái</Th><Th>Ngày tạo</Th><Th /></tr></thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.id}>
              <Td><span className="font-medium">{s.name}</span>{s.id === meId && <span className="ml-1 text-xs text-muted-foreground">(bạn)</span>}<span className="block text-xs text-muted-foreground">{s.email}</span></Td>
              <Td>
                <select aria-label={`Vai trò của ${s.name}`} disabled={s.id === meId} value={s.role} onChange={(e) => window.confirm("Đổi vai trò sẽ đăng xuất nhân viên này. Tiếp tục?") && patch(s.id, { role: e.target.value }, "Đã đổi vai trò")} className="h-8 rounded-md border bg-background px-2 text-sm">
                  {ADMIN_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                </select>
              </Td>
              <Td>{s.status === "ACTIVE" ? <Pill tone="green">Hoạt động</Pill> : <Pill tone="red">Đã khóa</Pill>}</Td>
              <Td>{formatDate(s.createdAt)}</Td>
              <Td className="text-right whitespace-nowrap">
                <Button size="sm" variant="ghost" onClick={() => {
                  const pw = window.prompt("Mật khẩu mới (≥ 8 ký tự, có chữ và số):");
                  if (pw) void patch(s.id, { password: pw }, "Đã đặt lại mật khẩu");
                }}><KeyRound /> Đặt lại MK</Button>
                {s.id !== meId && (s.status === "ACTIVE"
                  ? <Button size="sm" variant="outline" onClick={() => window.confirm(`Khóa tài khoản ${s.name}?`) && patch(s.id, { status: "BLOCKED" }, "Đã khóa")}>Khóa</Button>
                  : <Button size="sm" variant="outline" onClick={() => patch(s.id, { status: "ACTIVE" }, "Đã mở khóa")}>Mở khóa</Button>)}
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Thêm nhân viên</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <FormField id="st-name" label="Họ tên" value={f.name} error={errors.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            <FormField id="st-email" label="Email đăng nhập" type="email" value={f.email} error={errors.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
            <label className="block text-sm font-medium">Vai trò
              <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} className="mt-1 block h-10 w-full rounded-md border bg-background px-2 font-normal">
                {ADMIN_ROLES.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
            </label>
            <FormField id="st-pw" label="Mật khẩu tạm" type="text" autoComplete="off" value={f.password} error={errors.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Hủy</Button>
            <Button disabled={busy} onClick={async () => {
              const parsed = staffCreateSchema.safeParse(f);
              if (!parsed.success) return setErrors(fieldErrors(parsed.error));
              setErrors({});
              setBusy(true);
              try {
                await api("/api/admin/staff", { method: "POST", body: parsed.data });
                toast.success("Đã thêm nhân viên");
                setOpen(false);
                setF({ email: "", name: "", role: "SALES", password: "" });
                router.refresh();
              } catch (e) {
                toast.error(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}>{busy && <Loader2 className="animate-spin" />} Tạo</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
