"use client";
import { useRouter } from "next/navigation";
import { Fragment, useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { togglePermissionAction } from "../actions";

interface Perm {
  id: string;
  code: string;
  module: string;
  name: string;
  description: string | null;
}
interface Role {
  id: string;
  code: string;
  name: string;
}

export function PermissionMatrix({ roles, permissions, grants, canEdit }: { roles: Role[]; permissions: Perm[]; grants: string[]; canEdit: boolean }) {
  const router = useRouter();
  const [, start] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(new Set(grants), (state: Set<string>, change: { key: string; on: boolean }) => {
    const next = new Set(state);
    if (change.on) next.add(change.key);
    else next.delete(change.key);
    return next;
  });
  const modules = [...new Set(permissions.map((p) => p.module))];

  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="sticky left-0 z-10 min-w-56 bg-muted">Izin</TableHead>
            {roles.map((r) => (
              <TableHead key={r.id} className="text-center">
                {r.name}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {modules.map((m) => (
            <Fragment key={m}>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableCell colSpan={roles.length + 1} className="py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {m}
                </TableCell>
              </TableRow>
              {permissions
                .filter((p) => p.module === m)
                .map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="sticky left-0 z-10 bg-card">
                      <p className="font-medium">{p.name}</p>
                      <p className="text-xs text-muted-foreground">{p.description ?? p.code}</p>
                    </TableCell>
                    {roles.map((r) => {
                      const key = `${r.id}:${p.id}`;
                      const owner = r.code === "owner";
                      return (
                        <TableCell key={key} className="text-center">
                          <Checkbox
                            aria-label={`${r.name}: ${p.name}`}
                            checked={owner || optimistic.has(key)}
                            disabled={owner || !canEdit}
                            onChange={(e) => {
                              const on = e.target.checked;
                              start(async () => {
                                setOptimistic({ key, on });
                                const res = await togglePermissionAction({ roleId: r.id, permissionId: p.id, granted: on });
                                if (!res.ok) toast.error(res.error);
                                router.refresh();
                              });
                            }}
                          />
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
            </Fragment>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
