"use client";
import * as React from "react";
import { NativeSelect } from "@/components/ui/input";
import type { UserOption } from "@/features/shared/users.server";

export const UserSelect = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & { users: UserOption[]; emptyLabel?: string }>(
  ({ users, emptyLabel = "— Belum ditentukan —", ...props }, ref) => (
    <NativeSelect ref={ref} {...props}>
      <option value="">{emptyLabel}</option>
      {users.map((u) => (
        <option key={u.id} value={u.id}>
          {u.name}
        </option>
      ))}
    </NativeSelect>
  ),
);
UserSelect.displayName = "UserSelect";
