"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { MailPlus, ShieldCheck, UserCheck, UserX } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Sheet } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { useSession } from "@/components/layout/session-context";
import { handleResult } from "@/lib/actions/client";
import { formatDate } from "@/lib/utils/dates";
import { inviteUserAction, setUserActiveAction, setUserRolesAction } from "../actions";

export interface RoleOption {
  id: string;
  code: string;
  name: string;
  description: string | null;
}
export interface UserRow {
  id: string;
  fullName: string;
  email: string;
  jobTitle: string | null;
  isActive: boolean;
  createdAt: string;
  roleIds: string[];
}

function RoleChecklist({ roles, value, onChange, allowOwner }: { roles: RoleOption[]; value: string[]; onChange: (v: string[]) => void; allowOwner: boolean }) {
  return (
    <div className="space-y-2">
      {roles.map((r) => {
        const disabled = r.code === "owner" && !allowOwner;
        return (
          <label key={r.id} className="flex items-start gap-2 rounded-md border p-2 text-sm has-[:checked]:border-primary">
            <Checkbox
              className="mt-0.5"
              disabled={disabled}
              checked={value.includes(r.id)}
              onChange={(e) => onChange(e.target.checked ? [...value, r.id] : value.filter((x) => x !== r.id))}
            />
            <span>
              <span className="font-medium">{r.name}</span>
              {r.description ? <span className="block text-xs text-muted-foreground">{r.description}</span> : null}
            </span>
          </label>
        );
      })}
    </div>
  );
}

const inviteSchema = z.object({ email: z.email("Email tidak valid"), fullName: z.string().trim().min(2, "Nama minimal 2 karakter").max(120) });

function InviteButton({ roles }: { roles: RoleOption[] }) {
  const router = useRouter();
  const session = useSession();
  const [open, setOpen] = useState(false);
  const [roleIds, setRoleIds] = useState<string[]>([]);
  const form = useForm<z.infer<typeof inviteSchema>>({ resolver: zodResolver(inviteSchema), defaultValues: { email: "", fullName: "" } });
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <MailPlus /> Undang pengguna
      </Button>
      <Sheet open={open} onOpenChange={setOpen} title="Undang pengguna" description="Pengguna menerima email untuk membuat password. Hak akses mengikuti role yang dipilih.">
        <form
          className="space-y-4"
          noValidate
          onSubmit={form.handleSubmit(async (v) => {
            const r = await inviteUserAction({ ...v, roleIds });
            handleResult(r, { setError: form.setError });
            if (r.ok) {
              setOpen(false);
              form.reset();
              setRoleIds([]);
              router.refresh();
            }
          })}
        >
          <Field label="Nama lengkap" htmlFor="inv-name" error={form.formState.errors.fullName?.message} required>
            <Input id="inv-name" {...form.register("fullName")} />
          </Field>
          <Field label="Email" htmlFor="inv-email" error={form.formState.errors.email?.message} required>
            <Input id="inv-email" type="email" {...form.register("email")} />
          </Field>
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Role</p>
            <RoleChecklist roles={roles} value={roleIds} onChange={setRoleIds} allowOwner={session.isOwner} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" loading={form.formState.isSubmitting} disabled={roleIds.length === 0}>
              Kirim undangan
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}

function EditRolesButton({ user, roles }: { user: UserRow; roles: RoleOption[] }) {
  const router = useRouter();
  const session = useSession();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(user.roleIds);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => { setValue(user.roleIds); setOpen(true); }}>
        <ShieldCheck /> Role
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Role {user.fullName}</DialogTitle>
            <DialogDescription>Perubahan berlaku pada permintaan berikutnya pengguna ini.</DialogDescription>
          </DialogHeader>
          <RoleChecklist roles={roles} value={value} onChange={setValue} allowOwner={session.isOwner} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button
              loading={busy}
              onClick={async () => {
                setBusy(true);
                const r = await setUserRolesAction({ userId: user.id, roleIds: value });
                setBusy(false);
                handleResult(r);
                if (r.ok) {
                  setOpen(false);
                  router.refresh();
                }
              }}
            >
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function UsersManager({ users, roles }: { users: UserRow[]; roles: RoleOption[] }) {
  const session = useSession();
  const roleName = new Map(roles.map((r) => [r.id, r.name]));
  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <InviteButton roles={roles} />
      </div>
      <div className="overflow-hidden rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Pengguna</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Bergabung</TableHead>
              <TableHead className="text-right">Aksi</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id}>
                <TableCell>
                  <p className="font-medium">
                    {u.fullName} {u.id === session.userId ? <span className="text-xs text-muted-foreground">(Anda)</span> : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {u.email}
                    {u.jobTitle ? ` · ${u.jobTitle}` : ""}
                  </p>
                </TableCell>
                <TableCell>
                  <span className="flex flex-wrap gap-1">
                    {u.roleIds.length === 0 ? <Badge variant="warning">Belum ada role</Badge> : u.roleIds.map((id) => <Badge key={id} variant="secondary">{roleName.get(id)}</Badge>)}
                  </span>
                </TableCell>
                <TableCell>{u.isActive ? <Badge variant="success">Aktif</Badge> : <Badge variant="destructive">Nonaktif</Badge>}</TableCell>
                <TableCell>{formatDate(u.createdAt)}</TableCell>
                <TableCell>
                  <span className="flex justify-end gap-1">
                    <EditRolesButton user={u} roles={roles} />
                    {u.id !== session.userId ? (
                      <ConfirmActionButton
                        variant="ghost"
                        size="sm"
                        title={u.isActive ? `Nonaktifkan ${u.fullName}?` : `Aktifkan ${u.fullName}?`}
                        description={u.isActive ? "Pengguna tidak dapat login dan kehilangan akses ke seluruh data. Riwayat aktivitasnya tetap tersimpan." : undefined}
                        destructive={u.isActive}
                        confirmLabel={u.isActive ? "Nonaktifkan" : "Aktifkan"}
                        action={() => setUserActiveAction(u.id, !u.isActive)}
                      >
                        {u.isActive ? <UserX /> : <UserCheck />} {u.isActive ? "Nonaktifkan" : "Aktifkan"}
                      </ConfirmActionButton>
                    ) : null}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
