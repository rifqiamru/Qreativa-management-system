"use client";
import { createContext, useContext, useMemo } from "react";
import { can as canAccess, type Permission } from "@/lib/permissions";

export interface ClientSession {
  userId: string;
  fullName: string;
  email: string;
  isOwner: boolean;
  roles: { code: string; name: string }[];
  permissions: Permission[];
}

interface SessionValue extends ClientSession {
  can: (permission: Permission) => boolean;
}

const SessionContext = createContext<SessionValue | null>(null);

/** UI convenience only — every action is re-authorized on the server and in RLS. */
export function SessionProvider({ value, children }: { value: ClientSession; children: React.ReactNode }) {
  const ctx = useMemo<SessionValue>(() => {
    const access = { isOwner: value.isOwner, isActive: true, permissions: new Set(value.permissions) };
    return { ...value, can: (p: Permission) => canAccess(access, p) };
  }, [value]);
  return <SessionContext.Provider value={ctx}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used within SessionProvider");
  return ctx;
}
